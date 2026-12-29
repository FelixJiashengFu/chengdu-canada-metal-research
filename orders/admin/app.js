import {$,all,ask,button,call,channelNames,clearSearch,contactLink,explain,forget,guard,hooks,leave,make,messages,nextPage,notice,on,pagedList,passkeysWork,run,saveCSV,stamp,supportDialog,tell} from './kit.js';

const states={new:'待跟进',following:'跟进中',quoted:'已报价',closed:'已结束'};
/** Enquiries from before the binding were sent by email only. */
const noticeText=order=>order.notification==='confirmed'&&!order.sent_at?order.mail==='sent'?'绑定前收到，看邮件':'绑定前收到，没有发提醒':notes[order.notification];
const notes={waiting:'等待提醒',sending:'正在提醒',confirmed:'已提醒',deferred:'稍后重试',failed:'提醒没有发出'};
const suffixes={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'};
const mailNotes={off:'没有发送邮件',waiting:'邮件等待发送',sending:'邮件正在发送',sent:'已发到公司邮箱',failed:'邮件没有发出'};
const randomCode=()=>[...crypto.getRandomValues(new Uint8Array(20))].map(b=>b.toString(16).padStart(2,'0')).join('');
const shownCode=()=>randomCode().match(/.{5}/g).join('-');
const drawn=['home','deals','deal','quote','customers','customer','report','attendance'];
let current,changing=false,selectedRef='',ticket='',statusVersion=0,info,wanted='',turn=0;
const returnTo=new Map();
function remember(){
  const panel=document.querySelector('main>section:not([hidden])');
  if(!panel||!['deals','customers','orders'].includes(panel.id)){return;}
  const rows=panel.querySelector('.framed,#rows');
  returnTo.set(place,{search:panel.querySelector('input[type=search]')?.value||'',
    mine:panel.querySelector('input[type=checkbox]')?.checked,filter:$('filter').value,
    scroll:window.scrollY,pages:rows?.pages||1});
  if(returnTo.size>16){returnTo.delete(returnTo.keys().next().value);}
}
function connection(){
  $('connection').hidden=navigator.onLine;
}
addEventListener('offline',connection);
addEventListener('online',connection);
connection();
for(const install of all('.install')){
  install.onclick=()=>dispatchEvent(new Event('lisheng:install'));
}
function show(view){
  $('busy').hidden=view!=='busy';
  const outside=view==='login'||view==='activate'||!info;
  for(const id of ['login','activate','load-error',...Object.keys(pages)]){$(id).hidden=id!==view;}
  $('menu').hidden=outside;$('who').hidden=outside;document.body.classList.toggle('outside',outside);
  const section={deal:'deals',quote:'deals',customer:'customers'}[view]||view;
  const limited=!!info?.me.attendanceOnly;
  $('menu').classList.toggle('clock-only',limited);
  for(const tab of all('[data-view]')){
    tab.hidden=limited&&!['attendance','settings'].includes(tab.dataset.view);
    if(tab.dataset.view===section){tab.setAttribute('aria-current','page');}else{tab.removeAttribute('aria-current');}
  }
}
function clearPrivate(){
  statusVersion++;turn++;forget();nextPage();returnTo.clear();
  current=null;info=null;changing=false;selectedRef='';guard.dirty=false;guard.sheet=false;guard.copy=null;
  $('filter').value='';$('notice').hidden=true;
  for(const d of all('dialog[open]')){d.close();}
  for(const id of ['rows','body','paper',...drawn,'p-access','p-quotes','p-agents','p-data']){$(id).replaceChildren();}
  $('pair-error').hidden=true;
  for(const id of ['wx-appid','wx-secret','group-address','first-code','new-code','pair-code','login-code','ref']){$(id).value='';}
  show('login');
}
hooks.signedOut=clearPrivate;
hooks.failed=(error,node)=>{
  if(error.message==='already_set'&&ticket){ticket='';show('login');}
  if($('settings').hidden||!node?.closest('#connect-ui')){return false;}
  $('pair-error').hidden=false;$('pair-error').textContent=explain(error);
  $('pair-error').scrollIntoView({block:'nearest'});
  return true;
};
async function clipboard(node){
  try{await navigator.clipboard.writeText(node.value);}
  catch{node.type='text';node.select();if(!document.execCommand('copy')){notice('已选中，请手动复制。');return;}}
  notice('登录码已复制。请放入密码管理器，不要在聊天中发送。');
}
all('[data-copy]').forEach(b=>b.onclick=()=>clipboard($(b.dataset.copy)));
all('.reveal').forEach(b=>b.onclick=()=>{
  const node=$(b.dataset.field);node.type=node.type==='password'?'text':'password';
  b.textContent=node.type==='password'?'显示登录码':'隐藏登录码';
});
all('dialog').forEach(d=>{
  supportDialog(d);
  d.querySelector('[data-close]').onclick=()=>{if(!d.inert){d.close();}};
  d.oncancel=event=>{if(d.inert){event.preventDefault();}};
  d.addEventListener('close',()=>{
    if(d.id==='order'){current=null;$('body').replaceChildren();}
    if(d.id==='rotate'){$('new-code').value='';}
    if(d.contains($('notice'))){$('notice').hidden=true;}
  });
});
async function status(){
  const request=++statusVersion,result=await call('status');
  if(request!==statusVersion){return;}
  info=result;
  $('who-name').textContent=info.me.name;
  $('t-wechat').hidden=$('back').hidden=!!info.me.attendanceOnly;
  if(info.me.attendanceOnly){
    $('t-quotes').hidden=$('t-data').hidden=true;
    return;
  }
  for(const key of ['total','fresh','attention']){$(key).textContent=info[key];}
  $('n-orders').textContent=info.fresh;$('n-orders').hidden=!info.fresh;
  $('n-home').textContent=info.proposals;$('n-home').hidden=!info.proposals;
  const owner=info.me.role==='owner';
  for(const id of ['t-quotes','t-agents','t-data']){$(id).hidden=!owner;}
  $('wechat-staff').hidden=owner;
  const {mail}=info;
  $('mail-state').textContent=mail?mail.on?'已启用。新询价的完整内容会发到 '+mail.to+'。':'已停用。新询价只保存在系统里。':'还没有接通。';
  $('mail-state').classList.toggle('ok',Boolean(mail?.on));
  $('mail-actions').hidden=!owner||!mail;$('mail-switch').textContent=mail?.on?'停用邮件通知':'启用邮件通知';
  const text=info.confirmed?(info.way==='group'?'已绑定企业微信群':'已绑定个人微信')+' · '+stamp(info.confirmed):'还没有绑定微信。新询价目前只发邮件。';
  $('channel').textContent=info.confirmed?'微信提醒已开启':'微信提醒还没有绑定，点这里设置';
  $('channel-state').textContent=info.pending?'验证码已发出，输入后才会生效。':text;
  for(const id of ['channel','channel-state']){$(id).classList.toggle('ok',Boolean(info.confirmed)&&!info.pending);}
  showBinding();
  $('confirm-form').hidden=!info.pending;
}
/** The form for a new binding, or what can be done with the present one. */
function showBinding(){
  const owner=info.me.role==='owner',bound=Boolean(info.confirmed),editing=!bound||changing||Boolean(info.pending);
  $('connect-ui').hidden=!owner||!editing;$('connected').hidden=!owner||editing;
  $('keep').hidden=!bound||Boolean(info.pending);
}
function rowButton(order){
  const row=make('button',undefined,'row');
  row.type='button';
  row.append(make('strong',order.reference),make('time',stamp(order.received)),
    make('span',order.quick?'留言':order.items+' 项'),make('span',order.state==='new'?'待跟进':states[order.state]),
    order.mail==='failed'?make('span','邮件没有发出','pending'):!info.confirmed?make('span',order.mail==='sent'?'已发邮件':'','log'):make('span',noticeText(order),order.notification==='confirmed'?'log':'pending'),
    make('span','→'));
  row.onclick=run(()=>detail(order.reference),row);
  return row;
}
const loadRows=pagedList('list',()=>({ref:$('ref').value.trim(),state:$('filter').value}),(data,more)=>{
  if(!more){$('rows').replaceChildren();}
  if(!data.orders.length&&!more){
    const empty=make('div',undefined,'empty');
    empty.append(make('h2',info.total?'没有符合条件的询价':'暂时没有新询价'),
      make('p',info.total?'请调整筛选项或清空单号。':'客户提交后，点击刷新订单即可查看。'));
    $('rows').append(empty);
  }
  let last=null;
  for(const order of data.orders){$('rows').append(rowButton(order));last=order.seq;}
  $('more').hidden=!data.more;
  return data.more?last:null;
},0,$('rows'));
async function inbox(_,saved){
  const n=turn;
  if(saved){$('ref').value=saved.search;$('filter').value=saved.filter;}
  await loadRows.restore(saved?.pages);
  if(n!==turn){return;}
  show('orders');
  if(selectedRef){const ref=selectedRef;selectedRef='';await detail(ref);}
}
async function settings(tab){
  const n=turn;
  const owner=info.me.role==='owner',names=owner?['access','wechat','quotes','agents','data']:info.me.attendanceOnly?['access']:['access','wechat'];
  const chosen=names.includes(tab)?tab:'access';
  for(const name of ['access','wechat','quotes','agents','data']){
    $('p-'+name).hidden=name!==chosen;
    $('t-'+name).setAttribute('aria-selected',String(name===chosen));$('t-'+name).tabIndex=name===chosen?0:-1;
  }
  if(chosen==='wechat'){changing=false;showBinding();}
  else{
    const {accessTab,agentsTab,dataTab,quotesTab}=await import('./access.js');
    if(n!==turn){return;}
    if(chosen==='access'){await accessTab($('p-access'),info.me);}
    if(chosen==='quotes'){await quotesTab($('p-quotes'));}
    if(chosen==='agents'){await agentsTab($('p-agents'));}
    if(chosen==='data'){await dataTab($('p-data'));}
  }
  if(n!==turn){return;}
  show('settings');
  $('t-'+chosen).scrollIntoView({block:'nearest',inline:'nearest'});
  if(chosen==='wechat'&&info.pending){$('pair-code').focus();}
}
// Login, settings and the inbox don't need the job or quotation editors.
const business=draw=>async (param,saved)=>{
  const n=turn,[module]=await Promise.all([import('./business.js'),loadPanelStyle('business')]);
  if(n===turn){await draw(module,param,saved);}
};
// Keep location and attendance history out of the login and RFQ paths.
// Share concurrent loads. A failed download must not poison later visits.
const panelStyles=new Map();
function loadPanelStyle(name){
  if(!panelStyles.has(name)){
    const pending=new Promise((resolve,reject)=>{
      const css=make('link');
      const failed=()=>{
        clearTimeout(timer);css.remove();panelStyles.delete(name);reject(new Error('unavailable'));
      };
      const timer=setTimeout(failed,12_000);
      css.rel='stylesheet';css.href='/admin/'+name+'.css';
      css.onload=()=>{clearTimeout(timer);resolve();};
      css.onerror=failed;
      document.head.append(css);
    });
    panelStyles.set(name,pending);
  }
  return panelStyles.get(name);
}
const pages={
  home:business(m=>m.home($('home'),info.me)),orders:inbox,
  attendance:async()=>{
    const n=turn,[module]=await Promise.all([import('./attendance.js'),loadPanelStyle('attendance')]);
    if(n===turn){await module.attendancePage($('attendance'),info.me);}
  },
  deals:business((m,p,saved)=>m.dealsPage($('deals'),p,info.me,saved)),
  deal:business((m,p)=>m.dealPage($('deal'),p,info.me)),
  quote:async p=>{
    const n=turn,[{quotePage}]=await Promise.all([import('./quote.js'),loadPanelStyle('business'),loadPanelStyle('quote')]);
    if(n===turn){await quotePage($('quote'),p);}
  },
  customers:business((m,p,saved)=>m.customersPage($('customers'),saved)),
  customer:business((m,p)=>m.customerPage($('customer'),p,info.me)),
  report:business(m=>m.reportPage($('report'))),settings
};
let shown='';
/** The address decides what is shown, so back, forward and refresh all work. */
async function open(saved){
  nextPage();
  const [view='home',param='']=(location.hash.startsWith('#/')?location.hash.slice(2):'home').split('/');
  const n=++turn;
  let known=Object.keys(pages).includes(view)?view:'home';
  // The first page needs to know who is signed in. Later pages refresh the counters alongside.
  let argument;
  try{argument=decodeURIComponent(param);}
  catch{history.replaceState(history.state,'','#/home');return open();}
  const loading=setTimeout(()=>{if(n===turn&&!guard.dirty){show('busy');}},250);
  try{
    const counters=status();
    if(!info||known==='settings'||info.me.attendanceOnly){await counters;}
    if(n!==turn){return;}
    if(info.me.attendanceOnly&&known!=='attendance'&&known!=='settings'){
      known='attendance';argument='';selectedRef='';
      history.replaceState({at:place},'','#/attendance');
    }
    await Promise.all([pages[known](argument,saved),counters]);
  }catch(error){
    if(error.message==='sign_in'){throw error;}
    if(n!==turn||error.message==='signed_out'){return;}
    if(error.message==='missing'&&known==='orders'){show('orders');notice(messages.missing);return;}
    $('load-reason').textContent=explain(error);
    $('return-home').hidden=!info||known==='home'||info.me.attendanceOnly;
    show('load-error');
    $('load-error').querySelector('h1').focus();
    return;
  }finally{clearTimeout(loading);}
  if(n!==turn){return;}
  show(known);
  for(const id of drawn){if(id!==known){$(id).replaceChildren();}}
  const address=known+'/'+param;
  if(shown!==address||saved){
    shown=address;
    document.querySelector('#'+known+' h1')?.focus({preventScroll:true});
    scrollTo(0,saved?.scroll||0);
  }
}
on('retry-page',()=>open(returnTo.get(place)));
on('return-home',()=>go('home'));
// Each entry in the browser history carries its position, so a refused Back or Forward can be undone exactly.
let place=history.state?.at||0,undoing=false;
function go(path){
  if(!leave()){return Promise.resolve();}
  if(location.hash!=='#/'+path){remember();place++;returnTo.delete(place);history.pushState({at:place},'','#/'+path);}
  return open();
}
addEventListener('lisheng:go',event=>{go(event.detail).catch(tell);});
addEventListener('popstate',event=>{
  if(undoing){undoing=false;return;}
  if(!location.hash.startsWith('#/')){return;}
  let next=event.state?.at;
  if(next===undefined){next=place+1;history.replaceState({at:next},'');}
  // Back closes an open window first and leaves the page where it is.
  const top=all('dialog[open]').pop();
  if(top||!leave()){
    if(next!==place){undoing=true;history.go(place-next);}
    if(top&&!top.inert){if(top.dismiss){top.dismiss();}else{top.close();}}
    return;
  }
  remember();place=next;open(returnTo.get(place)).catch(tell);
});
addEventListener('beforeunload',event=>{if(guard.dirty||guard.sheet){event.preventDefault();}});
async function detail(ref){
  const n=turn,[{order},{productName,unitName}]=await Promise.all([call('detail',{reference:ref}),import('./products.js')]);
  if(n!==turn){return;}
  current=order;
  const d=order.details;
  $('reference').textContent=order.reference;
  $('order-state').value=order.state;
  $('convert').textContent=order.job?'打开业务单 '+order.job:'转为业务单';
  const body=$('body'),table=make('dl');
  const quick=d.kind==='quick',entries=[['收单时间',stamp(order.received)],['联系人',d.name],[channelNames[d.method],d.contact],
    ...(quick?[['联系电话',d.phone],['询价内容',d.notes]]:[['项目',d.project],['交货地点',d.location],['期望交期',d.delivery],['其他要求',d.notes]])];
  for(const [k,v] of entries){
    const dd=make('dd');
    if(k===channelNames[d.method]||k==='联系电话'){dd.append(contactLink(k==='联系电话'?'phone':d.method,v));}
    else{dd.textContent=v||'—';}
    table.append(make('dt',k),dd);
  }
  body.replaceChildren(table);
  if(d.attachment&&suffixes[d.attachment.type]){
    const suffix=suffixes[d.attachment.type],save=button('下载附件 · '+suffix.toUpperCase()+' · '+Math.ceil(d.attachment.size/1000)+' KB','outline',()=>{
      const bytes=Uint8Array.from(atob(d.attachment.data),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
      const link=make('a');
      link.download=order.reference+'.'+suffix;link.href=url;body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30_000);
    });
    save.id='save-attachment';
    body.append(save,make('p','附件来自客户，请核实来源并检查文件后再打开。原始询价满 90 天后附件会一起删除，需要的请先下载保存。','note'));
  }
  if(d.rows.length){body.append(make('h2','询价明细 · '+order.items+' 项'));}
  d.rows.forEach((item,i)=>{
    const line=make('div',undefined,'item'),name=make('div');
    name.append(make('strong',(i+1)+'. '+productName(item)),make('p',item.spec||'规格待沟通'));
    line.append(name,make('span',(item.quantity||'待定')+' '+unitName(item.unit)));body.append(line);
  });
  body.append(make('h2','通知'),make('p','微信　'+(info.confirmed||order.notification==='confirmed'?noticeText(order)+(order.signal?'　'+(messages[order.signal]||''):''):'还没有绑定')));
  if(info.mail){
    body.append(make('p','邮件　'+mailNotes[order.mail]+(order.mail==='sent'?'　'+stamp(order.mail_at):'')+
      (order.mail==='failed'?'　自动重试已经结束，请排除原因后点「发送邮件」。':order.mail_note?'　系统会自动重试。':'')));
    if(order.mail_note&&order.mail_note!=='mail_failed'){body.append(make('p',messages[order.mail_note],'note'));}
    if(info.mail.on&&order.mail!=='sending'){
      body.append(button(order.mail==='sent'?'再发一次邮件':'发送邮件','outline',async()=>{
        try{await call('mail-send',{reference:ref});}finally{await detail(ref);}
        notice('已发到公司邮箱。');
      }));
    }
  }
  if(['failed','deferred','waiting'].includes(order.notification)&&info.confirmed){
    const retry=make('button','重新通知','outline');retry.type='button';
    retry.onclick=run(async()=>{
      await call('retry',{reference:ref});await detail(ref);await status();await loadRows();
    },retry);
    body.append(retry);
  }
  if(info.me.role==='owner'&&!order.job){
    body.append(button('删除这条询价','text danger',async()=>{
      if(!await ask({title:'删除询价 '+ref,text:'联系人和清单会永久删除，无法恢复。'+(info.mail?'公司邮箱里的询价邮件请另外删除，可按单号搜索。':''),action:'永久删除',danger:true})){return;}
      await call('inquiry-delete',{reference:ref,confirm:true});
      $('order').close();await status();await loadRows();notice('已删除。');
    }));
  }
  body.scrollTop=0;
  if(!$('order').open){$('order').showModal();}
}
on('save-csv',async()=>{
  const {productName,unitName}=await import('./products.js');
  if(!current){return;}
  const d=current.details;
  const lines=d.kind==='quick'?[['单号','收单时间','联系人','电子邮箱','联系电话','询价内容','附件类型'],
    [current.reference,stamp(current.received),d.name,d.contact,d.phone,d.notes,d.attachment?.type||'']]:
    [['单号','收单时间','联系人','联系方式','联系信息','项目','交货地点','交期','产品','规格','数量','单位','其他要求'],
    ...d.rows.map(r=>[current.reference,stamp(current.received),d.name,channelNames[d.method],d.contact,
      d.project,d.location,d.delivery,productName(r),r.spec,r.quantity,unitName(r.unit),d.notes])];
  saveCSV(current.reference+'.csv',lines);
});
on('update',async()=>{
  await call('update',{reference:current.reference,state:$('order-state').value});
  $('order').close();await status();await loadRows();notice('跟进状态已更新。');
});
on('convert',async()=>{
  if(current.job){const {job}=current;$('order').close();await go('deal/'+job);return;}
  const {reference,consent}=current;
  // Enquiries sent before the wording changed were promised deletion after 90 days.
  if(consent.endsWith('-1')&&!await ask({title:'确认客户同意',action:'客户已同意，转入',
    text:'这位客户提交时，网页告知资料只保存 90 天。转成业务单后会继续保存，请先在电话或微信里告诉客户并得到同意。'})){return;}
  let made;
  try{made=await call('convert',{reference,agreed:true});}
  catch(error){
    if(!error.data?.number){throw error;}
    $('order').close();await go('deal/'+error.data.number);notice(messages.already_converted);return;
  }
  $('order').close();await go('deal/'+made.number);
  notice((made.returning?'已转为业务单，并归到同一联系方式的老客户名下。':'已转为业务单，客户资料也建好了。')+(made.attachment?'客户的附件还在原询价里，90 天后会删除，请及时下载保存。':''));
});
for(const tab of all('[data-view]')){tab.onclick=run(()=>go(tab.dataset.view));}
on('refresh',()=>go('orders'));on('back',()=>go('orders'));on('channel',()=>go('settings/wechat'));
const settingTabs=all('[role=tab]',$('settings'));
settingTabs.forEach(tab=>{tab.onclick=run(()=>go('settings/'+tab.id.slice(2)));});
document.querySelector('.tabs').onkeydown=event=>{
  const visible=settingTabs.filter(tab=>!tab.hidden),at=visible.indexOf(event.target);
  const next={ArrowRight:at+1,ArrowLeft:at-1,Home:0,End:visible.length-1}[event.key];
  if(at<0||next===undefined){return;}
  event.preventDefault();const tab=visible[(next+visible.length)%visible.length];tab.focus();tab.click();
};
on('more',()=>loadRows(true));
$('filter').onchange=run(()=>loadRows());
$('find').onsubmit=run(()=>loadRows());
clearSearch($('ref'),loadRows);
all('#summary [data-status]').forEach(b=>b.onclick=run(async()=>{
  $('ref').value='';$('filter').value=b.dataset.status;await loadRows();
},b));
on('logout',async()=>{if(!leave()){return;}await call('logout');clearPrivate();notice('已退出。');});
$('saved').onchange=()=>{$('start').disabled=!$('saved').checked;};
on('start',async()=>{
  if(!$('saved').checked||!ticket){return;}
  await call('activate',{ticket,code:$('first-code').value.replaceAll('-','')});
  ticket='';$('first-code').value='';wanted='settings/access';await enter();
});
$('sign-in').onsubmit=run(async()=>{
  await call('login',{code:$('login-code').value});
  $('login-code').value='';
  await enter();
},$('sign-in').querySelector('button'));
/** After signing in, continue to the page that was asked for. */
async function enter(){
  if(selectedRef){wanted='orders';}
  const target=wanted||'home';wanted='';info=null;shown='';$('notice').hidden=true;
  history.replaceState({at:place},'','#/'+target);
  await open();
}
on('passkey-login',async()=>{
  const {passkeyLogin}=await import('./access.js');
  if(await passkeyLogin()){await enter();}
});
addEventListener('lisheng:renew',event=>{
  $('new-code').value=shownCode();$('new-code').type='password';
  $('drop-devices').checked=true;$('device-choice').hidden=!event.detail;$('device-count').textContent=event.detail;
  $('rotate').showModal();
});
on('do-rotate',async()=>{
  await call('rotate',{code:$('new-code').value.replaceAll('-',''),keepDevices:!$('drop-devices').checked});
  $('rotate').close();await open();notice('新登录码已生效。');
});

const ways=all('[name=way]');
function chooseWay(){
  const {value}=ways.find(input=>input.checked);
  $('way-test').hidden=value!=='test';$('way-group').hidden=value!=='group';$('pair-error').hidden=true;
}
for(const input of ways){input.onchange=chooseWay;}
on('copy-template',async()=>{await navigator.clipboard.writeText($('template-text').textContent);notice('模板内容已复制。');});
/** The account is sent once and kept sealed on the server. It never stays in the page. */
const pair=read=>async()=>{
  $('pair-error').hidden=true;
  await call('pair',read());
  for(const id of ['wx-appid','wx-secret','group-address','pair-code']){$(id).value='';}
  await status();$('pair-code').focus();
  notice('验证码已发出，请看微信，把 6 位数字填到这里。');
};
$('way-test').onsubmit=run(pair(()=>({kind:'test',appid:$('wx-appid').value.trim(),secret:$('wx-secret').value.trim()})),$('way-test').querySelector('[type=submit]'));
$('way-group').onsubmit=run(pair(()=>({kind:'group',address:$('group-address').value.trim()})),$('way-group').querySelector('[type=submit]'));
$('confirm-form').onsubmit=run(async()=>{
  $('pair-error').hidden=true;
  await call('confirm',{code:$('pair-code').value});
  $('pair-code').value='';changing=false;await status();notice('绑定成功，新询价会发微信提醒。');
},$('confirm-form').querySelector('button'));
on('replace',()=>{changing=true;showBinding();});
on('keep',()=>{changing=false;showBinding();});
on('send-test',async()=>{await call('test');notice('测试提醒已发出，请看微信。');});
on('mail-test',async()=>{await call('mail-test');notice('测试邮件已发出，请到公司邮箱查收。没看到时请检查垃圾邮件。');});
on('mail-switch',async()=>{
  const {on:active}=info.mail;
  if(active&&!await ask({title:'停用邮件通知',text:'停用后，新询价不再发到公司邮箱，仍会保存在系统里，微信提醒不受影响。',action:'停用'})){return;}
  await call('mail-switch',{on:!active});await status();notice(active?'邮件通知已停用。':'邮件通知已启用。');
});
on('disconnect',async()=>{
  if(!await ask({title:'解除微信绑定',text:'解除后，新询价不再发微信提醒，邮件通知不受影响。',action:'解除'})){return;}
  await call('unbind');changing=false;await status();notice('已解除绑定。');
});

async function start(){
  const args=new URLSearchParams(location.hash.startsWith('#/')?'':location.hash.slice(1));
  // One-time links and keys leave the address bar before anything else happens.
  if(location.hash&&!location.hash.startsWith('#/')){history.replaceState({at:place},'',location.pathname);}
  const invitation=args.get('setup')||args.get('join')||'';
  if(/^[a-f0-9]{64}$/.test(invitation)){
    ticket=invitation;$('first-code').value=shownCode();$('first-code').type='password';
    show('activate');return;
  }
  if(args.has('wechat')){wanted='settings/wechat';}
  if(args.has('due')){wanted='deals/due';}
  if(/^LS-\d{6}-[0-9A-F]{10}$/.test(args.get('ref')||'')){selectedRef=args.get('ref');wanted='orders';}
  const target=wanted||(location.hash.startsWith('#/')?location.hash.slice(2):'home'),requested=selectedRef;
  wanted=target;
  try{history.replaceState({at:place},'','#/'+target);await open();wanted='';}
  catch(error){
    if(error.message==='sign_in'){selectedRef=requested;wanted=target;}
    else if(error.message==='missing'){show('home');await go('home');notice(messages.missing);}
    else{throw error;}
  }
}
function openConsole(){
  start().catch(()=>{show('login');notice('服务暂时连接失败，请刷新后重试。');});
}
passkeysWork().then(ready=>{$('passkey-box').hidden=!ready;}).catch(()=>{});
openConsole();
window.addEventListener('hashchange',()=>{if(location.hash&&!location.hash.startsWith('#/')){openConsole();}});
window.addEventListener('pageshow',event=>{if(event.persisted){location.reload();}});
