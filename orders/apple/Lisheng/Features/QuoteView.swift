import SwiftUI
import UniformTypeIdentifiers

@MainActor
struct QuoteView: View {
    let number: String
    let quoteID: Int?

    @EnvironmentObject private var session: AppSession
    @Environment(\.dismiss) private var dismiss
    @StateObject private var editor = QuoteEditor()
    @State private var line: QuoteLine?
    @State private var question: Question?
    @State private var reason = ""
    @State private var document: QuotePDF?
    @State private var exporting = false
    @State private var rendering: UUID?

    private enum Question: Equatable {
        case issue, accept, decline, cancelQuote, copy, reload, exit, currency(String)

        var title: String {
            switch self {
            case .issue: return "标记报价已发出？"
            case .accept: return "客户已确认这份报价？"
            case .decline: return "记录客户未接受？"
            case .cancelQuote: return "作废这份报价？"
            case .copy: return "复制为新一版？"
            case .reload: return "放弃本机修改并重新载入？"
            case .exit: return "离开报价页？"
            case .currency: return "确认切换币种？"
            }
        }

        var action: String {
            switch self {
            case .issue: return "保存并标记发出"
            case .accept: return "确认成交"
            case .decline: return "确认未接受"
            case .cancelQuote: return "确认作废"
            case .copy: return "复制"
            case .reload: return "重新载入"
            case .exit: return "离开"
            case .currency: return "切换并核对金额"
            }
        }

        var destructive: Bool { self == .cancelQuote || self == .reload || self == .exit }
    }

    private var form: QuoteForm { editor.form }
    private var editable: Bool { editor.editable && !editor.locked }
    private var totals: QuoteBreakdown? { try? form.totals() }
    private var amount: String {
        guard let cents = editor.erased ? editor.record?.total : totals?.total else { return "待补全" }
        return LS.money(cents, editor.record?.currency ?? form.currency)
    }
    private var quitGuard: Bool { editor.dirty || editor.pendingSave || editor.needsRefresh }

    private var page: some View {
        Group {
            if session.user?.attendanceOnly != false {
                ContentUnavailableView("当前账号无法查看报价", systemImage: "doc.badge.ellipsis")
            } else if let job = editor.job, editor.belongs(to: session) {
                content(job).disabled(rendering != nil)
            } else if let warning = editor.warning {
                ErrorPanel(message: warning) { Task { await editor.refresh(session) } }.lsReader()
            } else {
                ProgressView("读取报价")
            }
        }
        .background(Color.lsCanvas)
        .navigationTitle(editor.record == nil ? "新报价" : "报价详情")
        .lsInlineTitle()
        #if os(iOS)
        .navigationBarBackButtonHidden(quitGuard || editor.busy)
        #endif
        .toolbar {
            if quitGuard || editor.busy {
                ToolbarItem(placement: .cancellationAction) {
                    Button("返回") { question = .exit }.disabled(editor.busy)
                }
            }
            if editor.job != nil && !editor.erased {
                ToolbarItem(placement: .primaryAction) { actions }
            }
        }
        .task(id: "\(session.identity)-\(number)-\(quoteID ?? 0)") {
            guard session.user?.attendanceOnly == false else { return }
            await editor.start(number: number, id: quoteID, session: session)
        }
    }

    private func editLine(_ item: QuoteLine) -> some View {
        QuoteLineEditor(line: item, currency: form.currency, prices: editor.defaults?.prices ?? [:],
                        existing: form.rows.contains(where: { $0.id == item.id })) { replacement in
            guard editable, editor.belongs(to: session) else { return }
            if let index = form.rows.firstIndex(where: { $0.id == item.id }) {
                if let replacement { editor.form.rows[index] = replacement }
                else { editor.form.rows.remove(at: index) }
            } else if let replacement, form.rows.count < 100 {
                editor.form.rows.append(replacement)
            }
            editor.warning = nil
            editor.message = nil
        }
    }

