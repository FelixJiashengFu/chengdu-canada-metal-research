import SwiftUI
import UniformTypeIdentifiers

@MainActor
struct InboxView: View {
    @EnvironmentObject private var session: AppSession
    @State private var search = ""
    @State private var filter = "all"

    init(filter: String = "all") {
        _filter = State(initialValue: SalesFilter.inboxStates.contains(filter) ? filter : "all")
    }

    var body: some View {
        Group {
            if session.user?.attendanceOnly == false {
                let query = SalesFilter(.inbox, selection: filter, search: search)
                SalesCollection(filter: query, emptyText: "没有符合条件的询价") { cursor in
                    let data: SalesInboxResponse = try await session.request("list", query.request(before: cursor))
                    return SalesPage(rows: data.orders, next: data.cursor)
                } controls: {
                    HStack {
                        Menu {
                            Picker("询价状态", selection: $filter) {
                                ForEach(SalesFilter.inboxStates, id: \.self) { state in
                                    Text(SalesFilter.inboxNames[state] ?? state).tag(state)
                                }
                            }
                        } label: {
                            Label(SalesFilter.inboxNames[filter] ?? "筛选", systemImage: "line.3.horizontal.decrease.circle")
                        }
                        .buttonStyle(.bordered)
                        Spacer()
                        Text("近 90 天").font(.caption).foregroundStyle(.secondary)
                    }
                } row: { item in
                    NavigationLink {
                        InquiryDetailView(reference: item.reference)
                    } label: {
                        VStack(alignment: .leading, spacing: 10) {
                            HStack {
                                Label(item.isMessage ? "快捷留言" : "产品清单 · \(item.items) 项",
                                      systemImage: item.isMessage ? "text.bubble" : "list.clipboard")
                                    .font(.headline)
                                Spacer()
                                SalesBadge(item.stateLabel, color: item.state == "new" ? .lsOrange : .lsBlue)
                            }
                            Text(item.reference).font(.subheadline.monospacedDigit())
                            HStack {
                                Text(LS.stamp(item.received))
                                Spacer()
                                if item.mail == "failed" || item.notification == "failed" {
                                    Label("通知异常", systemImage: "exclamationmark.circle")
                                        .foregroundStyle(Color.lsOrange)
                                }
                                Image(systemName: "chevron.right").accessibilityHidden(true)
                            }
                            .font(.caption).foregroundStyle(.secondary)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .lsCard()
                        .accessibilityElement(children: .combine)
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("sales.inquiry")
                }
                .searchable(text: $search, prompt: "询价编号或末尾至少两位")
            } else { SalesRestricted() }
        }
        .navigationTitle("询价收件箱")
    }
}

private struct SalesFile: FileDocument {
    static var readableContentTypes: [UTType] { [.pdf, .jpeg, .png] }
    let bytes: Data

    init(_ bytes: Data) { self.bytes = bytes }
    init(configuration: ReadConfiguration) throws {
        guard let data = configuration.file.regularFileContents else { throw APIError("invalid_response") }
        bytes = data
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: bytes)
    }
}

private struct SalesAttachmentView: View {
    let attachment: SalesAttachment
    let reference: String
    @State private var file: SalesFile?
    @State private var saving = false
    @State private var message: String?

