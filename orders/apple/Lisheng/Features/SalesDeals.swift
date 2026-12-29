import SwiftUI

@MainActor
struct DealsView: View {
    @EnvironmentObject private var session: AppSession
    @State private var selection: String
    @State private var search = ""
    @State private var mine = false
    @State private var creating = false
    @State private var createdNumber: String?
    @State private var pendingNumber: String?

    init(filter: String = "open") {
        _selection = State(initialValue: SalesFilter.stages.contains(filter) ? filter : "open")
    }

    var body: some View {
        Group {
            if session.user?.attendanceOnly == false {
                let query = SalesFilter(.deals, selection: selection, search: search, mine: mine)
                SalesCollection(filter: query, emptyText: "没有符合条件的业务单") { cursor in
                    let data: SalesDealsResponse = try await session.request("deals", query.request(before: cursor))
                    return SalesPage(rows: data.deals, next: data.next)
                } controls: {
                    filters(query)
                } row: { item in
                    NavigationLink {
                        DealDetailView(number: item.number)
                    } label: {
                        SalesDealRow(item: item)
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("sales.deal")
                }
                .searchable(text: $search, prompt: "项目、客户、电话后四位或单号")
                .toolbar {
                    ToolbarItem(placement: .primaryAction) {
                        Button { creating = true } label: { Label("新建业务单", systemImage: "plus") }
                            .accessibilityIdentifier("sales.deal.new")
                    }
                }
                .sheet(isPresented: $creating, onDismiss: {
                    createdNumber = pendingNumber
                    pendingNumber = nil
                }) {
                    SalesNewDealView { number in pendingNumber = number }
                }
                .navigationDestination(item: $createdNumber) { number in
                    DealDetailView(number: number)
                }
            } else { SalesRestricted() }
        }
        .navigationTitle("业务单")
    }

    private func filters(_ query: SalesFilter) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Menu {
                    Picker("业务阶段", selection: $selection) {
                        ForEach(SalesFilter.stages, id: \.self) { stage in
                            Text(SalesFilter.stageFilters[stage] ?? LS.stage(stage)).tag(stage)
                        }
                    }
                } label: {
                    Label(query.text.isEmpty ? (SalesFilter.stageFilters[selection] ?? LS.stage(selection)) : "全部阶段",
                          systemImage: "line.3.horizontal.decrease.circle")
                }
                .buttonStyle(.bordered)
                .disabled(!query.text.isEmpty)
                Spacer()
                Toggle("我负责的", isOn: $mine).toggleStyle(.button)
            }
            if !query.text.isEmpty {
                Text("正在搜索全部阶段，清空搜索后恢复筛选。")
                    .font(.caption).foregroundStyle(.secondary)
            }
        }
    }
}

struct SalesDealRow: View {
    let item: DealSummary
    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            HStack(alignment: .top) {
                Text(item.title.isEmpty ? "未填项目名称" : item.title).font(.headline).lineLimit(2)
                Spacer(minLength: 6)
                SalesBadge(LS.stage(item.stage), color: item.stage == "done" ? .lsGreen : .lsBlue)
            }
            Text([item.name, item.company, item.location].filter { !$0.isEmpty }.joined(separator: " · "))
                .font(.callout).foregroundStyle(.secondary).lineLimit(2)
            if let total = item.total, let currency = item.currency, let paid = item.paid {
                let remaining = max(0, total - paid)
                Label(remaining == 0 ? "已收齐 \(LS.money(total, currency))" : "待收 \(LS.money(remaining, currency))",
                      systemImage: remaining == 0 ? "checkmark.circle" : "creditcard")
                    .font(.subheadline.weight(.semibold)).monospacedDigit()
            } else if let offered = item.offered, let currency = item.offer_currency {
                Text("待确认 · \(LS.money(offered, currency))").font(.subheadline.monospacedDigit())
            }
            if let due = item.due, !due.isEmpty {
                let today = LS.day()
                Label(due == today ? "今天跟进" : (due < today ? "逾期 · " : "下次跟进 · ") + due,
                      systemImage: "calendar")
                    .font(.caption.weight(.medium))
                    .foregroundStyle(due <= today ? Color.lsOrange : Color.secondary)
            }
            HStack {
                Text(item.number).monospacedDigit()
                Spacer()
                Image(systemName: "chevron.right").accessibilityHidden(true)
            }
            .font(.caption).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .lsCard()
        .accessibilityElement(children: .combine)
    }
}

