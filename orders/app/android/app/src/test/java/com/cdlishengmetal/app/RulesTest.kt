package com.cdlishengmetal.app

import com.cdlishengmetal.app.data.Files
import com.cdlishengmetal.app.data.Passkey
import com.cdlishengmetal.app.data.nextReminder
import java.security.KeyPairGenerator
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.time.ZonedDateTime
import org.json.JSONObject
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class RulesTest {
    private val ticket = "ab".repeat(32)

    @Test fun invitationsAreFoundInsideAMessage() {
        assertEquals(ticket, AppModel.ticketIn("请打开 https://example.test/admin/#join=$ticket 谢谢"))
        assertEquals(ticket, AppModel.ticketIn("https://example.test/admin/#setup=$ticket"))
        assertNull(AppModel.ticketIn("https://example.test/admin/#join=${ticket}0"))
        assertNull(AppModel.ticketIn("ab".repeat(20)))
    }

    @Test fun chineseSettingsSurviveTheBuild() = assertEquals("位于中国境外的", BuildConfig.STORAGE.take(7))

    @Test fun loginCodesMayBeTypedWithDashesAndSpaces() {
        val code = AppModel.newCode()
        assertEquals(40, code.length)
        assertEquals(code, AppModel.cleanCode(" " + code.uppercase().chunked(5).joinToString("-") + "\n"))
    }

    @Test fun fileNamesCannotLeaveTheFolder() {
        assertEquals("_.._etc_passwd", Files.cleanName("/../etc/passwd"))
        assertEquals("报价 A_1.csv", Files.cleanName("报价 A:1.csv"))
        assertEquals("文件", Files.cleanName(" .. "))
    }

    @Test fun remindersSkipDaysOff() {
        val friday = ZonedDateTime.parse("2026-12-25T09:00:00+08:00[Asia/Shanghai]")
        val weekdays = setOf(1, 2, 3, 4, 5)
        assertEquals("2026-12-28T08:20+08:00[Asia/Shanghai]", nextReminder(friday, 500, weekdays).toString())
        assertEquals("2026-12-25T18:00+08:00[Asia/Shanghai]", nextReminder(friday, 1080, weekdays).toString())
        assertEquals("2027-01-01T09:00+08:00[Asia/Shanghai]", nextReminder(friday, 540, setOf(5)).toString())
        assertNull(nextReminder(friday, 500, emptySet()))
    }

    @Test fun passkeyMessagesHaveTheStandardLayout() {
        val key = KeyPairGenerator.getInstance("EC").run { initialize(ECGenParameterSpec("secp256r1")); generateKeyPair().public as ECPublicKey }
        val id = ByteArray(32) { it.toByte() }
        val data = Passkey.registration("example.test", id, key)
        assertArrayEquals(Passkey.sha256("example.test".toByteArray()), data.copyOf(32))
        assertEquals(0x45, data[32].toInt())
        assertEquals(32, data[53].toInt() * 256 + data[54])
        assertArrayEquals(id, data.copyOfRange(55, 87))
        assertEquals(87 + 77, data.size)
        assertEquals(37, Passkey.assertion("example.test").size)
        assertEquals("Zm9v", JSONObject(String(Passkey.clientData("webauthn.get", "foo", "https://example.test"))).getString("challenge"))
    }
}
