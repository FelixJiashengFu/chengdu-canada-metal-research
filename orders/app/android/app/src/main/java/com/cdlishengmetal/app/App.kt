package com.cdlishengmetal.app

import android.app.Application
import com.cdlishengmetal.app.work.Notices

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        Notices.prepare(this)
    }
}
