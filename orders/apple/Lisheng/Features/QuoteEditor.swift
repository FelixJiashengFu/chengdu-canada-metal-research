import SwiftUI

/// Only a previously unacknowledged draft save can be replayed. State changes
/// are reconciled by reading the quote, never by automatically sending again.
@MainActor
final class QuoteEditor: ObservableObject {
    typealias Record = QuoteResponse.Record
    typealias Defaults = QuoteSettingsResponse.Defaults

    @Published private(set) var job: QuoteDealResponse?
    @Published private(set) var record: Record?
    @Published private(set) var defaults: Defaults?
    @Published var form = QuoteForm()
    @Published private(set) var busy = false
    @Published var warning: String?
    @Published var message: String?
    @Published private(set) var needsRefresh = false
    @Published private(set) var pendingSave = false
    @Published var expiredConfirmation = false

    private var original: QuoteForm?
    private var requestID = UUID().uuidString.lowercased()
    private var retryForm: QuoteForm?
    private var targetID: Int?
    private var number = ""
    private var account: UUID?
    private var sourceID: Int?
    private var revision = UUID()

    var erased: Bool { job?.customer.erased == true || record?.details.erased == true }
    var recipient: QuoteRecipient? {
        if record?.sent != nil { return record?.details.to }
        return record?.details.to ?? job?.to
    }
    var editable: Bool { !erased && (record == nil || record?.state == "draft") }
    var dirty: Bool { editable && job != nil && form != original }
    var unacknowledged: Bool { pendingSave || needsRefresh }
    var locked: Bool { busy || unacknowledged }
    var canCopy: Bool { !erased && job?.closed == false && !pendingSave && !busy }
    var canIssue: Bool { job?.closed == false && editable && !locked }
    var stateLabel: String {
        guard let record else { return "新报价" }
        return ["draft": "草稿", "sent": "已发出", "accepted": "客户已确认",
                "declined": "客户未接受", "void": "已作废"][record.state] ?? "待核对"
    }

    func belongs(to session: AppSession) -> Bool {
        guard let user = session.user else { return false }
        return !user.attendanceOnly && session.identity == account
    }

    private func check(_ token: UUID, _ session: AppSession) throws {
        guard revision == token, belongs(to: session), !Task.isCancelled else {
            throw CancellationError()
        }
    }

    func start(number: String, id: Int?, session: AppSession) async {
        guard job == nil || !belongs(to: session) || number != self.number || id != sourceID else { return }
        revision = UUID()
        self.number = number
        account = session.identity
        sourceID = id
        targetID = id
        job = nil
        record = nil
        defaults = nil
        form = QuoteForm()
        original = nil
        pendingSave = false
        retryForm = nil
        needsRefresh = false
        busy = false
        requestID = UUID().uuidString.lowercased()
        await refresh(session)
    }

    func refresh(_ session: AppSession) async {
        guard !busy, !pendingSave, belongs(to: session) else { return }
        busy = true
        warning = nil
        message = nil
        let token = revision
        defer { if revision == token { busy = false } }
        do {
            try await load(session, token: token)
        } catch {
            guard revision == token, belongs(to: session), !Task.isCancelled else { return }
            warning = error.localizedDescription
        }
    }

    private func load(_ session: AppSession, token: UUID) async throws {
        let result = try await session.request("deal", ["number": number], as: QuoteDealResponse.self)
        try check(token, session)
        guard result.deal.number == number else { throw APIError("invalid_response") }
        var quote: Record?
        if let targetID {
            let response = try await session.request("quote", ["id": targetID], as: QuoteResponse.self)
            try check(token, session)
            guard response.quote.id == targetID, response.quote.job == number else {
                throw APIError("invalid_response")
            }
            quote = response.quote
        } else if result.closed {
            throw APIError("deal_closed")
        }
        var settings: Defaults?
        let redacted = result.customer.erased || quote?.details.erased == true
        if !redacted && (quote == nil || quote?.state == "draft") {
            settings = try await session.request("settings", as: QuoteSettingsResponse.self).settings
            try check(token, session)
        }
        var value = QuoteForm()
        if !redacted {
            if let quote {
                value = try QuoteForm(record: quote)
                guard try value.validated().total == quote.total else {
                    throw QuoteProblem("amount", "报价明细和系统合计不一致，请核对原记录。")
                }
            } else if let settings {
                value = QuoteForm(job: result, settings: settings)
            }
        }
        job = result
        record = quote
        defaults = settings
        form = value
        original = value
        needsRefresh = false
        expiredConfirmation = false
        warning = nil
    }

    func copyRevision(_ session: AppSession) async {
        guard canCopy, belongs(to: session) else { return }
        busy = true
        let token = revision
        defer { if revision == token { busy = false } }
        do {
            let latest = try await session.request("deal", ["number": number], as: QuoteDealResponse.self)
            try check(token, session)
            guard latest.deal.number == number, !latest.customer.erased, !latest.closed else {
                throw APIError("deal_closed")
            }
            let settings = try await session.request("settings", as: QuoteSettingsResponse.self).settings
            try check(token, session)
            job = latest
            defaults = settings
            record = nil
            targetID = nil
            requestID = UUID().uuidString.lowercased()
            original = nil
            form.validUntil = QuoteForm.expiry(days: settings.validDays)
            needsRefresh = false
            expiredConfirmation = false
            warning = nil
            message = "已复制为新草稿。有效期已更新，请核对当前客户和项目。"
        } catch {
            if revision == token && belongs(to: session) { warning = error.localizedDescription }
        }
    }

