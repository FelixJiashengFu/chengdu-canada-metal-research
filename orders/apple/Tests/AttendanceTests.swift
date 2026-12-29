import XCTest
import CoreLocation
@testable import Lisheng

@MainActor
private final class AttendanceTestLocation: AttendanceLocating {
    var calls = 0
    var problem: AttendanceLocationError?
    var pause = false
    private(set) var waiting: CheckedContinuation<Void, Never>?

    func locate() async throws -> CLLocation {
        calls += 1
        if let problem { throw problem }
        if pause { await withCheckedContinuation { waiting = $0 } }
        return CLLocation(coordinate: CLLocationCoordinate2D(latitude: 10.25, longitude: 140.25),
                          altitude: 0, horizontalAccuracy: 5, verticalAccuracy: 8, timestamp: Date())
    }
    func cancel() {
        // Deliberately let a successful fix race with dismissal. The store
        // must reject it even if the user has already returned to the screen.
        let continuation = waiting
        waiting = nil
        continuation?.resume()
    }
}

@MainActor
private final class AttendanceTestTransport: ConsoleTransport {
    let backend = AttendanceDemo()
    let user = Member(id: 3, name: "小陈（演示）", role: "staff", attendanceOnly: true)
    enum Drop { case beforeSave, afterSave }
    var drop: Drop?
    var keys: [String] = []
    var pauseNextHistory = false
    var failNextHistory = false
    private(set) var historyReads = 0
    private(set) var reading: CheckedContinuation<Void, Never>?

    func resumeRead() {
        let continuation = reading
        reading = nil
        continuation?.resume()
    }

    func invalidate() { resumeRead() }

