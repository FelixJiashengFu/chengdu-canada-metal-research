// Small helpers shared by every screen. Text always goes in as text, never as HTML.

export const $=id=>document.getElementById(id);
export const all=(s,root=document)=>[...root.querySelectorAll(s)];
// Older Android WebViews expose secure random bytes without randomUUID().
export function newRequestId(){
  if(crypto.randomUUID){return crypto.randomUUID();}
  const b=crypto.getRandomValues(new Uint8Array(16));
  b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
  return [...b].map((v,i)=>([4,6,8,10].includes(i)?'-':'')+v.toString(16).padStart(2,'0')).join('');
}
export const make=(tag,txt,cls)=>{
  const node=document.createElement(tag);
  if(txt!==undefined){node.textContent=txt;}
  if(cls){node.className=cls;}
  return node;
};
export function icon(name){
  const node=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS(node.namespaceURI,'use');
  node.setAttribute('class','ic');node.setAttribute('aria-hidden','true');use.setAttribute('href','#'+name);node.append(use);
  return node;
}
/** el('label',{class:'field'},'Name',input). Empty children and false attributes are skipped. */
export function el(tag,props={},...children){
  const node=document.createElement(tag);
  for(const [key,value] of Object.entries(props)){
    if(value===undefined||value===null||value===false){continue;}
    if(key==='class'){node.className=value;}
    else if(key.startsWith('on')||key==='value'||key==='checked'||key==='disabled'||key==='hidden'){node[key]=value;}
    else{node.setAttribute(key,value===true?'':value);}
  }
  node.append(...children.flat().filter(child=>child!==null&&child!==undefined&&child!==false&&child!==''));
  return tag==='dialog'?supportDialog(node):node;
}
export const button=(text,cls,action,props={})=>{
  const node=el('button',{type:'button',class:cls,...props},text);
  if(action){node.onclick=run(action,node);}
  return node;
};
export const field=(label,input,hint)=>el('label',{class:'field'},el('span',{},label),input,hint&&el('small',{},hint));
export const select=(options,value,props={})=>{
  const node=el('select',props,...options.map(([key,text])=>el('option',{value:key},text)));
  node.value=value??'';return node;
};

export const channelNames={phone:'电话',wechat:'微信',email:'邮箱'};
export function contactLink(method,value){
  if(!value){return '—';}
  if(method==='phone'){
    const number=value.replaceAll(/[^+\d]/g,'');
    if(number){return el('a',{class:'link contact-link',href:'tel:'+number},value);}
  }
  if(method==='email'){
    return el('a',{class:'link contact-link',href:'mailto:'+encodeURIComponent(value).replace('%40','@')},value);
  }
  if(method==='wechat'){
    return button([value,el('small',{},'复制')],'link contact-link',async()=>{
      try{await navigator.clipboard.writeText(value);notice('微信号已复制。');}
      catch{notice('无法自动复制，请长按微信号复制。');}
    });
  }
  return value;
}
export const stages={following:'跟进中',quoted:'已报价',preparing:'备料',making:'加工',shipping:'发货',installing:'安装',done:'已完成',lost:'未成交'};
export const flow=['following','quoted','preparing','making','shipping','installing','done'];
export const working=new Set(['preparing','making','shipping','installing','done']);
export const sources={web:'官网询价',wechat:'微信',phone:'电话',visit:'上门或到店',referral:'老客户介绍',other:'其他'};
export const quoteStates={draft:'草稿',sent:'已发出',accepted:'客户已确认',declined:'客户未接受',void:'已作废'};
export const passkeysWork=async()=>Boolean(globalThis.PublicKeyCredential)&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();

