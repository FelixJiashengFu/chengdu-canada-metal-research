import Foundation

/// Session-local examples. Punched rows retain rounded readings, never the phone's coordinates.
@MainActor
final class AttendanceDemo {
    private struct Receipt {
        let id: Int
        let entering: Bool
    }

    private let now: () -> Int
    private var sites: [AttendanceSite] = []
    private var shifts: [AttendanceShift] = []
    private var receipts: [String: Receipt] = [:]

    init(seed: Bool = true, now: @escaping () -> Int = { Int(Date().timeIntervalSince1970) }) {
        self.now = now
        guard seed else { return }
        sites = [
            AttendanceSite(id: 1, name: "示例门店", radius: 200, latitude: 10.25, longitude: 140.25, active: true, version: 1),
            AttendanceSite(id: 2, name: "示例工地", radius: 300, latitude: 10.5, longitude: 140.5, active: true, version: 1)
        ]
        let names = ["付经理（演示）", "周工（演示）", "小陈（演示）"]
        let start = AttendanceTime.calendar.startOfDay(for: Date(timeIntervalSince1970: TimeInterval(now())))
        for days in (1...3).reversed() {
            for (index, name) in names.enumerated() {
                let site = sites[index == 0 ? 0 : 1]
                let stamp = Int(start.timeIntervalSince1970) - 86_400 * days + 28_800 + index * 180
                let reading = AttendanceReading(id: site.id, name: site.name, distance: 12 + index, accuracy: 7)
                shifts.append(AttendanceShift(id: shifts.count + 1, member: index + 1, name: name,
                                              day: AttendanceTime.day(stamp), clockIn: stamp, clockOut: stamp + 29_400,
                                              inSite: reading, outSite: reading))
            }
        }
    }

    func response(_ action: String, _ body: [String: Any], user: Member) throws -> [String: Any] {
        let stamp = now()
        switch action {
        case "attendance-status": return try status(user, at: stamp)
        case "attendance": return try history(body, user: user, at: stamp)
        case "attendance-site-save": return try saveSite(body, user: user)
        case "attendance-punch": return try punch(body, user: user, at: stamp)
        default: throw APIError("invalid_fields")
        }
    }

    private func object<T: Encodable>(_ value: T) throws -> Any {
        try JSONSerialization.jsonObject(with: JSONEncoder().encode(value))
    }

    private func status(_ user: Member, at stamp: Int) throws -> [String: Any] {
        let visible = user.isOwner ? sites : sites.filter(\.enabled).map(\.staffCopy)
        var result: [String: Any] = ["now": stamp, "today": AttendanceTime.day(stamp),
                                     "canManage": user.isOwner, "sites": try object(visible), "open": NSNull()]
        if let active = shifts.last(where: { $0.member == user.id && $0.clockOut == nil }) {
            result["open"] = try object(active)
        }
        return result
    }

    private func history(_ body: [String: Any], user: Member, at stamp: Int) throws -> [String: Any] {
        let day = AttendanceTime.day(stamp)
        guard (body["from"] == nil) == (body["to"] == nil) else { throw APIError("date") }
        let from = body["from"] as? String ?? (String(day.prefix(8)) + "01")
        let to = body["to"] as? String ?? day
        guard from <= to, AttendanceTime.date(from) != nil, AttendanceTime.date(to) != nil else { throw APIError("date") }
        let member = body["member"] as? Int ?? (user.isOwner ? 0 : user.id)
        if !user.isOwner && member != user.id { throw APIError("owner_only") }
        let before = body["before"] as? Int ?? Int.max
        let scoped = shifts.reversed().filter { member == 0 || $0.member == member }
        let all = scoped.filter { $0.day >= from && $0.day <= to }
        let remaining = all.filter { $0.id < before }
        let page = Array(remaining.prefix(30))
        let finished = all.compactMap(\.seconds)
        let totals = AttendanceSummary(count: all.count, completed: finished.count, seconds: finished.reduce(0, +),
                                       people: Set(all.map(\.member)).count)
        var result = try status(user, at: stamp)
        result["from"] = from
        result["to"] = to
        result["rows"] = try object(page)
        result["summary"] = try object(totals)
        if remaining.count > page.count { result["next"] = page.last?.id }
        if user.isOwner { result["openShifts"] = try object(scoped.filter { $0.clockOut == nil }) }
        return result
    }

