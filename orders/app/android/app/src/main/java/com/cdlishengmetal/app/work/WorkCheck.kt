package com.cdlishengmetal.app.work

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.cdlishengmetal.app.CONSENT
import com.cdlishengmetal.app.data.Api
import com.cdlishengmetal.app.data.ApiError
import com.cdlishengmetal.app.data.Store
import com.cdlishengmetal.app.data.chengdu
import java.time.ZonedDateTime
import java.util.concurrent.TimeUnit
import org.json.JSONObject

/**
 * Asks the server for counts about every 15 minutes, the shortest interval Android allows.
 * A push service would be faster but needs a registered developer account with every phone maker.
 */
class WorkCheck(context: Context, parameters: WorkerParameters) : CoroutineWorker(context, parameters) {
    override suspend fun doWork(): Result {
        val store = Store(applicationContext)
        val person = store.person
        if (store.consent < CONSENT || !store.workNotices || person == null || person.attendanceOnly) return Result.success()
        var newest = 0L
        val now = try {
            if (!Api.signedIn()) throw ApiError("sign_in")
            // The newest open enquiry tells whether one arrived. The count alone stays the same when another was handled.
            newest = Api.call("list", JSONObject().put("state", "new")).getJSONArray("orders").optJSONObject(0)?.getLong("seq") ?: 0
            Api.call("overview")
        } catch (error: ApiError) {
            if (error.reason == "sign_in" && !store.expiryTold) {
                Notices.show(applicationContext, Notices.Kind.SIGN_IN, "登录已过期", "重新登录后才能继续收到询价和跟进提醒。")
                store.expiryTold = true
            }
            return if (error.unanswered) Result.retry() else Result.success()
        }
        val fresh = now.getInt("fresh")
        if (newest > store.seenEnquiry) {
            Notices.show(applicationContext, Notices.Kind.ENQUIRIES, "有新的询价", "待处理询价 $fresh 条，点开查看。")
        }
        store.seenEnquiry = maxOf(newest, store.seenEnquiry)
        val clock = ZonedDateTime.now(chengdu)
        val today = clock.toLocalDate().toString()
        val due = now.getJSONObject("due")
        if (clock.hour in 9..20 && store.remindedOn != today && due.getInt("n") > 0) {
            Notices.show(applicationContext, Notices.Kind.FOLLOW_UPS, "今天要跟进 ${due.getInt("n")} 项", "其中您负责 ${due.getInt("mine")} 项，包含已逾期的。")
            store.remindedOn = today
        }
        return Result.success()
    }

    companion object {
        private const val NAME = "work-check"

        fun schedule(context: Context, on: Boolean) = WorkManager.getInstance(context).run {
            if (on) {
                enqueueUniquePeriodicWork(NAME, ExistingPeriodicWorkPolicy.UPDATE, PeriodicWorkRequestBuilder<WorkCheck>(15, TimeUnit.MINUTES)
                    .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build())
            } else {
                cancelUniqueWork(NAME)
            }
        }
    }
}
