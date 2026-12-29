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
                #if os(macOS)
                .frame(minWidth: 390, minHeight: 600)
                #endif
        }
        #if os(macOS)
        .defaultSize(width: 550, height: 830)
        .windowResizability(.contentMinSize)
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
    }
}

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
            if session.isDemo { DemoRibbon(employee: user.attendanceOnly) }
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
