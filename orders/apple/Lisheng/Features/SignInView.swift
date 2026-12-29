import SwiftUI
#if os(iOS)
import UIKit
#endif

struct SignInView: View {
    @EnvironmentObject private var session: AppSession
    @State private var code = ""
    @State private var remember = false
    @State private var usingDevice = false
    @State private var stored = false
    @State private var showHelp = false
    @FocusState private var editing: Bool

    private var waiting: Bool { session.signingIn || usingDevice }
    var body: some View {
        GeometryReader { geometry in
            ScrollView {
                VStack(alignment:.leading,spacing:20) {
                    HStack(alignment:.center,spacing:14) {
                        BrandMark().frame(width:59,height:53)
                        VStack(alignment:.leading,spacing:3) {
                            Text("立圣金属").font(.title.bold()).tracking(2)
                            Text("LISHENG METAL").font(.caption.bold()).tracking(1.6).opacity(0.9)
                        }
                    }
                    .foregroundStyle(.white)
                    .padding(.horizontal, 12)
                    .padding(.top,25)
                    .padding(.bottom,6)
                    #if os(macOS)
                    VStack(alignment:.leading,spacing:14) {
                        Text("立圣业务系统").font(.title2.bold())
                        Text("Mac 离线演示版").font(.headline).foregroundStyle(.secondary)
                        Divider()
                        Label("负责人可查看询价，转为业务单，制作报价并管理打卡点。",systemImage:"briefcase.fill")
                        Label("员工可用模拟地点打卡，查看个人上下班记录。",systemImage:"clock.fill")
                        Text("从“我的”退出演示，可清空样例并切换角色。")
                            .font(.callout).foregroundStyle(.secondary)
                    }
                    .frame(maxWidth:.infinity,alignment:.leading).padding(6).lsCard()
                    #else
                    VStack(alignment:.leading,spacing:18) {
                        VStack(alignment:.leading,spacing:6) {
                            Text("登录业务系统").font(.title2.bold())
                            Text("请使用本人开通账号时保存的登录码。")
                                .font(.subheadline).foregroundStyle(.secondary)
                        }
                        #if os(iOS)
                        if stored {
                            Button {
                                usingDevice = true
                                Task {
                                    defer { usingDevice = false }
                                    do {
                                        let value = try await DeviceLogin.unlock()
                                        await session.login(code:value)
                                    } catch {
                                        session.loginMessage = "未完成设备验证，仍可使用登录码。"
                                    }
                                }
                            } label: {
                                Label("使用面容或指纹登录",systemImage:"faceid").frame(maxWidth:.infinity)
                            }
                            .buttonStyle(.bordered).controlSize(.large)
                            .accessibilityIdentifier("deviceLogin")
                        }
                        #endif
                        VStack(alignment:.leading,spacing:9) {
                            Text("个人登录码").font(.subheadline.weight(.semibold))
                            HStack {
                                Image(systemName:"key.fill").foregroundStyle(.secondary)
                                SecureField("输入或粘贴登录码",text:$code)
                                    .textFieldStyle(.plain)
                                    .autocorrectionDisabled()
                                    .focused($editing)
                                    .onSubmit(authenticate)
                                    .accessibilityIdentifier("loginCode")
                                    #if os(iOS)
                                    .textInputAutocapitalization(.never)
                                    .textContentType(.password)
                                    .submitLabel(.go)
                                    #endif
                                if !code.isEmpty {
                                    Button { code = "" } label: { Image(systemName:"xmark.circle.fill").padding(6) }
                                        .buttonStyle(.plain).accessibilityLabel("清除登录码")
                                }
                            }
                            .padding(.horizontal,14).frame(minHeight:50)
                            .background(Color.lsCanvas,in: RoundedRectangle(cornerRadius:12))
                            .overlay(RoundedRectangle(cornerRadius:12).stroke(editing ? Color.accentColor : .secondary.opacity(0.25)))
                            #if os(iOS)
                            if DeviceLogin.supported {
                                Toggle("在此设备启用面容或指纹登录", isOn:$remember)
                                    .font(.footnote)
                                if remember {
                                    Text("仅在个人设备开启。登录码保存在本机钥匙串，退出后清除。")
                                        .font(.caption).foregroundStyle(.secondary)
                                }
                            }
                            #endif
                        }
                        if let message = session.loginMessage {
                            Label(message,systemImage:"info.circle").font(.footnote).foregroundStyle(.primary)
                        }
                        Button(action: authenticate) {
                            if waiting { ProgressView().tint(.white) }
                            else { Text("登录") }
                        }
                        .buttonStyle(LSPrimaryButtonStyle())
                        .accessibilityIdentifier("signIn")
                        .disabled(code.isEmpty || waiting)
                        Button("首次开通或忘记登录码",systemImage:"questionmark.circle") { editing=false;showHelp = true }
                            .accessibilityIdentifier("account.help")
                            .font(.subheadline).buttonStyle(.plain).foregroundStyle(Color.accentColor)
                            .frame(minHeight:36)
                    }
                    .padding(6).lsCard()
                    .shadow(color:Color.lsNavy.opacity(0.08),radius:14,y:6)
                    #endif
                    VStack(alignment:.leading,spacing:12) {
                        Text("试用演示").font(.headline)
                        Text("使用虚构订单与模拟地点，不会提交到公司系统。")
                            .font(.footnote).foregroundStyle(.secondary)
                        VStack(spacing:0) {
                            ForEach(DemoRole.allCases,id:\.rawValue) { role in
                                if role != .employee { Divider().padding(.leading,60) }
                                demo(role)
                            }
                        }
                        .background(Color.lsSurface,in:RoundedRectangle(cornerRadius:15,style:.continuous))
                        .overlay(RoundedRectangle(cornerRadius:15,style:.continuous).stroke(.primary.opacity(0.09)))
                    }
                    .padding(.horizontal,3)
                    Spacer(minLength:12)
                }
                .disabled(waiting)
                .padding(.horizontal,20)
                .frame(maxWidth:510,minHeight:geometry.size.height,alignment:.topLeading)
                .frame(maxWidth:.infinity)
            }
            .scrollDismissesKeyboard(.interactively)
            .background(alignment:.top) {
                BrandSurface().frame(height:270).clipShape(RoundedRectangle(cornerRadius:24,style:.continuous))
                    .padding(.horizontal,-16).offset(y:-38).ignoresSafeArea()
            }
            .background(Color.lsCanvas.ignoresSafeArea())
        }
        .onAppear {
            #if os(iOS)
            stored=DeviceLogin.configured
            #endif
        }
        .sheet(isPresented:$showHelp) {
            NavigationStack {
                List {
                    Section("首次使用") {
                        #if os(iOS)
                        NavigationLink {
                            EmployeeActivationView()
                        } label: {
                            Label("使用个人开通链接",systemImage:"person.badge.plus")
                        }
                        .accessibilityIdentifier("account.join")
                        #endif
                        Text("向负责人索取个人开通链接。在这里粘贴链接，或用 Safari 打开后按提示完成开通。")
                        Text("打卡员工和业务同事的权限不同，请确认使用本人的账号。")
                    }
                    Section("无法登录") {
                        Text("请负责人在账号管理中重发个人开通链接。请勿把个人链接或登录码转发给别人。")
                        Link("手机使用指南",destination:Console.help)
                        #if os(iOS)
                        if stored {
                            Button("移除本机快捷登录",role:.destructive) {
                                DeviceLogin.forget();stored=false;showHelp=false
                            }
                        }
                        #endif
                    }
                }
                .navigationTitle("账号帮助").lsInlineTitle()
                .toolbar { ToolbarItem(placement:.confirmationAction){ Button("完成"){ showHelp=false } } }
            }
            .frame(minWidth:290,minHeight:320)
            .interactiveDismissDisabled(session.signingIn)
        }
    }