    private func saveFailure(_ error: Error) {
        let code = (error as? APIError)?.code
        if let code, ["stale", "quote_fixed", "missing", "deal_closed"].contains(code) {
            needsRefresh = true
            pendingSave = false
            warning = error.localizedDescription + " 本机所填内容仍保留，请核对后再操作。"
        } else if let code, ["invalid_fields", "date", "size", "quantity", "items", "amount", "too_many"].contains(code) {
            pendingSave = false
            warning = error.localizedDescription
        } else {
            pendingSave = true
            warning = "未收到草稿回执。可用原请求重试保存，系统不会自动标记发出。"
        }
    }

    func save(_ session: AppSession, issue: Bool = false) async {
        guard belongs(to: session), editable, let job, !busy, !needsRefresh,
              !issue || canIssue else { return }
        if pendingSave, let retryForm { form = retryForm }
        let expected: QuoteBreakdown
        do {
            expected = try form.validated()
            if issue {
                guard expected.total > 0 else { throw QuoteProblem("amount", "发出前，合计金额必须大于零。") }
                guard form.validUntil >= LS.day() else { throw APIError("quote_expired") }
                guard recipient != nil else { throw APIError("invalid_response") }
            }
        } catch {
            warning = error.localizedDescription
            return
        }
        let token = revision
        busy = true
        warning = nil
        message = nil
        defer { if revision == token { busy = false } }
        var body: [String: Any] = ["currency": form.currency, "validUntil": form.validUntil, "details": form.payload]
        if let record {
            body["id"] = record.id
            body["version"] = record.version
        } else {
            body["number"] = number
            body["requestId"] = requestID
        }
        let saved: QuoteSaved
        do {
            saved = try await session.request("quote-save", body, as: QuoteSaved.self)
            try check(token, session)
            guard saved.ok, saved.id > 0, saved.version > 0,
                  record == nil || saved.id == record?.id else { throw APIError("invalid_response") }
        } catch {
            if revision == token && belongs(to: session) {
                saveFailure(error)
                retryForm = pendingSave ? form : nil
            }
            return
        }
        targetID = saved.id
        original = form
        pendingSave = false
        retryForm = nil
        needsRefresh = true
        guard saved.total == expected.total else {
            warning = "系统保存的合计与本机计算不同。未标记发出，请重新载入核对。"
            return
        }
        if issue {
            await changeState(session, token: token, body: [
                "id": saved.id, "version": saved.version, "state": "sent",
                "dealVersion": job.deal.version, "customerVersion": job.customer.version
            ], state: "sent")
        } else {
            await readAfterWrite(session, token: token, success: "草稿已保存。")
        }
    }

    func move(_ state: String, session: AppSession, reason: String = "", confirm: Bool = false) async {
        guard belongs(to: session), !locked, !erased, let record else { return }
        switch (record.state, state) {
        case ("sent", "accepted"), ("sent", "declined"), ("draft", "void"), ("sent", "void"): break
        case ("accepted", "void"):
            guard session.user?.isOwner == true, !reason.quoteTrimmed.isEmpty else {
                warning = "仅负责人可以作废已确认的报价，且必须填写原因。"
                return
            }
        default: return
        }
        do { try reason.quoteCheck("作废原因", limit: 300, multiline: true) }
        catch { warning = error.localizedDescription; return }
        var body: [String: Any] = ["id": record.id, "version": record.version, "state": state]
        if !reason.quoteTrimmed.isEmpty { body["reason"] = reason.quoteTrimmed }
        if confirm { body["confirm"] = true }
        busy = true
        warning = nil
        message = nil
        let token = revision
        defer { if revision == token { busy = false } }
        await changeState(session, token: token, body: body, state: state)
    }

    private func changeState(_ session: AppSession, token: UUID, body: [String: Any], state: String) async {
        do {
            let receipt = try await session.request("quote-move", body, as: QuoteReceipt.self)
            try check(token, session)
            guard receipt.ok else { throw APIError("invalid_response") }
        } catch {
            guard token == revision, belongs(to: session) else { return }
            let code = (error as? APIError)?.code
            if code == "quote_expired" && state == "accepted" {
                expiredConfirmation = true
                return
            }
            needsRefresh = true
            if let code, ["stale", "missing", "already_accepted", "other_currency", "deal_closed",
                          "quote_expired", "owner_only", "amount"].contains(code) {
                warning = (state == "sent" ? "草稿已保存，尚未标记发出。" : "") + error.localizedDescription
            } else {
                warning = "未收到状态回执。请重新载入核对，先不要重复操作。"
            }
            return
        }
        let notice = ["sent": "已标记发出，请自行交付给客户。", "accepted": "已确认报价，业务单已进入备料。",
                      "declined": "已记录客户未接受。", "void": "报价已作废。"][state] ?? "已更新。"
        await readAfterWrite(session, token: token, success: notice)
    }

    private func readAfterWrite(_ session: AppSession, token: UUID, success: String) async {
        needsRefresh = true
        do {
            try await load(session, token: token)
            message = success
        } catch {
            guard token == revision, belongs(to: session) else { return }
            warning = success + " 暂时无法刷新，请重新载入，勿重复提交。"
        }
    }
}