private enum SalesDealPane: String, CaseIterable {
    case follow = "跟进", offers = "报价", money = "收款", project = "项目"
}

private enum SalesAction: Identifiable {
    case follow
    case transition(String)
    case payment(SalesOffer, Int)

    var id: String {
        switch self {
        case .follow: return "follow"
        case .transition(let stage): return stage
        case .payment(let offer, _): return offer.number
        }
    }
}

@MainActor
struct DealDetailView: View {
    let number: String
    @EnvironmentObject private var session: AppSession
    @State private var account: UUID?
    @State private var visible = false
    @State private var record: SalesDealResponse?
    @State private var members: [Member] = []
    @State private var pane = SalesDealPane.follow
    @State private var action: SalesAction?
    @State private var requestID = UUID()
    @State private var loading = false
    @State private var failure: String?
    @State private var message: String?
    private var current: Bool { visible && session.identity == account && session.user?.attendanceOnly == false }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 16) {
                if session.user?.attendanceOnly != false {
                    SalesRestricted()
                } else {
                    if let failure {
                        SalesErrorPanel(message: failure) { Task { await refresh() } }
                    }
                    if let message {
                        Label(message, systemImage: "checkmark.circle").font(.callout)
                    }
                    if let record {
                        summary(record)
                        Picker("查看业务单", selection: $pane) {
                            ForEach(SalesDealPane.allCases, id: \.self) { Text($0.rawValue).tag($0) }
                        }
                        .pickerStyle(.segmented)
                        .accessibilityIdentifier("sales.deal.pane")
                        switch pane {
                        case .follow: follow(record)
                        case .offers: pricing(record)
                        case .money: payments(record)
                        case .project: project(record)
                        }
                    } else if loading {
                        ProgressView("读取业务单").frame(maxWidth: .infinity)
                    }
                }
            }
            .lsReader()
        }
        .background(Color.lsCanvas)
        .navigationTitle("业务单详情")
        .refreshable { await refresh() }
        .task(id: number) {
            if account == nil { account = session.identity }
            visible = true
            await refresh()
        }
        .onDisappear { visible = false; requestID = UUID() }
        .lsInlineTitle()
        .sheet(item: $action, onDismiss: { Task { await refresh() } }) { operation in
            if let record, let account, account == session.identity {
                switch operation {
                case .payment(let offer, let balance):
                    PaymentView(number: number, quoteID: offer.id, currency: offer.currency, balance: balance) {
                        changed("收款记录已更新。")
                    }
                case .follow:
                    SalesFollowView(deal: record.deal, members: members, account: account) { changed("跟进已保存。") }
                case .transition(let stage):
                    SalesStageView(record: record, target: stage, account: account) { changed("进度已更新。") }
                }
            }
        }
    }

    private func summary(_ data: SalesDealResponse) -> some View {
        let deal = data.deal
        return VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text(number).font(.caption.monospacedDigit()).textSelection(.enabled)
                Spacer()
                SalesBadge(LS.stage(deal.stage), color: deal.closed ? .lsGreen : .lsBlue)
            }
            Text(deal.details.title.isEmpty ? "未填项目名称" : deal.details.title)
                .font(.title3.bold()).textSelection(.enabled).accessibilityAddTraits(.isHeader)
            if !data.erased {
                Text([data.customer.details.company, data.customer.details.name].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · "))
                    .foregroundStyle(.secondary).font(.subheadline)
                if let due = deal.due, !due.isEmpty {
                    SalesField("下次跟进", due)
                }
                let owner = members.first { $0.id == deal.assignee }
                SalesField("负责人", owner?.name ?? (deal.assignee == nil ? "暂未指定" : "账号 \(deal.assignee ?? 0)"))
                HStack {
                    Button { message = nil; action = .follow } label: { Label("记录跟进", systemImage: "square.and.pencil") }
                        .buttonStyle(.borderedProminent)
                        .accessibilityIdentifier("sales.follow")
                    Spacer()
                    if !data.availableStages.isEmpty {
                        Menu("调整进度") {
                            ForEach(data.availableStages, id: \.self) { stage in
                                Button(LS.stage(stage)) { message = nil; action = .transition(stage) }
                            }
                        }
                    }
                }
                .disabled(loading || failure != nil)
            } else {
                Text("客户资料已删除，仅保留对账记录。").font(.callout).foregroundStyle(.secondary)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading).lsCard()
    }

    private func follow(_ data: SalesDealResponse) -> some View {
        SalesCard(title: "跟进记录", icon: "clock.arrow.circlepath") {
            if data.events.isEmpty {
                Text("还没有跟进记录。").foregroundStyle(.secondary)
            }
            ForEach(data.events) { event in
                Divider()
                Text([LS.stamp(event.at), event.by].compactMap { $0 }.joined(separator: " · "))
                    .font(.caption).foregroundStyle(.secondary)
                Text(event.description).font(.callout).textSelection(.enabled)
                if let before = event.body.before {
                    DisclosureGroup("修改前的内容") { SalesProjectDetails(project: before) }
                }
            }
        }
    }

    private func pricing(_ data: SalesDealResponse) -> some View {
        SalesCard(title: "报价记录", icon: "doc.text") {
            if !data.erased && !data.deal.closed {
                NavigationLink { QuoteView(number: number, quoteID: nil) } label: {
                    Label("新做报价", systemImage: "plus.circle").frame(minHeight: 44)
                }
                .accessibilityIdentifier("sales.quote.new")
            }
            if data.quotes.isEmpty {
                Text("暂无报价。").foregroundStyle(.secondary)
            }
            ForEach(data.quotes) { quote in
                Divider()
                NavigationLink {
                    QuoteView(number: number, quoteID: quote.id)
                } label: {
                    VStack(alignment: .leading, spacing: 5) {
                        HStack {
                            Text(LS.money(quote.total, quote.currency)).font(.headline.monospacedDigit())
                            Spacer()
                            Image(systemName: "chevron.right").accessibilityHidden(true)
                        }
                        Text("\(quote.number) · \(SalesOffer.label(quote.state))")
                        Text("有效期至 \(quote.valid_until)").font(.caption).foregroundStyle(.secondary)
                    }
                }
                .buttonStyle(.plain)
                .disabled(data.erased)
                .accessibilityIdentifier("sales.quote.open")
            }
        }
    }

    private func payments(_ data: SalesDealResponse) -> some View {
        let paid = data.paidByCurrency
        return SalesCard(title: "收款与退款", icon: "creditcard") {
            if let order = data.accepted {
                let received = paid[order.currency, default: 0]
                let due = max(0, order.total - received)
                SalesField("合同金额", LS.money(order.total, order.currency))
                SalesField("实收净额", LS.money(received, order.currency))
                SalesField("待收", LS.money(due, order.currency))
                if received > order.total { SalesField("超收", LS.money(received - order.total, order.currency)) }
                if !data.erased {
                    Button("登记收款") { message = nil; action = .payment(order, due) }
                        .buttonStyle(LSPrimaryButtonStyle()).disabled(loading || failure != nil)
                        .accessibilityIdentifier("sales.payment.add")
                }
            } else {
                Text("客户确认报价后可以登记收款。").font(.callout).foregroundStyle(.secondary)
                ForEach(paid.keys.sorted(), id: \.self) { code in
                    if let held = paid[code], held != 0 { SalesField("保留已收款", LS.money(held, code)) }
                }
            }
            ForEach(data.payments) { entry in
                Divider()
                let kind = entry.kind == "refund" ? "退款" : "收款"
                SalesField(kind + (entry.voided == nil ? "" : " · 已冲销"), LS.money(entry.amount, entry.currency))
                Text([entry.paid_on, entry.details?.method, entry.by].compactMap { $0 }
                    .filter { !$0.isEmpty }.joined(separator: " · "))
                    .font(.caption).foregroundStyle(.secondary)
                if let note = entry.details?.note, !note.isEmpty { Text(note).font(.callout) }
            }
        }
    }

    @ViewBuilder private func project(_ data: SalesDealResponse) -> some View {
        let deal = data.deal
        if !data.erased {
            SalesCard(title: "客户联系", icon: "person.crop.circle") {
                if let person = deal.details.person {
                    SalesField("本单联系人", person.name)
                    SalesContactRow(contact: SalesContact(method: person.method, value: person.value))
                    Divider()
                }
                SalesField("客户", data.customer.details.name)
                SalesField("公司", data.customer.details.company)
                ForEach(data.customer.details.contacts, id: \.self) { SalesContactRow(contact: $0) }
                SalesField("客户地址", data.customer.details.address)
            }
        }
        SalesCard(title: "项目资料", icon: "shippingbox") {
            SalesField("来源", SalesFilter.sources[deal.source] ?? deal.source)
            SalesField("建单时间", LS.stamp(deal.created))
            SalesField("询价单号", deal.inquiry)
            if !data.erased { SalesProjectDetails(project: deal.details) }
        }
    }

    private func changed(_ text: String) {
        guard account == session.identity else { return }
        message = text
    }

    private func refresh() async {
        guard current else { return }
        let ticket = UUID()
        requestID = ticket
        loading = true
        defer { if requestID == ticket { loading = false } }
        do {
            async let roster = session.request("members", as: MembersResponse.self)
            let result: SalesDealResponse = try await session.request("deal", ["number": number])
            let names = try? await roster
            guard current, !Task.isCancelled, ticket == requestID else { return }
            guard result.deal.number == number else { throw APIError("invalid_response") }
            record = result
            members = names?.members ?? []
            failure = nil
        } catch {
            if current && !Task.isCancelled && ticket == requestID { failure = error.localizedDescription }
        }
    }
}

