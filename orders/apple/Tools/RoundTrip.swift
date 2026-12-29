// Desktop-only acceptance runner. Use the app's real request builders, state
// machines and decoders with an ephemeral local Worker in a child process.
// Build with -DLOCAL_CHECKS and run from orders/ after npm run build.
import Foundation
import CoreLocation

private struct CheckFailure: Error, CustomStringConvertible {
    let description: String
    init(_ label: String) { description = label }
}

private func check(_ pass: @autoclosure () throws -> Bool, _ label: String) throws {
    if try !pass() { throw CheckFailure(label) }
}

private func value<T>(_ element: T?, _ label: String) throws -> T {
    guard let element else { throw CheckFailure(label) }
    return element
}

@MainActor
private func expect(_ code: String, _ operation: () async throws -> Void) async throws {
    do { try await operation() }
    catch let error as APIError where error.code == code { return }
    throw CheckFailure("Missing expected response \(code)")
}

@MainActor
private final class WorkerPipe {
    private struct Request: Encodable {
        let role: String
        let action: String
        let payload: Data
    }
    private struct Reply: Decodable {
        let status: Int
        let data: Data
    }

    private let process = Process()
    private let input = Pipe()
    private let output = Pipe()
    private(set) var total = 0

    init() throws {
        guard FileManager.default.fileExists(atPath: "apple/Tools/roundtrip.mjs"),
              FileManager.default.fileExists(atPath: ".cloudflare/output/v1/workers/default/bundle/index.js") else {
            throw CheckFailure("Build the local Worker and run from orders/")
        }
        process.executableURL = URL(fileURLWithPath: "/usr/bin/env")
        process.arguments = ["node", "apple/Tools/roundtrip.mjs"]
        process.environment = ProcessInfo.processInfo.environment.filter { ["PATH", "TMPDIR", "LANG"].contains($0.key) }
        process.standardInput = input
        process.standardOutput = output
        try process.run()
    }

    func finish() -> Bool {
        try? input.fileHandleForWriting.close()
        process.waitUntilExit()
        try? output.fileHandleForReading.close()
        return process.terminationStatus == 0
    }

    // Main-actor serialization guarantees one in-flight request, with no
    // temporary files. A single JSON reply can span multiple pipe reads.
    func send(_ action: String, role: String, data: Data) throws -> Data {
        guard process.isRunning else { throw CheckFailure("Local Worker exited unexpectedly") }
        total += 1
        var bytes = try JSONEncoder().encode(Request(role: role, action: action, payload: data))
        bytes.append(10)
        try input.fileHandleForWriting.write(contentsOf: bytes)
        var line = Data()
        repeat {
            let chunk = output.fileHandleForReading.availableData
            guard !chunk.isEmpty else { throw CheckFailure("No local response for \(action)") }
            line.append(chunk)
        } while line.last != 10
        let response = try JSONDecoder().decode(Reply.self, from: line)
        return try LiveService.decode(response.data, status: response.status,
                                      read: action == "login" || Console.read.contains(action))
    }
}

@MainActor
private final class RoundTripTransport: ConsoleTransport {
    private let pipe: WorkerPipe
    private let role: String
    private var pending = [String: Data]()
    private(set) var counts = [String: Int]()
    private(set) var dropped = 0
    var dropNext: String?
    var complete: Bool { pending.isEmpty && dropNext == nil }
    private var closed = false

    init(_ pipe: WorkerPipe, _ role: String) {
        self.pipe = pipe
        self.role = role
    }

    func invalidate() { closed = true }

    func send(_ action: String, data: Data) async throws -> Data {
        guard !closed else { throw CancellationError() }
        counts[action, default: 0] += 1
        let result = try pipe.send(action, role: role, data: data)
        if let original = pending.removeValue(forKey: action) {
            try check(try canonical(data) == original, "Changed payload on replay: \(action)")
        }
        if dropNext == action {
            // Discard only after D1 acknowledged the write. Never cache a location,
            // invitation or login. State changes are reconciled by reading again.
            if ["customer-save", "deal-new", "deal-follow", "quote-save", "payment-add", "deal-move"].contains(action) {
                pending[action] = try canonical(data)
            }
            dropped += 1
            dropNext = nil
            throw APIError("no_answer")
        }
        return result
    }