    private func demo(_ role:DemoRole) -> some View {
        Button {
            editing=false;code=""
            session.startDemo(role)
        } label: {
            HStack(spacing:12) {
                Image(systemName:role.symbol)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.white)
                    .frame(width:34,height:34)
                    .background(role == .owner ? Color.lsOrange : Color.lsBlue,in:RoundedRectangle(cornerRadius:10))
                VStack(alignment:.leading,spacing:3) {
                    Text(role.label).font(.subheadline.bold())
                    Text(role.detail).font(.caption).foregroundStyle(.secondary)
                }
                .fixedSize(horizontal:false,vertical:true)
                Spacer(minLength:0)
                Image(systemName:"chevron.right").font(.caption2.bold()).foregroundStyle(.secondary)
            }
            .padding(.horizontal,14).padding(.vertical,10)
            .frame(maxWidth:.infinity,minHeight:64)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("demo."+role.rawValue)
    }

    private func authenticate() {
        guard !waiting,!code.isEmpty else {return}
        let input=code
        editing=false
        Task {
            await session.login(code:input,useBiometrics:remember)
            if session.user != nil { code = "" }
        }
    }
}

#if os(iOS)
/// The link is never opened. The server receives its ticket only upon explicit confirmation.
private struct EmployeeActivationView: View {
    @EnvironmentObject private var session: AppSession
    @Environment(\.scenePhase) private var phase
    @State private var link = ""
    @State private var invitation: EmployeeInvitation?
    @State private var personalCode = ""
    @State private var revealed = false
    @State private var copied = false
    @State private var saved = false
    @State private var confirm = false
    @State private var step: AppSession.EnrollmentStep = .ready
    @State private var remember = false
    @State private var problem: String?

