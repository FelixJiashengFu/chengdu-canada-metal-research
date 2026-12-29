import Foundation

/// The walkthroughs never open a connection. Each starts with a clean set of fictitious records.
@MainActor
final class DemoBackend {
    typealias Object = [String:Any]
    let members = [
        Member(id:1, name:"付经理（演示）", role:"owner"),
        Member(id:2, name:"周工（演示）", role:"staff"),
        Member(id:3, name:"小陈（演示）", role:"staff", attendanceOnly:true)
    ]
    private let attendance = AttendanceDemo()
    private var clients = [Int:Object]()
    private var enquiries = [Object]()
    private var jobs = [String:Object]()
    private var offers = [Int:Object]()
    private var payments = [String:[Object]]()
    private var entries = [String:[Object]]()
    private var submissions = [String:Object]()
    private var now: Int { Int(Date().timeIntervalSince1970) }
    private var shortDay: String { String(LS.day().dropFirst(2)).replacingOccurrences(of:"-",with:"") }
    private func shift(_ d: Int) -> String { LS.day(Date().addingTimeInterval(Double(d) * 86_400)) }
    private func number(_ id: Int) -> String { "YW"+shortDay+String(format:"-%03d",id) }
    private let terms = ["leadTime":"确认图纸后 25 天","payment":"预付 30%，发货前付 50%，验收后付清","terms":"报价以确认图纸为准。"]
    private var settings: Object {
        var result = terms as Object
        result["validDays"] = 15
        result["rate"] = "13"
        result["english"] = ["leadTime":"25 days from drawing approval","payment":"30% deposit, 50% before delivery, balance on acceptance","terms":"Subject to approved drawings."]
        result["prices"] = ["R1":"680","R13":"420","D3":"12800","C2":"186","R20":"9500","M4":"280"]
        return result
    }

    init() {
        let examples = [
            ("李工","示例建筑设计院","地铁站厅玻璃分隔栏","成都 · 金牛","R1","38","680","following",0),
            ("王经理","东庭示例商业","一层大堂感应门","成都 · 锦江","D3","2","12800","making",0),
            ("陈工","示例装饰公司","展厅钣金包柱","成都 · 高新","C2","96","186","quoted",-1),
            ("Alex","Sample Builders","Lobby glass railing","Toronto","R1","64","680","shipping",2),
            ("周主任","示例建设公司","地下车库栏杆","成都 · 武侯","R13","260","420","done",5),
            ("林工","示例轨道项目部","站口弧形玻璃罩棚","成都 · 青羊","R20","3","9500","following",3)
        ]
        for (index,x) in examples.enumerated() {
            let id = index + 1
            let recipient = "customer"+String(id)+"@example.org"
            let contacts = [["method":"email","value":recipient]]
            let details: Object = ["name":x.0,"company":x.1,"contacts":contacts,"language":id == 4 ? "en":"zh","address":x.3,"notes":""]
            clients[id] = ["id":id, "created": now-id*48_000,"version":1,"erased":0,"details":details]
            let key = number(id)
            let row = ["id":x.4,"name":"","quantity":x.5,"spec":id == 4 ? "Laminated glass" : "按现场复尺及确认图纸","unit":Catalog.products.first { $0.id == x.4 }?.unit ?? "set"]
            let project: Object = ["title":x.2,"location":x.3,"delivery":shift(32),"notes":"现场尺寸待复核","rows":[row]]
            let owner = index.isMultiple(of: 2) ? 1 : 2
            jobs[key] = ["id":id,"number":key,"stage":x.7,"details":project,"customer":id,"version":1,"assignee":owner,
                         "created":now-86_400*id,"source":index.isMultiple(of:2) ? "web":"wechat"]
            if x.7 != "done" && x.7 != "lost" { jobs[key]?["due"] = shift(x.8) }
            entries[key] = [["kind":"note","id":id,"at":now-id*3_600,"by":members[owner-1].name,
                             "body":["note":index==0 ? "已收到立面图，联系现场负责人安排复尺。":"客户已收到材料清单，等待现场确认。"]]]
            if id <= 4 {
                let quick = id == 3
                let line: Object = ["name":x.0,"contact":recipient,"kind":quick ? "quick":"list","method":"email",
                                    "language":id == 4 ? "en":"zh","project":x.2,"location":x.3,"delivery":shift(29),
                                    "notes":"请提供交货时间和安装说明。","rows":quick ? []:[row]]
                enquiries.append(["reference":"LS-"+shortDay+String(format:"-%010X",id+1200),"seq":id,
                                  "state":id == 1 ? "following":"new","details":line,"quick":quick,"items":quick ? 0:1,
                                  "received":now-(5-id)*1700,"mail":"sent","notification":"confirmed","sent_at":now-9000,
                                  "consent":quick ? "quick-2":"rfq-2"])
            }
            if ["quoted","making","shipping","done"].contains(x.7) {
                var quote = terms as Object
                quote["rows"] = [row.merging(["price":x.6]) { _,b in b }]
                quote["language"] = id == 4 ? "en":"zh"
                quote["tax"] = "added";quote["rate"] = "13";quote["discount"] = "";quote["freight"] = ""
                let currency = id == 4 ? "CAD":"CNY"
                let total = (try? quoteTotal(quote)) ?? 0
                quote["to"] = addressee(key)
                offers[id] = ["id":id,"number":"BJ"+String(key.dropFirst(2))+"-1","job":key,"currency":currency,
                              "state":id == 3 ? "sent":"accepted","total":total,"sent":now-id*41_000,
                              "decided":now-id*40_000,"version":2,"valid_until":shift(15),"details":quote]
                if id != 3 {
                    let paid = id == 5 ? total : total * (id == 4 ? 80 : 30) / 100
                    payments[key] = [["id":id,"kind":"in","currency":currency,"amount":paid,"paid_on":shift(-1),
                                      "by":members[0].name,"details":["method":"对公转账","note":"演示记录"]]]
                }
            }
        }
    }

