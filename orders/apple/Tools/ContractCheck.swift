// Consumer for contracts.mjs. Compile separately from the app entry point.
// No fixture is persisted and no network requests originate from this tool.
import Foundation

private struct ContractFailure: Error, CustomStringConvertible {
    let description: String
    init(_ value: String) { description = value }
}

private func require(_ condition: @autoclosure () throws -> Bool, _ label: String) throws {
    if try !condition() { throw ContractFailure(label) }
}

@MainActor
private final class WorkerSamples {
    typealias Object = [String: Any]
    private let all: [String: Object]
    private var consumed = Set<String>()
    var count: Int { all.count }

    init() throws {
        let input = FileHandle.standardInput.readDataToEndOfFile()
        guard !input.isEmpty, let samples = try JSONSerialization.jsonObject(with: input) as? [String: Object] else {
            throw ContractFailure("Expected the fixture stream from contracts.mjs")
        }
        all = samples
    }

    private func bytes(_ name: String) throws -> Data {
        guard let sample = all[name], let code = sample["status"] as? Int,
              let action = sample["action"] as? String, Console.actions.contains(action),
              let body = sample["body"] as? Object else { throw ContractFailure("Missing or invalid sample \(name)") }
        consumed.insert(name)
        let raw = try JSONSerialization.data(withJSONObject: body)
        return try LiveService.decode(raw, status: code, read: Console.read.contains(action))
    }

    func decode<T: Decodable>(_ name: String, _ type: T.Type) throws -> T {
        do { return try JSONDecoder().decode(type, from: bytes(name)) }
        catch let e as DecodingError {
            throw ContractFailure("\(name) failed decoding as \(type). \(e)")
        }
    }

    func rejection(_ name: String, _ expected: String) throws -> APIError {
        do {
            _ = try bytes(name)
        } catch let error as APIError {
            try require(error.code == expected, "\(name) mapped to an unexpected error")
            return error
        }
        throw ContractFailure("\(name) unexpectedly succeeded")
    }

    func finish() throws {
        let unused = Set(all.keys).subtracting(consumed)
        try require(unused.isEmpty, "Unchecked responses \(unused.sorted())")
    }
}

@main
struct ContractCheck {
    @MainActor
    static func main() {
        do {
            let responses = try WorkerSamples()
            try peopleAndAttendance(responses)
            try intakeAndCustomers(responses)
            try quotesAndPayments(responses)
            try listsAndDashboard(responses)
            try responses.finish()
            print("PASS \(responses.count) local Worker response contracts → native Swift models")
        } catch {
            FileHandle.standardError.write(Data("Contract check failed. \(error)\n".utf8))
            exit(EXIT_FAILURE)
        }
    }

    @MainActor
    private static func peopleAndAttendance(_ samples: WorkerSamples) throws {
        let owner = try samples.decode("owner", SessionStatus.self)
        let employee = try samples.decode("clockAccount", SessionStatus.self)
        let team = try samples.decode("team", MembersResponse.self)
        let personal = try samples.decode("clockMembers", MembersResponse.self)
        try require(owner.me.isOwner && owner.me.active && owner.fresh == 0, "Owner counters")
        try require(employee.me.attendanceOnly && !employee.me.isOwner && employee.fresh == nil, "Attendance-only status")
        try require(team.members.contains(employee.me) && personal.members == [employee.me], "Staff scope and D1 flags")

        let before = try samples.decode("clockBefore", AttendanceResult.self)
        let created = try samples.decode("site", AttendanceSiteResult.self)
        let place = try samples.decode("staffLocation", AttendanceResult.self)
        try require(before.sites.isEmpty && before.summary?.count == 0, "Empty history")
        try require(created.ok && created.site.version == 1 && created.site.enabled && created.site.latitude != nil, "Owner site")
        try require(place.sites == [created.site.staffCopy] && !place.canManage, "Employee site projection")
        let attempt = AttendanceAttempt(site: created.site.staffCopy, shiftID: nil)
        try require(attempt.requestID == attempt.requestID.lowercased(), "Punch UUID format")
        _ = try samples.rejection("tooFar", "out_of_range")
        let entry = try samples.decode("clockIn", AttendanceResult.self)
        let repeatEntry = try samples.decode("clockRetry", AttendanceResult.self)
        let exit = try samples.decode("clockOut", AttendanceResult.self)
        try require(entry.open?.member == employee.me.id && entry.open?.inSite.accuracy == 8, "Clock-in")
        try require(entry.row == repeatEntry.row && repeatEntry.repeated == true, "Clock-in replay")
        try require(exit.open == nil && exit.row?.clockOut != nil && exit.row?.id == entry.row?.id, "Clock-out")
        let history = try samples.decode("history", AttendanceResult.self)
        guard let start = history.from.flatMap(AttendanceTime.date), let end = history.to.flatMap(AttendanceTime.date) else {
            throw ContractFailure("Missing attendance interval")
        }
        var records = AttendanceHistory()
        try records.append(history, matching: AttendanceRange(from: start, to: end, member: employee.me.id))
        try require(records.rows.first == exit.row && records.summary?.completed == 1, "Owner history")
        try require(records.summary?.seconds == exit.row?.seconds && records.next == nil, "Time totals and cursor")
        let csv = String(decoding: records.csv(), as: UTF8.self)
        try require(csv.contains(employee.me.name) && !csv.contains("140.25"), "CSV projection")
    }

