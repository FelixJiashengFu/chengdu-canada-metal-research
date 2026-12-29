package com.cdlishengmetal.app.work

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import com.cdlishengmetal.app.data.Advice

/** App stores deliver updates themselves and do not allow an app to replace itself. */
object Updates {
    const val FROM_STORE = true

    suspend fun check(context: Context): Update? = try {
        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + context.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        null
    } catch (_: ActivityNotFoundException) {
        throw Advice("没有找到应用商店，请在商店里搜索「立圣业务」。")
    }
}
