import SwiftUI

struct CustomerListView: View {
    @EnvironmentObject private var session: AppSession
    @State private var query = ""
    @State private var creating = false
    @State private var selected: Int?

    var body: some View {
        let filter = SalesFilter(.customers,search:query)
        SalesCollection(filter:filter,emptyText:"没有匹配的客户") { cursor in
            let page: SalesCustomersResponse = try await session.request("customers",filter.request(before:cursor))
            return SalesPage(rows:page.customers,next:page.next)
        } controls: {
            Text("按称呼、公司、电话号码或后四位查找").font(.footnote).foregroundStyle(.secondary)
        } row: { person in
            NavigationLink {
                CustomerDetailView(id:person.id)
            } label: {
                HStack(spacing:12) {
                    Text(String(person.details.name.prefix(1))).font(.headline)
                        .foregroundStyle(Color.accentColor).frame(width:42,height:42)
                        .background(Color.accentColor.opacity(0.1),in:Circle())
                    VStack(alignment:.leading,spacing:4) {
                        Text(person.details.name).font(.headline)
                        if let company=person.details.company, !company.isEmpty {
                            Text(company).font(.subheadline).foregroundStyle(.secondary)
                        }
                        Text(String(person.deals ?? 0)+" 张业务单").font(.caption).foregroundStyle(.secondary)
                    }
                    Spacer()
                    Image(systemName:"chevron.right").foregroundStyle(.tertiary)
                }.lsCard().contentShape(Rectangle())
            }
            .buttonStyle(.plain)
        }
        .navigationTitle("客户档案").lsInlineTitle()
        .searchable(text:$query,prompt:"姓名、公司或电话后四位")
        .toolbar { ToolbarItem(placement:.primaryAction) {
            Button("添加客户",systemImage:"person.badge.plus") { creating=true }
        }}
        .sheet(isPresented:$creating) { ClientForm() { id in selected=id } }
        .navigationDestination(item:$selected) { id in CustomerDetailView(id:id) }
    }
}

struct ClientRecord: Decodable {
    struct Info: Decodable {
        var name: String
        var company: String
        var address: String
        var language: String
        var notes: String
        var contacts: [SalesContact]

        static let blank = Info(name:"",company:"",address:"",language:"zh",notes:"",contacts:[])

        func fields(_ ways: [SalesContact]) throws -> [String:Any] {
            func field(_ raw: String, _ name: String, _ limit: Int, multiline: Bool = false) throws -> String {
                let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
                let value = multiline ? trimmed : trimmed.split(whereSeparator: \.isNewline).joined(separator:" ")
                guard value.utf16.count <= limit else { throw ClientFormError.tooLong(name, limit) }
                return value
            }
            let fullName = try field(name,"称呼",60)
            guard !fullName.isEmpty else { throw APIError("invalid_fields") }
            guard ways.count <= 20 else { throw APIError("too_many_contacts") }
            let contacts = try ways.compactMap { entry -> [String:String]? in
                let value = try field(entry.value, "联系方式", 160)
                return value.isEmpty ? nil : ["method":entry.method, "value":value]
            }
            return ["name":fullName, "company":try field(company,"公司",100),
                    "address":try field(address,"地址",200), "notes":try field(notes,"备注",1000,multiline:true),
                    "language":language, "contacts":contacts]
        }
    }
    let id, version: Int
    let details: Info
    let erased: SalesFlag?
}
enum ClientFormError: LocalizedError {
    case tooLong(String, Int)
    var errorDescription: String? {
        switch self { case let .tooLong(field,limit): "\(field)最多可填写 \(limit) 个字符。" }
    }
}

struct ClientSubmission {
    let payload: [String:Any]
    init(_ info:ClientRecord.Info, contacts:[SalesContact], record:ClientRecord?, key:UUID) throws {
        var body:[String:Any] = ["details":try info.fields(contacts)]
        if let record { body["id"]=record.id; body["version"]=record.version }
        else { body["requestId"]=key.uuidString.lowercased() }
        self.payload=body
    }
}
struct CustomerProfile: Decodable {
    struct Project: Decodable, Identifiable {
        let number, stage: String
        let created: Int
        var id: String { number }
    }
    let customer: ClientRecord
    let deals: [Project]
}

