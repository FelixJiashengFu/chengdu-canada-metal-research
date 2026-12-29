import SwiftUI

struct SalesDraftLine: Identifiable, Equatable {
    let id = UUID()
    var code = ""
    var name = ""
    var spec = ""
    var quantity = ""
    var unit = "set"

    var normalizedQuantity: String {
        quantity.trimmingCharacters(in: .whitespacesAndNewlines).precomposedStringWithCompatibilityMapping
    }

    var warning: String? {
        if code.isEmpty && name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            return "请选择产品或填写名称。"
        }
        if code.isEmpty && name.utf16.count > 80 { return "自定义名称最多 80 个字符。" }
        if spec.utf16.count > 300 { return "规格最多 300 个字符。" }
        let amount = normalizedQuantity
        if !amount.isEmpty && (amount.range(of: #"^[0-9]{1,12}(?:\.[0-9]{1,6})?$"#, options: .regularExpression) == nil ||
                                !amount.contains(where: { "123456789".contains($0) })) {
            return "数量须为正数，最多 6 位小数。暂不确定可留空。"
        }
        return nil
    }

    var body: [String: String] {
        ["id": code, "name": code.isEmpty ? name : "", "spec": spec, "quantity": normalizedQuantity, "unit": unit]
    }
}

private struct SalesLineEditor: View {
    @Binding var line: SalesDraftLine

    var body: some View {
        Picker("产品", selection: $line.code) {
            Text("自定义产品或服务").tag("")
            ForEach(Catalog.products) { product in
                Text("\(product.id) · \(product.name)").tag(product.id)
            }
        }
        .onChange(of: line.code) { _, code in
            if let product = Catalog.products.first(where: { $0.id == code }) { line.unit = product.unit }
        }
        if line.code.isEmpty { TextField("产品或服务名称", text: $line.name) }
        TextField("规格、材质或图号", text: $line.spec)
        TextField("数量（可留空）", text: $line.quantity)
            #if os(iOS)
            .keyboardType(.decimalPad)
            #endif
        Picker("单位", selection: $line.unit) {
            ForEach(["m", "m²", "t", "kg", "set", "pc", "job"], id: \.self) { unit in
                Text(Catalog.unit(unit)).tag(unit)
            }
        }
        if let warning = line.warning { Text(warning).font(.caption).foregroundStyle(.secondary) }
    }
}

@MainActor
private struct SalesCustomerPicker: View {
    let picked: (SalesCustomer) -> Void
    @EnvironmentObject private var session: AppSession
    @Environment(\.dismiss) private var dismiss
    @State private var search = ""

    var body: some View {
        let query = SalesFilter(.customers, search: search)
        SalesCollection(filter: query, emptyText: "没有符合条件的客户") { cursor in
            let data: SalesCustomersResponse = try await session.request("customers", query.request(before: cursor))
            return SalesPage(rows: data.customers, next: data.next)
        } controls: {
            Text("请选择本单对应的客户档案。").font(.callout).foregroundStyle(.secondary)
        } row: { customer in
            Button {
                picked(customer)
                dismiss()
            } label: {
                VStack(alignment: .leading, spacing: 6) {
                    Text(customer.details.name).font(.headline)
                    if let company = customer.details.company, !company.isEmpty { Text(company) }
                    Text(customer.details.contacts.first?.value ?? "暂无联系方式")
                        .font(.callout).foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity, alignment: .leading).lsCard()
            }.buttonStyle(.plain)
        }
        .searchable(text: $search, prompt: "称呼、公司或电话后四位")
        .navigationTitle("选择已有客户")
    }
}

struct SalesDraft: Equatable {
    var customerID: Int?
    var customerLabel: String
    var name = ""
    var company = ""
    var method = "phone"
    var contact = ""
    var source = "wechat"
    var title = ""
    var location = ""
    var delivery: String?
    var due: String? = LS.day()
    var assignee: Int?
    var notes = ""
    var rows: [SalesDraftLine] = []

    var warning: String? {
        if customerID == nil {
            if name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { return "请填写新客户称呼，或选择已有客户。" }
            if name.utf16.count > 60 || company.utf16.count > 100 { return "称呼最多 60 个字符，公司最多 100 个字符。" }
            if contact.utf16.count > 160 { return "联系方式最多 160 个字符。" }
        }
        if title.utf16.count > 100 || location.utf16.count > 130 { return "项目名称最多 100 个字符，交货地点最多 130 个字符。" }
        if notes.utf16.count > 2000 { return "其他要求最多 2,000 个字符。" }
        if rows.count > 100 { return "每张业务单最多 100 项明细。" }
        for (index, row) in rows.enumerated() {
            if let warning = row.warning { return "第 \(index + 1) 项 · " + warning }
        }
        return nil
    }

    func body(requestID: String, match: Int? = nil, separate: Bool = false) -> [String: Any] {
        let details: [String: Any] = [
            "title": title, "location": location, "delivery": delivery ?? "",
            "notes": notes, "rows": rows.map(\.body)
        ]
        var fields: [String: Any] = [
            "source": source, "requestId": requestID, "details": details, "due": due ?? "",
            "assignee": assignee.map { $0 as Any } ?? NSNull()
        ]
        if let id = customerID ?? match { fields["customer"] = id }
        if customerID == nil {
            let value = contact.trimmingCharacters(in: .whitespacesAndNewlines)
            let contacts = value.isEmpty ? [] : [["method": method, "value": value]]
            fields["newCustomer"] = ["name": name, "company": company, "contacts": contacts,
                                     "address": "", "notes": "", "language": "zh"] as [String: Any]
            if separate { fields["separate"] = true }
        }
        return fields
    }
}

