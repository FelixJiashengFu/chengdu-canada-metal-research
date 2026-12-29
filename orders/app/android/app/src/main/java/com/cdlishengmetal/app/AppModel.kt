package com.cdlishengmetal.app

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.cdlishengmetal.app.data.Api
import com.cdlishengmetal.app.data.ApiError
import com.cdlishengmetal.app.data.Attendance
import com.cdlishengmetal.app.data.DeviceKey
import com.cdlishengmetal.app.data.Files
import com.cdlishengmetal.app.data.Locator
import com.cdlishengmetal.app.data.Person
import com.cdlishengmetal.app.data.Store
import com.cdlishengmetal.app.work.ClockReminder
import com.cdlishengmetal.app.work.Notices
import com.cdlishengmetal.app.work.WorkCheck
import java.security.SecureRandom
import kotlinx.coroutines.launch
import org.json.JSONObject

/** Raised whenever the privacy policy changes in a way people have to agree to again. */
const val CONSENT = 1

enum class Tab { OFFICE, CLOCK, FILES, ME }

/** What a message at the bottom of the screen can offer to do. */
class Message(val text: String, val action: String? = null, val run: () -> Unit = {})

class AppModel(application: Application) : AndroidViewModel(application) {
    /** Everything that belongs to the signed-in person. Signing out drops it as a whole. */
    class Session(val person: Person, val attendance: Attendance, val files: Files)

    val store = Store(application)
    val locator = Locator(application)

    var agreed by mutableStateOf(store.consent >= CONSENT); private set
    var session by mutableStateOf<Session?>(null); private set
    var tab by mutableStateOf(Tab.CLOCK)
    var message by mutableStateOf<Message?>(null)
    /** Why the person has to sign in again, shown on the sign-in page. */
    var notice by mutableStateOf<String?>(null)
    /** The page the web part should show next. */
    var route by mutableStateOf<String?>(null)

    /** The invitation being opened and the login code shown for it. Kept, so that going back does not change the code. */
    var joining by mutableStateOf<Pair<String, String>?>(null); private set

    init {
        Api.onExpired = ::expired
        if (agreed) resume()
    }

    override fun onCleared() { Api.onExpired = null }

    fun agree() {
        store.consent = CONSENT
        // A new policy also needs a new answer about positions.
        store.locationConsent = false
        agreed = true
        resume()
    }

    private fun resume() {
        val person = store.person
        if (person == null || !Api.signedIn()) return
        enter(person)
        // Names and roles can change, and the owner can switch an account off.
        viewModelScope.launch {
            try {
                val latest = whoAmI()
                if (latest != person) enter(latest)
            } catch (error: ApiError) {
                if (error.reason == "sign_in") expired()
            }
        }
    }

    private suspend fun whoAmI() = Person(Api.call("status").getJSONObject("me"))

    /** Called after the server has accepted a login code, an invitation or a fingerprint. */
    suspend fun signedIn() {
        // A session without a known person must not stay, or the next start would open it under the previous name.
        val person = try { whoAmI() } catch (error: ApiError) { Api.forgetSession(); throw error }
        if (store.person?.id != person.id) {
            store.forgetPerson()
            applyReminders()
        }
        store.expiryTold = false
        notice = null
        enter(person)
    }

    private fun enter(person: Person) {
        store.person = person
        val same = session?.person?.id == person.id
        session = Session(person, if (same) session!!.attendance else Attendance(viewModelScope, locator, person), Files(getApplication(), person))
        if (!same) tab = if (person.attendanceOnly) Tab.CLOCK else Tab.OFFICE
    }

    suspend fun signIn(code: String) {
        Api.call("login", JSONObject().put("code", code))
        signedIn()
    }

    fun open(ticket: String) { if (joining?.first != ticket) joining = ticket to newCode() }

    suspend fun join() {
        val (ticket, code) = joining ?: return
        try {
            Api.call("activate", JSONObject().put("ticket", ticket).put("code", code))
        } catch (error: ApiError) {
            // The first answer may have been lost after the server had already accepted this code.
            if (error.reason != "invitation") throw error
            try { Api.call("login", JSONObject().put("code", code)) } catch (_: ApiError) { throw error }
        }
        signedIn()
        joining = null
    }

    /** The server no longer accepts the session. Reminders stay as they are for the next sign-in. */
    fun expired() {
        if (session == null) return
        Api.forgetSession()
        notice = "登录已失效，请重新登录。"
        leave()
    }

    suspend fun signOut() {
        try {
            Api.call("logout")
        } catch (error: ApiError) {
            // Without an answer the session could stay open on the server, so the person has to know.
            if (error.reason != "sign_in") throw error
        }
        clear()
    }

    private fun clear() {
        Api.forgetSession()
        store.forgetPerson()
        applyReminders()
        Notices.clear(getApplication())
        leave()
    }

    private fun leave() {
        route = null
        session = null
    }

    /** Works without a connection too. Everything about the person leaves this phone except the files they saved. */
    suspend fun withdrawConsent(key: DeviceKey) {
        try { if (Api.signedIn()) Api.call("logout") } catch (_: ApiError) { }
        clear()
        key.forget()
        store.consent = 0
        agreed = false
    }

    fun openOffice(path: String) {
        route = path
        tab = Tab.OFFICE
    }

    /** Follows a notification. */
    fun follow(target: String) {
        val person = session?.person ?: return
        when {
            target == "clock" -> { tab = Tab.CLOCK; session?.attendance?.refresh() }
            target.isNotEmpty() && !person.attendanceOnly -> openOffice(target)
        }
    }

    fun applyReminders() {
        WorkCheck.schedule(getApplication(), store.workNotices)
        ClockReminder.schedule(getApplication(), store)
    }

    fun tell(text: String) { message = Message(text) }

    companion object {
        /** 160 random bits, in the form the server expects. */
        fun newCode(): String = ByteArray(20).also(SecureRandom()::nextBytes).joinToString("") { "%02x".format(it) }

        fun cleanCode(typed: String) = typed.lowercase().filterNot { it.isWhitespace() || it == '-' }

        /** Accepts the whole link, also with words around it as chat apps like to add. */
        fun ticketIn(text: String): String? = Regex("[#&](?:join|setup)=([a-f0-9]{64})(?![a-f0-9])").find(text)?.groupValues?.get(1)
    }
}
