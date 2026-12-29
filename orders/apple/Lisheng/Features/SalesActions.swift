import SwiftUI

@MainActor
struct SalesEditor<Content: View>: View {
    let title: String
    let action: String
    let actionID: String
    let dirty: Bool
    let saving: Bool
    let ready: Bool
    var awaitingConfirmation = false
    let error: String?
    let save: () -> Void
    @ViewBuilder let content: () -> Content
    @State private var discard = false
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Form { content() }
            .formStyle(.grouped)
            .disabled(saving || awaitingConfirmation)
            .safeAreaInset(edge: .top) {
                if let error {
                    SalesErrorPanel(message: error).padding(.horizontal)
                        .background(Color.lsCanvas)
                }
            }
            .navigationTitle(title)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(awaitingConfirmation ? "返回" : "取消") {
                        if dirty || awaitingConfirmation { discard = true } else { dismiss() }
                    }
                    .disabled(saving)
                    .confirmationDialog(awaitingConfirmation ? "记录可能已保存，返回后请先刷新核对。" : "放弃尚未保存的内容？",
                                        isPresented: $discard, titleVisibility: .visible) {
                        Button(awaitingConfirmation ? "返回核对" : "放弃修改", role: .destructive) { dismiss() }
                        Button(awaitingConfirmation ? "留在此页" : "继续编辑", role: .cancel) {}
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    if saving {
                        ProgressView("保存中").controlSize(.small)
                    } else {
                        Button(awaitingConfirmation ? "原样重试" : action, action: save).disabled(!ready)
                            .accessibilityIdentifier(actionID)
                    }
                }
            }
        }
        .interactiveDismissDisabled(dirty || saving || awaitingConfirmation)
        #if os(macOS)
        .frame(minWidth: 480, minHeight: 450)
        #endif
    }
}

struct SalesSchedule: View {
    let title: String
    @Binding var day: String?
    var shortcuts = false

    var body: some View {
        Toggle(title, isOn: Binding(get: { day != nil }, set: { day = $0 ? LS.day() : nil }))
        if let day {
            DatePicker("日期（成都）", selection: Binding(
                get: { LS.date(day) ?? Date() }, set: { self.day = LS.day($0) }
            ), displayedComponents: .date)
            .environment(\.timeZone, LS.zone)
            .environment(\.calendar, LS.calendar)
            if shortcuts {
                HStack {
                    ForEach([1, 3, 7], id: \.self) { days in
                        Button(days == 1 ? "明天" : "\(days) 天后") {
                            if let target = LS.calendar.date(byAdding: .day, value: days, to: Date()) {
                                self.day = LS.day(target)
                            }
                        }
                        .buttonStyle(.bordered)
                    }
                }
            }
        }
    }
}

struct SalesAssigneePicker: View {
    @Binding var selection: Int?
    let members: [Member]

    private var available: [Member] { members.filter { $0.active && !$0.attendanceOnly } }

    var body: some View {
        Picker("负责人", selection: $selection) {
            Text("暂不指定").tag(nil as Int?)
            ForEach(available) { member in
                Text(member.name).tag(Optional(member.id))
            }
            if let selection, !available.contains(where: { $0.id == selection }) {
                Text("原负责人 · \(selection)").tag(Optional(selection))
            }
        }
        .disabled(available.isEmpty)
        if available.isEmpty {
            Text("暂时未能读取负责人列表，原有分工会保留。").font(.caption).foregroundStyle(.secondary)
        }
    }
}

@MainActor
struct SalesFollowView: View {
    let deal: SalesDeal
    let members: [Member]
    let account: UUID
    let onSaved: () -> Void
    @EnvironmentObject private var session: AppSession
    @Environment(\.dismiss) private var dismiss
    @State private var note = ""
    @State private var due: String?
    @State private var assignee: Int?
    @State private var attempt = SalesSubmission()
    @State private var saving = false
    @State private var failure: String?

    init(deal: SalesDeal, members: [Member], account: UUID, onSaved: @escaping () -> Void) {
        self.deal = deal
        self.members = members
        self.account = account
        self.onSaved = onSaved
        _due = State(initialValue: deal.due)
        _assignee = State(initialValue: deal.assignee)
    }

    private var change: SalesFollowChange {
        SalesFollowChange(note: note, due: due, assignee: assignee, original: deal)
    }

