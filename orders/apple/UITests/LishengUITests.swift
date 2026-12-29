import XCTest

/// Every navigation starts from an untampered launch screen and uses in-memory examples.
final class LishengUITests: XCTestCase {
    @MainActor private func launch(_ extra:[String] = []) -> XCUIApplication {
        continueAfterFailure = false
        // A previous test may have been interrupted before its rotation cleanup.
        if XCUIDevice.shared.orientation != .portrait { XCUIDevice.shared.orientation = .portrait }
        let app = XCUIApplication()
        app.launchArguments = ["-AppleLanguages", "(zh-Hans)", "-AppleLocale", "zh_CN"] + extra
        app.launch()
        XCTAssertTrue(app.buttons["demo.owner"].waitForExistence(timeout: 20))
        return app
    }

    @MainActor private func control(_ app: XCUIApplication, _ id: String) -> XCUIElement {
        app.descendants(matching: .any).matching(identifier: id).firstMatch
    }

    @MainActor private func reveal(_ view: XCUIElement, in app: XCUIApplication, maxSwipes: Int = 7,
                                   file:StaticString = #filePath, line:UInt = #line) {
        _ = view.waitForExistence(timeout: 4)
        for _ in 0..<maxSwipes {
            if view.exists && view.isHittable { return }
            let frame = app.frame
            let target = view.exists ? view.frame : .zero
            let above = !target.isEmpty && target.midY < frame.midY
            // Short drags with a pause at the end do not fling past the control.
            let start = app.coordinate(withNormalizedOffset: CGVector(dx:0.7,dy:above ? 0.35 : 0.66))
            let end = app.coordinate(withNormalizedOffset: CGVector(dx:0.7,dy:above ? 0.64 : 0.37))
            start.press(forDuration:0.08,thenDragTo:end,withVelocity:.slow,thenHoldForDuration:0.20)
        }
        guard view.waitForExistence(timeout: 6), view.isHittable else {
            snapshot("unreachable-control")
            XCTFail("控件不可触达，屏幕 \(app.frame)，控件 \(view.exists ? view.frame : .zero)",file:file,line:line)
            return
        }
    }