export const messages={
  sign_in:'登录已失效，请重新登录。',invitation:'链接无效或已过期。请联系负责人重新发送。',
  already_set:'已开通，请使用之前保存的管理登录码。',owner_only:'这项操作只有负责人可以做。',
  login_code:'管理登录码不匹配，请检查是否已更换。',too_many:'操作过于频繁，请稍后再试。',
  code_expired:'验证码已过期或尝试次数已用完，请重新发送。',code_invalid:'验证码不匹配，请核对最新一条消息里的数字。',
  wechat_account:'appID 或 appsecret 不对，请从测试号页面重新复制。',wechat_no_follower:'还没有人关注这个测试号。请先用微信扫「测试号二维码」并关注。',
  wechat_no_template:'没有找到可用的模板。请在测试号页面新增模板，并完整粘贴上面三行内容。',wechat_template:'模板已被删除或内容不对，请到「设置 → 询价通知」重新绑定。',
  wechat_unfollowed:'收提醒的微信已取消关注测试号。请重新关注后再试一次。',wechat_address:'微信拒绝了系统所在的网络地址，请改用企业微信群。',
  wechat_declined:'微信没有接受这条提醒，请重新绑定后再试。',group_address:'Webhook 地址不对，应以 https://qyapi.weixin.qq.com/ 开头。',group_gone:'群里的消息推送已被移除，请重新添加并绑定。',
  gateway:'微信暂时没有响应，请稍后再试。',cooldown:'两次发送至少间隔一分钟。',quota:'微信的发送次数已到上限，请稍后再试。',
  missing:'没有找到这条记录，可能已删除或超过保留期。',reference:'请输入单号或其末尾至少两位。',
  not_bound:'请先完成微信绑定。',not_retryable:'该单已提交推送或正在发送，无需重复操作。',
  unavailable:'服务暂时不可用，请稍后再试。',
  passkey:'这台设备的验证没有通过，请重试或改用登录码。',passkey_expired:'验证已超时，请再试一次。',
  passkey_unknown:'这台设备还没有绑定，请先用登录码登录，再到「设置」里添加。',passkey_exists:'这台设备已经绑定过了。',
  too_many_passkeys:'最多绑定 8 台设备，请先移除不用的。',too_many_members:'最多 20 个在用账号，请先停用不用的。',
  owner_required:'负责人账号不能停用。',member:'负责跟进的人不存在或已停用。',
  stale:'这条记录刚被改动过，请核对最新内容后再操作。',already_converted:'这条询价已经转成业务单，已为您打开。',
  quote_fixed:'这份报价已经发出，内容不能再改。',already_recorded:'上一次提交其实已经登记成功。请关闭窗口，核对收款记录后再操作。',
  other_currency:'这个业务单还有另一种币种的款项没有退清。请先退款或冲销，再确认这份报价。',refund_first:'请先冲销对应的退款，再冲销这笔收款。',
  currency_changed:'这个业务单已改用另一种币种，旧币种的收款和退款已经结清，不能再单独冲销。日期或金额有误时，请在跟进记录里注明。',
  too_many_contacts:'一位客户最多保存 20 个联系方式。请先到客户档案删掉不用的，再试一次。',
  mail_missing:'邮件通知还没有接通。',mail_off:'邮件通知已停用，请先到「设置」里启用。',mail_failed:'邮件没有发出，请稍后再试。',
  mail_suppressed:'公司邮箱曾经退信或被标为垃圾邮件，Cloudflare 暂停了向它发信。请到 Cloudflare 的 Email Sending → Suppressions 里移除这个地址。',
  mail_recipient:'公司邮箱还没有在 Cloudflare 完成验证，邮件没有发出。请先点开验证邮件里的链接。',mail_sender:'Cloudflare 没有接受发件地址，邮件没有发出。请联系维护系统的人。',
  too_many_agents:'最多 10 个在用的 AI 助手，请先停用不用的。',proposal_closed:'这条请求已经处理过，或已被撤回。',
  has_job:'这条询价已转成业务单，请在业务单或客户档案里删除。',
  consent_needed:'请先确认客户同意继续保存资料。',nothing_to_save:'请填写跟进内容，或修改下次跟进日期、负责人。',
  needs_agreed_quote:'客户确认报价后才能进行这一步。请先在「报价」里标记客户已确认。',
  has_agreed_quote:'已有客户确认的报价。需要退回时，请负责人先作废该报价。',
  already_accepted:'这个业务单已有一份客户确认的报价，请先作废旧的。',deal_closed:'业务单已结束，不能再报价。已完成的请先把进度点回「安装」，未成交的请先点「恢复跟进」。',
  quote_expired:'报价已过有效期，请先改期或新做一版。',has_money:'已有确认的报价或收款记录，不能删除。',
  overpaid:'收款会超过合同金额。',refund_too_large:'退款不能超过已收金额。',
  customer_exists:'已有客户使用相同的联系方式。',already_erased:'该客户资料已删除。',
  payment_changed:'报价或收款币种已变更。请关闭窗口并刷新业务单，核对金额和币种后再登记。',
  attendance_only:'该账号只可查看本人考勤与登录设置。',already_in:'已有上班记录，请先核对当前班次。',
  not_clocked_in:'未找到待下班的记录，请刷新核对。',shift_changed:'班次已变化，请刷新后重新核对。',punch_conflict:'这次打卡状态已变化，请刷新记录核对。',
  site_missing:'打卡地点已停用或不存在，请刷新地点。',site_invalid:'请核对地点名称、经纬度和半径。',site_duplicate:'同名地点已存在，请检查地点列表。',
  location_invalid:'定位无效，请重新定位。',location_inaccurate:'定位误差较大，请开启精确定位，移至开阔位置后再试。',out_of_range:'当前位置超出所选地点的打卡范围，请核对地点后再试。',
  amount:'请检查金额。单价最多 4 位小数，其他金额最多 2 位，合计不能为负。',quantity:'请填写大于 0 的数量，最多 6 位小数。',
  items:'请检查产品明细，每行都要有名称和单位。',contact:'请检查联系方式的格式。',date:'请检查日期。',
  invalid_fields:'有内容没填完整或过长，请检查。',confirmation_required:'请先确认。',size:'内容过长，请删减后再保存。'
};
/** A unit price with thousands separators, keeping up to four decimals as typed. */
export const priceText=value=>{const [n,d='']=String(value).split('.');return n.replaceAll(/\B(?=(\d{3})+$)/g,',')+'.'+d.padEnd(2,'0');};
// Business days, follow-ups and the timestamps on a phone abroad use the same clock.
let formatter;
export const stamp=ts=>(formatter??=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})).format(ts*1000);
const offset=28_800_000;
export const today=(days=0)=>new Date(Date.now()+offset+days*86_400_000).toISOString().slice(0,10);
export const dateOf=ts=>new Date(ts*1000+offset).toISOString().slice(0,10);