    var body: some View {
        Form {
            if invitation == nil {
                Section("负责人发给本人的邀请") {
                    SecureField("粘贴个人开通链接",text:$link)
                        .textInputAutocapitalization(.never).autocorrectionDisabled()
                        .accessibilityIdentifier("activation.link")
                    Button("生成个人登录码") { prepare() }
                        .accessibilityIdentifier("activation.prepare").disabled(link.isEmpty)
                }
                Section {
                    Text("请确认邀请来自公司负责人。此处只接受立圣业务系统的员工开通链接。现在生成登录码不会使用邀请名额。")
                }
            } else {
                Section("先保存个人登录码") {
                    if revealed {
                        Text(personalCode).font(.system(.body,design:.monospaced))
                            .fixedSize(horizontal:false,vertical:true)
                            .privacySensitive()
                    }
                    Button(revealed ? "隐藏登录码":"显示登录码", systemImage:revealed ? "eye.slash":"eye") {
                        revealed.toggle()
                    }
                    Button(copied ? "已复制至本机":"复制登录码",systemImage:"doc.on.doc") {
                        UIPasteboard.general.setItems([["public.utf8-plain-text":personalCode]],
                            options:[.localOnly:true,.expirationDate:Date().addingTimeInterval(120)])
                        copied=true
                    }
                    .task(id:copied) {
                        guard copied else {return}
                        do { try await Task.sleep(for:.seconds(3)); copied=false } catch {}
                    }
                    Text("请保存到个人密码管理器，勿转发或截图。剪贴板内容两分钟后过期。")
                        .font(.footnote).foregroundStyle(.secondary)
                    Toggle("我已妥善保存登录码",isOn:$saved)
                        .accessibilityIdentifier("activation.saved")
                }
                if DeviceLogin.supported {
                    Section {
                        Toggle("使用本机面容或指纹登录",isOn:$remember)
                        Text("仅在个人设备上开启。登录码保存在此设备的钥匙串中，退出登录后移除。")
                            .font(.footnote).foregroundStyle(.secondary)
                    }
                }
                Section {
                    Button(step == .verify ? "用已保存的登录码核对" : (step == .retry ? "用原登录码重试开通" : "开通并登录")) {
                        if step == .verify { Task { await submit() } } else { confirm=true }
                    }
                    .disabled(!saved || session.signingIn)
                    .accessibilityIdentifier("activation.submit")
                    if session.signingIn { ProgressView("正在确认账号") }
                }
            }
            if let problem { Section { Text(problem).foregroundStyle(.red) } }
        }
        .disabled(session.signingIn)
        .navigationTitle("员工开通").lsInlineTitle()
        .navigationBarBackButtonHidden(session.signingIn)
        .interactiveDismissDisabled(session.signingIn)
        .confirmationDialog("确认使用本人的一次性开通链接？",isPresented:$confirm,titleVisibility:.visible) {
            Button("确认开通"){ Task { await submit() } }
            Button("取消",role:.cancel){}
        }
        .onChange(of:phase) { _, next in if next != .active { revealed=false } }
    }

    private func prepare() {
        guard let parsed=EmployeeInvitation(link) else {
            problem="请粘贴负责人提供的完整个人开通链接。"
            return
        }
        do {
            personalCode=try parsed.makeCode()
            invitation=parsed
            link=""
            problem=nil
        } catch { problem="当前无法生成登录码，请稍后再试。" }
    }

    private func submit() async {
        guard let invitation, saved, !session.signingIn, !personalCode.isEmpty else {return}
        revealed=false
        let checking = step == .verify
        let result = await session.login(code:personalCode,useBiometrics:remember,invitation:checking ? nil : invitation)
        step.receive(result)
        switch result {
        case .signedIn:
            personalCode=""
            self.invitation=nil
        case .verifyCode:
            problem=session.loginMessage
        case .invalidCode where checking:
            problem="后台未识别这份登录码。请核实邀请仍有效，再用原登录码重试开通。"
        case .interrupted: break
        default: problem=session.loginMessage
        }
    }
}
#endif
