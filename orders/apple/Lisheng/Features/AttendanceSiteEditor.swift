import SwiftUI
import CoreLocation

struct AttendanceSiteFields: Equatable {
    var name: String
    var radius: String
    var latitude: String
    var longitude: String
    var enabled: Bool

    init(site: AttendanceSite?) {
        name = site?.name ?? ""
        radius = String(site?.radius ?? 200)
        latitude = site?.latitude.map { String($0) } ?? ""
        longitude = site?.longitude.map { String($0) } ?? ""
        enabled = site?.enabled ?? true
    }

    func payload(editing site: AttendanceSite?) throws -> [String: Any] {
        func coordinate(_ value: String) -> Double? {
            Double(value.trimmingCharacters(in: .whitespacesAndNewlines).replacingOccurrences(of: ",", with: "."))
        }
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, trimmed.utf16.count <= 60, trimmed.rangeOfCharacter(from: .controlCharacters) == nil,
              let meters = Int(radius), (50...2000).contains(meters),
              let lat = coordinate(latitude), (-90...90).contains(lat),
              let lon = coordinate(longitude), (-180...180).contains(lon) else { throw APIError("site_invalid") }
        var result: [String: Any] = ["name": trimmed, "radius": meters, "latitude": lat, "longitude": lon, "active": enabled]
        if let site {
            guard let version = site.version else { throw APIError("stale") }
            result["id"] = site.id
            result["version"] = version
        }
        return result
    }
}

