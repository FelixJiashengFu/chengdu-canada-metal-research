import Foundation

// D1 returns 0/1 for computed flags. Local fixtures can also use JSON booleans.
struct SalesFlag: Decodable {
    let value: Bool

    init(from decoder: Decoder) throws {
        let field = try decoder.singleValueContainer()
        if let flag = try? field.decode(Bool.self) {
            value = flag
        } else {
            value = try field.decode(Int.self) != 0
        }
    }
}

struct SalesCreated: Decodable {
    let ok: Bool
    let number: String
    let repeated: Bool?
    let returning: Bool?
    let attachment: Bool?
}

struct SalesLine: Decodable {
    let id: String?
    let name: String?
    let spec: String?
    let quantity: String?
    let unit: String
}

struct SalesContact: Decodable, Hashable {
    let method: String
    let value: String
}

struct SalesAttachment: Decodable {
    let type: String
    let data: String
    let size: Int
}

struct SalesEnquiryContent: Decodable {
    let kind: String?
    let name: String
    let method: String
    let contact: String
    let language: String?
    let phone: String?
    let project: String?
    let location: String?
    let delivery: String?
    let notes: String?
    let rows: [SalesLine]?
    let attachment: SalesAttachment?

    var contacts: [SalesContact] {
        var list = [SalesContact(method: method, value: contact)]
        if let phone, !phone.isEmpty, phone != contact {
            list.append(SalesContact(method: "phone", value: phone))
        }
        return list
    }
}

struct SalesInquiry: Decodable, Identifiable {
    let seq: Int
    let reference: String
    let received: Int
    let items: Int
    var state: String
    let quick: SalesFlag?
    let notification: String?
    let mail: String?
    let sent_at: Int?
    let consent: String?
    var job: String?
    let details: SalesEnquiryContent?

    var id: String { reference }
    var isMessage: Bool { quick?.value == true || details?.kind == "quick" }
    var needsConsent: Bool { consent?.hasSuffix("-1") == true }
    var stateLabel: String { SalesFilter.inboxNames[state] ?? state }

    var wechatStatus: String {
        switch notification {
        case "confirmed": return sent_at == nil ? "绑定前收到" : "已提醒"
        case "sending": return "正在提醒"
        case "failed": return "提醒失败"
        case "deferred": return "稍后重试"
        case "waiting": return "等待提醒"
        case "uncertain": return "回执待核对"
        case "queued": return "已受理"
        default: return "暂无记录"
        }
    }

    var mailStatus: String {
        switch mail {
        case "sent": return "已发到公司邮箱"
        case "waiting": return "等待发送"
        case "sending": return "正在发送"
        case "failed": return "未能发送"
        default: return "未发送"
        }
    }
}

struct SalesInboxResponse: Decodable {
    let orders: [SalesInquiry]
    let more: Bool

    var cursor: SalesCursor? {
        guard more, let last = orders.last else { return nil }
        return .sequence(last.seq)
    }
}

struct SalesInquiryResponse: Decodable { let order: SalesInquiry }

// A due-date page has a two-column cursor. Text searches can return an empty
// page with a valid cursor, so the last visible job is never a substitute.
enum SalesCursor: Decodable, Hashable {
    case sequence(Int)
    case due(String, Int)

    private enum CodingKeys: String, CodingKey { case due, id }

    init(from decoder: Decoder) throws {
        if let id = try? decoder.singleValueContainer().decode(Int.self) {
            self = .sequence(id)
        } else {
            let fields = try decoder.container(keyedBy: CodingKeys.self)
            self = .due(try fields.decode(String.self, forKey: .due), try fields.decode(Int.self, forKey: .id))
        }
    }

    var value: Any {
        switch self {
        case .sequence(let id): return id
        case .due(let due, let id): return ["due": due, "id": id] as [String: Any]
        }
    }
}

struct SalesDealsResponse: Decodable {
    let deals: [DealSummary]
    let next: SalesCursor?
}

struct SalesFilter: Hashable {
    enum Kind: Hashable { case inbox, deals, customers }

    static let inboxStates = ["all", "new", "following", "quoted", "closed", "attention"]
    static let inboxNames = [
        "all": "全部询价", "new": "待跟进", "following": "跟进中", "quoted": "已报价",
        "closed": "已结束", "attention": "通知待处理"
    ]
    static let stages = [
        "open", "due", "owing", "following", "quoted", "working", "preparing",
        "making", "shipping", "installing", "done", "lost", "all"
    ]
    static let stageFilters = [
        "open": "进行中", "due": "今天及逾期", "owing": "待收款", "working": "执行中", "all": "全部阶段"
    ]
    static let sources = ["web": "官网询价", "wechat": "微信", "phone": "电话",
                          "visit": "上门或到店", "referral": "老客户介绍", "other": "其他"]
    let kind: Kind
    let selection: String
    let text: String
    let mine: Bool

    init(_ kind: Kind, selection: String = "all", search: String = "", mine: Bool = false) {
        self.kind = kind
        self.selection = selection
        self.mine = mine
        let normalized = search.trimmingCharacters(in: .whitespacesAndNewlines)
        self.text = kind == .inbox ? normalized.precomposedStringWithCompatibilityMapping.uppercased() : normalized
    }

    var warning: String? {
        guard !text.isEmpty else { return nil }
        if kind == .inbox && text.range(of: "^[A-Z0-9-]{2,26}$", options: .regularExpression) == nil {
            return "请填写询价编号或末尾至少两位，只含字母、数字和短横线。"
        }
        if text.utf16.count > 60 { return "搜索词最多 60 个字符。" }
        return nil
    }

