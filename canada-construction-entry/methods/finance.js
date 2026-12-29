const CASES=@PRESETS@;
const fmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:0});
const currency=n=>(n<-.001?'−':'')+'$'+fmt.format(Math.abs(n));
const decimalFormat=new Intl.NumberFormat('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
const decimal=n=>decimalFormat.format(n);
const MAP={
 mainfields:[
 ['people','作业人数',1,1000,1],['international','其中境外引进',0,1000,1],['periods_4w','四周周期个数',1,100,1],['days','开票后回款天数',0,730,1],
 ['quote','客户税前报价，留空用目标价',0,1e11,0,'wide'],['cash_collateral_CAD','实际冻结现金'],['utilisation','可结算人时比例 %',1,100]],
 labourfields:[['base_wage','基本时薪'],['holiday_rate','假日薪酬 %',0,100],['benefits_per_hour','每小时福利'],['burden_per_hour','每小时雇主附加'],['onboarding_per_hire','境外引进每人一次'],['support_per_hire_per4w','境外每人每四周']],
 fixedfields:[['setup_CAD','登记、合同和会计'],['tender_CAD','获客和投标'],['insurance_CAD','保险费'],['bond_premium_CAD','保函保费'],['mobilisation_CAD','动员、初装与质安'],['material_prebuy_CAD','材料预付']],
 runfields:[['management_per4w_CAD','现场和监督'],['equipment_per4w_CAD','机具和能耗'],['materials_per4w_CAD','增购材料'],['overhead_per4w_CAD','间接与融资费用']],
 riskfields:[['target_margin','目标利润率 %',0,95],['contingency','风险准备 %',0,100],['holdback','留置比例 %',0,100],['release','完工后释放天数',0,1460,1],['withhold','整笔服务预扣 %',0,100],['tax','销售税缓冲率 %',0,100]]
};
const fields=new Map();
let currentCase='B',lastFlow=[];
for(const [id,group] of Object.entries(MAP)){
 for(const [k,name,min=0,max=1e9,whole=0,cls=''] of group){
  const l=el('label',cls,name),input=el('input');input.id='v-'+k;input.type='number';
  input.step=whole?'1':'any';input.min=min;input.max=max;
  input.inputMode=whole?'numeric':'decimal';input.oninput=refresh;
  if(k==='quote')input.placeholder='自动采用目标报价';
  fields.set(k,{input,name,pct:name.endsWith('%')});l.append(input);$(id).append(l);
 }
}
function loadCase(code){
 currentCase=code;
 const p={...CASES.find(r=>r.case===code),days:35,release:112,withhold:0,tax:.13,quote:''};
 for(const [id,{input,pct}] of fields)input.value=pct?Number((Number(p[id])*100).toFixed(6)):p[id];
 for(const b of all('[data-case]'))b.setAttribute('aria-pressed',String(b.dataset.case===code));
 refresh();
}
function model(p,lag){
 const workerHours=160*p.people,periods=p.periods_4w;
 const hours=workerHours*periods*p.utilisation;
 const wage=p.base_wage*(1+p.holiday_rate)+p.benefits_per_hour+p.burden_per_hour;
 const fixed=MAP.fixedfields.reduce((a,[k])=>a+p[k],0)+p.international*p.onboarding_per_hire;
 const running=MAP.runfields.reduce((a,[k])=>a+p[k],0)+p.international*p.support_per_hire_per4w+wage*workerHours;
 const cost=fixed+periods*running,extra=cost*p.contingency,allIn=cost+extra;
 const target=allIn/(1-p.target_margin),used=p.quote??target;
 const part=used/periods,ret=part*p.holdback,principal=part-ret,pay=principal*(1-p.withhold);
 const flow=[[0,'开工前支出',fixed,0,0]];
 for(let n=0;n<4*periods;n++)flow.push([n*7,'周初支出',running/4,0,0]);
 for(let n=1;n<=periods;n++)flow.push([28*n,'进度开票',0,0,ret],[28*n+lag,'进度实收',0,pay,0]);
 const released=28*periods+Math.max(p.release,lag+1);
 flow.push([released,'留置释放',0,ret*periods*(1-p.withhold),-ret*periods]);
 flow.sort((a,b)=>a[0]-b[0]||b[3]-a[3]);
 let bal=0,peak=0,peakDay=0,pending=0;
 const ledger=flow.map(([day,label,out,inc,locked])=>{
  bal+=inc-out;pending+=locked;
  if(bal< -peak-.00001){peak=-bal;peakDay=day}
  return [day,label,out,inc,bal,Math.abs(pending)<.001?0:pending];
 });
 const basis=peak+extra+p.cash_collateral_CAD;
 const cover=Math.min(periods,Math.max(0,Math.ceil((lag-28)/28)));
 const bridge=cover*principal*p.tax;
 return {lag,periods,hours,wage,fixed,running,cost,extra,allIn,target,used,pay,ret:ret*periods,ledger,peak,peakDay,basis,bridge,total:basis+bridge,profit:used-allIn,bal,released};
}
function graph(m){
 const svg=$('plot');svg.replaceChildren();
 function draw(tag,props,text){
   const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
   for(const [k,v] of Object.entries(props))e.setAttribute(k,v);
   if(text!==undefined)e.textContent=text;svg.append(e);return e;
 }
 const high=Math.max(0,...m.ledger.map(a=>a[4])),low=-m.peak;
 const range=Math.max(1,high-low);
 const x=v=>85+437*v/m.released,y=v=>20+186*(high-v)/range;
 const pts=[[0,0],...m.ledger.map(row=>[row[0],row[4]])];
 const path=pts.map(([d,v],i)=>i?'H'+x(d)+'V'+y(v):'M'+x(d)+' '+y(v)).join(' ');
 const tick=n=>Math.abs(n)>=1e8?(n/1e8).toFixed(1)+'亿':Math.abs(n)>=1e4?(n/1e4).toFixed(1)+'万':fmt.format(n);
 for(let i=0;i<5;i++){
   const v=high-i*range/4;
   draw('line',{x1:85,x2:522,y1:y(v),y2:y(v),stroke:'#dce3e1'});
   draw('text',{x:76,y:y(v)+4,'text-anchor':'end'},tick(v));
   draw('text',{x:x(m.released*i/4),y:232,'text-anchor':'middle'},Math.round(m.released*i/4)+'天');
 }
 draw('path',{d:path+'V'+y(0)+'Z',fill:'#dce7eb','fill-opacity':'.74'});
 draw('line',{x1:85,x2:522,y1:y(0),y2:y(0),stroke:'#71828a','stroke-dasharray':'4 4'});
 draw('path',{d:path,stroke:'#1a4f71','stroke-width':'2.3',fill:'none','stroke-linejoin':'round'});
 draw('circle',{cx:x(m.peakDay),cy:y(-m.peak),r:5,fill:'#b64026',stroke:'white','stroke-width':1.4});
 $('chartnote').textContent='未含质押、风险准备及销售税。负数为尚未弥补的垫款。';
 $('plotlegend').textContent='红点为第 '+m.peakDay+' 天的最大缺口 '+currency(m.peak)+'，虚线为收支平衡。';
}
function addRow(t,values){
 const row=el('tr');
 values.forEach((x,i)=>row.append(el(i?'td':'th','',String(x))));t.append(row);
}
const ledgerPanel=$('ledger').closest('details');
let displayedFlow;
function renderLedger(){
 if(displayedFlow===lastFlow)return;
 const table=$('ledger');
 // The period count determines the row count. A date or quote edit can
 // change only part of a long open ledger, and collateral changes none of it.
 if(displayedFlow?.length===lastFlow.length){
   lastFlow.forEach((row,i)=>{
     const previous=displayedFlow[i];
     for(let j=0;j<row.length;j++){
       if(row[j]===previous[j])continue;
       const cell=table.rows[i].cells[j],value=j<2?String(row[j]):decimal(row[j]);
       if(cell.textContent!==value)cell.textContent=value;
     }
   });
 }else{
   const fragment=document.createDocumentFragment();
   for(const [d,t,...nums] of lastFlow)addRow(fragment,[d,t,...nums.map(decimal)]);
   table.replaceChildren(fragment);
 }
 displayedFlow=lastFlow;
}
ledgerPanel.addEventListener('toggle',()=>{if(ledgerPanel.open)renderLedger();});
addEventListener('beforeprint',renderLedger);
const firstReceipt=m=>m.pay>0?'第 '+(28+m.lag)+' 天':'无进度实收';
function refresh(){
 const p={};let error='';const summary=[];
 for(const [k,{input,name,pct}] of fields){
   const blank=input.value.trim()==='';
   const invalid=(!input.validity.valid||(!input.value&&k!=='quote'));
   if(invalid&&!error)error=name+' 需在 '+input.min+' 至 '+input.max+' 之间'+(input.step==='1'?'，并填写整数。':'。');
   input.setAttribute('aria-invalid',String(invalid));
   p[k]=blank&&k==='quote'?null:Number(input.value)/(pct?100:1);
   summary.push(name+' '+(input.value||'自动'));
 }
 if(!error&&p.international>p.people)error='引进人数不能超过总人数。';
 $('v-international').setAttribute('aria-invalid',String(p.international>p.people||$('v-international').getAttribute('aria-invalid')==='true'));
 $('badnumber').hidden=!error;$('badnumber').textContent=error;
 $('answer').hidden=!!error;$('moneytable').hidden=!!error;
 $('summaryfields').textContent=error?'':summary.join('　·　');
 if(error){lastFlow=[];return}
 const m=model(p,p.days);
 $('totalcash').textContent=currency(m.total);$('target').textContent=currency(m.target);
 $('profit').textContent=currency(m.profit);$('profit').classList.toggle('negative',m.profit<0);
 graph(m);
 const values=[
 ['使用的报价',currency(m.used)],['含风险盈亏线',currency(m.allIn)],
 ['预计销售利润率',m.used?(100*m.profit/m.used).toFixed(2)+'%':'无收入'],
 ['每付薪人时成本，仅直接用工','$'+decimal(m.wage)],['每有效人时目标价，含工料','$'+decimal(m.target/m.hours)],
 ['开工前支出＋冻结现金',currency(m.fixed+p.cash_collateral_CAD)],['每四周经营支出',currency(m.running)],
 ['首次收进度款',firstReceipt(m)],['每笔进度净到账',currency(m.pay)],['累计应收留置款',currency(m.ret)],
 ['完整预扣占用',currency(m.used*p.withhold)],['基础现金缺口',currency(m.peak)],
 ['现金质押',currency(p.cash_collateral_CAD)],['风险准备',currency(m.extra)],['销售税缓冲',currency(m.bridge)]
 ];
 $('figures').replaceChildren();
 for(const [k,v] of values)$('figures').append(el('dt','',k),el('dd','',v));
 $('calcwarn').textContent=(m.profit<0?'所填报价低于含风险成本，请重新核价。':'')+(p.withhold?'预扣已减少实收，不预设何时退还。':'')+'费用以表内假设为限，未包含中方专项备用金或未列明的待工与补考。';
 const delays=$('delays');delays.replaceChildren();
 for(const d of [...new Set([35,65,95,p.days])].sort((a,b)=>a-b)){
   const a=d===p.days?m:model(p,d);addRow(delays,[d+' 天',firstReceipt(a),currency(a.peak),currency(a.basis),currency(a.total)]);
   if(d===p.days)delays.lastElementChild.className='current-row';
 }
 lastFlow=m.ledger;
 if(ledgerPanel.open)renderLedger();
}
for(const b of all('[data-case]'))b.onclick=()=>loadCase(b.dataset.case);
$('restore').onclick=()=>loadCase(currentCase);
$('savecsv').onclick=()=>{
 if(!lastFlow.length)return;
 const body=['日数,事项,支出CAD,实收CAD,累计经营现金CAD,留置款余额CAD',...lastFlow.map(([d,t,...nums])=>[d,t,...nums.map(n=>n.toFixed(2))].join(','))].join('\r\n');
 saveFile('项目现金流-'+currentCase+'-'+$('v-days').value+'天.csv','\ufeff'+body,'text/csv;charset=utf-8');
};
loadCase('B');
if(location.hash==='#finance')go();
