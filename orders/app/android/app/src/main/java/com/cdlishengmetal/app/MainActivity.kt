package com.cdlishengmetal.app

import android.Manifest.permission.ACCESS_COARSE_LOCATION
import android.Manifest.permission.ACCESS_FINE_LOCATION
import android.Manifest.permission.POST_NOTIFICATIONS
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager.PERMISSION_GRANTED
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts.RequestMultiplePermissions
import androidx.activity.viewModels
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import com.cdlishengmetal.app.data.Advice
import com.cdlishengmetal.app.data.Api
import com.cdlishengmetal.app.data.DeviceKey
import com.cdlishengmetal.app.ui.Root
import com.cdlishengmetal.app.work.Notices

const val MAIL = "info@cdlishengmetal.com"

/** Why a permission is asked for. The reason stays on screen while the system question is open. */
enum class Purpose(val title: String, val text: String) {
    LOCATION("位置权限使用说明", "用于核对您是否在打卡地点范围内。只在您点击打卡或设置地点时读取一次，不在后台定位。打卡时不保存您的原始坐标，设置地点时会保存为该地点的中心。"),
    NOTICES("通知权限使用说明", "用于显示新询价、待跟进和上下班打卡提醒。通知里只有数量，不含客户资料。可以随时在「我的」里关闭。"),
}

class MainActivity : FragmentActivity() {
    private val model: AppModel by viewModels()
    lateinit var deviceKey: DeviceKey private set
    lateinit var office: Office private set
    var purpose by mutableStateOf<Purpose?>(null); private set
    /** Open while the person decides whether the app may use positions at all. */
    var locationQuestion by mutableStateOf<((Boolean) -> Unit)?>(null); private set

    private var answer: () -> Unit = {}
    private val question = registerForActivityResult(RequestMultiplePermissions()) {
        purpose = null
        answer.also { answer = {} }()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // The app is always light, also when the phone is set to dark.
        val bars = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
        enableEdgeToEdge(bars, bars)
        deviceKey = DeviceKey(this, model.store)
        office = Office(this, model)
        if (savedInstanceState == null) follow(intent)
        setContent { Root(this, model) }
    }

    override fun onStart() {
        super.onStart()
        // The session lasts 14 days and can run out while the app is in the background.
        if (model.session != null && !Api.signedIn()) model.expired()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        follow(intent)
    }

    private fun follow(intent: Intent) {
        intent.getStringExtra(OPEN)?.let(model::follow)
        intent.removeExtra(OPEN)
    }

    override fun onDestroy() {
        office.close()
        super.onDestroy()
    }

    val visible get() = lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)

    /** Runs `then` with whether the precise position may be read. A position is sensitive data, so it needs its own consent. */
    fun askForLocation(then: (Boolean) -> Unit) {
        if (!model.store.locationConsent) {
            locationQuestion = { agreed ->
                locationQuestion = null
                model.store.locationConsent = agreed
                if (agreed) askForLocation(then) else then(false)
            }
            return
        }
        if (model.locator.precise) return then(true)
        ask(Purpose.LOCATION, ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION) {
            if (!model.locator.precise) {
                model.message = Message(if (model.locator.approximateOnly) "目前只有大致位置，无法核对打卡范围。请开启「精确位置」。" else "没有位置权限，无法打卡。", "去设置", ::openSettings)
            }
            then(model.locator.precise)
        }
    }

    fun askForNotices(then: (Boolean) -> Unit) {
        val finish = {
            val allowed = Notices.allowed(this)
            if (!allowed) model.message = Message("系统里关闭了立圣业务的通知。", "去设置", ::openSettings)
            then(allowed)
        }
        if (Build.VERSION.SDK_INT < 33 || Notices.allowed(this)) finish() else ask(Purpose.NOTICES, POST_NOTIFICATIONS, then = finish)
    }

    private fun ask(why: Purpose, vararg permissions: String, then: () -> Unit) {
        // The app stores allow one question in 48 hours after a refusal. Until then only the settings page helps.
        if (System.currentTimeMillis() - model.store.refusedAt(why.name) < 48 * 3_600_000L) return then()
        purpose = why
        answer = {
            if (permissions.any { ContextCompat.checkSelfPermission(this, it) != PERMISSION_GRANTED }) model.store.refused(why.name)
            then()
        }
        question.launch(arrayOf(*permissions))
    }

    fun openSettings() = startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))

    fun write(subject: String, text: String) = try {
        startActivity(Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:$MAIL?subject=${Uri.encode(subject)}&body=${Uri.encode(text)}")))
    } catch (_: ActivityNotFoundException) {
        throw Advice("手机里没有邮件应用。请用其他设备发邮件到 $MAIL。")
    }

    companion object { const val OPEN = "open" }
}
