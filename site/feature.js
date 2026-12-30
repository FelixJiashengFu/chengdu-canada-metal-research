'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const all = (s,r=document) => [...r.querySelectorAll(s)];
  const nav=$('primary'), menu=$('menu'), header=nav.closest('header');
  const links=all('a',nav);
  const sections=links.map(link=>[link,$(link.hash.slice(1))]);
  const compact=matchMedia('(max-width: 58.75em)');
  function menuOpen(open){
    if(nav.classList.contains('open')===open)return;
    nav.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.querySelector('use').setAttribute('href',open?'#close':'#menu-icon');
  }
  menu.onclick=()=>menuOpen(!nav.classList.contains('open'));
  compact.addEventListener('change',()=>menuOpen(false));
  document.addEventListener('click',e=>{if(!menu.contains(e.target))menuOpen(false);});
  document.addEventListener('focusin',e=>{if(!menu.contains(e.target)&&!nav.contains(e.target))menuOpen(false);});
  document.addEventListener('keydown',e=>{
    if(!nav.classList.contains('open'))return;
    if(e.key==='Escape'){menuOpen(false);menu.focus();}
    if(e.key!=='Tab')return;
    if(e.target===menu&&!e.shiftKey){
      e.preventDefault();links[0].focus();
    }else if(e.target===links[0]&&e.shiftKey){
      e.preventDefault();menu.focus();
    }else if(e.target===links.at(-1)&&!e.shiftKey){
      // The tools follow the nav in the DOM. Resume tabbing after the toggle.
      menuOpen(false);menu.focus();
    }
  });
  // Lazy project rows can move the destination during a native anchor scroll.
  // Follow that shift only until the reader takes control again.
  let destination;
  function follow(target,behavior='auto'){
    destination={target,top:target.offsetTop,behavior};
  }
  const linkedSection=()=>sections.find(([link])=>link.hash===location.hash)?.[1];
  const initial=linkedSection();
  if(initial)follow(initial);
  for(const type of ['wheel','touchstart','pointerdown','keydown']){
    window.addEventListener(type,()=>{destination=null;},{passive:true});
  }
  if('ResizeObserver' in window){
    new ResizeObserver(()=>{
      if(destination&&destination.target.matches(':target')&&destination.target.offsetTop!==destination.top){
        const {target,behavior}=destination;
        destination.top=target.offsetTop;
        target.scrollIntoView({block:'start',behavior});
      }
      schedule();
    }).observe($('main'));
  }
  // Measure before translation. Do not pull a reader partway down a section back to its start.
  $('lang')?.addEventListener('click',()=>{
    const target=linkedSection();
    const edge=Math.max(0,header.getBoundingClientRect().bottom);
    if(target && Math.abs(target.getBoundingClientRect().top-edge)<2)follow(target,'instant');
  },{capture:true});
  for(const [link,target] of sections){
    link.addEventListener('click',event=>{
      if(event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      menuOpen(false);
      target.tabIndex=-1;
      target.focus({preventScroll:true});
      follow(target);
    });
  }
  let active=nav.querySelector('[aria-current]');
  function currentSection(){
    const bottom=scrollY+innerHeight>=document.documentElement.scrollHeight-3;
    const edge=header.offsetHeight+12;
    const visible=bottom?links.at(-1):sections.findLast(([,el])=>el.getBoundingClientRect().top<=edge)?.[0];
    header.classList.toggle('solid',scrollY>24);
    if(visible===active)return;
    active?.removeAttribute('aria-current');
    visible?.setAttribute('aria-current','location');
    active=visible;
  }
  let scheduled=false;
  function schedule(){
    if(!scheduled)requestAnimationFrame(()=>{scheduled=false;currentSection();});
    scheduled=true;
  }
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  window.addEventListener('site-language',schedule);
  schedule();

  const slides=all('.page');
  let index=0,touch;
  const picks=all('.topic-list button');
  picks.forEach((b,i)=>{b.onclick=()=>changeSlide(i-index);});
  function changeSlide(step){
    index=(index+step+slides.length)%slides.length;
    slides.forEach((slide,i)=>{slide.hidden=i!==index;});
    picks.forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)));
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
    if(event.target.closest('.topic-list'))picks[index].focus({preventScroll:true});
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
