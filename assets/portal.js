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
  const $=id=>document.getElementById(id);
  const all=(s,r=document)=>[...r.querySelectorAll(s)];
  const stats=JSON.parse($('regional-data').textContent);
  const sectors=all('#business option').slice(1);
  const bars=all('.region-link');
  const regions=all('.region,.region-link');
  const names=Object.fromEntries(bars.map(b=>[b.dataset.prov,[b.querySelector('strong').textContent,b.dataset.english]]));
  const words=all('[data-en]').map(node=>[node,Array.from(node.childNodes),node.dataset.en]);
  const labels=all('[data-label]').map(node=>[node,node.getAttribute('aria-label'),node.dataset.label]);
  const zhTitle=document.title;
  let en=new URLSearchParams(location.search).get('lang')==='en';
  let selected='';
  const t=(zh,english)=>en?english:zh;
  const name=key=>t(...names[key]);
  function showMix(){
    $('mix').hidden=!selected;
    if(!selected)return;
    const n=stats[''].provinces[selected];
    $('mix-name').textContent=name(selected)+t(' · '+n+' 条记录的业务构成',' · Sector mix across '+n+' profiles');
    const details=$('breakdown');details.replaceChildren();
    for(const option of sectors){
      const count=stats[option.value].provinces[selected];
      const row=document.createElement('button');
      row.type='button';row.setAttribute('aria-pressed',String(option.selected));
      const title=document.createElement('span'),number=document.createElement('b');
      title.textContent=option.textContent;number.textContent=count;
      row.append(title,number);
      row.onclick=()=>{
        $('business').value=option.selected?'':option.value;
        update();
        const current=sectors.indexOf(option);
        $('breakdown').children[current].focus({preventScroll:true});
      };
      details.append(row);
    }
  }
  function update(){
    const sector=$('business').value;
    const {count,groups,provinces}=stats[sector];
    $('sample').textContent=t('共 '+count+' 条记录 · '+groups+' 个经营组合',count+' profiles · '+groups+' business groups');
    $('reset-map').hidden=!selected&&!sector;
    const max=Math.max(...Object.values(provinces));
    for(const el of regions){
      const p=el.dataset.prov,n=provinces[p],ratio=n/max;
      const color=!n?'#d4dee6':ratio>=.8?'#123655':ratio>=.45?'#275c82':ratio>=.2?'#5486a9':ratio>=.15?'#73a7c7':ratio>=.1?'#8cb8cf':'#b1ccde';
      const desc=name(p)+t(' · '+n+' 条分省记录，查看业务构成',' · '+n+' profiles, view sector mix');
      el.setAttribute('aria-expanded',String(p===selected));
      el.setAttribute('aria-label',desc);
      if(el.classList.contains('region-link')){
        el.querySelector('strong').textContent=name(p);
        el.querySelector('b').textContent=n;
        el.style.setProperty('--width',100*ratio+'%');
        el.style.setProperty('--shade',color);
      }else{
        el.querySelector('.land').setAttribute('fill',color);
        el.querySelector('title').textContent=desc;
        const text=el.querySelector('.areaName');
        text.firstChild.data=en?({NL:'NL',PE:'PEI',NB:'New Brunswick',NS:'Nova Scotia'}[p]||name(p)):name(p);
        el.querySelector('.areaN').firstChild.data=n;
        el.querySelector('.areaP').textContent=en?'':'　'+p;
        if(['ON','QC'].includes(p))text.setAttribute('fill',ratio>=.45?'#fff':'#102a46');
      }
    }
    showMix();
  }
  const match=p=>bars.find(b=>b.dataset.prov===p);
  function highlight(p,on){
    for(const el of regions)if(el.dataset.prov===p)el.classList.toggle('highlight',on);
  }
  for(const el of regions){
    const p=el.dataset.prov;
    el.setAttribute('aria-controls','mix');
    el.onmouseenter=()=>highlight(p,true);
    el.onmouseleave=()=>highlight(p,false);
    el.onfocus=()=>highlight(p,true);
    el.onblur=()=>highlight(p,false);
    el.onclick=e=>{
      e.preventDefault();
      selected=selected===p?'':p;
      update();
      if(selected){
        const box=$('mix').getBoundingClientRect();
        if(box.bottom>innerHeight-14)$('mix').scrollIntoView({block:'nearest'});
      }
    };
    if(el.classList.contains('region'))el.onkeydown=e=>{
      if(e.key===' '||e.key==='Enter'){e.preventDefault();el.onclick(e);}
    };
  }
  $('business').onchange=update;
  $('close-mix').onclick=()=>{
    const target=match(selected);selected='';update();target?.focus();
  };
  $('reset-map').onclick=()=>{
    $('business').value='';selected='';update();$('business').focus({preventScroll:true});
  };
  function language(){
    document.documentElement.lang=en?'en':'zh-Hans';
    document.title=t(zhTitle,'China–Canada Metal Research · Eastern Canada');
    for(const [node,zh,english] of words){
      if(en)node.textContent=english;else node.replaceChildren(...zh);
    }
    for(const [node,zh,english] of labels)node.setAttribute('aria-label',t(zh,english));
    $('feature').setAttribute('aria-roledescription',t('轮播','carousel'));
    for(const link of all('[data-company]')){
      const href=link.getAttribute('href');
      const page=location.protocol==='file:'?'company/index.html':'company/';
      link.setAttribute('href',page+(en?'?lang=en':'')+link.hash);
    }
    update();
  }
  $('lang').onclick=()=>{en=!en;language();};
  language();
  addEventListener('pageshow',update);
})();
