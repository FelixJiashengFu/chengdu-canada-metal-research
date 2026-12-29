import SwiftUI
#if os(iOS)
import UIKit
#elseif os(macOS)
import AppKit
#endif

struct SalesPage<Item: Identifiable> {
    let rows: [Item]
    let next: SalesCursor?
}

private struct SalesListKey: Hashable {
    let filter: SalesFilter
    let revision: Int
}

@MainActor
struct SalesCollection<Item: Identifiable, Controls: View, Row: View>: View {
    let filter: SalesFilter
    let emptyText: String
    let load: (SalesCursor?) async throws -> SalesPage<Item>
    @ViewBuilder let controls: () -> Controls
    @ViewBuilder let row: (Item) -> Row
    @EnvironmentObject private var session: AppSession
    @State private var account: UUID?
    @State private var visible = false

    @State private var items: [Item] = []
    @State private var next: SalesCursor?
    @State private var pages = 0
    @State private var loaded: SalesListKey?
    @State private var token = UUID()
    @State private var loading = false
    @State private var message: String?
    @State private var failedAppend = false

    private var key: SalesListKey { SalesListKey(filter: filter, revision: session.revision) }
    private var matching: Bool { account == session.identity && loaded?.filter == filter }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 12) {
                controls()
                if let warning = filter.warning {
                    Label(warning, systemImage: "text.magnifyingglass").foregroundStyle(.secondary)
                } else {
                    if let message {
                        SalesErrorPanel(message: message) {
                            Task { await fetch(append: failedAppend) }
                        }
                    }
                    if matching {
                        ForEach(items, content: row)
                        if items.isEmpty && next == nil && !loading && message == nil {
                            ContentUnavailableView(emptyText, systemImage: "tray")
                                .frame(maxWidth: .infinity)
                        }
                    }
                    if loading || (!matching && message == nil) {
                        ProgressView("加载中").frame(maxWidth: .infinity).padding()
                    } else if matching && next != nil && message == nil {
                        Button {
                            Task { await fetch(append: true) }
                        } label: {
                            Label(items.isEmpty ? "本页没有匹配，继续查找" : "载入更多",
                                  systemImage: "arrow.down.circle")
                                .frame(maxWidth: .infinity, minHeight: 44)
                        }
                    }
                }
            }
            .lsReader()
        }
        .background(Color.lsCanvas)
        .scrollDismissesKeyboard(.interactively)
        .refreshable { await fetch() }
        .task(id: key) {
            if account == nil { account = session.identity }
            visible = true
            if loaded != key { await fetch(debounce: !filter.text.isEmpty) }
        }
        .onDisappear { visible = false; token = UUID(); loading = false }
    }

    private func fetch(append: Bool = false, debounce: Bool = false) async {
        guard visible, filter.warning == nil, account == session.identity, session.user?.attendanceOnly == false else { return }
        if append && (loading || !matching || next == nil) { return }
        // A write can finish while this page is in flight. Never stamp an older
        // response with the revision that resulted from the later write.
        let requestedKey = key
        let request = UUID()
        token = request
        loading = true
        message = nil
        defer { if token == request { loading = false } }
        do {
            if debounce { try await Task.sleep(for: .milliseconds(300)) }
            // Keep the user's position after editing a record on a later page.
            let count = append || !matching ? 1 : max(pages, 1)
            var values = append ? items : []
            var seen = Set(values.map(\.id))
            var cursor = append ? next : nil
            var pageCount = append ? pages : 0
            for _ in 0..<count {
                try Task.checkCancellation()
                guard request == token, account == session.identity else { return }
                let page = try await load(cursor)
                guard request == token, account == session.identity, !Task.isCancelled else { return }
                values.append(contentsOf: page.rows.filter { seen.insert($0.id).inserted })
                pageCount += 1
                if page.next == cursor || page.next == nil { cursor = nil; break }
                cursor = page.next
            }
            items = values
            next = cursor
            loaded = requestedKey
            pages = pageCount
        } catch {
            guard request == token, account == session.identity, !Task.isCancelled else { return }
            failedAppend = append
            message = error.localizedDescription
        }
    }
}

struct SalesErrorPanel: View {
    let message: String
    var retry: (() -> Void)? = nil

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Label(message, systemImage: "exclamationmark.triangle")
                .foregroundStyle(.primary).fixedSize(horizontal: false, vertical: true)
            if let retry { Button("重新载入", action: retry).buttonStyle(.bordered) }
        }
        .font(.callout)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .background(Color.lsOrange.opacity(0.12), in: RoundedRectangle(cornerRadius: 14))
        .accessibilityElement(children: .contain)
    }
}

struct SalesBadge: View {
    let title: String
    var color: Color = .lsBlue

