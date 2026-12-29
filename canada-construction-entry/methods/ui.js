'use strict';
const $=id=>document.getElementById(id);
const all=(selector,root=document)=>[...root.querySelectorAll(selector)];
const normalize=v=>v.toLowerCase().replace(/\s+/g,'');
function el(tag,cls,text){
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(text!==undefined)node.textContent=text;
 return node;
}
function saveFile(name,body,mime){
 const a=el('a');
 const link=URL.createObjectURL(new Blob([body],{type:mime}));
 a.href=link;a.download=name;
 document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(link),3000);
}
let toastTimer;
function toast(text){
 $('toast').textContent=text;$('toast').hidden=false;clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>{$('toast').hidden=true},4800);
}
const blankTemplates=@BLANKS@;
for(const b of all('[data-blank]')){
 b.onclick=()=>saveFile(b.textContent+'-空白.csv','\ufeff'+blankTemplates[b.dataset.blank],'text/csv;charset=utf-8');
}
const tasks=all('.task'),groups=all('.task-set'),references=all('.source'),panes=all('.pane'),chapters=all('.chapter');
const labels={new:'待核实',doing:'办理中',done:'已完成',block:'暂停',na:'不适用'};
const taskIndex=new Map(tasks.map(t=>[t.id.slice(1),t]));
const taskDetails=new Map(tasks.map(t=>[t,{
 state:t.querySelector('.state'), tick:t.querySelector('.tick'),memo:t.querySelector('.memo'),
 print:t.querySelector('.printstate'),remark:t.querySelector('.printmemo'),
 query:normalize(t.querySelector('strong').textContent+t.id+t.querySelector('dl').textContent)
}]));
let active='report',dirty=false;
// Both the standalone and the enhanced handbook keep edits in memory only.
function warnOnLeave(e){e.preventDefault();e.returnValue='';}
function setDirty(next){
 if(dirty===next)return;
 dirty=next;
 if(dirty)addEventListener('beforeunload',warnOnLeave);
 else removeEventListener('beforeunload',warnOnLeave);
}
function book(show){
 document.body.classList.toggle('open-book',show);
 $('toggle-book').setAttribute('aria-expanded',String(show));$('shade').hidden=!show;
 if(show) $('close-book').focus();
}
$('toggle-book').onclick=()=>book(!document.body.classList.contains('open-book'));
$('close-book').onclick=()=>{book(false);$('toggle-book').focus()};
$('shade').onclick=()=>book(false);
window.addEventListener('resize',()=>{if(innerWidth>1000)book(false)});
const inputText=t=>taskDetails.get(t).memo.value.trim();
function updateProof(t){
 const d=taskDetails.get(t);
 const note=inputText(t),missing=['done','na'].includes(t.dataset.flag)&&!note;
 d.remark.textContent=note?'记录　'+note:'记录　_____________________________';
 const changed=t.classList.contains('needs-proof')!==missing;
 t.classList.toggle('needs-proof',missing);
 return changed;
}
function assignState(t,state){
 const d=taskDetails.get(t);
 t.dataset.flag=state;d.state.value=state;d.tick.checked=state==='done';
 d.print.textContent=(state==='done'?'☑ ':'□ ')+labels[state];
 updateProof(t);
}
function progress(){
 const n={done:0,na:0,block:0,doing:0,new:0};
 let need=0;
 tasks.forEach(t=>{n[t.dataset.flag]++; if(t.classList.contains('needs-proof'))need++});
 $('done-count').textContent=n.done+' / '+tasks.length;
 $('progress-note').textContent='已完成　'+n.doing+' 办理中　'+n.block+' 暂停　'+n.na+' 不适用'+(need?'　'+need+' 项待补依据':'');
 $('done-bar').value=n.done;$('done-bar').max=tasks.length;
}
function showTasks(){
 const q=normalize($('taskquery').value),state=$('flag').value,step=$('step').value;
 let count=0;
 tasks.forEach(t=>{
   const okState=state==='unproved'?t.classList.contains('needs-proof'):!state||state===t.dataset.flag;
   const visible=okState&&(!step||t.dataset.step===step)&&(!q||taskDetails.get(t).query.includes(q)||normalize(inputText(t)).includes(q));
   if(t.hidden===visible)t.hidden=!visible;
   if(visible)count++;
 });
 groups.forEach(g=>g.hidden=!g.querySelector('.task:not([hidden])'));
 $('task-count').textContent='显示 '+count+' 项 / 共 '+tasks.length+' 项';
 $('taskempty').hidden=count>0;
 if(active==='tasks')highlightStep();
}
function highlightStep(){
 for(const a of all('#toc a')){
   const isActive=$('step').value&&a.hash==='#tasks-'+$('step').value;
   if(isActive)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
 }
}
function clearChecks(step=''){
 $('step').value=step;$('flag').value='';$('taskquery').value='';showTasks();
}
for(const t of tasks){
 const d=taskDetails.get(t);
 assignState(t,'new');
 function change(flag){setDirty(true);assignState(t,flag);progress();if($('flag').value)showTasks()}
 d.state.onchange=()=>change(d.state.value);
 d.tick.onchange=()=>change(d.tick.checked?'done':'new');
 d.memo.oninput=()=>{setDirty(true);if(updateProof(t))progress()};
 d.memo.onchange=()=>{if($('taskquery').value||$('flag').value==='unproved')showTasks()};
}
for(const id of ['step','flag','taskquery'])$(id).oninput=showTasks;
$('clearfilters').onclick=()=>clearChecks();
$('export').onclick=()=>{
 const items=tasks.map(t=>({id:t.id.slice(1),status:t.dataset.flag,note:inputText(t)}));
 const stamp=new Date().toISOString().slice(0,19).replace(/[-:]/g,'');
 saveFile('工程检查记录-'+stamp+'.json',JSON.stringify({format:'construction-entry-1',items},null,2),'application/json');
 setDirty(false);toast('已生成本机进度文件，请妥善保管。');
};
$('import').onclick=()=>$('read-progress').click();
let importVersion=0;
$('read-progress').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 const version=++importVersion;
 try{
   if(file.size>1250000)throw Error();
   const data=JSON.parse(await file.text());
   if(version!==importVersion)return;
   if(data.format!=='construction-entry-1'||!Array.isArray(data.items)||data.items.length!==tasks.length)throw Error();
   const seen=new Set();
   for(const r of data.items){
     if(!taskIndex.has(r.id)||seen.has(r.id)||typeof r.status!=='string'||!Object.hasOwn(labels,r.status)||typeof r.note!=='string'||r.note.length>240)throw Error();
     seen.add(r.id);
   }
   if(dirty&&!confirm('导入会替换本页的未导出记录，是否继续？'))return;
   for(const r of data.items){
     const t=taskIndex.get(r.id);taskDetails.get(t).memo.value=r.note;assignState(t,r.status);
   }
   clearChecks();progress();setDirty(false);toast('已导入 '+seen.size+' 项检查记录。');
 }catch{if(version===importVersion)toast('记录格式或项目编号不符，当前记录未变。')}
};
$('reset').onclick=()=>{
 if(!confirm('清空本页全部检查进度？如需保留，请先取消并导出。'))return;
 importVersion++;
 tasks.forEach(t=>{taskDetails.get(t).memo.value='';assignState(t,'new')});
 setDirty(false);clearChecks();progress();toast('已清空本页记录。');
};
progress();showTasks();

