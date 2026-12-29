'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const all = (s,r=document) => [...r.querySelectorAll(s)];
  const nav=$('primary'), menu=$('menu');
  const navLinks=all('a',nav).map(link=>[link,$(link.hash.slice(1))]).filter(item=>item[1]);
  function menuOpen(open){
    if(nav.classList.contains('open')===open)return;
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
    if(!nav.classList.contains('open'))return;
    if(e.key==='Tab'&&e.shiftKey&&e.target===navLinks[0][0]){
      e.preventDefault();menu.focus();
    }
    if(e.key==='Escape'){menuOpen(false);menu.focus();}
  });
  let active;
  function currentSection(){
    const bottom=scrollY+innerHeight>=document.documentElement.scrollHeight-2;
    const visible=bottom?navLinks.at(-1):navLinks.findLast(([,el])=>el.getBoundingClientRect().top<=115);
    if(visible===active)return;
    active=visible;
    for(const item of navLinks){
      if(item===visible)item[0].setAttribute('aria-current','location');
      else item[0].removeAttribute('aria-current');
    }
  }
  let scheduled=false;
  function schedule(){
    if(!scheduled)requestAnimationFrame(()=>{scheduled=false;currentSection();});
    scheduled=true;
  }
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',()=>{if(innerWidth>920)menuOpen(false);schedule();});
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
