'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const all = (s,r=document) => [...r.querySelectorAll(s)];
  const nav=$('primary'), menu=$('menu');
  const navLinks=all('a',nav).map(link=>[link,$(link.hash.slice(1))]).filter(item=>item[1]);
  function menuOpen(open){
    nav.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.querySelector('use').setAttribute('href',open?'#close':'#menu-icon');
  }
  menu.onclick=()=>menuOpen(!nav.classList.contains('open'));
  menu.onkeydown=e=>{
    if(nav.classList.contains('open') && e.key==='Tab' && !e.shiftKey){
      e.preventDefault();nav.querySelector('a').focus();
    }
  };
  document.addEventListener('click',e=>{if(!menu.contains(e.target))menuOpen(false);});
  document.addEventListener('focusin',e=>{if(!menu.contains(e.target)&&!nav.contains(e.target))menuOpen(false);});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && nav.classList.contains('open')){menuOpen(false);menu.focus();}
  });
  function currentSection(){
    const bottom=scrollY+innerHeight>=document.documentElement.scrollHeight-2;
    const visible=bottom?navLinks.at(-1):navLinks.filter(([,el])=>el.getBoundingClientRect().top<=115).at(-1);
    for(const item of navLinks){
      if(item===visible)item[0].setAttribute('aria-current','location');
      else item[0].removeAttribute('aria-current');
    }
  }
  let scheduled=false;
  window.addEventListener('scroll',()=>{
    if(!scheduled)requestAnimationFrame(()=>{scheduled=false;currentSection();});
    scheduled=true;
  },{passive:true});
  window.addEventListener('resize',()=>{if(innerWidth>920)menuOpen(false);currentSection();});
  currentSection();

  const slides=all('.page');
  let index=0,touch;
  function changeSlide(step){
    index=(index+step+slides.length)%slides.length;
    slides.forEach((slide,i)=>{slide.hidden=i!==index;});
    $('position').textContent=String(index+1).padStart(2,'0');
    $('position').parentElement.style.setProperty('--step',(index*100)+'%');
    const label=document.documentElement.lang==='en'?'Topic ':'专题 ';
    $('slide-status').textContent=label+(index+1)+' / '+slides.length+'　'+slides[index].querySelector('h2').innerText.replaceAll('\n',' ');
  }
  $('next').onclick=()=>changeSlide(1);
  $('previous').onclick=()=>changeSlide(-1);
  $('feature').addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    const fromSlide=event.target.closest('.page');
    changeSlide(event.key==='ArrowRight'?1:-1);
    if(fromSlide)slides[index].querySelector('a').focus({preventScroll:true});
  });
  $('feature').addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null;},{passive:true});
  $('feature').addEventListener('touchend',e=>{
    if(!touch)return;
    const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
    if(Math.abs(dx)>60 && Math.abs(dx)>Math.abs(dy)*2)changeSlide(dx<0?1:-1);
    touch=null;
  },{passive:true});
})();

'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const all = (s,r=document) => [...r.querySelectorAll(s)];
  const regionStats=JSON.parse($('regional-data').textContent);
  const regions=all('.region,.region-link');
  function regionUrl(province='',sector=''){
    const params=new URLSearchParams();
    if(province)params.set('province',province);
    if(sector)params.set('sector',sector);
    return 'site/generated/research.html#directory'+(params.size?'?'+params:'');
  }
  function shade(n,max){
    if(n===0)return '#d4dee6';
    const share=n/max;
    return share>=.8?'#123655':share>=.45?'#275c82':share>=.2?'#5486a9':share>=.15?'#73a7c7':share>=.1?'#8cb8cf':'#b1ccde';
  }
  function showDistribution(){
    const sector=$('business').value;
    const {count,groups,provinces}=regionStats[sector]||regionStats[''];
    const max=Math.max(...Object.values(provinces));
    $('sample').textContent='共 '+count+' 条记录 · '+groups+' 个经营组合';
    $('see-filter').href=regionUrl('',sector);
    for(const region of regions){
      const code=region.dataset.prov,n=provinces[code],color=shade(n,max);
      region.setAttribute('href',regionUrl(code,sector));
      if(region.classList.contains('region-link')){
        region.querySelector('b').textContent=n;
        region.style.setProperty('--width',(100*n/max)+'%');
        region.style.setProperty('--shade',color);
      }else{
        const name=document.querySelector('.region-link[data-prov="'+code+'"] strong').textContent;
        const desc=name+' · '+n+' 条分省记录';
        region.setAttribute('aria-label',desc+'，查阅名单');
        region.querySelector('title').textContent=desc;
        region.querySelector('.areaN').firstChild.data=n;
        region.querySelector('.land').setAttribute('fill',color);
        if(['ON','QC'].includes(code))region.querySelector('.areaName').setAttribute('fill',n/max>=.45?'#fff':'#102a46');
      }
    }
  }
  regions.forEach(region=>{
    function highlight(on){
      for(const counterpart of regions.filter(r=>r.dataset.prov===region.dataset.prov)){
        counterpart.classList.toggle('highlight',on);
      }
    }
    region.addEventListener('mouseenter',()=>highlight(true));
    region.addEventListener('mouseleave',()=>highlight(false));
    region.addEventListener('focus',()=>highlight(true));
    region.addEventListener('blur',()=>highlight(false));
  });
  // The first rows of each table, so a reader can judge it before downloading.
  const tables=JSON.parse($('peek-data').textContent),tabs=$('peek-tabs');
  function peek(i){
    const {title,file,total,head,rows}=tables[i],table=document.createElement('table'),top=table.createTHead().insertRow(),body=table.createTBody();
    all('button',tabs).forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    for(const name of head){const th=document.createElement('th');th.scope='col';th.textContent=name;top.append(th);}
    for(const row of rows){const tr=body.insertRow();for(const value of row)tr.insertCell().textContent=value||'—';}
    const link=document.createElement('a');link.href=file;link.download=title+'.csv';link.textContent='下载完整表格';
    $('peek-note').replaceChildren(total?'共 '+total.toLocaleString('zh-CN')+' 行、'+head.length+' 列，下面是前 '+rows.length+' 行，长文字已截短。　':'空白模板，共 '+head.length+' 列，表头如下。　',link);
    $('peek-table').replaceChildren(table);$('peek-table').scrollLeft=0;
  }
  tables.forEach((item,i)=>{const b=document.createElement('button');b.type='button';b.className='tab';b.textContent=item.title;b.onclick=()=>peek(i);tabs.append(b);});
  peek(0);
  $('business').onchange=showDistribution;
  window.addEventListener('pageshow',showDistribution);
  showDistribution();
})();

