package com.cdlishengmetal.app.ui

import android.app.TimePickerDialog
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.text.format.Formatter
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.cdlishengmetal.app.AppModel
import com.cdlishengmetal.app.BuildConfig
import com.cdlishengmetal.app.MAIL
import com.cdlishengmetal.app.MainActivity
import com.cdlishengmetal.app.R
import com.cdlishengmetal.app.data.DeviceKey
import com.cdlishengmetal.app.data.explain
import com.cdlishengmetal.app.work.Update
import com.cdlishengmetal.app.work.Updates
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

@Composable
fun MePage(activity: MainActivity, model: AppModel, session: AppModel.Session) {
    val scope = rememberCoroutineScope()
    val store = model.store
    val person = session.person
    var busy by remember { mutableStateOf(false) }
    var reading by remember { mutableStateOf<Document?>(null) }
    var asking by remember { mutableStateOf<Question?>(null) }
    // The key on this phone may belong to a colleague who used it before.
    fun mine() = activity.deviceKey.enabled && store.deviceKey?.person == person.id
    var fingerprint by remember(person.id) { mutableStateOf(mine()) }
    var notices by remember(person.id) { mutableStateOf(store.workNotices) }
    var arriving by remember(person.id) { mutableStateOf(store.clockInReminder) }
    var leaving by remember(person.id) { mutableStateOf(store.clockOutReminder) }
    var days by remember(person.id) { mutableStateOf(store.workdays) }
    var update by remember { mutableStateOf<Update?>(null) }
    var progress by remember { mutableStateOf<Float?>(null) }

    fun attempt(work: suspend () -> Unit) {
        if (busy) return
        busy = true
        scope.launch {
            try {
                work()
            } catch (error: Exception) {
                if (error is CancellationException) throw error
                model.tell(explain(error))
            } finally {
                busy = false
                fingerprint = mine()
            }
        }
    }
    fun remind(pick: (Int?) -> Unit, current: Int?, usual: Int) {
        if (current != null) { pick(null); model.applyReminders(); return }
        activity.askForNotices { allowed ->
            if (allowed) TimePickerDialog(activity, { _, hour, minute -> pick(hour * 60 + minute); model.applyReminders() }, usual / 60, usual % 60, true).show()
        }
    }

    reading?.let { return DocumentPage(it) { reading = null } }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), Arrangement.spacedBy(12.dp)) {
        Panel {
            Text(person.name, style = MaterialTheme.typography.headlineSmall)
            Hint(if (person.owner) "负责人" else if (person.attendanceOnly) "打卡员工" else "业务同事")
        }
        Group("登录") {
            val support = activity.deviceKey.support
            Choice("指纹登录", when {
                support == DeviceKey.Support.NONE -> "这台手机不支持，或指纹的安全级别不够。"
                support == DeviceKey.Support.NOT_ENROLLED -> "请先在手机系统设置里录入指纹。"
                fingerprint -> "退出后可用指纹重新登录。手机新增指纹时会自动失效。"
                else -> "开启后不用再输登录码。指纹只在手机内验证。"
            }, fingerprint, !busy && (support == DeviceKey.Support.READY || fingerprint)) { on ->
                attempt { if (on) { if (activity.deviceKey.enable(person)) model.tell("指纹登录已开启。") } else activity.deviceKey.remove() }
            }
            Line("账号与设备", "更换登录码，查看已绑定的设备") { model.openOffice("settings/access") }
        }
        Group("提醒") {
            if (!person.attendanceOnly) Choice("询价与跟进", "每 15 分钟左右检查一次，省电模式下会更晚。通知只含数量。", notices) { on ->
                if (!on) { store.workNotices = false; notices = false; model.applyReminders() }
                else activity.askForNotices { allowed -> if (allowed) { store.workNotices = true; notices = true; model.applyReminders() } }
            }
            Choice("上班打卡提醒", arriving?.let(::clock) ?: "关闭", arriving != null) { remind({ store.clockInReminder = it; arriving = it }, arriving, 8 * 60 + 20) }
            Choice("下班打卡提醒", leaving?.let(::clock) ?: "关闭", leaving != null) { remind({ store.clockOutReminder = it; leaving = it }, leaving, 18 * 60) }
            if (arriving != null || leaving != null) FlowRow(Modifier.fillMaxWidth().padding(bottom = 8.dp), Arrangement.spacedBy(8.dp)) {
                "一二三四五六日".forEachIndexed { index, name ->
                    FilterChip((index + 1) in days, {
                        days = if ((index + 1) in days) days - (index + 1) else days + (index + 1)
                        store.workdays = days
                        model.applyReminders()
                    }, { Text(name.toString()) }, Modifier.semantics { contentDescription = "星期$name" })
                }
            }
        }
        Group("隐私") {
            Line("隐私政策") { reading = Document.PRIVACY }
            Line("用户协议") { reading = Document.TERMS }
            Line("已收集个人信息清单") { reading = Document.COLLECTED }
            Line("第三方共享清单") { reading = Document.SHARED }
            Line("权限管理", "在系统设置里查看或关闭位置和通知权限") { activity.openSettings() }
            Line("撤回隐私同意", "停止使用并退出应用") {
                asking = Question("撤回隐私同意？", "会退出登录、关闭提醒和指纹登录，然后关闭应用。以后再打开时需要重新同意。保存在“文件”里的内容不会删除，卸载应用时一并清除。", "撤回并退出") { model.withdrawConsent(activity.deviceKey); activity.finishAndRemoveTask() }
            }
            Line("注销账号", "删除账号和个人信息") {
                asking = Question("申请注销账号？", "会打开邮件，请直接发送。公司核实是您本人后，在 15 个工作日内注销账号，删除登录信息和设备，并隐去业务记录里的姓名。考勤记录按隐私政策的期限保存，到期删除。注销后不能恢复。", "写邮件申请") {
                    activity.write("申请注销立圣业务账号", "申请人：${person.name}\n账号编号：${person.id}\n\n请注销我的账号，并删除相关个人信息。")
                }
            }
        }
        Group("关于") {
            Line("检查更新", "当前版本 ${BuildConfig.VERSION_NAME}" + if (Updates.FROM_STORE) "，由应用商店更新" else "") {
                attempt { update = Updates.check(activity); if (update == null && !Updates.FROM_STORE) model.tell("已经是最新版本。") }
            }
            Line("意见反馈", MAIL) { attempt { activity.write("立圣业务使用反馈", "\n\n版本 ${BuildConfig.VERSION_NAME}，安卓 ${Build.VERSION.RELEASE}，${Build.MANUFACTURER} ${Build.MODEL}") } }
            if (BuildConfig.FILING.isNotEmpty()) Line("APP 备案号", BuildConfig.FILING) {
                activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://beian.miit.gov.cn/")))
            }
        }
        QuietButton("退出登录", Modifier.fillMaxWidth(), !busy) {
            asking = Question("退出登录？", "提醒会一并关闭。保存在本机的文件仍在，下次用同一账号登录后可以看到。", "退出") { model.signOut() }
        }
    }
    asking?.let { question ->
        AlertDialog({ asking = null }, { TextButton({ asking = null; attempt(question.run) }) { Text(question.action) } },
            dismissButton = { TextButton({ asking = null }) { Text("取消") } }, title = { Text(question.title) }, text = { Text(question.text) })
    }
    update?.let { found ->
        AlertDialog({ if (progress == null) update = null }, {
            TextButton({ attempt { progress = 0f; try { found.install(activity) { progress = it } } finally { progress = null; update = null } } }, enabled = progress == null) { Text("下载并安装") }
        }, dismissButton = { TextButton({ update = null }, enabled = progress == null) { Text("以后再说") } }, title = { Text("有新版本 ${found.name}") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(found.notes)
                    Hint("安装包 ${Formatter.formatShortFileSize(activity, found.size)}")
                    progress?.let { LinearProgressIndicator({ it }, Modifier.fillMaxWidth()) }
                }
            })
    }
}