    private func canonical(_ data: Data) throws -> Data {
        try JSONSerialization.data(withJSONObject: JSONSerialization.jsonObject(with: data), options: .sortedKeys)
    }
}

@MainActor
private final class TestPosition: AttendanceLocating {
    var latitude = 10.2501
    var accuracy = 7.0
    private(set) var reads = 0

    func locate() async throws -> CLLocation {
        reads += 1
        return CLLocation(coordinate: CLLocationCoordinate2D(latitude: latitude, longitude: 140.25),
                          altitude: 0, horizontalAccuracy: accuracy, verticalAccuracy: 8, timestamp: Date())
    }
    func cancel() {}
}

private struct SavedClient: Decodable {
    let ok: Bool
    let id: Int
    let repeated: Bool?
}

private struct LocalInvitation: Decodable {
    let id: Int
    let ticket: String
    let expires: Int
    let attendanceOnly: Bool
}

@main
struct RoundTrip {
    @MainActor
    static func main() async {
        do {
            #if LOCAL_CHECKS
            let pipe = try WorkerPipe()
            do { try await run(pipe) }
            catch { _ = pipe.finish(); throw error }
            try check(pipe.finish(), "The isolated Worker did not shut down cleanly")
            print("PASS \(pipe.total) native Swift → local Worker → Swift requests")
            #else
            throw CheckFailure("Compile the local runner with -DLOCAL_CHECKS")
            #endif
        } catch {
            let label = (error as? CheckFailure)?.description ?? (error as? APIError)?.code ?? "Unexpected test error"
            FileHandle.standardError.write(Data("FAIL round trip: \(label)\n".utf8))
            exit(EXIT_FAILURE)
        }
    }

    @MainActor
    private static func signedIn(_ transport: RoundTripTransport) async throws -> AppSession {
        let session = AppSession(makeTransport: { transport })
        let random = (UUID().uuidString + UUID().uuidString).filter(\.isHexDigit)
        let result = await session.login(code: String(random.prefix(40)))
        try check(result == .signedIn && session.user?.active == true && !session.isDemo, "Local sign-in and status")
        return session
    }

    @MainActor
    private static func enrollEmployee(owner: AppSession, enrollment: RoundTripTransport,
                                       login: RoundTripTransport) async throws -> AppSession {
        let issued: LocalInvitation = try await owner.request("invite", ["name": "模拟外勤", "attendanceOnly": true])
        try check(issued.attendanceOnly && issued.expires > Int(Date().timeIntervalSince1970), "Invitation scope and expiry")
        let roster: MembersResponse = try await owner.request("members")
        let pending = roster.members.filter { $0.id == issued.id }
        try check(pending.count == 1 && pending[0].attendanceOnly && !pending[0].joined, "One pending timekeeper")
        let invitation = try value(EmployeeInvitation(Console.home.absoluteString + "#join=" + issued.ticket),
                                   "Native invitation link parsing")
        let code = try invitation.makeCode()
        try check(Console.normalize(code) != nil, "Native employee code format")

        // The first transport sees an activation whose acknowledgement is
        // lost. Verification starts a new client, with no activation session.
        var attempts = 0
        let employee = AppSession(makeTransport: {
            attempts += 1
            return attempts == 1 ? enrollment : login
        })
        enrollment.dropNext = "activate"
        let first = await employee.login(code: code, invitation: invitation)
        try check(first == .verifyCode && employee.user == nil && !employee.signingIn, "Uncertain activation result")
        try check(enrollment.counts == ["activate": 1] && login.counts.isEmpty, "No automatic enrollment retry")
        let verified = await employee.login(code: code)
        try check(verified == .signedIn && employee.user?.id == issued.id && employee.user?.attendanceOnly == true,
                  "Employee login verification")
        try check(attempts == 2 && enrollment.counts == ["activate": 1] && login.counts == ["login": 1, "status": 1],
                  "Verification must not resubmit the one-time invitation")
        let refreshed: MembersResponse = try await owner.request("members")
        let matching = refreshed.members.filter { $0.id == issued.id }
        try check(matching.count == 1 && matching[0].joined && matching[0] == employee.user,
                  "Joined timekeeper on both devices")
        print("PASS native invitation, lost activation receipt, one activation and independent code verification")
        return employee
    }

