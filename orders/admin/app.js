  const $=id=>document.getElementById(id);
  const all=s=>[...document.querySelectorAll(s)];
  const make=(tag,txt,cls)=>{
    const node=document.createElement(tag);
    if(txt!==undefined){node.textContent=txt;}
    if(cls){node.className=cls;}
    return node;
  };
  const channelNames={email:'邮箱',wechat:'微信',phone:'电话'};
  const units={m:'米','m²':'平方米',kg:'千克',t:'吨',set:'套',pc:'件'};
  const products={
    R1:'不锈钢玻璃栏杆',R2:'无障碍与盲文扶手',R3:'车站客服中心',R4:'不锈钢门窗及门套',
    R5:'出入口金属构件',R6:'分流隔离栏',R7:'伸缩带栏杆',R8:'站台座椅',R9:'单程票回收箱',
    R10:'分类回收箱',R11:'防汛备品柜',R12:'地面嵌槽与检修盖板',M1:'热镀锌钢板加工件',M2:'钢矩管',
    M3:'建筑铝型材',M4:'钢化玻璃与钢化夹胶玻璃',M5:'铝单板',M6:'铝合金地弹门',M7:'成品铝合金气窗与门窗'
  };
  const states={new:'待跟进',following:'跟进中',quoted:'已报价',closed:'已结束'};
  const notes={waiting:'待通知',sending:'正在推送',queued:'服务已接受',confirmed:'微信接口已受理',
    uncertain:'回执待核实',deferred:'稍后重试',failed:'推送失败'};
  const checkNotes={
    requested:'测试已登记，请稍后刷新状态。',sending:'正在发送测试，请稍后刷新状态。',
    queued:'Server酱 已接受测试，请查看微信「方糖 Connect」。后台每 5 分钟查询一次回执。',
    confirmed:'微信接口已受理。请向付经理确认是否看到「立圣收单台 · 系统测试」。',
    failed:'测试未成功，请检查服务号关注状态和推送额度。本次不会自动重发。',
    uncertain:'未取得明确回执，请直接查看「方糖 Connect」。本次不会自动重发。',
    cancelled:'接收设置已变更或请求已过期，测试已取消。'
  };
  const messages={
    sign_in:'登录已失效，请重新登录。',invitation:'邀请无效或已过期。请联系网站管理员重新开通。',
    already_set:'已开通，请使用之前保存的管理登录码。',
    login_code:'管理登录码不匹配，请检查是否已更换。',too_many:'操作过于频繁，请稍后再试。',
    wrong_key:'请使用为立圣单独创建的 Server酱 AppKey，不能使用账号主密钥。',
    code_expired:'验证码已过期或尝试次数已用完，请重新发送。',
    code_invalid:'验证码不匹配。请在发送验证码的同一台设备和浏览器中输入。',
    provider_declined:'Server酱暂未接受推送，请核对 AppKey、微信关注状态和可用额度。',
    gateway:'微信推送服务暂不可用，请稍后重试。',unconfirmed:'未取得明确回执，请先检查微信消息。',
    cooldown:'两次发送至少间隔一分钟。',quota:'微信渠道暂时限额，询价单仍保留在后台。',
    missing:'该单不存在或已超过保留期。',reference:'请输入单号或其末尾至少两位。',
    not_bound:'请先完成微信绑定。',not_retryable:'该单已提交推送或正在发送，无需重复操作。',
    test_already_requested:'已请求过测试，请刷新状态查看结果。',
    unavailable:'服务暂时不可用，请稍后再试。',wechat_declined:'微信接口未接受，请检查关注状态。'
  };
  const randomCode=()=>[...crypto.getRandomValues(new Uint8Array(20))].map(b=>b.toString(16).padStart(2,'0')).join('');
  const shownCode=()=>randomCode().match(/.{5}/g).join('-');
  const stamp=ts=>new Date(ts*1000).toLocaleString('zh-CN',{hour12:false,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
  let timer,before,current,readyKey='',selectedRef='',ticket='',version=0,info,openSettings=false;
  function notice(msg){
    clearTimeout(timer);
    const node=$('notice');
    (document.querySelector('dialog[open]')||document.body).append(node);
    node.textContent=msg;node.hidden=false;
    timer=setTimeout(()=>{node.hidden=true;},6000);
  }
  function show(view){
    $('busy').hidden=true;
    for(const id of ['login','activate','orders','settings']){$(id).hidden=id!==view;}
    $('menu').hidden=view==='login'||view==='activate';
    $('inbox-link').classList.toggle('current',view==='orders');
    $('settings-link').classList.toggle('current',view==='settings');
    scrollTo(0,0);
  }
  function clearPrivate(){
    version++;
    current=null;info=null;readyKey='';selectedRef='';
    for(const d of all('dialog[open]')){d.close();}
    $('rows').replaceChildren();$('body').replaceChildren();
    $('pair-error').hidden=true;$('fallback').open=false;
    for(const id of ['manual','first-code','new-code','pair-code','login-code','ref']){$(id).value='';}
    show('login');
  }
  async function call(path,content={}){
    const response=await fetch('/api/admin/'+path,{
      method:'POST',headers:{'content-type':'application/json','x-lisheng-console':'1'},
      credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(16_000),
      body:JSON.stringify(content)
    });
    const data=await response.json();
    if(!response.ok){
      if(response.status===401){clearPrivate();}
      if(data.error==='already_set'){ticket='';show('login');}
      throw new Error(data.error);
    }
    return data;
  }
  function run(fn,node){
    return async event=>{
      event?.preventDefault();
      if(node?.disabled){return;}
      if(node){node.disabled=true;}
      try{await fn();}
      catch(error){
        const text=messages[error.message]||'操作未确认，请检查网络并重新加载。';
        if(!$('settings').hidden&&(node?.id==='send'||node?.form?.id==='confirm-form')){
          $('pair-error').hidden=false;$('pair-error').textContent=text;
          $('pair-error').scrollIntoView({block:'nearest'});
        }else {notice(text);}
      }
      finally{
        if(node){node.disabled=node.id==='send'&&!readyKey&&!$('manual').value.trim();}
      }
    };
  }
  const on=(id,fn)=>{$(id).onclick=run(fn,$(id));};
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
    d.querySelector('[data-close]').onclick=()=>d.close();
    d.onclose=()=>{
      if(d.id==='order'){current=null;$('body').replaceChildren();}
      if(d.id==='rotate'){$('new-code').value='';}
      if(d.contains($('notice'))){$('notice').hidden=true;}
    };
  });
  async function status(){
    info=await call('status');
    for(const key of ['total','fresh','attention']){$(key).textContent=info[key];}
    const text=info.pause?'渠道限额，暂停推送至 '+stamp(info.pause):info.confirmed?
      '微信提醒已绑定 · '+stamp(info.confirmed):'微信尚未绑定，点击设置自动通知';
    for(const id of ['channel','channel-state']){
      $(id).textContent=text;$(id).classList.toggle('ok',!!info.confirmed&&!info.pause);
    }
    $('connect-ui').hidden=!!info.confirmed&&!readyKey&&!info.pending;
    $('connected').hidden=!info.confirmed||!!readyKey||!!info.pending;
    $('send-test').hidden=!!info.testState||!!info.pause;
    $('check-status').hidden=!info.testState;
    $('check-note').textContent=checkNotes[info.testState]||(info.pause?'当前处于推送限额期，请稍后再试。':
      '发送一条标有“系统测试”的微信提醒。占用一次推送额度，不生成询价单。同一绑定每 7 天可测试一次。');
    $('confirm-form').hidden=!info.pending;
    $('send').disabled=!readyKey&&!$('manual').value.trim();
    $('channel-state').textContent=readyKey?'已收到应用授权，还需验证微信。':info.pending?'已请求验证码，输入后才能启用提醒。':
      info.confirmed?text:'还差两步。先完成 Server酱 授权，再回到本页验证微信。';
    $('ready').textContent=readyKey?'点击下方按钮，向刚才扫码的微信发送一次验证码。':
      info.pending?'请在微信的「方糖 Connect」中查看绑定码，并在本页确认。':'从授权页返回后，点击发送微信验证码。验证码只填在本页面。';
  }
  function rowButton(order){
    const row=make('button',undefined,'row');
    row.type='button';
    row.append(make('strong',order.reference),make('time',stamp(order.received)),
      make('span',order.quick?'留言':order.items+' 项'),make('span',states[order.state]),
      make('span',notes[order.notification],['queued','confirmed'].includes(order.notification)?'log':'pending'),
      make('span','→'));
    row.onclick=run(()=>detail(order.reference),row);
    return row;
  }
  async function loadRows(more=false){
    const n=++version;
    const data=await call('list',{ref:$('ref').value.trim(),state:$('filter').value,before:more?before:0});
    if(version!==n){return;}
    if(!more){$('rows').replaceChildren();}
    if(!data.orders.length&&!more){
      const empty=make('div',undefined,'empty');
      empty.append(make('h2',info.total?'没有符合条件的询价':'暂时没有新询价'),
        make('p',info.total?'请调整筛选项或清空单号。':'客户提交后，点击刷新订单即可查看。'));
      $('rows').append(empty);
    }
    for(const order of data.orders){$('rows').append(rowButton(order));}
    before=data.orders.at(-1)?.seq;
    $('more').hidden=!data.more;
  }
  async function inbox(){
    await status();show('orders');await loadRows();
    if(selectedRef){const ref=selectedRef;selectedRef='';await detail(ref);}
  }
  async function settings(){
    await status();show('settings');openSettings=false;
    if(readyKey){$('send').focus();}
    else if(info.pending){$('pair-code').focus();}
  }
  async function detail(ref){
    const {order}=await call('detail',{reference:ref});
    current=order;
    const d=order.details;
    $('reference').textContent=order.reference;
    $('order-state').value=order.state;
    const body=$('body'),table=make('dl');
    const entries=[['收单时间',stamp(order.received)],['联系人',d.name],[channelNames[d.method],d.contact]];
    if(d.kind==='quick'){
      entries.push(['联系电话',d.phone],['询价内容',d.notes]);
    }else{
      entries.push(['项目',d.project],['交货地点',d.location],['期望交期',d.delivery],['其他要求',d.notes]);
    }
    for(const [k,v] of entries){table.append(make('dt',k),make('dd',v||'—'));}
    body.replaceChildren(table);
    if(d.attachment){
      const file=d.attachment;
      const suffix={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'}[file.type];
      if(suffix){
        const save=make('button','下载附件 · '+suffix.toUpperCase()+' · '+Math.ceil(file.size/1000)+' KB','outline');
        save.type='button';
        save.id='save-attachment';
        save.onclick=()=>{
          const bytes=Uint8Array.from(atob(file.data),c=>c.charCodeAt(0));
          const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
          const link=make('a');
          link.download=order.reference+'.'+suffix;link.href=url;
          body.append(link);link.click();link.remove();
          setTimeout(()=>URL.revokeObjectURL(url),30_000);
        };
        body.append(save,make('p','附件来自客户，请核实来源并检查文件后再打开。'));
      }
    }
    if(d.rows.length){body.append(make('h2','询价明细 · '+order.items+' 项'));}
    d.rows.forEach((item,i)=>{
      const line=make('div',undefined,'item'),name=make('div');
      name.append(make('strong',(i+1)+'. '+products[item.id]),make('p',item.spec||'规格待沟通'));
      line.append(name,make('span',(item.quantity||'待定')+' '+units[item.unit]));body.append(line);
    });
    body.append(make('h2','微信提醒'),make('p',notes[order.notification]+'　'+(messages[order.signal]||'')));
    if(['failed','deferred','uncertain','waiting'].includes(order.notification)&&info.confirmed){
      const retry=make('button','重新通知','outline');retry.type='button';
      retry.onclick=run(async()=>{
        if(!confirm('确认再次推送该单号？若先前回执不明，可能收到重复提醒。')){return;}
        await call('retry',{reference:ref});await detail(ref);await status();await loadRows();
      },retry);
      body.append(retry);
    }
    body.scrollTop=0;
    if(!$('order').open){$('order').showModal();}
  }
  const cell=v=>'"'+(/^\s*[=+@-]/.test(v)?"'":'')+String(v).replaceAll('"','""')+'"';
  on('save-csv',()=>{
    const d=current.details;
    const lines=d.kind==='quick'?[['单号','收单时间','联系人','电子邮箱','联系电话','询价内容','附件类型'],
      [current.reference,stamp(current.received),d.name,d.contact,d.phone,d.notes,d.attachment?.type||'']]:
      [['单号','收单时间','联系人','联系方式','联系信息','项目','交货地点','交期','产品','规格','数量','单位','其他要求'],
      ...d.rows.map(r=>[current.reference,stamp(current.received),d.name,channelNames[d.method],d.contact,
        d.project,d.location,d.delivery,products[r.id],r.spec,r.quantity,units[r.unit],d.notes])];
    const url=URL.createObjectURL(new Blob(['\ufeff'+lines.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    const a=make('a');a.href=url;a.download=current.reference+'.csv';$('order').append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30_000);
  });
  on('update',async()=>{
    await call('update',{reference:current.reference,state:$('order-state').value});
    $('order').close();await status();await loadRows();notice('跟进状态已更新。');
  });
  on('inbox-link',inbox);on('refresh',inbox);on('back',inbox);on('settings-link',settings);on('channel',settings);
  on('more',()=>loadRows(true));
  $('filter').onchange=run(()=>loadRows());
  $('find').onsubmit=run(()=>loadRows());
  $('ref').onsearch=run(()=>loadRows());
  all('[data-status]').forEach(b=>b.onclick=run(async()=>{
    $('ref').value='';$('filter').value=b.dataset.status;await loadRows();
  },b));
  on('logout',async()=>{await call('logout');clearPrivate();notice('已退出。');});
  $('saved').onchange=()=>{$('start').disabled=!$('saved').checked;};
  on('start',async()=>{
    if(!$('saved').checked||!ticket){return;}
    await call('activate',{ticket,code:$('first-code').value.replaceAll('-','')});
    ticket='';$('first-code').value='';await settings();
  });
  $('sign-in').onsubmit=run(async()=>{
    await call('login',{code:$('login-code').value});
    $('login-code').value='';
    if(openSettings){await settings();}else{await inbox();}
  },$('sign-in').querySelector('button'));
  on('renew',()=>{$('new-code').value=shownCode();$('new-code').type='password';$('rotate').showModal();});
  on('do-rotate',async()=>{
    await call('rotate',{code:$('new-code').value.replaceAll('-','')});
    $('rotate').close();notice('新登录码已生效。');
  });

  // Use the official scoped AppKey flow. The key is returned in the fragment, never in the request URL.
  $('connect').href='https://sct.ftqq.com/appkey/create/forward';
  $('connect').onclick=e=>{
    e.preventDefault();
    const state=randomCode();
    try{sessionStorage.setItem('ls.pair',JSON.stringify({state,expires:Date.now()+15*60_000}));}
    catch{notice('浏览器禁止会话存储，请手动创建专用 AppKey。');return;}
    const target=location.origin+'/admin/#state='+state+'&appkey={key}';
    const params=new URLSearchParams({name:'立圣金属询价通知',url:target});
    location.assign('https://sct.ftqq.com/appkey/create/forward?'+params);
  };
  $('manual').oninput=()=>{
    readyKey='';$('send').disabled=!$('manual').value.trim();$('pair-error').hidden=true;
    $('ready').textContent=$('send').disabled?'请先生成或粘贴专用 AppKey。':'点击下方按钮，向该 AppKey 对应的微信发送一次验证码。';
  };
  on('send',async()=>{
    const key=readyKey||$('manual').value.trim();
    if(!key){return;}
    $('pair-error').hidden=true;
    await call('pair',{key});
    readyKey='';$('manual').value='';$('pair-code').value='';
    $('channel-state').textContent='已请求验证码，输入后才能启用提醒。';
    $('ready').textContent='请检查「方糖 Connect」微信消息，输入收到的 6 位数字。';
    $('confirm-form').hidden=false;
    $('pair-code').focus();
    notice('验证码请求已提交，请在本页确认。');
  });
  $('confirm-form').onsubmit=run(async()=>{
    $('pair-error').hidden=true;
    await call('confirm',{code:$('pair-code').value});
    $('pair-code').value='';await status();notice('微信接收已验证，自动通知已开启。');
  },$('confirm-form').querySelector('button'));
  on('replace',()=>{$('connect-ui').hidden=false;$('connected').hidden=true;});
  on('send-test',async()=>{
    if(!confirm('向已验证的微信发送一条「系统测试」提醒？将使用一次推送额度。')){return;}
    $('check-note').textContent='正在请求测试提醒…';
    try{await call('test',{confirm:true});}finally{await status();}
  });
  on('check-status',status);
  on('disconnect',async()=>{
    if(!confirm('解除后，新的询价只会保存在后台，直到重新绑定。确认解除？')){return;}
    await call('unbind');readyKey='';$('manual').value='';await status();
  });

  async function start(){
    const args=new URLSearchParams(location.hash.slice(1));
    openSettings=location.hash==='#wechat'||args.has('appkey');
    history.replaceState(null,'',location.pathname);
    if(/^[a-f0-9]{64}$/.test(args.get('setup')||'')){
      ticket=args.get('setup');$('first-code').value=shownCode();
      show('activate');return;
    }
    if(/^LS-\d{6}-[0-9A-F]{10}$/.test(args.get('ref')||'')){selectedRef=args.get('ref');}
    if(args.has('appkey')){
      let pending;
      try{pending=JSON.parse(sessionStorage.getItem('ls.pair'));sessionStorage.removeItem('ls.pair');}catch{pending=null;}
      if(pending?.state && pending.state===args.get('state')&&pending.expires>Date.now()){
        readyKey=args.get('appkey');
      }else{
        $('fallback').open=true;
        $('pair-error').textContent='未能自动取回授权。若已复制应用子密钥，可粘贴到上方的专用 AppKey 栏，或重新发起扫码。';
        $('pair-error').hidden=false;
      }
    }
    const requested=selectedRef;
    try{if(openSettings){await settings();}else{await inbox();}}
    catch(error){
      if(error.message==='sign_in'){selectedRef=requested;}
      else if(error.message==='missing'){notice(messages.missing);}
      else{throw error;}
    }
  }
  function openConsole(){
    start().catch(()=>{show('login');notice('收单服务暂时连接失败，请刷新后重试。');});
  }
  openConsole();
  window.addEventListener('hashchange',()=>{if(location.hash==='#wechat'){openConsole();}});
  window.addEventListener('pageshow',event=>{if(event.persisted){location.reload();}});
