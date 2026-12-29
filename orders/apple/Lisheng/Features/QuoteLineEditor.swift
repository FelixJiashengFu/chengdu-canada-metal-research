import SwiftUI

@MainActor
struct QuoteLineEditor: View {
    @Environment(\.dismiss) private var dismiss
    private let original: QuoteLine
    private let currency: String
    private let prices: [String: String]
    private let existing: Bool
    private let save: (QuoteLine?) -> Void
    @State private var line: QuoteLine
    @State private var warning: String?
    @State private var removing = false
    @State private var closing = false

    init(line: QuoteLine, currency: String, prices: [String: String],
         existing: Bool, save: @escaping (QuoteLine?) -> Void) {
        original = line
        self.currency = currency
        self.prices = currency == "CNY" ? prices : [:]
        self.existing = existing
        self.save = save
        _line = State(initialValue: line)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("产品或服务") {
                    Picker("产品目录", selection: Binding(
                        get: { line.productID },
                        set: { line.choose($0, prices: prices) }
                    )) {
                        Text("自定义").tag("")
                        ForEach(Catalog.products) { item in
                            Text("\(item.id) · \(item.name)").tag(item.id)
                        }
                    }
                    .pickerStyle(.menu)
                    if line.productID.isEmpty {
                        TextField("名称", text: $line.name)
                    } else {
                        Text(line.displayName).font(.headline)
                    }
                    TextField("规格、材质或尺寸", text: $line.spec, axis: .vertical).lineLimit(1...4)
                }
                Section {
                    LabeledContent("数量") {
                        TextField("最多 6 位小数", text: $line.quantity)
                            .quoteNumberKeyboard().multilineTextAlignment(.trailing)
                    }
                    Picker("计量单位", selection: $line.unit) {
                        ForEach(Catalog.units.keys.sorted(), id: \.self) { key in
                            Text("\(Catalog.unit(key)) · \(key)").tag(key)
                        }
                    }
                    LabeledContent("单价 \(currency)") {
                        TextField("最多 4 位小数", text: Binding(
                            get: { line.price },
                            set: { line.price = $0; line.suggested = false }
                        )).quoteNumberKeyboard().multilineTextAlignment(.trailing)
                    }
                    if let reference = prices[line.productID], !reference.isEmpty {
                        Button("带入参考单价 ¥\(reference)") {
                            line.price = reference
                            line.suggested = true
                        }
                    }
                    LabeledContent("行金额", value: line.amount.map { LS.money($0, currency) } ?? "待补全")
                        .font(.headline.monospacedDigit())
                } footer: {
                    Text("使用小数点输入，不加千分位。行金额按分四舍五入。")
                }
                if let warning {
                    Label(warning, systemImage: "exclamationmark.triangle")
                        .foregroundStyle(.orange)
                }
                if existing {
                    Button("删除这一行", role: .destructive) { removing = true }
                }
            }
            .formStyle(.grouped)
            .scrollDismissesKeyboard(.interactively)
            .navigationTitle(existing ? "修改明细" : "添加明细")
            .lsInlineTitle()
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") {
                        if line != original { closing = true } else { dismiss() }
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("完成") {
                        do {
                            try line.validate()
                            save(line)
                            dismiss()
                        } catch { warning = error.localizedDescription }
                    }
                }
            }
            .alert("删除这项明细？", isPresented: $removing) {
                Button("取消", role: .cancel) {}
                Button("删除", role: .destructive) { save(nil); dismiss() }
            } message: { Text(original.displayName) }
            .alert("放弃本行修改？", isPresented: $closing) {
                Button("继续编辑", role: .cancel) {}
                Button("放弃", role: .destructive) { dismiss() }
            }
        }
        .interactiveDismissDisabled(line != original)
        #if os(macOS)
        .frame(minWidth: 460, minHeight: 520)
        #endif
    }
}
