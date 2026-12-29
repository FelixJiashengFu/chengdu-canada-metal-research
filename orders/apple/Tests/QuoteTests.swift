import XCTest
import PDFKit
@testable import Lisheng

@MainActor
private final class QuoteTestTransport: ConsoleTransport {
    private let backend = DemoBackend()
    private let user = Member(id: 1, name: "示例负责人", role: "owner")
    var dropAfter: String?
    var failBefore: String?
    var submissions: [[String: Any]] = []
    var transitions: [[String: Any]] = []

    func invalidate() {}

    func send(_ action: String, data: Data) async throws -> Data {
        if action == "login" { return Data(#"{"ok":true}"#.utf8) }
        if action == "status" {
            return try JSONSerialization.data(withJSONObject: [
                "me": JSONSerialization.jsonObject(with: JSONEncoder().encode(user))
            ])
        }
        let body = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
        if action == "quote-save" { submissions.append(body) }
        if action == "quote-move" { transitions.append(body) }
        if action == failBefore { failBefore = nil; throw APIError("stale") }
        let result = try backend.response(action, body, user: user)
        if action == dropAfter { dropAfter = nil; throw APIError("no_answer") }
        return try JSONSerialization.data(withJSONObject: result)
    }
}

final class QuoteTests: XCTestCase {
    func testWorkerRoundingAndLargeInputs() throws {
        XCTAssertEqual(QuoteMoney.lineTotal(quantity: "4.2", price: "128.5"), 53_970)
        XCTAssertEqual(QuoteMoney.lineTotal(quantity: "0.1", price: "0.2"), 2)
        XCTAssertEqual(QuoteMoney.lineTotal(quantity: "1", price: "0.005"), 1)
        XCTAssertEqual(QuoteMoney.lineTotal(quantity: "1", price: "0.0049"), 0)
        XCTAssertEqual(QuoteMoney.lineTotal(quantity: "3", price: "33.3333"), 10_000)
        XCTAssertEqual(QuoteMoney.lineTotal(quantity: "6011.64", price: "999.9999"), 601_163_940)
        XCTAssertEqual(QuoteMoney.cents("123456789012.12"), 12_345_678_901_212)
        XCTAssertNil(QuoteMoney.cents("1234567890123"))
        for bad in ["", "-1", "1e3", "1,000", ".5", "1.", "NaN", "1.1234567"] {
            XCTAssertNil(QuoteMoney.lineTotal(quantity: bad, price: "1"), bad)
        }
        XCTAssertEqual(try QuoteMoney.calculate([("999999999999.999999", "1")]).total, QuoteMoney.maxTotal)
        XCTAssertThrowsError(try QuoteMoney.calculate([("999999999999.999999", "999999999999.9999")]))
        XCTAssertThrowsError(try QuoteMoney.calculate([("0", "20")]))
        XCTAssertThrowsError(try QuoteMoney.calculate([]))
        XCTAssertThrowsError(try QuoteMoney.calculate(Array(repeating: ("1", "1"), count: 101)))
    }

    func testWorkerDiscountFreightAndTaxModes() throws {
        let rows = [("10", "100"), ("1", "130")]
        let added = try QuoteMoney.calculate(rows, discount: "30", freight: "50", tax: "added", rate: "13")
        XCTAssertEqual(added, QuoteBreakdown(lines: [100_000, 13_000], subtotal: 113_000,
            discount: 3_000, freight: 5_000, tax: 14_950, total: 129_950))
        let included = try QuoteMoney.calculate(rows, tax: "included", rate: "13")
        XCTAssertEqual(included.total, 113_000)
        XCTAssertEqual(included.tax, 13_000)
        XCTAssertEqual(try QuoteMoney.calculate([("1", "0.01")], tax: "included", rate: "100").tax, 0)
        XCTAssertEqual(try QuoteMoney.calculate([("1", "0.01")], tax: "added", rate: "50").tax, 1)
        XCTAssertThrowsError(try QuoteMoney.calculate(rows, discount: "1130.01"))
        XCTAssertThrowsError(try QuoteMoney.calculate(rows, tax: "added", rate: "100.01"))
        XCTAssertEqual(try quoteTotal(["rows": [["quantity": "1", "price": "0.005"],
                                                ["quantity": "1", "price": "0.005"]]]), 2)
    }

    func testReferencePricesOnlyApplyToYuan() throws {
        var row = QuoteLine()
        row.quantity = "2"
        row.choose("R1", prices: ["R1": "680"])
        XCTAssertEqual(row.price, "680")
        XCTAssertEqual(row.unit, "m")
        var fields = QuoteForm()
        fields.rows = [row]
        fields.changeCurrency("CAD", prices: ["R1": "680"])
        XCTAssertEqual(fields.rows[0].price, "")
        fields.rows[0].price = "675.1234"
        fields.changeCurrency("CNY", prices: ["R1": "680"])
        XCTAssertEqual(fields.rows[0].price, "675.1234")
        XCTAssertFalse(fields.rows[0].suggested)
    }

    func testPaymentUsesOneKeyAndExactBalance() throws {
        let request = try QuotePaymentRequest(number: "YW261230-001", quoteID: 42, currency: "CAD",
            amount: "128.5", date: LS.day(), method: "银行", note: "")
        let pending = request.payload(confirm: false), confirmed = request.payload(confirm: true)
        XCTAssertEqual(confirmed["quoteId"] as? Int, 42)
        XCTAssertEqual(confirmed["amount"] as? String, "128.50")
        XCTAssertEqual(pending["requestId"] as? String, confirmed["requestId"] as? String)
        XCTAssertEqual(request.requestID, request.requestID.lowercased())
        XCTAssertNil(pending["confirm"])
        XCTAssertEqual(confirmed["confirm"] as? Bool, true)
        for bad in ["0", "20.111", "10000000000.01", "-1"] {
            XCTAssertThrowsError(try QuotePaymentRequest(number: "YW261230-001", quoteID: 42, currency: "CAD",
                amount: bad, date: LS.day(), method: "", note: ""))
        }
        let data = Data("""
        {"deal":{"number":"YW261230-001","stage":"making","version":1,"details":{"rows":[]}},
        "customer":{"version":2,"erased":null},"quotes":[{"id":42,"state":"accepted","currency":"CAD","total":50000}],
        "payments":[{"kind":"in","amount":20125,"currency":"CAD"},{"kind":"refund","amount":300,"currency":"CAD"},
        {"kind":"in","amount":1300,"currency":"CAD","voided":10},
        {"kind":"in","amount":1000,"currency":"USD"},{"kind":"refund","amount":1000,"currency":"USD"}]}
        """.utf8)
        let deal = try JSONDecoder().decode(QuoteDealResponse.self, from: data)
        XCTAssertEqual(try deal.balance(quoteID: 42, currency: "CAD"), 30_175)
        XCTAssertThrowsError(try deal.balance(quoteID: 42, currency: "USD"))
        XCTAssertThrowsError(try deal.balance(quoteID: 26, currency: "CAD"))
    }

    @MainActor
    func testLostSaveAndSendReceiptsDoNotCreateExtraQuotes() async throws {
        let service = QuoteTestTransport()
        let session = AppSession(makeTransport: { service })
        await session.login(code: String(repeating: "a", count: 40))
        let overview = try await session.request("overview", as: Overview.self)
        let job = try XCTUnwrap(overview.recentDeals.first { $0.stage == "following" })
        let editor = QuoteEditor()
        await editor.start(number: job.number, id: nil, session: session)
        XCTAssertNotNil(editor.job)
        editor.form.rows = [try line()]
        service.dropAfter = "quote-save"
        await editor.save(session, issue: true)
        XCTAssertTrue(editor.pendingSave)
        XCTAssertEqual(service.transitions.count, 0)
        await editor.save(session)
        XCTAssertFalse(editor.pendingSave)
        XCTAssertEqual(service.submissions.count, 2)
        XCTAssertEqual(service.submissions.first?["requestId"] as? String,
                       service.submissions.last?["requestId"] as? String)
        XCTAssertEqual(editor.record?.state, "draft")
        XCTAssertEqual(editor.job?.quotes.count, 1)
        service.dropAfter = "quote-move"
        await editor.save(session, issue: true)
        XCTAssertTrue(editor.needsRefresh)
        XCTAssertEqual(service.transitions.count, 1)
        XCTAssertNotNil(service.transitions.first?["dealVersion"] as? Int)
        XCTAssertNotNil(service.transitions.first?["customerVersion"] as? Int)
        await editor.refresh(session)
        XCTAssertEqual(editor.record?.state, "sent")
        XCTAssertEqual(service.transitions.count, 1)
        XCTAssertEqual(editor.job?.quotes.count, 1)
        await editor.move("accepted", session: session)
        XCTAssertEqual(editor.record?.state, "accepted")
        XCTAssertEqual(editor.job?.deal.stage, "preparing")
    }

    @MainActor
    func testVersionConflictKeepsEditsAndBlocksBlindOverwrite() async throws {
        let service = QuoteTestTransport()
        let session = AppSession(makeTransport: { service })
        await session.login(code: String(repeating: "a", count: 40))
        let overview = try await session.request("overview", as: Overview.self)
        let job = try XCTUnwrap(overview.recentDeals.first { $0.stage == "following" })
        let editor = QuoteEditor()
        await editor.start(number: job.number, id: nil, session: session)
        editor.form.rows = [try line()]
        await editor.save(session)
        editor.form.terms = "这一版的付款约定"
        service.failBefore = "quote-save"
        await editor.save(session)
        XCTAssertTrue(editor.dirty)
        XCTAssertTrue(editor.needsRefresh)
        await editor.save(session)
        XCTAssertEqual(service.submissions.count, 2)
        XCTAssertEqual(editor.form.terms, "这一版的付款约定")
        await editor.copyRevision(session)
        XCTAssertNil(editor.record)
        XCTAssertEqual(editor.form.terms, "这一版的付款约定")
        session.signOut()
        await editor.save(session)
        XCTAssertEqual(service.submissions.count, 2)
    }

    func testLongQuotePDFRetainsLastLineAndTerms() async throws {
        let recipient = QuoteRecipient(name: "示例客户", company: "Example", contacts: [],
                                       title: "Project 100", location: "Chengdu")
        var form = QuoteForm()
        form.validUntil = LS.day()
        form.tax = "none"
        form.language = "both"
        form.terms = String(repeating: "交付条件 ", count: 160) + "EndOfConditions"
        form.rows = try (1...100).map { index in
            var row = try line()
            row.name = "ExampleItem\(index)"
            row.spec = String(repeating: "规格 ", count: 32)
            return row
        }
        for language in ["zh","en","both"] {
            form.language = language
            let result = try await QuotePDF.render(form:form,recipient:recipient,record:nil,demo:true)
            let document = try XCTUnwrap(PDFDocument(data: result.data))
            XCTAssertGreaterThan(document.pageCount, 1)
            let text = try XCTUnwrap(document.string).filter { !$0.isWhitespace }
            XCTAssertTrue(text.contains("ExampleItem100"))
            XCTAssertTrue(text.contains("EndOfConditions"))
            XCTAssertTrue(text.contains("DEMO") || text.contains("演示"))
        }
    }

    private func line() throws -> QuoteLine {
        var row = QuoteLine()
        row.name = "运输与安装"
        row.quantity = "1"
        row.price = "3000"
        row.unit = "job"
        try row.validate()
        return row
    }
}
