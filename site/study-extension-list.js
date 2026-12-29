// The directory list describes itself: what the current filter contains, and a way through it file by file.
function drawMix(){
 const box=el('list-mix');if(!box||!shown)return;
 el('bundle-export').disabled=!requiredProducts.length||!shown.length;
 const counts=keys.map(k=>[k,0,0]),places=new Map();
 for(const v of shown){
   places.set(v.city,(places.get(v.city)||0)+1);
   for(const item of counts){
     const level=v.matrix[item[0]];
     if(level===2)item[1]++;
     else if(level===1)item[2]++;
   }
 }
 const top=Math.max(1,...counts.map(c=>c[1]+c[2])),now=el('product').value;
 const cities=[...places].sort((a,b)=>b[1]-a[1]||coll.compare(a[0],b[0])).slice(0,8).filter(c=>c[1]>1);
 box.hidden=!shown.length;
 el('mix-bars').innerHTML=counts.map(([k,same,part])=>`<button type="button" data-mix="${k}" aria-pressed="${now===k}" title="${txt(D.tags[k][0])}　同类 ${same}　部分 ${part}"><span>${txt(D.tags[k][1])}</span><i><s style="width:${100*same/top}%"></s><s style="width:${100*part/top}%"></s></i><b>${same}</b></button>`).join('');
 el('mix-cities').innerHTML=cities.length?cities.map(([c,n])=>`<button type="button" data-city="${txt(c)}">${txt(c)} <b>${n}</b></button>`).join(''):'<span>这组名单没有集中在某个城市。</span>';
}
function neighbour(step){
 const list=shown.some(v=>v.id===current)?shown:rows,i=list.findIndex(v=>v.id===current);
 return list[(i+step+list.length)%list.length];
}
function dossierNav(){
 if(!dialog.open||!current||content.querySelector('.dossier-nav'))return;
 const list=shown.some(v=>v.id===current)?shown:rows,i=list.findIndex(v=>v.id===current);
 const nav=document.createElement('div');nav.className='dossier-nav';
 nav.innerHTML=`<button type="button" data-turn="-1">← 上一份</button><span>${list===shown&&shown.length<rows.length?'当前名单':'全部档案'}第 ${i+1} / ${list.length} 份</span><button type="button" data-turn="1">下一份 →</button>`;
 content.prepend(nav);
}
function turnTo(v){
 const keep=returnFocus,back=hashReturn;
 show(v.id);returnFocus=keep;hashReturn=back;
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.turn){turnTo(neighbour(Number(b.dataset.turn)));content.querySelector('[data-turn="'+b.dataset.turn+'"]')?.focus({preventScroll:true});}
 if(b.dataset.mix){const same=el('product').value===b.dataset.mix;el('product').value=same?'':b.dataset.mix;el('level').disabled=same;el('level').value=same?'':'2';filter();document.querySelector('[data-mix="'+b.dataset.mix+'"]')?.focus({preventScroll:true});}
 if(b.dataset.city){el('query').value=b.dataset.city;filter();el('resultStart').scrollIntoView({block:'start',behavior:'instant'});}
 if(b.id==='lucky-firm'){const pool=shown.length?shown:rows;show(pool[Math.floor(Math.random()*pool.length)].id);}
});
document.addEventListener('keydown',e=>{
 if(!dialog.open||!current||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key)||e.target.closest('input,select,textarea,.scrolltable'))return;
 e.preventDefault();turnTo(neighbour(e.key==='ArrowLeft'?-1:1));
});
