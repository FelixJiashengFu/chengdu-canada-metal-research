import Foundation
import Combine
import CoreLocation

struct AttendanceAttempt: Equatable {
    let site: AttendanceSite
    let shiftID: Int?
    let requestID: String

    init(site: AttendanceSite, shiftID: Int?, requestID: String = UUID().uuidString.lowercased()) {
        self.site = site
        self.shiftID = shiftID
        self.requestID = requestID
    }

    var title: String { shiftID == nil ? "上班打卡" : "下班打卡" }
    func body(location: [String: Any]) -> [String: Any] {
        var result: [String: Any] = ["siteId": site.id, "kind": shiftID == nil ? "in" : "out",
                                     "requestId": requestID, "location": location]
        if let shiftID { result["shiftId"] = shiftID }
        return result
    }
}

@MainActor
final class AttendanceStore: ObservableObject {
    enum Work: Equatable { case idle, refresh, query, next, locating, punch, export }
    let session: AppSession
    let user: Member
    let demo: Bool
    @Published private(set) var work: Work = .idle
    @Published private(set) var loaded = false
    @Published private(set) var open: AttendanceShift?
    @Published private(set) var sites: [AttendanceSite] = []
    @Published private(set) var people: [Member] = []
    @Published private(set) var onDuty: [AttendanceShift] = []
    @Published private(set) var history = AttendanceHistory()
    @Published private(set) var applied: AttendanceRange?
    @Published private(set) var mustCheck = false
    @Published private(set) var locationDenied = false
    @Published private(set) var feedback = ""
    @Published private(set) var warning = false
    @Published private(set) var rosterWarning = false
    @Published var historyMessage = ""
    @Published var range = AttendanceRange(.month, on: Date())
    @Published var selectedID = 0

    private let locator: any AttendanceLocating
    private let identity: UUID
    private var pending: AttendanceAttempt?
    private var period: AttendanceRange.Period? = .month
    private var visible = true
    private var background = false
    private var queuedRefresh: UUID?
    private var locationGeneration = UUID()
    private var clockSeconds = 0
    private var synchronizedAt = ProcessInfo.processInfo.systemUptime

    init(session: AppSession, user: Member, locator: (any AttendanceLocating)? = nil) {
        self.session = session
        self.locator = locator ?? AttendanceLocator()
        self.user = user
        self.demo = session.isDemo
        self.identity = session.identity
    }

    var busy: Bool { work != .idle }
    var activeSites: [AttendanceSite] { sites.filter(\.enabled) }
    var selected: AttendanceSite? { activeSites.first { $0.id == selectedID } }
    var sameAccount: Bool { session.identity == identity && session.isDemo == demo && session.user?.id == user.id }
    var current: Bool { visible && sameAccount }
    var changed: Bool { applied != range }
    var clock: Int { clockSeconds + Int(ProcessInfo.processInfo.systemUptime - synchronizedAt) }
    var canPunch: Bool { current && loaded && selected != nil && !mustCheck && !busy && !background && queuedRefresh == nil }
    var attempt: AttendanceAttempt? {
        guard let selected else { return nil }
        if let pending, pending.site.id == selected.id, pending.shiftID == open?.id {
            return AttendanceAttempt(site: selected, shiftID: open?.id, requestID: pending.requestID)
        }
        return AttendanceAttempt(site: selected, shiftID: open?.id)
    }

    func appear() async {
        visible = true
        background = false
        if busy {
            // A previous tab's cancelled read can still be unwinding. Coalesce
            // repeated visits into one status read, never a new location or punch.
            queuedRefresh = UUID()
            return
        }
        await refresh()
    }

    func leave() {
        visible = false
        queuedRefresh = nil
        cancelLocation()
        if work == .punch { mustCheck = true }
    }

    func cancelLocation() {
        locationGeneration = UUID()
        locator.cancel()
    }

    func setBackground(_ value: Bool) {
        background = value
        if value {
            queuedRefresh = nil
            cancelLocation()
        }
    }

