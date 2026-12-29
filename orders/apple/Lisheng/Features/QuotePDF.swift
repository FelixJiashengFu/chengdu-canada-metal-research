import SwiftUI
import UniformTypeIdentifiers
import CoreGraphics
import CoreText

/// Built in memory. Only the system file exporter writes a copy, at the chosen destination.
struct QuotePDF: FileDocument {
    static var readableContentTypes: [UTType] { [.pdf] }
    let data: Data

    init(configuration: ReadConfiguration) throws {
        guard let input = configuration.file.regularFileContents else { throw CocoaError(.fileReadCorruptFile) }
        data = input
    }

    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: data)
    }

    /// Typesetting and pagination run outside the main actor. The view owns cancellation.
    nonisolated static func render(form: QuoteForm, recipient: QuoteRecipient,
                                   record: QuoteResponse.Record?, demo: Bool) async throws -> QuotePDF {
        try Task.checkCancellation()
        return try QuotePDF(form:form,recipient:recipient,record:record,sums:form.validated(),demo:demo)
    }

    init(form: QuoteForm, recipient: QuoteRecipient, record: QuoteResponse.Record?,
         sums: QuoteBreakdown, demo: Bool) throws {
        guard sums.lines.count == form.rows.count, !form.rows.isEmpty else { throw APIError("items") }
        let buffer = NSMutableData()
        var bounds = CGRect(x: 0, y: 0, width: 595, height: 842)
        guard let output = CGDataConsumer(data: buffer as CFMutableData),
              let context = CGContext(consumer: output, mediaBox: &bounds, nil) else {
            throw QuoteProblem("invalid_response", "无法生成 PDF，请稍后再试。")
        }
        let renderer = QuotePageRenderer(context: context, language: form.language)
        do {
            try renderer.draw(form: form, recipient: recipient, record: record, sums: sums, demo: demo)
        } catch {
            context.closePDF()
            throw error
        }
        context.closePDF()
        guard buffer.length > 0 else { throw CocoaError(.fileWriteUnknown) }
        data = buffer as Data
    }
}

private final class QuotePageRenderer {
    private let context: CGContext
    private let language: String
    private let ink = CGColor(red: 0.02, green: 0.14, blue: 0.29, alpha: 1)
    private let blue = CGColor(red: 0.05, green: 0.28, blue: 0.56, alpha: 1)
    private let accent = CGColor(red: 0.74, green: 0.26, blue: 0.03, alpha: 1)
    private let white = CGColor(gray: 1, alpha: 1)
    private let width: CGFloat = 515
    private var y: CGFloat = 0
    private var page = 0
    private var heading = ""
    private var badge = ""

    init(context: CGContext, language: String) {
        self.context = context
        self.language = language
    }

    private func localized(_ zh: String, _ en: String) -> String {
        if language == "en" { return en }
        return language == "both" ? "\(zh) / \(en)" : zh
    }

    private func attributed(_ text: String, _ size: CGFloat, _ color: CGColor, bold: Bool = false) -> NSAttributedString {
        let name = bold ? "HelveticaNeue-Bold" : "HelveticaNeue"
        return NSAttributedString(string: text, attributes: [
            NSAttributedString.Key(kCTFontAttributeName as String): CTFontCreateWithName(name as CFString, size, nil),
            NSAttributedString.Key(kCTForegroundColorAttributeName as String): color
        ])
    }

    private func line(_ value: String, at x: CGFloat, _ baseline: CGFloat, size: CGFloat,
                      color: CGColor, bold: Bool = false, right: Bool = false) {
        let text = attributed(value, size, color, bold: bold)
        let ct = CTLineCreateWithAttributedString(text)
        let dx = right ? CGFloat(CTLineGetTypographicBounds(ct, nil, nil, nil)) : 0
        context.textPosition = CGPoint(x: x - dx, y: baseline)
        CTLineDraw(ct, context)
    }

    private func startPage() {
        if page > 0 { context.endPDFPage() }
        page += 1
        context.beginPDFPage(nil)
        context.textMatrix = .identity
        context.setFillColor(ink)
        context.fill(CGRect(x: 0, y: 764, width: 595, height: 78))
        context.setFillColor(accent)
        context.fill(CGRect(x: 40, y: 764, width: 66, height: 4))
        line(localized("立圣金属", "LISHENG METAL"), at: 40, 810, size: 16, color: white, bold: true)
        line(heading, at: 555, 810, size: 17, color: white, bold: true, right: true)
        line(badge, at: 40, 782, size: 10, color: white, bold: true)
        line("info@cdlishengmetal.com     +86 182 0047 5850", at: 40, 28, size: 9, color: ink)
        line("\(page)", at: 555, 28, size: 10, color: ink, right: true)
        y = 735
    }

    private func space(_ points: CGFloat) {
        if y - points < 47 { startPage() }
    }