    @MainActor
    private static func run(_ pipe: WorkerPipe) async throws {
        let business = RoundTripTransport(pipe, "owner")
        let enrollment = RoundTripTransport(pipe, "enrollment")
        let personal = RoundTripTransport(pipe, "clock")
        let session = try await signedIn(business)
        let employee = try await enrollEmployee(owner: session, enrollment: enrollment, login: personal)
        try check(session.user?.isOwner == true && employee.user?.attendanceOnly == true, "Account roles")
        try check(business.counts["invite"] == 1, "Single invitation")
        try await attendance(owner: session, worker: employee, transport: personal)
        let customer = try await createCustomer(session, business)
        let number = try await createJob(session, business, customer: customer)
        try await follow(session, business, number: number)
        let quote = try await issue(session, business, customer: customer, number: number)
        try await collect(session, business, number: number, quote: quote)
        try check(business.complete && personal.complete && enrollment.complete, "An expected replay or dropped response was missed")
        let dropped = business.dropped + personal.dropped + enrollment.dropped
        try check(dropped == 11, "Expected eleven lost write responses")
        for account in [employee, session] {
            let answer: ReplyOK = try await account.request("logout")
            try check(answer.ok, "Logout receipt")
            try await expect("sign_in") { _ = try await account.request("status", as: SessionStatus.self) }
            try check(account.user == nil, "Signed-out UI is cleared")
        }
        print("PASS \(dropped) lost replies and verified sign-out on both accounts")
    }

    @MainActor
    private static func attendance(owner: AppSession, worker: AppSession, transport: RoundTripTransport) async throws {
        let employee = try value(worker.user, "Attendance user")
        try await expect("attendance_only") { _ = try await worker.request("overview", as: Overview.self) }
        try check(transport.counts["overview"] == nil, "Business request escaped the personal UI")
        var form = AttendanceSiteFields(site: nil)
        form.name = "模拟打卡点"
        form.latitude = "10.25"
        form.longitude = "140.25"
        form.radius = "50"
        let created: AttendanceSiteResult = try await owner.request("attendance-site-save", form.payload(editing: nil))
        let gps = TestPosition()
        let store = AttendanceStore(session: worker, user: employee, locator: gps)
        await store.appear()
        try check(store.canPunch && store.selected == created.site.staffCopy && gps.reads == 0, "Site projection")
        let attempt = try value(store.attempt, "Clock-in form")
        gps.accuracy = 99
        await store.punch(attempt)
        try check(transport.counts["attendance-punch"] == nil, "Local GPS accuracy gate")
        gps.accuracy = 7
        gps.latitude = 10.5
        await store.punch(attempt)
        try check(store.open == nil && store.canPunch && store.feedback == APIError("out_of_range").localizedDescription,
                  "Worker must reject the out-of-range fix")
        gps.latitude = 10.2501
        transport.dropNext = "attendance-punch"
        await store.punch(attempt)
        try check(store.mustCheck && !store.canPunch, "Uncertain clock-in must lock")
        await store.punch(attempt)
        try check(gps.reads == 3 && transport.counts["attendance-punch"] == 2, "No GPS or resubmit before checking")
        await store.refresh()
        let active = try value(store.open, "Recover the committed clock-in")
        try check(active.member == employee.id && active.inSite.accuracy == 7 && !store.mustCheck, "Recovered clock-in")
        form.name = "第二处模拟地点"
        _ = try await owner.request("attendance-site-save", form.payload(editing: nil), as: AttendanceSiteResult.self)
        form.name = created.site.name
        form.enabled = false
        _ = try await owner.request("attendance-site-save", form.payload(editing: created.site), as: AttendanceSiteResult.self)
        await store.refresh()
        let end = try value(store.attempt, "Alternate active site")
        try check(end.site.id != active.inSite.id && end.shiftID == active.id, "Open shift must survive site retirement")
        transport.dropNext = "attendance-punch"
        await store.punch(end)
        try check(store.mustCheck, "Uncertain clock-out must lock")
        await store.refresh()
        try check(store.open == nil && !store.mustCheck && gps.reads == 4, "Clock-out reconciled without GPS")
        let team = AttendanceStore(session: owner, user: try value(owner.user, "Manager"), locator: gps)
        await team.appear()
        team.range.member = employee.id
        team.range.from = try value(AttendanceTime.date(active.day), "Date of original entry")
        await team.query()
        let record = try value(team.history.rows.first, "Stored shift")
        try check(record.id == active.id && record.outSite?.id == end.site.id && team.history.rows.count == 1, "One shift only")
        let data = try value(await team.exportCSV(), "Owner CSV")
        let csv = String(decoding: data, as: UTF8.self)
        try check(csv.contains(employee.name) && csv.contains(end.site.name) && !csv.contains("140.25"), "No raw position in CSV")
        let denied = await store.exportCSV()
        try check(denied == nil, "No manager export for employee")
        print("PASS attendance, site changes, location gates and both lost punch receipts")
    }

