import SwiftUI

struct PerformanceReport: Decodable {
    struct Source:Decodable,Identifiable {
        let source:String
        let n,won:Int
        var id:String { source }
    }
    let from,to:String
    let sent,agreed,received:[CurrencyAmount]
    let sources:[Source]
    let lost:Int
}

struct PerformanceView: View {
    @EnvironmentObject private var session:AppSession
    @State private var months=1
    @State private var output:PerformanceReport?
    @State private var token=UUID()
    @State private var loading=false
    @State private var errorText:String?

    var body: some View {
        ScrollView {
            VStack(alignment:.leading,spacing:16) {
                Picker("时间区间",selection:$months) {
                    Text("本月").tag(1);Text("近 3 个月").tag(3);Text("近 12 个月").tag(12)
                }.pickerStyle(.segmented)
                if loading {ProgressView("载入统计")}
                if let errorText {ErrorPanel(message:errorText){Task{await load()}}}
                if let report=output {
                    Text(report.from+" — "+report.to+" · 成都时间").font(.footnote).foregroundStyle(.secondary)
                    amounts("发出报价",symbol:"paperplane",report.sent,unit:"份")
                    amounts("客户确认",symbol:"checkmark.seal",report.agreed,unit:"份")
                    amounts("实收净额",symbol:"banknote",report.received,unit:"笔")
                    SalesCard(title:"客户来源",icon:"person.2") {
                        if report.sources.isEmpty {Text("该时段没有新增业务单。").foregroundStyle(.secondary)}
                        ForEach(report.sources) { source in
                            HStack {
                                Text(SalesFilter.sources[source.source] ?? source.source)
                                Spacer()
                                Text("新增 "+String(source.n)+" · 成交 "+String(source.won)).monospacedDigit()
                            }
                        }
                        Text("本期标记未成交 "+String(report.lost)+" 单").font(.footnote).foregroundStyle(.secondary)
                    }
                }
            }.lsReader()
        }
        .background(Color.lsCanvas).navigationTitle("经营统计").lsInlineTitle()
        .task(id:months){await load()}.refreshable{await load()}
    }

    private func amounts(_ label:String,symbol:String,_ items:[CurrencyAmount],unit:String)->some View {
        SalesCard(title:label,icon:symbol){
            if items.isEmpty {Text("本期暂无记录").foregroundStyle(.secondary)}
            ForEach(items) { amount in
                ViewThatFits(in:.horizontal) {
                    HStack { amountLabel(amount);Spacer();count(amount,unit) }
                    VStack(alignment:.leading){amountLabel(amount);count(amount,unit)}
                }
            }
        }
    }

    private func amountLabel(_ entry:CurrencyAmount)->some View {
        Text(LS.money(entry.amount,entry.currency))
            .foregroundStyle(entry.amount < 0 ? Color.red : .primary)
            .font(.title2.bold().monospacedDigit())
    }
    private func count(_ entry:CurrencyAmount,_ unit:String)->some View {
        Text(entry.currency+" · "+String(entry.n)+" "+unit).font(.subheadline).foregroundStyle(.secondary)
    }
    private func load() async {
        let request=UUID(),today=Date()
        token=request;loading=true;output=nil;errorText=nil
        defer{if token==request{loading=false}}
        guard let month=LS.calendar.dateInterval(of:.month,for:today)?.start,
              let start=LS.calendar.date(byAdding:.month,value:1-months,to:month) else {return}
        do {
            let report:PerformanceReport=try await session.request("report",["from":LS.day(start),"to":LS.day(today)])
            if request==token,!Task.isCancelled{output=report}
        }catch is CancellationError{}catch{if request==token{errorText=error.localizedDescription}}
    }
}
