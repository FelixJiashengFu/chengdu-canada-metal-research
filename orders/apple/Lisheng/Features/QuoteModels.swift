import Foundation

struct QuoteRecipient: Decodable, Equatable {
    struct Contact: Decodable, Equatable {
        let method: String
        let value: String
    }
    let name: String
    let company: String
    let contacts: [Contact]
    let title: String
    let location: String

    var displayName: String { [company, name].filter { !$0.isEmpty }.joined(separator: " · ") }
}

struct QuoteDealResponse: Decodable {
    struct Job: Decodable {
        struct Details: Decodable { let rows: [QuoteLine] }
        let number: String
        let stage: String
        let version: Int
        let details: Details
    }

    struct Customer: Decodable {
        struct Details: Decodable { let language: String? }
        let version: Int
        let erased: Bool
        let details: Details?
        private enum CodingKeys: String, CodingKey { case version, erased, details }

        init(from decoder: Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            version = try c.decode(Int.self, forKey: .version)
            details = try c.decodeIfPresent(Details.self, forKey: .details)
            if let flag = try? c.decode(Bool.self, forKey: .erased) {
                erased = flag
            } else {
                erased = (try c.decodeIfPresent(Int.self, forKey: .erased) ?? 0) != 0
            }
        }
    }

    struct Summary: Decodable {
        let id: Int
        let currency: String
        let state: String
        let total: Int
    }

    struct Entry: Decodable {
        let kind: String
        let amount: Int
        let currency: String
        let voided: Int?
    }

    let deal: Job
    let customer: Customer
    let to: QuoteRecipient?
    let quotes: [Summary]
    let payments: [Entry]
    var closed: Bool { ["done", "lost"].contains(deal.stage) }

    // The same snapshot supplies the contract and the ledger. An old, fully
    // refunded currency must not be included in the active currency's balance.
    func balance(quoteID: Int, currency: String) throws -> Int {
        let agreed = quotes.filter { $0.state == "accepted" }
        guard agreed.count == 1, let contract = agreed.first, contract.id == quoteID,
              contract.currency == currency, contract.total > 0,
              contract.total <= QuoteMoney.maxTotal else { throw APIError("payment_changed") }
        var net: [String: Int] = [:]
        for p in payments where p.voided == nil {
            guard ["refund", "in"].contains(p.kind), p.amount > 0, p.amount <= QuoteMoney.maxPayment else {
                throw APIError("payment_changed")
            }
            let delta = p.kind == "in" ? p.amount : -p.amount
            let (value, overflow) = net[p.currency, default: 0].addingReportingOverflow(delta)
            guard !overflow else { throw APIError("payment_changed") }
            net[p.currency] = value
        }
        let paid = net.removeValue(forKey: currency) ?? 0
        guard paid >= 0, net.values.allSatisfy({ $0 == 0 }) else { throw APIError("payment_changed") }
        return max(0, contract.total - paid)
    }
}

struct QuoteSettingsResponse: Decodable {
    struct Defaults: Decodable {
        struct Texts: Decodable {
            let leadTime: String
            let payment: String
            let terms: String
        }
        let rate: String
        let validDays: Int
        let leadTime: String
        let payment: String
        let terms: String
        let english: Texts
        let prices: [String: String]

        func wording(for language: String) -> Texts {
            func choose(_ zh: String, _ en: String, _ separator: String) -> String {
                switch language {
                case "en": return en
                case "both": return [zh, en].filter { !$0.isEmpty }.joined(separator: separator)
                default: return zh
                }
            }
            return Texts(leadTime: choose(leadTime, english.leadTime, " / "),
                         payment: choose(payment, english.payment, "\n"),
                         terms: choose(terms, english.terms, "\n"))
        }
    }
    let settings: Defaults
}

