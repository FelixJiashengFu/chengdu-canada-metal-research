package com.cdlishengmetal.app.data

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.webkit.MimeTypeMap
import androidx.core.content.FileProvider
import java.io.File

/** Exports and attachments saved from the business pages. Each account sees only its own. */
class Files(private val context: Context, person: Person) {
    private val folder = File(context.filesDir, "documents/${person.id}")

    fun list(): List<File> = folder.listFiles()?.filter { it.isFile }?.sortedByDescending { it.lastModified() }.orEmpty()

    fun save(name: String, bytes: ByteArray): File {
        folder.mkdirs()
        val clean = cleanName(name)
        val stem = clean.substringBeforeLast('.')
        val ending = clean.substringAfterLast('.', "").let { if (it.isEmpty()) "" else ".$it" }
        val target = generateSequence(0) { it + 1 }
            .map { File(folder, if (it == 0) clean else "$stem ($it)$ending") }.first { !it.exists() }
        val partial = File(context.cacheDir, "saving-${System.nanoTime()}")
        try {
            partial.writeBytes(bytes)
            if (!partial.renameTo(target)) partial.copyTo(target)
        } finally {
            partial.delete()
        }
        return target
    }

    fun type(file: File) = MimeTypeMap.getSingleton().getMimeTypeFromExtension(file.extension.lowercase()) ?: "application/octet-stream"
    private fun address(file: File): Uri = FileProvider.getUriForFile(context, context.packageName + ".files", file)

    fun open(file: File) = launch(Intent(Intent.ACTION_VIEW).setDataAndType(address(file), type(file)), "手机里没有能打开这种文件的应用，可以先分享到电脑或 WPS。")

    fun share(file: File) = launch(Intent.createChooser(Intent(Intent.ACTION_SEND).setType(type(file)).putExtra(Intent.EXTRA_STREAM, address(file))
        .apply { clipData = android.content.ClipData.newRawUri(file.name, address(file)) }, file.name), "没有可以分享的应用。")

    private fun launch(intent: Intent, otherwise: String) = try {
        context.startActivity(intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (_: ActivityNotFoundException) {
        throw Advice(otherwise)
    }

    companion object {
        /** File names come from a web page and must stay inside the folder. */
        fun cleanName(name: String): String =
            name.replace(Regex("""[\\/:*?"<>|\p{Cntrl}]"""), "_").trim().trimStart('.').takeLast(120).ifEmpty { "文件" }
    }
}
