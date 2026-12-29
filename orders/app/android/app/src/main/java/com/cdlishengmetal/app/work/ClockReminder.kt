package com.cdlishengmetal.app.work

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import com.cdlishengmetal.app.data.Store
import com.cdlishengmetal.app.data.nextReminder
import java.time.ZonedDateTime

/** Reminders to clock in or out. They come from the phone itself and need no network. */
class ClockReminder : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val store = Store(context)
        val arriving = intent.action == IN
        if (store.person != null && (arriving && store.clockInReminder != null || intent.action == OUT && store.clockOutReminder != null)) {
            Notices.show(context, Notices.Kind.CLOCK, if (arriving) "该上班打卡了" else "该下班打卡了", "到达打卡地点后点开，按一下即可。已打过请忽略。")
        }
        // Also reached after a restart, an app update or a change of clock or time zone.
        schedule(context, store)
    }

    companion object {
        private const val IN = "com.cdlishengmetal.app.CLOCK_IN"
        private const val OUT = "com.cdlishengmetal.app.CLOCK_OUT"

        fun schedule(context: Context, store: Store) {
            val alarms = context.getSystemService(AlarmManager::class.java)
            for ((action, minutes) in listOf(IN to store.clockInReminder, OUT to store.clockOutReminder)) {
                fun target(number: Int) = PendingIntent.getBroadcast(context, number, Intent(context, ClockReminder::class.java).setAction(action),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
                val at = minutes?.let { nextReminder(ZonedDateTime.now(), it, store.workdays) }?.toInstant()?.toEpochMilli()
                if (at == null) {
                    alarms.cancel(target(0))
                    alarms.cancel(target(1))
                } else if (Build.VERSION.SDK_INT < 31) {
                    alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, target(0))
                } else {
                    // Exact alarms need a special permission here. The first is on time within ten minutes but waits while the
                    // phone sleeps deeply, the second reaches a sleeping phone. Whichever comes first moves both to the next day.
                    alarms.setWindow(AlarmManager.RTC_WAKEUP, at, 10 * 60_000L, target(0))
                    alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, target(1))
                }
            }
        }
    }
}
