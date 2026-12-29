package com.cdlishengmetal.app.data

import android.webkit.CookieManager
import com.cdlishengmetal.app.BuildConfig
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONException
import org.json.JSONObject

/** `reason` is the short code the server answers with, or `no_answer` when nothing usable came back. */
class ApiError(val reason: String) : IOException(reason) {
    /** The request may have been carried out all the same. */
    val unanswered get() = reason == "no_answer" || reason == "unavailable"
}

/**
 * The same interface the web console uses. The session cookie lives in the WebView's store,
 * so signing in once covers both the native screens and the web pages.
 */
object Api {
    val origin: String = BuildConfig.SERVER_ORIGIN
    private const val SESSION = "__Host-ls"
    private const val LIMIT = 4 * 1024 * 1024

    /** Called on the main thread when the server stops accepting the session. */
    @Volatile var onExpired: (() -> Unit)? = null

    fun signedIn() = cookie()?.isNotEmpty() == true

    private fun cookie() = CookieManager.getInstance().getCookie("$origin/")
        ?.split(';')?.map { it.trim() }?.firstOrNull { it.startsWith("$SESSION=") }?.substringAfter('=')

    fun forgetSession() {
        CookieManager.getInstance().run {
            setCookie("$origin/", "$SESSION=; Path=/; Max-Age=0; Secure; HttpOnly")
            flush()
        }
    }

    suspend fun call(action: String, body: JSONObject = JSONObject()): JSONObject = withContext(Dispatchers.IO) {
        val sent = cookie()
        val (status, answer, cookies) = try {
            post("$origin/api/admin/$action", body.toString().toByteArray(), sent)
        } catch (error: IOException) {
            throw ApiError("no_answer").initCause(error)
        }
        if (status == 401 && cookie() == sent) {
            forgetSession()
            withContext(Dispatchers.Main) { onExpired?.invoke() }
        }
        val data = try { JSONObject(answer) } catch (_: JSONException) { throw ApiError("no_answer") }
        if (status !in 200..299) throw ApiError(data.optString("error", "unavailable"))
        CookieManager.getInstance().run {
            cookies.filter { it.startsWith("$SESSION=") }.forEach { setCookie("$origin/", it) }
            if (cookies.isNotEmpty()) flush()
        }
        data
    }

    private fun post(address: String, body: ByteArray, session: String?): Triple<Int, String, List<String>> {
        val connection = URL(address).openConnection() as HttpURLConnection
        try {
            connection.apply {
                requestMethod = "POST"
                connectTimeout = 10_000
                readTimeout = 16_000
                instanceFollowRedirects = false
                useCaches = false
                doOutput = true
                setFixedLengthStreamingMode(body.size)
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Origin", origin)
                setRequestProperty("X-Lisheng-Console", "1")
                session?.let { setRequestProperty("Cookie", "$SESSION=$it") }
            }
            connection.outputStream.use { it.write(body) }
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val cookies = connection.headerFields.filterKeys { it.equals("Set-Cookie", ignoreCase = true) }.values.flatten()
            return Triple(status, stream?.use { it.readLimited(LIMIT) }.orEmpty(), cookies)
        } finally {
            connection.disconnect()
        }
    }
}

fun InputStream.readLimited(limit: Int): String {
    val out = ByteArrayOutputStream()
    val buffer = ByteArray(8192)
    while (true) {
        val count = read(buffer)
        if (count < 0) return out.toString("UTF-8")
        if (out.size() + count > limit) throw IOException("too large")
        out.write(buffer, 0, count)
    }
}

private val messages = mapOf(
    "no_answer" to "没有连上服务器，请检查网络后再试。",
    "unavailable" to "服务暂时不可用，请稍后再试。",
    "sign_in" to "登录已失效，请重新登录。",
    "too_many" to "操作过于频繁，请稍后再试。",
    "login_code" to "登录码不对，请检查是否已更换。",
    "invitation" to "链接无效或已过期，请联系负责人重新发送。",
    "already_set" to "这个链接已经用过，请使用当时保存的登录码。",
    "passkey" to "验证没有通过，请重试或改用登录码。",
    "passkey_expired" to "验证已超时，请再试一次。",
    "passkey_unknown" to "这台手机的指纹登录已失效，请用登录码登录后重新开启。",
    "too_many_passkeys" to "最多绑定 8 台设备，请先移除不用的。",
    "already_in" to "已有上班记录，请先核对当前班次。",
    "not_clocked_in" to "没有找到待下班的记录，请刷新核对。",
    "shift_changed" to "班次已变化，请重新核对。",
    "punch_conflict" to "这次打卡状态已变化，请核对记录。",
    "site_missing" to "打卡地点已停用或不存在，请刷新。",
    "location_invalid" to "定位无效，请重新定位。",
    "location_inaccurate" to "定位误差较大，请开启精确定位，到开阔位置后再试。",
    "out_of_range" to "当前位置超出所选地点的打卡范围，请核对地点后再试。",
)

fun explain(error: Throwable): String = when (error) {
    is ApiError -> messages[error.reason]
    is Advice -> error.message
    else -> null
} ?: "操作没有完成，请稍后重试。"

/** A problem the person can solve, already worded for them. */
class Advice(message: String) : Exception(message)
