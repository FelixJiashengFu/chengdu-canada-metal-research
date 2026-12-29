// No location is read on load, visibility changes, refresh, or export.
// Only a user gesture asks the browser for one fresh position.
import {ask,button,call,el,explain,field,icon,newRequestId,notice,onPage,saveCSV,select,sheet,stamp} from './kit.js';

const clock=seconds=>new Date((seconds+28_800)*1000).toISOString().slice(11,19);
const duration=seconds=>{
  const hours=Math.floor(seconds/3600),minutes=Math.floor(seconds%3600/60);
  return hours?hours+' 小时 '+minutes+' 分':minutes?minutes+' 分钟':seconds+' 秒';
};
const validSite=s=>s.active!==false;
const note=(tag,text='',props={})=>el(tag,{class:'attendance-note',...props},text);

function position(){
  return new Promise((resolve,reject)=>{
    const fail=msg=>reject(Object.assign(new Error('position'),{advice:msg}));
    if(navigator.onLine===false){fail('当前无网络，请联网后再操作。');return;}
    if(!navigator.geolocation||!window.isSecureContext){
      fail('此浏览器无法定位。请用系统浏览器打开完整的 HTTPS 地址，允许网站使用位置。');return;
    }
    const denied='请在系统设置中允许浏览器使用精确位置，并在网站权限中允许定位。';
    const timeout='定位超时。请到信号较好的位置，重新点击。';
    const timer=setTimeout(()=>fail(timeout),20_000);
    try{
      navigator.geolocation.getCurrentPosition(({coords,timestamp})=>{
        clearTimeout(timer);
        const {latitude,longitude,accuracy}=coords;
        if(![latitude,longitude,accuracy].every(Number.isFinite)||accuracy<=0||Math.abs(latitude)>90||Math.abs(longitude)>180){
          fail('定位结果无效，请重试。');return;
        }
        if(timestamp&&Date.now()-timestamp>60_000){fail('位置已过期，请重新定位。');return;}
        resolve({latitude,longitude,accuracy});
      },error=>{
        clearTimeout(timer);
        fail(error.code===1?denied:error.code===3?timeout:'无法取得当前位置。请开启系统定位，移至开阔位置后再试。');
      },{enableHighAccuracy:true,timeout:15_000,maximumAge:0});
    }catch{clearTimeout(timer);fail(denied);}
  });
}
const disableSite=(last)=>ask({title:'停用打卡地点',text:last?'这是最后一个启用的地点。停用后所有员工均无法上下班打卡，直到重新启用或新增地点。':'停用后，员工将无法在此处打卡。进行中的班次仍可在其他启用地点下班。',action:'确认停用'});
function siteEditor(site,saved,last=false){
  const edit=Boolean(site);
  const name=el('input',{id:'site-name',value:site?.name||'',maxlength:60,required:true,placeholder:'例如：金牛门店、地铁项目部'});
  const radius=el('input',{id:'site-radius',value:String(site?.radius??200),type:'number',min:50,max:2000,step:1,inputmode:'numeric',required:true});
  const coordinate=(key,label,max)=>field(label,el('input',{id:'site-'+key,type:'number',step:'any',inputmode:'decimal',
    min:-max,max,required:true,value:site?String(site[key]):'',placeholder:'请先获取当前位置'}));
  const lat=coordinate('latitude','纬度',90),lon=coordinate('longitude','经度',180);
  const latitude=lat.querySelector('input'),longitude=lon.querySelector('input');
  const feedback=note('p',edit?'修改名称或半径时可沿用原有位置。':'请站在打卡范围中心，点击下方定位。',{role:'status'});
  const enabled=el('input',{type:'checkbox',checked:site?.active??true});
  let measuring=false,measured=null;
  const locate=button([icon('v-location'),'使用当前位置'],'primary locate',async()=>{
    feedback.textContent='正在获取位置…';measuring=true;
    try{
      const spot=await position();
      if(!dialog.open){return;}
      if(spot.accuracy>Math.min(100,Number(radius.value)||200)){
        feedback.textContent='当前定位误差约 '+Math.ceil(spot.accuracy)+' 米，精度不足，请到开阔位置重试。';return;
      }
      latitude.value=spot.latitude.toFixed(6);longitude.value=spot.longitude.toFixed(6);
      measured=spot.accuracy;
      latitude.dispatchEvent(new Event('change',{bubbles:true}));
      feedback.textContent='已取到位置，定位误差约 '+Math.ceil(spot.accuracy)+' 米。请核对后保存。';
    }catch(error){feedback.textContent=explain(error);}
    finally{measuring=false;}
  },{id:'locate-site'});
  const form=el('div',{class:'site-form'},field('地点名称',name),field('打卡半径（米）',radius,'可设 50 至 2,000 米。新地点默认 200 米。'),
    feedback,locate,el('div',{class:'site-coordinates'},lat,lon),note('p','使用 WGS84 经纬度。保存后将作为员工打卡的核验中心。'),
    el('label',{class:'check'},enabled,'启用此地点'));
  const dialog=sheet(edit?'编辑打卡地点':'新增打卡地点',form,{action:'保存地点',submit:async()=>{
    if(measuring){feedback.textContent='等待定位完成后再保存。';return false;}
    if(measured&&measured>Number(radius.value)){feedback.textContent='定位误差大于半径，请重新定位。';return false;}
    const siteData={name:name.value.trim(),radius:Number(radius.value),latitude:Number(latitude.value),longitude:Number(longitude.value),active:enabled.checked};
    if(site?.active&&!enabled.checked&&!await disableSite(last)){return false;}
    if(edit){siteData.id=site.id;siteData.version=site.version;}
    const result=await call('attendance-site-save',siteData);
    saved(result);
    return true;
  }});
  dialog.classList.add('site-dialog');
}