    private func finishWork() {
        work = .idle
        guard let queued = queuedRefresh else { return }
        Task { [weak self] in
            guard let self, queuedRefresh == queued, current, !background else { return }
            // A new manual refresh supersedes this one. If another operation
            // has started, it will drain the queue when it finishes.
            guard !busy else { return }
            await refresh()
        }
    }

    private func message(_ text: String, warning: Bool = false) {
        self.warning = warning
        feedback = text
    }

    private func setSites(_ values: [AttendanceSite], preferred: Int? = nil) {
        sites = values
        let enabled = activeSites
        let choices = [preferred, selectedID, open?.inSite.id].compactMap { $0 }
        selectedID = choices.first { id in enabled.contains { $0.id == id } }
            ?? ((enabled.count == 1 || demo) ? (enabled.first?.id ?? 0) : 0)
    }

    func saved(_ result: AttendanceSiteResult) {
        guard sameAccount, user.isOwner else { return }
        setSites(result.sites, preferred: result.site.enabled ? result.site.id : nil)
        message(result.site.name + (result.site.enabled ? " 已保存" : " 已停用"))
    }

    private func receive(_ result: AttendanceResult) {
        clockSeconds = result.now
        synchronizedAt = ProcessInfo.processInfo.systemUptime
        open = result.open
        setSites(result.sites)
        loaded = true
        if let pending, pending.shiftID != open?.id { self.pending = nil }
    }

    private func commit(_ result: AttendanceResult, query: AttendanceRange, append: Bool = false,
                        preserveInput: Bool = false) throws {
        var updated = append ? history : AttendanceHistory()
        try updated.append(result, matching: query)
        receive(result)
        history = updated
        onDuty = result.openShifts ?? []
        applied = query
        if !preserveInput { range = query }
        historyMessage = ""
    }

    private func resolved(_ preset: AttendanceRange.Period, member: Int) -> AttendanceRange {
        AttendanceRange(preset, on: Date(timeIntervalSince1970: TimeInterval(clock)), member: member)
    }

    private func reloadHistory() async throws {
        let edited = applied != nil && changed
        let submitted: AttendanceRange?
        if let period, let applied {
            submitted = resolved(period, member: applied.member)
        } else { submitted = applied }
        let data: AttendanceResult = try await session.request("attendance", submitted?.body() ?? [:])
        guard current, !Task.isCancelled else { throw CancellationError() }
        guard let from = data.from.flatMap(AttendanceTime.date), let to = data.to.flatMap(AttendanceTime.date) else {
            throw APIError("stale")
        }
        try commit(data, query: submitted ?? AttendanceRange(from: from, to: to), preserveInput: edited)
    }

    func refresh() async {
        guard current, !background, !Task.isCancelled else { return }
        guard !busy else {
            if work == .refresh { queuedRefresh = UUID() }
            return
        }
        queuedRefresh = nil
        work = .refresh
        defer { finishWork() }
        do {
            if loaded || mustCheck {
                let result: AttendanceResult = try await session.request("attendance-status")
                guard current, !Task.isCancelled else { throw CancellationError() }
                receive(result)
            }
            try await reloadHistory()
            // A status response alone cannot confirm a completed clock-out.
            // Keep punching locked if the matching history failed to refresh.
            if mustCheck {
                mustCheck = false
                message("已核对服务器状态，请查看班次记录。")
            } else if warning { message("") }
            if user.isOwner && current {
                do {
                    let roster: MembersResponse = try await session.request("members")
                    if current { people = roster.members; rosterWarning = false }
                } catch { if current { rosterWarning = true } }
            }
        } catch is CancellationError {
            if current && (!loaded || mustCheck) {
                message("状态读取中断，请重新核对。", warning: true)
            }
        } catch {
            guard current else { return }
            if loaded { historyMessage = "未能更新，请下拉重试。\(error.localizedDescription)" }
            if mustCheck {
                message("本次打卡尚未核对完整，请重新核对。\(error.localizedDescription)", warning: true)
            } else if !loaded { message(error.localizedDescription, warning: true) }
        }
    }

