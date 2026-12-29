import XCTest
@testable import Lisheng

@MainActor
private final class SalesTestTransport: ConsoleTransport {
    private let backend = DemoBackend()
    private var drop = Set(["deal-new", "deal-follow"])
    func invalidate() {}

    func send(_ action: String, data: Data) async throws -> Data {
        if action == "login" { return Data(#"{"ok":true}"#.utf8) }
        let user = backend.members[0]
        if action == "status" { return try JSONEncoder().encode(["me": user]) }
        let input = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
        let result = try backend.response(action, input, user: user)
        // Drop the first response *after* committing. A truncated 200 must also
        // be classified as an uncertain write, not a fresh editable form.
        if drop.remove(action) != nil { return Data("{".utf8) }
        return try JSONSerialization.data(withJSONObject: result)
    }
}

final class SalesTests: XCTestCase {
    private func decode<T: Decodable>(_ type: T.Type, from json: String) throws -> T {
        try JSONDecoder().decode(type, from: Data(json.utf8))
    }

    func testOldConsentAndInboxPaging() throws {
        let page = try decode(SalesInboxResponse.self, from: """
        {"more":true,"orders":[
          {"seq":75,"reference":"LS-261230-0000000010","received":100,"state":"new","quick":0,"items":2,"consent":"rfq-2"},
          {"seq":70,"reference":"LS-261230-0000000009","received":90,"state":"following","quick":1,"items":1,"consent":"quick-1",
           "details":{"kind":"quick","name":"模拟客户","method":"email","contact":"sales@example.org","phone":"5550100","rows":[]}}
        ]}
        """)
        XCTAssertEqual(page.cursor, .sequence(70))
        XCTAssertFalse(page.orders[0].needsConsent)
        XCTAssertTrue(page.orders[1].isMessage)
        XCTAssertTrue(page.orders[1].needsConsent)
        XCTAssertEqual(page.orders[1].details?.contacts.map(\.method), ["email", "phone"])
        let query = SalesFilter(.inbox, selection: "attention", search: " ０a ")
        XCTAssertNil(query.warning)
        let body = query.request(before: page.cursor)
        XCTAssertEqual(body["ref"] as? String, "0A")
        XCTAssertEqual(body["state"] as? String, "attention")
        XCTAssertEqual(body["before"] as? Int, 70)
        XCTAssertNotNil(SalesFilter(.inbox, search: "1").warning)
        XCTAssertNotNil(SalesFilter(.inbox, search: "01 02").warning)
    }

    func testDayCursorAndSearchScopes() throws {
        let page = try decode(SalesDealsResponse.self, from: #"{"deals":[],"next":{"due":"2026-12-29","id":46}}"#)
        let query = SalesFilter(.deals, selection: "due", mine: true)
        let next = query.request(before: page.next)
        XCTAssertEqual(next["due"] as? Bool, true)
        XCTAssertEqual(next["mine"] as? Bool, true)
        let before = try XCTUnwrap(next["before"] as? [String: Any])
        XCTAssertEqual(before["due"] as? String, "2026-12-29")
        XCTAssertEqual(before["id"] as? Int, 46)
        let search = SalesFilter(.deals, selection: "due", search: " 001 ", mine: true)
        XCTAssertNotEqual(query, search)
        let first = search.request(before: nil)
        XCTAssertEqual(first["q"] as? String, "001")
        XCTAssertEqual(first["mine"] as? Bool, true)
        XCTAssertNil(first["due"])
        XCTAssertNil(first["before"])
        let empty = try decode(SalesDealsResponse.self, from: #"{"deals":[],"next":83}"#)
        XCTAssertEqual(empty.next, .sequence(83))
        XCTAssertEqual(search.request(before: empty.next)["before"] as? Int, 83)
        XCTAssertEqual(SalesFilter(.deals, selection: "owing").request(before: nil)["owing"] as? Bool, true)
    }

    func testFollowOnlySendsChangedValuesAndReusesRetryKey() throws {
        let deal = try decode(SalesDeal.self, from: """
        {"number":"YW261230-001","stage":"following","source":"web","created":123,"due":"2026-12-31","assignee":3,
         "details":{"title":"测试项目","rows":[]}}
        """)
        let note = SalesFollowChange(note: " 待复尺 ", due: deal.due, assignee: 3, original: deal)
        var attempt = SalesSubmission()
        let first = attempt.payload { note.body(number: deal.number, requestID: $0) }
        let key = try XCTUnwrap(first["requestId"] as? String)
        XCTAssertEqual(first["note"] as? String, "待复尺")
        XCTAssertNil(first["assignee"])
        XCTAssertNil(first["due"])
        XCTAssertNotNil(UUID(uuidString: key))
        _ = attempt.failure(APIError("date"), sent: first)
        XCTAssertFalse(attempt.awaitingConfirmation)
        let reset = SalesFollowChange(note: "", due: nil, assignee: nil, original: deal)
        let body = attempt.payload { reset.body(number: deal.number, requestID: $0) }
        XCTAssertTrue(body["assignee"] is NSNull)
        XCTAssertEqual(body["due"] as? String, "")
        XCTAssertTrue(JSONSerialization.isValidJSONObject(body))
        XCTAssertFalse(SalesFollowChange(note: "  ", due: deal.due, assignee: deal.assignee, original: deal).hasChanges)
    }

    @MainActor
    func testLostAcknowledgementsReplayOneJobAndOneFollowUp() async throws {
        let session = AppSession(makeTransport: { SalesTestTransport() })
        await session.login(code: String(repeating: "a", count: 40))
        var draft = SalesDraft(customerID: nil, customerLabel: "")
        draft.name = "演示联系人"
        draft.title = "回执丢失测试"
        draft.due = nil
        var creation = SalesSubmission()
        let initial = creation.payload { draft.body(requestID: $0, separate: true) }
        do {
            let _: SalesCreated = try await session.request("deal-new", initial)
            XCTFail("Expected a dropped creation response")
        } catch let error as APIError {
            XCTAssertEqual(error.code, "no_answer")
            _ = creation.failure(error, sent: initial)
        }
        XCTAssertTrue(creation.awaitingConfirmation)
        draft.title = "未提交的修改"
        draft.customerID = 1
        let retry = creation.payload { draft.body(requestID: $0) }
        XCTAssertEqual(initial as NSDictionary, retry as NSDictionary)
        XCTAssertEqual(retry["separate"] as? Bool, true)
        let saved: SalesCreated = try await session.request("deal-new", retry)
        XCTAssertEqual(saved.repeated, true)
        let list: SalesDealsResponse = try await session.request("deals")
        XCTAssertEqual(list.deals.filter { $0.title == "回执丢失测试" }.count, 1)
        let record: SalesDealResponse = try await session.request("deal", ["number": saved.number])
        let deal = record.deal
        XCTAssertEqual(deal.details.title, "回执丢失测试")
        XCTAssertNil(deal.due)

        var follow = SalesSubmission()
        let note = SalesFollowChange(note: "复尺安排", due: nil, assignee: nil, original: deal)
        let body = follow.payload { note.body(number: deal.number, requestID: $0) }
        do {
            let _: ReplyOK = try await session.request("deal-follow", body)
            XCTFail("Expected a dropped follow-up response")
        } catch let error as APIError {
            XCTAssertEqual(error.code, "no_answer")
            _ = follow.failure(error, sent: body)
        }
        _ = follow.failure(APIError("too_many"), sent: body)
        XCTAssertTrue(follow.awaitingConfirmation)
        let changed = SalesFollowChange(note: note.note, due: LS.day(), assignee: 2, original: deal)
        let replay = follow.payload { changed.body(number: deal.number, requestID: $0) }
        XCTAssertEqual(body as NSDictionary, replay as NSDictionary)
        let reply: ReplyOK = try await session.request("deal-follow", replay)
        XCTAssertTrue(reply.ok)
        let current: SalesDealResponse = try await session.request("deal", ["number": deal.number])
        XCTAssertEqual(current.events.filter { $0.body.note == note.note }.count, 1)
        XCTAssertNil(current.deal.due)
        XCTAssertNil(current.deal.assignee)
    }

    func testLedgerIgnoresVoidsAndNeverCombinesCurrencies() throws {
        let record = try decode(SalesDealResponse.self, from: """
        {"deal":{"number":"YW261230-001","stage":"making","source":"visit","created":100,
          "details":{"title":"样例","rows":[]}},
         "customer":{"id":3,"erased":0,"details":{"name":"示例","contacts":[]}},
         "payments":[
            {"id":1,"kind":"in","currency":"CNY","amount":98700,"paid_on":"2026-12-28"},
            {"id":2,"kind":"refund","currency":"CNY","amount":7200,"paid_on":"2026-12-29"},
            {"id":3,"kind":"in","currency":"CNY","amount":54200,"paid_on":"2026-12-29","voided":200},
            {"id":4,"kind":"in","currency":"CAD","amount":700,"paid_on":"2026-12-29"},
            {"id":5,"kind":"refund","currency":"CAD","amount":700,"paid_on":"2026-12-30"}
         ],
         "quotes":[{"id":5,"number":"BJ261230-001-1","state":"accepted","currency":"CNY","total":112000,"valid_until":"2027-01-01"}],
         "events":[]}
        """)
        XCTAssertEqual(record.paidByCurrency["CNY"], 91_500)
        XCTAssertEqual(record.paidByCurrency["CAD"], 0)
        XCTAssertEqual(try XCTUnwrap(record.accepted).id, 5)
        XCTAssertTrue(record.availableStages.contains("done"))
        XCTAssertFalse(record.availableStages.contains("lost"))
        XCTAssertFalse(record.availableStages.contains(record.deal.stage))
    }

    func testCreationSeparatesExistingAndNewCustomers() throws {
        var draft = SalesDraft(customerID: nil, customerLabel: "")
        XCTAssertNotNil(draft.warning)
        draft.name = "测试联系人"
        draft.method = "email"
        draft.contact = "demo@example.org"
        draft.rows = [SalesDraftLine(code: "M4", spec: "图 A", quantity: "１２.５", unit: "m²")]
        XCTAssertNil(draft.warning)
        XCTAssertEqual(draft.rows[0].body["quantity"], "12.5")
        let key = UUID().uuidString.lowercased()
        let first = draft.body(requestID: key)
        XCTAssertTrue(JSONSerialization.isValidJSONObject(first))
        XCTAssertNotNil(first["newCustomer"])
        XCTAssertNil(first["customer"])
        let merged = draft.body(requestID: key, match: 8)
        XCTAssertEqual(merged["customer"] as? Int, 8)
        XCTAssertNotNil(merged["newCustomer"])
        var attempt = SalesSubmission()
        let offered = attempt.payload { draft.body(requestID: $0) }
        _ = attempt.failure(APIError("no_answer"), sent: offered)
        attempt.allowCustomerChoice()
        let chosen = attempt.payload { draft.body(requestID: $0, match: 8) }
        _ = attempt.failure(APIError("offline"), sent: chosen)
        let replay = attempt.payload { draft.body(requestID: $0) }
        XCTAssertEqual(replay["customer"] as? Int, 8)
        XCTAssertEqual(replay["requestId"] as? String, offered["requestId"] as? String)
        XCTAssertEqual(draft.body(requestID: key, separate: true)["separate"] as? Bool, true)
        draft.customerID = 8
        let existing = draft.body(requestID: key)
        XCTAssertEqual(existing["customer"] as? Int, 8)
        XCTAssertNil(existing["newCustomer"])
        for invalid in ["0", "1.0123456", "-3", "1,200", "1e3"] {
            draft.rows[0].quantity = invalid
            XCTAssertNotNil(draft.warning)
        }
        draft.rows[0].quantity = ""
        XCTAssertNil(draft.warning)
        draft.rows = (0..<100).map { _ in SalesDraftLine(code: "R1") }
        XCTAssertNil(draft.warning)
        draft.rows.append(SalesDraftLine(code: "R2"))
        XCTAssertNotNil(draft.warning)
    }

    @MainActor
    func testSalesWalkthroughStaysLocal() async throws {
        let session = AppSession()
        session.startDemo()
        XCTAssertTrue(session.isDemo)
        let inbox: SalesInboxResponse = try await session.request("list")
        let first = try XCTUnwrap(inbox.orders.first)
        let detail: SalesInquiryResponse = try await session.request("detail", ["reference": first.reference])
        XCTAssertNotNil(detail.order.details)
        let result: SalesCreated = try await session.request("convert", ["reference": first.reference, "agreed": true])
        let record: SalesDealResponse = try await session.request("deal", ["number": result.number])
        XCTAssertEqual(record.deal.stage, "following")
        XCTAssertEqual(record.deal.inquiry, first.reference)
        let note = SalesFollowChange(note: "复尺时间待定", due: record.deal.due, assignee: record.deal.assignee, original: record.deal)
        let body = note.body(number: result.number, requestID: UUID().uuidString.lowercased())
        let reply: ReplyOK = try await session.request("deal-follow", body)
        XCTAssertTrue(reply.ok)
        let changed: SalesDealResponse = try await session.request("deal", ["number": result.number])
        XCTAssertEqual(changed.events.first?.body.note, "复尺时间待定")
        let move = ["number": result.number, "from": "following", "stage": "lost", "reason": "演示结束"]
        let _: ReplyOK = try await session.request("deal-move", move)
        let _: ReplyOK = try await session.request("deal-move", move)
        let closed: SalesDealResponse = try await session.request("deal", ["number": result.number])
        XCTAssertNil(closed.deal.due)
        XCTAssertEqual(closed.events.filter { $0.body.reason == "演示结束" }.count, 1)
        let updated: SalesInquiryResponse = try await session.request("detail", ["reference": first.reference])
        XCTAssertEqual(updated.order.job, result.number)
        XCTAssertEqual(updated.order.state, "closed")
        let batch: SalesDealsResponse = try await session.request("deals", ["owing": true])
        for summary in batch.deals {
            let item: SalesDealResponse = try await session.request("deal", ["number": summary.number])
            XCTAssertNotNil(item.accepted)
        }
        session.signOut()
        session.startDemo(employee: true)
        do {
            let _: SalesInboxResponse = try await session.request("list")
            XCTFail("Attendance-only employee reached sales")
        } catch let issue as APIError {
            XCTAssertEqual(issue.code, "attendance_only")
        }
    }
}
