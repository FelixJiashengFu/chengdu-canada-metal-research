// Quotation editor, live totals and the printed page.
import {$,ask,at,button,call,channelNames,dateOf,el,facts,field,go,guard,icon,link,newRequestId,notice,onPage,priceText,quoteStates,saveOver,select,today} from './kit.js';
import {rowEditor} from './business.js';
import {money,quoteTotals,decimal} from './money.js';
import {products,units} from './products.js';

const company={
  zh:{name:'成都立圣金属结构有限公司',address:'成都市金牛区二环路西三段 133 号 3 幢 501 室',code:'统一社会信用代码 91510106667566627H',phone:'联系人 付经理　电话和微信 +86 182 0047 5850　info@cdlishengmetal.com'},
  en:{name:'Chengdu Lisheng Metal Structure Co., Ltd.',address:'Room 501, Building 3, 133 West Section 3, Second Ring Road, Jinniu District, Chengdu, China',code:'Unified social credit code 91510106667566627H',phone:'Mr. Fu　Phone and WeChat +86 182 0047 5850　info@cdlishengmetal.com'}
};
const words={
  title:['报价单','Quotation'],number:['报价编号','Quotation no.'],date:['报价日期','Date'],valid:['有效期至','Valid until'],customer:['客户','Customer'],contact:['联系方式','Contact'],
  project:['项目','Project'],place:['交货地点','Delivery location'],no:['序号','No.'],item:['名称','Item'],spec:['规格说明','Specification'],quantity:['数量','Qty'],unit:['单位','Unit'],price:['单价','Unit price'],amount:['金额','Amount'],
  subtotal:['小计','Subtotal'],discount:['优惠','Discount'],freight:['运费','Freight'],added:['税额','Tax'],included:['其中税额','Tax included'],total:['合计','Total'],currency:['币种','Currency'],
  lead:['供货周期','Lead time'],payment:['付款方式','Payment terms'],terms:['其他约定','Other terms'],sign:['客户确认（签字盖章）','Accepted by (signature and stamp)'],signDate:['日期','Date'],draft:['草稿，未生效','Draft, not issued']
};
const line=(label,value,cls)=>el('tr',{class:cls},el('th',{colspan:6,scope:'row'},label),el('td',{},value));
const small=(value,label)=>el('input',{inputmode:'decimal',maxlength:16,value,'aria-label':label});
/** The page a customer receives. One language, or Chinese with English beneath. */
export function paper({number,currency,validUntil,issued,state,details:d},to){
  const both=d.language==='both',main=d.language==='en'?1:0,other=both?1:null;
  const w=key=>other===null?words[key][main]:[words[key][0],el('small',{},words[key][1])];
  const pick=pair=>other===null?pair[main]:[pair[0],el('small',{},pair[1])];
  const sums=quoteTotals(d);
  const head=company[main?'en':'zh'],about=[['customer',[to.company,to.name].filter(Boolean).join('　')],['number',number],['contact',to.contacts.map(c=>c.value).join(' / ')],['date',issued],['project',to.title],['valid',validUntil],['place',to.location],['currency',currency]];
  const nameOf=row=>row.name||pick(products[row.id]);
  const cell=(key,...content)=>el('td',{'data-field':key,'data-label':both?words[key].join(' / '):words[key][main]},...content);
  return el('article',{class:'paper',lang:main?'en':'zh-Hans'},
    el('header',{},el('div',{},el('b',{},head.name),both&&el('span',{},company.en.name),el('span',{},head.address),both&&el('span',{},company.en.address),el('span',{},head.phone),both&&el('span',{},company.en.phone),el('span',{},head.code)),el('h2',{},w('title'))),
    state==='draft'&&el('p',{class:'draft'},w('draft')),
    el('dl',{},facts(about.map(([k,v])=>[w(k),v]))),
    el('table',{},el('thead',{},el('tr',{},['no','item','spec','quantity','unit','price','amount'].map(k=>el('th',{scope:'col'},w(k))))),
      el('tbody',{},d.rows.map((row,i)=>el('tr',{},cell('no',String(i+1)),cell('item',nameOf(row)),cell('spec',row.spec),cell('quantity',row.quantity),cell('unit',pick(units[row.unit])),cell('price',priceText(row.price)),cell('amount',money(sums.lines[i],currency))))),
      el('tfoot',{},(sums.discount||sums.freight||sums.tax)?line(w('subtotal'),money(sums.subtotal,currency)):null,sums.discount?line(w('discount'),'−'+money(sums.discount,currency)):null,sums.freight?line(w('freight'),money(sums.freight,currency)):null,
        d.tax==='added'?line([w('added'),' '+d.rate+'%'].flat(),money(sums.tax,currency)):null,line(w('total'),money(sums.total,currency),'grand'),d.tax==='included'?line([w('included'),' '+d.rate+'%'].flat(),money(sums.tax,currency)):null)),
    el('dl',{class:'conditions'},facts([[w('lead'),d.leadTime],[w('payment'),d.payment],[w('terms'),d.terms]])),
    el('footer',{},el('div',{},el('span',{},w('sign')),el('i')),el('div',{},el('span',{},w('signDate')),el('i'))));
}
function printPaper(node,name){
  const old=document.title;
  // The browser suggests the page title as the PDF file name.
  document.title=name;$('paper').replaceChildren(node);$('paper').hidden=false;document.body.classList.add('printing');
  const done=()=>{document.title=old;$('paper').hidden=true;$('paper').replaceChildren();document.body.classList.remove('printing');removeEventListener('afterprint',done);};
  addEventListener('afterprint',done);
  try{print();}catch(error){done();throw error;}
}