    func request(before: SalesCursor?) -> [String: Any] {
        var body: [String: Any] = [:]
        switch kind {
        case .inbox:
            if selection != "all" { body["state"] = selection }
            if !text.isEmpty { body["ref"] = text }
        case .deals:
            if mine { body["mine"] = true }
            if !text.isEmpty {
                // Match the web console: keyword searches cover all stages.
                body["q"] = text
            } else if selection == "due" || selection == "owing" {
                body[selection] = true
            } else if selection != "all" {
                body["stage"] = selection
            }
        case .customers:
            if !text.isEmpty { body["q"] = text }
        }
        if let before { body["before"] = before.value }
        return body
    }
}

struct SalesCustomer: Decodable, Identifiable {
    struct Profile: Decodable {
        let name: String
        let company: String?
        let contacts: [SalesContact]
        let address: String?
    }
    let id: Int
    let details: Profile
    let erased: SalesFlag?
    let deals: Int?
}

struct SalesCustomersResponse: Decodable {
    let customers: [SalesCustomer]
    let next: SalesCursor?
}

struct SalesProject: Decodable {
    struct Person: Decodable {
        let name: String
        let method: String
        let value: String
    }
    let title: String
    let location: String?
    let delivery: String?
    let notes: String?
    let rows: [SalesLine]
    let person: Person?
}

struct SalesDeal: Decodable {
    let number: String
    let source: String
    let inquiry: String?
    let stage: String
    let due: String?
    let assignee: Int?
    let created: Int
    let details: SalesProject
    var closed: Bool { stage == "lost" || stage == "done" }
}

struct SalesOffer: Decodable, Identifiable {
    let id: Int
    let number: String
    let state: String
    let currency: String
    let total: Int
    let valid_until: String

    static func label(_ state: String) -> String {
        ["draft": "草稿", "sent": "已发出", "accepted": "客户已确认",
         "declined": "客户未接受", "void": "已作废"][state] ?? state
    }
}

struct SalesPayment: Decodable, Identifiable {
    struct Detail: Decodable {
        let method: String?
        let note: String?
    }
    let id: Int
    let kind: String
    let currency: String
    let amount: Int
    let paid_on: String
    let details: Detail?
    let voided: Int?
    let by: String?
}

struct SalesEvent: Decodable, Identifiable {
    struct Content: Decodable {
        let note: String?
        let due: String?
        let assignee: String?
        let from: String?
        let to: String?
        let number: String?
        let reason: String?
        let amount: Int?
        let total: Int?
        let currency: String?
        let date: String?
        let before: SalesProject?
    }
    let id: Int
    let at: Int
    let kind: String
    let by: String?
    let body: Content
}

struct SalesDealResponse: Decodable {
    let deal: SalesDeal
    let customer: SalesCustomer
    let quotes: [SalesOffer]
    let payments: [SalesPayment]
    let events: [SalesEvent]

    var accepted: SalesOffer? { quotes.first { $0.state == "accepted" } }
    var erased: Bool { customer.erased?.value == true }

    var availableStages: [String] {
        guard !erased else { return [] }
        let options: [String]
        if accepted != nil {
            options = ["preparing", "making", "shipping", "installing", "done"]
        } else {
            options = deal.stage == "lost" ? ["following"] : ["following", "lost"]
        }
        return options.filter { $0 != deal.stage }
    }

    var paidByCurrency: [String: Int] {
        var totals = [String: Int]()
        for payment in payments where payment.voided == nil {
            totals[payment.currency, default: 0] += payment.kind == "refund" ? -payment.amount : payment.amount
        }
        return totals
    }
}

struct SalesFollowChange: Equatable {
    let note: String
    let due: String?
    let ownerChanged: Bool
    let assignee: Int?

    init(note: String, due: String?, assignee: Int?, original: SalesDeal) {
        self.note = note.trimmingCharacters(in: .whitespacesAndNewlines)
        let day = due ?? ""
        self.due = day == (original.due ?? "") ? nil : day
        ownerChanged = original.assignee != assignee
        self.assignee = assignee
    }

    var hasChanges: Bool { !note.isEmpty || due != nil || ownerChanged }

    func body(number: String, requestID: String) -> [String: Any] {
        var result: [String: Any] = ["number": number, "requestId": requestID]
        if !note.isEmpty { result["note"] = note }
        if let due { result["due"] = due }
        if ownerChanged { result["assignee"] = assignee.map { $0 as Any } ?? NSNull() }
        return result
    }
}

// The Worker only checks requestId on replay. Reusing just the key can silently
// drop edits, while changing it can append a second event for the same note.
struct SalesSubmission {
    private let requestID = UUID().uuidString.lowercased()
    private var pending: [String: Any]?

    var awaitingConfirmation: Bool { pending != nil }

    func payload(_ build: (String) -> [String: Any]) -> [String: Any] {
        pending ?? build(requestID)
    }

    mutating func failure(_ error: Error, sent: [String: Any]) -> String {
        let code = (error as? APIError)?.code
        if awaitingConfirmation || code == nil || ["no_answer", "offline", "network", "invalid_response"].contains(code ?? "") {
            pending = sent
            return "尚未收到回执。请联网后原样重试，或返回刷新核对，避免重复提交。"
        }
        return error.localizedDescription
    }

    // customer_exists explicitly rejects this request before the job is written.
    mutating func allowCustomerChoice() { pending = nil }
}
