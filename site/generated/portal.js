'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const all = (s,r=document) => [...r.querySelectorAll(s)];
  const nav=$('primary'), menu=$('menu');
  const navLinks=all('a',nav).map(link=>[link,$(link.hash.slice(1))]);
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
  let records,scope='全部',matches=[],shown=0,waitingForEnter=false;
  const normalize=value=>value.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[\s’'‘\u0060，、.…/()&·_\-–—]+/g,'');
  function prepareIndex(){
    if(records||!Array.isArray(window.portalIndex))return;
    records=window.portalIndex.map(([type,title,info,url,extra,id])=>({
      type,title,info,url,code:normalize(id),key:normalize(title),index:normalize([title,info,extra,id].join(' '))
    }));
    window.portalIndex=undefined;
  }
  function hit(type,title,info,url){
    const link=make('a',undefined,'hit');link.href=url;
    const words=make('span');
    words.append(make('b',title),make('small',info));
    link.append(make('i',type),words,document.querySelector('.go .ic').cloneNode(true));
    link.onclick=()=>dialog.close();
    return link;
  }
  function nextResults(){
    const nodes=document.createDocumentFragment();
    for(const r of matches.slice(shown,shown+30))nodes.append(hit(r.type,r.title,r.info,r.url));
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
    for(const b of all('#scopes button'))b.setAttribute('aria-pressed',String(b.textContent===scope));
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
    matches=records.filter(r=>(scope==='全部'||r.type===scope)&&parts.every(q=>r.index.includes(q)));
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
    const b=make('button',name);b.type='button';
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
