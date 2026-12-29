package com.cdlishengmetal.app.work

import android.Manifest.permission.POST_NOTIFICATIONS
import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager.PERMISSION_GRANTED
import android.os.Build
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.cdlishengmetal.app.MainActivity
import com.cdlishengmetal.app.R

/** Notifications carry counts only. A locked screen must not show who the customers are. */
object Notices {
    enum class Kind(val number: Int, val channel: String, val target: String) {
        ENQUIRIES(1, "work", "orders"), FOLLOW_UPS(2, "work", "deals/due"), SIGN_IN(3, "work", ""), CLOCK(4, "clock", "clock"),
    }

    fun prepare(context: Context) = NotificationManagerCompat.from(context).createNotificationChannelsCompat(listOf(
        NotificationChannelCompat.Builder("work", NotificationManagerCompat.IMPORTANCE_DEFAULT).setName("询价与跟进")
            .setDescription("新询价和当天到期的跟进，只显示数量").build(),
        NotificationChannelCompat.Builder("clock", NotificationManagerCompat.IMPORTANCE_HIGH).setName("打卡提醒")
            .setDescription("按您设定的时间提醒上下班打卡").build(),
    ))

    fun allowed(context: Context) = NotificationManagerCompat.from(context).areNotificationsEnabled() &&
        (Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(context, POST_NOTIFICATIONS) == PERMISSION_GRANTED)

    @SuppressLint("MissingPermission") // Checked by `allowed`.
    fun show(context: Context, kind: Kind, title: String, text: String) {
        if (!allowed(context)) return
        val open = Intent(context, MainActivity::class.java).putExtra(MainActivity.OPEN, kind.target)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        NotificationManagerCompat.from(context).notify(kind.number, NotificationCompat.Builder(context, kind.channel)
            .setSmallIcon(R.drawable.ic_notice).setColor(0xFF0B4A94.toInt()).setContentTitle(title).setContentText(text).setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(context, kind.number, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
            .build())
    }

    fun clear(context: Context) = NotificationManagerCompat.from(context).cancelAll()
}