    var body: some View {
        SalesEditor(title: "记录跟进", action: "保存", actionID: "sales.follow.save", dirty: change.hasChanges, saving: saving,
                    ready: attempt.awaitingConfirmation || (change.hasChanges && change.note.utf16.count <= 2000),
                    awaitingConfirmation: attempt.awaitingConfirmation,
                    error: failure, save: { Task { await submit() } }) {
            Section("跟进内容") {
                Text(deal.details.title.isEmpty ? deal.number : deal.details.title).font(.headline)
                TextField("客户反馈、已办事项或下一步安排", text: $note, axis: .vertical).lineLimit(4...12)
                    .accessibilityIdentifier("sales.follow.note")
                if change.note.utf16.count > 2000 { Text("跟进内容最多 2,000 个字符。").foregroundStyle(.red) }
            }
            Section("下次安排") {
                SalesAssigneePicker(selection: $assignee, members: members)
                SalesSchedule(title: "设置跟进日期", day: $due, shortcuts: true)
                if let due, due <= LS.day() {
                    Text("当前安排已到期，如需改期请选择新日期。").foregroundStyle(.secondary)
                } else if due == nil && deal.due != nil {
                    Text("保存后将取消原来的跟进日期。").foregroundStyle(.secondary)
                }
            }
        }
    }

    private func submit() async {
        guard !saving, session.identity == account, session.user?.attendanceOnly == false,
              attempt.awaitingConfirmation || (change.hasChanges && change.note.utf16.count <= 2000) else { return }
        saving = true
        let body = attempt.payload { change.body(number: deal.number, requestID: $0) }
        do {
            let result: ReplyOK = try await session.request("deal-follow", body)
            guard session.identity == account else { return }
            guard result.ok else { throw APIError("invalid_response") }
            dismiss()
            onSaved()
        } catch {
            guard session.identity == account else { return }
            failure = attempt.failure(error, sent: body)
            saving = false
        }
    }
}

@MainActor
struct SalesStageView: View {
    let record: SalesDealResponse
    let target: String
    let account: UUID
    let onSaved: () -> Void
    @EnvironmentObject private var session: AppSession
    @Environment(\.dismiss) private var dismiss
    @State private var reason = ""
    @State private var saving = false
    @State private var failure: String?

    private var cleared: String { reason.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var valid: Bool {
        record.availableStages.contains(target) && (target != "lost" || (!cleared.isEmpty && cleared.utf16.count <= 300))
    }

    var body: some View {
        SalesEditor(title: "调整进度", action: "确认调整", actionID: "sales.stage.save", dirty: !cleared.isEmpty, saving: saving,
                    ready: valid, error: failure, save: { Task { await submit() } }) {
            Section(record.deal.number) {
                LabeledContent("当前进度", value: LS.stage(record.deal.stage))
                LabeledContent("调整为", value: LS.stage(target))
                if target == "lost" {
                    TextField("未成交原因（必填，最多 300 字）", text: $reason, axis: .vertical)
                        .lineLimit(3...8)
                    if cleared.utf16.count > 300 { Text("原因超过 300 个字符。").foregroundStyle(.red) }
                }
                if target == "done", let quote = record.accepted {
                    let owing = quote.total - record.paidByCurrency[quote.currency, default: 0]
                    if owing > 0 {
                        Label("尚欠 \(LS.money(owing, quote.currency))。完成后仍列在待收款中。",
                              systemImage: "exclamationmark.circle")
                            .foregroundStyle(.primary)
                    }
                }
                if ["lost", "done"].contains(target) && record.deal.due != nil {
                    Text("结束业务单会清除下次跟进日期。").font(.callout).foregroundStyle(.secondary)
                }
            }
        }
    }

    private func submit() async {
        guard !saving, session.identity == account, valid, session.user?.attendanceOnly == false else { return }
        saving = true
        defer { saving = false }
        let body = ["number": record.deal.number, "stage": target, "from": record.deal.stage, "reason": cleared]
        do {
            let result: ReplyOK = try await session.request("deal-move", body)
            guard session.identity == account else { return }
            guard result.ok else { throw APIError("invalid_response") }
            dismiss()
            onSaved()
        } catch { if session.identity == account { failure = error.localizedDescription } }
    }
}