const siteDescription=site=>site?site.name+' · 距中心 '+site.distance+' 米 · 误差约 '+site.accuracy+' 米':'';
const shiftEvent=(label,time,site)=>el('div',{class:'shift-event'},el('dt',{},label),
    el('dd',{},time?el('time',{datetime:new Date(time*1000).toISOString()},stamp(time)):el('span',{class:'on-duty'},'未下班'),
      site&&el('small',{},siteDescription(site))));

function shiftCard(row,manager){
  return el('article',{class:'shift-row'},el('div',{class:'between'},
    el('h3',{},manager?row.name:row.day),el('span',{class:row.clockOut?'duration':'on-duty'},row.clockOut?duration(row.clockOut-row.clockIn):'进行中')),
    el('dl',{},shiftEvent('上班',row.clockIn,row.inSite),shiftEvent('下班',row.clockOut,row.outSite)));
}
const exportLine=row=>[row.id,row.member,row.name,row.day,...[['clockIn','inSite'],['clockOut','outSite']].flatMap(([ts,site])=>
  [row[ts]?new Date((row[ts]+28_800)*1000).toISOString().slice(0,19).replace('T',' '):'',
    row[site]?.name||'',row[site]?.distance??'',row[site]?.accuracy??'']),
  row.clockOut?row.clockOut-row.clockIn:'',row.clockOut?'已下班':'未下班'];

function summaryCard(label,value){
    return el('div',{},el('span',{},label),el('strong',{},String(value)));
  }