    private func customer(_ id: Int) -> Object { clients[id]?["details"] as? Object ?? [:] }
    private func addressee(_ key: String) -> Object {
        guard let job = jobs[key] else { return [:] }
        var person = customer(job["customer"] as? Int ?? 0)
        let info = job["details"] as? Object
        person["title"] = info?["title"];person["location"] = info?["location"]
        return person
    }
    private func quotes(_ key: String) -> [Object] {
        offers.values.filter { $0["job"] as? String == key }.sorted { ($0["id"] as? Int ?? 0) > ($1["id"] as? Int ?? 0) }
    }
    private func rows() -> [Object] {
        jobs.keys.sorted(by: >).compactMap { key in
            guard var row = jobs[key], let info = row.removeValue(forKey:"details") as? Object else { return nil }
            let who = addressee(key)
            for column in ["title","location","name","company"] { row[column] = who[column] ?? "" }
            row["items"] = (info["rows"] as? [Object] ?? []).count
            let list = quotes(key),active = list.first { $0["state"] as? String == "accepted" }
            let pending = list.first { $0["state"] as? String == "sent" }
            row["total"] = active?["total"];row["currency"] = active?["currency"]
            row["offered"] = pending?["total"];row["offer_currency"] = pending?["currency"]
            row["paid"] = (payments[key] ?? []).reduce(0) { $0 + ($1["amount"] as? Int ?? 0) }
            return row
        }
    }
    private func isOpen(_ row: Object) -> Bool { !["done","lost"].contains(row["stage"] as? String ?? "") }
    private func due(_ row: Object) -> Bool {
        guard isOpen(row), let value = row["due"] as? String else { return false }
        return !value.isEmpty && value <= LS.day()
    }
    private func outstanding(_ row: Object) -> Int { max(0,(row["total"] as? Int ?? 0)-(row["paid"] as? Int ?? 0)) }
    private func overview(_ user: Member) -> Object {
        let active = rows(),pending = active.filter(due).sorted { ($0["due"] as? String ?? "") < ($1["due"] as? String ?? "") }
        let open = active.filter(isOpen)
        let stages = Dictionary(grouping:active) { $0["stage"] as? String ?? "" }.mapValues { $0.count }
        let owing = Dictionary(grouping:active.filter { outstanding($0)>0 }) { $0["currency"] as? String ?? "CNY" }
        let totals: [Object] = owing.keys.sorted().map { unit in
            let jobs = owing[unit] ?? []
            return ["currency":unit,"n":jobs.count,"amount":jobs.reduce(0) { $0+outstanding($1) }]
        }
        let mine = pending.filter { $0["assignee"] as? Int == user.id }.count
        return ["today":LS.day(),"stages":stages,"fresh":enquiries.filter { $0["state"] as? String == "new" }.count,
                "due":["n":pending.count,"mine":mine],"owing":totals,"dueDeals":Array(pending.prefix(8)),
                "dueMore":pending.count>8,"recentDeals":Array(open.prefix(8)),"recentMore":open.count>8]
    }
    private func event(_ key:String, _ kind:String, _ body:Object, _ me:Member) {
        let id = 100 + (entries[key]?.count ?? 0)
        entries[key,default:[]].insert(["at":now,"id":id,"by":me.name,"kind":kind,"body":body],at:0)
    }
    private func syncInquiry(_ job: Object) {
        guard let ref = job["inquiry"] as? String,
              let index = enquiries.firstIndex(where: { $0["reference"] as? String == ref }) else { return }
        enquiries[index]["job"] = job["number"]
        enquiries[index]["state"] = !isOpen(job) ? "closed" : job["stage"] as? String == "following" ? "following" : "quoted"
    }
    func response(_ action:String,_ body:Object,user:Member) throws -> Object {
        if action.hasPrefix("attendance") { return try attendance.response(action,body,user:user) }
        let req = body["requestId"] as? String
        if let req, let previous = submissions[action+req] { return previous.merging(["repeated":true]) { _,b in b } }
        let result = try run(action,body,user)
        if let req { submissions[action+req] = result }
        return result
    }
    private func run(_ action:String,_ body:Object,_ user:Member) throws -> Object {
        let key=body["number"] as? String ?? "", id=body["id"] as? Int ?? 0, text=body["q"] as? String ?? ""
        switch action {
        case "members":
            let persons = user.attendanceOnly ? [user] : members.filter { user.isOwner || !$0.attendanceOnly }
            return ["members":persons.map { ["id":$0.id,"name":$0.name,"role":$0.role,"active":1,"attendanceOnly":$0.attendanceOnly] as Object }]
        case "overview": return overview(user)
        case "report": return report(body)
        case "settings": return ["settings":settings]
        case "list":
            let ref=body["ref"] as? String ?? "", filter=body["state"] as? String ?? ""
            let selected = enquiries.reversed().filter { row in
                (ref.isEmpty || (row["reference"] as? String ?? "").localizedCaseInsensitiveContains(ref))
                && (filter.isEmpty || filter=="all" || row["state"] as? String == filter)
            }
            return ["orders":selected, "more":false]
        case "update","convert","detail":
            guard let index = enquiries.firstIndex(where: { $0["reference"] as? String == body["reference"] as? String }) else { throw APIError("missing") }
            if action=="detail" { return ["order":enquiries[index]] }
            if action=="update" { enquiries[index]["state"]=body["state"];return ["ok":true,"state":body["state"] as? String ?? ""] }
            if let job = enquiries[index]["job"] as? String { throw APIError("already_converted",number:job) }
            let fields = enquiries[index]["details"] as? Object ?? [:]
            let customer = enquiries[index]["seq"] as? Int ?? 1
            return try newJob(["customer":customer,"source":"web","inquiry":body["reference"] as? String ?? "",
                               "details":fields,"due":LS.day(),"assignee":user.id],user)
        case "customers":
            let result:[Object] = clients.keys.sorted().compactMap { id in
                guard var record = clients[id] else { return nil }
                let client = customer(id)
                let words = String(describing:client)
                guard text.isEmpty || words.localizedCaseInsensitiveContains(text) else { return nil }
                record["deals"] = jobs.values.filter { $0["customer"] as? Int == id }.count
                return record
            }
            return ["customers":result]
        case "customer":
            guard let client=clients[id] else { throw APIError("missing") }
            return ["customer":client,"deals":rows().filter { $0["customer"] as? Int == id }]
        case "customer-save":
            guard let details=body["details"] as? Object else { throw APIError("invalid_fields") }
            let target = id == 0 ? clients.count + 1 : id
            let version = (clients[target]?["version"] as? Int ?? 0) + 1
            clients[target] = ["id":target,"version":version,"erased":0,"details":details]
            return ["ok":true,"id":target,"version":version]
        case "deals":
            let stage = body["stage"] as? String ?? "all"
            let list = rows().filter { row in
                if body["mine"] as? Bool == true && row["assignee"] as? Int != user.id { return false }
                if body["due"] as? Bool == true && !due(row) { return false }
                if body["owing"] as? Bool == true && outstanding(row)==0 { return false }
                if !text.isEmpty && !String(describing:row).localizedCaseInsensitiveContains(text) { return false }
                if stage == "working" { return ["preparing","making","shipping","installing"].contains(row["stage"] as? String ?? "") }
                if stage == "open" { return isOpen(row) }
                return stage=="all" || row["stage"] as? String == stage
            }
            return ["deals":list]
        case "deal":
            guard let job=jobs[key], let owner=job["customer"] as? Int,let client=clients[owner] else { throw APIError("missing") }
            return ["deal":job,"to":addressee(key),"customer":client,"quotes":quotes(key),"events":entries[key] ?? [],"payments":payments[key] ?? []]
        case "deal-new": return try newJob(body,user)
        case "deal-move","deal-follow","deal-save":
            guard var job = jobs[key] else { throw APIError("missing") }
            let old = job["stage"] as? String ?? ""
            if action == "deal-move" {
                guard let target = body["stage"] as? String else { throw APIError("invalid_status") }
                if old == target { return ["ok":true] }
                if let from = body["from"] as? String, from != old { throw APIError("stale") }
                let reason = body["reason"] as? String ?? ""
                if target == "lost" && reason.isEmpty { throw APIError("invalid_fields") }
                job["stage"] = target
                if !isOpen(job) { job["due"] = nil }
                syncInquiry(job)
                event(key,"stage",["from":old,"to":target,"reason":reason],user)
            } else if action=="deal-save" {
                guard job["version"] as? Int == body["version"] as? Int else { throw APIError("stale") }
                job["details"] = body["details"]
                job["version"]=(job["version"] as? Int ?? 0)+1
            } else {
                var changed:Object=[:]
                if let due = body["due"] as? String, due != (job["due"] as? String ?? "") {
                    job["due"] = due.isEmpty ? nil : due
                    changed["due"] = due
                }
                if let person = body["assignee"], person as? Int != job["assignee"] as? Int {
                    job["assignee"] = person
                    changed["assignee"] = members.first(where: { $0.id == person as? Int })?.name ?? ""
                }
                if let note = body["note"] as? String, !note.isEmpty { changed["note"] = note }
                guard !changed.isEmpty else { throw APIError("nothing_to_save") }
                event(key,"note",changed,user)
            }
            jobs[key]=job;return ["ok":true]
        case "quote","quote-save","quote-move","payment-add":
            return try quoteRequest(action,body,user)
        default: throw APIError("demo")
        }
    }