    /// Typeset paragraphs one visual line at a time, including long unbroken
    /// identifiers. No fixed-height text box can clip specifications or terms.
    private func block(_ value: String, size: CGFloat = 11, color: CGColor? = nil,
                       bold: Bool = false, inset: CGFloat = 0) {
        let leading = ceil(size * 1.5)
        let normalized = value.replacingOccurrences(of: "\r\n", with: "\n")
            .replacingOccurrences(of: "\r", with: "\n").replacingOccurrences(of: "\t", with: "    ")
        for paragraph in normalized.components(separatedBy: "\n") {
            if paragraph.isEmpty { y -= leading; continue }
            let text = attributed(paragraph, size, color ?? ink, bold: bold)
            let typesetter = CTTypesetterCreateWithAttributedString(text)
            var pos = 0
            while pos < text.length {
                let length = CTTypesetterSuggestLineBreak(typesetter, pos, Double(width - inset))
                let count = length > 0 ? length : (paragraph as NSString).rangeOfComposedCharacterSequence(at: pos).length
                let row = CTTypesetterCreateLine(typesetter, CFRange(location: pos, length: count))
                space(leading)
                context.textPosition = CGPoint(x: 40 + inset, y: y)
                CTLineDraw(row, context)
                pos += count
                y -= leading
            }
        }
    }

    private func separate() {
        context.setFillColor(CGColor(gray: 0.83, alpha: 1))
        context.fill(CGRect(x: 40, y: y, width: width, height: 0.6))
        y -= 18
    }

    private func info(_ zh: String, _ en: String, _ text: String) {
        if !text.isEmpty { block(localized(zh, en) + "   " + text) }
    }

    func draw(form: QuoteForm, recipient: QuoteRecipient, record: QuoteResponse.Record?,
              sums: QuoteBreakdown, demo: Bool) throws {
        heading = localized("报价单", "Quotation")
        let status: String
        switch record?.state {
        case "sent": status = localized("已发出", "Issued")
        case "accepted": status = localized("客户已确认", "Accepted")
        case "declined": status = localized("客户未接受", "Declined")
        case "void": status = localized("已作废", "Void")
        default: status = localized("草稿，未生效", "Draft, not issued")
        }
        badge = [demo ? "演示数据 / DEMO" : "", record?.number ?? "", status, form.currency]
            .filter { !$0.isEmpty }.joined(separator: "    ·    ")
        startPage()
        block(localized("成都立圣金属结构有限公司", "Chengdu Lisheng Metal Structure Co., Ltd."),
              size: 13, color: blue, bold: true)
        block(localized("成都市金牛区二环路西三段 133 号 3 幢 501 室",
                        "Room 501, Building 3, 133 West Section 3, Second Ring Road, Jinniu District, Chengdu, China"),
              size: 10)
        info("统一社会信用代码", "Unified social credit code", "91510106667566627H")
        y -= 10
        info("客户", "Customer", recipient.displayName)
        info("联系方式", "Contact", recipient.contacts.map(\.value).joined(separator: " / "))
        info("项目", "Project", recipient.title)
        info("交货地点", "Delivery location", recipient.location)
        let issued = record?.sent.map { LS.day(Date(timeIntervalSince1970: TimeInterval($0))) } ?? LS.day()
        info("报价日期", "Date", issued)
        info("有效期至", "Valid until", form.validUntil)
        for (i, row) in form.rows.enumerated() {
            if Task.isCancelled {
                context.endPDFPage()
                throw CancellationError()
            }
            space(82)
            separate()
            let product = Catalog.products.first { $0.id == row.productID }
            let label = row.name.isEmpty ? localized(row.displayName, product?.english ?? row.displayName) : row.name
            block("\(i + 1).   " + label, size: 12, color: blue, bold: true)
            if !row.spec.isEmpty { block(row.spec, size: 10, inset: 16) }
            let unit = localized(Catalog.unit(row.unit), row.unit)
            block("\(row.quantity) \(unit)    ×    \(row.price) \(form.currency)    =    \(LS.money(sums.lines[i], form.currency))",
                  inset: 16)
            y -= 6
        }
        space(150)
        separate()
        info("小计", "Subtotal", LS.money(sums.subtotal, form.currency))
        if sums.discount != 0 { info("优惠", "Discount", LS.money(-sums.discount, form.currency)) }
        if sums.freight != 0 { info("运费", "Freight", LS.money(sums.freight, form.currency)) }
        if form.tax == "added" { info("另加税额", "Tax", "\(form.rate)%    " + LS.money(sums.tax, form.currency)) }
        if form.tax == "included" { info("其中税额", "Tax included", "\(form.rate)%    " + LS.money(sums.tax, form.currency)) }
        y -= 5
        block(localized("合计", "Total") + "    " + form.currency + "   " + LS.money(sums.total, form.currency),
              size: 16, color: accent, bold: true)
        y -= 10
        info("供货周期", "Lead time", form.leadTime)
        info("付款方式", "Payment terms", form.payment)
        info("其他约定", "Other terms", form.terms)
        if let state = record?.state, ["sent", "accepted"].contains(state) {
            space(70)
            y -= 32
            block(localized("客户确认", "Accepted by") + "   ____________________     " +
                  localized("日期", "Date") + "   ______________")
        }
        context.endPDFPage()
    }
}