'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const all=(selector,root=document)=>[...root.querySelectorAll(selector)];
  const make=(tag,text,cls)=>{
    const el=document.createElement(tag);
    if(text!==undefined)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  };
  const dialog=$('lookup'),query=$('query'),out=$('results'),status=$('search-status');
  const categories=['全部','企业','研究','手册','检查项','来源'];
  const shortcuts=[
    ['企业','六省企业名录','按省份、业务和证据状态筛选','site/generated/research.html#directory'],
    ['研究','七类材料对照','西江河采购需求与六省产品资料','site/generated/research.html#mapping-3'],
    ['手册','焊工资格与经验认定','工程手册 · 第 10 章','site/generated/guide.html#c10'],
    ['检查项','项目执行检查单','按办理阶段和进度筛选','site/generated/guide.html#tasks'],
    ['手册','项目资金测算','报价、回款与垫资峰值','site/generated/guide.html#finance'],
    ['来源','企业调查来源索引','按网址、公司或编号检索','site/generated/research.html#sources'],
    ['来源','工程手册资料索引','按机构、主题或编号检索','site/generated/guide.html#sources']
  ];
  let records,scope='全部',matches=[],shown=0,waitingForEnter=false,terms=[];
  const normalize=value=>value.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[\s’'‘\u0060，、.…/()&·_\-–—]+/g,'');
  function prepareIndex(){
    if(records||!Array.isArray(window.portalIndex))return;
    records=window.portalIndex.map(([type,title,info,url,extra,id])=>({
      type,title,info,url,code:normalize(id),key:normalize(title),index:normalize([title,info,extra,id].join(' '))
    }));
    window.portalIndex=undefined;
  }
  // Marks matched words without touching the index text.
  function marked(tag,text,words=[]){
    const el=make(tag),lower=text.toLowerCase();let at=0;
    const spans=words.filter(Boolean).flatMap(w=>{const list=[];let i=lower.indexOf(w);while(i>-1){list.push([i,i+w.length]);i=lower.indexOf(w,i+w.length);}return list;}).sort((a,b)=>a[0]-b[0]);
    for(const [a,b] of spans){if(a<at)continue;el.append(text.slice(at,a),make('mark',text.slice(a,b)));at=b;}
    el.append(text.slice(at));return el;
  }
  function hit(type,title,info,url,found=[]){
    const link=make('a',undefined,'hit');link.href=url;
    const words=make('span');
    words.append(marked('b',title,found),marked('small',info,found));
    link.append(make('i',type),words,document.querySelector('.go .ic').cloneNode(true));
    link.onclick=()=>dialog.close();
    return link;
  }
  function nextResults(){
    const nodes=document.createDocumentFragment();
    for(const r of matches.slice(shown,shown+30))nodes.append(hit(r.type,r.title,r.info,r.url,terms));
    shown+=nodes.childElementCount;
    const more=$('load-more');
    if(more)more.remove();
    const first=nodes.firstChild;
    out.append(nodes);
    if(shown<matches.length){
      const button=make('button','显示更多结果　'+shown+' / '+matches.length);
      button.type='button';button.id='load-more';button.onclick=nextResults;
      out.append(button);
    }
    if(more&&first)first.focus();
  }
  function search(){
    for(const b of all('#scopes button')){b.setAttribute('aria-pressed',String(b.dataset.scope===scope));b.replaceChildren(b.dataset.scope);}
    out.replaceChildren();out.scrollTop=0;
    const raw=query.value.trim(),key=normalize(raw);
    if(!key){
      status.textContent='快捷入口';
      for(const item of shortcuts)if(scope==='全部'||item[0]===scope)out.append(hit(...item));
      return;
    }
    prepareIndex();
    if(!records&&document.readyState!=='complete'){
      status.textContent='正在载入本地搜索索引…';
      return;
    }
    if(!records){
      status.textContent='搜索索引尚未就绪，请稍后重试。各资料入口仍可直接打开。';
      for(const item of shortcuts)out.append(hit(...item));
      return;
    }
    const parts=raw.split(/\s+/).map(normalize).filter(Boolean);
    terms=raw.toLowerCase().split(/\s+/).filter(Boolean);
    const everything=records.filter(r=>parts.every(q=>r.index.includes(q)));
    for(const b of all('#scopes button')){const name=b.dataset.scope;b.append(make('sup',String(name==='全部'?everything.length:everything.filter(r=>r.type===name).length)));}
    matches=everything.filter(r=>scope==='全部'||r.type===scope);
    for(const r of matches)r.rank=r.code===key?0:r.key===key?1:r.key.startsWith(key)?2:r.key.includes(key)?3:4;
    matches.sort((a,b)=>a.rank-b.rank);
    shown=0;
    status.textContent='找到 '+matches.length.toLocaleString('zh-CN')+' 条结果';
    if(!matches.length){
      out.append(make('p','换一个城市、产品或编号试试。多个关键词用空格分开。','empty'));
      if(scope!=='全部'){
        const button=make('button','在全部资料中查找');button.onclick=()=>{scope='全部';search();query.focus();};
        out.append(button);
      }
      return;
    }
    nextResults();
  }
  for(const name of categories){
    const b=make('button',name);b.type='button';b.dataset.scope=name;
    b.onclick=()=>{scope=name;search();};
    $('scopes').append(b);
  }
  function open(filter='全部'){
    scope=filter;query.value='';waitingForEnter=false;search();dialog.showModal();query.focus();
    requestAnimationFrame(prepareIndex);
  }
  function finishLoading(){
    if(!dialog.open||!query.value.trim())return;
    search();
    if(waitingForEnter&&records)out.querySelector('a')?.click();
    waitingForEnter=false;
  }
  window.addEventListener('load',finishLoading,{once:true});
  for(const b of all('[data-search]'))b.onclick=()=>open(b.dataset.search||'全部');
  query.addEventListener('input',e=>{waitingForEnter=false;if(!e.isComposing)search();});
  query.addEventListener('compositionend',search);
  $('lucky').onclick=()=>{
    prepareIndex();
    const firms=(records||[]).filter(r=>r.type==='企业');
    if(!firms.length){status.textContent='搜索索引尚未就绪，请稍后再试。';return;}
    const r=firms[Math.floor(Math.random()*firms.length)];
    scope='企业';query.value=r.title;search();
    status.textContent='抽到 '+r.info.split(' · ')[0]+'，点开看档案，或再抽一家。';
  };
  window.portalSearch=word=>{open();query.value=word;search();};
  $('dismiss').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  document.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if(!dialog.open){
      const slash=e.key==='/'&&!e.metaKey&&!e.altKey&&!e.ctrlKey;
      const shortcut=e.key.toLowerCase()==='k'&&(e.ctrlKey||e.metaKey);
      if((slash||shortcut)&&!e.target.closest('input,textarea,select,[contenteditable]')){e.preventDefault();open();}
      return;
    }
    if(e.target===query && e.key==='Enter'){
      e.preventDefault();
      if(query.value.trim()&&!records){waitingForEnter=document.readyState!=='complete';return;}
      out.querySelector('a')?.click();return;
    }
    if(e.key==='Escape'&&e.target===query){e.preventDefault();dialog.close();return;}
    if(!['ArrowDown','ArrowUp'].includes(e.key))return;
    const links=all('a,button',out);
    if(!links.length)return;
    e.preventDefault();
    const i=links.indexOf(document.activeElement);
    if(e.key==='ArrowDown')links[Math.min(links.length-1,i+1)].focus();
    else if(i>0)links[i-1].focus();
    else query.focus();
  });
})();