private struct CustomerDetailView: View {
    let id: Int
    @EnvironmentObject private var session: AppSession
    @State private var profile: CustomerProfile?
    @State private var problem: String?
    @State private var creating = false
    @State private var editing = false
    @State private var number: String?
    @State private var generation = UUID()

    var body: some View {
        ScrollView {
            VStack(alignment:.leading,spacing:16) {
                if let problem {
                    ErrorPanel(message:problem) { Task { await reload() } }
                } else if let profile {
                    if profile.customer.erased?.value == true {
                        ContentUnavailableView("已删除该客户的资料",systemImage:"person.crop.circle.badge.xmark")
                    } else {
                        let info=profile.customer.details
                        SalesCard(title:info.name,icon:"person.crop.circle") {
                            SalesField("公司",info.company)
                            ForEach(Array(info.contacts.enumerated()),id:\.offset) { _,way in
                                SalesContactRow(contact:way)
                            }
                            SalesField("地址",info.address)
                            SalesField("备注",info.notes)
                        }
                        Button { creating=true } label: { Label("为该客户新建业务单",systemImage:"plus") }
                            .buttonStyle(LSPrimaryButtonStyle())
                        SalesCard(title:profile.deals.count == 100 ? "最近 100 张业务单" : "往来业务单",icon:"doc.text") {
                            if profile.deals.isEmpty { Text("暂无业务单").foregroundStyle(.secondary) }
                            ForEach(profile.deals) { job in
                                NavigationLink {
                                    DealDetailView(number:job.number)
                                } label: {
                                    HStack {
                                        VStack(alignment:.leading) {
                                            Text(job.number).font(.headline)
                                            Text(LS.stamp(job.created)).font(.footnote).foregroundStyle(.secondary)
                                        }
                                        Spacer()
                                        SalesBadge(LS.stage(job.stage))
                                    }.frame(minHeight:46).contentShape(Rectangle())
                                }.buttonStyle(.plain)
                            }
                        }
                    }
                } else { ProgressView("正在读取客户资料").frame(maxWidth:.infinity,minHeight:230) }
            }.lsReader()
        }
        .background(Color.lsCanvas)
        .navigationTitle("客户详情").lsInlineTitle()
        .toolbar { ToolbarItem(placement:.primaryAction) {
            if let person=profile?.customer, person.erased?.value != true {
                Button("编辑"){ editing=true }
            }
        }}
        .task { await reload() }.refreshable { await reload() }
        .sheet(isPresented:$editing) {
            if let profile {
                ClientForm(record:profile.customer) { _ in Task { await reload() } }
            }
        }
        .sheet(isPresented:$creating) {
            SalesNewDealView(customerID:id,customerName:profile?.customer.details.name ?? "") { value in
                number=value
            }
        }
        .navigationDestination(item:$number) { DealDetailView(number:$0) }
    }

    private func reload() async {
        let token=UUID()
        generation=token
        do {
            let result:CustomerProfile=try await session.request("customer",["id":id])
            guard token==generation,!Task.isCancelled else {return}
            profile=result;problem=nil
        } catch is CancellationError {} catch {
            if token==generation {problem=error.localizedDescription}
        }
    }
}

private struct ClientForm: View {
    private struct Entry: Identifiable, Equatable {
        let id=UUID()
        var method="phone"
        var value=""
    }
    private struct Response: Decodable { let id:Int;let repeated:Bool? }
    let record:ClientRecord?
    let saved:(Int)->Void
    @EnvironmentObject private var session:AppSession
    @Environment(\.dismiss) private var dismiss
    @State private var info:ClientRecord.Info
    @State private var contacts:[Entry]
    @State private var problem:String?
    @State private var saving=false
    @State private var discard=false
    @State private var requestID=UUID()
    @State private var dirty=false
    @State private var pending: ClientSubmission?

