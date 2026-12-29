// Added inside the derived reader closure. The dated survey remains byte-identical.
let requiredProducts=[],matchThreshold=2,matchAny=false;
const extraEvidence=/* REVIEW_DATA */[];
function reviewBlock(profile){
  const items=extraEvidence.filter(row=>row[0]===profile.id);
  if(!items.length)return '';
  const notes=items.map(([,tags,kind,href,text])=>
    '<p><b>'+txt(tags)+' · '+txt(kind)+'</b>　'+txt(text)+' <a class="ext" rel="noopener noreferrer" target="_blank" href="'+txt(href)+'">复核来源 ↗</a></p>'
  ).join('');
  return '<section class="review-block"><h3>产品资料复核 · 2026-12-29</h3>'+notes+'<small>仅补充列明的产品，保留 12 月 27 日的原档案与分类。</small></section>';
}
function setupBundle(){
  const box=el('bundle-products');
  for(const k of keys){
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox'; input.value=k;
    input.onchange=()=>filter();
    label.append(input,k+' '+D.tags[k][1]);box.append(label);
  }
  el('bundle-rule').onchange=el('bundle-depth').onchange=()=>filter();
  el('bundle-reset').onclick=()=>{clearBundle();filter();box.querySelector('input').focus();};
  el('bundle-export').onclick=exportBundle;
}
function syncBundle(){
  requiredProducts=all('#bundle-products input:checked').map(input=>input.value);
  matchThreshold=el('bundle-depth').value==='related'?1:2;
  matchAny=el('bundle-rule').value==='any';
  const count=requiredProducts.length;
  el('bundle-status').textContent=count?count+' 项 · '+el('bundle-rule').selectedOptions[0].textContent+' · '+el('bundle-depth').selectedOptions[0].textContent:'未启用';
}
function clearBundle(){
  all('#bundle-products input').forEach(input=>input.checked=false);
  el('bundle-depth').value='direct';
  el('bundle-rule').value='all';
  requiredProducts=[];
}
function applyBundle(q){
  const products=new Set((q.get('items')||'').split(',').filter(k=>keys.includes(k)));
  if(!products.size)return;
  all('#bundle-products input').forEach(input=>input.checked=products.has(input.value));
  el('bundle-rule').value=q.get('rule')==='any'?'any':'all';
  el('bundle-depth').value=q.get('depth')==='related'?'related':'direct';
  el('bundle-filter').open=true;
}
function matchesBundle(profile){
  if(!requiredProducts.length)return true;
  const meets=k=>profile.matrix[k]>=matchThreshold;
  return matchAny?requiredProducts.some(meets):requiredProducts.every(meets);
}
function exportBundle(){
  if(!requiredProducts.length||!shown.length)return;
  const header=['调查日','记录号','省份','档案名称','经营组合','主方向','组合','筛选条件','证据范围','产品编号','产品','对应程度','原代表来源','原始页面','需另核事项','复核日','复核方式','复核来源','复核备注'];
  const lines=shown.flatMap(row=>requiredProducts.map(k=>{
    const evidence=row.mrefs[k]||'';
    const review=extraEvidence.find(([id,tags])=>id===row.id&&tags.split(',').includes(k));
    return [D.date,row.id,D.prov[row.p],row.co,row.group,D.areas[row.sector],requiredProducts.join('|'),
      el('bundle-rule').selectedOptions[0].textContent,el('bundle-depth').selectedOptions[0].textContent,
      k,D.tags[k][0],['未核','部分相关','同类'][row.matrix[k]],evidence,S[evidence]?.url||'',D.tags[k][4],
      ...(review?['2026-12-29',...review.slice(2)]:['','','',''])];
  }));
  csvfile('产品组合核查-'+shown.length+'份档案.csv',[header,...lines]);
}
