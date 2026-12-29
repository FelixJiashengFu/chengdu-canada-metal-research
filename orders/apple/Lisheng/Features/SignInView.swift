import SwiftUI

struct SignInView: View {
    @EnvironmentObject private var session: AppSession
    @State private var code = ""
    @State private var remember = false
    @State private var usingDevice = false
    @State private var stored = false
    @State private var showHelp = false
    @FocusState private var editing: Bool
    @Environment(\.dynamicTypeSize) private var typeSize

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
                        Button("首次开通或忘记登录码",systemImage:"questionmark.circle") { showHelp = true }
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
                        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(spacing: 10)) : AnyLayout(HStackLayout(spacing: 10))
                        layout {
                            demo("负责人演示",symbol:"briefcase.fill",employee:false)
                            demo("员工演示",symbol:"clock.fill",employee:true)
                        }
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
                        Text("向负责人索取个人开通链接。在 Safari 里打开链接，保存专属登录码并完成开通，然后回到应用登录。")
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
        }
    }

    private func demo(_ label:String,symbol:String,employee:Bool)->some View {
        Button {
            editing=false;code=""
            session.startDemo(employee: employee)
        } label: {
            HStack(spacing:8) {
                Image(systemName:symbol).foregroundStyle(Color.accentColor)
                Text(label).font(.subheadline.bold()).fixedSize(horizontal:false,vertical:true)
                Spacer(minLength:0)
                Image(systemName:"chevron.right").font(.caption2.bold()).foregroundStyle(.secondary)
            }
            .padding(.horizontal,13).frame(maxWidth:.infinity,minHeight:58)
            .background(Color.lsSurface,in:RoundedRectangle(cornerRadius:13,style:.continuous))
            .overlay(RoundedRectangle(cornerRadius:13,style:.continuous).stroke(.primary.opacity(0.1),lineWidth:0.8))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier(employee ? "demo.employee" : "demo.owner")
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