    func send(_ action: String, data: Data) async throws -> Data {
        switch action {
        case "login": return Data(#"{"ok":true}"#.utf8)
        case "logout": return Data(#"{"ok":true}"#.utf8)
        case "status": return try JSONSerialization.data(withJSONObject: ["me": JSONSerialization.jsonObject(with: JSONEncoder().encode(user))])
        default: break
        }
        if action == "attendance" {
            historyReads += 1
            if pauseNextHistory {
                pauseNextHistory = false
                await withCheckedContinuation { reading = $0 }
                try Task.checkCancellation()
            }
            if failNextHistory { failNextHistory = false; throw APIError("network") }
        }
        let body = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
        if action == "attendance-punch" {
            keys.append(try XCTUnwrap(body["requestId"] as? String))
            if drop == .beforeSave { drop = nil; throw APIError("no_answer") }
        }
        let result = try backend.response(action, body, user: user)
        if action == "attendance-punch" && drop == .afterSave {
            drop = nil
            throw APIError("no_answer")
        }
        return try JSONSerialization.data(withJSONObject: result)
    }
}

final class AttendanceTests: XCTestCase {
    private let manager = Member(id: 1, name: "示例负责人", role: "owner")
    private let staff = Member(id: 3, name: "示例员工", role: "staff", attendanceOnly: true)

    @MainActor
    private func waitFor(_ condition: () -> Bool) async throws {
        let deadline = ContinuousClock.now.advanced(by: .seconds(3))
        while !condition() {
            if ContinuousClock.now >= deadline { throw APIError("test_timeout") }
            try await Task.sleep(for: .milliseconds(3))
        }
    }

    @MainActor
    func testCancelledFirstReadCoalescesRapidReentry() async throws {
        let service = AttendanceTestTransport()
        service.pauseNextHistory = true
        let session = AppSession(makeTransport: { service })
        await session.login(code: String(repeating: "a", count: 40))
        let locator = AttendanceTestLocation()
        let store = AttendanceStore(session: session, user: try XCTUnwrap(session.user), locator: locator)
        let first = Task { await store.appear() }
        defer { service.resumeRead() }
        try await waitFor { service.reading != nil }
        store.leave()
        first.cancel()
        await store.appear()
        await store.appear()
        service.resumeRead()
        await first.value
        try await waitFor { store.loaded && !store.busy }
        XCTAssertEqual(service.historyReads, 2)
        XCTAssertFalse(store.warning)
        XCTAssertEqual(locator.calls, 0)
        XCTAssertTrue(service.keys.isEmpty)
    }

    @MainActor
    func testMissingHistoryKeepsLostCheckoutLocked() async throws {
        let service = AttendanceTestTransport()
        let session = AppSession(makeTransport: { service })
        await session.login(code: String(repeating: "a", count: 40))
        let locator = AttendanceTestLocation()
        let store = AttendanceStore(session: session, user: try XCTUnwrap(session.user), locator: locator)
        await store.appear()
        store.selectedID = 1
        await store.punch(try XCTUnwrap(store.attempt))
        let shift = try XCTUnwrap(store.open)
        service.drop = .afterSave
        await store.punch(try XCTUnwrap(store.attempt))
        XCTAssertTrue(store.mustCheck)
        service.failNextHistory = true
        await store.refresh()
        XCTAssertNil(store.open)
        XCTAssertTrue(store.mustCheck)
        XCTAssertTrue(store.warning)
        XCTAssertFalse(store.canPunch)
        await store.punch(try XCTUnwrap(store.attempt))
        XCTAssertEqual(service.keys.count, 2)
        XCTAssertEqual(locator.calls, 2)
        await store.refresh()
        XCTAssertFalse(store.mustCheck)
        XCTAssertTrue(store.canPunch)
        XCTAssertNotNil(store.history.rows.first(where: { $0.id == shift.id })?.clockOut)
        XCTAssertEqual(service.keys.count, 2)
    }

    @MainActor
    func testLateLocationCannotSubmitOnCancelOrRapidReturn() async throws {
        let service = AttendanceTestTransport()
        let session = AppSession(makeTransport: { service })
        await session.login(code: String(repeating: "a", count: 40))
        let locator = AttendanceTestLocation()
        locator.pause = true
        let store = AttendanceStore(session: session, user: try XCTUnwrap(session.user), locator: locator)
        await store.appear()
        store.selectedID = 1
        defer { locator.cancel() }
        for returning in [false, true] {
            let attempt = try XCTUnwrap(store.attempt)
            let punch = Task { await store.punch(attempt) }
            try await waitFor { locator.waiting != nil }
            if returning {
                store.leave()
                await store.appear()
            } else {
                store.cancelLocation()
            }
            await punch.value
            try await waitFor { store.canPunch }
            XCTAssertNil(store.open)
            XCTAssertTrue(service.keys.isEmpty)
        }
        XCTAssertEqual(locator.calls, 2)
    }

    @MainActor
    func testPendingReadNeverAppliesToNewAccount() async throws {
        let service = AttendanceTestTransport()
        service.pauseNextHistory = true
        let session = AppSession(makeTransport: { service })
        await session.login(code: String(repeating: "a", count: 40))
        let store = AttendanceStore(session: session, user: try XCTUnwrap(session.user))
        let first = Task { await store.appear() }
        defer { service.resumeRead() }
        try await waitFor { service.reading != nil }
        store.leave()
        await store.appear()
        session.signOut()
        session.startDemo()
        service.resumeRead()
        await first.value
        XCTAssertFalse(store.current)
        XCTAssertFalse(store.canPunch)
        XCTAssertFalse(store.loaded)
        XCTAssertTrue(store.history.rows.isEmpty)
        XCTAssertEqual(service.historyReads, 1)
    }

    func testChengduTimeAndCalendarBounds() throws {
        let midnight = try XCTUnwrap(AttendanceTime.date("2024-03-01"))
        let previous = AttendanceRange(.previousMonth, on: midnight)
        XCTAssertEqual(previous.startDay, "2024-02-01")
        XCTAssertEqual(previous.endDay, "2024-02-29")
        XCTAssertEqual(AttendanceTime.timestamp(Int(midnight.timeIntervalSince1970) - 1), "2024-02-29 23:59:59")
        XCTAssertNil(AttendanceTime.date("2025-02-29"))
        XCTAssertFalse(AttendanceRange(from: midnight, to: previous.to).valid)
    }

    func testSiteValidationAndVersion() throws {
        var values = AttendanceSiteFields(site: nil)
        XCTAssertThrowsError(try values.payload(editing: nil))
        values.name = "新工地"
        values.latitude = "-12,5"
        values.longitude = "179.2"
        XCTAssertEqual(try values.payload(editing: nil)["latitude"] as? Double, -12.5)
        let changed = AttendanceSite(id: 7, name: "旧工地", radius: 200, latitude: 0, longitude: 0, active: true, version: 5)
        XCTAssertEqual(try values.payload(editing: changed)["version"] as? Int, 5)
        values.radius = "49"
        XCTAssertThrowsError(try values.payload(editing: changed))
        values.radius = "2000"
        values.longitude = "180.1"
        XCTAssertThrowsError(try values.payload(editing: nil))
    }

    @MainActor
    func testDemoNeverUsesLocationOrBusinessPrivileges() async throws {
        let session = AppSession()
        session.startDemo(employee: true)
        let location = AttendanceTestLocation()
        let store = AttendanceStore(session: session, user: try XCTUnwrap(session.user), locator: location)
        await store.appear()
        XCTAssertFalse(store.sites.isEmpty)
        XCTAssertTrue(store.sites.allSatisfy { $0.latitude == nil && $0.longitude == nil && $0.version == nil })
        let start = try XCTUnwrap(store.attempt)
        await store.punch(start)
        let first = try XCTUnwrap(store.open)
        XCTAssertEqual(first.member, staff.id)
        await store.punch(start)
        XCTAssertEqual(store.open?.id, first.id)
        let end = try XCTUnwrap(store.attempt)
        await store.punch(end)
        XCTAssertNil(store.open)
        XCTAssertEqual(location.calls, 0)
        XCTAssertTrue(store.history.rows.allSatisfy { $0.member == staff.id })
        let data = await store.exportCSV()
        XCTAssertNil(data)
        session.signOut()
        session.startDemo(employee: true)
        XCTAssertFalse(store.current)
    }

    @MainActor
    func testLostRepliesRequireVerificationAndDoNotDuplicate() async throws {
        let service = AttendanceTestTransport()
        let session = AppSession(makeTransport: { service })
        await session.login(code: String(repeating: "a", count: 40))
        let location = AttendanceTestLocation()
        let store = AttendanceStore(session: session, user: try XCTUnwrap(session.user), locator: location)
        await store.appear()
        store.selectedID = 1
        location.problem = .denied
        let first = try XCTUnwrap(store.attempt)
        await store.punch(first)
        XCTAssertTrue(store.locationDenied)
        XCTAssertTrue(service.keys.isEmpty)
        location.problem = nil
        service.drop = .beforeSave
        await store.punch(first)
        XCTAssertTrue(store.mustCheck)
        await store.punch(first)
        XCTAssertEqual(service.keys.count, 1)
        await store.refresh()
        XCTAssertFalse(store.mustCheck)
        let second = try XCTUnwrap(store.attempt)
        XCTAssertEqual(second.requestID, first.requestID)
        service.drop = .afterSave
        await store.punch(second)
        XCTAssertTrue(store.mustCheck)
        await store.refresh()
        XCTAssertEqual(service.keys, [first.requestID, first.requestID])
        let shift = try XCTUnwrap(store.open)
        XCTAssertEqual(store.history.rows.filter { $0.id == shift.id }.count, 1)
        XCTAssertEqual(location.calls, 3)
    }

    @MainActor
    func testDemoLocationChecksAndStaffPrivacy() async throws {
        let api = AttendanceDemo(seed: false)
        let site: [String: Any] = ["name": "工地 A", "latitude": 0.0, "longitude": 0.0, "radius": 50]
        XCTAssertThrowsError(try api.response("attendance-site-save", site, user: staff))
        let saved = try api.response("attendance-site-save", site, user: manager)
        XCTAssertThrowsError(try api.response("attendance-site-save", site, user: manager))
        let raw = try XCTUnwrap(saved["site"] as? [String: Any])
        let siteID = try XCTUnwrap(raw["id"] as? Int)
        for (accuracy, longitude, code) in [(51, 0.0, "location_inaccurate"), (8, 1.0, "out_of_range")] {
            let body: [String: Any] = ["siteId": siteID, "requestId": UUID().uuidString.lowercased(), "kind": "in",
                                       "location": ["accuracy": Double(accuracy), "latitude": 0.0, "longitude": longitude]]
            XCTAssertThrowsError(try api.response("attendance-punch", body, user: staff)) {
                XCTAssertEqual(($0 as? APIError)?.code, code)
            }
        }
        let privateView = try api.response("attendance", [:], user: staff)
        let bytes = try JSONSerialization.data(withJSONObject: privateView)
        XCTAssertFalse(String(decoding: bytes, as: UTF8.self).contains("latitude"))
        XCTAssertThrowsError(try api.response("attendance", ["member": 1], user: staff))
    }

    @MainActor
    func testPagingSnapshotAndCSV() async throws {
        var stamp = Int(try XCTUnwrap(AttendanceTime.date("2024-03-01")).timeIntervalSince1970)
        let api = AttendanceDemo(seed: false, now: { stamp })
        let site: [String: Any] = ["name": "=测试,\"样例\"", "latitude": 0, "longitude": 0]
        _ = try api.response("attendance-site-save", site, user: manager)
        let query = AttendanceRange(.today, on: Date(timeIntervalSince1970: TimeInterval(stamp)), member: staff.id)
        func request(_ action: String, _ body: [String: Any], as person: Member) throws -> AttendanceResult {
            let value = try api.response(action, body, user: person)
            return try JSONDecoder().decode(AttendanceResult.self, from: JSONSerialization.data(withJSONObject: value))
        }
        for _ in 0..<32 {
            var input: [String: Any] = ["kind": "in", "requestId": UUID().uuidString.lowercased(), "siteId": 1, "location": ["simulated": true]]
            let started = try request("attendance-punch", input, as: staff)
            let repeatStart = try request("attendance-punch", input, as: staff)
            XCTAssertEqual(repeatStart.repeated, true)
            stamp += 60
            input["kind"] = "out"
            input["shiftId"] = try XCTUnwrap(started.open?.id)
            input["requestId"] = UUID().uuidString.lowercased()
            _ = try request("attendance-punch", input, as: staff)
        }
        var history = AttendanceHistory()
        let first = try request("attendance", query.body(), as: manager)
        try history.append(first, matching: query)
        XCTAssertEqual(history.rows.count, 30)
        XCTAssertThrowsError(try history.append(first, matching: query))
        let last = try request("attendance", query.body(before: history.next), as: manager)
        try history.append(last, matching: query)
        XCTAssertEqual(history.summary?.count, 32)
        XCTAssertEqual(history.summary?.seconds, 32 * 60)
        XCTAssertNil(history.next)
        let text = String(decoding: history.csv(), as: UTF8.self)
        XCTAssertTrue(text.hasPrefix("\u{FEFF}"))
        XCTAssertEqual(text.split(whereSeparator: \.isNewline).count, 33)
        XCTAssertTrue(text.contains("'=测试,\"\"样例\"\""))
        XCTAssertFalse(text.contains("latitude"))
    }
}
