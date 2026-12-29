package com.cdlishengmetal.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.LifecycleResumeEffect
import com.cdlishengmetal.app.AppModel
import com.cdlishengmetal.app.MainActivity
import com.cdlishengmetal.app.R
import com.cdlishengmetal.app.data.Attendance
import com.cdlishengmetal.app.data.Shift
import com.cdlishengmetal.app.data.Stop
import com.cdlishengmetal.app.data.duration
import com.cdlishengmetal.app.data.moment
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import kotlinx.coroutines.delay

private val clockFormat = DateTimeFormatter.ofPattern("HH:mm:ss")
private val dateFormat = DateTimeFormatter.ofPattern("yyyy-MM-dd")
private val minuteFormat = DateTimeFormatter.ofPattern("MM-dd HH:mm")

@Composable
fun ClockPage(activity: MainActivity, model: AppModel, session: AppModel.Session) {
    val attendance = session.attendance
    // Read again whenever the person returns, because the shift may have changed elsewhere.
    LifecycleResumeEffect(attendance) { attendance.refresh(); onPauseOrDispose { } }
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { PunchPanel(activity, model, attendance, session.person.name) }
        if (session.person.owner) item {
            QuietButton("团队考勤与打卡地点", Modifier.fillMaxWidth()) { model.openOffice("attendance") }
        }
        item { Month(attendance) }
        items(attendance.shifts, key = { it.id }) { ShiftRow(it) }
        if (attendance.more != null) item {
            QuietButton("载入更多", Modifier.fillMaxWidth(), !attendance.reading) { attendance.loadMore() }
        }
    }
}

@Composable
private fun PunchPanel(activity: MainActivity, model: AppModel, attendance: Attendance, name: String) {
    val now by produceState(attendance.now(), attendance) { while (true) { value = attendance.now(); delay(500) } }
    val open = attendance.open
    var leaving by remember { mutableStateOf<Shift?>(null) }
    // A position takes a while. By then someone else may have signed in, and the punch must not count for them.
    fun punch(shift: Shift?) = activity.askForLocation { allowed ->
        if (allowed) attendance.punch(shift) { activity.visible && model.session?.attendance === attendance }
    }

    Panel(padding = PaddingValues(0.dp)) {
        Column(Modifier.fillMaxWidth().background(Ink.night).padding(20.dp), Arrangement.spacedBy(4.dp)) {
            Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                Text(now.format(dateFormat) + " · 成都时间", color = Color(0xFFBCD3EF), style = MaterialTheme.typography.bodyMedium)
                if (attendance.loaded) Text(if (open == null) "未在岗" else "在岗", Modifier.background(if (open == null) Color(0x33FFFFFF) else Ink.good, MaterialTheme.shapes.small)
                    .padding(horizontal = 10.dp, vertical = 3.dp), Color.White, style = MaterialTheme.typography.labelLarge)
            }
            Text(now.format(clockFormat), color = Color.White, fontSize = 44.sp, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.displayMedium.copy(fontFeatureSettings = "tnum"))
            Text(name + (open?.let { " · 上班 ${moment(it.start).format(minuteFormat)} · ${it.startSite.name}" } ?: ""), color = Color.White)
        }
        Column(Modifier.padding(16.dp, 4.dp, 16.dp, 16.dp), Arrangement.spacedBy(12.dp)) {
            SitePicker(attendance)
            BigButton(if (attendance.working) "请稍候…" else if (open == null) "上班打卡" else "下班打卡",
                attendance.loaded && attendance.site != null && !attendance.working && !attendance.uncertain && !attendance.reading, R.drawable.ic_location) {
                if (open == null) punch(null) else leaving = open
            }
            attendance.note?.let {
                Box(Modifier.semantics { liveRegion = LiveRegionMode.Polite }) {
                    if (it.tone == Attendance.Tone.PLAIN) Hint(it.text) else Notice(it.text, it.tone == Attendance.Tone.GOOD)
                }
            }
            QuietButton(if (attendance.uncertain) "核对本次打卡" else "刷新状态", Modifier.fillMaxWidth(), !attendance.working && !attendance.reading) { attendance.refresh() }
            Hint("只在打卡时读取一次位置。记录地点、距离和误差，不保存原始坐标。")
        }
    }
    leaving?.let { shift ->
        AlertDialog({ leaving = null }, { TextButton({ leaving = null; punch(shift) }) { Text("确认下班") } }, dismissButton = { TextButton({ leaving = null }) { Text("取消") } },
            title = { Text("确认下班打卡") }, text = { Text("上班时间 ${moment(shift.start).format(minuteFormat)}。将在「${attendance.site?.name}」定位下班。") })
    }
}

@Composable
private fun SitePicker(attendance: Attendance) {
    var choosing by remember { mutableStateOf(false) }
    val site = attendance.site
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text("打卡地点", style = MaterialTheme.typography.labelLarge)
        Box {
            Row(Modifier.fillMaxWidth().heightIn(min = 48.dp).border(1.dp, Ink.line, MaterialTheme.shapes.small)
                .clickable(attendance.sites.size > 1 && !attendance.working && !attendance.uncertain) { choosing = true }.padding(12.dp),
                Arrangement.SpaceBetween, Alignment.CenterVertically) {
                Text(site?.name ?: if (!attendance.loaded) "正在载入…" else if (attendance.sites.isEmpty()) "暂无可用地点，请联系负责人设置" else "请选择所在的门店或工地")
                if (attendance.sites.size > 1) Text("更换", color = Ink.link)
            }
            DropdownMenu(choosing, { choosing = false }) {
                for (option in attendance.sites) DropdownMenuItem({ Text(option.name) }, { attendance.choose(option); choosing = false })
            }
        }
        site?.let { Hint("须在中心 ${it.radius} 米内，定位误差不超过 ${it.accuracy} 米。") }
    }
}

@Composable
private fun Month(attendance: Attendance) = Panel {
    val month = attendance.month
    Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
        TextButton({ attendance.show(month.minusMonths(1)) }, enabled = !attendance.reading) { Text("上个月") }
        Text("${month.year} 年 ${month.monthValue} 月", style = MaterialTheme.typography.titleMedium)
        TextButton({ attendance.show(month.plusMonths(1)) }, enabled = !attendance.reading && month < YearMonth.from(attendance.now())) { Text("下个月") }
    }
    attendance.listProblem?.let { Notice("记录没有更新。$it") }
    Hint(if (attendance.reading) "正在载入…" else if (attendance.shifts.isEmpty()) "这个月没有打卡记录。" else "已结束班次合计 ${duration(attendance.seconds)}。按上班日归档。")
}

@Composable
private fun ShiftRow(shift: Shift) = Panel {
    Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween) {
        Text(shift.day, style = MaterialTheme.typography.titleMedium)
        Text(shift.end?.let { duration(it - shift.start) } ?: "进行中", color = if (shift.end == null) Ink.flame else Ink.good, fontWeight = FontWeight.Bold)
    }
    HorizontalDivider(color = Ink.line)
    Event("上班", shift.start, shift.startSite)
    if (shift.end != null && shift.endSite != null) Event("下班", shift.end, shift.endSite)
}

@Composable
private fun Event(label: String, at: Long, stop: Stop) = Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
    Text(label, color = Ink.soft)
    Column {
        Text(moment(at).format(minuteFormat))
        Hint("${stop.name} · 距中心 ${stop.distance} 米 · 误差约 ${stop.accuracy} 米")
    }
}