    private var editorPage: some View {
        page
            .sheet(item: $line) { item in editLine(item) }
            .alert(question?.title ?? "", isPresented: showingQuestion, presenting: question) { action in
                if action == .cancelQuote && editor.record?.state == "accepted" {
                    TextField("作废原因（必填）", text: $reason)
                }
                Button("取消", role: .cancel) {}
                Button(action.action, role: action.destructive ? .destructive : nil) { perform(action) }
            } message: { action in Text(explanation(action)) }
            .alert("报价已过有效期", isPresented: $editor.expiredConfirmation) {
                Button("取消", role: .cancel) {}
                Button("客户仍按原价确认") {
                    Task { await editor.move("accepted", session: session, confirm: true) }
                }
            } message: {
                Text("\(editor.record?.number ?? number) · \(amount)\n有效期至 \(form.validUntil)。请先向客户确认有效期与价格。")
            }
    }

    var body: some View {
        editorPage
            .overlay {
                if rendering != nil {
                    HStack(spacing:14) {
                        ProgressView("正在排版报价单")
                        Button("取消") { rendering=nil }
                    }.lsCard().shadow(radius:8)
                }
            }
            .task(id: rendering) {
                if let ticket = rendering { await export(ticket:ticket) }
            }
            .onDisappear { rendering = nil }
            .fileExporter(isPresented: $exporting, document: document, contentType: .pdf,
                          defaultFilename: editor.record?.number ?? "立圣报价草稿") { result in
                document = nil
                if case .failure = result { editor.warning = "导出未完成，请检查保存位置后重试。" }
            }
    }

    private var showingQuestion: Binding<Bool> {
        Binding(get: { question != nil }, set: { if !$0 { question = nil } })
    }

    private var actions: some View {
        Menu {
            Button { rendering = UUID() } label: { Label("导出 PDF", systemImage: "square.and.arrow.up") }
                .disabled(editor.locked || editor.recipient == nil)
            Button {
                if editor.dirty { question = .reload } else { Task { await editor.refresh(session) } }
            } label: { Label("重新载入", systemImage: "arrow.clockwise") }
                .disabled(editor.pendingSave)
            if editor.record != nil && editor.canCopy && !editor.editable && !editor.needsRefresh {
                Button { question = .copy } label: { Label("复制成新一版", systemImage: "doc.on.doc") }
            }
            if let record = editor.record, !editor.locked,
               ["sent", "draft"].contains(record.state) || (record.state == "accepted" && session.user?.isOwner == true) {
                Button(role: .destructive) { reason = ""; question = .cancelQuote } label: {
                    Label("作废报价", systemImage: "xmark.circle")
                }
            }
        } label: { Image(systemName: "ellipsis.circle").accessibilityLabel("报价操作") }
        .disabled(editor.busy || rendering != nil)
    }

