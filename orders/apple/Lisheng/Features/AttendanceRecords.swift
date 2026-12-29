import SwiftUI

@MainActor
struct AttendanceRecords: View {
    @ObservedObject var store: AttendanceStore
    let export: () -> Void

    var body: some View {
        filters
        if !store.historyMessage.isEmpty {
            Text(store.historyMessage)
                .font(.subheadline)
                .accessibilityIdentifier("attendance.message")
        }
        if let summary = store.history.summary, let applied = store.applied {
            VStack(alignment: .leading, spacing: 12) {
                Text(scope(applied)).font(.subheadline).foregroundStyle(.secondary)
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 112), spacing: 12)], alignment: .leading, spacing: 12) {
                    if store.user.isOwner { metric("出勤人数", String(summary.people)) }
                    metric("班次", String(summary.count))
                    metric("已结束", String(summary.completed))
                    metric("合计时长", AttendanceTime.duration(summary.seconds))
                }
                Text("按成都时间的上班日归档，仅统计已结束班次的时长。")
                    .font(.footnote).foregroundStyle(.secondary)
            }
            .lsCard()
            if store.user.isOwner && !store.onDuty.isEmpty {
                DisclosureGroup("当前未下班 \(store.onDuty.count) 人（含跨日）") {
                    ForEach(store.onDuty) { shift in
                        Divider()
                        VStack(alignment: .leading, spacing: 4) {
                            Text(shift.name).font(.subheadline.bold())
                            Text("\(AttendanceTime.timestamp(shift.clockIn)) · \(shift.inSite.name)")
                                .font(.footnote).foregroundStyle(.secondary)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
                .lsCard()
            }
            if store.history.rows.isEmpty {
                ContentUnavailableView("这段时间没有记录", systemImage: "calendar")
            } else {
                ForEach(store.history.rows) { shift in
                    AttendanceShiftCard(shift: shift, manager: store.user.isOwner)
                }
                if store.history.next != nil {
                    Button {
                        Task { await store.query(append: true) }
                    } label: {
                        Label(store.work == .next ? "载入中" : "载入更多", systemImage: "arrow.down.circle")
                            .frame(maxWidth: .infinity, minHeight: 44)
                    }
                    .disabled(store.busy || store.changed)
                    .accessibilityIdentifier("attendance.more")
                }
            }
        }
    }

    private func scope(_ range: AttendanceRange) -> String {
        guard store.user.isOwner else { return range.label }
        let member = store.people.first { $0.id == range.member }
        let prefix = range.member == 0 ? "全部员工" : member?.name ?? "员工 \(range.member)"
        return prefix + " · " + range.label
    }

    private func metric(_ label: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.caption).foregroundStyle(.secondary)
            Text(value).font(.headline).monospacedDigit()
        }
        .accessibilityElement(children: .combine)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var filters: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text(store.user.isOwner ? "团队出勤" : "我的记录").font(.headline)
                Spacer()
                if store.user.isOwner {
                    Button(action: export) {
                        Label(store.work == .export ? "准备中" : "导出 CSV", systemImage: "square.and.arrow.up")
                            .frame(minHeight: 44)
                    }
                    .disabled(store.changed || store.history.rows.isEmpty)
                    .accessibilityIdentifier("attendance.export")
                }
            }
            if store.user.isOwner {
                Picker("员工", selection: $store.range.member) {
                    Text("全部员工").tag(0)
                    ForEach(store.people) { person in
                        Text(person.name + (person.active ? "" : "（已停用）")).tag(person.id)
                    }
                }
                .pickerStyle(.menu)
                .accessibilityIdentifier("attendance.member")
                if store.rosterWarning { Text("员工列表未更新，请下拉刷新。").font(.footnote) }
            }
            HStack(spacing: 10) {
                preset("今天", .today)
                preset("本月", .month)
                preset("上月", .previousMonth)
            }
            .buttonStyle(.bordered)
            Group {
                DatePicker("开始日期", selection: $store.range.from, displayedComponents: .date)
                DatePicker("结束日期", selection: $store.range.to, displayedComponents: .date)
            }
            .datePickerStyle(.compact)
            .environment(\.timeZone, AttendanceTime.zone)
            .environment(\.calendar, AttendanceTime.calendar)
            .environment(\.locale, Locale(identifier: "zh_CN"))
            if !store.range.valid {
                Text("开始日期不能晚于结束日期。").font(.footnote)
            } else if store.changed {
                Text("条件已修改，请查询后再导出或翻页。").font(.footnote)
            }
            Button {
                Task { await store.query() }
            } label: {
                Label(store.work == .query ? "查询中" : "查询记录", systemImage: "magnifyingglass")
                    .frame(maxWidth: .infinity, minHeight: 32)
            }
            .buttonStyle(.bordered)
            .disabled(!store.range.valid)
            .accessibilityIdentifier("attendance.search")
        }
        .disabled(store.busy)
        .lsCard()
    }

    private func preset(_ label: String, _ period: AttendanceRange.Period) -> some View {
        Button {
            Task { await store.query(period) }
        } label: {
            Text(label).frame(maxWidth: .infinity, minHeight: 30)
        }
    }
}

private struct AttendanceShiftCard: View {
    let shift: AttendanceShift
    let manager: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline) {
                Text(manager ? shift.name : shift.day).font(.headline)
                Spacer()
                Text(shift.seconds.map(AttendanceTime.duration) ?? "进行中")
                    .font(.subheadline.bold()).monospacedDigit()
            }
            Divider()
            event("上班", stamp: shift.clockIn, place: shift.inSite)
            event("下班", stamp: shift.clockOut, place: shift.outSite)
        }
        .lsCard()
        .accessibilityIdentifier("attendance.shift.\(shift.id)")
    }

    private func event(_ label: String, stamp: Int?, place: AttendanceReading?) -> some View {
        HStack(alignment: .top, spacing: 16) {
            Text(label).foregroundStyle(.secondary).fixedSize()
            VStack(alignment: .leading, spacing: 3) {
                Text(stamp.map(AttendanceTime.timestamp) ?? "未下班").monospacedDigit()
                if let place {
                    Text("\(place.name) · 距中心 \(place.distance) 米 · 误差约 \(place.accuracy) 米")
                        .font(.footnote).foregroundStyle(.secondary)
                }
            }
        }
        .font(.subheadline)
        .accessibilityElement(children: .combine)
    }
}