@MainActor
struct AttendanceSiteEditor: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @ObservedObject var store: AttendanceStore
    let site: AttendanceSite?
    @State private var fields: AttendanceSiteFields
    @State private var locator = AttendanceLocator()
    @State private var locating = false
    @State private var saving = false
    @State private var conflict = false
    @State private var warning: String?
    @State private var measured: Double?
    @State private var confirmDisable = false
    @State private var confirmLeave = false

    init(store: AttendanceStore, site: AttendanceSite?) {
        self.store = store
        self.site = site
        _fields = State(initialValue: AttendanceSiteFields(site: site))
    }

    private var busy: Bool { locating || saving }
    private var changed: Bool { fields != AttendanceSiteFields(site: site) }

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Button("取消") {
                    if changed { confirmLeave = true } else { dismiss() }
                }
                .disabled(saving)
                .alert("放弃未保存的修改？", isPresented: $confirmLeave) {
                    Button("继续编辑", role: .cancel) {}
                    Button("放弃修改", role: .destructive) { dismiss() }
                }
                Spacer()
                Text(site == nil ? "新增打卡地点" : "编辑打卡地点").font(.headline)
                Spacer()
                Button(saving ? "保存中" : "保存") {
                    if site?.enabled == true && !fields.enabled { confirmDisable = true }
                    else { Task { await save() } }
                }
                .disabled(busy || conflict || (site != nil && !changed))
                .accessibilityIdentifier("attendance.site.save")
                .alert("停用这个地点？", isPresented: $confirmDisable) {
                    Button("取消", role: .cancel) {}
                    Button("确认停用", role: .destructive) { Task { await save() } }
                } message: {
                    Text(store.activeSites.count == 1
                         ? "这是最后一个启用的地点。停用后全员将暂时无法打卡。"
                         : "进行中的班次仍可在其他启用地点下班。")
                }
            }
            .frame(minHeight: 44)
            .padding(.horizontal, 18).padding(.vertical, 8)
            Divider()
            if let warning {
                Label(warning, systemImage: "exclamationmark.triangle")
                    .font(.subheadline).fixedSize(horizontal: false, vertical: true)
                    .padding(.horizontal, 16).padding(.vertical, 8)
            }
            if conflict {
                Button("关闭并刷新地点") {
                    dismiss()
                    Task { await store.refresh() }
                }
                .buttonStyle(.bordered)
                .padding(.bottom, 8)
            }
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("地点名称").font(.subheadline.bold())
                        TextField("门店或工地名称", text: $fields.name)
                            .accessibilityIdentifier("attendance.site.name")
                        Text("打卡半径（米）").font(.subheadline.bold())
                        TextField("50 至 2000", text: $fields.radius)
                            #if os(iOS)
                            .keyboardType(.numberPad)
                            #endif
                            .accessibilityIdentifier("attendance.site.radius")
                        Text("半径可设为 50 至 2,000 米。").font(.footnote).foregroundStyle(.secondary)
                        Toggle("启用此地点", isOn: $fields.enabled)
                    }
                    .lsCard()
                    VStack(alignment: .leading, spacing: 12) {
                        Text("定位中心").font(.headline)
                        Text(store.demo ? "演示仅使用模拟坐标。" : "站在打卡范围中心定位一次，或手动填写 WGS84 经纬度。")
                            .font(.subheadline).foregroundStyle(.secondary)
                        Button {
                            Task { await locate() }
                        } label: {
                            Label(locating ? "正在定位" : (store.demo ? "使用模拟位置" : "使用当前位置"),
                                  systemImage: "location.fill").frame(maxWidth: .infinity)
                        }
                        .buttonStyle(LSPrimaryButtonStyle())
                        .accessibilityIdentifier("attendance.site.locate")
                        if let measured {
                            Text("定位误差约 \(Int(ceil(measured))) 米").font(.footnote).foregroundStyle(.secondary)
                        }
                        coordinate("纬度", value: $fields.latitude, id: "latitude")
                        coordinate("经度", value: $fields.longitude, id: "longitude")
                    }
                    .lsCard()
                }
                .textFieldStyle(.roundedBorder)
                .disabled(busy)
                .padding()
            }
            .background(Color.lsCanvas)
            #if os(iOS)
            .scrollDismissesKeyboard(.interactively)
            #endif
        }
        .interactiveDismissDisabled(busy || changed)
        .onDisappear { locator.cancel() }
        .onChange(of: phase) { _, value in if value == .background { locator.cancel() } }
        #if os(macOS)
        .frame(minWidth: 420, idealWidth: 460, minHeight: 480, idealHeight: 650)
        #endif
    }

    private func coordinate(_ title: String, value: Binding<String>, id: String) -> some View {
        HStack {
            Text(title).fixedSize()
            TextField(title, text: Binding(
                get: { value.wrappedValue }, set: { value.wrappedValue = $0; measured = nil }
            ))
            #if os(iOS)
            .keyboardType(.numbersAndPunctuation)
            #endif
            .accessibilityIdentifier("attendance.site." + id)
        }
    }

    private func locate() async {
        guard !busy, store.sameAccount, store.user.isOwner else { return }
        locating = true
        warning = nil
        defer { locating = false }
        do {
            let accuracy: Double, lat: Double, lon: Double
            if store.demo {
                accuracy = 8
                lat = 10.25
                lon = 140.25
            } else {
                let fix = try await locator.locate()
                accuracy = fix.horizontalAccuracy
                lat = fix.coordinate.latitude
                lon = fix.coordinate.longitude
            }
            guard store.sameAccount else { return }
            guard accuracy <= Double(min(100, Int(fields.radius) ?? 200)) else {
                throw AttendanceLocationError.imprecise
            }
            fields.latitude = String(format: "%.6f", locale: Locale(identifier: "en_US_POSIX"), lat)
            fields.longitude = String(format: "%.6f", locale: Locale(identifier: "en_US_POSIX"), lon)
            measured = accuracy
        } catch { warning = error is CancellationError ? "定位已停止。" : error.localizedDescription }
    }

    private func save() async {
        guard !busy, store.sameAccount, store.user.isOwner, !conflict else { return }
        saving = true
        warning = nil
        defer { saving = false }
        do {
            let request = try fields.payload(editing: site)
            if let measured, let radius = Int(fields.radius), measured > Double(radius) {
                warning = "定位误差超过半径，请重新定位。"
                return
            }
            let result: AttendanceSiteResult = try await store.session.request("attendance-site-save", request)
            guard result.ok else { throw APIError("invalid_response") }
            store.saved(result)
            dismiss()
        } catch {
            let code = (error as? APIError)?.code ?? ""
            conflict = ["stale", "no_answer", "network", "unavailable", "invalid_response", "site_missing"].contains(code)
            warning = error.localizedDescription
        }
    }
}