    private func saveSite(_ body: [String: Any], user: Member) throws -> [String: Any] {
        guard user.isOwner else { throw APIError("owner_only") }
        let index: Int?
        if let id = body["id"] as? Int {
            guard let found = sites.firstIndex(where: { $0.id == id }) else { throw APIError("site_missing") }
            guard sites[found].version == body["version"] as? Int else { throw APIError("stale") }
            index = found
        } else { index = nil }
        let old = index.map { sites[$0] }
        let name = (body["name"] as? String ?? old?.name ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let radius = body["radius"] as? Int ?? old?.radius ?? 200
        guard !name.isEmpty, name.utf16.count <= 60, name.rangeOfCharacter(from: .controlCharacters) == nil,
              (50...2000).contains(radius),
              let lat = (body["latitude"] as? NSNumber)?.doubleValue ?? old?.latitude, (-90...90).contains(lat),
              let lon = (body["longitude"] as? NSNumber)?.doubleValue ?? old?.longitude, (-180...180).contains(lon)
        else { throw APIError("site_invalid") }
        if sites.contains(where: { $0.id != old?.id && $0.name.caseInsensitiveCompare(name) == .orderedSame }) {
            throw APIError("site_duplicate")
        }
        let saved = AttendanceSite(id: old?.id ?? (sites.count + 1), name: name, radius: radius,
                                   latitude: lat, longitude: lon, active: body["active"] as? Bool ?? old?.enabled ?? true,
                                   version: (old?.version ?? 0) + 1)
        if let index { sites[index] = saved } else { sites.append(saved) }
        return ["ok": true, "site": try object(saved), "sites": try object(sites)]
    }

    private func punch(_ body: [String: Any], user: Member, at stamp: Int) throws -> [String: Any] {
        guard let kind = body["kind"] as? String, kind == "in" || kind == "out",
              let key = body["requestId"] as? String, key == key.lowercased(), UUID(uuidString: key) != nil,
              let siteID = body["siteId"] as? Int,
              body.keys.allSatisfy({ ["kind", "requestId", "shiftId", "siteId", "location"].contains($0) })
        else { throw APIError("invalid_fields") }
        let entering = kind == "in", shiftID = body["shiftId"] as? Int
        guard entering == (shiftID == nil) else { throw APIError("shift_changed") }
        let receipt: AttendanceShift
        let repeated: Bool
        if let original = receipts[key] {
            guard let row = shifts.first(where: { $0.id == original.id }), row.member == user.id,
                  original.entering == entering,
                  (entering ? row.inSite.id == siteID : row.outSite?.id == siteID && row.id == shiftID)
            else { throw APIError("punch_conflict") }
            receipt = row
            repeated = true
        } else {
            guard let site = sites.first(where: { $0.id == siteID && $0.enabled }) else { throw APIError("site_missing") }
            let measurement = try reading(body["location"], at: site)
            let open = shifts.lastIndex(where: { $0.member == user.id && $0.clockOut == nil })
            if entering {
                guard open == nil else { throw APIError("already_in") }
                receipt = AttendanceShift(id: shifts.count + 1, member: user.id, name: user.name, day: AttendanceTime.day(stamp),
                                          clockIn: stamp, clockOut: nil, inSite: measurement, outSite: nil)
                shifts.append(receipt)
            } else {
                guard let open else { throw APIError("not_clocked_in") }
                guard shifts[open].id == shiftID, stamp >= shifts[open].clockIn else { throw APIError("shift_changed") }
                shifts[open].clockOut = stamp
                shifts[open].outSite = measurement
                receipt = shifts[open]
            }
            receipts[key] = Receipt(id: receipt.id, entering: entering)
            repeated = false
        }
        var result = try status(user, at: stamp)
        result["ok"] = true
        result["row"] = try object(receipt)
        result["repeated"] = repeated
        return result
    }

    private func reading(_ payload: Any?, at site: AttendanceSite) throws -> AttendanceReading {
        guard var location = payload as? [String: Any], let lat = site.latitude, let lon = site.longitude
        else { throw APIError("location_invalid") }
        // This marker is only interpreted by the demo. There is no device request.
        if location["simulated"] as? Bool == true {
            location = ["latitude": lat + (lat > 0 ? -0.000108 : 0.000108), "longitude": lon, "accuracy": 8.0]
        }
        guard let x = (location["latitude"] as? NSNumber)?.doubleValue, (-90...90).contains(x),
              let y = (location["longitude"] as? NSNumber)?.doubleValue, (-180...180).contains(y),
              let precision = (location["accuracy"] as? NSNumber)?.doubleValue, precision.isFinite, precision > 0
        else { throw APIError("location_invalid") }
        guard precision <= Double(site.accuracyLimit) else { throw APIError("location_inaccurate") }
        let radians = Double.pi / 180
        let a = pow(sin((x - lat) * radians / 2), 2) + cos(x * radians) * cos(lat * radians) * pow(sin((y - lon) * radians / 2), 2)
        let distance = 2 * 6_371_008.8 * asin(sqrt(min(1, a)))
        guard distance <= Double(site.radius) else { throw APIError("out_of_range") }
        return AttendanceReading(id: site.id, name: site.name, distance: Int(distance.rounded()), accuracy: Int(ceil(precision)))
    }
}
