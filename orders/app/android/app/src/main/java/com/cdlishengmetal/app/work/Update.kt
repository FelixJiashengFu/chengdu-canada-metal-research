package com.cdlishengmetal.app.work

import android.content.Context

/** `install` downloads the package, checks it and hands it to the system installer. */
class Update(val name: String, val notes: String, val size: Long, val install: suspend (Context, progress: (Float) -> Unit) -> Unit)