let timer;
export function notice(msg){
  clearTimeout(timer);
  const node=$('notice');
  (all('dialog[open]').pop()||document.body).append(node);
  node.textContent=msg;node.hidden=false;
  timer=setTimeout(()=>{node.hidden=true;},6000);
}
export const hooks={signedOut(){},failed(){return false;}};
// Answers that arrive after signing out belong to nobody and are dropped.
let visit=0;
export const forget=()=>{visit++;};
export function afterDialogs(fn){
  const mine=visit;
  const show=()=>{
    if(mine!==visit){return;}
    const top=all('dialog[open]').pop();
    if(top){top.addEventListener('close',show,{once:true});}else{fn();}
  };
  show();
}
// Capture the visit, not just its URL. Back can open the same record twice
// while a response for the previous visit is still in flight.
let pageVersion=0;
export const nextPage=()=>{pageVersion++;dispatchEvent(new Event('lisheng:leave'));};
export function onPage(){
  const version=pageVersion;
  return ()=>version===pageVersion;
}
export async function call(path,content={}){
  const mine=visit;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),16_000);
  let response,data;
  try{
    response=await fetch('/api/admin/'+path,{
      method:'POST',headers:{'content-type':'application/json','x-lisheng-console':'1'},
      credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal,
      body:JSON.stringify(content)
    });
    data=await response.json();
  }catch(error){throw Object.assign(new Error(mine===visit?'no_answer':'signed_out',{cause:error}),{advice:unanswered(path,content)});}
  finally{clearTimeout(timeout);}
  if(mine!==visit){throw new Error('signed_out');}
  if(!response.ok){
    if(response.status===401){hooks.signedOut();}
    throw Object.assign(new Error(data.error),{data});
  }
  return data;
}
// Reading again is harmless. Saving again is only harmless when the server can recognise the request.
const reading=new Set(['status','list','detail','attendance','attendance-status','overview','members','passkeys','passkey-options','deals','deal','customers','customer','quote','report','settings','audit','export']);
const repeatable=new Set(['update','deal-move','settings-save','mail-switch','rotate','logout']);
const unanswered=(path,content)=>reading.has(path)?'载入失败，请检查网络后再试一次。':content.requestId||content.version||repeatable.has(path)?
  '没有收到确认，可能是网络不稳。可以再试一次，不会重复保存。':'没有收到确认，可能已经保存。请先刷新核对，再决定要不要重试。';