'use strict';
// Public reference copy for the interactive sections. Written for this page, in both languages.
// Counts come from the build. Links are official entry pages already listed in the study sources.
const exploreText={
  parts:[
    {id:'M2',name:['钢矩管','Steel tubes'],amount:['79.988 吨','79.988 t'],kg:79988,
      what:['空心方管，是幕墙背后的骨架，把风压和自重传给楼板。','Hollow rectangular tube. It is the frame behind the wall and carries wind and self-weight to the floors.'],
      check:['看截面、壁厚、钢级和防腐做法。只写“方管”还不够对照。','Compare section, wall thickness, steel grade and corrosion protection. “Square tube” alone is not enough.']},
    {id:'M1',name:['热镀锌钢板件','Galvanized plates'],amount:['11.311 吨','11.311 t'],kg:11311,
      what:['固定在楼板边缘的连接板。先切割、开孔、折弯，再整体浸入熔融锌液。','Connection plates at the slab edge. They are cut, drilled and bent first, then dipped in molten zinc.'],
      check:['看板厚、孔位，以及镀锌是在成形之前还是之后。','Compare thickness, hole positions and whether galvanizing comes before or after forming.']},
    {id:'M3',name:['铝型材','Aluminium extrusions'],amount:['40.84 吨','40.84 t'],kg:40840,
      what:['从模具里挤出来的长条，做成立柱和横梁，断面上的槽口正好卡住玻璃。','Long lengths pushed through a die to form mullions and transoms. The grooves in the section hold the glass.'],
      check:['看合金牌号、T5 或 T6 状态、断面图和表面处理。','Compare alloy, T5 or T6 temper, the die drawing and the finish.']},
    {id:'M4',name:['钢化玻璃类','Tempered and laminated glass'],amount:['6,011.64 m²','6,011.64 m²'],area:6011.64,
      what:['钢化让玻璃更强，夹胶让碎片粘住不掉。两道工序各管一件事。','Tempering makes glass stronger. Laminating keeps broken pieces in place. They are two separate processes.'],
      check:['钢化和夹胶要分开核对。有其中一项，不代表同一片玻璃两项都做。','Check tempering and laminating separately. Having one does not mean the same pane has both.']},
    {id:'M5',name:['铝单板','Aluminium panels'],amount:['1,368.75 m²','1,368.75 m²'],area:1368.75,
      what:['整块实心铝板折边后喷涂，常用来遮住楼板和梁所在的一段。','Solid aluminium sheet, folded and coated. It often covers the band where floor and beam sit.'],
      check:['和中间夹芯的铝塑复合板分清楚，两者的构造和防火表现不同。','Do not mix it up with composite panel, which has a core and behaves differently in fire.']},
    {id:'M6',name:['铝合金地弹门','Floor-spring doors'],amount:['85.54 m²','85.54 m²'],area:85.54,
      what:['首层的主入口。地弹簧埋在地面里，托住门扇，推开后自己回来。','The main entrance. A floor spring under the leaf carries its weight and swings it back.'],
      check:['门体、枢轴、地弹簧和拉手要一起核。门扇重量决定用哪种地弹簧。','Check door, pivots, floor spring and handles together. Leaf weight decides which spring is needed.']},
    {id:'M7',name:['铝门窗与气窗','Windows and vents'],amount:['560.97 m²','560.97 m²'],area:560.97,
      what:['在工厂装好的整樘窗，气窗是其中能打开通风的小扇。','Complete units assembled in the factory. The vent is the small sash that opens for air.'],
      check:['看开启方向、五金、密封，以及随附配件是否算在内。','Compare opening direction, hardware, seals and whether accessories are included.']}
  ],
  products:{CW:['玻璃幕墙系统','Curtain wall systems'],M1:['热镀锌钢板件','Galvanized plates'],M2:['钢矩管','Steel tubes'],M3:['铝型材','Aluminium extrusions'],M4:['钢化或夹层玻璃','Tempered or laminated glass'],M5:['铝单板','Aluminium panels'],M6:['铝合金地弹门','Floor-spring doors'],M7:['铝门窗与气窗','Windows and vents'],W:['隔离网','Fencing mesh'],T:['站务客服亭','Service kiosks']},
  provinces:{
    ON:{capital:['多伦多','Toronto'],speak:['英语为主','Mainly English'],zone:'America/Toronto',note:['普通焊工（456A）在安省不属于强制持证职业，但承压设备、工地规则和业主要求要另外核对。','General welding (456A) is not a compulsory trade in Ontario. Pressure equipment, site rules and client requirements are checked separately.'],
      links:[[['Skilled Trades Ontario · 焊工 456A','Skilled Trades Ontario · Welder 456A'],'https://www.skilledtradesontario.ca/trade-information/welder/'],[['TSSA · 承压焊资格','TSSA · Pressure welding'],'https://www.tssa.org/welding-or-brazing-procedure-personnel-qualification'],[['安省 · 开工通知','Ontario · Notice of project'],'https://www.ontario.ca/page/file-work-notice']]},
    QC:{capital:['魁北克市','Québec City'],speak:['法语为官方语言','French is the official language'],zone:'America/Toronto',note:['先判断工作是否属于 R-20 施工行业。属于的话，工人的从业凭证和雇主登记由 CCQ 管理。','First decide whether the work falls under the R-20 construction industry. If so, the CCQ handles worker certificates and employer registration.'],
      links:[[['CCQ · 从业资格','CCQ · Occupation certificate'],'https://www.ccq.org/en/qualification-acces-industrie/certificat-competence/occupation'],[['CCQ · 承包商登记','CCQ · Employers'],'https://www.ccq.org/en/qualification-acces-industrie/demarrage-entreprise/employeurs'],[['魁省 · 投标前要求','Québec · Before you bid'],'https://www.quebec.ca/gouvernement/faire-affaire-gouvernement/preparer-marches-publics/exigences']]},
    NB:{capital:['弗雷德里克顿','Fredericton'],speak:['英语和法语均为官方语言','Officially English and French'],zone:'America/Moncton',note:['涉及人员安全的焊缝，职业安全规例另有资格要求，和省职业证是两回事。','Safety regulations set extra requirements for welds that people’s safety depends on. That is separate from the trade certificate.'],
      links:[[['新不伦瑞克 · 有经验的技工','New Brunswick · Trained tradespeople'],'https://www.gnb.ca/en/topic/education-training/apprenticeship-trades/trained-trades-people.html'],[['新不伦瑞克 · 焊工证书','New Brunswick · Welder certificate'],'https://www.gnb.ca/en/topic/laws-safety/licensing-inspections/technical-inspections/welder-certificate.html']]},
    NS:{capital:['哈利法克斯','Halifax'],speak:['英语为主','Mainly English'],zone:'America/Halifax',note:['有经验的焊工可以申请直接考资格证，要先准备工时、推荐人和翻译材料。','Experienced welders can apply to challenge the exam. Hours, references and translations come first.'],
      links:[[['新斯科舍 · 焊工条例','Nova Scotia · Welder regulations'],'https://novascotia.ca/just/Regulations/regs/atqwelder.htm'],[['新斯科舍学徒局 · 经验考生','NSAA · Trade qualifiers'],'https://www.nsapprenticeship.ca/tradespersons/trade-qualifiers-military']]},
    PE:{capital:['夏洛特敦','Charlottetown'],speak:['英语为主','Mainly English'],zone:'America/Halifax',note:['面积最小的省，档案也最少。承压焊的实操考试有单独的报考条件。','The smallest province, with the fewest profiles. The pressure welding test has its own entry conditions.'],links:[]},
    NL:{capital:['圣约翰斯','St. John’s'],speak:['英语为主','Mainly English'],zone:'America/St_Johns',note:['岛屿部分的时间比大西洋时间早半小时，约电话时最容易算错。','Island time is half an hour ahead of Atlantic time, which is easy to get wrong when booking calls.'],links:[]}
  },
  chapters:[
    ['先想清楚自己卖的是货、加工还是施工，再判断值不值得做。','Decide whether you are selling goods, fabrication or construction before judging a job.','BizPaL','https://ised-isde.canada.ca/site/bizpal/en'],
    ['从准备到收款要经过哪些阶段，哪些可以同时进行。','Which stages run from preparation to payment, and which can overlap.','Ontario','https://www.ontario.ca/page/doing-business-government-ontario'],
    ['由谁来签约，在联邦还是省里注册公司。','Who signs, and whether to incorporate federally or provincially.','Corporations Canada','https://ised-isde.canada.ca/site/corporations-canada/en/business-corporations/how-incorporate-business'],
    ['合伙约定、开户和日常记录怎么安排。','How to handle partner agreements, bank accounts and records.','Corporations Canada','https://ised-isde.canada.ca/site/corporations-canada/en/business-corporations/corporate-records-and-other-corporate-obligations'],
    ['从中国出资、承包和派人，国内这边要办哪些手续。','What has to be done in China to invest, contract or send people abroad.','商务部 MOFCOM','https://hzs.mofcom.gov.cn/zcfb/dwcbgc/art/2018/art_462021433c7547d3be1e6fdc189ec940.html'],
    ['去哪里找工程，怎么看懂招标条件。','Where to find work and how to read tender conditions.','CanadaBuys','https://canadabuys.canada.ca/en/support/searching-award-notices-and-contract-history'],
    ['合同责任怎样划分，保险和保函有什么不同。','How contracts divide responsibility, and how insurance differs from bonds.','CanadaBuys','https://canadabuys.canada.ca/en/buyer-s-portal/buyer-s-guide/plan/financial-considerations/financial-security'],
    ['谁算真正的雇主，工资要通过哪些检验。','Who counts as the real employer and which wage tests apply.','ESDC','https://www.canada.ca/en/employment-social-development/services/foreign-workers/business-legitimacy.html'],
    ['每个人的雇主手续、工签和入境怎样一步步办。','Employer steps, work permits and entry, person by person.','IRCC','https://www.canada.ca/en/immigration-refugees-citizenship/services/work-canada/permit-outside/forms-documents.html'],
    ['中国焊工的经验怎样变成可以审核的证明。','How a Chinese welder’s experience becomes evidence that can be assessed.','CWB Group','https://www.cwbgroup.org/services/certification/welder-qualification-testing'],
    ['六省加上西部两省，考试和要求各有什么不同。','How exams and requirements differ across the six provinces and two western ones.','Job Bank','https://www.jobbank.gc.ca/marketreport/requirements/23242/ca'],
    ['人到了以后，开工前还要确认什么。','What to confirm before work starts once people arrive.','Ontario','https://www.ontario.ca/page/constructor-guideline'],
    ['税号、跨境付款和两国税务怎么衔接。','How tax numbers, cross-border payments and two tax systems fit together.','CRA','https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/business-registration/business-number-program-account/need-program-accounts.html'],
    ['从图纸算到报价，先找出盈亏线在哪里。','From drawings to a price, starting with the break-even line.','Job Bank','https://www.jobbank.gc.ca/wagereport/occupation/23242'],
    ['钱什么时候出去，什么时候回来，中间差多少。','When money goes out, when it comes back and how big the gap is.','CRA','https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/corporations/corporation-payments/paying-your-balance-corporation-tax.html'],
    ['工程款、留置权和争议分别走什么程序。','How payment, liens and disputes are handled.','Ontario','https://www.ontario.ca/laws/statute/90c30'],
    ['项目收尾要交什么，哪些事项必须再核实一次。','What to hand over at the end and what must be verified again.','Corporations Canada','https://www.ised-isde.canada.ca/site/corporations-canada/en/business-corporations/policy-annual-filings-canada-business-corporations-act']
  ],
  stages:[[1,5,['立项与公司','Set up']],[6,7,['投标与合同','Bid and sign']],[8,12,['人员与现场','People and site']],[13,17,['报价与收款','Price and collect']]],
  terms:[
    ['LMIA','劳动力市场影响评估','Labour Market Impact Assessment',['雇主申请的岗位评估，说明为什么需要雇外国工人。它不是工签，工人还要另外申请。','An assessment the employer applies for, explaining why a foreign worker is needed. It is not a work permit. The worker applies for that separately.'],'ESDC','https://www.canada.ca/en/employment-social-development/services/foreign-workers/median-wage.html','people'],
    ['Red Seal','红印','Red Seal endorsement',['盖在省级职业证上的跨省认可标记，方便持证人到别的省工作。它不提供移民身份。','An endorsement on a provincial trade certificate that is recognized across provinces. It gives no immigration status.'],'Red Seal','https://red-seal.ca/eng/about/program.shtml','people'],
    ['CoQ','资格证书','Certificate of Qualification',['省级主管机构发的职业资格证，证明持证人达到该工种要求。','A provincial certificate showing that the holder meets the standard for a trade.'],'Skilled Trades Ontario','https://www.skilledtradesontario.ca/experienced-workers/trade-equivalency-assessment/','people'],
    ['NOC','国家职业分类','National Occupational Classification',['按一个人实际做的工作来分类，焊工是 72106。企业的行业分类用的是 NAICS，两套不要混。','Classifies what a person does. Welders are 72106. Businesses use NAICS, which is a different system.'],'Job Bank','https://www.jobbank.gc.ca/wagereport/occupation/23242','people'],
    ['CWB','加拿大焊接局','CWB Group',['按加拿大标准认证焊接企业、考核焊工的机构。','The body that certifies welding companies and tests welders to Canadian standards.'],'CWB Group','https://www.cwbgroup.org/services/certification/welder-qualification-testing','weld'],
    ['CSA W47.1','钢材熔焊企业认证标准','Company certification for fusion welding of steel',['认证的对象是企业，看它的工程师、焊接主管、工艺和焊工是否配齐。个人不能拿它当证书。','It certifies companies: their engineer, supervisor, procedures and welders. A person cannot hold it.'],'CWB Group','https://www.cwbgroup.org/services/certification/company-certification/csa-w471-fusion-welding-of-steel','weld'],
    ['WPS','焊接工艺规程','Welding Procedure Specification',['写明一种接头怎么焊的说明书，包括材料、位置、电流和顺序。','The recipe for a joint: material, position, current and sequence.'],'','','weld'],
    ['WPQ','焊工技能评定','Welder Performance Qualification',['证明某位焊工能按某种工艺焊出合格焊缝。换工艺或位置，可能要重新考。','Shows that a named welder can make a sound weld with a given procedure. A new process or position may need a new test.'],'','','weld'],
    ['TSSA','安省技术标准与安全局','Technical Standards and Safety Authority',['监管安省锅炉、压力容器和管道等设备，承压焊的资格也归它管。','Regulates boilers, pressure vessels and piping in Ontario, including pressure welding.'],'TSSA','https://www.tssa.org/welding-or-brazing-procedure-personnel-qualification','weld'],
    ['CCQ','魁北克建筑委员会','Commission de la construction du Québec',['管理魁省 R-20 施工行业的从业凭证、雇主登记和集体协议。','Runs worker certificates, employer registration and labour agreements in Québec’s R-20 construction industry.'],'CCQ','https://www.ccq.org/en/loi-r20/etre-employeur/regles','site'],
    ['RBQ','魁北克建筑管理局','Régie du bâtiment du Québec',['给魁省承包商发执照的机构。执照按工程类别分，做哪一类就要有哪一类。','Licenses contractors in Québec. Licences are divided by type of work, and each type needs its own category.'],'CCQ','https://www.ccq.org/en/qualification-acces-industrie/demarrage-entreprise/employeurs','site'],
    ['WSIB','安省工伤保险局','Workplace Safety and Insurance Board',['负责安省工伤保险。施工前，发包人常要看承包商的清偿证明。','Handles workplace injury insurance in Ontario. Clients often ask contractors for a clearance certificate first.'],'WSIB','https://www.wsib.ca/en/operational-policy-manual/clearance-certificate-construction','site'],
    ['Constructor','施工牵头人','Constructor',['安省法规里对整个工地安全负责的一方，不一定就是名义上的总包。','The party responsible for safety across a whole Ontario site. It is not always the one called general contractor.'],'Ontario','https://www.ontario.ca/page/constructor-guideline','site'],
    ['Lien','留置权','Construction lien',['干了活没收到钱时，可以依法在工程或土地上主张的权利。期限很短，错过就没有了。','A legal claim on the property when work is unpaid. Deadlines are short and cannot be recovered once missed.'],'Ontario','https://www.ontario.ca/laws/statute/90c30','money'],
    ['Holdback','法定留款','Statutory holdback',['付款时依法先扣住的一小部分，等留置权期限过后再放。报价时要当成晚到的钱来算。','A small share of each payment held back by law until lien deadlines pass. Plan for it as money that arrives late.'],'Ontario','https://www.ontario.ca/laws/statute/90c30','money'],
    ['Bond','保函','Surety bond',['保证机构替承包商作出的担保。承包商违约时它先赔，之后会向承包商追偿。','A guarantee from a surety. It pays if the contractor defaults, then recovers the money from the contractor.'],'CanadaBuys','https://canadabuys.canada.ca/en/buyer-s-portal/buyer-s-guide/plan/financial-considerations/financial-security','money'],
    ['R105','非居民服务费预扣','Regulation 105 withholding',['付给非居民在加拿大提供服务的费用，付款方通常要先扣一部分交给税局。符合条件可以申请减免。','Payers usually withhold part of fees paid to non-residents for services in Canada. A waiver may be available.'],'CRA','https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/payroll/payroll-deductions-contributions/non-resident-deductions/applying-a-waiver-a-reduction-withholding.html','money'],
    ['Curtain wall','幕墙','Curtain wall',['挂在主体结构外面的围护墙，只承受自重和风，不替楼板受力。','An outer wall hung from the structure. It carries its own weight and wind, not the floors.'],'','','build'],
    ['HSS','空心结构钢管','Hollow structural section',['加拿大图纸上对方管、矩管和圆管的统称。','The Canadian drawing term for square, rectangular and round structural tube.'],'','','build'],
    ['T5 / T6','铝材热处理状态','Aluminium tempers',['T5 是挤压冷却后人工时效，T6 是固溶处理后人工时效。同一合金，T6 的强度通常更高。','T5 is cooled from extrusion then aged. T6 is solution treated then aged. For the same alloy, T6 is usually stronger.'],'','','build'],
    ['IGU','中空玻璃','Insulating glass unit',['两片或三片玻璃隔开一层气体并封边，主要用来保温。它不等于夹胶玻璃。','Two or three panes sealed around a gas gap, mainly for insulation. It is not the same as laminated glass.'],'','','build']
  ],
  termGroups:{people:['人员','People'],weld:['焊接','Welding'],site:['工地','Site'],money:['合同与钱','Money'],build:['材料与构造','Building']},
  quiz:[
    {q:['一片 1.5 m × 3 m 的 6+6 夹胶玻璃，大约有多重？','Roughly how heavy is a 1.5 m × 3 m pane of 6+6 laminated glass?'],a:[['35 kg','35 kg'],['135 kg','135 kg'],['350 kg','350 kg']],ok:1,
      why:['玻璃每毫米厚约 2.5 kg/m²。4.5 m² × 12 mm × 2.5 = 135 kg，一个人别逞强。','Glass weighs about 2.5 kg/m² per millimetre. 4.5 m² × 12 mm × 2.5 = 135 kg. Not a one-person lift.']},
    {q:['招标公示写“第一推荐”，是不是已经成交？','A notice says “ranked first”. Has the contract been awarded?'],a:[['已经成交','Yes, it is awarded'],['还没有，要等成交或中标结果','Not yet. Wait for the award'],['看公司规模','Depends on company size']],ok:1,
      why:['推荐只是评审排序。本站把“成交”和“推荐”分开写，就是这个原因。','A ranking is only the evaluation result. That is why this site lists awards and rankings separately.']},
    {q:['拿到 Red Seal 红印，能代替工签吗？','Does a Red Seal endorsement replace a work permit?'],a:[['能','Yes'],['只在安省能','Only in Ontario'],['不能','No']],ok:2,
      why:['红印说明你会这门手艺，工签说明你可以在加拿大工作。两件事，两个部门。','The Red Seal says you know the trade. A work permit says you may work in Canada. Two questions, two offices.']},
    {q:['铝型材标着“6063-T6”，T6 说的是什么？','An extrusion is marked 6063-T6. What does T6 mean?'],a:[['壁厚 6 mm','6 mm wall thickness'],['热处理状态','Heat treatment'],['第六号模具','Die number six']],ok:1,
      why:['6063 是合金牌号，T6 表示固溶处理加人工时效。壁厚要另外写。','6063 is the alloy. T6 means solution treated and artificially aged. Wall thickness is stated separately.']},
    {q:['哪种玻璃碎了以后，碎片会粘在一起？','Which glass keeps its pieces together after breaking?'],a:[['钢化玻璃','Tempered glass'],['中空玻璃','Insulating glass'],['夹胶玻璃','Laminated glass']],ok:2,
      why:['夹胶玻璃中间有胶片。钢化玻璃碎成小颗粒，中空玻璃的强项是保温。','Laminated glass has an interlayer. Tempered glass breaks into small pieces, and insulating glass is for warmth.']},
    {q:['CSA W47.1 认证的是谁？','Who is certified under CSA W47.1?'],a:[['焊工个人','The individual welder'],['焊接企业','The welding company'],['焊条','The electrode']],ok:1,
      why:['它认证的是企业体系。焊工个人另有资格考试。','It certifies the company’s system. Individual welders take a separate test.']}
  ]
};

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
  const listLink=(province,tag)=>'site/generated/research.html#directory?'+new URLSearchParams({...(province&&{province}),product:tag,level:'2'});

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
  const localTime=(zone,date=new Date())=>[{weekday:'short'},{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}].map(o=>new Intl.DateTimeFormat(t('zh-CN','en-GB'),{timeZone:zone,...o}).format(date)).join(' ');
  function offset(zone,date=new Date()){
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date).map(p=>[p.type,p.value]));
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
    const range=make('section');range.append(make('h4',t('这些产品能找到几家','Who lists each product')));
    const rowsBox=make('div',undefined,'coverage'),max=Math.max(1,...Object.values(data.matrix).map(m=>m[p][0]+m[p][1]));
    for(const [tag,m] of Object.entries(data.matrix)){
      const [same,part]=m[p],isPart=exploreText.parts.some(x=>x.id===tag),label=say(exploreText.products[tag]);
      const row=members?make('a',undefined,'cover-row'):isPart?button(undefined,'cover-row',()=>window.portalPart?.(tag,true)):make('div',undefined,'cover-row');
      if(members)row.href=listLink(p,tag);
      row.setAttribute('aria-label',label+t('，同类 '+same+' 份，部分相关 '+part+' 份',', '+same+' similar, '+part+' partly related'));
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
    else{const a=make('a',t('打开该省 '+n+' 份档案','Open '+n+' profiles'),'step-link');a.href='site/generated/research.html#directory?province='+p;go.append(a);}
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

  // Phone times: one shared instant, read in four time zones.
  on('clock-rows',rows=>{
    const zones=[['Asia/Shanghai',['成都','Chengdu']],['America/Toronto',['多伦多、蒙特利尔','Toronto, Montréal']],['America/Halifax',['哈利法克斯、蒙克顿、夏洛特敦','Halifax, Moncton, Charlottetown']],['America/St_Johns',['圣约翰斯','St. John’s']]];
    const slider=$('clock-slider');
    const shift=offset('Asia/Shanghai'),now=new Date();
    const midnight=Math.floor((now/60000+shift)/1440)*1440-shift;
    slider.value=Math.round((now/60000-midnight)/15)*15%1440;
    const minuteOf=(zone,at)=>(((at+offset(zone,new Date(at*60000)))%1440)+1440)%1440;
    const kind=m=>m>=540&&m<1080?'work':m>=480&&m<1320?'awake':'sleep';
    const words={work:['上班时间','Working hours'],awake:['还醒着','Awake'],sleep:['多半在睡觉','Probably asleep']};
    function draw(){
      const at=midnight+Number(slider.value);
      rows.replaceChildren(...zones.map(([zone,name])=>{
        const row=make('div',undefined,'clock-row'),state=kind(minuteOf(zone,at)),strip=make('span',undefined,'strip');
        for(let i=0;i<48;i++){const cell=make('i');cell.className=kind(minuteOf(zone,midnight+i*30));strip.append(cell);}
        strip.style.setProperty('--at',Number(slider.value)/1440*100+'%');strip.setAttribute('aria-hidden','true');
        row.append(make('b',say(name)),make('time',localTime(zone,new Date(at*60000))),strip,make('span',say(words[state]),'state '+state));return row;
      }));
      slider.setAttribute('aria-valuetext',zones.map(([zone,name])=>say(name)+' '+localTime(zone,new Date(at*60000))).join(t('，',', ')));
      const good=[];
      for(let m=0;m<1440;m+=30){const ok=zones.slice(0,2).every(([z])=>kind(minuteOf(z,midnight+m))!=='sleep');if(ok){if(good.length&&good.at(-1)[1]===m)good.at(-1)[1]=m+30;else good.push([m,m+30]);}}
      const clock=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
      const inBoth=zones.slice(0,2).every(([z])=>kind(minuteOf(z,at))!=='sleep'),allUp=zones.every(([z])=>kind(minuteOf(z,at))!=='sleep');
      $('clock-advice').textContent=(allUp?t('这个点四地都醒着，可以打。','Everyone is awake. Go ahead and call.'):inBoth?t('成都和多伦多都醒着，再往东的朋友可能睡了。','Chengdu and Toronto are awake. Friends further east may not be.'):t('这个点总有一边在睡觉，先发消息吧。','Someone is asleep at this hour. Send a message instead.'))+t('',' ')+
        t('今天成都和多伦多都在 8 点到 22 点之间的时段：','Today both Chengdu and Toronto are between 08:00 and 22:00 during ')+good.map(([a,b])=>clock(a)+'–'+clock(b)).join(t('，',' and '))+t('（成都时间）。',' (Chengdu time).');
    }
    slider.oninput=draw;
    $('clock-now').onclick=()=>{slider.value=Math.round((Date.now()/60000-midnight)/15)*15%1440;draw();slider.focus({preventScroll:true});};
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
    let groups=new Map();
    // One frame that fits both the closed and the fully open wall.
    const frame=[];
    for(const b of boxes)for(const open of [0,1.32])for(const x of [b.x,b.x+b.w])for(const z of [b.z,b.z+b.h])for(const y of [b.y,b.y+b.d])frame.push(at(x,y+b.layer*open,z));
    const [left,top_]=[0,1].map(k=>Math.min(...frame.map(p=>p[k]))-8),[right,bottom]=[0,1].map(k=>Math.max(...frame.map(p=>p[k]))+8);
    drawing.setAttribute('viewBox',[left,top_,right-left,bottom-top_].map(Math.round).join(' '));
    function paint(){
      const open=Number(slider.value)/100*1.32;
      drawing.replaceChildren();groups=new Map();
      const deep=5.1*open+.7;
      for(const [x,z] of [[0,0],[9,0],[0,7.35],[9,7.35]]){const a=at(x,-.1,z),b=at(x,deep,z);drawing.append(svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],class:'axis'}));}
      const layers=[...new Set(boxes.map(b=>b.layer))].sort((a,b)=>a-b);
      for(const layer of layers)for(const id of [...new Set(boxes.filter(b=>b.layer===layer).map(b=>b.id))]){
        const g=svg('g',{class:'part '+(id||'floor')});
        for(const b of boxes.filter(v=>v.layer===layer&&v.id===id).sort((p,q)=>p.y-q.y||p.x-q.x||p.z-q.z)){
          const y0=b.y+layer*open,y1=y0+b.d,x1=b.x+b.w,z1=b.z+b.h;
          const face=(cls,...pts)=>g.append(svg('polygon',{points:pts.map(p=>at(...p).map(v=>v.toFixed(1)).join(',')).join(' '),class:cls+' '+b.cls}));
          face('side',[x1,y0,b.z],[x1,y1,b.z],[x1,y1,z1],[x1,y0,z1]);
          face('top',[b.x,y0,z1],[x1,y0,z1],[x1,y1,z1],[b.x,y1,z1]);
          face('front',[b.x,y1,b.z],[x1,y1,b.z],[x1,y1,z1],[b.x,y1,z1]);
        }
        if(id){g.addEventListener('click',()=>choose(id));const title=svg('title');title.textContent=say(parts.find(p=>p.id===id).name);g.prepend(title);groups.set(id,g);}
        drawing.append(g);
      }
      mark();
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
        row.setAttribute('aria-label',place(p)+t('，同类 '+same+' 份，部分相关 '+rest+' 份',', '+same+' similar, '+rest+' partly related'));
        const track=make('span',undefined,'stack'),a=make('i'),b=make('i');a.style.width=100*same/max+'%';b.style.width=100*rest/max+'%';track.append(a,b);
        row.append(make('span',place(p)),track,make('b',String(same)));bars.append(row);
      }
      const i=order.indexOf(chosen),step=(d,label,name)=>{const b=button(undefined,'round',()=>choose(order[(i+d+order.length)%order.length],true));b.setAttribute('aria-label',label);b.append(icon(name));return b;};
      const foot=make('div',undefined,'part-foot');foot.append(step(-1,t('上一层','Previous part'),'prev'),make('span',(i+1)+' / '+order.length),step(1,t('下一层','Next part'),'next-icon'));
      if(members){const a=make('a',t('查阅同类档案','Open matching profiles'),'step-link');a.href=listLink('',chosen);foot.append(a);}
      $('part-panel').replaceChildren(make('h3',say(part.name)),make('p',say(part.what)),head,make('h4',t('对照供应商时','When comparing suppliers')),make('p',say(part.check)),make('h4',t('六省有同类产品资料的档案','Profiles with similar products, by province')),bars,make('p',t('白色是同类，灰色是部分相关。点省名看该省情况。','White means similar, grey means partly related. Select a province for details.'),'note'),foot);
    }
    function choose(id,keepFocus){
      chosen=id;mark();panel();
      all('#part-buttons button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.part===id)));
      const chip=$('part-buttons').querySelector('[data-part="'+id+'"]');
      if(chip){const box=$('part-buttons');box.scrollTo({left:chip.offsetLeft-box.clientWidth/2+chip.offsetWidth/2,behavior:still()?'instant':'smooth'});}
      if(keepFocus)$('part-panel').querySelector('.round:last-of-type')?.focus({preventScroll:true});
    }
    window.portalPart=(id,scroll)=>{if(!parts.some(p=>p.id===id))return;choose(id);if(scroll)$('facade').scrollIntoView();};
    slider.oninput=paint;
    let play=0;
    $('facade-toggle').onclick=()=>{
      const from=Number(slider.value),to=from>50?0:100;cancelAnimationFrame(play);
      if(still()){slider.value=to;paint();return label();}
      const start=performance.now(),run=now=>{const k=Math.min(1,(now-start)/900),e=1-(1-k)**3;slider.value=from+(to-from)*e;paint();if(k<1)play=requestAnimationFrame(run);else label();};
      play=requestAnimationFrame(run);
    };
    const label=()=>{$('facade-toggle').textContent=Number(slider.value)>50?t('合起来','Put together'):t('拆开看','Pull apart');};
    slider.addEventListener('change',label);
    return ()=>{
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
      if(members){const a=make('a',t('阅读这一章','Read this chapter'),'step-link');a.href='site/generated/guide.html#c'+number;const b=make('a',t('打开检查项','Open the checks'),'step-link');b.href='site/generated/guide.html#tasks-'+number;refs.append(a,b);}
      $('chapter-panel').replaceChildren(...body);
    }
    columns.addEventListener('keydown',e=>{
      const go={ArrowLeft:-1,ArrowRight:1}[e.key];if(!go)return;
      e.preventDefault();show((index+go+17)%17,true);
    });
    window.portalChapter=i=>{show(i);$('journey').scrollIntoView();};
    return ()=>{
      columns.replaceChildren(...exploreText.stages.map(([a,b,pair])=>{
        const g=make('div',undefined,'stage');g.style.setProperty('--n',b-a+1);
        const set=make('div');
        for(let i=a-1;i<b;i++){
          const c=button(undefined,'column',()=>show(i)),bar=make('i');bar.style.height=100*data.checks[i]/max+'%';
          c.setAttribute('aria-label',t('第 '+(i+1)+' 章，','Chapter '+(i+1)+', ')+data.checks[i]+t(' 个检查项',' checks'));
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
    function show(code){
      current=code;const [abbr,zh,en,text,label,url]=exploreText.terms.find(x=>x[0]===code);
      all('button',list).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.term===code)));
      const nodes=[make('h3',abbr),make('p',t(zh+'，'+en,en),'note'),make('p',say(text))];
      if(url){const p=make('p',undefined,'refs');p.append(outside(label,url));nodes.push(p);}
      if(members){const p=make('p',undefined,'refs');p.append(button(t('在全站搜索','Search this site'),'step-link',()=>window.portalSearch?.(abbr==='Lien'?'留置':abbr==='Bond'?'保函':abbr==='Constructor'?'constructor':abbr.split(' / ')[0])));nodes.push(p);}
      $('term-panel').replaceChildren(...nodes);
    }
    function fill(){
      const key=plain(word),inName=x=>plain(x.slice(0,3).join(' ')).includes(key);
      const found=exploreText.terms.filter(x=>(!group||x[6]===group)&&plain(x.slice(0,4).flat().join(' ')).includes(key)).sort((a,b)=>inName(b)-inName(a));
      list.replaceChildren(...found.map(x=>{const b=button(undefined,'term',()=>show(x[0]));b.dataset.term=x[0];b.append(make('b',x[0]),make('span',t(x[1],x[2])));return b;}));
      if(!found.length)list.append(make('p',t('这里没有这个词。换个写法，或清空搜索再看。','No such term here. Try another spelling or clear the search.'),'note'));
      if(found.length)show(found.some(x=>x[0]===current)?current:found[0][0]);
      all('#term-groups button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.group===group)));
    }
    input.oninput=()=>{word=input.value.trim();fill();};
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
        const line=right===total?t('满分。可以戴上焊帽了。','Full marks. Put the welding helmet on.'):right>=4?t('底子不错，剩下的看一遍解释就记住了。','A good base. One look at the explanations will fix the rest.'):t('没关系，这些本来就容易混。翻翻上面的术语，再来一次。','No problem, these are easy to mix up. Look through the terms and try again.');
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
    box.replaceChildren(...items.map(([name,text])=>{const d=make('details'),s=make('summary',say(name));s.append(icon('plus'));d.append(s,make('p',say(text)));return d;}));
  });
  window.addEventListener('site-language',()=>redraws.forEach(draw=>draw()));
  window.portalSparks=sparks;
})();
