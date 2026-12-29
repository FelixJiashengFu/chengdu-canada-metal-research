// Workbench, jobs, customers and reports.
import {$,afterDialogs,ask,at,badge,button,call,channelNames,clearSearch,contactLink,dateOf,el,empty,facts,field,flow,go,icon,link,guard,make,newRequestId,notice,onPage,pagedList,quoteStates,run,saveOver,select,sheet,sources,stages,stamp,today,working} from './kit.js';
import {productName,products,unitName,units} from './products.js';
import {money} from './money.js';

const heading=(eyebrow,title,...actions)=>el('div',{class:'heading'},el('div',{},el('p',{class:'eyebrow'},eyebrow),el('h1',{tabindex:'-1'},title)),el('div',{class:'actions'},actions));
const dueText=due=>due?due<today()?'逾期 '+due.slice(5):due===today()?'今天跟进':'跟进 '+due.slice(5):'';
const dueClass=due=>due&&due<=today()?'due late':'due';
const order=['CNY','CAD','USD'];
const amounts=rows=>rows.length?[...rows].sort((a,b)=>order.indexOf(a.currency)-order.indexOf(b.currency)).map(r=>money(r.amount,r.currency)).join('　'):'¥0.00';

function dealRow(deal){
  // An almost-paid deal must not read “100%” while a balance is still due.
  const paid=deal.total?Math.min(99,Math.round(deal.paid/deal.total*100)):0;
  return el('a',{class:'row deal-row',href:'#/deal/'+deal.number,onclick:event=>{
    if(event.metaKey||event.ctrlKey||event.shiftKey){return;}
    event.preventDefault();go('deal/'+deal.number);
  }},
  el('span',{class:'main'},el('strong',{},deal.title||'未填项目名称'),el('small',{},[deal.name,deal.company,deal.location].filter(Boolean).join(' · '))),
  badge(deal.stage),
  el('span',{class:dueClass(deal.due)},dueText(deal.due)),
  deal.total!==undefined&&el('span',{class:'sum'},deal.total===null?Number.isFinite(deal.offered)?[el('b',{},money(deal.offered,deal.offer_currency)),el('small',{},'待客户确认')]:el('small',{},'未报价'):[el('b',{},money(deal.total,deal.currency)),el('small',{},deal.paid>=deal.total?'已收齐':'已收 '+paid+'%')]),
  el('small',{class:'no'},deal.number));
}

const card=(path,label,value,note,cls='')=>el('a',{class:'card '+cls,href:'#/'+path,onclick:e=>{e.preventDefault();go(path);}},el('span',{},label),el('b',{},value),el('small',{},note));
const tile=(label,rows,unit)=>el('div',{class:'card'},el('span',{},label),el('b',{},amounts(rows)),el('small',{},rows.reduce((n,x)=>n+x.n,0)+' '+unit));
/** What an assistant asks for, described from the step itself. Its own words are shown as such. */
const tooMuch={title:'收款超过合同金额',text:'登记后，已收款会高于客户确认的报价。确定金额没有填错吗？',action:'金额没错，登记'};
function proposalText({action,step,quote}){
  if(action==='payment-add'){return (step.kind==='refund'?'登记退款 ':'登记收款 ')+money(step.cents,step.currency)+'，日期 '+step.date;}
  if(action==='deal-move'){return '把进度从「'+stages[step.from]+'」改为「'+stages[step.stage]+'」';}
  return '把报价 '+(quote?.number||'')+(quote?'（'+money(quote.total,quote.currency)+'）':'')+' 标记为「'+quoteStates[step.state]+'」';
}
/** What the assistant wrote itself. It is shown apart from the step, because it may be wrong. */
const assistantSays=({why,step})=>[['说明',why],['填写的原因',step.reason],['填写的付款方式',step.method]].flatMap(([what,words])=>words?['AI '+(what==='说明'?'的说明':what)+'：'+words.replaceAll(/\s+/g,' ')]:[]);
const warning=({action,stage,outdated,booked})=>outdated?(action==='deal-move'?'业务单现在是「'+stages[stage]+'」，':'报价或项目资料后来改过，')+'这条请求不能再执行，请拒绝。':booked?'注意：这一天已经登记过同样金额的款项，请先核对是不是同一笔。':'';
/** Two steps ask once more, in the same words as when a person does them. */
const sure=({action,step},error)=>error==='overpaid'?tooMuch:error==='quote_expired'&&action==='quote-move'&&step.state==='accepted'?{title:'报价已过有效期',text:'客户仍按这个价格确认吗？',action:'按原价确认'}:null;
function proposalList(list,again){
  const decide=(item,agree)=>async()=>{
    if(agree&&!await ask({title:'确认执行',text:item.job+'\n'+proposalText(item)+'。\n\n'+(item.booked?warning(item)+'\n\n':'')+assistantSays(item).join('\n')+'\n\n执行后和您亲自操作一样，会记在您名下。',action:'同意并执行'})){return;}
    try{await call('proposal-decide',{id:item.id,agree});}
    catch(error){
      const question=sure(item,error.message);
      if(!question){throw error;}
      if(!await ask(question)){return;}
      await call('proposal-decide',{id:item.id,agree,confirm:true});
    }
    await again();notice(agree?'已执行。':'已拒绝，没有做任何改动。');
  };
  return el('section',{class:'box asked'},el('h2',{},'AI 助手提请您确认'),el('p',{class:'note'},'同意之前不会有任何改动。AI 的说明可能有误，请以每条加粗的操作内容为准。'),
    list.map(item=>el('div',{class:'entry'},el('span',{class:'main'},el('strong',{},proposalText(item)),el('small',{},link(item.job,'deal/'+item.job),' · '+item.by+' · '+stamp(item.created)),warning(item)&&el('small',{class:'warn'},warning(item)),assistantSays(item).map(words=>el('small',{},words))),
      el('span',{class:'actions'},button('拒绝','text',decide(item,false)),!item.outdated&&button('同意','outline',decide(item,true))))));
}
export async function home(root,me){
  const active=onPage(),[now,{proposals}]=await Promise.all([call('overview',{preview:true}),call('proposals')]);
  if(!active()){return;}
  // An open tab can be served by the previous Worker during a rollout.
  if(!Array.isArray(now.dueDeals)||!Array.isArray(now.recentDeals)){
    const [due,recent]=await Promise.all([call('deals',{due:true}),call('deals',{stage:'open'})]);
    if(!active()){return;}
    now.dueDeals=due.deals.slice(0,8);now.dueMore=due.deals.length>8;
    now.recentDeals=recent.deals.slice(0,8);now.recentMore=recent.deals.length>8;
  }
  const open=flow.slice(0,-1).reduce((n,s)=>n+(now.stages[s]||0),0);
  const start=heading((now.today||today()).replaceAll('-','.')+' · 成都时间',me.name+'，您好',button('新建业务单','primary',()=>newDeal(me)));
  const refresh=button([icon('v-refresh'),'刷新'],'text refresh-home',()=>go('home'),{'aria-label':'刷新工作台'});
  start.querySelector('.eyebrow').append(refresh);
  root.replaceChildren(
    start,
    proposals.length?proposalList(proposals,()=>home(root,me)):'',
    el('div',{class:'cards'},
      card('orders','新询价',String(now.fresh),now.fresh?'官网提交，待处理':'没有未处理的询价',now.fresh?'hot':''),
      card('deals/due','今天要跟进',String(now.due.n),now.due.n?'其中我负责 '+now.due.mine+' 项':'今天没有到期的跟进',now.due.n?'hot':''),
      card('deals/open','进行中',String(open),'从跟进到安装的业务单'),
      card('deals/owing','待收款',amounts(now.owing),now.owing.length?now.owing.reduce((n,r)=>n+r.n,0)+' 个业务单未收齐':'没有未收款项')),
    el('div',{class:'pipeline',role:'group','aria-label':'各阶段业务单数量'},
      [...flow,'lost'].map(stage=>button([el('b',{},String(now.stages[stage]||0)),stages[stage]],'',()=>go('deals/'+stage)))),
    el('div',{class:'two'},
      el('section',{class:'box'},el('h2',{},'今天要跟进'),now.dueDeals.length?el('div',{class:'rows'},now.dueDeals.map(dealRow)):empty('都跟进完了','给业务单设好下次跟进日期，到期会出现在这里。'),
        now.dueMore&&link('查看全部','deals/due')),
      el('section',{class:'box'},el('h2',{},'最近的业务单'),now.recentDeals.length?el('div',{class:'rows'},now.recentDeals.map(dealRow)):empty('暂无进行中的业务单','创建新业务单，或从全部业务单查看历史记录。',link('全部业务单','deals/all')),
        now.recentMore&&link('查看全部','deals/open'))));
}