export const explain=error=>messages[error.message]||error.advice||'操作没有完成，请刷新后重试。';
export const tell=error=>{if(error.message!=='signed_out'){notice(explain(error));}};
/** One click, one request. Errors are explained in place of being thrown away. */
export function run(fn,node){
  return async event=>{
    event?.preventDefault();
    const drawer=node?.closest('#order,#rotate');
    if(node?.disabled||drawer?.inert){return;}
    if(node){node.disabled=true;}
    // The page is redrawn when the answer arrives, so nothing can be typed into it until then.
    const area=drawer||node?.closest('dialog form')?.querySelector('.dialog-body')||node?.closest('main>section');
    if(area){area.inert=true;}
    try{await fn(event);}
    catch(error){if(!hooks.failed(error,node)){tell(error);}}
    finally{
      if(area){area.inert=false;}
      if(node){node.disabled=node.dataset.locked==='1';}
      if(node?.isConnected&&document.activeElement===document.body&&!node.closest('[hidden]')){node.focus({preventScroll:true});}
    }
  };
}
export const on=(id,fn)=>{$(id).onclick=run(fn,$(id));};

// A cursor belongs only to the exact query that produced the visible rows.
// Typing before pressing "more" starts the new search at its first page.
export function pagedList(path,filters,render,first=null,host=null){
  let key,cursor,sequence=0;
  const load=async (next=false)=>{
    const request=++sequence,params=filters(),current=JSON.stringify(params);
    const append=next&&current===key&&cursor!==null&&cursor!==undefined;
    const active=onPage();
    host?.setAttribute('aria-busy','true');
    let data;
    try{data=await call(path,{...params,before:append?cursor:first});}
    catch(error){
      if(request!==sequence||!active()||error.message==='signed_out'){return;}
      if(!host||!host.isConnected||error.message==='sign_in'){throw error;}
      host.querySelector('.list-error')?.remove();
      if(!append){
        key=undefined;cursor=undefined;host.pages=0;
        host.replaceChildren();
        const more=host.nextElementSibling;
        if(more?.matches('button.center,#more')){more.hidden=true;}
      }
      host.append(el('div',{class:'empty list-error',role:'status'},el('p',{},explain(error)),
        button('重新加载列表','outline',()=>load(append))));
      return;
    }finally{
      if(request===sequence){host?.removeAttribute('aria-busy');}
    }
    if(request!==sequence||!active()){return;}
    host?.querySelector('.list-error')?.remove();
    cursor=render(data,append,params);
    if(host){host.pages=append?(host.pages||1)+1:1;}
    key=current;
  };
  // Re-read only the pages needed to return to a scrolled list. Never persist
  // customer data or opaque cursors in the URL, history state or storage.
  load.restore=async (pages=1)=>{
    const active=onPage();
    for(let i=0;i<pages&&active();i++){
      const version=sequence+1;
      await load(i>0);
      if(sequence!==version||cursor===null||cursor===undefined||host?.querySelector('.list-error')){break;}
    }
  };
  return load;
}
// Native search fields also fire "search" on Enter in some browsers.
// Submit handles Enter. Only clearing the field needs a separate reload.
export function clearSearch(input,load){
  input.oninput=run(event=>{
    if(!event.isComposing&&!input.value){return load();}
  });
}

