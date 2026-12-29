import Foundation

/// All amounts passed back to the app are integer cents, just like orders/src/money.mjs.
struct QuoteBreakdown: Equatable {
    let lines: [Int]
    let subtotal: Int
    let discount: Int
    let freight: Int
    let tax: Int
    let total: Int
}

struct QuoteProblem: LocalizedError {
    let code: String
    let message: String

    init(_ code: String, _ message: String) {
        self.code = code
        self.message = message
    }

    var errorDescription: String? { message }
}

enum QuoteMoney {
    static let maxTotal = 100_000_000_000_000
    static let maxPayment = 1_000_000_000_000

    // The server allows twelve whole digits, plus up to six fractional digits.
    // Parsing the ASCII decimal directly avoids both Double rounding and locale guesses.
    static func scaled(_ raw: String, places: Int) -> Int? {
        guard (0...6).contains(places) else { return nil }
        let text = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, text.utf8.count <= 19 else { return nil }
        var wholeDigits = 0, fractionDigits = 0, value = 0
        var decimalPoint = false
        for byte in text.utf8 {
            if byte == 46, !decimalPoint, wholeDigits > 0 {
                decimalPoint = true
            } else {
                guard (48...57).contains(byte) else { return nil }
                if decimalPoint {
                    fractionDigits += 1
                    guard fractionDigits <= places else { return nil }
                } else {
                    wholeDigits += 1
                    guard wholeDigits <= 12 else { return nil }
                }
                value = value * 10 + Int(byte - 48)
            }
        }
        guard !decimalPoint || fractionDigits > 0 else { return nil }
        for _ in fractionDigits..<places { value *= 10 }
        return value
    }

    static func cents(_ raw: String) -> Int? { scaled(raw, places: 2) }

    static func amountText(_ cents: Int) -> String {
        guard cents >= 0 else { return "" }
        return "\(cents / 100)." + String(format: "%02d", Int32(cents % 100))
    }

    // A pair of valid inputs can have up to 34 digits in the intermediate
    // product. Reject the unrepresentable quotient before dividingFullWidth.
    private static func roundedProduct(_ a: Int, _ b: Int, divisor: UInt64) -> Int? {
        guard a >= 0, b >= 0, divisor > 0 else { return nil }
        let product = UInt64(a).multipliedFullWidth(by: UInt64(b))
        guard product.high < divisor else { return nil }
        let result = divisor.dividingFullWidth(product)
        guard result.quotient < UInt64(Int.max) else { return nil }
        return Int(result.quotient) + (result.remainder * 2 >= divisor ? 1 : 0)
    }

    static func lineTotal(quantity: String, price: String) -> Int? {
        guard let q = scaled(quantity, places: 6), let p = scaled(price, places: 4) else { return nil }
        return roundedProduct(q, p, divisor: 100_000_000)
    }

    static func calculate(
        _ rows: [(quantity: String, price: String)],
        discount: String = "", freight: String = "", tax: String = "none", rate: String = ""
    ) throws -> QuoteBreakdown {
        guard (1...100).contains(rows.count) else {
            throw QuoteProblem("items", "请填写 1 至 100 项产品或服务。")
        }
        func adjustment(_ input: String, _ title: String) throws -> Int {
            if input.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { return 0 }
            guard let amount = cents(input) else {
                throw QuoteProblem("amount", "\(title)应为非负金额，最多 2 位小数。")
            }
            return amount
        }
        let off = try adjustment(discount, "优惠")
        let delivery = try adjustment(freight, "运费")
        guard ["none", "included", "added"].contains(tax) else {
            throw QuoteProblem("invalid_fields", "请重新选择计税方式。")
        }
        let percent = tax == "none" ? 0 : cents(rate)
        guard let percent, percent <= 10_000 else {
            throw QuoteProblem("amount", "税率应在 0% 至 100% 之间，最多 2 位小数。")
        }
        let overLimit = QuoteProblem("amount", "报价合计超出上限，请核对数量和单价。")
        var subtotal = 0, lines: [Int] = []
        for (index, item) in rows.enumerated() {
            guard let q = scaled(item.quantity, places: 6), q > 0 else {
                throw QuoteProblem("quantity", "第 \(index + 1) 行的数量应大于零，最多 6 位小数。")
            }
            guard let p = scaled(item.price, places: 4) else {
                throw QuoteProblem("amount", "第 \(index + 1) 行的单价应为非负金额，最多 4 位小数。")
            }
            // Subtotal may exceed the final limit only by the discount.
            guard let line = roundedProduct(q, p, divisor: 100_000_000),
                  line <= maxTotal + off - subtotal else { throw overLimit }
            subtotal += line
            lines.append(line)
        }
        let net = subtotal - off + delivery
        guard net >= 0 else { throw QuoteProblem("amount", "优惠金额不能超过小计与运费之和。") }
        guard net <= maxTotal else { throw overLimit }
        var taxAmount = 0
        if tax == "added" {
            guard let extra = roundedProduct(net, percent, divisor: 10_000) else { throw overLimit }
            taxAmount = extra
        } else if tax == "included" {
            // The Worker rounds the pre-tax base, then subtracts it from the net.
            guard let base = roundedProduct(net, 10_000, divisor: UInt64(10_000 + percent)) else { throw overLimit }
            taxAmount = net - base
        }
        let total = net + (tax == "added" ? taxAmount : 0)
        guard total <= maxTotal else { throw overLimit }
        return QuoteBreakdown(lines: lines, subtotal: subtotal, discount: off, freight: delivery,
                              tax: taxAmount, total: total)
    }
}

/// Used by the offline demonstration service. Same arithmetic as the editable form.
func quoteTotal(_ fields: [String: Any]) throws -> Int {
    guard let rows = fields["rows"] as? [[String: Any]] else { throw APIError("items") }
    func text(_ key: String, default fallback: String = "") throws -> String {
        guard let value = fields[key] else { return fallback }
        guard let string = value as? String else { throw APIError("invalid_fields") }
        return string.trimmingCharacters(in: .whitespacesAndNewlines)
    }
    do {
        return try QuoteMoney.calculate(
            rows.map { ($0["quantity"] as? String ?? "", $0["price"] as? String ?? "") },
            discount: text("discount"), freight: text("freight"),
            tax: text("tax", default: "none"), rate: text("rate")
        ).total
    } catch let problem as QuoteProblem {
        throw APIError(problem.code)
    }
}