const limits={leadTime:200,payment:400,terms:2000};
/** The standard wording for a language. A bilingual page gets both. */
function wording(settings,language){
  return Object.fromEntries(Object.entries(limits).map(([key,limit])=>{
    const zh=settings[key],en=settings.english[key];
    return [key,(language==='en'?en:language==='zh'?zh:[zh,en].filter(Boolean).join(key==='leadTime'?' / ':'\n')).slice(0,limit)];
  }));
}
const chinese=/\p{Script=Han}/u;

const jump=(label,target)=>el('button',{type:'button',class:'text',onclick:()=>target.scrollIntoView({block:'start'})},label);

export async function quotePage(root,param){
  const active=onPage(),fresh=param.startsWith('new-');
  const quote=fresh?null:(await call('quote',{id:Number(param)})).quote;
  if(!active()||!at('quote/'+param)){return;}
  // Signed-off quotes already carry their wording. Only editors need defaults.
  const number=fresh?param.slice(4):quote.job;
  const [{deal,customer,to:live},defaults]=await Promise.all([call('deal',{number}),
    !quote||quote.state==='draft'?call('settings'):null]);
  if(!active()||!at('quote/'+param)){return;}
  guard.dirty=false;
  const crumb=el('div',{class:'crumb'},link([icon('v-back'),'业务单 '+number],'deal/'+number)),title=quote?quote.number:'新报价';
  if(customer.erased){root.replaceChildren(crumb,el('h1',{tabindex:'-1'},title),el('p',{class:'note'},'客户资料已按要求删除'+(quote?'，只保留合计 '+money(quote.total,quote.currency):'')+'。'));return;}
  // Once sent, a quotation keeps the customer and project as they were on that day.
  const to=quote?.details.to||live;
  const shape=details=>({number:quote?.number||'',currency:quote?.currency||'CNY',validUntil:quote?.valid_until||'',issued:quote?.sent?dateOf(quote.sent):today(),state:quote?.state||'draft',details});
  const again=()=>quotePage(root,param);
  const move=async(state,extra={})=>{
    try{await call('quote-move',{id:quote.id,version:quote.version,state,...extra});}
    catch(error){
      if(!active()){return;}
      if(error.message==='quote_expired'&&state==='accepted'&&await ask({title:'报价已过有效期',text:'有效期到 '+quote.valid_until+'。客户仍按这个价格确认吗？',action:'按原价确认'})){return move(state,{...extra,confirm:true});}
      if(error.message==='stale'){await again();}
      throw error;
    }
    if(!active()){return;}
    if(state==='accepted'){go('deal/'+number);notice('客户已确认，业务单进入备料。');return;}
    await again();notice({declined:'已记录。',void:'已作废。'}[state]);
  };

  if(quote&&quote.state!=='draft'){
    const copy=()=>{const {to:_to,...details}=quote.details;guard.copy={number,details,currency:quote.currency};go('quote/new-'+number);};
    root.replaceChildren(crumb,
      el('div',{class:'heading'},el('div',{},el('p',{class:'eyebrow'},'报价'),el('h1',{tabindex:'-1'},title,' ',el('span',{class:'badge q-'+quote.state},quoteStates[quote.state]))),
        el('div',{class:'actions'},button('打印或存为 PDF','outline',()=>printPaper(paper(shape(quote.details),to),quote.number)),!['done','lost'].includes(deal.stage)&&button('复制成新一版','outline',copy),
          quote.state==='sent'&&button('客户未接受','outline',()=>move('declined')),quote.state==='sent'&&button('客户已确认','primary',()=>move('accepted')),
          quote.state==='accepted'&&button('作废','text danger',async()=>{const reason=await ask({title:'作废已确认的报价',text:'业务单会退回「已报价」，收款记录保留。只有负责人可以操作。',label:'原因',required:true,action:'确认作废',danger:true});if(reason){await move('void',{reason});}}))),
      el('div',{class:'paper-frame'},paper(shape(quote.details),to)));
    return;
  }

  const {settings}=defaults;
  const copied=fresh&&guard.copy?.number===number?guard.copy:null;
  guard.copy=null;
  // The price list is in yuan, so it only fills quotations in yuan.
  const listed=(id,unit)=>unit==='CNY'&&settings.prices[id]||'',english=customer.details.language==='en';
  let unitOfMoney=copied?.currency||quote?.currency||(english?'CAD':'CNY');
  const start=copied?.details||quote?.details||{rows:deal.details.rows.map(r=>({...r,price:listed(r.id,unitOfMoney)})),discount:'',freight:'',tax:'added',rate:settings.rate,
    language:customer.details.language,...wording(settings,customer.details.language)};
  let id=quote?.id,version=quote?.version,key=newRequestId(),spoken=start.language;
  const currency=select([['CNY','人民币 CNY'],['CAD','加元 CAD'],['USD','美元 USD']],unitOfMoney),until=el('input',{type:'date',required:true,value:quote?.valid_until||today(settings.validDays),min:today()});
  const language=select([['zh','中文'],['en','英文'],['both','中英对照']],start.language),tax=select([['added','另加税'],['included','单价已含税'],['none','不含税，不显示']],start.tax);
  const rate=small(start.rate,'税率'),discount=small(start.discount,'优惠'),freight=small(start.freight,'运费');
  const texts={leadTime:el('input',{maxlength:limits.leadTime,value:start.leadTime}),payment:el('textarea',{rows:2,maxlength:limits.payment,value:start.payment}),terms:el('textarea',{rows:3,maxlength:limits.terms,value:start.terms})};
  const sums=el('dl',{class:'sums','aria-live':'polite'}),state=el('span',{class:'note'},quote?'草稿已保存':'尚未保存');
  const rateField=field('税率 %',rate);
  const rows=rowEditor(start.rows,{priced:true,priceOf:code=>listed(code,currency.value)});
  const compactTotal=el('b',{}),dockAmount=el('span',{class:'dock-amount','aria-hidden':'true'},el('span',{},'合计'),compactTotal);
  const read=(items=rows.read())=>({rows:items,discount:discount.value.trim(),freight:freight.value.trim(),tax:tax.value,rate:tax.value==='none'?'':rate.value.trim(),language:language.value,leadTime:texts.leadTime.value,payment:texts.payment.value,terms:texts.terms.value});
  let lastSum='';
  function recalculate(){
    rateField.hidden=tax.value==='none';
    const lines=rows.lines(),d=read(lines.map(line=>line.read()));
    const t=d.rows.length&&d.rows.every(r=>(r.name||r.id)&&decimal(r.quantity,6)>0n)?quoteTotals(d):null;
    for(const line of rows.box.children){if(!line.active()){line.total('—');}}
    lines.forEach((line,i)=>{
      const row=d.rows[i];
      const amount=t?t.lines[i]:decimal(row.quantity,6)>0n?quoteTotals({rows:[row]})?.total:null;
      line.total(!Number.isFinite(amount)?'—':money(amount,currency.value));
    });
    const key=JSON.stringify([currency.value,d.tax,t?.subtotal,t?.discount,t?.freight,t?.tax,t?.total]);
    if(lastSum===key){return;}
    lastSum=key;
    compactTotal.textContent=t?money(t.total,currency.value):'待补全';
    sums.replaceChildren(...(t?[['小计',t.subtotal],t.discount&&['优惠',-t.discount],t.freight&&['运费',t.freight],t.tax&&[d.tax==='included'?'其中税额':'税额',t.tax],['合计',t.total]].filter(Boolean):[['合计',null]])
      .map(([k,v])=>el('div',{class:k==='合计'?'grand':''},el('dt',{},k),el('dd',{},v===null?'请核对明细和金额':money(v,currency.value)))));
  }
  const changed=event=>{
    const target=event.target;
    if(!guard.dirty||state.textContent!=='有修改，尚未保存'){guard.dirty=true;state.textContent='有修改，尚未保存';}
    target.removeAttribute('aria-invalid');
    if(target===rows.box){recalculate();return;}
    if(event.type==='change'&&target.tagName!=='SELECT'&&!target.matches('.l-name')){return;}
    if(event.type==='input'&&target.tagName==='SELECT'){return;}
    if(target.matches('.l-spec')&&target.closest('.line').querySelector('.l-name').value.trim()){return;}
    if(target.closest('.line')||[tax,rate,discount,freight,currency].includes(target)){recalculate();}
  };
  const invalid=(input,message)=>{
      input.setAttribute('aria-invalid','true');
      notice(message);
      // run() temporarily makes the page inert; focus only after it releases.
      requestAnimationFrame(()=>{
        if(active()&&input.isConnected){input.focus({preventScroll:true});input.scrollIntoView({block:'center'});}
      });
      return false;
    };

  function valid(){
    const lines=rows.lines();
    if(!lines.length){return invalid(rows.box.querySelector('.l-name'),'请至少填写一项产品或服务。');}
    for(const line of lines){
      const row=line.read(),n=[...rows.box.children].indexOf(line)+1;
      if(!row.name&&!row.id){return invalid(line.querySelector('.l-name'),'第 '+n+' 行缺少产品或服务名称。');}
      if(!(decimal(row.quantity,6)>0n)){return invalid(line.querySelector('.l-qty'),'第 '+n+' 行请输入大于零的数量，最多 6 位小数。');}
      if(decimal(row.price,4)===null){return invalid(line.querySelector('.l-price'),'第 '+n+' 行请输入单价，最多 4 位小数。');}
    }
    for(const input of [discount,freight]){
      if(input.value.trim()&&decimal(input.value,2)===null){return invalid(input,'优惠和运费请填写非负金额，最多 2 位小数。');}
    }
    const percent=decimal(rate.value,2);
    if(tax.value!=='none'&&(percent===null||percent>10_000n)){return invalid(rate,'税率应为 0 至 100，最多 2 位小数。');}
    if(!quoteTotals(read())){return invalid(discount,'请核对合计与优惠金额，合计不能为负或超过上限。');}
    if(!until.value||!until.validity.valid){return invalid(until,'请选择有效的报价截止日期。');}
    return true;
  }
  currency.onchange=()=>{
    unitOfMoney=currency.value;
    const lines=rows.reprice(code=>listed(code,unitOfMoney)),cleared=lines.filter(line=>line.listed).length;
    const kept=lines.some(line=>line.typed)||discount.value.trim()||freight.value.trim();
    const say=[cleared&&'参考单价是人民币，已清空 '+cleared+' 行，请填写新币种的单价。',kept&&'其他金额没有换算，请逐项核对。'].filter(Boolean).join('');
    if(say){notice(say);}
  };
  language.onchange=()=>{
    // Standard wording follows the language. Anything typed by hand stays.
    const old=wording(settings,spoken),next=wording(settings,language.value);
    spoken=language.value;
    for(const [name,input] of Object.entries(texts)){if(input.value===old[name]){input.value=next[name];}}
  };
  const opened=async()=>{
    if(!active()||!at('quote/'+param)){return;}
    if(String(id)!==param){history.replaceState(history.state,'','#/quote/'+id);}
    await quotePage(root,String(id));
  };
  let issued='';
  /** Resolves to null when the person goes back to editing. */
  async function save(){
    const content={currency:currency.value,validUntil:until.value,details:read()};
    const send=v=>call('quote-save',{...(id?{id,version:v}:{number,requestId:key}),...content});
    let made;
    try{
      made=await saveOver(version,send,async()=>{
        if(!id){key=newRequestId();return null;}
        ({version}=(await call('quote',{id})).quote);return version;
      });
    }catch(error){
      if(!active()){return null;}
      if(error.message!=='quote_fixed'){throw error;}
      // The reply to the last attempt was lost, but it had already worked.
      if(issued===JSON.stringify(content)){guard.dirty=false;await opened();notice('上一次提交其实已经成功，报价已标记为发出。');return null;}
      if(!await ask({title:'这份报价已经发出',text:'别处已把它标记为发出，内容不能再改。把您现在填写的内容存成新一版吗？',action:'存成新一版'})){return null;}
      id=undefined;key=newRequestId();made=await send();
    }
    if(!active()){return null;}
    if(made==='latest'){guard.dirty=false;await again();return null;}
    if(made){
      id=made.id;version=made.version;state.textContent='草稿已保存';
      if(at('quote/'+param)){guard.dirty=false;}
    }
    return made;
  }
  const form=el('form',{class:'quote-form'},
    el('section',{class:'box'},el('h2',{},'明细'),rows.node,
      el('div',{class:'quote-foot'},el('div',{class:'pair three'},field('优惠金额',discount),field('运费',freight),field('税',tax),rateField),sums)),
    el('section',{class:'box'},el('h2',{},'条件'),el('div',{class:'pair three'},field('币种',currency),field('有效期至',until),field('报价单语言',language)),field('供货周期',texts.leadTime),field('付款方式',texts.payment),field('其他约定',texts.terms)));
  form.oninput=changed;form.onchange=changed;form.onsubmit=event=>event.preventDefault();
  const preview=()=>printPaper(paper({...shape(read()),currency:currency.value,validUntil:until.value},to),quote?.number||'报价草稿');
  const issue=async()=>{
    if(!valid()){return;}
    if(quoteTotals(read()).total<=0){notice('发出前请核对合计，报价金额必须大于零。');return;}
    const d=read(),mixed=d.language==='en'&&[d.leadTime,d.payment,d.terms,...d.rows.flatMap(r=>[r.name,r.spec])].some(value=>chinese.test(value));
    if(!await ask({title:'标记为已发出',text:(mixed?'请注意：这是英文报价单，但明细或条件里还有中文。\n\n':'')+'发出后内容就固定了，要改价请复制成新一版。系统不会自动发给客户，请自行打印或把 PDF 发过去。',action:'确认已发出'})){return;}
    const made=await save();
    if(!made){return;}
    issued=JSON.stringify({currency:currency.value,validUntil:until.value,details:read()});
    try{
      await call('quote-move',{id:made.id,version:made.version,state:'sent',dealVersion:deal.version,customerVersion:customer.version});
    }catch(error){
      if(error.message!=='stale'){throw error;}
      await opened();notice('项目、客户或报价有更新。已重新载入，请核对后再标记发出。');return;
    }
    await opened();notice('已标记为发出，现在可以打印或存为 PDF。');
  };
  const dock=el('div',{class:'quote-dock'},dockAmount,jump('顶部',crumb),jump('条件',form.lastElementChild),
    button('保存草稿','outline',async()=>{if(valid()&&await save()){await opened();notice('草稿已保存。');}}));
  root.replaceChildren(crumb,
    el('div',{class:'heading sticky'},el('div',{},el('p',{class:'eyebrow'},(to.title||'未填项目名称')+' · '+to.name),el('h1',{tabindex:'-1'},title),state),
      el('div',{class:'actions'},quote&&button('作废','text danger',async()=>{if(await ask({title:'作废这份草稿',action:'作废'})){await move('void');if(active()){guard.dirty=false;go('deal/'+number);}}}),
        button('打印草稿','outline',()=>{if(valid()){preview();}}),
        dock,
        button('保存并标记已发出','primary',issue))),
    el('p',{class:'note'},'客户　'+[to.company,to.name,...to.contacts.map(c=>channelNames[c.method]+' '+c.value)].filter(Boolean).join('　')),form);
  recalculate();guard.dirty=copied!==null;
  if(copied){state.textContent='由上一版复制，尚未保存';}
}