// A few embedded mobile browsers support modules but lack native modal dialogs.
// Keep the same form and submit handlers, including native input validation.
export function supportDialog(dialog){
  if(typeof dialog.showModal==='function'&&typeof dialog.close==='function'){return dialog;}
  dialog.classList.add('compat-dialog');
  dialog.setAttribute('role','dialog');
  dialog.setAttribute('aria-modal','true');
  let opener;
  if(!('open' in dialog)){
    Object.defineProperty(dialog,'open',{get:()=>dialog.hasAttribute('open')});
  }
  const focusables=()=>all('input,textarea,select,button,a[href],summary',dialog).filter(n=>!n.disabled&&n.offsetWidth);
  const keyboard=event=>{
    if(event.defaultPrevented||event.isComposing||all('dialog[open]').pop()!==dialog){return;}
    if(event.key==='Escape'){
      event.preventDefault();
      if(dialog.inert){return;}
      if(dialog.dismiss){dialog.dismiss();}else{dialog.close();}
    }else if(event.key==='Tab'){
      const list=focusables(),i=list.indexOf(document.activeElement);
      if(list.length&&(i<0||(event.shiftKey?i===0:i===list.length-1))){
        event.preventDefault();list[event.shiftKey?list.length-1:0].focus();
      }
    }
  };
  dialog.showModal=()=>{
    if(dialog.open){return;}
    opener=document.activeElement;
    dialog.setAttribute('open','');
    document.body.classList.add('compat-open');
    const stack=all('dialog[open]');
    for(const el of stack){el.classList.toggle('front',el===dialog);}
    document.addEventListener('keydown',keyboard);
    focusables()[0]?.focus();
  };
  dialog.close=()=>{
    if(!dialog.open){return;}
    dialog.removeAttribute('open');dialog.classList.remove('front');
    document.removeEventListener('keydown',keyboard);
    const top=all('dialog[open]').pop();
    if(top){top.classList.add('front');}else{document.body.classList.remove('compat-open');}
    if(opener?.isConnected){opener.focus({preventScroll:true});}
    dialog.dispatchEvent(new Event('close'));
  };
  return dialog;
}

