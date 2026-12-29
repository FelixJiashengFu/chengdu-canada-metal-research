// Runs in the original reader's closure. Only allow predefined filter values and source IDs.
function updateTray(){
 const count=sel.size, button=el('tray-compare');
 el('selection-tray').hidden=count===0;
 button.disabled=count<2;
 button.textContent='并排对照 '+count+'/4';
}
function setupLinks(){
 function jump(id){
   const node=el(id);
   node.setAttribute('tabindex','-1');
   node.focus({preventScroll:true});node.scrollIntoView({behavior:'instant'});
 }
 function applyLink(){
   const [hash,params]=location.hash.substring(1).split('?');
   const q=new URLSearchParams(params);
   if(hash==='directory' && params){
     clearFilters();
     const p=q.get('province');
     if(p&&Object.hasOwn(D.prov,p)) province=p;
     applyBundle(q);
     for(const key of ['sector','product','level','evidence']){
       const select=el(key), value=q.get(key);
       if(value&&Array.from(select.options).some(o=>o.value===value)) select.value=value;
     }
     filter();jump('directory');
   }
   if(hash==='sources' && params){
     const ref=q.get('ref');
     el('srcq').value=ref&&Object.hasOwn(S,ref)?ref:'';
     el('srctype').value='';sourceFilter();jump('sources');
   }
 }
 if(DB.has(location.hash.slice(1)) && dialog.open){
   // When search opens a company directly, closing it should reveal its place in the directory.
   const record=DB.get(location.hash.slice(1));
   province=record.p;
   filter();
   page=Math.floor(shown.indexOf(record)/itemsPer);
   companyList();renderSel();
   hashReturn='#directory?province='+record.p;
   returnFocus=document.querySelector('.results [data-company="'+record.id+'"]');
   dialog.addEventListener('close',()=>{
     const active=document.querySelector('.results [data-company="'+record.id+'"]');
     active?.scrollIntoView({block:'center',behavior:'instant'});
   },{once:true});
 }
 applyLink();
 addEventListener('hashchange',applyLink);
 function warnOnLeave(e){e.preventDefault();e.returnValue='';}
 document.addEventListener('change',e=>{
   if(e.target.matches('[data-read]'))addEventListener('beforeunload',warnOnLeave);
 });
 el('saveChecks').addEventListener('click',()=>removeEventListener('beforeunload',warnOnLeave));
}