    @MainActor
    private static func intakeAndCustomers(_ samples: WorkerSamples) throws {
        let inbox = try samples.decode("inbox", SalesInboxResponse.self)
        let catalogue = try samples.decode("catalogueRequest", SalesInquiryResponse.self).order
        let quick = try samples.decode("quickRequest", SalesInquiryResponse.self).order
        try require(inbox.orders.count == 2 && !inbox.more && inbox.orders.filter(\.isMessage).count == 1, "Inbox flags")
        try require(!catalogue.isMessage && catalogue.details?.rows?.first?.id == "R1", "Product request")
        try require(quick.isMessage && quick.details?.contacts.count == 2, "Quick request contact channels")
        guard let attachment = quick.details?.attachment else { throw ContractFailure("Missing attachment") }
        try require(attachment.type == "image/png" && Data(base64Encoded: attachment.data)?.count == attachment.size, "Quick attachment")
        try require(try samples.decode("markRead", ReplyOK.self).ok, "Update receipt")
        let converted = try samples.decode("converted", SalesCreated.self)
        let duplicate = try samples.rejection("convertedAgain", "already_converted")
        let linked = try samples.decode("linkedRequest", SalesInquiryResponse.self).order
        try require(duplicate.number == converted.number && linked.job == converted.number, "Converted order link")
        let first = try samples.decode("newDeal", SalesCreated.self)
        let replay = try samples.decode("dealRetry", SalesCreated.self)
        try require(replay.number == first.number && replay.repeated == true, "Job idempotency")
        try require(try samples.decode("createdClient", ReplyOK.self).ok, "Customer creation")
        try require(try samples.decode("clientRetry", ReplyOK.self).ok, "Customer retry")
        let repeatClient = try samples.rejection("knownClient", "customer_exists")
        let client = try samples.decode("client", CustomerProfile.self)
        let clients = try samples.decode("clients", SalesCustomersResponse.self)
        try require(repeatClient.id == client.customer.id && repeatClient.name == client.customer.details.name, "Existing contact")
        try require(client.deals.first?.number == first.number && clients.customers.first?.id == client.customer.id, "Customer jobs")
        try require(try samples.decode("follow", ReplyOK.self).ok, "Follow-up receipt")
    }

