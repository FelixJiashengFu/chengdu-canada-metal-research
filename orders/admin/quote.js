// Quotation editor, live totals and the printed page.
import {$,ask,at,button,call,channelNames,dateOf,el,facts,field,go,guard,icon,link,money,notice,priceText,products,quoteStates,saveOver,select,today,units} from './kit.js';
import {rowEditor} from './business.js';
import {quoteTotals} from './money.js';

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
  return el('article',{class:'paper',lang:main?'en':'zh-Hans'},
    el('header',{},el('div',{},el('b',{},head.name),both&&el('span',{},company.en.name),el('span',{},head.address),both&&el('span',{},company.en.address),el('span',{},head.phone),both&&el('span',{},company.en.phone),el('span',{},head.code)),el('h2',{},w('title'))),
    state==='draft'&&el('p',{class:'draft'},w('draft')),
    el('dl',{},facts(about.map(([k,v])=>[w(k),v]))),
    el('table',{},el('thead',{},el('tr',{},['no','item','spec','quantity','unit','price','amount'].map(k=>el('th',{scope:'col'},w(k))))),
      el('tbody',{},d.rows.map((row,i)=>el('tr',{},el('td',{},String(i+1)),el('td',{},nameOf(row)),el('td',{},row.spec),el('td',{},row.quantity),el('td',{},pick(units[row.unit])),el('td',{},priceText(row.price)),el('td',{},money(sums.lines[i],currency))))),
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
  print();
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

export async function quotePage(root,param){
  const fresh=param.startsWith('new-'),[{settings},loaded]=await Promise.all([call('settings'),fresh?null:call('quote',{id:Number(param)})]);
  const number=fresh?param.slice(4):loaded.quote.job,{deal,customer,to:live}=await call('deal',{number}),quote=loaded?.quote;
  if(!at('quote/'+param)){return;}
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
      if(error.message==='quote_expired'&&state==='accepted'&&await ask({title:'报价已过有效期',text:'有效期到 '+quote.valid_until+'。客户仍按这个价格确认吗？',action:'按原价确认'})){return move(state,{...extra,confirm:true});}
      if(error.message==='stale'){await again();}
      throw error;
    }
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

  const copied=fresh&&guard.copy?.number===number?guard.copy:null;
  guard.copy=null;
  // The price list is in yuan, so it only fills quotations in yuan.
  const listed=(id,unit)=>unit==='CNY'&&settings.prices[id]||'',english=customer.details.language==='en';
  let unitOfMoney=copied?.currency||quote?.currency||(english?'CAD':'CNY');
  const start=copied?.details||quote?.details||{rows:deal.details.rows.map(r=>({...r,price:listed(r.id,unitOfMoney)})),discount:'',freight:'',tax:'added',rate:settings.rate,
    language:customer.details.language,...wording(settings,customer.details.language)};
  let id=quote?.id,version=quote?.version,key=crypto.randomUUID(),spoken=start.language;
  const currency=select([['CNY','人民币 CNY'],['CAD','加元 CAD'],['USD','美元 USD']],unitOfMoney),until=el('input',{type:'date',required:true,value:quote?.valid_until||today(settings.validDays),min:today()});
  const language=select([['zh','中文'],['en','英文'],['both','中英对照']],start.language),tax=select([['added','另加税'],['included','单价已含税'],['none','不含税，不显示']],start.tax);
  const rate=small(start.rate,'税率'),discount=small(start.discount,'优惠'),freight=small(start.freight,'运费');
  const texts={leadTime:el('input',{maxlength:limits.leadTime,value:start.leadTime}),payment:el('textarea',{rows:2,maxlength:limits.payment,value:start.payment}),terms:el('textarea',{rows:3,maxlength:limits.terms,value:start.terms})};
  const sums=el('dl',{class:'sums','aria-live':'polite'}),state=el('span',{class:'note'},quote?'草稿已保存':'尚未保存');
  const rateField=field('税率 %',rate);
  const read=()=>({rows:rows.read(),discount:discount.value.trim(),freight:freight.value.trim(),tax:tax.value,rate:tax.value==='none'?'':rate.value.trim(),language:language.value,leadTime:texts.leadTime.value,payment:texts.payment.value,terms:texts.terms.value});
  function recalculate(){
    rateField.hidden=tax.value==='none';
    const d=read();
    rows.lines().forEach((line,i)=>{const one=quoteTotals({rows:[d.rows[i]]});line.total(one?money(one.total,currency.value):'—');});
    const t=d.rows.length?quoteTotals(d):null;
    sums.replaceChildren(...(t?[['小计',t.subtotal],t.discount&&['优惠',-t.discount],t.freight&&['运费',t.freight],t.tax&&[d.tax==='included'?'其中税额':'税额',t.tax],['合计',t.total]].filter(Boolean):[['合计',null]])
      .map(([k,v])=>el('div',{class:k==='合计'?'grand':''},el('dt',{},k),el('dd',{},v===null?'请填好每行的数量和单价':money(v,currency.value)))));
  }
  const changed=()=>{guard.dirty=true;state.textContent='有修改，尚未保存';recalculate();};
  const rows=rowEditor(start.rows,{priced:true,changed,priceOf:code=>listed(code,currency.value)});
  currency.onchange=()=>{
    const from=unitOfMoney;unitOfMoney=currency.value;
    const lines=rows.reprice(code=>listed(code,from),code=>listed(code,unitOfMoney)),cleared=lines.filter(line=>line.listed).length;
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
    if(!at('quote/'+param)){return;}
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
        if(!id){key=crypto.randomUUID();return null;}
        ({version}=(await call('quote',{id})).quote);return version;
      });
    }catch(error){
      if(error.message!=='quote_fixed'){throw error;}
      // The reply to the last attempt was lost, but it had already worked.
      if(issued===JSON.stringify(content)){guard.dirty=false;await opened();notice('上一次提交其实已经成功，报价已标记为发出。');return null;}
      if(!await ask({title:'这份报价已经发出',text:'别处已把它标记为发出，内容不能再改。把您现在填写的内容存成新一版吗？',action:'存成新一版'})){return null;}
      id=undefined;key=crypto.randomUUID();made=await send();
    }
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
    const d=read(),mixed=d.language==='en'&&[d.leadTime,d.payment,d.terms,...d.rows.flatMap(r=>[r.name,r.spec])].some(value=>chinese.test(value));
    if(!await ask({title:'标记为已发出',text:(mixed?'请注意：这是英文报价单，但明细或条件里还有中文。\n\n':'')+'发出后内容就固定了，要改价请复制成新一版。系统不会自动发给客户，请自行打印或把 PDF 发过去。',action:'确认已发出'})){return;}
    const made=await save();
    if(!made){return;}
    issued=JSON.stringify({currency:currency.value,validUntil:until.value,details:read()});
    await call('quote-move',{id:made.id,version:made.version,state:'sent'});
    await opened();notice('已标记为发出，现在可以打印或存为 PDF。');
  };
  root.replaceChildren(crumb,
    el('div',{class:'heading sticky'},el('div',{},el('p',{class:'eyebrow'},(to.title||'未填项目名称')+' · '+to.name),el('h1',{tabindex:'-1'},title),state),
      el('div',{class:'actions'},quote&&button('作废','text danger',async()=>{if(await ask({title:'作废这份草稿',action:'作废'})){guard.dirty=false;await move('void');go('deal/'+number);}}),
        button('打印草稿','outline',()=>{if(!quoteTotals(read())){notice('请先填好每行的数量和单价。');return;}preview();}),
        button('保存草稿','outline',async()=>{if(await save()){await opened();notice('草稿已保存。');}}),
        button('保存并标记已发出','primary',issue))),
    el('p',{class:'note'},'客户　'+[to.company,to.name,...to.contacts.map(c=>channelNames[c.method]+' '+c.value)].filter(Boolean).join('　')),form);
  recalculate();guard.dirty=copied!==null;
  if(copied){state.textContent='由上一版复制，尚未保存';}
}
