import Foundation

/// The API uses Chengdu calendar dates and UTC seconds, irrespective of the device's region.
enum AttendanceTime {
    static let zone = TimeZone(secondsFromGMT: 8 * 3600)!
    static let calendar: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = zone
        return c
    }()
    static func date(_ day: String) -> Date? {
        let parts = day.split(separator: "-", omittingEmptySubsequences: false)
        guard parts.count == 3, let year = Int(parts[0]), let month = Int(parts[1]), let d = Int(parts[2]),
              let result = calendar.date(from: DateComponents(year: year, month: month, day: d)),
              self.day(result) == day else { return nil }
        return result
    }
    static func day(_ date: Date) -> String {
        let fields = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", fields.year ?? 0, fields.month ?? 0, fields.day ?? 0)
    }
    static func day(_ seconds: Int) -> String { day(Date(timeIntervalSince1970: TimeInterval(seconds))) }
    static func time(_ seconds: Int) -> String {
        let wall = (seconds + zone.secondsFromGMT()) % 86_400
        return String(format: "%02d:%02d:%02d", wall / 3600, wall / 60 % 60, wall % 60)
    }
    static func timestamp(_ seconds: Int) -> String { day(seconds) + " " + time(seconds) }
    static func duration(_ seconds: Int) -> String {
        guard seconds >= 60 else { return "\(max(0, seconds)) 秒" }
        let minutes = seconds / 60
        return minutes < 60 ? "\(minutes) 分钟" : "\(minutes / 60) 小时 \(minutes % 60) 分"
    }
}

struct AttendanceSite: Codable, Identifiable, Equatable {
    let id: Int
    let name: String
    let radius: Int
    let latitude: Double?
    let longitude: Double?
    let active: Bool?
    let version: Int?

    // Non-managers receive only the names, IDs and radii of active sites.
    var enabled: Bool { active != false }
    var accuracyLimit: Int { min(radius, 100) }
    var staffCopy: AttendanceSite {
        AttendanceSite(id: id, name: name, radius: radius, latitude: nil, longitude: nil, active: nil, version: nil)
    }
}

struct AttendanceReading: Codable, Equatable {
    let id: Int
    let name: String
    let distance: Int
    let accuracy: Int
}

struct AttendanceShift: Codable, Identifiable, Equatable {
    let id: Int
    let member: Int
    let name: String
    let day: String
    let clockIn: Int
    var clockOut: Int?
    let inSite: AttendanceReading
    var outSite: AttendanceReading?

    var seconds: Int? { clockOut.map { max(0, $0 - clockIn) } }
}

struct AttendanceSummary: Codable, Equatable {
    let count: Int
    let completed: Int
    let seconds: Int
    let people: Int
}

struct AttendanceResult: Decodable {
    let now: Int
    let today: String
    let canManage: Bool
    let sites: [AttendanceSite]
    let open: AttendanceShift?
    let from: String?
    let to: String?
    let rows: [AttendanceShift]?
    let openShifts: [AttendanceShift]?
    let summary: AttendanceSummary?
    let next: Int?
    let row: AttendanceShift?
    let repeated: Bool?
}

struct AttendanceSiteResult: Decodable {
    let ok: Bool
    let site: AttendanceSite
    let sites: [AttendanceSite]
}

struct AttendanceRange: Equatable {
    var from: Date
    var to: Date
    var member: Int = 0

    enum Period { case today, month, previousMonth }

    init(from: Date, to: Date, member: Int = 0) {
        self.from = AttendanceTime.calendar.startOfDay(for: from)
        self.to = AttendanceTime.calendar.startOfDay(for: to)
        self.member = member
    }

    init(_ period: Period, on date: Date, member: Int = 0) {
        let c = AttendanceTime.calendar
        let first = c.dateInterval(of: .month, for: date)?.start ?? date
        switch period {
        case .today: self.init(from: date, to: date, member: member)
        case .month: self.init(from: first, to: date, member: member)
        case .previousMonth:
            self.init(from: c.date(byAdding: .month, value: -1, to: first) ?? first,
                      to: c.date(byAdding: .day, value: -1, to: first) ?? first, member: member)
        }
    }

    var startDay: String { AttendanceTime.day(from) }
    var endDay: String { AttendanceTime.day(to) }
    var valid: Bool { startDay <= endDay }
    var label: String { startDay == endDay ? startDay : "\(startDay) 至 \(endDay)" }

    func body(before: Int? = nil) -> [String: Any] {
        var args: [String: Any] = ["from": startDay, "to": endDay]
        if member > 0 { args["member"] = member }
        if let before { args["before"] = before }
        return args
    }
}

/// A page cannot be combined with another page if the counts or ordering have changed.
struct AttendanceHistory {
    var rows: [AttendanceShift] = []
    private(set) var summary: AttendanceSummary?
    private(set) var next: Int?

    mutating func append(_ page: AttendanceResult, matching range: AttendanceRange) throws {
        guard let items = page.rows, let totals = page.summary, page.from == range.startDay, page.to == range.endDay,
              summary == nil || (next != nil && totals == summary) else { throw APIError("stale") }
        var previous = rows.last?.id
        for record in items {
            guard previous.map({ record.id < $0 }) ?? true,
                  range.member == 0 || record.member == range.member,
                  record.day >= range.startDay, record.day <= range.endDay,
                  record.id > 0 else { throw APIError("stale") }
            previous = record.id
        }
        let count = rows.count + items.count
        if let cursor = page.next {
            guard cursor == items.last?.id, count < totals.count else { throw APIError("stale") }
        } else if count != totals.count { throw APIError("stale") }
        next = page.next
        summary = totals
        rows.append(contentsOf: items)
    }

    func csv() -> Data {
        func escape(_ text: String) -> String {
            let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
            let prefix = trimmed.first.map { "=+-@".contains($0) } == true ? "'" : ""
            return "\"" + prefix + text.replacingOccurrences(of: "\"", with: "\"\"") + "\""
        }
        func event(_ stamp: Int?, _ site: AttendanceReading?) -> [String] {
            guard let stamp, let site else { return ["", "", "", ""] }
            return [AttendanceTime.timestamp(stamp), site.name, String(site.distance), String(site.accuracy)]
        }
        let titles = ["班次号", "员工编号", "姓名", "上班日（成都）", "上班时间（成都）", "上班地点", "上班距离（米）", "上班误差（米）",
                      "下班时间（成都）", "下班地点", "下班距离（米）", "下班误差（米）", "时长（秒）", "状态"]
        var output = "\u{FEFF}" + titles.map(escape).joined(separator: ",") + "\r\n"
        for record in rows {
            var fields = [String(record.id), String(record.member), record.name, record.day]
            fields += event(record.clockIn, record.inSite)
            fields += event(record.clockOut, record.outSite)
            fields += [record.seconds.map { String($0) } ?? "", record.clockOut == nil ? "未下班" : "已下班"]
            output += fields.map(escape).joined(separator: ",") + "\r\n"
        }
        return Data(output.utf8)
    }
}