private class Question(val title: String, val text: String, val action: String, val run: suspend () -> Unit)

private fun clock(minutes: Int) = "所选日子的 %02d:%02d 左右".format(minutes / 60, minutes % 60)

@Composable
private fun Group(title: String, content: @Composable () -> Unit) = Panel(padding = PaddingValues(16.dp, 12.dp, 16.dp, 4.dp)) {
    Text(title, color = Ink.link, style = MaterialTheme.typography.labelLarge)
    Column { content() }
}

@Composable
private fun Line(title: String, under: String? = null, onClick: () -> Unit) = Column {
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).heightIn(min = 52.dp).padding(vertical = 8.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) { Text(title); under?.let { Hint(it) } }
        Glyph(R.drawable.ic_next, tint = Color(0xFF8496AA))
    }
    HorizontalDivider(color = Ink.line)
}

@Composable
private fun Choice(title: String, under: String, on: Boolean, enabled: Boolean = true, change: (Boolean) -> Unit) = Column {
    Row(Modifier.fillMaxWidth().toggleable(on, enabled, Role.Switch, onValueChange = change).heightIn(min = 52.dp).padding(vertical = 8.dp),
        Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) { Text(title); Hint(under) }
        Switch(on, null, enabled = enabled)
    }
    HorizontalDivider(color = Ink.line)
}