    private func newJob(_ body:Object,_ me:Member) throws -> Object {
        var client=body["customer"] as? Int
        if client==nil, let person=body["newCustomer"] as? Object {
            let id = clients.count+1
            clients[id]=["id":id,"version":1,"erased":0,"details":person];client=id
        }
        guard let client, var info=body["details"] as? Object else { throw APIError("invalid_fields") }
        if info["title"] == nil { info["title"] = info["project"] as? String ?? info["notes"] as? String ?? "示例项目" }
        let key=number(jobs.count+1)
        var job:Object=["number":key,"id":jobs.count+1,"customer":client,"created":now,"stage":"following",
                        "source":body["source"] as? String ?? "visit","version":1,"details":info]
        job["assignee"]=body["assignee"]
        if let due = body["due"] as? String, !due.isEmpty { job["due"] = due }
        job["inquiry"] = body["inquiry"]
        syncInquiry(job)
        jobs[key]=job
        event(key,"stage",["to":"following","from":job["inquiry"] != nil ? "inquiry" : (job["source"] as? String ?? "visit")],me)
        return ["ok":true,"number":key]
    }

    private func quoteRequest(_ action:String,_ body:Object,_ me:Member) throws -> Object {
        let id=body["id"] as? Int
        let key=body["number"] as? String ?? id.flatMap { offers[$0]?["job"] as? String } ?? ""
        guard var project=jobs[key] else { throw APIError("missing") }
        if action == "payment-add" {
            guard let q=quotes(key).first(where:{ $0["state"] as? String=="accepted" }),
                  let currency=q["currency"] as? String,
                  currency==body["currency"] as? String, q["id"] as? Int==body["quoteId"] as? Int else {
                throw APIError("payment_changed")
            }
            guard let text=body["amount"] as? String,let amount=QuoteMoney.cents(text),amount>0 else { throw APIError("amount") }
            let paid=(payments[key] ?? []).reduce(0) { $0+($1["amount"] as? Int ?? 0) }
            if paid+amount > (q["total"] as? Int ?? 0) && body["confirm"] as? Bool != true { throw APIError("overpaid") }
            let entry=100+(payments[key]?.count ?? 0)
            let details = ["method":body["method"] as? String ?? "","note":body["note"] as? String ?? ""]
            let date=body["date"] as? String ?? LS.day()
            payments[key,default:[]].insert(["id":entry,"amount":amount,"currency":currency,"kind":"in",
                "details":details,"by":me.name,"paid_on":date],at:0)
            event(key,"payment",["to":"in","amount":amount,"currency":currency,"date":date],me)
            return ["ok":true,"id":entry]
        }
        let existing=id.flatMap { offers[$0] }
        if action == "quote" {
            guard let existing else { throw APIError("missing") }
            return ["quote":existing]
        }
        if let current=existing, current["version"] as? Int != body["version"] as? Int { throw APIError("stale") }
        let version=(existing?["version"] as? Int ?? 0)+1
        if action == "quote-save" {
            guard existing==nil || existing?["state"] as? String == "draft" else { throw APIError("quote_fixed") }
            guard let details=body["details"] as? Object, let until=body["validUntil"] as? String,let unit=body["currency"] as? String
                else { throw APIError("invalid_fields") }
            let total=try quoteTotal(details)
            let newID=id ?? (offers.keys.max() ?? 0)+1
            let code=existing?["number"] as? String ?? "BJ"+String(key.dropFirst(2))+"-"+String(1+quotes(key).count)
            offers[newID]=["id":newID,"job":key,"number":code,"total":total,"currency":unit,"version":version,"details":details,
                           "state":"draft","valid_until":until]
            return ["id":newID,"ok":true,"version":version,"number":code,"total":total]
        }
        guard let id,var q=existing,let state=body["state"] as? String else { throw APIError("missing") }
        let prior=q["state"] as? String ?? ""
        let allowed=["sent":["draft"],"accepted":["sent"],"declined":["sent"],"void":["draft","sent","accepted"]]
        guard allowed[state]?.contains(prior)==true else { throw APIError("stale") }
        if state=="sent" {
            if let version=body["dealVersion"] as? Int,version != project["version"] as? Int { throw APIError("stale") }
            if let clientID=project["customer"] as? Int,let expected=body["customerVersion"] as? Int,
               clients[clientID]?["version"] as? Int != expected { throw APIError("stale") }
            var details=q["details"] as? Object ?? [:]
            details["to"]=addressee(key);q["details"]=details;q["sent"]=now
            if project["stage"] as? String=="following" { project["stage"]="quoted" }
        } else if state=="accepted" {
            guard !quotes(key).contains(where:{ $0["state"] as? String=="accepted" }) else { throw APIError("already_accepted") }
            if (q["valid_until"] as? String ?? "") < LS.day(),body["confirm"] as? Bool != true { throw APIError("quote_expired") }
            if (payments[key] ?? []).contains(where: { $0["currency"] as? String != q["currency"] as? String }) {
                throw APIError("other_currency")
            }
            project["stage"]="preparing";q["decided"]=now
        } else if prior=="accepted" {
            guard me.isOwner else { throw APIError("owner_only") }
            project["stage"]="quoted"
        }
        q["state"]=state;q["version"]=version;offers[id]=q
        if project["stage"] as? String != jobs[key]?["stage"] as? String { syncInquiry(project) }
        jobs[key]=project
        var history:Object=["to":state]
        for field in ["currency","number","total"] { history[field]=q[field] }
        event(key,"quote",history,me)
        return ["ok":true]
    }