@MainActor
struct SalesNewDealView: View {
    @EnvironmentObject private var session: AppSession
    @Environment(\.dismiss) private var dismiss
    let onSaved: (String) -> Void
    private let initial: SalesDraft
    @State private var draft: SalesDraft
    @State private var members: [Member] = []
    @State private var saving = false
    @State private var failure: String?
    @State private var conflict: APIError?
    @State private var confirmMatch = false
    @State private var attempt = SalesSubmission()
    @State private var account: UUID?

    init(customerID: Int? = nil, customerName: String = "", onSaved: @escaping (String) -> Void) {
        let data = SalesDraft(customerID: customerID, customerLabel: customerName)
        self.onSaved = onSaved
        self.initial = data
        self._draft = State(initialValue: data)
    }

    private var dirty: Bool {
        var old = initial
        old.assignee = session.user?.id
        return old != draft
    }

    var body: some View {
        SalesEditor(title: "新建业务单", action: "建立", actionID: "sales.deal.create", dirty: dirty, saving: saving,
                    ready: account == session.identity && (attempt.awaitingConfirmation || draft.warning == nil),
                    awaitingConfirmation: attempt.awaitingConfirmation,
                    error: failure, save: { Task { await save() } }) {
            customer
            Section("项目") {
                TextField("项目名称", text: $draft.title)
                    .accessibilityIdentifier("sales.deal.title")
                TextField("交货地点", text: $draft.location)
                Picker("来源", selection: $draft.source) {
                    ForEach(["wechat", "phone", "visit", "referral", "other"], id: \.self) { source in
                        Text(SalesFilter.sources[source] ?? source).tag(source)
                    }
                }
                SalesAssigneePicker(selection: $draft.assignee, members: members)
                SalesSchedule(title: "安排下次跟进", day: $draft.due, shortcuts: true)
                SalesSchedule(title: "填写期望交期", day: $draft.delivery)
                TextField("其他要求", text: $draft.notes, axis: .vertical).lineLimit(2...8)
            }
            Section("产品明细 · \(draft.rows.count) / 100") {
                ForEach($draft.rows) { $line in
                    SalesLineEditor(line: $line)
                    Button("移除本项", role: .destructive) {
                        let removed = line.id
                        draft.rows.removeAll { $0.id == removed }
                    }
                }
                Button { draft.rows.append(SalesDraftLine()) } label: {
                    Label("添加产品或服务", systemImage: "plus.circle")
                }.disabled(draft.rows.count >= 100)
            }
            if let warning = draft.warning { Text(warning).font(.callout).foregroundStyle(.secondary) }
        }
        .task {
            if account == nil {
                account = session.identity
                draft.assignee = session.user?.id
            }
            guard account == session.identity, session.user?.attendanceOnly == false else { return }
            if let data: MembersResponse = try? await session.request("members"),
               !Task.isCancelled, account == session.identity { members = data.members }
        }
        .confirmationDialog("此联系方式已有客户档案", isPresented: $confirmMatch, titleVisibility: .visible) {
            Button("归到已有客户") {
                if let id = conflict?.id { Task { await save(match: id) } }
            }
            Button("另建新客户") { Task { await save(separate: true) } }
            Button("取消", role: .cancel) {}
        } message: {
            let who = [conflict?.company, conflict?.name].compactMap { $0 }.joined(separator: " ")
            Text("已匹配 \(who)。归到已有客户时，沿用原档案的公司及地址，新称呼按本单联系人处理。")
        }
    }

    @ViewBuilder private var customer: some View {
        Section("客户") {
            if let id = draft.customerID {
                Text(draft.customerLabel.isEmpty ? "客户 \(id)" : draft.customerLabel).font(.headline)
                if initial.customerID == nil {
                    Button("改为新客户") {
                        draft.customerID = nil
                        draft.customerLabel = ""
                    }
                }
            } else {
                TextField("客户称呼（必填）", text: $draft.name)
                    .accessibilityIdentifier("sales.deal.customer")
                TextField("公司", text: $draft.company)
                Picker("联系渠道", selection: $draft.method) {
                    Text("电话").tag("phone")
                    Text("微信").tag("wechat")
                    Text("邮箱").tag("email")
                }
                TextField("联系方式（可选）", text: $draft.contact)
                    #if os(iOS)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .keyboardType(draft.method == "phone" ? .phonePad : draft.method == "email" ? .emailAddress : .default)
                    #endif
            }
            if initial.customerID == nil {
                NavigationLink(draft.customerID == nil ? "选择已有客户" : "更换客户") {
                    SalesCustomerPicker { selected in
                        draft.customerID = selected.id
                        draft.customerLabel = [selected.details.name, selected.details.company]
                            .compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · ")
                    }
                }
            }
        }
    }

    private func save(match: Int? = nil, separate: Bool = false) async {
        guard !saving, session.identity == account, session.user?.attendanceOnly == false,
              attempt.awaitingConfirmation || draft.warning == nil else { return }
        saving = true
        let body = attempt.payload { draft.body(requestID: $0, match: match, separate: separate) }
        do {
            let result: SalesCreated = try await session.request("deal-new", body)
            guard account == session.identity else { return }
            guard result.ok, !result.number.isEmpty else { throw APIError("invalid_response") }
            dismiss()
            onSaved(result.number)
        } catch let api as APIError where api.code == "customer_exists" && api.id != nil {
            guard account == session.identity else { return }
            attempt.allowCustomerChoice()
            saving = false
            conflict = api
            confirmMatch = true
            failure = nil
        } catch {
            guard account == session.identity else { return }
            failure = attempt.failure(error, sent: body)
            saving = false
        }
    }
}