const filters=[['open','进行中'],['due','待跟进'],['following','跟进中'],['quoted','已报价'],['working','执行中'],['owing','待收款'],['done','已完成'],['lost','未成交'],['all','全部']];
const query=(name,mine)=>({...(name==='due'?{due:true}:name==='owing'?{owing:true}:name==='all'?null:{stage:name}),mine});
export async function dealsPage(root,name,me,saved){
  const chosen=Object.keys(stages).includes(name)||filters.some(f=>f[0]===name)?name:'open';
  const search=el('input',{type:'search',id:'deal-search',enterkeyhint:'search',maxlength:60,placeholder:'项目、客户、电话尾号或单号',value:saved?.search||'','aria-label':'搜索业务单'});
  const mine=el('input',{type:'checkbox',checked:saved?.mine}),rows=el('div',{class:'rows framed'}),more=button('载入更多','outline center');
  more.hidden=true;
  const result=el('p',{class:'search-note',role:'status',hidden:true});
  const load=pagedList('deals',()=>{
    const q=search.value.trim();
    return q?{q,mine:mine.checked}:query(chosen,mine.checked);
  },(data,next,{q})=>{
    if(!next){rows.replaceChildren();}
    result.hidden=!q;
    result.textContent=q?'正在搜索全部阶段，清空搜索后恢复阶段筛选。':'';
    for(const chip of root.querySelectorAll('.chips button')){chip.setAttribute('aria-pressed',String(!q&&chip.dataset.stage===chosen));}
    rows.append(...data.deals.map(dealRow));
    if(!rows.childElementCount&&!data.next){rows.append(q?empty('没有找到','至少输入两个字。按电话查找时，请输入完整号码或后四位。'):empty('这里还没有业务单','把询价转成业务单，或直接新建一张。'));}
    more.hidden=!data.next;
    return data.next;
  },null,rows);
  more.onclick=run(()=>load(true),more);mine.onchange=run(()=>load());
  root.replaceChildren(heading('跟进、报价、执行和收款','业务单',button('新建业务单','primary',()=>newDeal(me))),
    el('form',{class:'searchbar',role:'search',onsubmit:run(()=>load())},search,el('button',{type:'submit',class:'outline'},'搜索'),el('label',{class:'check'},mine,'只看我负责的')),
    el('div',{class:'chips'},(filters.some(f=>f[0]===chosen)?filters:[...filters,[chosen,stages[chosen]]]).map(([key,text])=>el('button',{type:'button','data-stage':key,'aria-pressed':String(key===chosen),onclick:run(()=>go('deals/'+key))},text))),
    result,rows,more);
  clearSearch(search,load);
  await load.restore(saved?.pages);
}

const column=(kind,label,node)=>el('label',{class:'cell cell-'+kind},el('span',{},label),node);

