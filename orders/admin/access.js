// People, sign-in methods, quotation defaults, backup and the activity log.
import {$,ask,at,button,call,el,field,guard,notice,passkeysWork,run,saveCSV,select,sheet,stamp,today} from './kit.js';
import {products,units} from './products.js';

const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const decode=text=>Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const challenge=text=>new TextEncoder().encode(text);
/** The person closing the system prompt is not an error worth reporting. */
async function prompted(request){
  try{return await request();}
  catch(error){
    if(error.name==='NotAllowedError'||error.name==='AbortError'){notice('已取消，或等待超时。');return null;}
    if(error.name==='InvalidStateError'){throw new Error('passkey_exists',{cause:error});}
    throw new Error('passkey',{cause:error});
  }
}
export async function passkeyLogin(){
  const options=await call('passkey-challenge');
  const key=await prompted(()=>navigator.credentials.get({publicKey:{challenge:challenge(options.challenge),rpId:options.host,userVerification:'required',timeout:120_000}}));
  if(!key){return false;}
  const {clientDataJSON,authenticatorData,signature}=key.response;
  await call('passkey-login',{id:key.id,client:encode(clientDataJSON),authenticator:encode(authenticatorData),signature:encode(signature)});
  return true;
}
async function addPasskey(){
  const label=await ask({title:'绑定这台设备',text:'接下来按系统提示验证指纹、面容或开机密码。这些信息只留在您的设备里，系统只保存一把公钥。',label:'给设备起个名字',required:true,multiline:false,action:'开始绑定',
    value:/iPhone|iPad/.test(navigator.userAgent)?'我的 iPhone':/Android/.test(navigator.userAgent)?'我的安卓手机':/Mac/.test(navigator.userAgent)?'我的 Mac':'我的电脑'});
  if(!label){return false;}
  const o=await call('passkey-options');
  const key=await prompted(()=>navigator.credentials.create({publicKey:{
    challenge:challenge(o.challenge),rp:{id:o.host,name:'立圣业务系统'},user:{id:decode(btoa(o.user)),name:o.name,displayName:o.name},
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],timeout:120_000,attestation:'none',
    authenticatorSelection:{residentKey:'required',requireResidentKey:true,userVerification:'required'},excludeCredentials:o.exclude.map(id=>({type:'public-key',id:decode(id)}))
  }}));
  if(!key){return false;}
  const r=key.response,publicKey=r.getPublicKey?.();
  if(!publicKey){throw new Error('passkey');}
  await call('passkey-add',{id:key.id,client:encode(r.clientDataJSON),authenticator:encode(r.getAuthenticatorData()),publicKey:encode(publicKey),algorithm:r.getPublicKeyAlgorithm(),label:label.slice(0,40)});
  return true;
}
function showInvite(name,{ticket,expires}){
  const url=location.origin+'/admin/#join='+ticket,input=el('input',{readonly:true,value:url,'aria-label':'开通链接'});
  sheet('给'+name+'的开通链接',el('div',{},el('p',{},'请单独发给本人，不要发到群里。链接只能用一次，'+stamp(expires)+' 前有效。'),input,
    button('复制链接','outline',async()=>{try{await navigator.clipboard.writeText(url);}catch{input.select();document.execCommand('copy');}notice('链接已复制。');})));
}
export async function accessTab(root,me){
  const again=()=>accessTab(root,me),owner=me.role==='owner';
  const [{passkeys},{members},ready]=await Promise.all([call('passkeys'),call('members'),passkeysWork().catch(()=>false)]);
  const person=m=>el('div',{class:m.active?'entry':'entry voided'},
    el('span',{class:'main'},el('strong',{},m.name+(m.id===me.id?'（我）':'')),el('small',{},[m.role==='owner'?'负责人':m.attendanceOnly?'打卡员工':'业务同事',!m.active?'已停用':!m.joined?'等待开通':m.seen?'最近登录 '+stamp(m.seen):'尚未登录',m.passkeys&&m.passkeys+' 台设备'].filter(Boolean).join(' · '))),
    owner&&m.active&&el('span',{class:'actions'},button('改名','text',async()=>{const name=await ask({title:'修改姓名',label:'姓名',required:true,multiline:false,value:m.name,action:'保存'});if(name){await call('member-save',{id:m.id,name});if(m.id===me.id){me.name=name;$('who-name').textContent=name;}await again();}}),
      m.id!==1&&button(m.joined?'重发链接':'取开通链接','text',async()=>{if(m.joined&&!await ask({title:'重新开通',text:'用于忘记登录码，或手机、电脑丢失。生成后，对方原来的登录码、已绑定设备和登录状态立刻失效，要用新链接重新开通。',action:'生成链接'})){return;}const made=await call('invite',{id:m.id});await again();showInvite(m.name,made);}),
      m.id!==1&&button('停用','text danger',async()=>{if(await ask({title:'停用'+m.name+'的账号',text:'对方会立刻退出，不能再登录。以前的跟进记录仍会显示姓名。',action:'停用',danger:true})){await call('member-save',{id:m.id,name:m.name,active:false});await again();}})),
    owner&&!m.active&&button('恢复','text',async()=>{if(await ask({title:'恢复'+m.name+'的账号',text:'会生成新的开通链接，对方重新设置登录码后才能使用。',action:'恢复'})){await call('member-save',{id:m.id,name:m.name,active:true});const made=await call('invite',{id:m.id});await again();showInvite(m.name,made);}}));
  const invite=clockOnly=>button(clockOnly?'添加打卡员工':'添加同事','outline',async()=>{
    const name=await ask({title:clockOnly?'添加打卡员工':'添加同事',
      text:clockOnly?'仅可打卡、查看本人记录和管理个人登录方式，不能接触客户或业务单。':'同事可以打卡、处理客户和业务单、报价、登记收款。只需要考勤的员工请改用「添加打卡员工」。',
      label:'姓名',required:true,multiline:false,action:'生成开通链接'});
    if(!name){return;}
    const made=await call('invite',{name,attendanceOnly:clockOnly});
    await again();showInvite(name,made);
  },{id:clockOnly?'invite-attendance':'invite-colleague'});
  root.replaceChildren(el('div',{class:'two'},
    el('section',{class:'box'},el('h2',{},'我的登录方式'),el('p',{class:'note'},'绑定指纹、面容或开机密码后，在这台设备上不用再输登录码。微信内置浏览器不支持，请用系统浏览器打开。'),
      passkeys.map(k=>el('div',{class:'entry'},el('span',{class:'main'},el('strong',{},k.label),el('small',{},'绑定于 '+stamp(k.created)+(k.used?' · 最近使用 '+stamp(k.used):''))),button('移除','text',async()=>{if(await ask({title:'移除这台设备',text:'以后这台设备要用登录码登录。',action:'移除'})){await call('passkey-remove',{id:k.id});await again();}}))),
      el('div',{class:'between'},button('绑定这台设备','primary',async()=>{if(await addPasskey()){await again();notice('绑定成功，下次可以直接用指纹或面容登录。');}},{disabled:!ready,'data-locked':ready?'0':'1'}),button('更换登录码','outline',()=>dispatchEvent(new CustomEvent('lisheng:renew',{detail:passkeys.length})))),
      !ready&&el('p',{class:'note'},'这台设备或浏览器没有可用的指纹、面容或开机密码验证。')),
    !me.attendanceOnly&&el('section',{class:'box'},el('div',{class:'between member-heading'},el('h2',{},'使用系统的人'),
      owner&&el('div',{class:'actions'},invite(true),invite(false))),members.map(person))));
}
export async function quotesTab(root){
  const {settings:s}=await call('settings');
  if(!at('settings/quotes')){return;}
  const rate=el('input',{inputmode:'decimal',maxlength:6,value:s.rate}),days=el('input',{type:'number',min:1,max:365,required:true,value:String(s.validDays)}),lead=el('input',{maxlength:200,value:s.leadTime}),payment=el('textarea',{rows:2,maxlength:400,value:s.payment}),terms=el('textarea',{rows:4,maxlength:2000,value:s.terms}),
    leadEn=el('input',{maxlength:200,value:s.english.leadTime}),paymentEn=el('textarea',{rows:2,maxlength:400,value:s.english.payment}),termsEn=el('textarea',{rows:3,maxlength:2000,value:s.english.terms}),reminder=el('input',{type:'checkbox',checked:s.reminder});
  const prices=Object.entries(products).map(([id,[zh,,unit]])=>[id,el('input',{inputmode:'decimal',maxlength:20,value:s.prices[id]||'','aria-label':zh+'单价'}),zh,unit]);
  const save=el('button',{type:'submit',class:'primary'},'保存设置');
  const form=el('form',{},el('div',{class:'two'},
    el('section',{class:'box'},el('h2',{},'新报价的默认内容'),el('div',{class:'pair'},field('税率 %',rate),field('有效天数',days)),field('供货周期',lead),field('付款方式',payment),field('其他约定',terms),
      el('h3',{},'英文报价单'),el('p',{class:'note'},'报价单选英文时使用。选中英对照时，中文和英文都会带出。'),field('Lead time',leadEn),field('Payment terms',paymentEn),field('Other terms',termsEn),
      el('label',{class:'check'},reminder,'每天上午九点，用微信提醒当天到期的跟进数量'),el('p',{class:'note'},'需要先绑定微信。每天一条，只含数量。')),
    el('section',{class:'box'},el('h2',{},'参考单价（人民币）'),el('p',{class:'note'},'做人民币报价时自动带出，仍可逐行修改。加元和美元报价不会带出。'),el('div',{class:'prices'},prices.map(([id,input,zh,unit])=>el('label',{},el('span',{},el('b',{},id),' '+zh),input,el('small',{},'元/'+units[unit][0])))))),el('div',{class:'dialog-foot'},save));
  form.onsubmit=run(async()=>{
    await call('settings-save',{settings:{rate:rate.value,validDays:Number(days.value),leadTime:lead.value,payment:payment.value,terms:terms.value,english:{leadTime:leadEn.value,payment:paymentEn.value,terms:termsEn.value},reminder:reminder.checked,prices:Object.fromEntries(prices.map(([id,input])=>[id,input.value.trim()]))}});
    if(at('settings/quotes')){guard.dirty=false;}
    notice('设置已保存。');
  },save);
  guard.dirty=false;form.oninput=()=>{guard.dirty=true;};form.onchange=form.oninput;
  root.replaceChildren(form);
}
const levels={read:'只能查看',work:'可以记录和起草'};
function showKey({token,expires}){
  const input=el('input',{readonly:true,value:token,'aria-label':'AI 助手密钥'});
  sheet('AI 助手密钥',el('div',{},el('p',{},'密钥只显示这一次，'+stamp(expires).slice(0,10)+' 前有效。请在要使用 AI 助手的电脑上运行 lisheng login，把它粘贴进去。不要发到聊天、邮件或群里。'),input,
    button('复制密钥','outline',async()=>{try{await navigator.clipboard.writeText(token);}catch{input.select();document.execCommand('copy');}notice('密钥已复制。');})));
}
export async function agentsTab(root){
  const {agents}=await call('agents');
  if(!at('settings/agents')){return;}
  const again=()=>agentsTab(root);
  const name=el('input',{maxlength:20,required:true,placeholder:'例如：办公室 Claude'}),level=select(Object.entries(levels),'work'),days=select([['30','30 天'],['90','90 天'],['365','一年']],'90'),contacts=el('input',{type:'checkbox'});
  const add=()=>sheet('添加 AI 助手',el('div',{},field('名称',name),el('div',{class:'pair'},field('权限',level),field('有效期',days)),
    el('label',{class:'check'},contacts,'允许查看客户姓名和完整的联系方式'),
    el('p',{class:'note'},'AI 助手看到的内容会发给它背后的 AI 公司处理。不勾选时，姓名只露出第一个字，电话只露出末尾四位。需要勾选的话，请先在官网隐私说明里告诉客户。')),
  {action:'生成密钥',submit:async()=>{
    const made=await call('agent-new',{name:name.value,level:level.value,days:Number(days.value),contacts:contacts.checked});
    await again();showKey(made);return true;
  }});
  root.replaceChildren(el('div',{class:'two'},
    el('section',{class:'box'},el('div',{class:'between'},el('h2',{},'AI 助手'),button('添加 AI 助手','outline',add)),
      agents.length?agents.map(a=>el('div',{class:'entry'},el('span',{class:'main'},el('strong',{},a.name),el('small',{},[levels[a.level],a.contacts?'能看姓名和联系方式':'姓名和联系方式已隐藏',a.expires*1000<Date.now()?'已过期':'有效期至 '+stamp(a.expires).slice(0,10),a.used?'最近使用 '+stamp(a.used):'还没用过'].join(' · '))),
        button('停用','text danger',async()=>{if(await ask({title:'停用'+a.name,text:'密钥立刻失效，它提请的操作会一并撤回。以前的记录仍会显示名称。',action:'停用',danger:true})){await call('agent-end',{id:a.id});await again();}}))):el('p',{class:'note'},'还没有 AI 助手。')),
    el('section',{class:'box'},el('h2',{},'AI 助手能做什么'),el('dl',{class:'can'},
      el('div',{},el('dt',{},'直接做'),el('dd',{},'查询价、业务单、客户、报价和统计，记跟进，建业务单，把询价转为业务单或标为跟进中，起草报价，修改客户还没确认报价的业务单。改之前的内容会留在跟进记录里。')),
      el('div',{},el('dt',{},'要您同意'),el('dd',{},'把报价标记为发出或确认，改业务单进度，登记收款和退款。请求会出现在工作台。')),
      el('div',{},el('dt',{},'不能做'),el('dd',{},'删除资料、导出、改客户档案、改客户已确认报价的业务单、作废已确认的报价、冲销收款、改设置、管理账号、下载客户附件。'))))));
}
const actionNames={inquiry_taken:'把新询价标为跟进中',agent_added:'添加 AI 助手',agent_ended:'停用 AI 助手',proposal_agreed:'同意 AI 的请求',proposal_declined:'拒绝 AI 的请求',access_reset:'用恢复链接重设了负责人登录',code_changed:'更换登录码',passkey_added:'绑定设备',passkey_removed:'移除设备',invited:'生成开通链接',member_changed:'修改账号',member_disabled:'停用账号',customer_erased:'删除客户资料',deal_deleted:'删除业务单',inquiry_deleted:'删除询价',agreed_quote_voided:'作废已确认的报价',payment_voided:'冲销收款',settings_changed:'修改设置',exported:'导出数据',mail_on:'启用邮件通知',mail_off:'停用邮件通知',wechat_bound:'绑定微信',wechat_unbound:'解除微信绑定'};
const columns={
  customers:['客户',r=>[r.id,r.details?.name,r.details?.company,r.details?.contacts.map(c=>c.value).join(' / '),r.details?.address,r.details?.notes,stamp(r.created)],['编号','称呼','公司','联系方式','地址','备注','建档时间']],
  deals:['业务单',r=>[r.number,r.customer,r.stage,r.source,r.details?.title,r.details?.location,r.details?.rows.map(x=>(x.name||products[x.id]?.[0])+' '+x.spec+' '+x.quantity+x.unit).join('；'),r.details?.notes,r.due,stamp(r.created),r.closed&&stamp(r.closed)],['单号','客户编号','阶段','来源','项目','地点','明细','要求','下次跟进','建立时间','结束时间']],
  quotes:['报价',r=>[r.number,r.job,r.state,r.currency,(r.total/100).toFixed(2),r.valid_until,r.details?.rows?.map(x=>(x.name||products[x.id]?.[0])+' '+x.quantity+x.unit+'×'+x.price).join('；'),stamp(r.created),r.sent&&stamp(r.sent),r.decided&&stamp(r.decided)],['报价编号','业务单','状态','币种','合计','有效期','明细','建立时间','发出时间','决定时间']],
  payments:['收款',r=>[r.id,r.job,r.kind==='in'?'收款':'退款',r.currency,(r.amount/100).toFixed(2),r.paid_on,r.details?.method,r.details?.note,r.voided?'已冲销':''],['编号','业务单','类型','币种','金额','日期','方式','备注','状态']]
};
export async function dataTab(root){
  const {entries}=await call('audit');
  const save=table=>async()=>{
    const [name,line,head]=columns[table],rows=[];
    for(let after=0;after!==null;){const page=await call('export',{table,after});rows.push(...page.rows);after=page.next;}
    saveCSV('立圣-'+name+'-'+today()+'.csv',[head,...rows.map(line)]);notice('已导出 '+rows.length+' 条'+name+'。');
  };
  root.replaceChildren(el('div',{class:'two'},
    el('section',{class:'box'},el('h2',{},'导出备份'),el('p',{},'导出的表格是明文，含客户联系方式和金额，用 Excel 或 WPS 打开。请存在自己的电脑里，不要发到群里。建议每月导出一次。'),el('div',{class:'actions wrap-row'},Object.entries(columns).map(([key,[name]])=>button('导出'+name,'outline',save(key))))),
    el('section',{class:'box'},el('h2',{},'重要操作记录'),entries.length?el('ol',{class:'timeline'},entries.map(e=>el('li',{},el('small',{},stamp(e.at)+' · '+(e.by||'—')),el('p',{},(actionNames[e.action]||e.action)+(e.target?'　'+(columns[e.target]?.[0]||e.target):''))))):el('p',{class:'note'},'还没有记录。'))));
}
