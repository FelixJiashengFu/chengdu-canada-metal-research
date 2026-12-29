import SwiftUI

extension View {
    @ViewBuilder func quoteNumberKeyboard() -> some View {
        #if os(iOS)
        self.keyboardType(Locale.current.decimalSeparator == "." ? .decimalPad : .numbersAndPunctuation)
        #else
        self
        #endif
    }
}

/// One confirmation, one immutable payload. A lost response never creates a new request ID.
struct QuotePaymentRequest {
    let number: String
    let quoteID: Int
    let currency: String
    let amount: Int
    let date: String
    let method: String
    let note: String
    let requestID = UUID().uuidString.lowercased()

    init(number: String, quoteID: Int, currency: String, amount: String, date: String,
         method: String, note: String) throws {
        guard quoteID > 0, !number.isEmpty, QuoteForm.currencies.contains(currency) else {
            throw APIError("payment_changed")
        }
        guard let value = QuoteMoney.cents(amount), value > 0, value <= QuoteMoney.maxPayment else {
            throw QuoteProblem("amount", "收款金额应大于零，最多 2 位小数，单笔上限为 " + LS.money(QuoteMoney.maxPayment, currency) + "。")
        }
        guard LS.date(date) != nil, date <= LS.day() else { throw APIError("date") }
        try method.quoteCheck("收款方式", limit: 60)
        try note.quoteCheck("备注", limit: 300, multiline: true)
        self.number = number
        self.quoteID = quoteID
        self.currency = currency
        self.amount = value
        self.date = date
        self.method = method.quoteTrimmed
        self.note = note.quoteTrimmed
    }

    func payload(confirm: Bool) -> [String: Any] {
        var result: [String: Any] = [
            "number": number, "kind": "in", "quoteId": quoteID, "currency": currency,
            "amount": QuoteMoney.amountText(amount), "date": date,
            "method": method, "note": note, "requestId": requestID
        ]
        if confirm { result["confirm"] = true }
        return result
    }
}

@MainActor
struct PaymentView: View {
    @EnvironmentObject private var session: AppSession
    @Environment(\.dismiss) private var dismiss

    let number: String
    let quoteID: Int
    let currency: String
    let balance: Int
    let onSaved: () -> Void

    @State private var remaining: Int
    @State private var amount: String
    @State private var date = Date()
    @State private var method = ""
    @State private var note = ""
    @State private var warning: String?
    @State private var account: UUID?
    @State private var busy = false
    @State private var requiresReview = false
    @State private var pending: QuotePaymentRequest?
    @State private var exceeded = false
    @State private var uncertain = false
    @State private var confirming = false
    @State private var closing = false

    init(number: String, quoteID: Int, currency: String, balance: Int, onSaved: @escaping () -> Void) {
        self.number = number
        self.quoteID = quoteID
        self.currency = currency
        self.balance = balance
        self.onSaved = onSaved
        _remaining = State(initialValue: balance)
        _amount = State(initialValue: balance > 0 ? QuoteMoney.amountText(balance) : "")
    }

