import SwiftUI

struct DashboardView: View {
    let user: Member
    @EnvironmentObject private var session: AppSession
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.scenePhase) private var phase
    @State private var data: Overview?
    @State private var message: String?
    @State private var loading = false
    @State private var requestID: UUID?
    @State private var lastUpdate: Date?
    @State private var customerForm = false
    @State private var created: String?
    @State private var visible = false
    @State private var gridWidth: CGFloat = 350

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 17) {
                if let message {
                    ErrorPanel(message: message) { Task { await reload() } }
                }
                if let data {
                    hero(data)
                    shortcuts(data)
                    if !data.dueDeals.isEmpty {
                        projectList("今日及逾期待跟进", filter:"due", projects:data.dueDeals, due:true)
                    }
                    projectList("近期业务",filter:"open",projects:data.recentDeals,due:false)
                    if let lastUpdate {
                        Label("更新于 "+LS.stamp(Int(lastUpdate.timeIntervalSince1970))+" · 成都时间", systemImage:"clock")
                            .font(.footnote).foregroundStyle(.secondary)
                    }
                } else if loading {
                    ProgressView("正在载入工作台").frame(maxWidth:.infinity,minHeight:260)
                }
            }
            .lsReader()
        }
        .background(Color.lsCanvas)
        .navigationTitle("工作台")
        .toolbar {
            ToolbarItem(placement:.primaryAction) {
                Button { customerForm = true } label: { Label("新建业务单",systemImage:"plus") }
                    .accessibilityIdentifier("dashboard.newDeal")
            }
            ToolbarItem(placement:.secondaryAction) {
                Button("刷新",systemImage:"arrow.clockwise") { Task { await reload() } }
                    .disabled(loading)
            }
        }
        .sheet(isPresented:$customerForm) {
            SalesNewDealView { number in created=number }
        }
        .navigationDestination(item:$created) { number in DealDetailView(number:number) }
        .refreshable { await reload() }
        .task { visible = true; await reload() }
        .onDisappear { visible = false }
        .onChange(of:phase) { _, state in
            if state == .active, visible, data?.today != LS.day() || (lastUpdate.map({ Date().timeIntervalSince($0) > 60 }) ?? true) {
                Task { await reload() }
            }
        }
    }

    private func reload() async {
        let ticket = UUID()
        requestID=ticket
        loading=true
        defer { if requestID == ticket { loading=false } }
        do {
            let page:Overview = try await session.request("overview",["preview":true])
            guard ticket == requestID,!Task.isCancelled else { return }
            data=page;lastUpdate=Date();message=nil
        } catch is CancellationError { }
        catch {
            if ticket == requestID { message=(data == nil ? "" : "显示上次数据。")+error.localizedDescription }
        }
    }

    private func hero(_ page: Overview) -> some View {
        VStack(alignment:.leading,spacing:18) {
            HStack(spacing: 12) {
                BrandMark().frame(width:39,height:35)
                VStack(alignment:.leading,spacing:3) {
                    Text(user.name).font(.headline)
                    Text(page.today+" · 成都时间").font(.footnote.monospacedDigit()).opacity(0.87)
                }
                Spacer()
                Text(user.roleLabel)
                    .font(.caption.bold()).padding(.horizontal,10).padding(.vertical,6)
                    .background(.white.opacity(0.14),in:Capsule())
            }
            Divider().overlay(.white.opacity(0.25))
            NavigationLink {
                DealsView(filter:"due")
            } label: {
                VStack(alignment:.leading,spacing:6) {
                    HStack {
                        Text("待跟进（含逾期）").font(.subheadline.weight(.medium))
                        Spacer()
                        Image(systemName:"arrow.up.right").font(.headline)
                    }
                    HStack(alignment:.lastTextBaseline,spacing:10) {
                        Text(String(page.due.n)).font(.system(.largeTitle,design:.rounded,weight:.bold)).monospacedDigit()
                        Text("项").font(.subheadline)
                        Spacer(minLength:2)
                        Text("我负责 "+String(page.due.mine)+" 项").font(.subheadline.weight(.medium))
                    }
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("dashboard.followups")
        }
        .padding(20)
        .foregroundStyle(.white)
        .background(BrandSurface())
        .clipShape(RoundedRectangle(cornerRadius:21,style:.continuous))
    }

    private func shortcuts(_ page: Overview) -> some View {
        let minimum: CGFloat = typeSize.isAccessibilitySize ? 290 : (typeSize >= .xxLarge ? 175 : 137)
        let count = gridWidth >= 4 * minimum + 36 ? 4 : (gridWidth >= 2 * minimum + 12 ? 2 : 1)
        return LazyVGrid(columns:Array(repeating:GridItem(.flexible(),spacing:12),count:count),spacing:12) {
            NavigationLink { InboxView(filter:"new") } label: {
                summary("新询价","tray.full.fill",String(page.fresh)+" 条",.lsOrange)
            }.accessibilityIdentifier("dashboard.inbox")
            NavigationLink { DealsView(filter:"open") } label: {
                summary("进行中","briefcase.fill",String(page.active)+" 单",.lsBlue)
            }
            NavigationLink { DealsView(filter:"owing") } label: {
                summary("待收款","creditcard.fill",String(page.owing.map(\.n).reduce(0,+))+" 单",.lsGreen)
            }
            NavigationLink { CustomerListView() } label: {
                summary("客户档案","person.2.fill","查找客户",.lsBlue)
            }
        }
        .buttonStyle(.plain)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { gridWidth = $0 }
    }

    private func summary(_ label: String,_ image:String,_ amount:String,_ color:Color) -> some View {
        VStack(alignment:.leading,spacing:11) {
            HStack {
                Image(systemName:image).foregroundStyle(.white).font(.footnote)
                    .frame(width:28,height:28).background(color,in:RoundedRectangle(cornerRadius:8))
                Text(label).font(.subheadline).foregroundStyle(.secondary)
                Spacer(minLength:0)
            }
            Text(amount).font(.title3.bold().monospacedDigit())
        }
        .frame(maxWidth:.infinity,alignment:.leading)
        .lsCard()
        .contentShape(Rectangle())
    }

    private func projectList(_ title:String,filter:String,projects:[DealSummary],due:Bool)->some View {
        VStack(alignment:.leading,spacing:14) {
            HStack {
                Text(title).font(.title3.bold())
                Spacer()
                NavigationLink { DealsView(filter:filter) } label:{ Label("查看全部",systemImage:"chevron.right").font(.subheadline) }
                    .accessibilityLabel("查看全部"+title)
            }
            if projects.isEmpty {
                Text("暂无进行中的业务单。").font(.subheadline).foregroundStyle(.secondary)
            }
            ForEach(Array(projects.prefix(5).enumerated()),id:\.element.id) { index, item in
                if index != 0 { Divider() }
                NavigationLink {
                    DealDetailView(number:item.number)
                } label: {
                    VStack(alignment:.leading,spacing:8) {
                        HStack(alignment:.firstTextBaseline) {
                            Text(item.title.isEmpty ? item.number : item.title).font(.headline).multilineTextAlignment(.leading)
                            Spacer(minLength:3)
                            Image(systemName:"chevron.right").font(.footnote).foregroundStyle(.tertiary)
                        }
                        Text([item.company,item.name,item.location].filter { !$0.isEmpty }.joined(separator:" · "))
                            .font(.subheadline).multilineTextAlignment(.leading).foregroundStyle(.secondary)
                        HStack {
                            SalesBadge(LS.stage(item.stage))
                            if due,let day=item.due {
                                let late=day < (data?.today ?? LS.day())
                                Text(late ? "逾期 "+day : "今天跟进").font(.footnote.weight(.semibold))
                                    .foregroundStyle(late ? Color.orange : .secondary)
                            }
                        }
                    }
                    .frame(maxWidth:.infinity,alignment:.leading)
                    .contentShape(Rectangle())
                }
                .accessibilityIdentifier("dashboard.job."+item.number)
                .buttonStyle(.plain)
            }
        }
        .lsCard()
    }
}