    @MainActor
    private static func createCustomer(_ session: AppSession, _ transport: RoundTripTransport) async throws -> ClientRecord {
        var fields = ClientRecord.Info.blank
        fields.name = "  示例联系人  "
        fields.company = "本地模拟物业"
        fields.address = "入口\n西侧"
        fields.notes = "现场复尺\n上午"
        let contacts = [SalesContact(method: "email", value: "  local@example.org  ")]
        let create = try ClientSubmission(fields, contacts: contacts, record: nil, key: UUID())
        transport.dropNext = "customer-save"
        try await expect("no_answer") { _ = try await session.request("customer-save", create.payload, as: SavedClient.self) }
        let retry: SavedClient = try await session.request("customer-save", create.payload)
        try check(retry.repeated == true && retry.ok, "Client retry")
        let filter = SalesFilter(.customers, search: "示例联系人")
        let list: SalesCustomersResponse = try await session.request("customers", filter.request(before: nil))
        try check(list.customers.count == 1 && list.customers.first?.id == retry.id, "One new client")
        let profile: CustomerProfile = try await session.request("customer", ["id": retry.id])
        let stored = profile.customer.details
        try check(stored.address == "入口 西侧" && stored.notes == fields.notes && stored.contacts.first?.value == "local@example.org",
                  "Native address and contact normalization")
        print("PASS client form and idempotent creation")
        return profile.customer
    }

    @MainActor
    private static func createJob(_ session: AppSession, _ transport: RoundTripTransport, customer: ClientRecord) async throws -> String {
        var draft = SalesDraft(customerID: customer.id, customerLabel: customer.details.name)
        draft.assignee = session.user?.id
        draft.title = "站厅分隔栏"
        draft.location = "本机演示"
        draft.notes = "仅测试\n分段送货"
        draft.rows = [
            SalesDraftLine(code: "R1", spec: "主段", quantity: "４．２", unit: "m"),
            SalesDraftLine(name: "安装", quantity: "1", unit: "job"),
            SalesDraftLine(code: "R1", spec: "收口", quantity: "0.5", unit: "m")
        ]
        try check(draft.warning == nil, "New job validation")
        var submission = SalesSubmission()
        let initial = submission.payload { draft.body(requestID: $0) }
        transport.dropNext = "deal-new"
        do {
            _ = try await session.request("deal-new", initial, as: SalesCreated.self)
            throw CheckFailure("Job response was not dropped")
        } catch let error as APIError where error.code == "no_answer" {
            _ = submission.failure(error, sent: initial)
        }
        draft.title = "重试时不得替换原始内容"
        let retry = submission.payload { draft.body(requestID: $0) }
        let created: SalesCreated = try await session.request("deal-new", retry)
        try check(created.repeated == true, "One job only")
        let view: SalesDealResponse = try await session.request("deal", ["number": created.number])
        let detail = view.deal.details
        try check(view.customer.id == customer.id && detail.title == "站厅分隔栏" && detail.rows.count == 3,
                  "Job linked to existing customer")
        try check(detail.rows.first?.quantity == "4.2" && detail.rows[1].name == "安装", "Native line normalization")
        let profile: CustomerProfile = try await session.request("customer", ["id": customer.id])
        try check(profile.deals.count == 1 && profile.deals[0].number == created.number, "Customer history")
        print("PASS new job, existing customer, repeated products and immutable retry body")
        return created.number
    }