    var body: some View {
        let type: UTType? = ["application/pdf": UTType.pdf, "image/jpeg": .jpeg, "image/png": .png][attachment.type]
        VStack(alignment: .leading, spacing: 6) {
            Button {
                guard type != nil, (1...1_000_000).contains(attachment.size),
                      let bytes = Data(base64Encoded: attachment.data), bytes.count == attachment.size else {
                    message = "附件不完整，请刷新询价后再试。"
                    return
                }
                file = SalesFile(bytes)
                saving = true
            } label: {
                Label("保存附件 · \(max(1, (attachment.size + 999) / 1000)) KB", systemImage: "arrow.down.doc")
                    .frame(minHeight: 44)
            }
            Text(message ?? "附件随原始询价保留 90 天，转为业务单后仍在这里。")
                .font(.caption).foregroundStyle(.secondary)
        }
        .fileExporter(isPresented: $saving, document: file, contentType: type ?? .data, defaultFilename: reference) { result in
            file = nil
            switch result {
            case .success: message = "附件已保存。"
            case .failure: message = "未能保存，请检查存储位置后重试。"
            }
        }
    }
}

@MainActor
struct InquiryDetailView: View {
    let reference: String
    @EnvironmentObject private var session: AppSession
    @State private var account: UUID?
    @State private var active = false
    @State private var inquiry: SalesInquiry?
    @State private var pendingState = ""
    @State private var error: String?
    @State private var message: String?
    @State private var writing = false
    @State private var readID: UUID?
    @State private var confirmConversion = false
    @State private var requireAgreement = false
    @State private var destination: String?
    private var busy: Bool { writing || readID != nil }
    private var current: Bool { active && account == session.identity && session.user?.attendanceOnly == false }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 16) {
                if session.user?.attendanceOnly != false {
                    SalesRestricted()
                } else {
                    if let error {
                        SalesErrorPanel(message: error) { Task { await fetch() } }
                    }
                    if let message {
                        Label(message, systemImage: "checkmark.circle").font(.callout)
                    }
                    if let inquiry, let details = inquiry.details {
                        LandscapeCards(firstShare:0.55) {
                            summary(inquiry,details)
                        } second: {
                            actions(inquiry)
                        }
                        if let lines = details.rows, !lines.isEmpty {
                            SalesCard(title: "询价明细 · \(lines.count) 项", icon: "list.bullet") {
                                SalesProductRows(lines: lines)
                            }
                        }
                        SalesCard(title: "通知进度", icon: "bell") {
                            SalesField("微信", inquiry.wechatStatus)
                            SalesField("邮件", inquiry.mailStatus)
                        }
                    } else if busy {
                        ProgressView("读取询价").frame(maxWidth: .infinity)
                    }
                }
            }
            .lsReader()
        }
        .background(Color.lsCanvas)
        .navigationTitle("询价详情")
        .lsInlineTitle()
        .refreshable { await fetch() }
        .task(id: reference) {
            if account == nil { account = session.identity }
            active = true
            await fetch()
        }
        .onDisappear { active = false; readID = nil }
        .navigationDestination(item: $destination) { number in
            DealDetailView(number: number)
        }
    }

    private func summary(_ item: SalesInquiry, _ content: SalesEnquiryContent) -> some View {
        SalesCard(title: item.isMessage ? "快捷留言" : "产品询价", icon: "tray.full") {
            Text(item.reference).font(.subheadline.monospacedDigit()).textSelection(.enabled)
            SalesField("收单时间", LS.stamp(item.received))
            SalesField("联系人", content.name)
            ForEach(content.contacts, id: \.self) { SalesContactRow(contact: $0) }
            SalesField("项目名称", content.project)
            SalesField("交货地点", content.location)
            SalesField("期望交期", content.delivery)
            SalesField(item.isMessage ? "询价内容" : "其他要求", content.notes)
            if let attachment = content.attachment {
                SalesAttachmentView(attachment: attachment, reference: reference)
            }
        }
    }

    private func actions(_ item: SalesInquiry) -> some View {
        SalesCard(title: "处理询价", icon: "checklist") {
            Picker("跟进状态", selection: $pendingState) {
                ForEach(["new", "following", "quoted", "closed"], id: \.self) { state in
                    Text(SalesFilter.inboxNames[state] ?? state).tag(state)
                }
            }
            .accessibilityIdentifier("sales.inquiry.state")
            if pendingState != item.state {
                Button("保存状态") { Task { await update() } }.buttonStyle(.bordered)
                    .accessibilityIdentifier("sales.inquiry.save")
            }
            if let job = item.job {
                Button { destination = job } label: {
                    Label("打开业务单 \(job)", systemImage: "arrow.right.circle").frame(minHeight: 44)
                }
            } else {
                Button("转为业务单") { confirmConversion = true }
                    .buttonStyle(LSPrimaryButtonStyle())
                    .accessibilityIdentifier("sales.convert")
                    .confirmationDialog(requireAgreement ? "客户已同意继续保存资料吗？" : "创建业务单？",
                                        isPresented: $confirmConversion, titleVisibility: .visible) {
                        Button(requireAgreement ? "客户已同意，转为业务单" : "确认转入") {
                            Task { await convert(agreed: requireAgreement) }
                        }
                        .accessibilityIdentifier("sales.convert.confirm")
                        Button("取消", role: .cancel) {}
                    } message: {
                        Text(requireAgreement
                             ? "提交时仅告知保留 90 天。请先说明后续跟进会继续保存资料，并取得客户同意。"
                             : "同一联系方式会关联已有客户。转入后可跟进项目、制作报价。")
                    }
            }
            if busy { ProgressView() }
        }
        .disabled(busy)
    }

    private func fetch() async {
        guard current, !writing else { return }
        let ticket = UUID()
        readID = ticket
        defer { if readID == ticket { readID = nil } }
        do {
            let result: SalesInquiryResponse = try await session.request("detail", ["reference": reference])
            guard current, !Task.isCancelled, readID == ticket else { return }
            guard result.order.reference == reference, result.order.details != nil else { throw APIError("invalid_response") }
            inquiry = result.order
            pendingState = result.order.state
            requireAgreement = result.order.needsConsent
            error = nil
        } catch { if current && !Task.isCancelled && readID == ticket { self.error = error.localizedDescription } }
    }

    private func update() async {
        guard current, !busy else { return }
        let state = pendingState
        writing = true
        defer { writing = false }
        do {
            let answer: ReplyOK = try await session.request("update", ["reference": reference, "state": state])
            guard current else { return }
            guard answer.ok else { throw APIError("invalid_response") }
            inquiry?.state = state
            message = "已更新跟进状态。"
            error = nil
        } catch { if current { self.error = error.localizedDescription; message = nil } }
    }

    private func convert(agreed: Bool) async {
        guard current, !busy, inquiry?.job == nil, !requireAgreement || agreed else { return }
        writing = true
        defer { writing = false }
        do {
            let result: SalesCreated = try await session.request("convert", ["reference": reference, "agreed": agreed])
            guard result.ok, !result.number.isEmpty else { throw APIError("invalid_response") }
            open(result.number)
        } catch let api as APIError where api.code == "already_converted" {
            guard current else { return }
            if let existing = api.number { open(existing) } else { error = api.localizedDescription }
        } catch {
            guard current else { return }
            if (error as? APIError)?.code == "consent_needed" { requireAgreement = true }
            self.error = error.localizedDescription
            message = nil
        }
    }

    private func open(_ number: String) {
        guard current else { return }
        error = nil
        inquiry?.job = number
        inquiry?.state = "following"
        pendingState = "following"
        destination = number
    }
}
