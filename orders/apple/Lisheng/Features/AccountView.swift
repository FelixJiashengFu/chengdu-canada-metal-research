import SwiftUI

struct AccountView: View {
    @EnvironmentObject private var session:AppSession
    let user:Member
    @State private var confirming=false
    @State private var privacy=false
    var body: some View {
        List {
            Section {
                HStack(spacing:14) {
                    Image(systemName:user.attendanceOnly ? "clock.badge.checkmark" : "person.fill")
                        .font(.title2).frame(width:48,height:48).foregroundStyle(.white)
                        .background(Color.lsBlue,in:Circle())
                    VStack(alignment:.leading,spacing:4) {
                        Text(user.name).font(.headline)
                        Text(user.roleLabel+" · "+(session.isDemo ? "本机演示":"立圣金属"))
                            .font(.subheadline).foregroundStyle(.secondary)
                    }
                }
                .padding(.vertical,6)
                if let message=session.loginMessage {
                    Text(message).font(.footnote).foregroundStyle(.secondary)
                }
            }
            if !user.attendanceOnly {
                Section("业务") {
                    NavigationLink { CustomerListView() } label: { Label("客户档案",systemImage:"person.2.fill") }
                        .accessibilityIdentifier("account.customers")
                    NavigationLink { PerformanceView() } label: { Label("经营统计",systemImage:"chart.bar.fill") }
                }
            }
            if user.isOwner {
                Section("管理") {
                    NavigationLink { TeamView() } label: { Label("员工与权限",systemImage:"person.badge.plus") }
                        .accessibilityIdentifier("account.team")
                    if !session.isDemo {
                        Link(destination:Console.view("settings/access")) {
                            Label("账号维护与高级设置",systemImage:"safari")
                        }
                    }
                }
            }
            Section {
                NavigationLink { DataUseView() } label: { Label("数据和定位说明",systemImage:"hand.raised.fill") }
                if !session.isDemo {
                    Link(destination:Console.help) { Label("使用指南",systemImage:"book") }
                    Link(destination:Console.home) { Label("打开网页版",systemImage:"arrow.up.right.square") }
                }
                HStack {
                    Text("版本")
                    Spacer()
                    let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0"
                    let build = Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "本机"
                    Text(version+" ("+build+")").foregroundStyle(.secondary)
                }
            } footer: {
                Text(session.isDemo ? "演示内容只在本次使用中保留。退出后清空。" : "网页版需单独登录。所有业务日期按成都时间显示。")
            }
            Section {
                Button(session.isDemo ? "退出演示":"退出登录",role:.destructive) { confirming=true }
                    .accessibilityIdentifier("account.logout")
            }
        }
        .navigationTitle("我的")
        .confirmationDialog(session.isDemo ? "退出后将清空演示数据" : "同时移除本机保存的快捷登录方式",isPresented:$confirming,titleVisibility:.visible) {
            Button("确认退出",role:.destructive) { session.signOut() }.accessibilityIdentifier("account.confirmLogout")
        }
    }
}

private struct DataUseView: View {
    var body: some View {
        List {
            Section("上班与下班") {
                Text("只在你主动打卡时请求一次位置，负责人在现场设置地点时也可主动获取一次。应用不在后台持续定位。")
                Text("正式打卡时，服务器用经纬度和定位误差核验范围。考勤记录保留人员、时间、打卡点名称、距离及误差，不保存员工本次的原始坐标。负责人设置的地点中心坐标会保存。")
                Text("位置不准确、拒绝授权或断网时不会补交记录。没有收到明确回执时，请先刷新核实。")
            }
            Section("账号和业务资料") {
                Text("使用公司开通的个人账号。登录会话保留在当前应用内，退出后清空。启用快捷登录时，个人登录码由本机钥匙串保护，生物识别由系统处理。")
                Text("导出的报价文件和考勤表会离开应用，请只保存到公司允许的位置。请勿将员工开通链接、联系方式或真实订单附在测试反馈中。")
            }
            Section("需要更正或删除资料") {
                Text("请联系公司负责人核对账号、权限及更正请求。")
                Text("info@cdlishengmetal.com").textSelection(.enabled)
            }
        }
        .navigationTitle("数据和定位说明").lsInlineTitle()
    }
}

