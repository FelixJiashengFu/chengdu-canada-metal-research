import Foundation

private struct Sample: Decodable {
    struct Form: Decodable {
        struct Line: Decodable { let quantity, price:String }
        let rows:[Line]
        let discount, freight, tax, rate:String
    }
    struct Result: Decodable {
        let lines:[Int]
        let subtotal, discount, freight, tax, total:Int
        var amount: QuoteBreakdown {
            QuoteBreakdown(lines:lines,subtotal:subtotal,discount:discount,freight:freight,tax:tax,total:total)
        }
    }
    let form:Form
    let currency:String
    let formatted:String?
    let expected:Result?
}

@main
struct MoneyCheck {
    static func main() throws {
        let content = FileHandle.standardInput.readDataToEndOfFile()
        let samples = try JSONDecoder().decode([Sample].self,from:content)
        guard samples.count >= 1500 else { throw APIError("no_samples") }
        for (index,sample) in samples.enumerated() {
            let form = sample.form
            let actual = try? QuoteMoney.calculate(form.rows.map { ($0.quantity,$0.price) },
                discount:form.discount,freight:form.freight,tax:form.tax,rate:form.rate)
            let formatted = actual.map { LS.money($0.total,sample.currency) }
            guard actual == sample.expected?.amount, formatted == sample.formatted else {
                FileHandle.standardError.write(Data("Worker/Swift mismatch at sample \(index) (\(form.tax))\n".utf8))
                exit(EXIT_FAILURE)
            }
        }
        print("PASS \(samples.count) Worker ↔ Swift quote totals and formatted amounts")
    }
}
