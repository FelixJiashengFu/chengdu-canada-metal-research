package com.cdlishengmetal.app.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import com.cdlishengmetal.app.AppModel
import com.cdlishengmetal.app.MainActivity
import com.cdlishengmetal.app.R
import com.cdlishengmetal.app.data.explain
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

@Composable
private fun Brand(title: String, under: String) = Row(
    Modifier.fillMaxWidth().background(Ink.night, MaterialTheme.shapes.medium).padding(20.dp),
    Arrangement.spacedBy(14.dp), Alignment.CenterVertically,
) {
    Image(painterResource(R.drawable.logo), null, Modifier.size(52.dp))
    Column {
        Text(title, color = Color.White, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        Text(under, color = Color(0xFFBCD3EF), style = MaterialTheme.typography.bodyMedium)
    }
}

/** Shown before anything else. Until the person agrees, the app sends nothing and asks for no permission. */
@Composable
fun ConsentPage(activity: MainActivity, model: AppModel) {
    var reading by remember { mutableStateOf<Document?>(null) }
    reading?.let { return DocumentPage(it) { reading = null } }
    Column(Modifier.fillMaxSize().safeDrawingPadding().verticalScroll(rememberScrollState()).padding(20.dp), Arrangement.spacedBy(14.dp)) {
        Brand("立圣业务", "成都立圣金属结构有限公司")
        Panel {
            Text("个人信息保护提示", style = MaterialTheme.typography.titleLarge)
            Text("本应用供立圣金属员工处理询价、业务单、报价和考勤。使用前请阅读并同意隐私政策和用户协议。")
            Hint("· 登录时核对您的账号，姓名由负责人开通时填写。")
            Hint("· 点击打卡时读取一次位置，只保存地点、距离和误差，不保存原始坐标。")
            Hint("· 指纹只由手机验证，不会上传。")
            Hint("· 不含广告，也没有接入第三方统计或推送。")
            Row {
                TextButton({ reading = Document.PRIVACY }) { Text("隐私政策") }
                TextButton({ reading = Document.TERMS }) { Text("用户协议") }
            }
            BigButton("同意并继续") { model.agree() }
            QuietButton("不同意，退出", Modifier.fillMaxWidth()) { activity.finishAndRemoveTask() }
        }
    }
}

@Composable
fun SignInPage(activity: MainActivity, model: AppModel) {
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var problem by remember { mutableStateOf(model.notice) }
    var typed by remember { mutableStateOf("") }
    var shown by remember { mutableStateOf(false) }
    var joining by remember { mutableStateOf(false) }
    var reading by remember { mutableStateOf<Document?>(null) }
    var hasKey by remember { mutableStateOf(activity.deviceKey.enabled) }

    fun attempt(work: suspend () -> Unit) {
        if (busy) return
        busy = true
        problem = null
        scope.launch {
            try {
                work()
            } catch (error: Exception) {
                if (error is CancellationException) throw error
                problem = explain(error)
            } finally {
                busy = false
                hasKey = activity.deviceKey.enabled
            }
        }
    }
    fun submit() {
        // An invitation pasted into the wrong field is still an invitation.
        AppModel.ticketIn(typed)?.let { model.open(it); joining = true; typed = ""; problem = null; return }
        val code = AppModel.cleanCode(typed)
        if (!Regex("[a-f0-9]{40}").matches(code)) { problem = "登录码应为 40 位数字和字母，请检查是否复制完整。首次使用请粘贴负责人发来的开通链接。"; return }
        attempt { model.signIn(code) }
    }
    fun useFingerprint() = attempt { if (activity.deviceKey.signIn()) model.signedIn() }

    reading?.let { return DocumentPage(it) { reading = null } }
    model.joining?.takeIf { joining }?.let { (_, code) ->
        return JoinPage(activity, code, problem, busy, { joining = false; problem = null }) { attempt { model.join() } }
    }

    Column(Modifier.fillMaxSize().safeDrawingPadding().imePadding().verticalScroll(rememberScrollState()).padding(20.dp), Arrangement.spacedBy(14.dp)) {
        Brand("立圣业务", "员工登录")
        problem?.let { Notice(it) }
        if (hasKey) Panel {
            BigButton("指纹登录", !busy, R.drawable.ic_key) { useFingerprint() }
            Hint("上次在这台手机开启指纹登录的是${model.store.deviceKey?.name.orEmpty()}。")
        }
        Panel {
            Text("登录码或开通链接", style = MaterialTheme.typography.titleMedium)
            OutlinedTextField(typed, { typed = it.take(400) }, Modifier.fillMaxWidth(), enabled = !busy, singleLine = true,
                placeholder = { Text("粘贴到这里") },
                visualTransformation = if (shown) VisualTransformation.None else PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, autoCorrectEnabled = false, imeAction = ImeAction.Go),
                keyboardActions = KeyboardActions { submit() },
                trailingIcon = { TextButton({ shown = !shown }) { Text(if (shown) "隐藏" else "显示") } })
            BigButton(if (busy) "请稍候…" else "登录", !busy && typed.isNotBlank()) { submit() }
            Hint("首次使用时，粘贴负责人单独发给您的开通链接。以后用自己保存的登录码，或开启指纹登录。")
        }
        Row(Modifier.fillMaxWidth(), Arrangement.Center) {
            TextButton({ reading = Document.PRIVACY }) { Text("隐私政策") }
            TextButton({ reading = Document.TERMS }) { Text("用户协议") }
            TextButton({ attempt { model.withdrawConsent(activity.deviceKey); activity.finishAndRemoveTask() } }) { Text("撤回同意") }
        }
    }
}

@Composable
private fun JoinPage(activity: MainActivity, code: String, problem: String?, busy: Boolean, back: () -> Unit, start: () -> Unit) {
    var shown by remember { mutableStateOf(false) }
    var saved by remember { mutableStateOf(false) }
    BackHandler(!busy) { back() }
    Column(Modifier.fillMaxSize().safeDrawingPadding().verticalScroll(rememberScrollState()).padding(20.dp), Arrangement.spacedBy(14.dp)) {
        Brand("首次使用", "开通立圣业务")
        problem?.let { Notice(it) }
        Panel {
            Text("先保存您的登录码", style = MaterialTheme.typography.titleMedium)
            Hint("换手机或退出后要用它登录。请存进密码管理器，不要发到聊天或群里。")
            Text(if (shown) code.chunked(5).joinToString("-") else "•".repeat(24), fontFamily = FontFamily.Monospace)
            Row {
                TextButton({ shown = !shown }) { Text(if (shown) "隐藏登录码" else "显示登录码") }
                TextButton({ activity.office.copy(code.chunked(5).joinToString("-")) }) { Text("复制登录码") }
            }
            Row(Modifier.fillMaxWidth().toggleable(saved, role = Role.Checkbox) { saved = it }.heightIn(min = 48.dp), Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                Checkbox(saved, null)
                Text("我已把登录码保存在安全的地方")
            }
            BigButton(if (busy) "请稍候…" else "保存好了，进入", saved && !busy, onClick = start)
            QuietButton("返回", Modifier.fillMaxWidth(), !busy, back)
        }
    }
}

@Composable
fun Notice(text: String, good: Boolean = false) = Text(
    text, Modifier.fillMaxWidth().background(if (good) Ink.goodTint else Ink.badTint, MaterialTheme.shapes.small).padding(12.dp),
    if (good) Ink.good else Ink.bad, style = MaterialTheme.typography.bodyMedium,
)