    @MainActor
    private static func follow(_ session: AppSession, _ transport: RoundTripTransport, number: String) async throws {
        let original: SalesDealResponse = try await session.request("deal", ["number": number])
        let edit = SalesFollowChange(note: "  重新量尺  ", due: nil, assignee: nil, original: original.deal)
        try check(edit.hasChanges && edit.ownerChanged, "Follow-up edit")
        var submission = SalesSubmission()
        let body = submission.payload { edit.body(number: number, requestID: $0) }
        transport.dropNext = "deal-follow"
        do {
            _ = try await session.request("deal-follow", body, as: ReplyOK.self)
            throw CheckFailure("Note response was not dropped")
        } catch let error as APIError where error.code == "no_answer" {
            _ = submission.failure(error, sent: body)
        }
        let retry = submission.payload { edit.body(number: number, requestID: $0) }
        let answer: ReplyOK = try await session.request("deal-follow", retry)
        let detail: SalesDealResponse = try await session.request("deal", ["number": number])
        try check(answer.ok && detail.deal.due == nil && detail.deal.assignee == nil, "Explicit clear of due date and assignee")
        try check(detail.events.filter { $0.body.note == "重新量尺" }.count == 1, "Single follow-up after retry")
        print("PASS follow-up note, date and assignee clears")
    }

    @MainActor
    private static func issue(_ session: AppSession, _ transport: RoundTripTransport,
                              customer: ClientRecord, number: String) async throws -> QuoteResponse.Record {
        let editor = QuoteEditor()
        await editor.start(number: number, id: nil, session: session)
        try check(editor.canIssue && editor.form.rows.count == 3, "Editor loads the server job")
        for (index, price) in ["680", "3000.1234", "0.01"].enumerated() { editor.form.rows[index].price = price }
        editor.form.discount = "56.13"
        editor.form.freight = "200"
        editor.form.rate = "13"
        editor.form.language = "both"
        let totals = try editor.form.validated()
        try check(totals.lines == [285_600, 300_012, 1] && totals.total == 678_000, "Native rounding, freight and tax")
        transport.dropNext = "quote-save"
        await editor.save(session, issue: true)
        try check(editor.pendingSave && editor.locked && transport.counts["quote-move"] == nil, "Lost save must not issue")
        await editor.save(session)
        let saved = try value(editor.record, "Recovered draft")
        try check(saved.total == totals.total && saved.state == "draft", "Server and Swift totals agree")

        // Another editor changed the customer after this quote was opened.
        var changed = customer.details
        changed.name = "更新后的示例联系人"
        let update = try ClientSubmission(changed, contacts: changed.contacts, record: customer, key: UUID())
        _ = try await session.request("customer-save", update.payload, as: SavedClient.self)
        await editor.save(session, issue: true)
        try check(editor.needsRefresh && !editor.pendingSave, "Stale recipient must block issue")
        await editor.refresh(session)
        try check(editor.record?.state == "draft" && editor.recipient?.name == changed.name, "Reloaded recipient")

        transport.dropNext = "quote-move"
        await editor.save(session, issue: true)
        try check(editor.needsRefresh && !editor.canIssue, "Lost issuance response")
        await editor.refresh(session)
        try check(editor.record?.state == "sent" && editor.record?.id == saved.id, "Recovered issued quotation")
        transport.dropNext = "quote-move"
        await editor.move("accepted", session: session)
        try check(editor.needsRefresh, "Lost confirmation response")
        await editor.refresh(session)
        let accepted = try value(editor.record, "Recovered acceptance")
        try check(accepted.state == "accepted" && accepted.details.to?.name == changed.name && accepted.total == totals.total,
                  "Frozen recipient and contract amount")
        let view: SalesDealResponse = try await session.request("deal", ["number": number])
        try check(view.quotes.count == 1 && view.accepted?.id == accepted.id && view.deal.stage == "preparing", "One contract only")
        print("PASS QuoteEditor stale-customer handling, saved/issued/accepted state reconciliation")
        return accepted
    }

