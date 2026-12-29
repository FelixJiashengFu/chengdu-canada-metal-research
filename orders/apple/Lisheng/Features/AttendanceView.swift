import SwiftUI
import UniformTypeIdentifiers
#if os(iOS)
import UIKit
#endif

@MainActor
struct AttendanceView: View {
    @EnvironmentObject var session: AppSession

    var body: some View {
        Group {
            if let user = session.user {
                AttendanceScreen(session: session, user: user)
                    .id(session.identity)
            } else {
                ContentUnavailableView("请先登录", systemImage: "person.crop.circle")
            }
        }
        .navigationTitle("员工打卡")
        .lsInlineTitle()
    }
}

private struct AttendanceEditorTarget: Identifiable {
    let id = UUID()
    let site: AttendanceSite?
}

@MainActor
private struct AttendanceScreen: View {
    @Environment(\.scenePhase) private var phase
    @StateObject private var store: AttendanceStore
    @State private var editor: AttendanceEditorTarget?
    @State private var confirmation: AttendanceAttempt?
    @State private var csv: AttendanceCSV?
    @State private var exporting = false
    @State private var started = false

    init(session: AppSession, user: Member) {
        _store = StateObject(wrappedValue: AttendanceStore(session: session, user: user))
    }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 16) {
                if store.loaded {
                    LandscapeCards(firstShare:0.41) {
                        clockCard
                    } second: {
                        punchCard
                    }
                    if store.user.isOwner { sitePanel }
                    AttendanceRecords(store: store, export: export)
                } else if !started || store.busy {
                    ProgressView("正在获取考勤状态").frame(maxWidth: .infinity).padding(.top, 80)
                } else {
                    ContentUnavailableView {
                        Label("无法获取考勤状态", systemImage: "wifi.exclamationmark")
                    } description: {
                        Text(store.feedback.isEmpty ? "请刷新后再试。" : store.feedback)
                    } actions: {
                        refresh
                    }
                }
            }
            .frame(maxWidth: 740)
            .padding(16)
            .frame(maxWidth: .infinity)
        }
        .background(Color.lsCanvas)
        .refreshable { await store.refresh() }
        .task {
            started = true
            await store.appear()
        }
        .onDisappear { store.leave() }
        .onChange(of: phase) { _, value in
            if value == .background || value == .active { store.setBackground(value == .background) }
            if value == .active && editor == nil && confirmation == nil && !exporting {
                Task { await store.refresh() }
            }
        }
        .sheet(item: $editor) { target in
            AttendanceSiteEditor(store: store, site: target.site)
        }
        .fileExporter(isPresented: $exporting, document: csv, contentType: .commaSeparatedText,
                      defaultFilename: "立圣考勤-\(store.range.startDay)-\(store.range.endDay)") { result in
            csv = nil
            switch result {
            case .success: store.historyMessage = "考勤表已导出，请妥善保管。"
            case .failure: store.historyMessage = "文件未保存，请重试。"
            }
        }
    }

    private func export() {
        Task {
            guard let data = await store.exportCSV(), store.current else { return }
            csv = AttendanceCSV(data)
            exporting = true
        }
    }

    private var refresh: some View {
        Button {
            Task { await store.refresh() }
        } label: {
            Label(store.mustCheck ? "核对本次打卡" : "刷新状态", systemImage: "arrow.clockwise")
                .frame(minHeight: 42)
        }
        .disabled(store.busy)
        .accessibilityIdentifier("attendance.refresh")
    }

    private var clockCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text(store.user.name).font(.headline)
                Spacer()
                Label(store.open == nil ? "未在岗" : "在岗", systemImage: store.open == nil ? "clock" : "checkmark.circle.fill")
                    .font(.subheadline.bold())
                    .padding(.horizontal, 10).padding(.vertical, 6)
                    .background(.white.opacity(0.15), in: Capsule())
            }
            TimelineView(.periodic(from: .now, by: 1)) { _ in
                let now = store.clock
                VStack(alignment: .leading, spacing: 3) {
                    Text(AttendanceTime.time(now))
                        .font(.system(size: 44, weight: .semibold, design: .rounded))
                        .monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
                    Text("\(AttendanceTime.day(now)) · 成都时间")
                        .font(.subheadline).foregroundStyle(.white.opacity(0.9))
                }
                .accessibilityElement(children: .combine)
            }
            if let open = store.open {
                Divider().overlay(.white.opacity(0.35))
                Label("\(open.inSite.name) · \(AttendanceTime.timestamp(open.clockIn)) 上班", systemImage: "mappin.and.ellipse")
                    .font(.subheadline)
            }
        }
        .foregroundStyle(.white)
        .padding(20)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(LinearGradient(colors: [.lsNavy, .lsBlue], startPoint: .topLeading, endPoint: .bottomTrailing),
                    in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private var punchTitle: String {
        switch store.work {
        case .locating: "正在定位"
        case .punch: "正在确认"
        default: store.open == nil ? "上班打卡" : "下班打卡"
        }
    }

    private var punchCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("打卡地点").font(.headline)
                Spacer()
                refresh.font(.subheadline)
            }
            if store.activeSites.isEmpty {
                Text(store.user.isOwner ? "请先添加或启用门店、工地。" : "暂无可用地点，请联系负责人。")
                    .foregroundStyle(.secondary)
            } else {
                Picker("选择打卡地点", selection: $store.selectedID) {
                    if store.activeSites.count > 1 { Text("请选择门店或工地").tag(0) }
                    ForEach(store.activeSites) { site in Text(site.name).tag(site.id) }
                }
                .labelsHidden().pickerStyle(.menu)
                .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                .disabled(store.busy || store.mustCheck)
                .accessibilityIdentifier("attendance.site")
                if let place = store.selected {
                    Text("半径 \(place.radius) 米 · 定位误差不超过 \(place.accuracyLimit) 米")
                        .font(.footnote).foregroundStyle(.secondary)
                }
            }
            if !store.feedback.isEmpty {
                Label(store.feedback, systemImage: store.warning ? "exclamationmark.triangle" : "checkmark.circle")
                    .font(.subheadline).fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("attendance.receipt")
            }
            #if os(iOS)
            if store.locationDenied, let settings = URL(string: UIApplication.openSettingsURLString) {
                Link("打开定位设置", destination: settings)
            }
            #endif
            Button {
                confirmation = store.attempt
            } label: {
                Label(punchTitle, systemImage: "location.fill").frame(maxWidth: .infinity, minHeight: 28)
            }
            .buttonStyle(LSPrimaryButtonStyle())
            .disabled(!store.canPunch)
            .accessibilityIdentifier("attendance.punch")
            .alert("确认\(confirmation?.title ?? "打卡")？", isPresented: Binding(
                get: { confirmation != nil }, set: { if !$0 { confirmation = nil } }
            ), presenting: confirmation) { action in
                Button("取消", role: .cancel) {}
                Button(action.shiftID == nil ? "确认上班" : "确认下班") {
                    Task { await store.punch(action) }
                }
            } message: { action in
                Text(action.site.name + (store.demo ? " · 仅模拟打卡" : " · 将获取一次当前位置，按服务器时间登记。"))
            }
            if store.work == .locating && !store.demo {
                Button("停止定位") { store.cancelLocation() }
                    .frame(minHeight: 44)
                    .accessibilityIdentifier("attendance.cancelLocation")
            }
            Text(store.demo ? "演示使用模拟位置，不读取设备位置。" : "仅打卡时定位一次，保留地点、距离和误差，不保存员工经纬度。")
                .font(.footnote).foregroundStyle(.secondary)
        }
        .lsCard()
    }

    private var sitePanel: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("地点管理").font(.headline)
                Spacer()
                Button {
                    editor = AttendanceEditorTarget(site: nil)
                } label: {
                    Label("新增地点", systemImage: "plus").frame(minHeight: 44)
                }
                .accessibilityIdentifier("attendance.addSite")
            }
            if !store.sites.isEmpty {
                DisclosureGroup("已启用 \(store.activeSites.count) 个，共 \(store.sites.count) 个") {
                    ForEach(store.sites) { site in
                        Divider()
                        Button {
                            editor = AttendanceEditorTarget(site: site)
                        } label: {
                            HStack {
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(site.name).foregroundStyle(.primary)
                                    Text("\(site.enabled ? "启用中" : "已停用") · \(site.radius) 米")
                                        .font(.footnote).foregroundStyle(.secondary)
                                }
                                Spacer()
                                Image(systemName: "square.and.pencil")
                            }
                            .frame(minHeight: 48).contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("编辑地点 \(site.name)")
                    }
                }
            }
        }
        .disabled(store.busy)
        .lsCard()
    }
}

private struct AttendanceCSV: FileDocument {
    static var readableContentTypes: [UTType] { [.commaSeparatedText] }
    let data: Data
    init(_ data: Data) { self.data = data }
    init(configuration: ReadConfiguration) throws {
        guard let data = configuration.file.regularFileContents else { throw CocoaError(.fileReadCorruptFile) }
        self.data = data
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: data)
    }
}