struct QuoteResponse: Decodable {
    struct Record: Decodable {
        struct Details: Decodable {
            // Erased records contain only { erased: true }.
            let erased: Bool?
            let to: QuoteRecipient?
            let rows: [QuoteLine]?
            let discount: String?
            let freight: String?
            let tax: String?
            let rate: String?
            let language: String?
            let leadTime: String?
            let payment: String?
            let terms: String?
        }
        let id: Int
        let number: String
        let job: String
        let version: Int
        let state: String
        let currency: String
        let total: Int
        let valid_until: String
        let sent: Int?
        let details: Details
    }
    let quote: Record
}

struct QuoteSaved: Decodable {
    let ok: Bool
    let id: Int
    let version: Int
    let number: String?
    let total: Int
}

struct QuoteReceipt: Decodable {
    let ok: Bool
    let repeated: Bool?
}

struct QuoteLine: Identifiable, Equatable, Decodable {
    // Multiple lines may reference one product. SwiftUI identity belongs to
    // the individual line, while only productID is sent as the server's "id".
    let id = UUID()
    var productID = ""
    var name = ""
    var spec = ""
    var quantity = ""
    var unit = "set"
    var price = ""
    var suggested = false

    init() {}
    private enum CodingKeys: String, CodingKey { case id, name, spec, quantity, unit, price }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        productID = try c.decodeIfPresent(String.self, forKey: .id) ?? ""
        name = try c.decodeIfPresent(String.self, forKey: .name) ?? ""
        spec = try c.decodeIfPresent(String.self, forKey: .spec) ?? ""
        quantity = try c.decode(String.self, forKey: .quantity)
        unit = try c.decode(String.self, forKey: .unit)
        price = try c.decodeIfPresent(String.self, forKey: .price) ?? ""
    }

    var displayName: String {
        if !name.isEmpty { return name }
        return productID.isEmpty ? "未填写名称" : Catalog.name(productID)
    }
    var amount: Int? { QuoteMoney.lineTotal(quantity: quantity, price: price) }
    var payload: [String: String] {
        ["id": productID, "name": name.quoteTrimmed, "spec": spec.quoteTrimmed,
         "quantity": quantity.quoteTrimmed, "unit": unit, "price": price.quoteTrimmed]
    }

    mutating func choose(_ code: String, prices: [String: String]) {
        guard productID != code else { return }
        productID = code
        if let product = Catalog.products.first(where: { $0.id == code }) {
            name = ""
            unit = product.unit
        }
        if suggested || price.quoteTrimmed.isEmpty {
            price = prices[code] ?? ""
            suggested = !price.isEmpty
        }
    }

    func validate() throws {
        guard (productID.isEmpty && !name.quoteTrimmed.isEmpty) ||
                Catalog.products.contains(where: { $0.id == productID }),
              Catalog.units[unit] != nil else {
            throw QuoteProblem("items", "请选取产品或填写自定义名称，并核对单位。")
        }
        try name.quoteCheck("名称", limit: 80)
        try spec.quoteCheck("规格", limit: 300)
        guard let quantity = QuoteMoney.scaled(self.quantity, places: 6), quantity > 0 else {
            throw QuoteProblem("quantity", "数量应大于零，最多 6 位小数。")
        }
        guard QuoteMoney.scaled(price, places: 4) != nil, amount != nil else {
            throw QuoteProblem("amount", "请核对单价和行金额，单价最多 4 位小数。")
        }
    }
}

extension String {
    var quoteTrimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }

    func quoteCheck(_ label: String, limit: Int, multiline: Bool = false) throws {
        let trimmed = quoteTrimmed
        guard trimmed.utf16.count <= limit else {
            throw QuoteProblem("invalid_fields", "\(label)过长，请缩减至 \(limit) 字以内。")
        }
        guard !trimmed.unicodeScalars.contains(where: {
            let n = $0.value
            return n == 127 || (n < 32 && n != 9 && !(multiline && (n == 10 || n == 13)))
        }) else { throw QuoteProblem("invalid_fields", "请移除\(label)中的异常字符。") }
    }
}

