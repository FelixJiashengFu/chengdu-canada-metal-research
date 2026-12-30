'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const all=(s,r=document)=>[...r.querySelectorAll(s)];
  const stats=JSON.parse($('regional-data').textContent);
  const sectors=all('#business option').slice(1);
  const bars=all('.region-link');
  const regions=all('.region,.region-link');
  const names=Object.fromEntries(bars.map(b=>[b.dataset.prov,[b.querySelector('strong').textContent,b.dataset.english]]));
  const words=all('[data-en]').map(node=>[node,node.hasAttribute('data-zh-en')?[document.createTextNode(node.dataset.zhEn)]:Array.from(node.childNodes),node.dataset.en]);
  const labels=all('[data-label]').map(node=>[node,node.dataset.zhLabel||node.getAttribute('aria-label'),node.dataset.label]);
  const zhTitle='中加金属研究 · 国内工程项目与加拿大东部六省市场';
  const live=document.body.hasAttribute('data-live');
  const initialEn=document.documentElement.lang==='en';
  const requested=new URLSearchParams(location.search).get('lang');
  let en=requested ? requested==='en':initialEn;
  let selected='';
  const t=(zh,english)=>en?english:zh;
  const name=key=>t(...names[key]);
  function showMix(){
    $('mix').hidden=!selected;
    window.portalDetail?.(selected);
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
      el.setAttribute('aria-description',desc);
      if(el.classList.contains('region-link')){
        el.removeAttribute('aria-label');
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
        el.removeAttribute('aria-label');
        el.querySelector('title').textContent=[text.firstChild.data,n,en?'':p].join(' ').trim();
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
    document.title=t(zhTitle,'China–Canada Metal Research · Projects in China and Eastern Canada');
    if(live){
      const canonical=document.querySelector('link[rel="canonical"]');
      canonical.href=document.querySelector('link[hreflang="'+t('zh-Hans','en')+'"]').href;
      document.querySelector('meta[property="og:url"]').content=canonical.href;
      document.querySelector('meta[property="og:title"]').content=document.title;
    }
    for(const [node,zh,english] of words){
      if(en)node.textContent=english;else node.replaceChildren(...zh);
    }
    for(const [node,zh,english] of labels)node.setAttribute('aria-label',t(zh,english));
    $('feature').setAttribute('aria-roledescription',t('轮播','carousel'));
    for(const link of all('[data-company]')){
      const page=location.protocol==='file:'?'company/index.html':'company/';
      const href=live ? (location.protocol==='file:'?(initialEn?'../':'')+(en?'en/index.html':'index.html'):(en?'/en/':'/'))
                     :page+(en?'?lang=en':'');
      link.setAttribute('href',href+link.hash);
    }
    for(const link of all('[data-brief]')){
      const prefix=live?(location.protocol==='file:'?(initialEn?'../':''):'/'):'';
      link.href=prefix+(live && en?'en/':'')+(en&&!live?'market-brief-en.html':'market-brief.html')+link.hash;
    }
    update();
    window.dispatchEvent(new Event('site-language'));
  }
  $('lang').onclick=()=>{
    en=!en;language();
    const next=new URL(location.href);
    if(live&&location.protocol!=='file:'){
      next.pathname=en?'/en/research.html':'/research.html';next.searchParams.delete('lang');
    }else if(en!==initialEn)next.searchParams.set('lang',en?'en':'zh');else next.searchParams.delete('lang');
    try{history.replaceState(null,'',next);}catch{ /* Local file viewers may block address updates. */ }
  };
  // Other sections can point at a province or a sector on the map.
  window.portalProvince=p=>{selected=p;update();$('mix').scrollIntoView({block:'center'});};
  window.portalSector=key=>{$('business').value=key;update();$('provinces').scrollIntoView();};
  language();
  addEventListener('pageshow',event=>{if(event.persisted)update();});
})();