/** Editable list of products. Used for a job and, with prices, for a quotation. */
export function rowEditor(rows,{priced=false,priceOf=()=>''}={}){
  const names=$('product-names');
  if(!names.childElementCount){names.append(...Object.entries(products).map(([id,p])=>el('option',{value:p[0]},id)));}
  const byName=new Map(Object.entries(products).map(([id,p])=>[p[0],id]));
  const box=el('div',{class:'lines'}),tools=el('div',{class:'line-tools'});
  const changed=()=>box.dispatchEvent(new Event('change',{bubbles:true}));
  const append=button('＋ 添加一行','text',()=>{
    const line=add();
    if(line){line.querySelector('input').focus();}
  });
  let removed;
  const undo=button('撤销删除','text',()=>{
    if(!removed){return;}
    const {line,index,placeholder}=removed;
    if(placeholder?.isConnected&&!placeholder.active()){placeholder.remove();}
    if(box.childElementCount>=100){notice('最多 100 行，请先留出空行。');return;}
    box.insertBefore(line,box.children[index]||null);
    removed=null;undo.hidden=true;
    changed();
    line.querySelector('input').focus();
  });
  undo.hidden=true;tools.append(append,undo);
  function add(row={id:'',name:'',spec:'',quantity:'',unit:'set',price:''}){
    if(box.childElementCount>=100){notice('每单最多 100 行。');return null;}
    const name=el('input',{class:'l-name',list:'product-names',maxlength:80,value:productName(row),placeholder:'产品或服务','aria-label':'名称'});
    const spec=el('input',{class:'l-spec',maxlength:300,value:row.spec,placeholder:'规格、材质、尺寸','aria-label':'规格'});
    const quantity=el('input',{class:'l-qty',inputmode:'decimal',maxlength:20,value:row.quantity,placeholder:'数量','aria-label':'数量'});
    const unit=select(Object.entries(units).map(([key,u])=>[key,u[0]]),row.unit,{class:'l-unit','aria-label':'单位'});
    const price=priced&&el('input',{class:'l-price',inputmode:'decimal',maxlength:20,value:row.price||'',placeholder:'单价','aria-label':'单价'});
    const total=priced&&el('output',{class:'l-total','aria-label':'行金额'});
    const remove=el('button',{type:'button',class:'text remove-line','aria-label':'删除这一行'},'删除');
    const line=el('div',{class:priced?'line priced':'line'},
      column('name','名称',name),column('spec','规格',spec),column('qty','数量',quantity),
      column('unit','单位',unit),priced&&column('price','单价',price),total,remove);
    remove.onclick=()=>{
      const index=[...box.children].indexOf(line);
      line.remove();
      removed={line,index,placeholder:box.childElementCount?null:add()};
      undo.hidden=false;
      changed();
      (box.children[index]||box.lastElementChild).querySelector('input').focus({preventScroll:true});
    };
    line.read=()=>{
      const typed=name.value.trim(),id=byName.get(typed)||'';
      return {id,name:id?'':typed,spec:spec.value.trim(),quantity:quantity.value.trim(),unit:unit.value,...(priced?{price:price.value.trim()}:null)};
    };
    line.active=()=>Boolean(name.value.trim()||spec.value.trim()||quantity.value.trim()||price?.value?.trim());
    line.total=text=>{if(total&&total.textContent!==text){total.textContent=text;}};
    // Remember whether this field is still a suggestion. An explicit edit
    // (even to the same number) must survive changes to the product or currency.
    let suggested=priced&&Boolean(price.value)&&price.value===priceOf(row.id);
    if(priced){price.oninput=()=>{suggested=false;};}
    name.onchange=()=>{
      const id=byName.get(name.value.trim());
      if(id){unit.value=products[id][2];}
      if(priced&&(suggested||!price.value.trim())){
        price.value=id?priceOf(id):'';
        suggested=Boolean(price.value);
      }
    };
    line.reprice=now=>{
      const id=byName.get(name.value.trim())||'',listed=suggested;
      if(suggested){price.value='';}
      const typed=Boolean(price.value.trim());
      if(!typed){price.value=now(id);suggested=Boolean(price.value);}
      return {listed,typed};
    };
    box.append(line);
    return line;
  }
  (rows.length?rows:[undefined]).forEach(row=>add(row));
  const lines=()=>[...box.children].filter(line=>line.active());
  return {node:el('div',{},box,tools),box,lines,read:()=>lines().map(line=>line.read()),reprice:now=>[...box.children,...(removed?[removed.line]:[])].map(line=>line.reprice(now))};
}

function contactEditor(contacts){
  const box=el('div',{class:'contacts'});
  const add=(c={method:'phone',value:''})=>{
    const method=select(Object.entries(channelNames),c.method,{'aria-label':'联系渠道'}),value=el('input',{maxlength:160,value:c.value,'aria-label':'联系方式'});
    const updateMode=()=>{value.inputMode=method.value==='phone'?'tel':method.value==='email'?'email':'text';};
    method.onchange=updateMode;updateMode();
    const row=el('div',{class:'contact'},method,value,el('button',{type:'button',class:'text','aria-label':'删除联系方式',onclick:()=>{row.remove();box.dispatchEvent(new Event('change',{bubbles:true}));}},'删除'));
    row.read=()=>({method:method.value,value:value.value.trim()});box.append(row);
  };
  (contacts.length?contacts:[undefined]).forEach(c=>add(c));
  return {node:el('div',{class:'field'},el('span',{},'联系方式'),box,button('＋ 添加联系方式','text',()=>add())),read:()=>[...box.children].flatMap(r=>{const c=r.read();return c.value?[c]:[];})};
}
function customerForm(d={name:'',company:'',contacts:[],address:'',notes:'',language:'zh'}){
  const name=el('input',{maxlength:60,required:true,value:d.name}),company=el('input',{maxlength:100,value:d.company}),address=el('input',{maxlength:200,value:d.address});
  const notes=el('textarea',{rows:2,maxlength:1000,value:d.notes}),language=select([['zh','中文'],['en','英文']],d.language),contacts=contactEditor(d.contacts);
  return {node:el('div',{},el('div',{class:'pair'},field('称呼',name),field('公司',company)),contacts.node,el('div',{class:'pair'},field('地址',address),field('报价语言',language)),field('备注',notes)),
    read:()=>({name:name.value,company:company.value,contacts:contacts.read(),address:address.value,notes:notes.value,language:language.value})};
}
async function memberOptions(empty='暂不指定'){
  const {members}=await call('members');
  return [['',empty],...members.filter(m=>m.active&&!m.attendanceOnly).map(m=>[String(m.id),m.name])];
}
export async function newDeal(me,customer=null){
  const active=onPage();
  const people=await memberOptions(),person=customer?null:customerForm(),title=el('input',{maxlength:100,placeholder:'例如：某某大厦一层大堂'}),location=el('input',{maxlength:130}),delivery=el('input',{type:'date'});
  if(!active()){return;}
  const requestId=newRequestId(),source=select(Object.entries(sources).filter(([k])=>k!=='web'),'wechat'),assignee=select(people,String(me.id)),due=el('input',{type:'date',value:today()}),notes=el('textarea',{rows:2,maxlength:2000}),rows=rowEditor([]);
  sheet('新建业务单',el('div',{},
    customer?el('p',{class:'note'},'客户　'+customer.name):[el('h3',{},'客户'),el('p',{class:'note'},'联系方式与老客户相同时，会先问您归到哪位客户。'),person.node],
    el('h3',{},'项目'),el('div',{class:'pair'},field('项目名称',title),field('交货地点',location)),
    el('div',{class:'pair three'},field('来源',source),field('负责人',assignee),field('下次跟进',due)),
    el('div',{class:'field'},el('span',{},'产品明细'),rows.node),el('div',{class:'pair'},field('期望交期',delivery),field('其他要求',notes))),
  {action:'建立业务单',wide:true,submit:async()=>{
    const body={requestId,source:source.value,due:due.value,assignee:assignee.value?Number(assignee.value):null,
      details:{title:title.value,location:location.value,delivery:delivery.value,notes:notes.value,rows:rows.read()}};
    let made;
    try{made=await call('deal-new',{...body,...(customer?{customer:customer.id}:{newCustomer:person.read()})});}
    catch(error){
      if(error.message!=='customer_exists'){throw error;}
      const {id,name,company}=error.data,choice=await ask({title:'这个联系方式已有客户档案',action:'归到老客户',second:'另建新客户',
        text:'档案里是「'+[company,name].filter(Boolean).join(' ')+'」。归到他名下时，新填的联系方式会补进档案，这次填的称呼记为本单联系人，公司、地址和备注仍以原档案为准。'});
      if(!choice){return false;}
      made=await call('deal-new',{...body,newCustomer:person.read(),...(choice==='second'?{separate:true}:{customer:id})});
    }
    go('deal/'+made.number);
    if(made.repeated){notice('上一次提交其实已经成功，这是那张业务单，请核对内容。');}
    return true;
  }});
}