const sourceKeys=new WeakMap();
function sourceText(node){
 if(!sourceKeys.has(node))sourceKeys.set(node,normalize(node.textContent));
 return sourceKeys.get(node);
}
function showSources(){
 const q=normalize($('srcquery').value),subject=$('srcgroup').value;
 let n=0;
 references.forEach(t=>{
   const hide=!!((subject&&t.id.slice(4,5)!==subject)||(q&&!sourceText(t).includes(q)));
   if(t.hidden!==hide)t.hidden=hide;
   if(!t.hidden)n++;
 });
 all('.srcgroup').forEach(g=>g.hidden=!g.querySelector('.source:not([hidden])'));
 $('src-count').textContent='显示 '+n+' 条 / 共 '+references.length+' 条';
 $('srcempty').hidden=!!n;
}
$('srcgroup').onchange=showSources;
$('srcquery').oninput=showSources;
function clearSources(){$('srcgroup').value='';$('srcquery').value='';showSources()}
$('clearsrc').onclick=clearSources;showSources();
function openRef(id){
 const r=$('ref-'+id);
 if(!r)return;
 const item=el('div','source preview');
 for(const n of r.children)item.append(n.cloneNode(true));
 const hint=el('p','fine','点击题名查看主管机构原页。以上日期为文件时点或查阅日。');
 const more=el('a','textbtn','查看资料上下文');more.href='#ref-'+id;
 $('reference').replaceChildren(item,hint,more);
 $('sourcebox').showModal();
}
let last='';
function position(){
 const h=document.documentElement.scrollHeight-innerHeight;
 let id='';
 if(active==='report'){
   const sections=chapters.filter(c=>c.getBoundingClientRect().top<155);
   id=sections.length?sections.at(-1).id:'';
 }
 $('depth').style.transform='scaleX('+Math.min(1,Math.max(0,scrollY/Math.max(h,1)))+')';
 if($('backtop').hidden!==(scrollY<550))$('backtop').hidden=scrollY<550;
 if(active!=='tasks'&&id!==last){
   last=id;
   all('#toc a').forEach(a=>{if(a.hash==='#'+id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
   const a=document.querySelector('#toc a[aria-current]');
   if(a&&innerWidth>1000){
     const r=a.getBoundingClientRect(),area=$('rail').getBoundingClientRect();
     if(r.bottom>area.bottom-10||r.top<area.top+45)$('rail').scrollTop+=r.top-area.top-area.height/2;
   }
 }
}
let drawing=false;
addEventListener('scroll',()=>{if(!drawing){drawing=true;requestAnimationFrame(()=>{drawing=false;position()})}},{passive:true});
function go(){
 const k=location.hash.slice(1)||'report';
 const taskLink=/^tasks-\d\d$/.test(k),single=/^t\d\d-\d\d$/.test(k);
 active=k==='tasks'||taskLink||single?'tasks':k==='finance'?'finance':k==='sources'||k.startsWith('ref-')?'sources':'report';
 $('rail-caption').textContent=active==='tasks'?'按办理阶段筛选':'章节目录';
 all('#toc a').forEach((a,i)=>a.href=(active==='tasks'?'#tasks-':'#c')+String(i+1).padStart(2,'0'));
 last='-';
 if(active==='tasks')highlightStep();
 for(const p of panes)p.hidden=p.id!==active;
 for(const a of all('#topnav a')){
   if(a.hash==='#'+active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 }
 if(taskLink||single)clearChecks(taskLink?k.slice(-2):'');
 if(k.startsWith('ref-'))clearSources();
 for(const t of all('.selected-target'))t.classList.remove('selected-target');
 book(false);
 const target=taskLink?null:$(k);
 if(target&&!target.classList.contains('pane')&&target!==$('main')){
   if(single||k.startsWith('ref-'))target.classList.add('selected-target');
   target.setAttribute('tabindex','-1');target.focus({preventScroll:true});
   target.scrollIntoView({block:'start'});
 }else{
   scrollTo(0,0);$('main').focus({preventScroll:true});
 }
 position();
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a');
 if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 if(a.dataset.ref){e.preventDefault();openRef(a.dataset.ref);return}
 if(!a.getAttribute('href').startsWith('#'))return;
 if(a.hash==='#main'){e.preventDefault();$('main').focus({preventScroll:true});scrollTo(0,0);return;}
 e.preventDefault();const modal=a.closest('dialog');if(modal)modal.close();
 if(location.hash===a.hash)go();else location.hash=a.hash;
});
window.addEventListener('hashchange',go);
$('backtop').onclick=()=>{scrollTo(0,0);$('main').focus({preventScroll:true})};
for(const d of all('dialog')){
 d.querySelector('[data-close]').onclick=()=>d.close();
 d.addEventListener('click',e=>{
   if(e.target!==d)return;
   const r=d.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
 });
}
const searchRows=[];
function buildSearch(){
if(searchRows.length)return;
for(const ch of chapters){
 const name=ch.querySelector('h2').textContent;let at=ch.id;
 for(const row of all('h2,h3,p,li,tr,.note',ch)){
  if(row.id)at=row.id;
  const t=row.textContent.trim();
  searchRows.push({label:'正文 · '+name,text:t,query:normalize(t),hash:'#'+at});
 }
}
for(const t of tasks)searchRows.push({label:'检查 · '+t.id.slice(1),text:t.querySelector('strong').textContent+'　'+t.querySelector('dl').textContent,query:taskDetails.get(t).query,hash:'#'+t.id});
for(const t of references)searchRows.push({label:'来源 · '+t.id.slice(4),text:t.querySelector('.external').textContent,query:sourceText(t),hash:'#'+t.id});
}
function search(){
 const word=$('keyword').value.trim(),q=normalize(word),out=$('found');out.replaceChildren();
 out.scrollTop=0;
 if(!q){
  out.append(el('p','fine','常查内容'));
  for(const k of ['焊工','安省','魁省','董事','担保','LMIA','留置','R105']){
    const b=el('button','suggest',k);b.onclick=()=>{$('keyword').value=k;search()};out.append(b);
  }
  return;
 }
 buildSearch();
 const hits=searchRows.filter(r=>r.query.includes(q));
 out.append(el('p','fine',hits.length?'共找到 '+hits.length+' 条。点击结果跳转到相应位置。':'未找到，试试省名、职业名称或文件编号。'));
 let shown=0;
 const more=el('button','suggest');more.type='button';
 function next(){
 const chunk=document.createDocumentFragment();
 for(const row of hits.slice(shown,shown+40)){
   const a=el('a','hit');a.href=row.hash;
   const start=Math.max(0,row.text.toLowerCase().indexOf(word.toLowerCase())-32);
   a.append(el('span','',row.label),el('b','',(start?'…':'')+row.text.slice(start,start+115)));
   chunk.append(a);
 }
 const first=chunk.firstChild;
 shown+=chunk.childElementCount;
 more.remove();out.append(chunk);
 if(shown<hits.length){more.textContent='显示更多　'+shown+' / '+hits.length;out.append(more);}
 if(shown>40)first?.focus();
 }
 more.onclick=next;
 next();
}
$('finder').onclick=()=>{$('searchbox').showModal();$('keyword').select();search()};
$('keyword').oninput=$('keyword').oncompositionend=e=>{if(!e.isComposing)search()};
$('keyword').onkeydown=e=>{
 if(e.isComposing)return;
 if(e.key==='Enter'){e.preventDefault();$('found').querySelector('a')?.click();}
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();$('searchbox').close()}
};
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&document.body.classList.contains('open-book')){book(false);$('toggle-book').focus()}
 if(!e.isComposing&&e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&!document.querySelector('dialog[open]')){
   e.preventDefault();$('finder').click();
 }
});
let printMode='all';
$('print').onclick=()=>$('printbox').showModal();
for(const b of all('[data-print]'))b.onclick=()=>{
 printMode=b.dataset.print;$('printbox').close();document.body.dataset.printmode=printMode;window.print();
};
addEventListener('beforeprint',()=>{document.body.dataset.printmode=printMode});
addEventListener('afterprint',()=>{delete document.body.dataset.printmode;printMode='all'});
go();
