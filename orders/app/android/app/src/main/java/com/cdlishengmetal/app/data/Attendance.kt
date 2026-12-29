package com.cdlishengmetal.app.data

import android.os.SystemClock
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.YearMonth
import java.time.ZoneId
import java.time.ZonedDateTime
import java.util.UUID
import kotlin.math.ceil
import kotlin.math.min
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

/** The working day follows Chengdu, wherever the phone is. */
val chengdu: ZoneId = ZoneId.of("Asia/Shanghai")
fun moment(seconds: Long): ZonedDateTime = Instant.ofEpochSecond(seconds).atZone(chengdu)

data class Site(val id: Long, val name: String, val radius: Int) {
    /** The server refuses anything less exact than this. */
    val accuracy get() = min(100, radius)
}
data class Stop(val site: Long, val name: String, val distance: Int, val accuracy: Int)
data class Shift(val id: Long, val day: String, val start: Long, val end: Long?, val startSite: Stop, val endSite: Stop?)

private fun <T> JSONArray.map(read: (JSONObject) -> T) = List(length()) { read(getJSONObject(it)) }
private fun stop(json: JSONObject) = Stop(json.getLong("id"), json.getString("name"), json.getInt("distance"), json.getInt("accuracy"))
private fun shift(json: JSONObject) = Shift(
    json.getLong("id"), json.getString("day"), json.getLong("clockIn"), if (json.isNull("clockOut")) null else json.getLong("clockOut"),
    stop(json.getJSONObject("inSite")), json.optJSONObject("outSite")?.let(::stop),
)

/** Clocking in and out, and the person's own shifts. The rules match the web page. */
class Attendance(private val scope: CoroutineScope, private val locator: Locator, private val person: Person) {
    enum class Tone { PLAIN, GOOD, BAD }
    data class Note(val text: String, val tone: Tone = Tone.PLAIN)

    var loaded by mutableStateOf(false); private set
    var open by mutableStateOf<Shift?>(null); private set
    var sites by mutableStateOf(emptyList<Site>()); private set
    var site by mutableStateOf<Site?>(null); private set
    var note by mutableStateOf<Note?>(null); private set
    var working by mutableStateOf(false); private set
    /** A punch was sent and no clear answer came back. Nothing more is sent until the server has been asked. */
    var uncertain by mutableStateOf(false); private set

    var month by mutableStateOf(YearMonth.now(chengdu)); private set
    var shifts by mutableStateOf(emptyList<Shift>()); private set
    var seconds by mutableStateOf(0L); private set
    var more by mutableStateOf<Long?>(null); private set
    var reading by mutableStateOf(false); private set

    /** Why the list below may be out of date. */
    var listProblem by mutableStateOf<String?>(null); private set

    private data class Punch(val key: String, val id: String, val shift: Long?)
    private var punch: Punch? = null
    private var clockOffset = 0L
    private var reader: Job? = null

    fun now(): ZonedDateTime = Instant.ofEpochMilli(SystemClock.elapsedRealtime() + clockOffset).atZone(chengdu)

    init { clockOffset = System.currentTimeMillis() - SystemClock.elapsedRealtime() }

    fun choose(chosen: Site) { site = chosen; note = null }

    fun refresh() {
        if (working) return
        read(month)
    }

    fun show(chosen: YearMonth) {
        if (working || chosen > YearMonth.from(now())) return
        read(chosen)
    }

    fun loadMore() { more?.let { read(month, it) } }

    private fun read(chosen: YearMonth, before: Long? = null) {
        reader?.cancel()
        reader = scope.launch {
            reading = true
            try {
                val data = Api.call("attendance", range(chosen).put("member", person.id).apply { before?.let { put("before", it) } })
                val rows = data.getJSONArray("rows").map(::shift)
                shifts = if (before == null) rows else shifts + rows
                month = chosen
                listProblem = null
                seconds = data.getJSONObject("summary").getLong("seconds")
                more = if (data.isNull("next")) null else data.getLong("next")
                val asked = uncertain
                val now = data.optJSONObject("open")?.getLong("id")
                // The punch without an answer did arrive, so its number must not be used for another one.
                if (punch?.let { if (it.shift == null) now != null else now != it.shift } == true) punch = null
                apply(data)
                if (asked) note = Note("已核对服务器记录，当前" + (if (open == null) "未在岗" else "在岗") + "。确认没有登记后再打卡。")
                else if (note?.tone == Tone.BAD) note = null
            } catch (error: ApiError) {
                // The receipt of a punch stays. The next tap would otherwise start the opposite punch.
                if (note?.tone == Tone.GOOD) listProblem = explain(error) else note = Note(explain(error), Tone.BAD)
            } finally {
                reading = false
            }
        }
    }

