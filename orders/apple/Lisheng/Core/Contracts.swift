import Foundation

struct Member: Identifiable, Codable, Equatable, Sendable {
    let id: Int
    let name: String
    let role: String
    let attendanceOnly: Bool
    let active: Bool
    let joined: Bool
    var isOwner: Bool { role == "owner" && !attendanceOnly }
    var roleLabel: String { attendanceOnly ? "打卡员工" : isOwner ? "负责人" : "业务同事" }

    init(id: Int, name: String, role: String, attendanceOnly: Bool = false, active: Bool = true, joined: Bool = true) {
        self.id = id
        self.name = name
        self.role = role
        self.attendanceOnly = attendanceOnly
        self.active = active
        self.joined = joined
    }

    enum CodingKeys: String, CodingKey { case id, name, role, attendanceOnly, active, joined }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        func flag(_ key: CodingKeys, fallback: Bool) throws -> Bool {
            guard container.contains(key) else { return fallback }
            if let bool = try? container.decode(Bool.self, forKey: key) { return bool }
            let raw = try container.decode(Int.self, forKey: key)
            guard raw == 0 || raw == 1 else {
                throw DecodingError.dataCorruptedError(forKey: key, in: container, debugDescription: "Unexpected flag")
            }
            return raw == 1
        }
        id = try container.decode(Int.self, forKey: .id)
        name = try container.decode(String.self, forKey: .name)
        role = try container.decode(String.self, forKey: .role)
        attendanceOnly = try flag(.attendanceOnly, fallback: false)
        active = try flag(.active, fallback: true)
        joined = try flag(.joined, fallback: true)
    }
}

struct MembersResponse: Decodable { let members: [Member] }
struct SessionStatus: Decodable {
    let me: Member
    let fresh: Int?
    let attention: Int?
    let proposals: Int?
}
struct ReplyOK: Decodable { let ok: Bool }

struct DealSummary: Identifiable, Decodable, Sendable {
    let id: Int
    let number, stage, title, name, company, location: String
    let items, customer, created: Int
    let due: String?
    let assignee, total: Int?
    let currency: String?
    let paid, offered: Int?
    let offer_currency: String?
}
struct CurrencyAmount: Decodable, Identifiable {
    let currency: String
    let amount, n: Int
    var id: String { currency }
}
struct Overview: Decodable {
    struct Due: Decodable { let n, mine: Int }
    let today: String
    let stages: [String:Int]
    let due: Due
    let owing: [CurrencyAmount]
    let fresh: Int
    let dueDeals, recentDeals: [DealSummary]
    let dueMore, recentMore: Bool
    var active: Int { stages.filter { !["done", "lost"].contains($0.key) }.values.reduce(0, +) }
}

enum LS {
    static let zone = TimeZone(identifier: "Asia/Shanghai") ?? TimeZone(secondsFromGMT: 28_800)!
    static var calendar: Calendar {
        var value = Calendar(identifier: .gregorian)
        value.timeZone = zone
        value.locale = Locale(identifier: "zh_Hans_CN")
        return value
    }
    static func day(_ date: Date = Date()) -> String {
        let c = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }
    static func date(_ value: String) -> Date? {
        let numbers = value.split(separator: "-", omittingEmptySubsequences: false).compactMap { Int($0) }
        guard numbers.count == 3, value.utf8.count == 10, let result = calendar.date(
            from: DateComponents(year: numbers[0], month: numbers[1], day: numbers[2])
        ), day(result) == value else { return nil }
        return result
    }
    static func stamp(_ seconds: Int) -> String {
        let date = Date(timeIntervalSince1970: TimeInterval(seconds))
        let time = calendar.dateComponents([.hour,.minute], from: date)
        return day(date) + String(format: " %02d:%02d", time.hour ?? 0, time.minute ?? 0)
    }
    static func money(_ cents: Int, _ currency: String) -> String {
        let amount = cents.magnitude
        let symbol = ["CNY": "¥", "CAD": "CA$", "USD": "US$"][currency] ?? currency + " "
        let digits = (amount / 100).formatted(.number.locale(Locale(identifier: "en_US")).grouping(.automatic))
        let remainder = String(amount % 100)
        return (cents < 0 ? "−" : "") + symbol + digits + "." + (remainder.count == 1 ? "0" : "") + remainder
    }
    static func stage(_ value: String) -> String {
        ["following":"跟进中", "quoted":"已报价", "preparing":"备料", "making":"加工",
         "shipping":"发货", "installing":"安装", "done":"已完成", "lost":"未成交"][value] ?? value
    }
}