    @MainActor
    private static func quotesAndPayments(_ samples: WorkerSamples) throws {
        let defaults = try samples.decode("settings", QuoteSettingsResponse.self).settings
        let job = try samples.decode("draftJob", QuoteDealResponse.self)
        let original = QuoteForm(job: job, settings: defaults)
        try require(!job.customer.erased && original.rows.first?.productID == "R1", "Quote source and customer flag")
        let receipt = try samples.decode("saved", QuoteSaved.self)
        let draft = try samples.decode("draft", QuoteResponse.self).quote
        let quote = try QuoteForm(record: draft)
        let totals = try quote.validated()
        try require(receipt.id == draft.id && receipt.total == totals.total && totals.total == 678_000, "Quote totals to the cent")
        try require(totals.lines == [285_600, 300_012, 1] && totals.tax == 78_000, "Line rounding and tax")
        try require(Set(quote.rows.map(\.id)).count == 3, "Distinct identities for repeated products")
        try require(try samples.decode("issue", QuoteReceipt.self).ok, "Issue receipt")
        try require(try samples.decode("issueRetry", QuoteReceipt.self).repeated == true, "Issue replay")
        let issued = try samples.decode("sent", QuoteResponse.self).quote
        try require(issued.state == "sent" && issued.details.to == job.to && issued.sent != nil, "Frozen recipient")
        try require(try samples.decode("agreed", QuoteReceipt.self).ok, "Accept receipt")
        let approved = try samples.decode("accepted", QuoteResponse.self).quote
        try require(approved.state == "accepted" && approved.total == receipt.total, "Agreement")
        for key in ["payment", "paymentRetry"] {
            try require(try samples.decode(key, QuoteReceipt.self).ok, "\(key) receipt")
        }
        _ = try samples.rejection("excessPayment", "overpaid")
        try require(try samples.decode("stage", ReplyOK.self).ok, "Stage update")
        let view = try samples.decode("bookedJob", SalesDealResponse.self)
        let ledger = try samples.decode("bookedJob", QuoteDealResponse.self)
        let balance = try ledger.balance(quoteID: approved.id, currency: approved.currency)
        try require(view.deal.stage == "making" && view.accepted?.id == approved.id, "Active job state")
        try require(view.payments.count == 3 && view.paidByCurrency["CNY"] == 9888 && balance == 668_112, "Refund and reversal")
        try require(view.events.contains { $0.body.note == "登记模拟跟进" }, "Follow-up timeline")
        let payment = try QuotePaymentRequest(number: view.deal.number, quoteID: approved.id, currency: approved.currency,
                                              amount: "100.55", date: LS.day(), method: "模拟收款", note: "本机")
        let body = payment.payload(confirm: false)
        try require(body["quoteId"] as? Int == approved.id && body["amount"] as? String == "100.55", "Native payment fields")
        let performance = try samples.decode("performance", PerformanceReport.self)
        try require(performance.received.first?.amount == 9888 && performance.agreed.first?.amount == totals.total, "Report totals")
    }

    @MainActor
    private static func listsAndDashboard(_ samples: WorkerSamples) throws {
        let empty = try samples.decode("emptyDashboard", Overview.self)
        let overview = try samples.decode("dashboard", Overview.self)
        let expanded = try samples.decode("fullDashboard", Overview.self)
        try require(empty.active == 0 && empty.recentDeals.isEmpty, "Empty dashboard")
        try require(overview.active == 2 && overview.owing.first?.amount == 668_112, "Dashboard balance")
        try require(expanded.dueMore && expanded.recentMore && expanded.dueDeals.count == 8 && expanded.recentDeals.count == 8,
                    "Dashboard summary limits")
        let outstanding = try samples.decode("owed", SalesDealsResponse.self)
        try require(outstanding.deals.first?.paid == 9888, "Paid amount on the list")
        let due = try samples.decode("duePage", SalesDealsResponse.self)
        let next = try samples.decode("nextDue", SalesDealsResponse.self)
        guard case .due(let day, let id) = due.next, let last = due.deals.last else { throw ContractFailure("Missing date cursor") }
        try require(due.deals.count == 20 && day == last.due && id == last.id, "Date cursor fields")
        try require(next.deals.count == 2 && Set((due.deals + next.deals).map(\.id)).count == 22, "Date page boundary")
        let all = try samples.decode("regularPage", SalesDealsResponse.self)
        let clients = try samples.decode("clientPage", SalesCustomersResponse.self)
        guard case .sequence = all.next, case .sequence = clients.next else { throw ContractFailure("Missing integer cursors") }
        try require(all.deals.count == 20 && clients.customers.count == 20, "Jobs and customer pages")
    }
}
