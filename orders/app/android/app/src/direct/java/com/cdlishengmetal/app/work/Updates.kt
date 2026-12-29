package com.cdlishengmetal.app.work

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.Toast
import com.cdlishengmetal.app.BuildConfig
import com.cdlishengmetal.app.data.Advice
import com.cdlishengmetal.app.data.readLimited
import java.io.File
import java.io.FileNotFoundException
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import org.json.JSONException
import org.json.JSONObject

/** The edition staff install from the company's own website. Android only accepts an update with the same signature. */
object Updates {
    const val FROM_STORE = false

    private class Source(val url: String, val sha256: String, val size: Long)

    private fun open(address: String) = (URL(address).openConnection() as HttpURLConnection).apply {
        connectTimeout = 10_000
        readTimeout = 20_000
        useCaches = false
    }

    suspend fun check(context: Context): Update? = withContext(Dispatchers.IO) {
        val connection = open(BuildConfig.UPDATES)
        try {
            val json = JSONObject(connection.inputStream.use { it.readLimited(64 * 1024) })
            if (json.getInt("versionCode") <= BuildConfig.VERSION_CODE || Build.VERSION.SDK_INT < json.optInt("minSdk", 26)) return@withContext null
            val source = Source(json.getString("url"), json.getString("sha256").lowercase(), json.getLong("size"))
            if (!source.url.startsWith("https://")) throw Advice("更新地址不安全，已停止。请联系负责人。")
            Update(json.getString("versionName"), json.optString("notes"), source.size) { on, progress -> install(on, source, progress) }
        } catch (_: FileNotFoundException) {
            null // Nothing has been published yet.
        } catch (error: IOException) {
            throw Advice("没有连上更新服务器，请稍后再试。").initCause(error)
        } catch (error: JSONException) {
            throw Advice("更新信息有误，请稍后再试。").initCause(error)
        } finally {
            connection.disconnect()
        }
    }

    private suspend fun install(context: Context, source: Source, progress: (Float) -> Unit) {
        if (!context.packageManager.canRequestPackageInstalls()) {
            context.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + context.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            throw Advice("请允许「立圣业务」安装应用，返回后再点一次更新。")
        }
        withContext(Dispatchers.IO) {
            val file = File(context.cacheDir, "update.apk")
            try {
                download(source, file, progress)
                handOver(context, file)
            } catch (error: IOException) {
                throw Advice("下载没有完成，请检查网络后重试。").initCause(error)
            } finally {
                file.delete()
            }
        }
    }

    private suspend fun download(source: Source, file: File, progress: (Float) -> Unit) {
        val digest = MessageDigest.getInstance("SHA-256")
        val connection = open(source.url)
        try {
            connection.inputStream.use { input ->
                file.outputStream().use { output ->
                    val buffer = ByteArray(64 * 1024)
                    var done = 0L
                    while (true) {
                        currentCoroutineContext().ensureActive()
                        val count = input.read(buffer)
                        if (count < 0) break
                        done += count
                        if (done > source.size) throw IOException("size")
                        digest.update(buffer, 0, count)
                        output.write(buffer, 0, count)
                        progress(done.toFloat() / source.size)
                    }
                }
            }
        } finally {
            connection.disconnect()
        }
        if (digest.digest().joinToString("") { "%02x".format(it) } != source.sha256) throw Advice("安装包校验不一致，已删除。请稍后重试或联系负责人。")
    }

    private fun handOver(context: Context, file: File) {
        val installer = context.packageManager.packageInstaller
        val session = installer.createSession(PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
            setAppPackageName(context.packageName)
            setSize(file.length())
        })
        installer.openSession(session).use { open ->
            open.openWrite("update", 0, file.length()).use { output ->
                file.inputStream().use { it.copyTo(output) }
                open.fsync(output)
            }
            open.commit(PendingIntent.getBroadcast(context, session, Intent(context, InstallAnswer::class.java),
                PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0).intentSender)
        }
    }
}

class InstallAnswer : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                @Suppress("DEPRECATION")
                val confirm = if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java) else intent.getParcelableExtra(Intent.EXTRA_INTENT)
                confirm?.let { context.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
            }
            PackageInstaller.STATUS_SUCCESS, PackageInstaller.STATUS_FAILURE_ABORTED -> Unit
            else -> Toast.makeText(context, "更新没有安装成功，请稍后重试。", Toast.LENGTH_LONG).show()
        }
    }
}