struct APIError: LocalizedError, Sendable {
    let code: String
    let number: String?
    let id: Int?
    let name: String?
    let company: String?

    init(_ code: String, number: String? = nil, id: Int? = nil, name: String? = nil, company: String? = nil) {
        self.code = code
        self.number = number
        self.id = id
        self.name = name
        self.company = company
    }

    var errorDescription: String? {
        switch code {
        case "login_code": "请核对登录码。忘记登录码时，请联系负责人重新开通。"
        case "invitation": "个人开通链接已使用或已失效。已开通请直接登录，否则请负责人重发。"
        case "sign_in", "signed_out": "登录已失效，请重新登录。"
        case "attendance_only", "owner_only": "当前账号没有此操作权限。"
        case "missing": "该记录已不存在，请返回刷新。"
        case "too_many": "操作过于频繁，请稍后重试。"
        case "offline": "无法连接网络。请联网后刷新，应用不会自动补交。"
        case "no_answer": "未收到服务器确认，请先刷新核实记录。"
        case "network", "unavailable": "暂时无法连接业务系统，请检查网络后重试。"
        case "invalid_response": "服务器数据无法读取，请更新应用或稍后重试。"
        case "cancelled": "操作已取消。"
        case "invalid_fields", "size": "请核对填写内容及长度。"
        case "reference": "请输入完整单号或末尾至少两位字符。"
        case "contact": "请检查联系方式。"
        case "date": "请核对起止日期和日期范围。"
        case "stale": "资料在其他设备上发生变化，请刷新后重新核对。"
        case "payment_changed", "currency_changed": "报价或币种已变化，请刷新业务单后再登记。"
        case "already_recorded": "先前提交已有记录，请核实收款明细。"
        case "overpaid": "收款将超过合同金额，请先核对余额。"
        case "customer_exists": "已有客户使用此联系方式。"
        case "already_converted": "该询价已转为业务单。"
        case "consent_needed": "请先核实客户同意继续保存资料。"
        case "needs_agreed_quote": "请先确认报价。"
        case "has_agreed_quote", "already_accepted": "业务单已有已确认的报价。"
        case "deal_closed": "业务单已结束，请先核对当前进度。"
        case "quote_expired": "报价已过有效期。"
        case "quote_fixed": "已发出报价不可修改，请核实最新版本。"
        case "other_currency": "这张单还有其他币种的款项，请先核对。"
        case "quantity": "请输入正数，数量最多保留 6 位小数。"
        case "amount": "金额有误。单价最多保留 4 位小数，收款最多 2 位。"
        case "items": "请检查明细行的名称、数量、单位和单价。"
        case "member": "该员工已停用或不存在。"
        case "too_many_members": "业务账号已达上限，请在网页版核对员工名录。"
        case "too_many_contacts": "客户档案最多支持 20 个联系方式，请先整理档案。"
        case "nothing_to_save": "请先填写跟进内容或修改日期。"
        case "site_missing": "地点已停用或不存在，请刷新打卡地点。"
        case "site_invalid": "请核对地点、半径和坐标。"
        case "site_duplicate": "该地点名称已存在。"
        case "location_inaccurate", "location_invalid": "当前位置精度不足，请开启精确定位并在开阔处重试。"
        case "out_of_range": "当前位置超出所选地点的打卡范围。"
        case "not_clocked_in", "already_in", "shift_changed", "punch_conflict": "当前班次有变化，请刷新后核实。"
        case "demo": "此功能仅在正式账号中提供。"
        default: "操作未完成，请核对记录后重试。"
        }
    }
}