const eventText=e=>{
  const b=e.body;
  if(e.kind==='note'){return [b.note,b.assignee!==undefined&&'负责人改为 '+(b.assignee||'未指定'),b.due?'下次跟进 '+b.due:b.due===''&&'取消了下次跟进日期'].filter(Boolean).join('\n');}
  if(e.kind==='stage'){return b.from==='inquiry'?'由官网询价转入': Object.keys(sources).includes(b.from)?'建立业务单，来源 '+sources[b.from]:stages[b.from]+' → '+stages[b.to]+(b.reason?'\n原因　'+b.reason:'');}
  if(e.kind==='quote'){return '报价 '+b.number+'　'+(b.to==='draft'?'新建':quoteStates[b.to])+'　'+money(b.total,b.currency)+(b.reason?'\n原因　'+b.reason:'');}
  if(e.kind==='payment'){return ({in:'收款',refund:'退款',void:'冲销一笔款项'})[b.to]+'　'+money(b.amount,b.currency)+(b.date?'　'+b.date:'')+(b.reason?'\n原因　'+b.reason:'');}
  if(!b.before){return '修改了项目资料';}
  // An assistant's edit keeps what was there, so a person can put it back.
  const {title,location,delivery,notes,rows}=b.before;
  const earlier=[title&&'项目　'+title,location&&'交货地点　'+location,delivery&&'期望交期　'+delivery,notes&&'其他要求　'+notes,
    ...rows.map((row,i)=>(i+1)+'. '+[productName(row),row.spec,row.quantity&&row.quantity+' '+unitName(row.unit)].filter(Boolean).join('　'))].filter(Boolean);
  return ['修改了项目资料。'+(earlier.length?'修改前：':'修改前没有内容。'),...earlier].join('\n');
};
/** `typed` is follow-up text that was not saved yet. It survives when another action redraws the page. */
export async function dealPage(root,number,me,typed=null){
  const active=onPage();
  const [view,people]=await Promise.all([call('deal',{number}),memberOptions()]);
  if(!active()||!at('deal/'+number)){return;}
  const {deal,customer,quotes,events,payments}=view,d=deal.details,c=customer.details,owner=me.role==='owner';
  const again=(saved=false)=>active()?dealPage(root,number,me,saved?null:unsaved()):null;
  // A record changed by someone else is loaded again, so the next click acts on what is shown.
  const act=(path,body)=>call(path,body).catch(async(/** @type {unknown} */ error)=>{if(error.message==='stale'){await again();}throw error;});
  const agreed=quotes.find(q=>q.state==='accepted'),totals=new Map();
  for(const p of payments){if(!p.voided){totals.set(p.currency,(totals.get(p.currency)||0)+(p.kind==='in'?p.amount:-p.amount));}}
  // Only one currency can be held at a time. The server refuses to agree a price in another one.
  const [held,paid]=[...totals].find(([,n])=>n!==0)||[agreed?.currency,0];
  const closed=deal.stage==='done'||deal.stage==='lost';

  async function move(stage){
    let reason='';
    if(stage==='lost'){reason=await ask({title:'标记为未成交',label:'原因',required:true,action:'确认未成交'});if(!reason){return;}}
    if(stage==='done'&&agreed&&paid<agreed.total&&!await ask({title:'还有款项没收齐',text:'尚欠 '+money(agreed.total-paid,agreed.currency)+'。确认完成后，这笔待收款仍会保留在「待收款」里。',action:'仍然完成'})){return;}
    await act('deal-move',{number,stage,reason});await again();
  }
  const steps=el('ol',{class:'steps'},flow.map((stage,i)=>{
    const at=flow.indexOf(deal.stage),state=deal.stage==='lost'?'':i<at?'past':i===at?'now':'';
    // Quoted and agreed are results of what happens to a quotation, so they are not clickable here.
    const can=stage!==deal.stage&&deal.stage!=='lost'&&(agreed?working.has(stage):stage==='following');
    return el('li',{class:state,'aria-current':state==='now'?'step':undefined},can?button(stages[stage],'',()=>move(stage)):el('span',{},stages[stage]));
  }));

  const note=el('textarea',{rows:3,maxlength:2000,placeholder:'电话或上门谈了什么，客户要什么，下一步做什么'}),due=el('input',{type:'date',value:deal.due||''}),assignee=select(people,String(deal.assignee??''));
  if(assignee.value===''&&deal.assignee){assignee.append(el('option',{value:String(deal.assignee)},'已停用的账号'));assignee.value=String(deal.assignee);}
  const written=()=>({...(note.value.trim()?{note:note.value}:null),...(due.value===(deal.due||'')?null:{due:due.value}),...(assignee.value===String(deal.assignee??'')?null:{assignee:assignee.value})});
  const unsaved=()=>Object.keys(written()).length?written():null;
  const mark=()=>{guard.dirty=unsaved()!==null;};
  const quick=(text,days)=>button(text,'text',()=>{due.value=today(days);mark();});
  const follow=el('form',{class:'follow'},field('记录跟进',note),
    el('div',{class:'pair'},field('下次跟进',due),field('负责人',assignee)),
    el('div',{class:'between'},el('span',{class:'quick'},quick('明天',1),quick('3 天后',3),quick('一周后',7)),el('button',{type:'submit',class:'primary'},'保存跟进')));
  if(typed){
    note.value=typed.note||'';if(typed.due!==undefined){due.value=typed.due;}
    if(typed.assignee!==undefined){assignee.value=typed.assignee;}
  }
  let attempt={text:'',requestId:''};
  mark();follow.oninput=mark;follow.onchange=mark;
  follow.onsubmit=run(async()=>{
    // Only what was changed is sent, so a page left open cannot undo a colleague's date.
    const {assignee:person,...rest}=written(),late=rest.due===undefined&&deal.due&&deal.due<=today()&&!closed;
    const text=JSON.stringify([rest,person]);
    // The same note sent twice keeps its key, so a retry after a lost reply is stored once.
    if(attempt.text!==text){attempt={text,requestId:newRequestId()};}
    await act('deal-follow',{number,requestId:attempt.requestId,...rest,...(person===undefined?null:{assignee:person?Number(person):null})});
    await again(true);notice(late?'跟进已保存。下次跟进日期还是 '+deal.due+'，记得改期。':'跟进已保存。');
  },follow.querySelector('[type=submit]'));

  function edit(){
    let {version}=deal;
    const who=el('input',{maxlength:60,value:d.person?.name||''}),method=select(Object.entries(channelNames),d.person?.method||'phone',{'aria-label':'本单联系渠道'}),value=el('input',{maxlength:160,value:d.person?.value||'','aria-label':'本单联系方式'});
    const title=el('input',{maxlength:100,value:d.title}),location=el('input',{maxlength:130,value:d.location}),delivery=el('input',{type:'date',value:d.delivery}),notes=el('textarea',{rows:3,maxlength:2000,value:d.notes}),rows=rowEditor(d.rows);
    sheet('修改项目资料',el('div',{},el('div',{class:'pair'},field('项目名称',title),field('交货地点',location)),el('div',{class:'field'},el('span',{},'产品明细'),rows.node),el('div',{class:'pair'},field('期望交期',delivery),field('其他要求',notes)),
      el('div',{class:'pair'},field('本单联系人',who),el('div',{class:'field'},el('span',{},'联系方式'),el('div',{class:'contact two-part'},method,value))),el('p',{class:'note'},'本单联系人留空时，报价单使用客户档案里的称呼和联系方式。')),
      {wide:true,submit:async()=>{
        const person=who.value.trim()?{name:who.value,method:method.value,value:value.value.trim()}:null;
        const details={title:title.value,location:location.value,delivery:delivery.value,notes:notes.value,rows:rows.read(),person};
        const done=await saveOver(version,v=>call('deal-save',{number,version:v,details}),async()=>{({version}=(await call('deal',{number})).deal);return version;});
        if(!done){return false;}
        await again();return true;
      }});
  }
  async function pay(kind){
    const back=kind==='refund',left=back?paid:agreed.total-paid,currency=back?held:agreed.currency,amount=el('input',{inputmode:'decimal',maxlength:16,required:true,value:!back&&left>0?(left/100).toFixed(2):''}),date=el('input',{type:'date',required:true,value:today(),max:today()}),method=el('input',{maxlength:60,list:'pay-methods'}),memo=el('input',{maxlength:300}),requestId=newRequestId();
    sheet(kind==='in'?'登记收款':'登记退款',el('div',{},el('p',{class:'note'},'只登记账目，不会发起转账。币种 '+currency+(back?'，已收 '+money(paid,currency):'')),
      el('div',{class:'pair'},field('金额',amount),field('日期',date)),!customer.erased&&field('方式',method),el('datalist',{id:'pay-methods'},['对公转账','微信','支付宝','现金','支票','电汇'].map(v=>el('option',{value:v}))),!customer.erased&&field('备注',memo)),
    {action:'登记',submit:async()=>{
      const body={number,kind,currency,...(!back?{quoteId:agreed.id}:null),amount:amount.value,date:date.value,method:method.value,note:memo.value,requestId};
      try{await act('payment-add',body);}
      catch(error){
        if(error.message!=='overpaid'){throw error;}
        if(!await ask(tooMuch)){return false;}
        await act('payment-add',{...body,confirm:true});
      }
      await again();notice('已登记。');
      return true;
    }});
  }
  const paymentRow=p=>el('div',{class:p.voided?'entry voided':'entry'},
    el('span',{class:'main'},el('strong',{},(p.kind==='in'?'':'退款 ')+money(p.amount,p.currency)),el('small',{},[p.paid_on,p.details.method,p.details.note,p.by&&'登记人 '+p.by,p.voided&&'已冲销'].filter(Boolean).join(' · '))),
    owner&&!p.voided&&button('冲销','text',async()=>{
      const refund=p.kind==='refund',amount=money(p.amount,p.currency);
      const reason=await ask({title:refund?'冲销这笔退款':'冲销这笔收款',
        text:p.paid_on+' · '+amount+'。冲销后已收净额将'+(refund?'增加':'减少')+' '+amount+'，原记录保留。',label:'原因',required:true,action:'确认冲销',danger:true});
      if(reason){await act('payment-void',{id:p.id,reason});await again();}
    }));
  const contacts=c.contacts.map(({method,value})=>el('div',{},el('dt',{},channelNames[method]),el('dd',{},contactLink(method,value))));
  const sections=[['报价','offers'],['收款','payments'],['跟进','timeline'],['客户','buyer'],['项目','project']];
  const jump=el('nav',{class:'jump-deal','aria-label':'业务单内跳转'},sections.map(([name,key])=>
    el('button',{type:'button','aria-controls':'deal-'+key,onclick:()=>{
      const part=$('deal-'+key);
      part.focus({preventScroll:true});
      part.scrollIntoView({block:'start'});
    }},name)));

  root.replaceChildren(
    el('div',{class:'crumb'},link([icon('v-back'),'业务单'],'deals/open')),
    heading(deal.number+' · '+sources[deal.source],d.title||'未填项目名称',!closed&&!agreed&&button('未成交','outline',()=>move('lost')),deal.stage==='lost'&&button('恢复跟进','outline',()=>move('following'))),
    deal.stage==='lost'?el('p',{class:'strip plain'},'未成交　'+(deal.closed?dateOf(deal.closed):'')):steps,
    jump,
    el('div',{class:'deal-grid'},
      el('div',{},
        el('section',{class:'box',id:'deal-offers'},el('div',{class:'between'},el('h2',{},'报价'),!closed&&!customer.erased&&button('新做报价','outline',()=>go('quote/new-'+number))),
          quotes.length?quotes.map(q=>el('a',{class:'entry',href:'#/quote/'+q.id,onclick:e=>{e.preventDefault();go('quote/'+q.id);}},el('span',{class:'main'},el('strong',{},money(q.total,q.currency)),el('small',{},q.number+' · 有效期至 '+q.valid_until)),el('span',{class:'badge q-'+q.state},quoteStates[q.state]))):el('p',{class:'note'},'还没有报价。做好后可以打印或存成 PDF 发给客户。')),
        el('section',{class:'box',id:'deal-payments'},el('div',{class:'between'},el('h2',{},'收款'),el('span',{class:'actions'},paid>0&&button('退款','text',()=>pay('refund')),agreed&&button('登记收款','outline',()=>pay('in')))),
          agreed?[el('dl',{class:'figures'},[['合同金额',agreed.total],['已收',paid],['待收',Math.max(0,agreed.total-paid)]].map(([k,v])=>el('div',{},el('dt',{},k),el('dd',{},money(v,agreed.currency))))),el('progress',{max:agreed.total||1,value:Math.max(0,Math.min(paid,agreed.total)),'aria-label':'收款进度'})]:el('p',{class:'note'},paid?'报价已作废，还有已收款 '+money(paid,held)+'。可以登记退款，或在客户确认同币种的新报价后继续抵用。':'客户确认报价后，在这里登记定金和尾款。'),
          payments.map(paymentRow)),
        el('section',{class:'box',id:'deal-timeline'},el('h2',{},'跟进记录'),!customer.erased&&follow,el('ol',{class:'timeline'},events.map(e=>el('li',{class:'e-'+e.kind},el('small',{},stamp(e.at)+(e.by?' · '+e.by:'')),el('p',{},eventText(e))))))),
      el('aside',{},
        el('section',{class:'box',id:'deal-buyer'},el('div',{class:'between'},el('h2',{},'客户'),!customer.erased&&link('客户档案','customer/'+customer.id)),el('dl',{},el('div',{},el('dt',{},'称呼'),el('dd',{},c.name)),c.company&&el('div',{},el('dt',{},'公司'),el('dd',{},c.company)),contacts,
          d.person&&el('div',{},el('dt',{},'本单联系人'),el('dd',{},d.person.name,' ',d.person.value&&contactLink(d.person.method,d.person.value))))),
        el('section',{class:'box',id:'deal-project'},el('div',{class:'between'},el('h2',{},'项目资料'),!customer.erased&&button('修改','text',edit)),
          el('dl',{},facts([['交货地点',d.location],['期望交期',d.delivery],['其他要求',d.notes],['询价单号',deal.inquiry]])),
          d.rows.map((row,i)=>el('div',{class:'item'},el('div',{},el('strong',{},(i+1)+'. '+productName(row)),el('p',{},row.spec||'规格待沟通')),el('span',{},(row.quantity||'待定')+' '+unitName(row.unit)))),
          !d.rows.length&&el('p',{class:'note'},'还没有产品明细。')),
        owner&&!agreed&&!payments.length&&button('删除这张业务单','text danger',async()=>{if(await ask({title:'删除业务单',text:'跟进记录和报价会一起删除，无法恢复。客户档案会保留。'+(deal.inquiry?'官网的原始询价仍在收件箱，需要时请到那里删除。':''),action:'永久删除',danger:true})){await act('deal-delete',{number,confirm:true});if(!active()){return;}guard.dirty=false;go('deals/open');notice('已删除。');}}))));
  for(const key of sections.map(([,id])=>id)){
    const part=$('deal-'+key);
    part.tabIndex=-1;
    part.setAttribute('aria-label',part.querySelector('h2').textContent);
  }
}

