package com.cdlishengmetal.app

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.BySelector
import androidx.test.uiautomator.Configurator
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.regex.Pattern
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.FixMethodOrder
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.MethodSorters

/**
 * Uses the optimised app from the outside, as a person would, against the demo system.
 * The steps build on each other. Started by tests/phone.sh.
 */
@RunWith(AndroidJUnit4::class)
@FixMethodOrder(MethodSorters.NAME_ASCENDING)
class PhoneTest {
    private val given = InstrumentationRegistry.getArguments()
    private val phone = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation())
    private val app = "com.cdlishengmetal.app.trial"

    private fun start() {
        phone.executeShellCommand("am start -n $app/com.cdlishengmetal.app.MainActivity")
        assertTrue(phone.wait(Until.hasObject(By.pkg(app).depth(0)), 20_000))
    }

    private fun see(what: BySelector, seconds: Long = 20): UiObject2 =
        phone.wait(Until.findObject(what), seconds * 1000) ?: throw AssertionError("Not on screen: $what. Shown instead: ${shown()}").also { shot("failed-${System.currentTimeMillis() / 1000}") }
    /** The apps and texts on screen, so that the log alone explains a failure. It is all demo data. */
    private fun shown(): String {
        val screen = ByteArrayOutputStream().also { phone.dumpWindowHierarchy(it) }.toString("UTF-8")
        fun all(name: String) = Regex(" $name=\"([^\"]+)\"").findAll(screen).map { it.groupValues[1] }.distinct().joinToString(" | ")
        return "${all("package")}: ${all("text")}".take(1500)
    }
    private fun see(text: String, seconds: Long = 20) = see(By.text(text), seconds)
    private fun seePart(text: String, seconds: Long = 20) = see(By.textContains(text), seconds)
    private fun tap(text: String) = see(text).click()
    private fun gone(part: String) = assertTrue("Still on screen: $part", phone.wait(Until.gone(By.textContains(part)), 10_000))

    /** Scrolls down until the text is on screen. */
    private fun find(what: BySelector): UiObject2 {
        repeat(8) {
            phone.wait(Until.findObject(what), 1500)?.let { found -> return found }
            phone.swipe(phone.displayWidth / 2, phone.displayHeight * 7 / 10, phone.displayWidth / 2, phone.displayHeight * 4 / 10, 30)
        }
        return see(what, 2)
    }
    private fun find(text: String) = find(By.text(text))
    /**
     * The app explains a permission just before Android asks for it. Android's window then hides the app from the test, though not from a person.
     * So this looks at once, without the usual wait for a quiet screen.
     */
    private fun seeExplanation(title: String) {
        val settings = Configurator.getInstance()
        val usual = settings.getWaitForIdleTimeout()
        settings.setWaitForIdleTimeout(0)
        try { seePart(title) } finally { settings.setWaitForIdleTimeout(usual) }
    }
    /** The system ignores a tap while its permission window is still opening. */
    private fun allow(button: String) {
        val wanted = By.res(Pattern.compile(".*$button"))
        see(wanted)
        repeat(5) { Thread.sleep(1000); phone.findObject(wanted)?.click() ?: return }
    }
    /**
     * From 9 to 21 o'clock in China the follow-up reminder arrives together with the enquiry one, and Android closes both into one group.
     * A tap on the closed group only opens the app, so it is unfolded first.
     */
    private fun unfoldNotices() {
        if (!phone.hasObject(By.textContains("今天要跟进"))) return
        val button = By.res("android:id/expand_button")
        generateSequence(seePart("有新的询价")) { it.parent }.firstNotNullOfOrNull { it.findObject(button) }?.click()
        Thread.sleep(1000)
    }
    private fun shot(name: String) { phone.waitForIdle(); phone.executeShellCommand("screencap -p /sdcard/shots/$name.png") }

    /** Asks tests/server.mjs to move the phone, touch the sensor, cut the network or end all sessions. */
    private fun tool(name: String) = (URL("https://localhost:8799/test/$name").openConnection() as HttpURLConnection).run {
        assertEquals(200, responseCode)
        disconnect()
    }
    private fun touchSensor() { Thread.sleep(800); tool("finger"); Thread.sleep(300); tool("lift") }

    private fun enter(text: String) {
        see(By.clazz("android.widget.EditText")).text = text
        tap("登录")
    }
    private fun signOut() { tap("我的"); find("退出登录").click(); tap("退出"); see("登录码或开通链接") }

    @Test fun a_agreesAndSignsIn() {
        start()
        see("个人信息保护提示"); shot("01-consent")
        tap("隐私政策"); see("一、我们处理哪些个人信息"); shot("02-privacy"); phone.pressBack()
        tap("同意并继续")
        see("登录码或开通链接"); shot("03-sign-in")
        enter("0".repeat(40))
        seePart("登录码不对")
        enter(given.getString("code")!!.chunked(5).joinToString("-"))
        seePart("今天要跟进", 40); shot("04-home")
    }

    @Test fun b_savesAttachmentsAndPrints() {
        start()
        tap("询价"); seePart("留言").click()
        seePart("下载附件").click()
        seePart("已保存到「文件」"); shot("05-attachment")
        phone.pressBack(); gone("下载附件"); seePart("询价收件箱")
        tap("文件"); seePart(".png"); shot("06-files")
        tap("业务"); tap("业务单"); seePart("一层大堂感应门").click()
        seePart("报价"); shot("07-job")
        find(By.textContains("-1")).click()
        // At the top of the page. Scrolling before the page has loaded would move past it.
        seePart("打印或存为 PDF", 40).click()
        assertTrue("The print window did not open", phone.wait(Until.hasObject(By.pkg("com.android.printspooler")), 30_000))
        Thread.sleep(4000); shot("08-print")
        phone.pressBack()
        seePart("打印或存为 PDF")
        // Leaving a job goes back to the list, not out of the app.
        phone.pressBack(); phone.pressBack(); seePart("别墅楼梯扶手")
        tap("统计"); seePart("近 12 个月"); shot("09-report")
        // A page that failed to load must recover from the app's own button.
        phone.executeShellCommand("am force-stop $app"); tool("offline"); start()
        see("暂时无法连接", 40); shot("09-offline"); tool("online"); tap("重新连接"); seePart("今天要跟进", 40)
    }

    @Test fun c_clocksInAndOut() {
        start()
        tool("away")
        tap("打卡"); see("未在岗"); shot("10-clock")
        tap("请选择所在的门店或工地"); tap("示例门店")
        tap("上班打卡")
        see("同意用位置核对打卡？"); shot("11-location-consent"); tap("同意")
        seeExplanation("位置权限使用说明"); shot("12-permission")
        allow("permission_allow_foreground_only_button")
        seePart("超出所选地点的打卡范围", 40); shot("13-out-of-range")
        tool("here"); Thread.sleep(3000)
        tap("上班打卡")
        seePart("上班打卡成功", 40); see("在岗"); shot("14-clocked-in")
        // An answer that never arrives must not lead to a second shift.
        tap("下班打卡"); see("确认下班打卡"); tool("offline"); tap("确认下班")
        seePart("没有收到确认", 60); shot("15-uncertain"); tool("online")
        tap("核对本次打卡"); seePart("已核对服务器记录"); see("在岗")
        tap("下班打卡"); tap("确认下班")
        seePart("下班打卡成功", 40); see("未在岗"); shot("16-clocked-out")
    }

    @Test fun d_reminds() {
        start()
        tap("我的"); see("提醒"); shot("17-me")
        tap("询价与跟进")
        seeExplanation("通知权限使用说明"); shot("18-notice-permission"); allow("permission_allow_button")
        phone.openNotification()
        seePart("有新的询价", 60); shot("19-notification"); unfoldNotices(); shot("19-notification-open"); seePart("有新的询价").click()
        seePart("询价收件箱", 40)
    }

    @Test fun e_signsInWithFingerprint() {
        enrolFinger()
        start()
        tap("我的"); find("指纹登录").click()
        see("开启指纹登录"); shot("20-fingerprint"); touchSensor()
        seePart("指纹登录已开启")
        signOut(); shot("21-fingerprint-sign-in")
        tap("指纹登录"); see("登录立圣业务"); touchSensor()
        seePart("今天要跟进", 40)
        // Ended from elsewhere: the app must return to the sign-in page.
        tool("revoke"); tap("客户")
        seePart("登录已失效", 40); shot("22-expired")
        tap("指纹登录"); see("登录立圣业务"); touchSensor()
        tap("打卡"); see("未在岗"); tool("revoke"); tap("刷新状态")
        seePart("登录已失效", 40)
        tap("指纹登录"); see("登录立圣业务"); touchSensor()
        seePart("今天要跟进", 40)
        signOut()
    }

    @Test fun f_attendanceStaffSeeOnlyTheirOwnPages() {
        start()
        // The fingerprint test may have stopped early. This step needs a signed-out app.
        if (phone.wait(Until.hasObject(By.text("登录码或开通链接")), 5000) != true) signOut()
        enter("王师傅您好，开通链接 https://localhost:8799/admin/#join=${given.getString("ticket")} 请尽快打开")
        see("先保存您的登录码"); shot("23-join")
        tap("我已把登录码保存在安全的地方"); tap("保存好了，进入")
        see("未在岗"); assertNull(phone.findObject(By.text("业务"))); assertNull(phone.findObject(By.text("文件")))
        tap("我的"); see("打卡员工"); shot("24-attendance-staff")
        find("账号与设备").click(); seePart("我的登录方式", 40); shot("25-account"); phone.pressBack(); see("打卡员工")
    }

    /** Gives the emulator a screen lock and one fingerprint through the system settings. */
    private fun enrolFinger() {
        val pin = given.getString("pin")!!
        phone.executeShellCommand("locksettings set-pin $pin")
        repeat(40) { step ->
            // The settings page of the emulator sometimes stays blank. Opening it again helps.
            if (step % 13 == 0) {
                phone.executeShellCommand("am force-stop com.android.settings")
                phone.executeShellCommand("am start -a android.settings.FINGERPRINT_ENROLL")
                Thread.sleep(3000)
            }
            val done = phone.findObject(By.text(Pattern.compile("(?i)done")))
            val button = phone.findObject(By.text(Pattern.compile("(?i)more|i agree|agree|next|start|continue|got it|ok")))
            when {
                done != null -> { done.click(); return }
                phone.hasObject(By.text(Pattern.compile("(?i).*(enter|confirm).*pin.*"))) -> { phone.executeShellCommand("input text $pin"); phone.pressEnter() }
                button != null -> button.click()
                else -> { tool("finger"); Thread.sleep(300); tool("lift") }
            }
            Thread.sleep(1200)
            if (step % 13 == 12) shot("enrol-$step")
        }
    }
}
