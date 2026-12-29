import SwiftUI

extension Color {
    static let lsNavy = Color(red: 0.018, green: 0.13, blue: 0.284)
    static let lsBlue = Color(red: 0.055, green: 0.334, blue: 0.655)
    static let lsOrange = Color(red: 0.78, green: 0.28, blue: 0.035)
    static let lsGreen = Color(red: 0.04, green: 0.47, blue: 0.32)

    #if os(iOS)
    static let lsSurface = Color(uiColor: .secondarySystemGroupedBackground)
    static let lsCanvas = Color(uiColor: .systemGroupedBackground)
    #else
    static let lsSurface = Color(nsColor: NSColor(name:nil) { appearance in
        appearance.bestMatch(from:[.aqua,.darkAqua]) == .darkAqua ?
            NSColor(srgbRed:0.18,green:0.19,blue:0.21,alpha:1) : .white
    })
    static let lsCanvas = Color(nsColor: .windowBackgroundColor)
    #endif
}

extension View {
    func lsCard() -> some View {
        padding(16)
            .background(Color.lsSurface, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(.primary.opacity(0.065), lineWidth: 0.8))
    }

    func lsInlineTitle() -> some View {
        #if os(iOS)
        navigationBarTitleDisplayMode(.inline)
        #else
        self
        #endif
    }

    func lsReader() -> some View {
        frame(maxWidth: 820, alignment: .leading)
            .frame(maxWidth: .infinity)
            .padding(.horizontal, 16)
            .padding(.vertical, 14)
    }
}

/// On a landscape phone, keep the primary action beside its context. Retain the
/// original view identity and use a single column for narrow windows and large type.
struct LandscapeCards<First: View, Second: View>: View {
    let firstShare: CGFloat
    @ViewBuilder let first: () -> First
    @ViewBuilder let second: () -> Second
    @State private var width: CGFloat = 0
    @Environment(\.dynamicTypeSize) private var typeSize
    #if os(iOS)
    @Environment(\.verticalSizeClass) private var heightClass
    #endif

    private var sideBySide: Bool {
        #if os(iOS)
        heightClass == .compact && width >= 550 && typeSize <= .xLarge
        #else
        false
        #endif
    }

    var body: some View {
        let layout = sideBySide ? AnyLayout(HStackLayout(alignment:.top,spacing:12)) :
            AnyLayout(VStackLayout(alignment:.leading,spacing:16))
        layout {
            first().frame(width:sideBySide ? (width - 12) * firstShare : nil)
            second().frame(maxWidth:.infinity,alignment:.leading)
        }
        .frame(maxWidth:.infinity,alignment:.leading)
        .onGeometryChange(for:CGFloat.self) { $0.size.width } action: { width=$0 }
    }
}

struct LSPrimaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .frame(maxWidth: .infinity, minHeight: 50)
            .foregroundStyle(.white)
            .background(Color.lsBlue, in: RoundedRectangle(cornerRadius: 13, style: .continuous))
            .opacity(enabled ? (configuration.isPressed ? 0.76 : 1) : 0.52)
            .contentShape(Rectangle())
    }
}

struct BrandMark: View {
    var body: some View {
        Canvas { context, size in
            var canvas = context
            canvas.scaleBy(x: size.width / 60, y: size.height / 54)
            func draw(_ points: [(Double,Double)], _ color: Color) {
                var path = Path()
                for (index, point) in points.enumerated() {
                    let vertex = CGPoint(x: point.0, y: point.1)
                    if index == 0 { path.move(to: vertex) } else { path.addLine(to: vertex) }
                }
                path.closeSubpath()
                canvas.fill(path, with: .color(color))
            }
            draw([(2,40),(19,4),(30,4),(14,38),(32,38),(27,49),(2,49)],Color(red:1,green:0.55,blue:0.21))
            draw([(34,4),(58,4),(52.9,15),(37.3,15),(34.4,21),(50.2,21),(37.2,49),(31,49),(35.8,38.4),(39,31.4),(19.6,31.4)], .white)
        }
        .aspectRatio(60/54, contentMode: .fit)
        .accessibilityHidden(true)
    }
}

/// Facade mullions on the brand header. They stay decorative, never hiding the text.
struct BrandSurface: View {
    var body: some View {
        LinearGradient(colors: [.lsNavy, Color(red: 0.035,green: 0.245,blue: 0.48)], startPoint: .topLeading, endPoint: .bottomTrailing)
            .overlay(alignment: .trailing) {
                Canvas { context, size in
                    let h = size.height
                    let w = size.width
                    for i in 0..<9 {
                        let t = CGFloat(i) / 8
                        let x = w * (0.40 + 0.70*t)
                        let end = w * (0.31 + 0.76*t)
                        let y = h * (0.72 - 0.70*t)
                        let p = Path { path in
                            path.move(to: CGPoint(x:x,y:y))
                            path.addLine(to: CGPoint(x:end,y:h+8))
                        }
                        context.stroke(p, with: .color(.white.opacity(0.04 + 0.1*t)), lineWidth: i == 5 ? 3.5 : 1)
                    }
                    for j in 0..<4 {
                        let t = CGFloat(j) / 4
                        let p = Path { path in
                            path.move(to: CGPoint(x:w*(0.40 - 0.09*t),y:h*(0.72 + 0.28*t)))
                            path.addLine(to: CGPoint(x:w*(1.10 - 0.03*t),y:h*(0.02 + 0.98*t)))
                        }
                        context.stroke(p,with:.color(.white.opacity(0.13)),lineWidth:j == 0 ? 2 : 0.8)
                    }
                }
                .accessibilityHidden(true)
            }
    }
}

struct ErrorPanel: View {
    let message: String
    let retry: () -> Void
    var body: some View {
        VStack(alignment:.leading, spacing: 12) {
            Label(message, systemImage: "exclamationmark.triangle").font(.subheadline)
            Button("重新载入", action:retry).buttonStyle(.bordered)
        }.frame(maxWidth:.infinity,alignment:.leading).lsCard()
    }
}

struct DemoRibbon: View {
    let role: DemoRole
    var body: some View {
        HStack(spacing: 7) {
            Image(systemName:"square.stack.3d.up")
            Text(role.label).fontWeight(.semibold)
            Text("· 仅使用本机样例")
            Spacer()
        }
        .font(.footnote)
        .padding(.horizontal,18)
        .padding(.vertical,7)
        .background(Color.lsOrange.opacity(0.10))
        .accessibilityElement(children:.combine)
    }
}