private struct SalesProjectDetails: View {
    let project: SalesProject
    var body: some View {
        SalesField("交货地点", project.location)
        SalesField("期望交期", project.delivery)
        SalesField("其他要求", project.notes)
        if !project.rows.isEmpty {
            Divider()
            SalesProductRows(lines: project.rows)
        }
    }
}

extension SalesEvent {
    var description: String {
        let b = body
        var lines: [String] = []
        switch kind {
        case "note":
            if let note = b.note, !note.isEmpty { lines.append(note) }
            if let name = b.assignee { lines.append("负责人改为" + (name.isEmpty ? "未指定" : name)) }
            if let due = b.due { lines.append(due.isEmpty ? "已取消跟进日期" : "下次跟进 \(due)") }
        case "stage":
            if b.from == "inquiry" { lines.append("由官网询价转入") }
            else if let source = SalesFilter.sources[b.from ?? ""] { lines.append("建立业务单 · " + source) }
            else { lines.append([b.from, b.to].compactMap { $0 }.map(LS.stage).joined(separator: " → ")) }
        case "quote":
            lines.append(["报价", b.number, b.to.map(SalesOffer.label)].compactMap { $0 }.joined(separator: " · "))
        case "payment":
            lines.append(["in": "收款", "refund": "退款", "void": "冲销"][b.to ?? ""] ?? "款项变动")
        default: lines.append("修改了项目资料")
        }
        if let cents = b.amount ?? b.total, let currency = b.currency { lines.append(LS.money(cents, currency)) }
        if let date = b.date { lines.append(date) }
        if let reason = b.reason, !reason.isEmpty { lines.append("原因　" + reason) }
        return lines.joined(separator: "\n")
    }
}