private struct TeamView: View {
    @EnvironmentObject var session:AppSession
    @State private var people:[Member]=[]
    @State private var adding=false
    @State private var message:String?
    @State private var busy=false
    var body: some View {
        List {
            if session.user?.isOwner==true {
                if session.isDemo { Text("演示环境仅展示角色，不会生成员工邀请。").font(.footnote) }
                else { Button("新建员工邀请",systemImage:"person.badge.plus"){adding=true}.disabled(busy) }
                if let message {ErrorPanel(message:message) {Task{await refresh()}}}
                if busy && people.isEmpty {ProgressView("载入员工")}
                Section("员工名录") {
                    ForEach(people) { member in
                        HStack {
                            VStack(alignment:.leading) {
                                Text(member.name).font(.headline)
                                Text(member.roleLabel).font(.footnote).foregroundStyle(.secondary)
                            }
                            Spacer()
                            if !member.active {Text("已停用").font(.footnote)}
                            else if !member.joined { Text("待开通").font(.footnote).foregroundStyle(.secondary) }
                        }
                    }
                }
                Section {
                    Text("仅需上下班打卡的员工，请选择打卡员工。业务同事还可处理客户、报价及收款。")
                    if !session.isDemo {
                        Text("员工可在登录页粘贴个人链接开通，先保存登录码。需要重发时请前往网页版账号维护。")
                    }
                }.font(.footnote).foregroundStyle(.secondary)
            }
        }
        .navigationTitle("员工与权限").lsInlineTitle()
        .task { await refresh() }.refreshable { await refresh() }
        .sheet(isPresented:$adding,onDismiss:{Task{await refresh()}}) { EmployeeInviteView() }
    }
    private func refresh() async {
        guard !busy,session.user?.isOwner==true else{return}
        busy=true;defer{busy=false}
        do {
            let response:MembersResponse=try await session.request("members")
            people=response.members;message=nil
        } catch is CancellationError {} catch { message=error.localizedDescription }
    }
}

private struct EmployeeInviteView: View {
    struct Invitation: Decodable {
        let ticket: String
        let expires: Int

        var link: URL? {
            let address = Console.home.absoluteString + "#join=" + ticket
            guard EmployeeInvitation(address) != nil else { return nil }
            return URL(string: address)
        }
    }

    @EnvironmentObject private var session: AppSession
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var clockOnly = true
    @State private var confirm = false
    @State private var sending = false
    @State private var issued: Invitation?
    @State private var message: String?
    @State private var unsure = false

    private var fullName: String { name.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var role: String { clockOnly ? "打卡员工" : "业务同事" }
    private var confirmation: String { "为\(fullName)开通\(role)权限？" }
    private var canCreate: Bool {
        !fullName.isEmpty && fullName.utf16.count <= 30 && !unsure && !sending && issued == nil
    }

    var body: some View {
        NavigationStack {
            form
                .disabled(sending)
                .navigationTitle("邀请员工")
                .lsInlineTitle()
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("关闭") { dismiss() }.disabled(sending)
                    }
                }
                .confirmationDialog(confirmation, isPresented: $confirm, titleVisibility: .visible) {
                    Button("确认生成") { Task { await create() } }
                    Button("取消", role: .cancel) {}
                }
        }
        .interactiveDismissDisabled(sending || issued != nil)
        .frame(minWidth: 300, minHeight: 360)
    }

    private var form: some View {
        Form {
            if let issued {
                sharedInvitation(issued)
            } else {
                employeeFields
                if let message { Text(message).foregroundStyle(.red) }
                Button("生成开通链接") { confirm = true }
                    .disabled(!canCreate)
            }
        }
        .formStyle(.grouped)
    }

    private var employeeFields: some View {
        Section("新员工") {
            TextField("员工姓名", text: $name)
            if fullName.utf16.count > 30 {
                Text("姓名最多 30 个字符。").font(.footnote).foregroundStyle(.red)
            }
            Picker("权限", selection: $clockOnly) {
                Text("打卡员工").tag(true)
                Text("业务同事").tag(false)
            }
            Text(clockOnly ? "仅限个人打卡、查看本人记录。" : "可查看客户与业务单、处理询价、报价和登记收款。")
                .font(.footnote)
                .foregroundStyle(.secondary)
        }
    }

    private func sharedInvitation(_ invitation: Invitation) -> some View {
        Section("个人开通链接") {
            Text("\(fullName) · \(role)").font(.headline)
            if let link = invitation.link {
                Text("仅发送给本人，失效时间 \(LS.stamp(invitation.expires))（成都时间）。")
                ShareLink(item: link) {
                    Label("分享个人开通链接", systemImage: "square.and.arrow.up")
                }
            } else {
                Text("未收到可用的个人链接。请关闭窗口，在网页版核对员工名录。")
            }
        }
    }

    private func create() async {
        guard canCreate, !session.isDemo, session.user?.isOwner == true else { return }
        sending = true
        defer { sending = false }
        let body: [String:Any] = ["name":fullName, "attendanceOnly":clockOnly]
        do {
            issued = try await session.request("invite",body)
        } catch let error as APIError where error.code == "no_answer" {
            unsure = true
            message = "未收到确认。请关闭窗口刷新名录，在网页版核对已创建账号，避免重复邀请。"
        } catch {
            message = error.localizedDescription
        }
    }
}