/** A question with an optional answer. Resolves to null when dismissed, and to 'second' for the other choice. */
export function ask({title,text,label,required=false,action='确定',second='',danger=false,value='',multiline=true}){
  return new Promise(resolve=>{
    const input=label&&(multiline?el('textarea',{rows:3,maxlength:300,required,value}):el('input',{maxlength:300,required,value}));
    const dialog=el('dialog',{class:'small','aria-labelledby':'ask-title'});
    let answer=null;
    const form=el('form',{method:'dialog'},
      el('div',{class:'dialog-head'},el('h2',{id:'ask-title'},title)),
      el('div',{class:'dialog-body'},text&&el('p',{},text),input&&field(label,input)),
      el('div',{class:'dialog-foot'},el('button',{type:'button',class:'outline',onclick:()=>dialog.close()},'取消'),
        second&&el('button',{type:'button',class:'outline',onclick:()=>{answer='second';dialog.close();}},second),
        el('button',{type:'submit',class:danger?'primary danger':'primary'},action)));
    form.onsubmit=event=>{event.preventDefault();answer=input?input.value.trim():true;if(!required||answer){dialog.close();}};
    dialog.addEventListener('close',()=>{if(dialog.contains($('notice'))){document.body.append($('notice'));}dialog.remove();resolve(answer);});
    dialog.append(form);document.body.append(dialog);dialog.showModal();
    (input||form.querySelector('.primary')).focus();
  });
}
/** A form in a dialog. It stays open when `submit` throws or returns false, and asks before typed text is lost. */
export function sheet(title,body,{action='保存',submit,wide=false}={}){
  const dialog=el('dialog',{class:wide?'wide':'small','aria-labelledby':'sheet-title'});
  const send=el('button',{type:'submit',class:'primary'},action);
  let saving=false;
  const dismiss=()=>{
    if(saving){notice('正在等待保存结果，请稍候。');return;}
    if(!guard.sheet||confirm('填写的内容还没保存，确定关闭吗？')){dialog.close();}
  };
  const form=el('form',{},
    el('div',{class:'dialog-head'},el('h2',{id:'sheet-title'},title),el('button',{type:'button',class:'text',onclick:dismiss},'关闭')),
    el('div',{class:'dialog-body'},body),
    submit&&el('div',{class:'dialog-foot'},el('button',{type:'button',class:'outline',onclick:dismiss},'取消'),send));
  if(submit){form.oninput=()=>{guard.sheet=true;};form.onchange=form.oninput;}
  form.onsubmit=run(async()=>{
    if(!submit){return;}
    saving=true;
    try{if(await submit()!==false){dialog.close();}}
    finally{saving=false;}
  },send);
  dialog.dismiss=dismiss;
  dialog.oncancel=event=>{event.preventDefault();dismiss();};
  // Escape is handled for the whole page, because focus can leave the fields after a failed save.
  const escape=event=>{if(event.key==='Escape'&&!event.isComposing&&all('dialog[open]').pop()===dialog){event.preventDefault();dismiss();}};
  document.addEventListener('keydown',escape);
  dialog.addEventListener('close',()=>{document.removeEventListener('keydown',escape);guard.sheet=false;if(dialog.contains($('notice'))){document.body.append($('notice'));}dialog.remove();});
  dialog.append(form);document.body.append(dialog);dialog.showModal();
  return dialog;
}
/** Save a record that has a version. If someone else saved first, the typed text stays and the person decides.
    Resolves to the answer, to 'latest' when the other version should be shown, or to null to keep editing. */
export async function saveOver(version,send,latest){
  const active=onPage();
  try{
    const saved=await send(version);
    return active()?saved:null;
  }
  catch(error){
    if(!active()){return null;}
    if(error.message!=='stale'){throw error;}
    const choice=await ask({title:'这份内容刚被别处改过',text:'可能是同事，也可能是您另开的窗口。您填写的内容还在，要怎么处理？',action:'用我填的覆盖',second:'放弃我的，看最新的'});
    if(!active()){return null;}
    if(choice!==true){return choice==='second'?'latest':null;}
    const revision=await latest();
    return active()?saveOver(revision,send,latest):null;
  }
}
const cell=v=>{const s=String(v??'');return '"'+(/^\s*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';};
export function saveCSV(name,lines){
  const url=URL.createObjectURL(new Blob(['\ufeff'+lines.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=el('a',{href:url,download:name});
  (document.querySelector('dialog[open]')||document.body).append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30_000);
}
export const empty=(title,text,...more)=>el('div',{class:'empty'},el('h2',{},title),el('p',{},text),...more);
export const badge=stage=>el('span',{class:'badge s-'+stage},stages[stage]);
/** Unsaved work asks before it is left behind. `copy` carries a quotation to its next revision. */
export const guard={dirty:false,sheet:false,copy:null};
export function leave(){
  if(guard.dirty&&!confirm('有内容还没保存，确定离开吗？')){return false;}
  // A field that keeps the cursor reports one more change when it disappears.
  if(guard.dirty){document.activeElement?.blur();}
  guard.dirty=false;
  return true;
}
/** Whether this page is still the one on screen. A late answer must not redraw the next page. */
export const at=path=>location.hash==='#/'+path;
export const go=path=>dispatchEvent(new CustomEvent('lisheng:go',{detail:path}));
export const link=(text,path,cls='link')=>el('a',{class:cls,href:'#/'+path,onclick:event=>{
  if(event.metaKey||event.ctrlKey||event.shiftKey){return;}
  event.preventDefault();go(path);
}},text);
/** <dl> rows for the pairs that have a value. */
export const facts=pairs=>pairs.flatMap(([name,value])=>value?[el('div',{},el('dt',{},name),el('dd',{},value))]:[]);