function addCustomer(){
  const form=customerForm(),requestId=newRequestId();
  sheet('添加客户',form.node,{submit:async()=>{
    const details=form.read();
    let made;
    try{made=await call('customer-save',{details,requestId});}
    catch(error){
      if(error.message!=='customer_exists'){throw error;}
      const choice=await ask({title:'这个联系方式已有客户档案',text:'档案里是「'+[error.data.company,error.data.name].filter(Boolean).join(' ')+'」。',action:'打开老客户',second:'仍然新建'});
      if(!choice){return false;}
      made=choice==='second'?await call('customer-save',{details,separate:true,requestId}):error.data;
    }
    go('customer/'+made.id);
    if(made.repeated){notice('已打开上次保存的客户档案，请核对资料。');}
    return true;
  }});
}
export async function customersPage(root,saved){
  const search=el('input',{type:'search',enterkeyhint:'search',maxlength:60,value:saved?.search||'',placeholder:'称呼、公司或电话后四位','aria-label':'搜索客户'}),rows=el('div',{class:'rows framed'}),more=button('载入更多','outline center');
  more.hidden=true;
  const load=pagedList('customers',()=>({q:search.value.trim()}),(data,next,{q})=>{
    if(!next){rows.replaceChildren();}
    rows.append(...data.customers.map(c=>el('a',{class:'row customer-row',href:'#/customer/'+c.id,onclick:e=>{e.preventDefault();go('customer/'+c.id);}},
      el('span',{class:'main'},el('strong',{},c.details.name),el('small',{},c.details.company||'个人客户')),el('span',{},c.details.contacts[0]?.value||'—'),el('span',{},c.deals+' 张业务单'))));
    if(!rows.childElementCount&&!data.next){rows.append(q?empty('没有找到','至少输入两个字。按电话查找时，请输入完整号码或后四位。'):empty('还没有客户','询价转成业务单时会自动建档，也可以手动添加。'));}
    more.hidden=!data.next;
    return data.next;
  },null,rows);
  more.onclick=run(()=>load(true),more);
  root.replaceChildren(heading('联系方式和往来记录','客户',button('添加客户','primary',addCustomer)),
    el('form',{class:'searchbar',role:'search',onsubmit:run(()=>load())},search,el('button',{type:'submit',class:'outline'},'搜索')),rows,more);
  clearSearch(search,load);
  await load.restore(saved?.pages);
}
/** The company mailbox is outside this system, so the owner gets a list to search for there. */
const cleanMailbox=(said,list)=>afterDialogs(()=>sheet('还有一步：清理公司邮箱',el('div',{},el('p',{},said),
          el('p',{},'客户如果在官网询过价，公司邮箱里也有一份，系统删不到那里。请在邮箱里逐个搜索下面的联系方式和单号，把找到的邮件删除，包括「已发送」和垃圾箱。超过 90 天的询价没有单号，只能按联系方式查。这份清单只显示一次。'),el('p',{class:'refs'},list.join('\n')))));
