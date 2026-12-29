package com.cdlishengmetal.app.data

import android.content.Context
import androidx.core.content.edit
import org.json.JSONObject

data class Person(val id: Long, val name: String, val owner: Boolean, val attendanceOnly: Boolean) {
    constructor(json: JSONObject) : this(
        json.getLong("id"), json.getString("name"), json.optString("role") == "owner", json.optBoolean("attendanceOnly"),
    )
}

/** `id` is the server's name for the key. */
data class SavedKey(val id: String, val person: Long, val name: String)

/** Choices kept on this phone. No customer data and no login code is written here. */
class Store(context: Context) {
    private val saved = context.getSharedPreferences("lisheng", Context.MODE_PRIVATE)

    var consent: Int
        get() = saved.getInt("consent", 0)
        set(value) = saved.edit(commit = true) { putInt("consent", value) }

    var locationConsent: Boolean
        get() = saved.getBoolean("locationConsent", false)
        set(value) = saved.edit { putBoolean("locationConsent", value) }

    fun refusedAt(permission: String) = saved.getLong("refused-$permission", 0)
    fun refused(permission: String) = saved.edit { putLong("refused-$permission", System.currentTimeMillis()) }

    var person: Person?
        get() = saved.getString("person", null)?.let { Person(JSONObject(it)) }
        set(value) = saved.edit {
            if (value == null) remove("person") else putString("person", JSONObject()
                .put("id", value.id).put("name", value.name).put("role", if (value.owner) "owner" else "staff")
                .put("attendanceOnly", value.attendanceOnly).toString())
        }

    /** A phone holds one fingerprint key. It stays after signing out, so that it can sign the person in again. */
    var deviceKey: SavedKey?
        get() = saved.getString("key", null)?.let { SavedKey(it, saved.getLong("keyPerson", 0), saved.getString("keyName", "").orEmpty()) }
        set(value) = saved.edit {
            putString("key", value?.id); putLong("keyPerson", value?.person ?: 0); putString("keyName", value?.name)
        }

    var workNotices: Boolean
        get() = saved.getBoolean("workNotices", false)
        set(value) = saved.edit { putBoolean("workNotices", value) }

    /** What the last check saw, so that each change is announced once. */
    var seenEnquiries: Int
        get() = saved.getInt("seenEnquiries", 0)
        set(value) = saved.edit { putInt("seenEnquiries", value) }
    var remindedOn: String
        get() = saved.getString("remindedOn", "").orEmpty()
        set(value) = saved.edit { putString("remindedOn", value) }

    /** Whether an expired sign-in has already been announced. */
    var expiryTold: Boolean
        get() = saved.getBoolean("expiryTold", false)
        set(value) = saved.edit { putBoolean("expiryTold", value) }

    /** Minutes after midnight, or null when switched off. */
    var clockInReminder: Int?
        get() = saved.getInt("clockIn", -1).takeIf { it >= 0 }
        set(value) = saved.edit { putInt("clockIn", value ?: -1) }
    var clockOutReminder: Int?
        get() = saved.getInt("clockOut", -1).takeIf { it >= 0 }
        set(value) = saved.edit { putInt("clockOut", value ?: -1) }
    /** ISO weekdays, Monday is 1. */
    var workdays: Set<Int>
        get() = saved.getString("workdays", "12345").orEmpty().map { it.digitToInt() }.toSet()
        set(value) = saved.edit { putString("workdays", value.sorted().joinToString("")) }

    /** Consent and reminders belong to the person who gave them. */
    fun forgetPerson() = saved.edit {
        for (key in listOf("person", "locationConsent", "workNotices", "seenEnquiries", "remindedOn", "expiryTold", "clockIn", "clockOut", "workdays")) remove(key)
    }
}
