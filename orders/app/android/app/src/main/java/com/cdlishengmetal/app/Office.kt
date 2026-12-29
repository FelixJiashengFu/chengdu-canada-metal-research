package com.cdlishengmetal.app

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.os.PersistableBundle
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintManager
import android.util.Base64
import android.view.ViewGroup
import android.webkit.GeolocationPermissions
import android.webkit.JsResult
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.lifecycleScope
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.cdlishengmetal.app.data.Api
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** The web pages for enquiries, jobs, quotations and customers, connected to the phone by assets/bridge.js. */
class Office(private val activity: MainActivity, private val model: AppModel) {
    var view by mutableStateOf<WebView?>(null); private set
    /** The page the web part is on, as named in its own menu. */
    var section by mutableStateOf(""); private set
    var ready by mutableStateOf(false); private set
    var failed by mutableStateOf(false); private set
    var canGoBack by mutableStateOf(false); private set

    val supported = WebViewCompat.getCurrentWebViewPackage(activity) != null &&
        WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) &&
        WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)

    fun show(path: String) {
        val shown = view
        if (shown != null && ready && !failed) {
            shown.evaluateJavascript("LishengApp.go(${JSONObject.quote(path)})", null)
        } else {
            // A failed document would treat the new address as a jump within itself and load nothing.
            if (failed) close()
            ready = false
            (view ?: create()).loadUrl("${Api.origin}/admin/#/$path")
        }
    }

    fun back() { view?.evaluateJavascript("LishengApp.back()", null) }

    fun retry() {
        close()
        show(model.route ?: "home")
    }

    /** Drops the page and everything shown on it. */
    fun close() {
        view?.destroy()
        view = null
        ready = false
        failed = false
        canGoBack = false
        section = ""
    }

    @SuppressLint("SetJavaScriptEnabled") // Only the company's own pages are ever loaded here.
    private fun create() = WebView(activity).apply {
        // With a height that follows its content, a WebView reports a zero screen height and the pages' dialogs collapse.
        layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            userAgentString = "$userAgentString LishengApp/${BuildConfig.VERSION_NAME}"
        }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        val here = setOf(Api.origin)
        WebViewCompat.addWebMessageListener(this, "LishengBridge", here) { _, message, _, isMainFrame, _ ->
            if (isMainFrame) message.data?.let { receive(JSONObject(it)) }
        }
        WebViewCompat.addDocumentStartJavaScript(this, activity.assets.open("bridge.js").reader().use { it.readText() }, here)
        webViewClient = Pages()
        webChromeClient = Questions()
        view = this
    }

    private fun receive(message: JSONObject) {
        when (message.getString("type")) {
            "section" -> { section = message.getString("name"); canGoBack = message.getBoolean("back"); ready = true }
            "signin" -> model.expired()
            "offline" -> failed = true
            "file" -> save(message)
            "copy" -> copy(message.getString("text"))
            "print" -> print(message.getString("title"))
        }
    }

    private fun save(message: JSONObject) {
        val files = model.session?.files ?: return
        activity.lifecycleScope.launch {
            model.message = try {
                val file = withContext(Dispatchers.IO) { files.save(message.getString("name"), Base64.decode(message.getString("data"), Base64.DEFAULT)) }
                Message("已保存到「文件」：${file.name}", "查看") { model.tab = Tab.FILES }
            } catch (_: java.io.IOException) {
                Message("文件没有保存成功，请检查手机存储空间。")
            }
        }
    }

    /** Invitations and login codes pass through here, so the preview stays hidden. */
    fun copy(text: String) {
        val clip = ClipData.newPlainText("立圣业务", text)
        clip.description.extras = PersistableBundle().apply { putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true) }
        activity.getSystemService(ClipboardManager::class.java).setPrimaryClip(clip)
    }

    private fun print(title: String) {
        val page = view ?: return
        val document = page.createPrintDocumentAdapter(title)
        // The web page keeps its print layout until it hears that printing is over.
        val adapter = object : PrintDocumentAdapter() {
            override fun onStart() = document.onStart()
            override fun onLayout(old: PrintAttributes?, new: PrintAttributes, cancel: CancellationSignal?, callback: LayoutResultCallback, extras: Bundle?) =
                document.onLayout(old, new, cancel, callback, extras)
            override fun onWrite(pages: Array<out PageRange>, target: ParcelFileDescriptor, cancel: CancellationSignal?, callback: WriteResultCallback) =
                document.onWrite(pages, target, cancel, callback)
            override fun onFinish() {
                document.onFinish()
                page.evaluateJavascript("dispatchEvent(new Event('afterprint'))", null)
            }
        }
        activity.getSystemService(PrintManager::class.java).print(title, adapter, PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build())
    }

    private inner class Pages : WebViewClient() {
        override fun shouldOverrideUrlLoading(page: WebView, request: WebResourceRequest): Boolean {
            val address = request.url
            if ("${address.scheme}://${address.encodedAuthority}" == Api.origin && address.path?.startsWith("/admin/") == true) return false
            if (request.isForMainFrame && address.scheme in setOf("https", "tel", "mailto")) leaveFor(address)
            return true
        }

        override fun onReceivedError(page: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) failed = true
        }

        override fun onReceivedHttpError(page: WebView, request: WebResourceRequest, response: WebResourceResponse) {
            if (request.isForMainFrame) failed = true
        }

        /** The page ran out of memory or its WebView was updated. The app itself goes on. */
        override fun onRenderProcessGone(page: WebView, detail: RenderProcessGoneDetail): Boolean {
            if (page == view) { close(); failed = true } else page.destroy()
            return true
        }
    }

    private fun leaveFor(address: Uri) {
        val action = if (address.scheme == "tel") Intent.ACTION_DIAL else if (address.scheme == "mailto") Intent.ACTION_SENDTO else Intent.ACTION_VIEW
        try {
            activity.startActivity(Intent(action, address))
        } catch (_: ActivityNotFoundException) {
            model.tell("手机里没有能打开这个链接的应用。")
        }
    }

    private inner class Questions : WebChromeClient() {
        override fun onJsConfirm(page: WebView, url: String?, words: String, result: JsResult): Boolean {
            AlertDialog.Builder(activity).setMessage(words)
                .setPositiveButton("确定") { _, _ -> result.confirm() }
                .setNegativeButton("取消") { _, _ -> result.cancel() }
                .setOnCancelListener { result.cancel() }.show()
            return true
        }

        override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
            if (origin.trimEnd('/') != Api.origin) return callback.invoke(origin, false, false)
            activity.askForLocation { allowed -> callback.invoke(origin, allowed, false) }
        }
    }
}