    init(record:ClientRecord?=nil,saved:@escaping (Int)->Void){
        self.record=record;self.saved=saved
        let profile=record?.details ?? .blank
        _info=State(initialValue:profile)
        let entries=profile.contacts.map { Entry(method:$0.method,value:$0.value) }
        _contacts=State(initialValue:entries.isEmpty ? [Entry()] : entries)
    }
    var body: some View {
        NavigationStack {
            Form {
                if let problem { Text(problem).foregroundStyle(.red) }
                if pending != nil {
                    Text("已保留本次资料。请用原内容重试并核对客户档案，再继续编辑。").font(.callout)
                }
                Section("基本信息") {
                    TextField("称呼（必填）",text:$info.name)
                    TextField("公司",text:$info.company)
                    TextField("地址",text:$info.address)
                    Picker("报价语言",selection:$info.language) { Text("中文").tag("zh");Text("English").tag("en") }
                }
                Section("联系方式") {
                    ForEach($contacts) { $entry in
                        HStack {
                            Picker("渠道",selection:$entry.method) {
                                Text("电话").tag("phone");Text("邮箱").tag("email");Text("微信").tag("wechat")
                            }.labelsHidden().frame(width:82)
                            TextField("联系方式",text:$entry.value)
                                .autocorrectionDisabled()
                                #if os(iOS)
                                .textInputAutocapitalization(.never)
                                .keyboardType(entry.method=="phone" ? .phonePad : entry.method=="email" ? .emailAddress : .default)
                                #endif
                            Button("移除",systemImage:"minus.circle",role:.destructive) {
                                contacts.removeAll { $0.id==entry.id }
                            }.labelStyle(.iconOnly).buttonStyle(.borderless)
                        }
                    }
                    if contacts.count<20 {Button("添加联系方式",systemImage:"plus"){contacts.append(Entry())}}
                }
                Section("备注") { TextField("补充说明",text:$info.notes,axis:.vertical).lineLimit(2...8) }
            }
            .formStyle(.grouped)
            .disabled(saving || pending != nil)
            .onChange(of:[info.name,info.company,info.address,info.notes,info.language]) { _,_ in dirty=true;problem=nil }
            .onChange(of:contacts) { _,_ in dirty=true;problem=nil }
            .navigationTitle(record == nil ? "新建客户":"编辑客户").lsInlineTitle()
            .toolbar {
                ToolbarItem(placement:.cancellationAction) { Button("取消") { if dirty {discard=true} else {dismiss()} }.disabled(saving) }
                ToolbarItem(placement:.confirmationAction) { Button(pending == nil ? "保存":"原样重试") {Task {await save()} }.disabled(saving||info.name.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty) }
            }
            .confirmationDialog(pending == nil ? "放弃未保存的客户资料？":"结果待核实，关闭后请先查找已保存的档案。",isPresented:$discard,titleVisibility:.visible) {
                Button(pending == nil ? "放弃更改":"关闭并核对档案",role:.destructive){dismiss()}
            }
        }
        .interactiveDismissDisabled(saving||dirty)
        .frame(minWidth:290,minHeight:360)
    }
    private func save() async {
        guard !saving else {return}
        saving=true;defer {saving=false}
        do {
            let submission = try pending ?? ClientSubmission(info, contacts:contacts.map {
                SalesContact(method:$0.method,value:$0.value)
            }, record:record, key:requestID)
            let response:Response
            do { response = try await session.request("customer-save",submission.payload) }
            catch let error as APIError where ["no_answer","invalid_response"].contains(error.code) {
                pending=submission
                throw error
            }
            dismiss();saved(response.id)
        } catch let error as APIError where error.code=="customer_exists" {
            problem="联系方式已关联已有档案，请返回客户列表查询后再修改。"
        } catch { problem=error.localizedDescription }
    }
}