    @MainActor private func snapshot(_ name: String) {
        let attachment = XCTAttachment(screenshot:XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    @MainActor
    func testEmployeeClockAndSignOut() {
        let app = launch()
        snapshot("01-sign-in")
        let entry = app.buttons["demo.employee"]
        reveal(entry,in:app)
        entry.tap()
        let punch = app.buttons["attendance.punch"]
        reveal(punch,in:app)
        XCTAssertFalse(app.buttons["dashboard.newDeal"].exists)
        XCTAssertFalse(app.buttons["attendance.addSite"].exists)
        XCTAssertFalse(app.tabBars.buttons["业务单"].exists)
        XCTAssertTrue(punch.label.contains("上班打卡"))
        snapshot("02-employee")
        punch.tap()
        let cancel = app.alerts.buttons["取消"]
        XCTAssertTrue(cancel.waitForExistence(timeout:5))
        cancel.tap()
        XCTAssertTrue(punch.label.contains("上班打卡"))
        for (confirmation,receipt) in [("确认上班","上班打卡成功"),("确认下班","下班打卡成功")] {
            reveal(punch,in:app)
            punch.tap()
            let submit = app.alerts.buttons[confirmation]
            XCTAssertTrue(submit.waitForExistence(timeout:5))
            submit.tap()
            let result = app.descendants(matching:.any).matching(NSPredicate(format:"label CONTAINS %@",receipt)).firstMatch
            XCTAssertTrue(result.waitForExistence(timeout:8))
            if confirmation == "确认上班" { snapshot("03-receipt") }
        }
        app.buttons["我的"].firstMatch.tap()
        let logout = app.buttons["account.logout"]
        reveal(logout,in:app)
        logout.tap()
        let confirm = app.buttons["确认退出"].firstMatch
        XCTAssertTrue(confirm.waitForExistence(timeout:6))
        confirm.tap()
        XCTAssertTrue(app.buttons["demo.owner"].waitForExistence(timeout:6))
    }

    @MainActor
    func testOwnerInboxToQuote() {
        let app = launch()
        let owner = app.buttons["demo.owner"]
        reveal(owner,in:app)
        owner.tap()
        XCTAssertTrue(control(app,"dashboard.followups").waitForExistence(timeout:10))
        snapshot("04-dashboard")
        app.buttons["询价"].firstMatch.tap()
        let inquiry = app.buttons.matching(identifier:"sales.inquiry").firstMatch
        reveal(inquiry,in:app)
        snapshot("05-inbox")
        inquiry.tap()
        let convert = app.buttons["sales.convert"]
        reveal(convert,in:app)
        convert.tap()
        let accept = app.buttons["确认转入"].firstMatch
        XCTAssertTrue(accept.waitForExistence(timeout:6))
        accept.tap()
        let offers = app.segmentedControls.buttons["报价"].firstMatch
        reveal(offers,in:app)
        snapshot("06-deal")
        offers.tap()
        let quote = app.buttons["sales.quote.new"]
        reveal(quote,in:app)
        quote.tap()
        XCTAssertTrue(app.staticTexts["报价设置"].waitForExistence(timeout:10))
        snapshot("07-quote")
    }

    @MainActor
    func testOwnerSiteDefaultRadius() {
        let app = launch()
        let entry = app.buttons["demo.owner"]
        reveal(entry,in:app)
        entry.tap()
        XCTAssertTrue(control(app,"dashboard.followups").waitForExistence(timeout:10))
        app.buttons["打卡"].firstMatch.tap()
        let addSite = app.buttons["attendance.addSite"]
        reveal(addSite,in:app)
        addSite.tap()
        let radius = control(app,"attendance.site.radius")
        XCTAssertTrue(radius.waitForExistence(timeout:6))
        XCTAssertEqual(radius.value as? String,"200")
        snapshot("08-site")
    }

    @MainActor
    func testEmployeeActivationNeedsPersonalLink() {
        let app = launch()
        let help = app.buttons["account.help"]
        reveal(help,in:app)
        help.tap()
        let join = control(app,"account.join")
        reveal(join,in:app)
        join.tap()
        let field = control(app,"activation.link")
        XCTAssertTrue(field.waitForExistence(timeout:8))
        XCTAssertFalse(app.buttons["activation.prepare"].isEnabled)
        XCTAssertFalse(app.buttons["activation.submit"].exists)
        snapshot("10-activation")
    }

    @MainActor
    func testSalesStaffPersonalAttendanceOnly() {
        let app = launch()
        let entry = app.buttons["demo.staff"]
        reveal(entry,in:app)
        entry.tap()
        XCTAssertTrue(control(app,"dashboard.followups").waitForExistence(timeout:10))
        app.buttons["打卡"].firstMatch.tap()
        XCTAssertTrue(app.buttons["attendance.punch"].waitForExistence(timeout:10))
        XCTAssertFalse(app.buttons["attendance.addSite"].exists)
        XCTAssertFalse(app.buttons["attendance.export"].exists)
        app.buttons["我的"].firstMatch.tap()
        XCTAssertTrue(control(app,"account.customers").waitForExistence(timeout:8))
        XCTAssertFalse(control(app,"account.team").exists)
        snapshot("11-staff")
    }

    @MainActor
    func testLandscapeAndReturnFromBackground() async throws {
        let app = launch()
        let employee = app.buttons["demo.employee"]
        reveal(employee,in:app)
        employee.tap()
        let punch = app.buttons["attendance.punch"]
        XCTAssertTrue(punch.waitForExistence(timeout:10))
        let device = XCUIDevice.shared
        defer { device.orientation = .portrait }
        device.orientation = .landscapeLeft
        let deadline = ContinuousClock.now.advanced(by:.seconds(12))
        while app.frame.width <= app.frame.height && ContinuousClock.now < deadline {
            try await Task.sleep(for:.milliseconds(150))
        }
        reveal(punch,in:app,maxSwipes:6)
        XCTAssertTrue(punch.isEnabled)
        XCTAssertGreaterThan(app.frame.width,app.frame.height)
        snapshot("12-landscape")
        device.press(.home)
        app.activate()
        XCTAssertTrue(app.wait(for:.runningForeground,timeout:12))
        reveal(punch,in:app,maxSwipes:6)
        XCTAssertTrue(punch.label.contains("上班打卡"))
        XCTAssertFalse(control(app,"attendance.receipt").exists)
    }

    @MainActor
    func testLargeTextAndDarkAppearance() {
        let app = launch(["-UIPreferredContentSizeCategoryName","UICTContentSizeCategoryAccessibilityM",
                          "-LishengTestDark"])
        let employee = app.buttons["demo.employee"]
        reveal(employee,in:app,maxSwipes:7)
        employee.tap()
        let punch = app.buttons["attendance.punch"]
        reveal(punch,in:app,maxSwipes:7)
        XCTAssertTrue(punch.isEnabled)
        snapshot("09-accessibility")
    }
}