export async function attendancePage(root,me){
  const current=onPage(),owner=me.role==='owner';
  const [initial,roster]=await Promise.all([call('attendance'),owner?call('members'):null]);
  if(!current()){return;}
  let state=initial,offset=0,tick,seq=0,currentRange={},rangeMode='month',cursor=null;
  let busy=false,waiting=false,uncertain=false,pending,siteId='',loading=false,exporting=false;
  const clockTime=el('time',{class:'clock-time'}),day=el('span',{}),identity=el('div',{class:'clock-identity'});
  const feedback=el('p',{id:'punch-note',role:'status','aria-live':'polite',hidden:true});
  const badge=el('span',{class:'clock-state'});
  const action=el('button',{id:'punch',type:'button',class:'clock-button'});
  const spot=el('select',{id:'clock-site','aria-label':'打卡地点'}),help=note('p');
  const siteField=field('打卡地点',spot);
  const check=el('button',{type:'button',class:'text',id:'check-punch'},icon('v-refresh'),'刷新状态');
  const manage=el('section',{class:'box site-manager'});
  const summary=el('div',{class:'shift-summary'}),rows=el('div',{class:'shift-rows'}),activeTeam=el('div',{});
  const activeSites=()=>state.sites.filter(validSite);
  const selected=()=>activeSites().find(site=>String(site.id)===spot.value);
  const showMessage=(text,kind='info')=>{
    feedback.textContent=text;feedback.hidden=!text;feedback.dataset.kind=kind;
  };
  const serverTime=()=>Math.floor((performance.now()+offset)/1000);
  const paintTime=()=>{clockTime.textContent=clock(serverTime());};
  const advanceDay=next=>{
    if(next===state.today){return;}
    // Advance the default range without replacing a date the user just edited.
    const same=JSON.stringify(currentRange)===JSON.stringify(query());
    if(rangeMode!=='manual'){
      currentRange={...currentRange,from:rangeMode==='today'?next:next.slice(0,8)+'01',to:next};
      if(same){from.value=currentRange.from;to.value=next;}
    }
    state.today=next;
    day.textContent=next+' · 成都时间';
  };
  function updateClock(){
    paintTime();
    const next=new Date((serverTime()+28_800)*1000).toISOString().slice(0,10);
    if(next!==state.today&&!busy&&!waiting&&!loading&&!exporting){
      advanceDay(next);void sync();
    }
  }
  const from=el('input',{type:'date',id:'attendance-from',value:initial.from,required:true});
  const to=el('input',{type:'date',id:'attendance-to',value:initial.to,required:true});
  const member=owner?select([['','全部员工'],...roster.members.map(m=>[String(m.id),m.name+(m.active?'':'（停用）')])],'',{id:'attendance-member'}):null;
  const apply=el('button',{type:'submit',class:'outline',id:'attendance-query'},'查询');
  const more=el('button',{type:'button',class:'outline center',id:'attendance-more',hidden:true},'载入更多');
  const exportBtn=el('button',{type:'button',class:'text',id:'attendance-export'},'导出 CSV');
  const period=note('p','',{role:'status'}),recordError=note('p','',{role:'alert',hidden:true});
  const siteSaved=result=>{
    if(!current()){return;}
    state={...state,sites:result.sites};
    if(result.site.active){siteId=String(result.site.id);}
    renderStatus(false);
    if(!uncertain){showMessage(result.site.name+' · '+(result.site.active?'打卡地点已保存。':'地点已停用。'),'success');}
  };
  function renderSites(){
    if(!owner){return;}
    const list=state.sites.map(site=>{
      const toggle=button(site.active?'停用':'启用','text',async()=>{
        if(site.active&&!await disableSite(activeSites().length===1)){return;}
        siteSaved(await call('attendance-site-save',{id:site.id,version:site.version,active:!site.active}));
      });
      return el('div',{class:'site-line'},el('span',{class:'main'},el('strong',{},site.name),
        el('small',{},(site.active?'启用中':'已停用')+' · 半径 '+site.radius+' 米')),
        el('span',{class:'actions'},button('编辑','text',()=>siteEditor(site,siteSaved,activeSites().length===1)),toggle));
    });
    manage.replaceChildren(el('div',{class:'between'},el('h2',{},'打卡地点管理'),
      button('新增地点','outline',()=>siteEditor(null,siteSaved),{id:'add-site'})),
      ...(list.length?list:[note('p','首次使用，请在门店或工地点击“新增地点”，使用当前位置设定打卡范围。')]));
  }
  function controls(){
    action.disabled=busy||waiting||uncertain||!selected();
    spot.disabled=busy||waiting||uncertain;
    check.disabled=busy||waiting;
    check.replaceChildren(icon('v-refresh'),uncertain?'核对本次打卡':'刷新状态');
    const place=selected();
    help.textContent=place?'打卡范围为中心 '+place.radius+' 米内，定位误差需在 '+Math.min(100,place.radius)+' 米内。':
      activeSites().length?'请选择所在的门店或工地。':owner?'请先在下方新增或启用地点。':'暂无可用地点，请联系负责人设置。';
  }
  function renderStatus(syncClock=true){
    const {open}=state;
    day.textContent=state.today+' · 成都时间';
    if(syncClock){offset=state.now*1000-performance.now();}
    paintTime();
    badge.textContent=open?'在岗':'未在岗';badge.classList.toggle('working',!!open);
    identity.replaceChildren(el('strong',{},me.name),open?
      el('span',{},'上班 '+stamp(open.clockIn)+' · '+open.inSite.name):el('span',{},'未开始新班次'));
    const sites=activeSites(),last=siteId||String(open?.inSite?.id||'');
    siteId=sites.some(s=>String(s.id)===last)?last:sites.length===1?String(sites[0].id):'';
    spot.replaceChildren(...(sites.length===1?[]:[el('option',{value:''},sites.length?'选择地点':'暂未设置')]),
      ...sites.map(s=>el('option',{value:String(s.id)},s.name)));
    spot.value=siteId;
    action.replaceChildren(icon('v-location'),open?'下班打卡':'上班打卡');action.classList.toggle('ending',!!open);
    controls();renderSites();
  }
  spot.onchange=()=>{siteId=spot.value;showMessage('');controls();};
  function renderRecords(result,append=false){
    if(!append){
      rows.replaceChildren();
      const s=result.summary;
      summary.replaceChildren(summaryCard('班次',s.count),summaryCard('已结束',s.completed),summaryCard('合计时长',duration(s.seconds)));
      // The controls can contain a pending edit when returning from the background.
      // Always label results with the submitted query, never the current selection.
      const names=owner&&currentRange.member?roster.members.find(m=>m.id===currentRange.member)?.name:'全部员工';
      period.textContent=(owner?(names||'指定员工')+' · ':'')+result.from+' 至 '+result.to;
      activeTeam.replaceChildren();
      if(owner&&result.openShifts?.length){
        activeTeam.append(el('details',{class:'team-now'},el('summary',{},'当前未下班 · '+result.openShifts.length+' 人（含跨日）'),
          ...result.openShifts.map(r=>el('p',{},r.name+' · '+stamp(r.clockIn)+' · '+r.inSite.name))));
      }
      if(!result.rows.length){rows.append(el('p',{class:'empty'},'这段时间没有打卡记录。'));}
    }
    rows.append(...result.rows.map(row=>shiftCard(row,owner)));
    cursor=result.next;more.hidden=cursor===null;
  }
  function recordControls(){
    const lock=loading||exporting||busy||waiting;
    for(const control of [from,to,apply,more,exportBtn,member,...ranges.children]){
      if(control){control.disabled=lock;}
    }
  }
  async function history(params,append=false,mode=rangeMode){
    const n=++seq;
    loading=true;recordControls();
    recordError.hidden=true;
    try{
      const data=await call('attendance',{...params,...(append?{before:cursor}:null)});
      if(n!==seq||!current()){return;}
      if(!append){currentRange=params;rangeMode=mode;}
      renderRecords(data,append);
    }catch(error){
      if(n===seq&&current()){
        recordError.textContent='记录未能更新，当前显示上次查询结果。'+explain(error);recordError.hidden=false;
      }
    }finally{if(n===seq){loading=false;recordControls();}}
  }
  const query=()=>({from:from.value,to:to.value,...(member?.value?{member:Number(member.value)}:null)});
  const chooseRange=(a,b,mode)=>{from.value=a;to.value=b;void history(query(),false,mode);};
  const ranges=el('div',{class:'attendance-ranges'},...['今天','本月','上月'].map((text,i)=>el('button',{type:'button',class:'text',onclick:()=>{
    const first=state.today.slice(0,8)+'01',last=new Date(Date.parse(first)-86_400_000).toISOString().slice(0,10);
    if(i===2){chooseRange(last.slice(0,8)+'01',last,'manual');}
    else{chooseRange(i?first:state.today,state.today,i?'month':'today');}
  }},text)));
  const filters=el('form',{class:'attendance-filter'},owner&&field('员工',member),field('开始日期',from),field('结束日期',to),apply);
  const hasChanges=()=>JSON.stringify(currentRange)!==JSON.stringify(query());
  filters.onchange=()=>{
    recordError.hidden=!hasChanges();
    if(!recordError.hidden){recordError.textContent='筛选条件已更改，点击“查询”更新记录。';}
  };
  filters.onsubmit=event=>{
    event.preventDefault();
    if(from.value>to.value){recordError.hidden=false;recordError.textContent='开始日期不能晚于结束日期。';return;}
    void history(query(),false,'manual');
  };
  more.onclick=()=>{
    if(hasChanges()){apply.click();return;}
    return history(currentRange,true);
  };
  exportBtn.onclick=async()=>{
    if(!owner||exporting||loading){return;}
    if(!filters.reportValidity()||from.value>to.value){notice('请检查日期范围。');return;}
    if(hasChanges()){notice('筛选条件有变化，请先查询再导出。');return;}
    exporting=true;recordControls();recordError.hidden=true;
    try{
      let before=null,snapshot;
      const ids=new Set();
      const result=[['班次号','员工编号','姓名','上班日（成都）','上班时间（成都）','上班地点','上班距离（米）','上班误差（米）','下班时间（成都）','下班地点','下班距离（米）','下班误差（米）','时长（秒）','状态']];
      do{
        const response=await call('attendance',{...currentRange,before});
        if(!current()){return;}
        if(before===null){snapshot=response.summary;}
        if(['count','completed','seconds','people'].some(k=>snapshot[k]!==response.summary[k])||
          (before!==null&&response.next!==null&&response.next>=before)){
          throw new Error('stale');
        }
        for(const row of response.rows){
          if(ids.has(row.id)){throw new Error('stale');}
          ids.add(row.id);result.push(exportLine(row));
        }
        before=response.next;
      }while(before!==null);
      if(ids.size!==snapshot.count){throw new Error('stale');}
      saveCSV('立圣-考勤-'+currentRange.from+'-'+currentRange.to+'.csv',result);
      notice('已导出 '+ids.size+' 个班次，请妥善保管。');
    }catch(error){if(current()){recordError.hidden=false;recordError.textContent='未导出。'+explain(error);}}
    finally{exporting=false;recordControls();}
  };
  async function sync(){
    if(busy||waiting||loading||exporting||!current()){return;}
    waiting=true;controls();recordControls();
    try{
      const data=await call('attendance-status');
      if(!current()){return;}
      const wasUncertain=uncertain;
      advanceDay(data.today);
      if(pending&&((pending.kind==='in'&&data.open)||(pending.kind==='out'&&pending.shiftId!==data.open?.id))){pending=null;}
      state=data;uncertain=false;
      renderStatus();
      if(wasUncertain){
        showMessage('已重新获取服务器状态。请先核对班次和记录，确认未登记后再打卡。');
      }
      await history(currentRange);
    }catch(error){
      if(current()){showMessage('状态未能刷新。'+explain(error),'error');}
    }finally{waiting=false;if(current()){controls();recordControls();}}
  }
  check.onclick=sync;
  action.onclick=async()=>{
    if(action.disabled||busy||waiting||uncertain){return;}
    const place=selected(),shiftId=state.open?.id,kind=shiftId?'out':'in';
    if(!place){return;}
    busy=true;controls();recordControls();
    let posted=false;
    try{
      if(shiftId&&!await ask({title:'确认下班打卡',text:'本次上班时间 '+stamp(state.open.clockIn)+'。将在「'+place.name+'」定位下班。',action:'确认下班'})){return;}
      if(!current()){return;}
      showMessage('正在获取本次位置…');
      const location=await position();
      if(!current()||document.hidden){if(current()){showMessage('已暂停定位，请在前台重新打卡。');}return;}
      if(location.accuracy>Math.min(100,place.radius)){
        showMessage('定位误差约 '+Math.ceil(location.accuracy)+' 米，精度不足，未打卡。请开启精确定位后重试。','error');return;
      }
      const key=[kind,shiftId||0,place.id].join(':');
      if(pending?.key!==key){pending={key,id:newRequestId(),kind,shiftId};}
      showMessage('定位完成，正在等待服务器确认…');posted=true;
      const response=await call('attendance-punch',{kind,siteId:place.id,location,requestId:pending.id,...(shiftId?{shiftId}:null)});
      if(!current()){return;}
      pending=null;advanceDay(response.today);state=response;
      const when=shiftId?response.row.clockOut:response.row.clockIn;
      if(response.repeated&&(shiftId?response.open:response.open?.id!==response.row.id)){
        showMessage('上次请求已登记，当前班次已变化。请核对记录，未新增打卡。');
      }else{
        const receipt=shiftId?response.row.outSite:response.row.inSite;
        showMessage((shiftId?'下班':'上班')+'打卡成功 · '+clock(when)+' · '+receipt.name+(response.repeated?'（已有记录）':''),'success');
      }
      renderStatus();
      await history(currentRange);
    }catch(error){
      if(!current()){return;}
      uncertain=posted&&['no_answer','unavailable','shift_changed','already_in','not_clocked_in','punch_conflict','site_missing'].includes(error.message);
      const missing=['no_answer','unavailable'].includes(error.message);
      showMessage(uncertain?(missing?'未收到确认，可能已登记。请先核对本次打卡。':explain(error)):explain(error),'error');
    }finally{busy=false;if(current()){controls();recordControls();}}
  };
  currentRange={from:initial.from,to:initial.to};
  root.replaceChildren(el('div',{class:'heading'},el('div',{},el('p',{class:'eyebrow'},'立圣金属 · 出勤管理'),el('h1',{tabindex:-1},'员工打卡')),check),
    el('div',{class:'clock-layout'},
      el('div',{class:'clock-side'},
        el('section',{class:'box clock-box','aria-label':'本人上下班'},
          el('div',{class:'clock-face'},el('div',{class:'between'},day,badge),clockTime,identity),
          el('div',{class:'clock-control'},siteField,help,action,feedback,
            note('p','仅打卡时获取一次位置。记录地点、距离和定位误差，不保存员工原始坐标。'))),
        owner&&manage),
      el('section',{class:'box shift-book'},
        el('div',{class:'between'},el('h2',{},owner?'团队出勤':'我的记录'),owner&&exportBtn),
        ranges,filters,recordError,period,summary,activeTeam,
        note('p','按成都时间的上班日归档。时长仅合计已结束的班次。'),rows,more)));
  renderStatus();renderRecords(initial);
  const visible=()=>{
    clearInterval(tick);
    if(!document.hidden&&current()){
      paintTime();tick=setInterval(updateClock,1000);
      if(!document.querySelector('dialog[open]')&&!loading&&!exporting){void sync();}
    }
  };
  if(!document.hidden){tick=setInterval(updateClock,1000);}
  document.addEventListener('visibilitychange',visible);
  window.addEventListener('lisheng:leave',()=>{
    clearInterval(tick);document.removeEventListener('visibilitychange',visible);
  },{once:true});
}