    func query(_ preset: AttendanceRange.Period? = nil, append: Bool = false) async {
        guard !busy, current, !append || (!changed && history.next != nil) else { return }
        let filter = preset.map { resolved($0, member: range.member) } ?? range
        guard filter.valid else { historyMessage = "开始日期不能晚于结束日期。"; return }
        work = append ? .next : .query
        defer { finishWork() }
        do {
            let page: AttendanceResult = try await session.request("attendance", filter.body(before: append ? history.next : nil))
            guard current else { return }
            try commit(page, query: filter, append: append)
            if !append { period = preset }
        } catch {
            if current { historyMessage = "记录未更新。\(error.localizedDescription)" }
        }
    }

    func punch(_ action: AttendanceAttempt) async {
        guard canPunch, !Task.isCancelled, action.site == selected, action.shiftID == open?.id else { return }
        let locating = locationGeneration
        work = .locating
        locationDenied = false
        message("")
        defer { finishWork() }
        var sent = false
        do {
            let location: [String: Any]
            if demo {
                location = ["simulated": true]
            } else {
                let point = try await locator.locate()
                guard point.horizontalAccuracy <= Double(action.site.accuracyLimit) else {
                    throw AttendanceLocationError.imprecise
                }
                location = ["latitude": point.coordinate.latitude, "longitude": point.coordinate.longitude,
                            "accuracy": point.horizontalAccuracy]
            }
            guard current, !background, !Task.isCancelled, locating == locationGeneration else {
                throw CancellationError()
            }
            pending = action
            work = .punch
            sent = true
            let result: AttendanceResult = try await session.request("attendance-punch", action.body(location: location))
            guard current else { return }
            guard let row = result.row else { throw APIError("stale") }
            receive(result)
            mustCheck = false
            pending = nil
            if result.repeated == true && (action.shiftID == nil ? open?.id != row.id : open != nil) {
                message("上次请求已登记，当前班次已变化。请核对记录。", warning: true)
            } else {
                let reading = action.shiftID == nil ? row.inSite : row.outSite
                let stamp = action.shiftID == nil ? row.clockIn : (row.clockOut ?? result.now)
                message("\(action.title)成功 · \(AttendanceTime.time(stamp)) · \(reading?.name ?? action.site.name)")
            }
            do { try await reloadHistory() }
            catch { if current { historyMessage = "已收到打卡回执，记录列表暂未更新，请下拉刷新。" } }
        } catch {
            guard current else { return }
            let code = (error as? APIError)?.code ?? ""
            if sent && !["location_invalid", "location_inaccurate", "out_of_range", "invalid_fields"].contains(code) {
                mustCheck = true
                let conflict = ["already_in", "not_clocked_in", "shift_changed", "site_missing", "punch_conflict"].contains(code)
                let notice = code == "offline" ? "网络已断开。联网后请先核对记录，不会自动补交。" : "未收到明确回执，可能已登记。请先核对本次打卡。"
                message(conflict ? error.localizedDescription : notice, warning: true)
            } else {
                locationDenied = (error as? AttendanceLocationError) == .denied
                message(error is CancellationError ? "已停止定位，本次未打卡。" : error.localizedDescription, warning: true)
            }
        }
    }

    func exportCSV() async -> Data? {
        guard current, !busy, user.isOwner, let filter = applied, !changed else { return nil }
        work = .export
        defer { finishWork() }
        do {
            var result = AttendanceHistory()
            repeat {
                let page: AttendanceResult = try await session.request("attendance", filter.body(before: result.next))
                guard current, !Task.isCancelled else { return nil }
                try result.append(page, matching: filter)
            } while result.next != nil
            guard result.summary == history.summary else { throw APIError("stale") }
            historyMessage = ""
            return await Task.detached(priority: .userInitiated) { [result] in result.csv() }.value
        } catch {
            if current { historyMessage = "导出未完成，请更新记录后再试。\(error.localizedDescription)" }
            return nil
        }
    }
}