    init(_ title: String, color: Color = .lsBlue) {
        self.title = title
        self.color = color
    }

    var body: some View {
        Text(title).font(.caption.weight(.semibold))
            .lineLimit(2).fixedSize(horizontal: true, vertical: true)
            .padding(.horizontal, 9).padding(.vertical, 5)
            .background(color.opacity(0.15), in: Capsule())
    }
}

struct SalesCard<Content: View>: View {
    let title: String
    let icon: String
    @ViewBuilder let content: () -> Content

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Label(title, systemImage: icon)
                .font(.headline).accessibilityAddTraits(.isHeader)
            content()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .lsCard()
    }
}

struct SalesField: View {
    let label: String
    let value: String

    init(_ label: String, _ value: String?) {
        self.label = label
        self.value = value ?? ""
    }

    var body: some View {
        if !value.isEmpty {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline) {
                    Text(label).foregroundStyle(.secondary)
                    Spacer(minLength: 12)
                    Text(value).textSelection(.enabled)
                }.fixedSize(horizontal: true, vertical: false)
                VStack(alignment: .leading, spacing: 4) {
                    Text(label).font(.caption).foregroundStyle(.secondary)
                    Text(value).textSelection(.enabled)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .font(.callout)
        }
    }
}

struct SalesProductRows: View {
    let lines: [SalesLine]

    var body: some View {
        ForEach(lines.indices, id: \.self) { index in
            let item = lines[index]
            VStack(alignment: .leading, spacing: 5) {
                if index > 0 { Divider().padding(.bottom, 6) }
                Text(item.name?.isEmpty == false ? item.name ?? "" : Catalog.name(item.id ?? ""))
                    .font(.body.weight(.semibold))
                if let spec = item.spec, !spec.isEmpty {
                    Text(spec).font(.callout).foregroundStyle(.secondary).textSelection(.enabled)
                }
                let amount = item.quantity?.isEmpty == false ? item.quantity ?? "" : "待定"
                Text([item.id ?? "", "\(amount) \(Catalog.unit(item.unit))"].filter { !$0.isEmpty }.joined(separator: " · "))
                    .font(.subheadline.monospacedDigit()).foregroundStyle(.secondary)
            }
        }
    }
}

struct SalesContactRow: View {
    let contact: SalesContact
    @EnvironmentObject private var session: AppSession
    @State private var copied = false

    private var label: String {
        ["phone": "电话", "wechat": "微信", "email": "邮箱"][contact.method] ?? "联系信息"
    }

    private var destination: URL? {
        guard !session.isDemo else { return nil }
        var components = URLComponents()
        if contact.method == "phone" {
            let digits = contact.value.filter { "0123456789".contains($0) }
            guard !digits.isEmpty else { return nil }
            components.scheme = "tel"
            components.path = (contact.value.hasPrefix("+") ? "+" : "") + digits
        } else if contact.method == "email" {
            components.scheme = "mailto"
            components.path = contact.value
        } else { return nil }
        return components.url
    }

    var body: some View {
        if !contact.value.isEmpty {
            HStack(spacing: 10) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(label).font(.caption).foregroundStyle(.secondary)
                    Text(contact.value).textSelection(.enabled).font(.callout)
                }
                Spacer(minLength: 4)
                if let destination {
                    Link(destination: destination) {
                        Image(systemName: contact.method == "phone" ? "phone.fill" : "envelope.fill")
                            .frame(minWidth: 44, minHeight: 44)
                    }
                    .accessibilityLabel(contact.method == "phone" ? "拨打电话" : "撰写邮件")
                }
                Button {
                    #if os(iOS)
                    UIPasteboard.general.setItems([["public.utf8-plain-text": contact.value]],
                        options: [.localOnly: true, .expirationDate: Date().addingTimeInterval(120)])
                    #elseif os(macOS)
                    NSPasteboard.general.clearContents()
                    NSPasteboard.general.setString(contact.value, forType: .string)
                    #endif
                    copied = true
                } label: {
                    Image(systemName: copied ? "checkmark" : "doc.on.doc")
                        .frame(minWidth: 44, minHeight: 44)
                }
                .buttonStyle(.borderless)
                .accessibilityLabel(copied ? "已复制\(label)" : "复制\(label)")
                .task(id: copied) {
                    guard copied else { return }
                    try? await Task.sleep(for: .seconds(2))
                    copied = false
                }
            }
        }
    }
}

struct SalesRestricted: View {
    var body: some View {
        ContentUnavailableView("需要业务账号", systemImage: "person.crop.circle.badge.exclamationmark",
                               description: Text("请使用负责人或业务同事账号登录。"))
    }
}
