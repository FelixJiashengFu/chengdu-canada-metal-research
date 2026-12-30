'use strict';
// Interactive sections shared by the public overview and the members' home page.
// Each block starts only when its container exists, so both pages can use the same file.
(() => {
  const $=id=>document.getElementById(id);
  const all=(s,r=document)=>[...r.querySelectorAll(s)];
  if(!$('insight-data'))return;
  const data=JSON.parse($('insight-data').textContent);
  const stats=JSON.parse($('regional-data').textContent);
  const members=document.body.classList.contains('members');
  const isEn=()=>document.documentElement.lang==='en';
  const t=(zh,en)=>isEn()?en:zh,say=pair=>pair[isEn()?1:0];
  const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
  const button=(text,cls,action)=>{const b=make('button',text,cls);b.type='button';b.onclick=action;return b;};
  const ns='http://www.w3.org/2000/svg';
  const svg=(tag,attrs={})=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
  const icon=name=>{const i=svg('svg',{class:'ic','aria-hidden':'true'});i.append(svg('use',{href:'#'+name}));return i;};
  const outside=(label,url)=>{const a=make('a',label+' ↗','ref-link');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
  const codes=Object.keys(data.names);
  const place=p=>say(data.names[p]);
  const redraws=[];
  const on=(id,setup)=>{if($(id)){const draw=setup($(id));if(draw){redraws.push(draw);draw();}}};
  const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
  // Welding sparks answer a finished action. They never play on their own.
  function sparks(target){
    if(still()||!target?.animate)return;
    const box=target.getBoundingClientRect(),layer=make('div',undefined,'sparks');
    layer.setAttribute('aria-hidden','true');layer.style.left=box.left+box.width/2+'px';layer.style.top=box.top+box.height/2+'px';
    (document.querySelector('dialog[open]')||document.body).append(layer);
    for(let i=0;i<18;i++){
      const s=make('i'),angle=Math.PI*(1.05+.9*Math.random()),r=36+Math.random()*70,x=Math.cos(angle)*r,y=Math.sin(angle)*r,turn=Math.atan2(y,x)*180/Math.PI;
      layer.append(s);
      s.animate([{transform:'rotate('+turn+'deg) scaleX(.4)',opacity:1},{transform:'translate('+x+'px,'+y+'px) rotate('+turn+'deg)',opacity:1,offset:.55},
        {transform:'translate('+x*1.25+'px,'+(y*.75+50)+'px) rotate(75deg) scaleX(.3)',opacity:0}],{duration:640+Math.random()*400,easing:'cubic-bezier(.15,.7,.4,1)',fill:'forwards'});
    }
    setTimeout(()=>layer.remove(),1150);
  }
  const listLink=(province,tag)=>'research/index.html#directory?'+new URLSearchParams({...(province&&{province}),product:tag,level:'2'});

  // Figures: each headline number opens the way it was counted.
  on('fact',dialog=>{
    const total=stats[''],perProvince=codes.map(p=>total.provinces[p]);
    const views={
      provinces:()=>[t('六个省，从安大略到大西洋','Six provinces, from Ontario to the Atlantic'),t('研究范围是加拿大东部。点一个省，直接看它的情况。','The study covers eastern Canada. Choose a province to see its details.'),
        codes.map(p=>[place(p),total.provinces[p],()=>{dialog.close();window.portalProvince?.(p);}])],
      records:()=>[t('400 份档案是怎么数的','How the 400 profiles are counted'),t('一家企业在两个省有业务，就在两省各记一份。合并后是 '+total.groups+' 个经营组合。','A business active in two provinces has a profile in each. Combined, they form '+total.groups+' business groups.'),
        Object.entries(data.sectors).map(([k,pair])=>[say(pair),stats[k].count,()=>{dialog.close();window.portalSector?.(k);}])],
      checks:()=>[t('208 个检查项分在 17 章','208 checks across 17 chapters'),t('每一项写明找谁办、要什么材料、看到什么凭证才算完成。','Each one names who handles it, what is needed and what proof shows it is done.'),
        exploreText.stages.map(([a,b,pair],i)=>[say(pair),data.checks.slice(a-1,b).reduce((x,y)=>x+y,0),()=>{dialog.close();window.portalChapter?.(a-1);}])],
      sources:()=>[t('来源条目不等于独立来源','Entries are not separate sources'),t('两套资料各自编号，同一个机构的不同页面会分别计数，所以合计数偏大。','The two studies number their sources separately. Pages from one organization count one by one, so the total runs high.'),
        [[t('企业调查','Company survey'),data.sources[0]],[t('工程手册','Construction guide'),data.sources[1]]]]
    };
    let current='';
    function show(){
      if(!current)return;
      const [title,text,rows]=views[current](),max=Math.max(...rows.map(r=>r[1]));
      $('fact-title').textContent=title;
      const list=make('div',undefined,'fact-rows');
      for(const [label,n,action] of rows){
        const row=action?button(undefined,'fact-row',action):make('div',undefined,'fact-row');
        const track=make('span',undefined,'track'),bar=make('i');bar.style.setProperty('--width',100*n/max+'%');track.append(bar);
        row.append(make('span',label),track,make('b',n.toLocaleString('en-CA')));if(action)row.append(icon('next-icon'));list.append(row);
      }
      $('fact-body').replaceChildren(make('p',text),list);
    }
    all('[data-fact]').forEach(b=>{b.onclick=()=>{current=b.dataset.fact;show();dialog.showModal();};});
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    dialog.addEventListener('click',e=>{const r=dialog.getBoundingClientRect();if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close();});
    return show;
  });

  // Province detail, filled whenever the map selection changes.
  // Reuse the formatters, not the offsets. DST can change within a Chengdu day.
  const formatters=new Map();
  function formatter(zone,kind){
    const locale=kind==='offset'?'en-US':t('zh-CN','en-GB');
    const key=locale+'/'+zone+'/'+kind;
    if(!formatters.has(key)){
      const time={hour:'2-digit',minute:'2-digit',hourCycle:'h23'};
      const options=kind==='offset'?{...time,year:'numeric',month:'2-digit',day:'2-digit'}:
        kind==='weekday'?{weekday:'short'}:time;
      formatters.set(key,new Intl.DateTimeFormat(locale,{timeZone:zone,...options}));
    }
    return formatters.get(key);
  }
  const localTime=(zone,date=new Date())=>formatter(zone,'weekday').format(date)+' '+formatter(zone,'time').format(date);
  function offset(zone,date=new Date()){
    const parts=Object.fromEntries(formatter(zone,'offset').formatToParts(date).map(p=>[p.type,p.value]));
    return Math.round((Date.UTC(+parts.year,parts.month-1,+parts.day,+parts.hour,+parts.minute)-Math.floor(date/60000)*60000)/60000);
  }
  const gapText=minutes=>{const h=Math.abs(minutes)/60;return (Number.isInteger(h)?h:h.toFixed(1))+t(' 小时',' h');};
  let detailProvince='';
  function provinceDetail(p){
    const box=$('province-detail');if(!box)return;
    detailProvince=p;box.replaceChildren();if(!p)return;
    const info=exploreText.provinces[p],n=stats[''].provinces[p],place_=data.places[p];
    const about=make('section');about.append(make('h4',t('认识一下','At a glance')));
    const facts=make('dl');
    const behind=offset('Asia/Shanghai')-offset(info.zone);
    const rows=[[t('省会','Capital'),say(info.capital)],[t('语言','Language'),say(info.speak)],[t('当地现在','Local time now'),localTime(info.zone)],[t('比成都晚','Behind Chengdu'),gapText(behind)],
      [t('占样本','Share of sample'),(100*n/stats[''].count).toFixed(1)+'%'],[t('涉及市镇','Places covered'),place_.count+t(' 个','')]];
    for(const [k,v] of rows){const d=make('div');d.append(make('dt',k),make('dd',v));facts.append(d);}
    about.append(facts);
    if(place_.top.length)about.append(make('p',t('档案较多的地方：','Most profiles: ')+place_.top.map(([c,k])=>c+' '+k).join(t('、',', ')),'note'));
    const market=make('div',undefined,'province-market');
    market.append(button(t('查看本省建筑投资','Building investment'),'step-link',()=>window.openMarket?.({mode:'invest',item:'nonres',basis:'nominal',area:p})),
      button(t('查铝门窗类进口','Door and window imports'),'step-link',()=>window.openMarket?.({mode:'trade',item:'761010',basis:'world',area:p})));
    about.append(market);
    const range=make('section');range.append(make('h4',t('这些产品能找到几家','Who lists each product')));
    const rowsBox=make('div',undefined,'coverage'),max=Math.max(1,...Object.values(data.matrix).map(m=>m[p][0]+m[p][1]));
    for(const [tag,m] of Object.entries(data.matrix)){
      const [same,part]=m[p],isPart=exploreText.parts.some(x=>x.id===tag),label=say(exploreText.products[tag]);
      const row=members?make('a',undefined,'cover-row'):button(undefined,'cover-row',()=>isPart?window.portalPart?.(tag,true):window.openProductMatch?.(tag));
      if(members)row.href=listLink(p,tag);
      row.setAttribute('aria-description',t('同类 '+same+' 份，部分相关 '+part+' 份',same+' similar, '+part+' partly related'));
      const track=make('span',undefined,'stack'),a=make('i'),b=make('i');a.style.width=100*same/max+'%';b.style.width=100*part/max+'%';track.append(a,b);
      row.append(make('span',label),track,make('b',String(same)));rowsBox.append(row);
    }
    range.append(rowsBox,make('p',t('深色是有同类产品资料，浅色是部分相关。数量不代表供货能力。','Dark means similar products are documented, light means partly related. Counts do not show capacity.'),'note'));
    const go=make('section');go.append(make('h4',t('焊工和开工先看哪里','Where to check first')),make('p',say(info.note)));
    const links=make('p',undefined,'refs');for(const [label,url] of info.links)links.append(outside(say(label),url));
    if(!info.links.length)links.append(outside(t('Job Bank · 各省焊工要求','Job Bank · Welder requirements by province'),'https://www.jobbank.gc.ca/marketreport/requirements/23242/ca'));
    go.append(links);
    const next=codes[(codes.indexOf(p)+1)%codes.length];
    if(!members)go.append(button(t('接着看','Next: ')+place(next),'step-link',()=>window.portalProvince?.(next)));
    else{const a=make('a',t('打开该省 '+n+' 份档案','Open '+n+' profiles'),'step-link');a.href='research/index.html#directory?province='+p;go.append(a);}
    box.append(about,range,go);
  }
  window.portalDetail=provinceDetail;
  redraws.push(()=>provinceDetail(detailProvince));
  on('province-tabs',tabs=>{
    let chosen=codes[0];
    const draw=()=>{
      tabs.replaceChildren(...codes.map(p=>{const b=button(place(p),'tab',()=>{chosen=p;draw();tabs.children[codes.indexOf(p)].focus({preventScroll:true});});b.setAttribute('aria-pressed',String(p===chosen));return b;}));
      provinceDetail(chosen);
    };
    return draw;
  });

  // Phone times: one shared instant, read in six time zones from west to east.
  on('clock-rows',rows=>{
    const zones=[['Asia/Shanghai',['成都','Chengdu']],['America/Los_Angeles',['洛杉矶、西雅图','Los Angeles, Seattle']],['America/Chicago',['芝加哥、达拉斯、休斯敦','Chicago, Dallas, Houston']],['America/Toronto',['多伦多、蒙特利尔、纽约','Toronto, Montréal, New York']],['America/Halifax',['哈利法克斯、蒙克顿、夏洛特敦','Halifax, Moncton, Charlottetown']],['America/St_Johns',['圣约翰斯','St. John’s']]];
    const east=zones.findIndex(([zone])=>zone==='America/Toronto');
    const slider=$('clock-slider');
    let midnight,good,followNow=true;
    const minuteOf=(at,shift)=>((at+shift)%1440+1440)%1440;
    const kind=m=>m>=540&&m<1080?'work':m>=480&&m<1320?'awake':'sleep';
    const words={work:['上班时间','Working hours'],awake:['还醒着','Awake'],sleep:['多半在睡觉','Probably asleep']};
    const lines=zones.map(([zone,name])=>{
      const row=make('div',undefined,'clock-row'),strip=make('span',undefined,'strip');
      const title=make('b'),time=make('time'),state=make('span');
      strip.setAttribute('aria-hidden','true');
      row.append(title,time,strip,state);rows.append(row);
      return {zone,name,title,time,strip,state};
    });
    const clock=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
    function prepareDay(start){
      midnight=start;
      const slots=lines.map(({zone,strip})=>{
        // Most days have one UTC offset. On transition days sample each slot
        // separately to preserve the missing/repeated hour and NL's half hour.
        const first=offset(zone,new Date(start*60000)),last=offset(zone,new Date((start+1410)*60000));
        const states=Array.from({length:48},(_,i)=>{
          const at=start+i*30;
          return kind(minuteOf(at,first===last?first:offset(zone,new Date(at*60000))));
        });
        strip.replaceChildren(...states.map(cls=>make('i',undefined,cls)));
        return states;
      });
      good=[];
      for(let i=0;i<48;i++){
        if(slots[0][i]==='sleep'||slots[east][i]==='sleep')continue;
        if(good.length&&good.at(-1)[1]===i*30)good.at(-1)[1]+=30;
        else good.push([i*30,i*30+30]);
      }
    }
    function draw(){
      const now=Date.now()/60000,shift=offset('Asia/Shanghai');
      const start=Math.floor((now+shift)/1440)*1440-shift;
      if(start!==midnight)prepareDay(start);
      // Rounding 23:53 to 00:00 would show the wrong weekday in every zone.
      if(followNow)slider.value=Math.min(Number(slider.max),Math.round((now-start)/15)*15);
      const minute=Number(slider.value),at=start+minute,instant=new Date(at*60000);
      const descriptions=[];
      const awake=lines.map(({zone,name,title,time,strip,state})=>{
        const status=kind(minuteOf(at,offset(zone,instant))),text=localTime(zone,instant);
        title.textContent=say(name);time.textContent=text;
        strip.style.setProperty('--at',minute/1440*100+'%');
        state.className='state '+status;state.textContent=say(words[status]);
        descriptions.push(say(name)+' '+text);
        return status!=='sleep';
      });
      slider.setAttribute('aria-valuetext',descriptions.join(t('，',', ')));
      const inBoth=awake[0]&&awake[east],allUp=awake.every(Boolean);
      $('clock-advice').textContent=(allUp?t('这个点六地都醒着，可以打。','Everyone is awake. Go ahead and call.'):inBoth?t('成都和多伦多都醒着，其他地方有人在睡，看清楚再拨。','Chengdu and Toronto are awake. Someone elsewhere is not, so check the row first.'):t('这个点总有一边在睡觉，先发消息吧。','Someone is asleep at this hour. Send a message instead.'))+t('',' ')+
        t('今天成都和多伦多、纽约都在 8 点到 22 点之间的时段：','Today Chengdu, Toronto and New York are all between 08:00 and 22:00 during ')+good.map(([a,b])=>clock(a)+'–'+clock(b)).join(t('，',' and '))+t('（成都时间）。',' (Chengdu time).');
    }
    slider.oninput=()=>{followNow=false;draw();};
    $('clock-now').onclick=()=>{followNow=true;draw();slider.focus({preventScroll:true});};
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw();});
    window.addEventListener('pageshow',event=>{if(event.persisted)draw();});
    return draw;
  });

  // The façade: solid boxes in one orthographic view, pulled apart along the outward axis.
  on('facade-stage',stage=>{
    const parts=exploreText.parts,slider=$('facade-slider');
    let chosen='M4';
    const U=62,X=[.93*U,.2*U],Y=[-.56*U,.37*U],Z=[0,-U];
    const at=(x,y,z)=>[x*X[0]+y*Y[0]+z*Z[0],x*X[1]+y*Y[1]+z*Z[1]];
    const boxes=[],add=(id,layer,x,z,w,h,y=0,d=.12,cls='')=>boxes.push({id,layer,x,y,z,w,h,d,cls});
    for(const z of [-.32,3.42,7.1])add('',0,-.25,z,9.5,.3,-2.2,2.0);
    for(const z of [3.44,7.12])for(const x of [0,3,6,9])add('M1',1,x-.24,z,.48,.27,-.12,.1);
    for(const x of [0,3,6,9])add('M2',2,x-.11,0,.22,7.35,0,.26);
    for(const z of [3.0,4.05])for(const x of [.11,3.11,6.11])add('M2',2,x,z,2.78,.17,.03,.2);
    for(const x of [0,3,6,9])add('M3',3,x-.07,0,.14,7.35,.3,.24);
    for(const z of [0,2.95,4.12,7.25])for(const x of [.07,3.07,6.07]){if(z===0&&x>3&&x<6)continue;add('M3',3,x,z,2.86,.11,.32,.2);}
    for(const x of [.1,6.1])add('M4',4,x,.13,2.8,2.8,.56,.07,'glass');
    for(const x of [.1,3.1])add('M4',4,x,4.25,2.8,2.98,.56,.07,'glass');
    add('M4',4,6.1,4.25,2.8,1.7,.56,.07,'glass');
    for(const x of [.08,3.08,6.08])add('M5',4.35,x,3.0,2.84,1.2,.6,.1);
    for(const x of [3.12,4.54]){
      add('M6',5.1,x,.02,1.34,.12,.62,.1);add('M6',5.1,x+.12,.14,1.1,2.62,.65,.04,'glass');add('M6',5.1,x,.14,.12,2.62,.62,.1);add('M6',5.1,x+1.22,.14,.12,2.62,.62,.1);add('M6',5.1,x,2.76,1.34,.12,.62,.1);
    }
    add('M7',5.1,6.1,6.02,2.8,.1,.62,.1);add('M7',5.1,6.2,6.12,2.6,1.0,.65,.04,'glass');add('M7',5.1,6.1,6.12,.1,1.0,.62,.1);add('M7',5.1,8.8,6.12,.1,1.0,.62,.1);add('M7',5.1,6.1,7.12,2.8,.1,.62,.1);
    const order=['M2','M1','M3','M4','M5','M6','M7'];
    const drawing=svg('svg',{class:'facade-svg',role:'group'});
    stage.append(drawing);
    const groups=new Map(),layers=[],axes=[];
    // One frame that fits both the closed and the fully open wall.
    const frame=[];
    for(const b of boxes)for(const open of [0,1.32])for(const x of [b.x,b.x+b.w])for(const z of [b.z,b.z+b.h])for(const y of [b.y,b.y+b.d])frame.push(at(x,y+b.layer*open,z));
    const [left,top_]=[0,1].map(k=>Math.min(...frame.map(p=>p[k]))-8),[right,bottom]=[0,1].map(k=>Math.max(...frame.map(p=>p[k]))+8);
    drawing.setAttribute('viewBox',[left,top_,right-left,bottom-top_].map(Math.round).join(' '));
    // Orthographic projection is linear. Draw each face once and translate
    // each rigid layer along Y, preserving titles and hit targets while dragging.
    function buildWall(){
      for(const [x,z] of [[0,0],[9,0],[0,7.35],[9,7.35]]){
        const a=at(x,-.1,z),line=svg('line',{x1:a[0],y1:a[1],class:'axis'});
        axes.push({x,z,line});drawing.append(line);
      }
      const depths=[...new Set(boxes.map(b=>b.layer))].sort((a,b)=>a-b);
      for(const layer of depths)for(const id of [...new Set(boxes.filter(b=>b.layer===layer).map(b=>b.id))]){
        const g=svg('g',{class:'part '+(id||'floor')});
        for(const b of boxes.filter(v=>v.layer===layer&&v.id===id).sort((p,q)=>p.y-q.y||p.x-q.x||p.z-q.z)){
          const y0=b.y,y1=y0+b.d,x1=b.x+b.w,z1=b.z+b.h;
          const face=(cls,...pts)=>g.append(svg('polygon',{points:pts.map(p=>at(...p).map(v=>v.toFixed(1)).join(',')).join(' '),class:cls+' '+b.cls}));
          face('side',[x1,y0,b.z],[x1,y1,b.z],[x1,y1,z1],[x1,y0,z1]);
          face('top',[b.x,y0,z1],[x1,y0,z1],[x1,y1,z1],[b.x,y1,z1]);
          face('front',[b.x,y1,b.z],[x1,y1,b.z],[x1,y1,z1],[b.x,y1,z1]);
        }
        if(id){g.addEventListener('click',()=>choose(id));g.prepend(svg('title'));groups.set(id,g);}
        if(layer)layers.push({g,layer});
        drawing.append(g);
      }
    }
    buildWall();
    function paint(){
      const open=Number(slider.value)/100*1.32;
      for(const {x,z,line} of axes){
        const [endX,endY]=at(x,5.1*open+.7,z);
        line.setAttribute('x2',endX);line.setAttribute('y2',endY);
      }
      for(const {g,layer} of layers)g.setAttribute('transform','translate('+at(0,layer*open,0).join(' ')+')');
    }
    function mark(){for(const [id,g] of groups)g.classList.toggle('chosen',id===chosen);drawing.setAttribute('aria-label',t('幕墙分层图，当前选中 ','Exploded façade, selected: ')+say(parts.find(p=>p.id===chosen).name));}
    const number=n=>n<10?n.toFixed(1):Math.round(n).toLocaleString('en-CA');
    function panel(){
      const part=parts.find(p=>p.id===chosen),counts=data.matrix[chosen];
      const like=part.area?t('铺开约有 '+number(part.area/420)+' 个标准篮球场大。','Laid flat, about '+number(part.area/420)+' basketball courts.'):t('大约是 '+number(part.kg/100)+' 只大熊猫的体重，按每只 100 kg 计。','About the weight of '+number(part.kg/100)+' giant pandas at 100 kg each.');
      const head=make('div',undefined,'amount');head.append(make('strong',say(part.amount)),make('span',like));
      const bars=make('div',undefined,'coverage'),max=Math.max(1,...codes.map(p=>counts[p][0]+counts[p][1]));
      for(const p of codes){
        const [same,rest]=counts[p],row=members?make('a',undefined,'cover-row'):button(undefined,'cover-row',()=>window.portalProvince?.(p));
        if(members)row.href=listLink(p,chosen);
        row.setAttribute('aria-description',t('同类 '+same+' 份，部分相关 '+rest+' 份',same+' similar, '+rest+' partly related'));
        const track=make('span',undefined,'stack'),a=make('i'),b=make('i');a.style.width=100*same/max+'%';b.style.width=100*rest/max+'%';track.append(a,b);
        row.append(make('span',place(p)),track,make('b',String(same)));bars.append(row);
      }
      const i=order.indexOf(chosen),step=(d,label,name)=>{const b=button(undefined,'round',()=>choose(order[(i+d+order.length)%order.length],d));b.setAttribute('aria-label',label);b.append(icon(name));return b;};
      const foot=make('div',undefined,'part-foot');foot.append(step(-1,t('上一层','Previous part'),'prev'),make('span',(i+1)+' / '+order.length),step(1,t('下一层','Next part'),'next-icon'));
      if(members){const a=make('a',t('查阅同类档案','Open matching profiles'),'step-link');a.href=listLink('',chosen);foot.append(a);}
      $('part-panel').replaceChildren(make('h3',say(part.name)),make('p',say(part.what)),head,make('h4',t('对照供应商时','When comparing suppliers')),make('p',say(part.check)),make('h4',t('六省有同类产品资料的档案','Profiles with similar products, by province')),bars,make('p',t('白色是同类，灰色是部分相关。点省名看该省情况。','White means similar, grey means partly related. Select a province for details.'),'note'),foot);
    }
    let centering;
    function choose(id,direction){
      chosen=id;mark();panel();
      all('#part-buttons button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.part===id)));
      // Only the narrow layout scrolls. Measure after the other panels have rendered.
      cancelAnimationFrame(centering);
      if(matchMedia('(max-width:920px)').matches)centering=requestAnimationFrame(()=>{
        const box=$('part-buttons'),chip=box.querySelector('[aria-pressed=true]');
        if(chip)box.scrollTo({left:chip.offsetLeft-box.clientWidth/2+chip.offsetWidth/2,behavior:still()?'instant':'smooth'});
      });
      if(direction)$('part-panel').querySelector(direction<0?'.round:first-of-type':'.round:last-of-type')?.focus({preventScroll:true});
    }
    window.portalPart=(id,scroll)=>{if(!parts.some(p=>p.id===id))return;choose(id);if(scroll)portalViews.open('facade');};
    let play=0;
    slider.oninput=()=>{cancelAnimationFrame(play);paint();label();};
    $('facade-toggle').onclick=()=>{
      const from=Number(slider.value),to=from>50?0:100;cancelAnimationFrame(play);
      if(still()){slider.value=to;paint();return label();}
      const start=performance.now(),run=now=>{const k=Math.min(1,(now-start)/900),e=1-(1-k)**3;slider.value=from+(to-from)*e;paint();if(k<1)play=requestAnimationFrame(run);else label();};
      play=requestAnimationFrame(run);
    };
    const label=()=>{$('facade-toggle').textContent=Number(slider.value)>50?t('合起来','Put together'):t('拆开看','Pull apart');};
    return ()=>{
      for(const [id,g] of groups)g.firstChild.textContent=say(parts.find(p=>p.id===id).name);
      $('part-buttons').replaceChildren(...order.map(id=>{const b=button(say(parts.find(p=>p.id===id).name),'tab',()=>choose(id));b.dataset.part=id;return b;}));
      paint();choose(chosen);label();
    };
  });

  // Seventeen chapters as columns. Height is the number of checks in each.
  on('chapter-columns',columns=>{
    let index=0;
    const max=Math.max(...data.checks),stageOf=i=>exploreText.stages.find(([a,b])=>i+1>=a&&i+1<=b);
    function show(i,focus){
      index=i;const [zh,en,label,url]=exploreText.chapters[i],n=data.checks[i],number=String(i+1).padStart(2,'0');
      all('button',columns).forEach((b,k)=>{b.setAttribute('aria-pressed',String(k===i));b.tabIndex=k===i?0:-1;});
      if(focus)all('button',columns)[i].focus({preventScroll:true});
      const refs=make('p',undefined,'refs');refs.append(outside(label,url));
      const body=[make('p',t('第 '+number+' 章，','Chapter '+number+', ')+say(stageOf(i)[2]),'note'),make('h3',t(data.chapters[i],en)),...(isEn()?[]:[make('p',zh)]),
        make('p',t('本章配有 '+n+' 个检查项。先从官方入口看起：',n+' checks go with this chapter. Start with the official page:')),refs];
      if(members){const a=make('a',t('阅读这一章','Read this chapter'),'step-link');a.href='guide/index.html#c'+number;const b=make('a',t('打开检查项','Open the checks'),'step-link');b.href='guide/index.html#tasks-'+number;refs.append(a,b);}
      $('chapter-panel').replaceChildren(...body);
    }
    columns.addEventListener('keydown',e=>{
      const go={ArrowLeft:-1,ArrowRight:1}[e.key];if(!go)return;
      e.preventDefault();show((index+go+17)%17,true);
    });
    window.portalChapter=i=>{show(i);portalViews.open('journey');};
    return ()=>{
      columns.replaceChildren(...exploreText.stages.map(([a,b,pair])=>{
        const g=make('div',undefined,'stage');g.style.setProperty('--n',b-a+1);
        const set=make('div');
        for(let i=a-1;i<b;i++){
          const c=button(undefined,'column',()=>show(i)),bar=make('i');bar.style.height=100*data.checks[i]/max+'%';
          c.setAttribute('aria-description',t('第 '+(i+1)+' 章，','Chapter '+(i+1)+', ')+data.checks[i]+t(' 个检查项',' checks'));
          c.append(make('b',String(data.checks[i])),bar,make('span',String(i+1).padStart(2,'0')));set.append(c);
        }
        g.append(set,make('p',say(pair)));return g;
      }));
      show(index);
    };
  });

  // Terms: search across both languages, one definition at a time.
  on('term-list',list=>{
    let group='',word='',current='LMIA';
    const input=$('term-search'),plain=s=>s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f\s.·/-]/g,'');
    function show(code,reveal=false){
      current=code;const [abbr,zh,en,text,label,url]=exploreText.terms.find(x=>x[0]===code);
      all('button',list).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.term===code)));
      const nodes=[make('h3',abbr),make('p',t(zh+'，'+en,en),'note'),make('p',say(text))];
      if(url){const p=make('p',undefined,'refs');p.append(outside(label,url));nodes.push(p);}
      if(members){const p=make('p',undefined,'refs');p.append(button(t('在全站搜索','Search this site'),'step-link',()=>window.portalSearch?.(abbr==='Lien'?'留置':abbr==='Bond'?'保函':abbr==='Constructor'?'constructor':abbr.split(' / ')[0])));nodes.push(p);}
      $('term-panel').replaceChildren(...nodes);
      if(reveal&&matchMedia('(max-width:920px)').matches)portalViews.to($('term-panel'),'nearest');
    }
    function fill(){
      const key=plain(word),inName=x=>plain(x.slice(0,3).join(' ')).includes(key);
      const found=exploreText.terms.filter(x=>(!group||x[6]===group)&&plain(x.slice(0,4).flat().join(' ')).includes(key)).sort((a,b)=>inName(b)-inName(a));
      list.replaceChildren(...found.map(x=>{const b=button(undefined,'term',e=>show(x[0],e.detail>0));b.dataset.term=x[0];b.setAttribute('aria-controls','term-panel');b.append(make('b',x[0]),make('span',t(x[1],x[2])));return b;}));
      if(!found.length){
        list.append(make('p',t('这里没有这个词。换个写法，或清空搜索再看。','No such term here. Try another spelling or clear the search.'),'note'));
        $('term-panel').replaceChildren();
      }
      if(found.length)show(found.some(x=>x[0]===current)?current:found[0][0]);
      all('#term-groups button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.group===group)));
    }
    input.oninput=()=>{word=input.value.trim();fill();};
    window.portalTerm=code=>{
      if(!exploreText.terms.some(x=>x[0]===code))return;
      group='';word='';input.value='';current=code;fill();
      portalViews.open('terms');
    };
    return ()=>{
      input.placeholder=t('搜索缩写、中文或英文','Search in Chinese or English');
      $('term-groups').replaceChildren(...[['',['全部','All']],...Object.entries(exploreText.termGroups)].map(([k,pair])=>{const b=button(say(pair),'tab',()=>{group=k;fill();});b.dataset.group=k;return b;}));
      fill();
    };
  });

  on('quiz-card',card=>{
    const answers=[];let i=0;
    const cheers=[['这题你会。','You know this one.'],['稳。','Solid.'],['答对了。','Correct.']];
    function draw(){
      const total=exploreText.quiz.length;
      if(i>=total){
        const right=answers.filter((a,k)=>a===exploreText.quiz[k].ok).length;
        const line=right===total?t('满分。可以戴上焊帽了。','Full marks. Put the welding helmet on.'):right>=total*.6?t('底子不错，剩下的看一遍解释就记住了。','A good base. One look at the explanations will fix the rest.'):t('没关系，这些本来就容易混。翻翻上面的术语，再来一次。','No problem, these are easy to mix up. Look through the terms and try again.');
        const again=button(t('再来一次','Try again'),'btn strong',()=>{answers.length=0;i=0;draw();});
        const score=make('strong',right+' / '+total,'score');
        card.replaceChildren(score,make('p',line),again);
        if(right===total)sparks(score);
        return;
      }
      const item=exploreText.quiz[i],picked=answers[i];
      const options=make('div',undefined,'options');
      item.a.forEach((pair,k)=>{
        const b=button(say(pair),'option',()=>{answers[i]=k;draw();const picks=all('.option',card);if(k===item.ok)sparks(picks[k]);card.querySelector('.btn')?.focus({preventScroll:true});});
        if(picked!==undefined){b.disabled=true;if(k===item.ok)b.classList.add('right');else if(k===picked)b.classList.add('wrong');}
        options.append(b);
      });
      const nodes=[make('p',(i+1)+' / '+total,'note'),make('h3',say(item.q)),options];
      if(picked!==undefined){
        const why=make('div',undefined,'why');why.setAttribute('role','status');
        why.append(make('b',picked===item.ok?say(cheers[i%3]):t('正确答案：','Answer: ')+say(item.a[item.ok])),make('p',say(item.why)));
        nodes.push(why,button(i<total-1?t('下一题','Next question'):t('看结果','See result'),'btn strong',()=>{i++;draw();}));
      }
      card.replaceChildren(...nodes);
    }
    return draw;
  });

  on('member-files',box=>()=>{
    const items=[
      [['研究报告','Research report'],['43 页正文，附证据索引。','43 pages with an evidence index.']],
      [['六省企业名录','Company directory'],['400 份档案，可按省、产品和证据状态筛选，两到四家并排比较。','400 profiles with filters by province, product and evidence, plus side-by-side comparison.']],
      [['企业核查册','Company checklists'],['592 页，每家公司逐题列出已核和未核。','592 pages listing what is and is not verified for each company.']],
      [['工程手册','Construction guide'],['17 章全文，每条规定都能点回原始出处。','17 full chapters, with every rule linked to its source.']],
      [['执行检查单','Project checks'],['208 项，可以记录进度并导出。','208 items with progress tracking and export.']],
      [['资金测算','Cash flow calculator'],['改工期和账期，看垫资峰值在哪一周。','Change duration and payment terms to see the peak funding week.']]
    ];
    const base=$('repo-link').href+'/tree/main/';
    const study=base+'research/lisheng-eastern-canada-20261227/';
    const guide=base+'canada-construction-entry/';
    const destinations=[study.replace('/tree/','/blob/')+'REPORT.md',study+'provinces',study+'pdf',guide,guide+'data',guide+'chapters'];
    items.push([['市场统计与复算','Market data'],['统计原表、提取方法、数据校验与复核记录。','Source tables, extraction method, checks and review log.']]);
    destinations.push(base+'research/eastern-markets-20261229/');
    box.replaceChildren(...items.map(([name,text],i)=>{
      const d=make('details'),s=make('summary',say(name));
      s.append(icon('plus'));
      const url=destinations[i];
      const p=make('p',say(text));p.append(' ',outside(t('查看资料','Open files'),url));
      d.append(s,p);return d;
    }));
  });
  window.addEventListener('site-language',()=>redraws.forEach(draw=>draw()));
  window.portalSparks=sparks;
})();
