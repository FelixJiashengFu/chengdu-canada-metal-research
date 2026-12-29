package com.cdlishengmetal.app.data

import android.Manifest.permission.ACCESS_COARSE_LOCATION
import android.Manifest.permission.ACCESS_FINE_LOCATION
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager.PERMISSION_GRANTED
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.Looper
import android.os.SystemClock
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.withTimeoutOrNull

/** Reads one position when asked. Nothing is followed, stored or read in the background. */
class Locator(private val context: Context) {
    private val manager = context.getSystemService(LocationManager::class.java)

    val precise get() = granted(ACCESS_FINE_LOCATION)
    val approximateOnly get() = !precise && granted(ACCESS_COARSE_LOCATION)
    private fun granted(name: String) = ContextCompat.checkSelfPermission(context, name) == PERMISSION_GRANTED

    /** Returns as soon as the error is within `wanted` metres, otherwise the best position after 20 seconds. */
    @SuppressLint("MissingPermission") // The caller has asked for permission, `precise` is checked here.
    suspend fun current(wanted: Int): Location {
        if (!precise) throw Advice("没有精确位置权限，无法核对打卡地点。")
        if (!LocationManagerCompat.isLocationEnabled(manager)) throw Advice("手机的定位服务没有打开，请打开后再试。")
        val sources = buildList {
            if (Build.VERSION.SDK_INT >= 31) add(LocationManager.FUSED_PROVIDER)
            add(LocationManager.GPS_PROVIDER)
            add(LocationManager.NETWORK_PROVIDER)
        }.filter { it in manager.allProviders && manager.isProviderEnabled(it) }
        if (sources.isEmpty()) throw Advice("手机没有可用的定位方式，请检查定位设置。")

        val started = SystemClock.elapsedRealtimeNanos()
        val good = CompletableDeferred<Unit>()
        var best: Location? = null
        val listener = object : LocationListener {
            override fun onLocationChanged(found: Location) {
                // A cached position from before the tap says nothing about where the person is now.
                if (found.elapsedRealtimeNanos < started || !found.hasAccuracy() || found.accuracy <= 0) return
                if (best.let { it == null || found.accuracy < it.accuracy }) best = found
                if (found.accuracy <= wanted) good.complete(Unit)
            }
            // Older systems call these without a default implementation.
            override fun onProviderEnabled(provider: String) = Unit
            override fun onProviderDisabled(provider: String) = Unit
            @Deprecated("Required before Android 10") override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) = Unit
        }
        try {
            for (source in sources) manager.requestLocationUpdates(source, 500L, 0f, listener, Looper.getMainLooper())
            withTimeoutOrNull(20_000) { good.await() }
        } finally {
            manager.removeUpdates(listener)
        }
        val found = best ?: throw Advice("定位超时。请到信号较好的位置，再点一次。")
        @Suppress("DEPRECATION")
        if (if (Build.VERSION.SDK_INT >= 31) found.isMock else found.isFromMockProvider) {
            throw Advice("检测到模拟位置，不能打卡。请关闭虚拟定位应用后再试。")
        }
        return found
    }
}