    private fun range(chosen: YearMonth): JSONObject {
        val today = now().toLocalDate()
        val last = chosen.atEndOfMonth()
        return JSONObject().put("from", chosen.atDay(1).toString()).put("to", (if (last > today) today else last).toString())
    }

    private fun apply(data: JSONObject) {
        clockOffset = data.getLong("now") * 1000 - SystemClock.elapsedRealtime()
        open = data.optJSONObject("open")?.let(::shift)
        // The owner also receives sites that are switched off.
        sites = data.getJSONArray("sites").map { it }.filter { it.optBoolean("active", true) }
            .map { Site(it.getLong("id"), it.getString("name"), it.getInt("radius")) }
        val wanted = site?.id ?: open?.startSite?.site
        site = sites.firstOrNull { it.id == wanted } ?: sites.singleOrNull()
        loaded = true
        uncertain = false
    }

    /** `leaving` is the shift the person saw when agreeing to clock out, or null to clock in. */
    fun punch(leaving: Shift?, visible: () -> Boolean) {
        val place = site ?: return
        if (working || uncertain) return
        reader?.cancel()
        working = true
        scope.launch {
            var sent = false
            try {
                note = Note("正在获取本次位置…")
                val spot = locator.current(min(30, place.accuracy))
                if (!visible()) { note = Note("定位已停止。请保持 APP 在前台，再点一次。"); return@launch }
                if (spot.accuracy > place.accuracy) {
                    throw Advice("定位误差约 ${ceil(spot.accuracy).toInt()} 米，精度不足，没有打卡。请开启精确定位，或到开阔位置再试。")
                }
                // Repeating a punch after a lost answer reuses its number, so the server records it once.
                val kind = if (leaving == null) "in" else "out"
                val key = "$kind:${leaving?.id}:${place.id}"
                val current = punch?.takeIf { it.key == key } ?: Punch(key, UUID.randomUUID().toString(), leaving?.id).also { punch = it }
                note = Note("定位完成，等待服务器确认…")
                sent = true
                val answer = Api.call("attendance-punch", JSONObject().put("kind", kind).put("siteId", place.id).put("requestId", current.id)
                    .put("location", JSONObject().put("latitude", spot.latitude).put("longitude", spot.longitude).put("accuracy", spot.accuracy.toDouble()))
                    .apply { leaving?.let { put("shiftId", it.id) } })
                punch = null
                apply(answer)
                val row = shift(answer.getJSONObject("row"))
                if (answer.optBoolean("repeated") && if (leaving == null) open?.id != row.id else open != null) {
                    note = Note("上次请求已经登记，当前班次已变化。请核对记录，没有新增打卡。")
                    read(YearMonth.from(now()))
                    return@launch
                }
                val at = moment(if (leaving == null) row.start else row.end ?: row.start).toLocalTime()
                note = Note((if (leaving == null) "上班" else "下班") + "打卡成功 · $at · " + (if (leaving == null) row.startSite else row.endSite ?: row.startSite).name +
                    (if (answer.optBoolean("repeated")) "（此前已登记）" else ""), Tone.GOOD)
                read(YearMonth.from(now()))
            } catch (error: Exception) {
                if (error is kotlinx.coroutines.CancellationException) throw error
                val reason = (error as? ApiError)?.reason
                uncertain = sent && reason in unclear
                note = Note(if (sent && (error as? ApiError)?.unanswered == true) "没有收到确认，可能已经登记。请先点「核对本次打卡」。" else explain(error), Tone.BAD)
            } finally {
                working = false
            }
        }
    }

    private companion object {
        val unclear = setOf("no_answer", "unavailable", "shift_changed", "already_in", "not_clocked_in", "punch_conflict", "site_missing")
    }
}

fun duration(seconds: Long): String {
    val hours = seconds / 3600
    val minutes = seconds % 3600 / 60
    return if (hours > 0) "$hours 小时 $minutes 分" else "$minutes 分钟"
}

/** The next time of day on one of the chosen weekdays, strictly after `from`. */
fun nextReminder(from: ZonedDateTime, minutes: Int, days: Set<Int>): ZonedDateTime? =
    (0..7L).map { from.toLocalDate().plusDays(it).at(minutes, from.zone) }.firstOrNull { it > from && it.dayOfWeek.value in days }

private fun LocalDate.at(minutes: Int, zone: ZoneId) = atTime(LocalTime.of(minutes / 60, minutes % 60)).atZone(zone)
