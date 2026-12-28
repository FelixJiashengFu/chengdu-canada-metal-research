'use strict';

// Only the public GitHub Pages build loads this module. Drafts remain local.
function installRequests({byId:$,make,t,list,ready,canSubmit,draft,product,description,complete}){
  const dialog=$('checkout'),form=$('checkout-form'),submit=$('send-inquiry'),buyer=$('buyer-contact');
  const endpoint='https://lisheng-rfq.molastria.workers.dev/api/inquiries';
  const sitekey='0x4AAAAAAHEncvWSfAd0i8Jt';
  if(location.protocol!=='https:'||location.hostname!=='felixjiashengfu.github.io'||
     !location.pathname.startsWith('/chengdu-canada-metal-research/company/'))return;
  document.body.classList.add('online');
  function openFromLink(){
    if(location.hash==='#inquiry'&&!document.querySelector('dialog[open]')){
      document.querySelector('header [data-open-list]').click();
      history.replaceState(null,'',location.pathname+location.search);
    }
  }
  window.addEventListener('hashchange',openFromLink);
  openFromLink();
  const fields={
    phone:['回电号码','Phone number','含区号或国家代码','Include area or country code','tel','tel'],
    wechat:['微信号','WeChat ID','请填写可添加的微信号','Enter your WeChat ID','text','off'],
    email:['电子邮箱','Email address','name@example.com','name@example.com','email','email']
  };
  let inFlight=false,token='',widget=null,loadPromise,timer,cycle=0;
  let snapshot,lastBody='',requestId='',lastReceipt=null;
  const contacts={phone:'',wechat:'',email:''};
  let previous='phone';

  function contactType(){
    contacts[previous]=buyer.value;
    previous=$('buyer-method').value;
    const [zh,en,ph,eph,type,autocomplete]=fields[previous];
    $('contact-label').textContent=t(zh,en);
    buyer.type=type;buyer.autocomplete=autocomplete;buyer.value=contacts[previous];
    buyer.placeholder=t(ph,eph);buyer.setCustomValidity('');
  }
  $('buyer-method').onchange=contactType;
  buyer.oninput=()=>buyer.setCustomValidity('');
  $('buyer-name').oninput=()=>$('buyer-name').setCustomValidity('');

  function message(text=''){
    $('submission-error').textContent=text;
    $('submission-error').hidden=!text;
    if(text)$('submission-error').scrollIntoView({block:'nearest'});
  }
  function verification(text='',retry=false){
    $('challenge-note').textContent=text;$('reload-check').hidden=!retry;
  }
  function lockSending(active){
    inFlight=active;
    for(const el of ['edit-list','leave-checkout','buyer-name','buyer-contact','buyer-method','consent','reload-check']){
      $(el).disabled=active;
    }
    submit.disabled=active||!token;
    submit.querySelector('span').textContent=active?t('正在提交…','Submitting…'):t('确认提交询价','Submit request');
    form.setAttribute('aria-busy',String(active));
  }
  function loadVerifier(){
    if(window.turnstile)return Promise.resolve(window.turnstile);
    if(loadPromise)return loadPromise;
    loadPromise=new Promise((resolve,reject)=>{
      const script=make('script');
      const timeout=setTimeout(()=>{script.remove();reject(new Error('verification'));},13000);
      script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async=true;
      script.onload=()=>{clearTimeout(timeout);if(window.turnstile)resolve(window.turnstile);else reject(new Error('verification'));};
      script.onerror=()=>{clearTimeout(timeout);script.remove();reject(new Error('verification'));};
      document.head.append(script);
    }).catch(e=>{loadPromise=null;throw e;});
    return loadPromise;
  }
  function clearChallenge(){
    cycle++;clearTimeout(timer);token='';submit.disabled=true;
    if(widget!==null&&window.turnstile){
      try{window.turnstile.remove(widget);}catch{}
      widget=null;
    }
    $('challenge').replaceChildren();
  }
  async function verify(){
    clearChallenge();const id=cycle;
    const failed=()=>{
      if(id!==cycle)return;
      clearTimeout(timer);token='';submit.disabled=true;
      verification(t('验证暂时不可用，可重试或通过下方微信联系。','Verification unavailable. Retry or use WeChat below.'),true);
    };
    verification(t('正在载入安全验证…','Loading verification…'));
    try{
      const service=await loadVerifier();
      if(!dialog.open||id!==cycle)return;
      timer=setTimeout(failed,45000);
      widget=service.render($('challenge'),{
        sitekey,action:'lisheng_rfq',theme:'light',language:t('zh-cn','en'),
        size:$('challenge').clientWidth<300?'compact':'flexible',
        'response-field':false,retry:'never',
        'before-interactive-callback':()=>{if(id===cycle)verification(t('请完成左侧或上方的验证。','Complete the verification to continue.'));},
        'after-interactive-callback':()=>{if(id===cycle)verification();},
        callback:value=>{
          if(id!==cycle)return;
          clearTimeout(timer);token=value;submit.disabled=inFlight;verification();
        },
        'expired-callback':()=>{if(id===cycle){token='';submit.disabled=true;verification(t('验证已过期，请重新验证。','Verification expired. Please retry.'),true);}},
        'error-callback':()=>{failed();return true;},'timeout-callback':failed
      });
    }catch{failed();}
  }
  $('reload-check').onclick=()=>{if(!inFlight)void verify();};
  function summary(){
    snapshot=JSON.parse(JSON.stringify(draft()));
    const count=snapshot.rows.length;
    $('summary-title').textContent=(snapshot.fields[0]||t('材料清单','Material list'))+t(' · 共 '+count+' 项',' · '+count+' line'+(count>1?'s':''));
    const box=$('summary-items');box.replaceChildren();
    for(const row of snapshot.rows){
      const line=make('div');
      line.append(make('b',product(row.id).name()),make('span',description(row)));
      if(row.spec)line.append(make('p',row.spec));
      box.append(line);
    }
    const [,location,date,notes]=snapshot.fields;
    if(location)box.append(make('p',t('交货地点　','Delivery location · ')+location));
    if(date)box.append(make('p',t('期望交期　','Requested date · ')+date));
    if(notes)box.append(make('p',t('其他要求　','Other requirements · ')+notes));
  }
  $('continue-submit').onclick=()=>{
    if(!canSubmit()||!ready())return;
    summary();contactType();message();
    $('consent').checked=false;$('receipt').hidden=true;form.hidden=false;
    $('checkout-title').textContent=t('确认询价','Confirm your request');
    list.close();dialog.showModal();form.querySelector('.dialog-body').scrollTop=0;
    lockSending(false);void verify();
  };
  $('edit-list').onclick=()=>{
    if(inFlight)return;
    dialog.close();list.showModal();$('continue-submit').focus({preventScroll:true});
  };
  dialog.addEventListener('cancel',e=>{if(inFlight)e.preventDefault();});
  $('leave-checkout').onclick=()=>{if(!inFlight)dialog.close();};
  dialog.addEventListener('close',()=>{
    clearChallenge();
    if(!$('receipt').hidden){
      $('buyer-name').value='';buyer.value='';for(const key of Object.keys(contacts))contacts[key]='';
    }
    if(!list.open)document.querySelector('[data-open-list]')?.focus({preventScroll:true});
  });
  $('finish').onclick=()=>dialog.close();
  $('copy-number').onclick=async()=>{
    try{
      await navigator.clipboard.writeText($('reference-number').textContent);
      $('copy-number').textContent=t('已复制','Copied');
    }catch{
      const selection=window.getSelection();selection.selectAllChildren($('reference-number'));
      $('copy-number').textContent=t('已选中，请复制','Select and copy');
    }
  };
  function showReceipt(receipt){
    complete();clearChallenge();form.hidden=true;$('receipt').hidden=false;
    $('checkout-title').textContent=t('收单回执','Receipt');
    $('reference-number').textContent=receipt.reference;
    $('copy-number').textContent=t('复制单号','Copy reference');
    $('received-at').textContent=t('登记时间　','Received · ')+new Date(receipt.received*1000).toLocaleString(t('zh-CN','en-CA'));
    $('receipt').querySelector('h3').focus();
  }
  function requestIdentifier(){
    if(crypto.randomUUID)return crypto.randomUUID();
    const data=crypto.getRandomValues(new Uint8Array(16));
    data[6]=(data[6]&15)|64;data[8]=(data[8]&63)|128;
    return Array.from(data,b=>b.toString(16).padStart(2,'0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.+)$/,'$1-$2-$3-$4-$5');
  }
  function errorText(error){
    if(error==='verification')return t('安全验证未通过，请重新验证再提交。','Verification failed. Please verify again.');
    if(error==='too_many')return t('请求较多，请稍后再试或直接联系付先生。','Too many requests. Please try later or contact Mr. Fu.');
    if(error==='size')return t('清单过长，请分批提交。','This request is too long. Please split it into smaller requests.');
    if(['invalid_fields','quantity','date','items','contact','consent'].includes(error))return t('请检查联系信息、材料数量和日期。','Check the contact details, quantities and date.');
    return t('未取得回执。内容已保留，重试相同清单不会重复收单。也可返回复制清单，发给付先生。',
      'No receipt yet. Your list is still here. Retry with the same details, or go back and copy your request for Mr. Fu.');
  }
  form.onsubmit=async event=>{
    event.preventDefault();
    if(inFlight||!token||!snapshot||!canSubmit()||!$('consent').checked)return;
    const method=$('buyer-method').value,contact=buyer.value.trim(),name=$('buyer-name').value.trim();
    if(!name){
      $('buyer-name').setCustomValidity(t('请填写您的称呼。','Enter your name.'));$('buyer-name').reportValidity();return;
    }
    const good={
      phone:/^[+\d][\d(). \-]{5,28}$/.test(contact)&&contact.replace(/\D/g,'').length>=7,
      wechat:/^[+a-zA-Z0-9][\w-]{4,49}$/.test(contact),
      email:/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact)
    };
    if(!good[method]){
      buyer.setCustomValidity(t('请检查联系方式和所选渠道。','Check your contact details and selected method.'));buyer.reportValidity();return;
    }
    const [project,destination,date,notes]=snapshot.fields;
    const payload={project,location:destination,delivery:date,notes,rows:snapshot.rows,name,contact,method,
      language:t('zh','en'),consent:true,policy:'rfq-1',website:$('unfilled').value};
    const content=JSON.stringify(payload);
    if(lastBody!==content){lastBody=content;requestId=requestIdentifier();lastReceipt=null;}
    if(lastReceipt){showReceipt(lastReceipt);return;}
    lockSending(true);message();
    const controller=new AbortController();
    const retryTimer=setTimeout(()=>controller.abort(),18000);
    try{
      const response=await fetch(endpoint,{
        method:'POST',mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',
        headers:{'content-type':'application/json'},signal:controller.signal,body:JSON.stringify({...payload,requestId,token})
      });
      const result=await response.json();
      if(!response.ok||result.ok!==true||!/^LS-\d{6}-[0-9A-F]{10}$/.test(result.reference)||!Number.isInteger(result.received)){
        throw new Error(result.error||'unavailable');
      }
      lastReceipt=result;showReceipt(result);
    }catch(e){message(errorText(e.message));void verify();}
    finally{clearTimeout(retryTimer);lockSending(false);}
  };
}
