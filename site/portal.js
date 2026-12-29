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
    return 'research/index.html#directory'+(params.size?'?'+params:'');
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
        region.removeAttribute('aria-label');
        region.setAttribute('aria-description',desc+'，查阅名单');
        region.querySelector('title').textContent=name+' '+n+' '+code;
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
    const preview=$('peek-table');
    // Only switching tables can leave a horizontal scroll position to reset.
    if(preview.firstElementChild)preview.scrollLeft=0;
    preview.replaceChildren(table);
  }
  tables.forEach((item,i)=>{const b=document.createElement('button');b.type='button';b.className='tab';b.textContent=item.title;b.onclick=()=>peek(i);tabs.append(b);});
  peek(0);
  $('business').onchange=showDistribution;
  window.addEventListener('pageshow',event=>{if(event.persisted)showDistribution();});
  showDistribution();
})();