    private var isCurrent: Bool {
        guard let user = session.user else { return false }
        return session.identity == account && !user.attendanceOnly
    }
    private var changed: Bool {
        amount != (balance > 0 ? QuoteMoney.amountText(balance) : "") || !method.isEmpty ||
            !note.isEmpty || LS.day(date) != LS.day()
    }
    private var prompt: String {
        guard let payment = pending else { return "" }
        let text = "\(number)\n\(payment.date) · \(payment.method.isEmpty ? "未填方式" : payment.method)\n" +
            "收款 \(payment.currency) \(LS.money(payment.amount, payment.currency))"
        if exceeded {
            return text + "\n当前待收 \(LS.money(remaining, currency))，登记后会超出合同金额。请核对实际到账记录。"
        }
        return text + "\n此操作仅登记账目，不发起转账。"
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("业务单 \(number)") {
                    LabeledContent("当前待收", value: LS.money(remaining, currency))
                        .font(.headline.monospacedDigit())
                    LabeledContent(currency) {
                        TextField("收款金额", text: $amount)
                            .quoteNumberKeyboard()
                            .multilineTextAlignment(.trailing)
                            .font(.title3.monospacedDigit())
                    }
                    DatePicker("收款日期", selection: $date, in: ...Date(), displayedComponents: .date)
                        .environment(\.timeZone, LS.zone)
                    TextField("收款方式，如对公转账", text: $method)
                    TextField("备注（选填）", text: $note, axis: .vertical).lineLimit(2...5)
                }
                .disabled(busy || uncertain || requiresReview || confirming)
                Section {
                    if let warning {
                        Label(warning, systemImage: "exclamationmark.triangle")
                            .foregroundStyle(.orange).fixedSize(horizontal: false, vertical: true)
                    }
                    if requiresReview {
                        Button("返回核对业务单") { dismiss() }
                    } else {
                        Button {
                            if uncertain { Task { await submit(retry: true) } }
                            else { prepare() }
                        } label: {
                            HStack {
                                if busy { ProgressView().controlSize(.small) }
                                Text(busy ? "正在核对…" : uncertain ? "用原请求核对并重试" : "核对收款")
                            }
                            .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(LSPrimaryButtonStyle())
                        .disabled(busy || !isCurrent || confirming)
                    }
                } footer: {
                    Text("按成都日期登记，仅记录实际到账金额。请勿重复录入同一笔收款。")
                }
            }
            .formStyle(.grouped)
            .navigationTitle("登记收款")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") {
                        if requiresReview { dismiss() }
                        else if uncertain || changed { closing = true }
                        else { dismiss() }
                    }
                    .disabled(busy)
                }
            }
            .alert(exceeded ? "确认超额收款？" : "确认收款金额？", isPresented: $confirming) {
                Button("返回修改", role: .cancel) { pending = nil }
                if exceeded {
                    Button("确认超额登记", role: .destructive) { Task { await submit(retry: false) } }
                } else {
                    Button("确认登记") { Task { await submit(retry: false) } }
                }
            } message: { Text(prompt) }
            .alert(uncertain ? "这笔收款尚未核实" : "放弃填写内容？", isPresented: $closing) {
                Button("继续核对", role: .cancel) {}
                Button("返回业务单", role: .destructive) {
                    dismiss()
                }
            } message: {
                Text(uncertain ? "可能已登记成功。返回后请先核对收款明细，不要重新录入。" : "未登记的内容将被丢弃。")
            }
        }
        .interactiveDismissDisabled(busy || uncertain || changed || requiresReview)
        .onAppear {
            if account == nil { account = session.identity }
        }
        #if os(macOS)
        .frame(minWidth: 440, minHeight: 480)
        #endif
    }

    private func prepare() {
        guard !busy, !uncertain, !requiresReview, isCurrent else { return }
        do {
            let payment = try QuotePaymentRequest(number: number, quoteID: quoteID, currency: currency,
                amount: amount, date: LS.day(date), method: method, note: note)
            pending = payment
            warning = nil
            exceeded = payment.amount > remaining
            confirming = true
        } catch { warning = error.localizedDescription }
    }

    private func submit(retry: Bool) async {
        guard let pending, isCurrent, !busy, !requiresReview, retry == uncertain else { return }
        busy = true
        defer { busy = false }
        var submitted = false
        do {
            if !retry {
                let latest = try await session.request("deal", ["number": number], as: QuoteDealResponse.self)
                guard isCurrent, latest.deal.number == number, !latest.customer.erased else {
                    throw APIError("payment_changed")
                }
                let due = try latest.balance(quoteID: quoteID, currency: currency)
                guard due == remaining else {
                    remaining = due
                    self.pending = nil
                    warning = "其他设备更新了余额。当前待收 \(LS.money(due, currency))，请核对已填金额后再登记。"
                    return
                }
            }
            guard isCurrent, !Task.isCancelled else { return }
            submitted = true
            let receipt = try await session.request("payment-add", pending.payload(confirm: exceeded),
                                                    as: QuoteReceipt.self)
            guard receipt.ok else { throw APIError("invalid_response") }
            if isCurrent { finish() }
        } catch {
            guard isCurrent else { return }
            let code = (error as? APIError)?.code ?? ""
            if ["already_recorded", "payment_changed", "needs_agreed_quote", "missing",
                "other_currency", "currency_changed", "overpaid", "stale"].contains(code) {
                requiresReview = true
                warning = error.localizedDescription + " 请返回核对收款明细。"
            } else if submitted && (retry || !["amount", "date", "invalid_fields", "size", "too_many"].contains(code)) {
                uncertain = true
                warning = "回执尚未确认。保留原金额、日期及请求编号后重试，可避免重复登记。"
            } else {
                self.pending = nil
                warning = submitted ? error.localizedDescription : "未登记。核对最新余额失败，请稍后再试。"
            }
        }
    }

    private func finish() {
        guard isCurrent else { return }
        onSaved()
        dismiss()
    }
}