    @MainActor
    private static func collect(_ session: AppSession, _ transport: RoundTripTransport,
                                number: String, quote: QuoteResponse.Record) async throws {
        func payment(_ amount: String) throws -> QuotePaymentRequest {
            try QuotePaymentRequest(number: number, quoteID: quote.id, currency: quote.currency, amount: amount,
                                    date: LS.day(), method: "模拟收款", note: "测试记录")
        }
        func balance() async throws -> Int {
            let snapshot: QuoteDealResponse = try await session.request("deal", ["number": number])
            return try snapshot.balance(quoteID: quote.id, currency: quote.currency)
        }
        let initialBalance = try await balance()
        try check(initialBalance == quote.total, "Initial amount due")
        let deposit = try payment("100.55")
        transport.dropNext = "payment-add"
        try await expect("no_answer") {
            _ = try await session.request("payment-add", deposit.payload(confirm: false), as: QuoteReceipt.self)
        }
        let recorded: QuoteReceipt = try await session.request("payment-add", deposit.payload(confirm: false))
        let due = try await balance()
        try check(recorded.ok && due == quote.total - deposit.amount, "Deposit applied exactly once")
        let oversized = try payment(QuoteMoney.amountText(due + 1))
        try await expect("overpaid") {
            _ = try await session.request("payment-add", oversized.payload(confirm: false), as: QuoteReceipt.self)
        }
        let last = try payment(QuoteMoney.amountText(due))
        _ = try await session.request("payment-add", last.payload(confirm: false), as: QuoteReceipt.self)
        let paid: SalesDealResponse = try await session.request("deal", ["number": number])
        let remaining = try await balance()
        try check(remaining == 0 && paid.payments.count == 2 && paid.paidByCurrency[quote.currency] == quote.total,
                  "Two installments settle the single contract")
        let dashboard: Overview = try await session.request("overview", ["preview": true])
        try check(dashboard.owing.isEmpty && dashboard.active == 1, "Dashboard after settlement")
        let interval = ["from": LS.day(Date().addingTimeInterval(-86_400)), "to": LS.day()]
        let report: PerformanceReport = try await session.request("report", interval)
        try check(report.received.first?.amount == quote.total && report.received.first?.n == 2, "Report after settlement")
        print("PASS quoted balance, lost receipt, overpayment guard and final ledger")

        // The native stage form includes the stage the person actually saw.
        // A replay of that transition is safe, a different stale action is not.
        try check(paid.availableStages.contains("done"), "Job can be marked complete")
        let finish = ["number": paid.deal.number, "from": paid.deal.stage, "stage": "done", "reason": ""]
        transport.dropNext = "deal-move"
        try await expect("no_answer") {
            _ = try await session.request("deal-move", finish, as: ReplyOK.self)
        }
        let replay: ReplyOK = try await session.request("deal-move", finish)
        try check(replay.ok, "Final stage receipt")
        var stale = finish
        stale["stage"] = "shipping"
        try await expect("stale") {
            _ = try await session.request("deal-move", stale, as: ReplyOK.self)
        }
        let closed: SalesDealResponse = try await session.request("deal", ["number": number])
        let final: Overview = try await session.request("overview", ["preview": true])
        try check(closed.deal.closed && closed.deal.stage == "done" && closed.deal.due == nil, "Closed state")
        try check(closed.events.filter { $0.kind == "stage" && $0.body.to == "done" }.count == 1, "Single closing event")
        try check(final.active == 0 && final.stages["done"] == 1 && final.owing.isEmpty, "Final dashboard")
        print("PASS job completion, exact replay and rejected stale transition")
    }
}
