package com.cdlishengmetal.app.ui

import android.view.ViewGroup
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.PrimaryScrollableTabRow
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRowDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import com.cdlishengmetal.app.AppModel
import com.cdlishengmetal.app.BuildConfig
import com.cdlishengmetal.app.MainActivity
import com.cdlishengmetal.app.Office
import com.cdlishengmetal.app.R
import com.cdlishengmetal.app.Tab as Page

@Composable
fun Root(activity: MainActivity, model: AppModel) = LishengTheme {
    val snackbar = remember { SnackbarHostState() }
    LaunchedEffect(model.message) {
        val message = model.message ?: return@LaunchedEffect
        val result = snackbar.showSnackbar(message.text, message.action, duration = if (message.action == null) SnackbarDuration.Short else SnackbarDuration.Long)
        if (model.message == message) model.message = null
        if (result == SnackbarResult.ActionPerformed) message.run()
    }
    Box(Modifier.fillMaxSize().background(Ink.tint)) {
        val session = model.session
        when {
            !model.agreed -> ConsentPage(activity, model)
            session == null -> SignInPage(activity, model)
            else -> Shell(activity, model, session, snackbar)
        }
        if (session == null) SnackbarHost(snackbar, Modifier.align(Alignment.BottomCenter).padding(16.dp).imePadding())
        activity.purpose?.let { why ->
            Panel(Modifier.align(Alignment.TopCenter).statusBarsPadding().padding(12.dp)) {
                Text(why.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Hint(why.text)
            }
        }
    }
    activity.locationQuestion?.let { decide ->
        AlertDialog({ decide(false) }, { TextButton({ decide(true) }) { Text("同意") } }, dismissButton = { TextButton({ decide(false) }) { Text("不同意") } },
            title = { Text("同意用位置核对打卡？") },
            text = { Text("位置属于敏感个人信息，需要您单独同意。每次点击打卡时读取一次，和打卡地点比对后只保存地点名称、距离和误差，不保存您的原始坐标。负责人设置打卡地点时，当前位置会保存为该地点的中心。记录保存在${BuildConfig.STORAGE}。\n\n不同意时不能在手机上打卡，其他功能不受影响。") })
    }
    // Signing out must also remove the web page with its customer data from memory.
    LaunchedEffect(model.session == null) { if (model.session == null) activity.office.close() }
}

private val names = mapOf(Page.OFFICE to ("业务" to R.drawable.ic_work), Page.CLOCK to ("打卡" to R.drawable.ic_clock),
    Page.FILES to ("文件" to R.drawable.ic_files), Page.ME to ("我的" to R.drawable.ic_person))

@Composable
private fun Shell(activity: MainActivity, model: AppModel, session: AppModel.Session, snackbar: SnackbarHostState) {
    val pages = if (session.person.attendanceOnly) listOf(Page.CLOCK, Page.ME) else Page.entries
    BackHandler(model.tab != pages.first() && model.tab != Page.OFFICE) { model.tab = pages.first() }
    Scaffold(
        containerColor = Ink.tint,
        snackbarHost = { SnackbarHost(snackbar) },
        bottomBar = {
            NavigationBar(containerColor = Color.White) {
                for (page in pages) {
                    val (name, icon) = names.getValue(page)
                    NavigationBarItem(model.tab == page, { model.tab = page }, { Glyph(icon) }, label = { Text(name) },
                        colors = NavigationBarItemDefaults.colors(selectedTextColor = Ink.link, unselectedTextColor = Ink.soft, unselectedIconColor = Ink.soft))
                }
            }
        },
    ) { inset ->
        Box(Modifier.fillMaxSize().padding(inset).consumeWindowInsets(inset).imePadding()) {
            when (model.tab) {
                Page.OFFICE -> OfficePage(activity.office, model, session)
                Page.CLOCK -> ClockPage(activity, model, session)
                Page.FILES -> FilesPage(model, session.files)
                Page.ME -> MePage(activity, model, session)
            }
        }
    }
}

private val sections = listOf("home" to "工作台", "orders" to "询价", "deals" to "业务单", "customers" to "客户", "report" to "统计", "settings" to "设置")

@Composable
private fun OfficePage(office: Office, model: AppModel, session: AppModel.Session) = Column(Modifier.fillMaxSize()) {
    if (!office.supported) {
        Panel(Modifier.padding(16.dp)) {
            Text("需要更新系统组件", style = MaterialTheme.typography.titleMedium)
            Hint("请在应用商店更新「Android System WebView」，或升级手机系统。打卡和文件不受影响。")
        }
        return@Column
    }
    LaunchedEffect(model.route, office.view == null) {
        val path = model.route
        if (path != null) { office.show(path); model.route = null } else if (office.view == null && !office.failed) office.show("home")
    }
    BackHandler(office.canGoBack || session.person.attendanceOnly) {
        if (office.canGoBack) office.back() else model.tab = Page.ME
    }
    if (session.person.attendanceOnly) {
        Row(Modifier.fillMaxWidth().background(Color.White).height(52.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton({ model.tab = Page.ME }) { Glyph(R.drawable.ic_back, "返回") }
            Text("账号与设备", style = MaterialTheme.typography.titleMedium)
        }
    } else {
        val chosen = sections.indexOfFirst { it.first == office.section }
        PrimaryScrollableTabRow(chosen.coerceAtLeast(0), containerColor = Color.White, edgePadding = 4.dp, minTabWidth = 64.dp, divider = {},
            indicator = { if (chosen >= 0) TabRowDefaults.PrimaryIndicator(Modifier.tabIndicatorOffset(chosen, matchContentSize = true), width = Dp.Unspecified) }) {
            sections.forEachIndexed { index, (path, name) ->
                Tab(index == chosen, { office.show(path) }, text = { Text(name) }, unselectedContentColor = Ink.soft)
            }
        }
    }
    Box(Modifier.fillMaxSize()) {
        office.view?.let { page ->
            key(page) {
                AndroidView({ (page.parent as? ViewGroup)?.removeView(page); page },
                    Modifier.fillMaxSize().semantics { contentDescription = "业务页面" }, onRelease = { (it.parent as? ViewGroup)?.removeView(it) })
            }
        }
        if (office.failed) {
            Box(Modifier.fillMaxSize().background(Ink.tint), Alignment.Center) {
                Panel(Modifier.padding(24.dp)) {
                    Text("暂时无法连接", style = MaterialTheme.typography.titleMedium)
                    Hint("请检查网络后重试。业务操作不会自动补交，上次提交没有收到回执时请先核对记录。")
                    BigButton("重新连接") { office.retry() }
                }
            }
        } else if (!office.ready) {
            Box(Modifier.fillMaxSize().background(Ink.tint), Alignment.Center) { CircularProgressIndicator() }
        }
    }
}