export async function customerPage(root,id,me){
  const active=onPage();
  const {customer,deals}=await call('customer',{id:Number(id)});
  if(!active()||!at('customer/'+id)){return;}
  const c=customer.details,form=customerForm(c),save=el('button',{type:'submit',class:'primary'},'保存资料');
  const node=el('form',{class:'box'},el('h2',{},'客户资料'),customer.erased?el('p',{class:'note'},'这位客户的资料已按要求删除，业务单只保留单号、日期和金额。公司邮箱里的询价邮件需要另外删除。'):[form.node,el('div',{class:'dialog-foot'},save)]);
  let {version}=customer;
  guard.dirty=false;node.oninput=()=>{guard.dirty=true;};node.onchange=node.oninput;
  node.onsubmit=run(async()=>{
    const details=form.read(),done=await saveOver(version,v=>call('customer-save',{id:customer.id,version:v,details}),async()=>{({version}=(await call('customer',{id:customer.id})).customer);return version;});
    if(!done){return;}
    await customerPage(root,id,me);notice(done==='latest'?'已载入最新内容。':'已保存。');
  },save);
  root.replaceChildren(el('div',{class:'crumb'},link([icon('v-back'),'客户'],'customers')),
    heading(c.company||'客户档案',c.name,!customer.erased&&button('为他新建业务单','primary',()=>{
      if(guard.dirty){notice('请先保存已修改的客户资料，再新建业务单。');return;}
      return newDeal(me,{id:customer.id,name:c.name});
    })),
    el('div',{class:'deal-grid'},node,el('aside',{},
      el('section',{class:'box'},el('h2',{},'业务单'),deals.length?deals.map(d=>el('a',{class:'entry',href:'#/deal/'+d.number,onclick:e=>{e.preventDefault();go('deal/'+d.number);}},el('span',{class:'main'},el('strong',{},d.number),el('small',{},dateOf(d.created))),badge(d.stage))):el('p',{class:'note'},'还没有业务单。')),
      me.role==='owner'&&!customer.erased&&button('按客户要求删除资料','text danger',async()=>{
        if(!await ask({title:'删除客户资料',text:'称呼、联系方式、跟进记录和明细会永久删除，收件箱里同一联系方式的询价也会删除，无法恢复。已有确认报价或收款的业务单，只保留单号、日期和金额供对账。',action:'永久删除',danger:true})){return;}
        let done;
        try{done=await call('customer-erase',{id:customer.id,confirm:true});}
        catch(error){
          // Without an answer the record may be gone already, and this list with it.
          if(error.advice&&c.contacts.length){cleanMailbox('没有收到确认，资料可能已经删除。请先记下这份清单，再刷新页面核对。',c.contacts.map(x=>x.value));return;}
          throw error;
        }
        if(active()){guard.dirty=false;go('customers');}
        const said='已删除客户资料。'+(done.enquiries?'同时删除 '+done.enquiries+' 条官网询价。':'')+(done.kept?'保留 '+done.kept+' 张业务单的单号和金额。':'');
        const search=[...done.contacts,...done.references];
        if(search.length){cleanMailbox(said,search);}else{notice(said);}
      }))));
}