struct QuoteForm: Equatable {
    static let currencies = ["CNY", "CAD", "USD"]
    var rows: [QuoteLine] = []
    var currency = "CNY"
    var validUntil = ""
    var discount = ""
    var freight = ""
    var tax = "added"
    var rate = ""
    var language = "zh"
    var leadTime = ""
    var payment = ""
    var terms = ""

    init() {}

    init(record: QuoteResponse.Record) throws {
        let fields = record.details
        guard let lines = fields.rows, let language = fields.language, let tax = fields.tax,
              Self.currencies.contains(record.currency), LS.date(record.valid_until) != nil else {
            throw QuoteProblem("invalid_fields", "报价内容不完整，请重新载入。")
        }
        rows = lines
        currency = record.currency
        validUntil = record.valid_until
        self.language = language
        self.tax = tax
        rate = fields.rate ?? ""
        discount = fields.discount ?? ""
        freight = fields.freight ?? ""
        leadTime = fields.leadTime ?? ""
        payment = fields.payment ?? ""
        terms = fields.terms ?? ""
    }

    init(job: QuoteDealResponse, settings: QuoteSettingsResponse.Defaults) {
        language = job.customer.details?.language == "en" ? "en" : "zh"
        currency = language == "en" ? "CAD" : "CNY"
        validUntil = Self.expiry(days: settings.validDays)
        rows = job.deal.details.rows
        rate = settings.rate
        let wording = settings.wording(for: language)
        leadTime = wording.leadTime
        payment = wording.payment
        terms = wording.terms
        if currency == "CNY" {
            for i in rows.indices where !rows[i].productID.isEmpty {
                rows[i].price = settings.prices[rows[i].productID] ?? ""
                rows[i].suggested = !rows[i].price.isEmpty
            }
        }
    }

    static func expiry(days: Int) -> String {
        LS.day(Date().addingTimeInterval(TimeInterval(min(365, max(1, days))) * 86_400))
    }

    mutating func changeLanguage(_ next: String, defaults: QuoteSettingsResponse.Defaults) {
        let old = defaults.wording(for: language), updated = defaults.wording(for: next)
        if leadTime == old.leadTime { leadTime = updated.leadTime }
        if payment == old.payment { payment = updated.payment }
        if terms == old.terms { terms = updated.terms }
        language = next
    }

    mutating func changeCurrency(_ next: String, prices: [String: String]) {
        currency = next
        for i in rows.indices where rows[i].suggested || rows[i].price.quoteTrimmed.isEmpty {
            rows[i].price = next == "CNY" ? prices[rows[i].productID] ?? "" : ""
            rows[i].suggested = !rows[i].price.isEmpty
        }
    }

    func totals() throws -> QuoteBreakdown {
        try QuoteMoney.calculate(rows.map { ($0.quantity, $0.price) },
                                 discount: discount, freight: freight, tax: tax, rate: rate)
    }

    func validated() throws -> QuoteBreakdown {
        guard Self.currencies.contains(currency), ["zh", "en", "both"].contains(language),
              LS.date(validUntil) != nil else {
            throw QuoteProblem("invalid_fields", "请核对币种、语言及报价有效期。")
        }
        for (i, row) in rows.enumerated() {
            do { try row.validate() }
            catch let issue as QuoteProblem {
                throw QuoteProblem(issue.code, "第 \(i + 1) 行 · " + issue.message)
            }
        }
        try leadTime.quoteCheck("供货周期", limit: 200)
        try payment.quoteCheck("付款方式", limit: 400, multiline: true)
        try terms.quoteCheck("其他约定", limit: 2_000, multiline: true)
        return try totals()
    }

    var payload: [String: Any] {
        ["rows": rows.map(\.payload), "discount": discount.quoteTrimmed,
         "freight": freight.quoteTrimmed, "tax": tax, "rate": tax == "none" ? "" : rate.quoteTrimmed,
         "language": language, "leadTime": leadTime.quoteTrimmed,
         "payment": payment.quoteTrimmed, "terms": terms.quoteTrimmed]
    }
}
