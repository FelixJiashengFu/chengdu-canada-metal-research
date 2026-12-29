import SwiftUI

#if !LOCAL_CHECKS
@main
struct LishengApp: App {
    @StateObject private var session = AppSession()

    var body: some Scene {
        WindowGroup {
            AppRoot()
                .environmentObject(session)
                .environment(\.locale, Locale(identifier: "zh_CN"))
                .environment(\.timeZone, LS.zone)
                #if os(iOS) && DEBUG
                .preferredColorScheme(ProcessInfo.processInfo.arguments.contains("-LishengTestDark") ? .dark : nil)
                #endif
                #if os(macOS)
                .frame(minWidth: 465, minHeight: 585)
                #endif
        }
        #if os(macOS)
        .defaultSize(width: 650, height: 710)
        .windowResizability(.contentMinSize)
        .commands { CommandGroup(replacing: .newItem) {} }
        #endif
    }
}
#endif

struct AppRoot: View {
    @EnvironmentObject private var session: AppSession
    @Environment(\.scenePhase) private var scene

    var body: some View {
        ZStack {
            if let user = session.user {
                WorkTabs(user: user)
                    .id(session.identity)
                    .privacySensitive()
            } else {
                SignInView()
            }
            #if os(iOS)
            if scene != .active {
                Color.lsNavy.ignoresSafeArea()
                    .overlay(BrandMark().frame(width: 68, height: 60))
                    .accessibilityHidden(true)
            }
            #endif
        }
        .tint(.accentColor)
        #if os(iOS)
        .background(PrivacyCover())
        .onChange(of: scene) { previous, next in
            if previous == .background || next == .background { wasInBackground = true }
            if next == .active, wasInBackground {
                wasInBackground = false
                Task { await session.verifyOnReturn() }
            }
        }
        #endif
    }
    #if os(iOS)
    @State private var wasInBackground = false
    #endif
}

#if os(iOS)
import UIKit

/// A root SwiftUI overlay sits underneath presented sheets. Cover the whole app
/// window before UIKit takes a snapshot, including a sheet with an invitation.
private struct PrivacyCover: UIViewRepresentable {
    func makeUIView(context: Context) -> Observer { Observer() }
    func updateUIView(_ uiView: Observer, context: Context) {}

    final class Observer: UIView {
        private let maskViewForSnapshot = UIView()

        override func didMoveToWindow() {
            super.didMoveToWindow()
            NotificationCenter.default.removeObserver(self)
            maskViewForSnapshot.removeFromSuperview()
            guard let scene = window?.windowScene else { return }
            NotificationCenter.default.addObserver(self,selector:#selector(cover),
                name:UIScene.willDeactivateNotification,object:scene)
            NotificationCenter.default.addObserver(self,selector:#selector(cover),
                name:UIScene.didEnterBackgroundNotification,object:scene)
            NotificationCenter.default.addObserver(self,selector:#selector(reveal),
                name:UIScene.didActivateNotification,object:scene)
        }
        @objc private func cover() {
            guard let window else { return }
            maskViewForSnapshot.frame = window.bounds
            maskViewForSnapshot.autoresizingMask = [.flexibleWidth,.flexibleHeight]
            maskViewForSnapshot.backgroundColor = UIColor(Color.lsNavy)
            maskViewForSnapshot.isUserInteractionEnabled = false
            maskViewForSnapshot.accessibilityElementsHidden = true
            window.addSubview(maskViewForSnapshot)
        }
        @objc private func reveal() { maskViewForSnapshot.removeFromSuperview() }
    }
}
#endif

enum Workspace: String, Hashable {
    case dashboard, inbox, deals, attendance, account
}

struct WorkTabs: View {
    @EnvironmentObject var session: AppSession
    let user: Member
    @State private var selection: Workspace

    init(user: Member) {
        self.user = user
        _selection = State(initialValue: user.attendanceOnly ? .attendance : .dashboard)
    }

    var body: some View {
        VStack(spacing: 0) {
            if session.isDemo { DemoRibbon(role: user.demoRole) }
            TabView(selection: $selection) {
                if !user.attendanceOnly {
                    NavigationStack { DashboardView(user: user) }
                        .tabItem { Label("工作台",systemImage:"rectangle.grid.2x2.fill") }
                        .tag(Workspace.dashboard)
                    NavigationStack { InboxView() }
                        .tabItem { Label("询价",systemImage:"tray.full.fill") }
                        .tag(Workspace.inbox)
                    NavigationStack { DealsView() }
                        .tabItem { Label("业务单",systemImage:"doc.text.fill") }
                        .tag(Workspace.deals)
                }
                NavigationStack { AttendanceView() }
                    .tabItem { Label("打卡",systemImage:"clock.fill") }
                    .tag(Workspace.attendance)
                NavigationStack { AccountView(user:user) }
                    .tabItem { Label("我的",systemImage:"person.crop.circle") }
                    .tag(Workspace.account)
            }
        }
    }
}