    private func report(_ body:Object) -> Object {
        let first=body["from"] as? String ?? LS.day()
        let last=body["to"] as? String ?? LS.day()
        let period=first...max(first,last)
        func included(_ value:Any?) -> Bool {
            guard let t=value as? Int else {return false}
            return period.contains(LS.day(Date(timeIntervalSince1970:TimeInterval(t))))
        }
        let sent=offers.values.filter { included($0["sent"]) }
        let accepted=offers.values.filter { $0["state"] as? String == "accepted" && included($0["decided"]) }
        let collected=payments.values.flatMap { $0 }.filter { period.contains($0["paid_on"] as? String ?? "") }
        let sourceGroups=Dictionary(grouping:jobs.values.filter{included($0["created"])}){ $0["source"] as? String ?? "other" }
        let sources:[Object]=sourceGroups.map { source,list in
            let wins=list.filter { value in quotes(value["number"] as? String ?? "").contains { $0["state"] as? String == "accepted" } }
            return ["source":source,"n":list.count,"won":wins.count]
        }
        func grouped(_ entries:[Object], by key:String)->[Object] {
            Dictionary(grouping:entries) { $0["currency"] as? String ?? "CNY" }.map { currency,list in
                ["currency":currency,"amount":list.reduce(0){$0+($1[key] as? Int ?? 0)},"n":list.count]
            }
        }
        return ["from":first,"to":last,"sources":sources,"sent":grouped(sent,by:"total"),"agreed":grouped(accepted,by:"total"),
                "received":grouped(collected,by:"amount"),"lost":0]
    }
}