const svg=(tag,props,...children)=>{
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(props)){node.setAttribute(key,value);}
  node.append(...children);return node;
};
/** Whole yuan in 万 once the axis reaches ten thousand, so tick labels stay short. */
const compact=(cents,currency)=>{const v=cents/100;return currency==='CNY'&&v>=10_000?Number((v/10_000).toFixed(1))+' 万':v>=10_000?Number((v/1000).toFixed(1))+'K':String(Math.round(v));};
const nice=value=>{const p=10**Math.floor(Math.log10(value));return [1,2,2.5,5,10].map(n=>n*p).find(n=>n>=value);};
function monthChart(months,series,currency,room){
  // Drawn at its real width, so the axis text stays readable on a phone.
  // Refunds can exceed payments in a month. Draw them below the zero line.
  const values=series.flatMap(s=>s.values),low=Math.min(0,...values),high=Math.max(0,...values);
  const step=nice(Math.max(100,high-low)/4),bottom=Math.floor(low/step),upper=high||low?Math.ceil(high/step):4;
  const width=Math.max(260,Math.min(980,room)),height=250,left=62,base=212,top=16;
  const slot=(width-left-8)/months.length,bar=Math.min(24,slot*.32),y=v=>base-(base-top)*(v/step-bottom)/(upper-bottom);
  const tip=el('div',{class:'tip',hidden:true}),plot=svg('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':currency+' 每月成交额与收款额，数值见下方表格'});
  for(let i=bottom;i<=upper;i++){
    plot.append(svg('line',{x1:left,x2:width-4,y1:y(step*i),y2:y(step*i),class:i?'grid':'axis'}));
    const text=svg('text',{x:left-8,y:y(step*i)+4,class:'tick','text-anchor':'end'});
    text.textContent=(i<0?'−':'')+compact(step*Math.abs(i),currency);plot.append(text);
  }
  months.forEach((month,i)=>{
    const middle=left+slot*(i+.5),group=svg('g',{});
    series.forEach((s,k)=>{
      const v=s.values[i];if(!v){return;}
      const h=Math.max(1,Math.abs(y(0)-y(v))),x=middle+(k?0.5:-bar-.5);
      group.append(svg('rect',{class:'c'+k+(v<0?' refund':''),x,y:v>0?y(0)-h:y(0),width:bar,height:h,rx:Math.min(3,h/4,bar/4)}));
    });
    const hit=svg('rect',{x:left+slot*i,y:top,width:slot,height:base-top,fill:'transparent'});
    const read=()=>{
      tip.replaceChildren(make('b',month),...series.map(s=>make('span',s.name+'　'+money(s.values[i],currency))));
      tip.hidden=false;
      const edge=tip.offsetWidth/2,room=tip.parentElement.clientWidth;
      tip.style.left=Math.min(room-edge,Math.max(edge,middle/width*room))+'px';
    };
    hit.onpointerenter=e=>{if(e.pointerType!=='touch'){read();}};
    hit.onpointerleave=e=>{if(e.pointerType!=='touch'){tip.hidden=true;}};
    hit.onclick=()=>{if(!tip.hidden&&tip.firstChild.textContent===month){tip.hidden=true;}else{read();}};
    group.append(hit);
    if(i%Math.ceil(40/slot)===0){const text=svg('text',{x:middle,y:base+20,class:'tick','text-anchor':'middle'});text.textContent=month.slice(2).replace('-','.');group.append(text);}
    plot.append(group);
  });
  return el('figure',{class:'chart'},el('div',{class:'legend'},series.map((s,k)=>el('span',{class:'k'+k},s.name))),el('div',{class:'plot'},plot,tip),
    low<0&&el('figcaption',{class:'note'},'零线以下为该月退款超过收款的净额。'));
}
export async function reportPage(root){
  const now=today(),month=now.slice(0,7),shift=n=>{const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,10);};
  const lastDay=n=>new Date(Date.parse(shift(n+1))-86_400_000).toISOString().slice(0,10);
  const from=el('input',{type:'date',value:shift(-11),'aria-label':'开始日期'}),to=el('input',{type:'date',value:now,max:now,'aria-label':'结束日期'}),result=el('div',{});
  const ranges=[['近 12 个月',shift(-11),now],['今年',now.slice(0,4)+'-01-01',now],['本月',shift(0),now],['上月',shift(-1),lastDay(-1)]];
  const chips=el('div',{class:'chips'},ranges.map(([name,a,b],i)=>el('button',{type:'button','aria-pressed':String(!i),onclick:run(async()=>{from.value=a;to.value=b;await load(name);})},name)));
  const readout=el('p',{class:'note',role:'status'}),active=onPage();
  let sequence=0;
  async function load(name=''){
    const request=++sequence,range={from:from.value,to:to.value};
    if(!range.from||!range.to||range.from>range.to||Date.parse(range.to)-Date.parse(range.from)>800*86_400_000){
      readout.textContent='请检查起止日期，日期间隔最多 800 天。';return;
    }
    readout.textContent='正在核对统计数据…';
    let r;
    try{r=await call('report',range);}
    catch(error){
      if(request!==sequence||!active()){return;}
      if(!result.childElementCount){throw error;}
      readout.textContent='本次查询失败，下方仍为上次统计。请重新查看。';return;
    }
    if(request!==sequence||!active()||from.value!==range.from||to.value!==range.to){return;}
    readout.textContent='';
    for(const chip of chips.children){chip.setAttribute('aria-pressed',String(chip.textContent===name));}
    const months=[];
    for(let [y,m]=r.from.split('-').map(Number);y+'-'+String(m).padStart(2,'0')<=r.to.slice(0,7);m===12?(y++,m=1):m++){months.push(y+'-'+String(m).padStart(2,'0'));}
    const currencies=order.filter(c=>[...r.agreedMonths,...r.paidMonths].some(x=>x.currency===c));
    const pick=(rows,currency)=>months.map(key=>rows.find(x=>x.month===key&&x.currency===currency)?.amount||0);
    const created=r.sources.reduce((n,s)=>n+s.n,0),won=r.sources.reduce((n,s)=>n+s.won,0);
    result.replaceChildren(el('p',{class:'report-period'},'统计区间　'+r.from+' 至 '+r.to),
      el('div',{class:'cards'},tile('发出报价',r.sent,'份'),tile('客户确认',r.agreed,'份'),tile('实际收款',r.received,'笔'),
        el('div',{class:'card'},el('span',{},'成交率'),el('b',{},created?Math.round(won/created*100)+'%':'—'),el('small',{},'新增 '+created+' 单，成交 '+won+' 单，未成交 '+r.lost+' 单'))),
      ...currencies.map(currency=>{
        const series=[{name:'客户确认的报价',values:pick(r.agreedMonths,currency)},{name:'实际收款',values:pick(r.paidMonths,currency)}];
        return el('section',{class:'box'},el('h2',{},'每月成交与收款'+(currencies.length>1?'（'+currency+'）':'')),monthChart(months,series,currency,(root.clientWidth||result.clientWidth||innerWidth*.92)-46),
          el('details',{},el('summary',{},'查看数据表'),el('table',{},el('thead',{},el('tr',{},['月份',...series.map(s=>s.name)].map(t=>el('th',{scope:'col'},t)))),el('tbody',{},months.map((key,i)=>el('tr',{},el('th',{scope:'row'},key),series.map(s=>el('td',{},money(s.values[i],currency)))))))));
      }),
      el('section',{class:'box'},el('h2',{},'客户来源'),r.sources.length?el('table',{},el('thead',{},el('tr',{},['来源','新增业务单','已成交','成交率'].map(t=>el('th',{scope:'col'},t)))),el('tbody',{},r.sources.map(s=>el('tr',{},el('th',{scope:'row'},sources[s.source]),el('td',{},String(s.n)),el('td',{},String(s.won)),el('td',{},Math.round(s.won/s.n*100)+'%'))))):el('p',{class:'note'},'这段时间没有新增业务单。')));
  }
  root.replaceChildren(heading('按成都时间统计','统计'),
    el('form',{class:'searchbar',onsubmit:run(()=>load())},chips,el('span',{class:'range'},from,'至',to),el('button',{type:'submit',class:'outline'},'查看')),readout,result);
  from.oninput=to.oninput=()=>{
    sequence++;readout.textContent='日期已更改，点“查看”更新下方统计。';
    for(const chip of chips.children){chip.setAttribute('aria-pressed','false');}
  };
  await load('近 12 个月');
}