    private func content(_ job: QuoteDealResponse) -> some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 14) {
                heading
                if editor.erased {
                    Label("客户资料已删除，仅保留报价编号与金额。", systemImage: "info.circle")
                        .font(.callout).lsCard()
                } else {
                    recipient
                    if editor.editable { preferences }
                    items
                    summary
                    conditions
                }
            }
            .lsReader()
            .disabled(editor.locked)
        }
        .scrollDismissesKeyboard(.interactively)
        .safeAreaInset(edge: .bottom, spacing: 0) { controls(job) }
    }

    private var heading: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text(editor.record?.number ?? number).font(.subheadline.monospacedDigit())
                Spacer()
                Text(editor.stateLabel).font(.caption.weight(.semibold))
                    .padding(.horizontal, 10).padding(.vertical, 5)
                    .background(.white.opacity(0.16), in: Capsule())
            }
            Text(amount).font(.largeTitle.bold().monospacedDigit()).minimumScaleFactor(0.58)
                .lineLimit(1).accessibilityLabel("合计 \(amount)")
            if !editor.erased {
                Text("\(form.currency) · \(form.rows.count) 项 · 有效期至 \(form.validUntil)")
                    .font(.subheadline)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(18).foregroundStyle(.white)
        .background(BrandSurface())
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    @ViewBuilder private var recipient: some View {
        if let to = editor.recipient {
            VStack(alignment: .leading, spacing: 8) {
                Label(to.displayName, systemImage: "person.crop.circle").font(.headline)
                if !to.title.isEmpty { Text(to.title) }
                if !to.location.isEmpty { Text(to.location).font(.callout).foregroundStyle(.secondary) }
                if !to.contacts.isEmpty {
                    Text(to.contacts.map(\.value).joined(separator: " · ")).font(.callout).textSelection(.enabled)
                }
                Text("业务单 \(number)" + (editor.record?.sent != nil ? " · 发出时资料" : ""))
                    .font(.caption).foregroundStyle(.secondary)
            }.frame(maxWidth: .infinity, alignment: .leading).lsCard()
        } else {
            Label("缺少报价抬头，请核对原始业务单。", systemImage: "exclamationmark.triangle").lsCard()
        }
    }

    private var preferences: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("报价设置").font(.headline)
            Picker("币种", selection: Binding(get: { form.currency }, set: { next in
                guard next != form.currency else { return }
                if form.rows.contains(where: { !$0.price.isEmpty }) || !form.discount.isEmpty || !form.freight.isEmpty {
                    question = .currency(next)
                } else {
                    editor.form.changeCurrency(next, prices: editor.defaults?.prices ?? [:])
                }
            })) {
                ForEach(QuoteForm.currencies, id: \.self) { code in Text(code).tag(code) }
            }.pickerStyle(.segmented)
            DatePicker("有效期至", selection: Binding(
                get: { LS.date(form.validUntil) ?? Date() },
                set: { editor.form.validUntil = LS.day($0) }
            ), displayedComponents: .date)
            .environment(\.timeZone, LS.zone)
            Picker("报价语言", selection: Binding(get: { form.language }, set: { next in
                if let defaults = editor.defaults { editor.form.changeLanguage(next, defaults: defaults) }
            })) {
                Text("中文").tag("zh")
                Text("英文").tag("en")
                Text("中英对照").tag("both")
            }.pickerStyle(.segmented)
        }.lsCard()
    }

    private var items: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Label("报价明细", systemImage: "list.bullet.rectangle").font(.headline)
                Spacer()
                if editor.editable {
                    Button { line = QuoteLine() } label: { Label("添加", systemImage: "plus") }
                        .disabled(form.rows.count >= 100)
                        .frame(minHeight: 44)
                }
            }
            if form.rows.isEmpty { Text("请添加产品或服务。").foregroundStyle(.secondary) }
            ForEach(form.rows) { row in
                Divider()
                if editor.editable {
                    Button { line = row } label: { lineContent(row) }.buttonStyle(.plain)
                } else { lineContent(row) }
            }
        }.frame(maxWidth: .infinity, alignment: .leading).lsCard()
    }

    private func lineContent(_ row: QuoteLine) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .firstTextBaseline) {
                Text(row.displayName).font(.body.weight(.medium)).multilineTextAlignment(.leading)
                Spacer()
                if editor.editable { Image(systemName: "chevron.right").font(.caption).foregroundStyle(.secondary) }
            }
            if !row.spec.isEmpty {
                Text(row.spec).font(.callout).foregroundStyle(.secondary).multilineTextAlignment(.leading)
            }
            ViewThatFits(in: .horizontal) {
                HStack { quantityLabel(row); Spacer(minLength: 6); lineAmount(row) }
                VStack(alignment: .leading, spacing: 4) { quantityLabel(row); lineAmount(row) }
            }
        }
        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading).contentShape(Rectangle())
    }

    private func quantityLabel(_ row: QuoteLine) -> some View {
        Text("\(row.quantity.isEmpty ? "待定" : row.quantity) \(Catalog.unit(row.unit)) × \(row.price.isEmpty ? "待填单价" : row.price)")
            .font(.subheadline.monospacedDigit()).foregroundStyle(.secondary)
    }

    private func lineAmount(_ row: QuoteLine) -> some View {
        Text(row.amount.map { LS.money($0, form.currency) } ?? "待补全")
            .font(.subheadline.weight(.semibold).monospacedDigit())
    }

    private var summary: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("金额汇总").font(.headline)
            if editor.editable {
                amountField("优惠金额", $editor.form.discount)
                amountField("运费", $editor.form.freight)
                Picker("计税方式", selection: $editor.form.tax) {
                    Text("另加税").tag("added")
                    Text("单价含税").tag("included")
                    Text("不计税").tag("none")
                }.pickerStyle(.segmented)
                if form.tax != "none" { amountField("税率（%）", $editor.form.rate) }
                Divider()
            }
            if let totals {
                LabeledContent("小计", value: LS.money(totals.subtotal, form.currency))
                if totals.discount != 0 { LabeledContent("优惠", value: LS.money(-totals.discount, form.currency)) }
                if totals.freight != 0 { LabeledContent("运费", value: LS.money(totals.freight, form.currency)) }
                if form.tax != "none" {
                    LabeledContent((form.tax == "included" ? "其中税额 " : "另加税额 ") + form.rate + "%",
                                   value: LS.money(totals.tax, form.currency))
                }
                LabeledContent("合计", value: LS.money(totals.total, form.currency)).font(.headline)
            } else {
                Text("请核对数量、单价、优惠和计税方式。").font(.callout).foregroundStyle(.secondary)
            }
        }.monospacedDigit().lsCard()
    }

    private func amountField(_ title: String, _ value: Binding<String>) -> some View {
        LabeledContent(title) {
            TextField("0", text: value).quoteNumberKeyboard()
                .multilineTextAlignment(.trailing).textFieldStyle(.roundedBorder)
        }
    }

    private var conditions: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("交付与付款").font(.headline)
            if editor.editable {
                termsField("供货周期", $editor.form.leadTime, lines: 1...1)
                termsField("付款方式", $editor.form.payment, lines: 1...4)
                termsField("其他约定", $editor.form.terms, lines: 2...8)
            } else {
                if !form.leadTime.isEmpty { LabeledContent("供货周期", value: form.leadTime) }
                if !form.payment.isEmpty { LabeledContent("付款方式", value: form.payment) }
                if !form.terms.isEmpty { Text(form.terms).font(.callout) }
                if form.payment.isEmpty && form.leadTime.isEmpty && form.terms.isEmpty {
                    Text("未填写其他约定").foregroundStyle(.secondary)
                }
            }
        }.frame(maxWidth: .infinity, alignment: .leading).lsCard()
    }

    private func termsField(_ title: String, _ value: Binding<String>, lines: ClosedRange<Int>) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(title).font(.callout)
            TextField(title, text: value, axis: lines.upperBound == 1 ? .horizontal : .vertical)
                .textFieldStyle(.roundedBorder).lineLimit(lines)
        }
    }

    @ViewBuilder private func controls(_ job: QuoteDealResponse) -> some View {
        if !editor.erased {
            VStack(alignment: .leading, spacing: 9) {
                if let warning = editor.warning {
                    Label(warning, systemImage: "exclamationmark.triangle")
                        .font(.callout).foregroundStyle(.orange).fixedSize(horizontal: false, vertical: true)
                } else if let message = editor.message, !editor.dirty {
                    Label(message, systemImage: "checkmark.circle")
                        .font(.callout).foregroundStyle(Color.lsGreen)
                }
                if editor.busy {
                    ProgressView("正在核对…").frame(maxWidth: .infinity)
                } else if editor.pendingSave {
                    Button("用原请求重试保存") { Task { await editor.save(session) } }
                        .buttonStyle(LSPrimaryButtonStyle())
                } else if editor.needsRefresh {
                    HStack {
                        if editor.dirty && editor.canCopy {
                            Button("另存为新一版") { question = .copy }.buttonStyle(.bordered)
                        }
                        Button("重新载入") {
                            if editor.dirty { question = .reload } else { Task { await editor.refresh(session) } }
                        }.buttonStyle(LSPrimaryButtonStyle())
                    }
                } else if editor.editable {
                    HStack {
                        Button("保存草稿") { Task { await editor.save(session) } }
                            .buttonStyle(.bordered).controlSize(.large)
                        Button("标记已发出") { question = .issue }.buttonStyle(LSPrimaryButtonStyle())
                            .disabled(!editor.canIssue)
                    }
                } else if editor.record?.state == "sent" && !job.closed {
                    HStack {
                        Button("客户未接受") { question = .decline }.buttonStyle(.bordered).controlSize(.large)
                        Button("客户已确认") { question = .accept }.buttonStyle(LSPrimaryButtonStyle())
                    }
                } else if editor.canCopy {
                    Button("复制成新一版") { question = .copy }.buttonStyle(LSPrimaryButtonStyle())
                }
            }
            .padding(.horizontal, 16).padding(.vertical, 10)
            .background(.regularMaterial)
        }
    }

    private func explanation(_ action: Question) -> String {
        let label = "\(editor.record?.number ?? number) · \(amount)"
        switch action {
        case .issue:
            let manual = [form.leadTime, form.payment, form.terms] + form.rows.flatMap { [$0.name, $0.spec] }
            let chinese = form.language == "en" && manual.contains { $0.range(of: "\\p{Han}", options: .regularExpression) != nil }
            return "\(label)\n" + (chinese ? "英文报价中仍有中文内容。\n" : "") +
                "标记后价格、条款和收件信息将锁定。应用不会自动发给客户。"
        case .accept: return "\(label)\n确认后将按此报价登记合同金额，并将业务单转入备料。"
        case .decline: return "\(label)\n请核对客户反馈，后续改价需复制新版本。"
        case .cancelQuote:
            return label + (editor.record?.state == "accepted" ? "\n业务单将退回已报价，原收款记录保留。" : "\n作废后不能恢复原状态。")
        case .copy: return "以当前明细创建新草稿，重新获取客户与项目资料，原报价保持不变。"
        case .reload: return "尚未保存的编辑内容将被替换。"
        case .exit: return editor.unacknowledged ? "请先核对服务器记录，避免重复操作。离开后本机未保存的修改将丢失。" : "本机未保存的修改将丢失。"
        case .currency(let next): return "切换到 \(next) 会清除人民币参考价。手填金额、优惠和运费不会换算，请逐项核对。"
        }
    }

    private func perform(_ action: Question) {
        switch action {
        case .issue: Task { await editor.save(session, issue: true) }
        case .accept: Task { await editor.move("accepted", session: session) }
        case .decline: Task { await editor.move("declined", session: session) }
        case .cancelQuote: Task { await editor.move("void", session: session, reason: reason) }
        case .copy: Task { await editor.copyRevision(session) }
        case .reload: Task { await editor.refresh(session) }
        case .exit: dismiss()
        case .currency(let next): editor.form.changeCurrency(next, prices: editor.defaults?.prices ?? [:])
        }
    }

    private func export(ticket:UUID) async {
        defer { if rendering == ticket { rendering = nil } }
        guard let to = editor.recipient, editor.belongs(to: session) else { return }
        do {
            let pdf = try await QuotePDF.render(form:form,recipient:to,record:editor.record,demo:session.isDemo)
            guard !Task.isCancelled, rendering == ticket, editor.belongs(to: session) else { return }
            document = pdf
            exporting = true
        } catch is CancellationError {} catch {
            if rendering == ticket, editor.belongs(to:session) { editor.warning = error.localizedDescription }
        }
    }
}
