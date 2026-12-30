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
  const categories=['全部','国内项目','美国','企业','研究','手册','检查项','来源'];
  const shortcuts=[
    ['国内项目','国内项目名单','按产品、业主、进度和地区筛选','index.html#china'],
    ['美国','美国关税测算','十二类金属与玻璃制品，含双反','index.html#us-duty'],
    ['美国','美国市场与准入规则','建筑投资、进口来源、付款与执照','index.html#us'],
    ['研究','六省市场简报','按建筑用途、进口商品与行业核查原值','market-brief.html'],
    ['研究','组合筛选与采购拆分','按十项产品查看资料覆盖范围','index.html#match'],
    ['企业','六省企业名录','按省份、业务和证据状态筛选','research/index.html#directory'],
    ['研究','七类材料对照','西江河采购需求与六省产品资料','research/index.html#mapping-3'],
    ['手册','焊工资格与经验认定','工程手册 · 第 10 章','guide/index.html#c10'],
    ['检查项','项目执行检查单','按办理阶段和进度筛选','guide/index.html#tasks'],
    ['手册','项目资金测算','报价、回款与垫资峰值','guide/index.html#finance'],
    ['来源','企业调查来源索引','按网址、公司或编号检索','research/index.html#sources'],
    ['来源','工程手册资料索引','按机构、主题或编号检索','guide/index.html#sources']
  ];
  let records,scope='全部',matches=[],shown=0,pending='',terms=[],loading=false,failed=false,timeouts=0;
  const normalize=value=>value.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[\s’'‘\u0060，、.…/()&·_\-–—]+/g,'');
  // A classic script also works when the complete folder is opened over file://.
  // Never fetch the index until the search dialog is opened, or more than once at a time.
  function loadIndex(){
    if(records||loading)return;
    failed=false;loading=true;
    const script=make('script');
    // Removing the tag alone does not cancel a stalled request in all engines.
    // On timeout use a distinct retry URL so the browser doesn't join that request.
    script.src='assets/search-index.js'+(timeouts?'?retry='+timeouts:'');
    const timeout=setTimeout(()=>{timeouts++;finish(false);},15000);
    function finish(ready){
      clearTimeout(timeout);
      script.onload=script.onerror=null;
      script.remove();loading=false;
      try{
        if(!ready||!Array.isArray(window.portalIndex)||!window.portalIndex.length)throw Error('index');
        records=window.portalIndex.map(([type,title,info,url,extra,id])=>({
          type,title,info,url,code:normalize(id),key:normalize(title),index:normalize([title,info,extra,id].join(' '))
        }));
      }catch{failed=true;}
      window.portalIndex=undefined;
      const action=pending;pending='';
      if(!dialog.open)return;
      if(failed||query.value.trim())search();
      if(records&&action==='lucky')lucky();
      if(records&&action==='first'&&normalize(query.value))out.querySelector('a')?.click();
    }
    script.onload=()=>finish(true);
    script.onerror=()=>finish(false);
    document.head.append(script);
  }
  // Marks matched words without touching the index text.
  function marked(tag,text,words=[]){
    const el=make(tag),lower=text.toLowerCase();let at=0;
    const spans=words.filter(Boolean).flatMap(w=>{const list=[];let i=lower.indexOf(w);while(i>-1){list.push([i,i+w.length]);i=lower.indexOf(w,i+w.length);}return list;}).sort((a,b)=>a[0]-b[0]);
    for(const [a,b] of spans){if(a<at)continue;el.append(text.slice(at,a),make('mark',text.slice(a,b)));at=b;}
    el.append(text.slice(at));return el;
  }
  function hit(type,title,info,url,found=[]){
    const link=make('a',undefined,'hit');link.href=url;
    const words=make('span');
    words.append(marked('b',title,found),marked('small',info,found));
    link.append(make('i',type),words,document.querySelector('.go .ic').cloneNode(true));
    link.onclick=()=>dialog.close();
    return link;
  }
  function nextResults(){
    const nodes=document.createDocumentFragment();
    for(const r of matches.slice(shown,shown+30))nodes.append(hit(r.type,r.title,r.info,r.url,terms));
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
    for(const b of all('#scopes button')){b.setAttribute('aria-pressed',String(b.dataset.scope===scope));b.replaceChildren(b.dataset.scope);}
    out.replaceChildren();out.scrollTop=0;
    const raw=query.value.trim(),key=normalize(raw);
    if(!key||failed){
      status.textContent=failed?'搜索索引未能载入。请保留完整的资料目录，或使用下方入口。':'快捷入口';
      if(failed){
        const retry=make('button','重新载入索引');
        retry.type='button';retry.onclick=()=>{loadIndex();search();query.focus();};
        out.append(retry);
      }
      for(const item of shortcuts)if(scope==='全部'||item[0]===scope)out.append(hit(...item));
      return;
    }
    if(!records){
      status.textContent='正在载入本地搜索索引…';
      return;
    }
    const parts=raw.split(/\s+/).map(normalize).filter(Boolean);
    terms=raw.toLowerCase().split(/\s+/).filter(Boolean);
    const everything=records.filter(r=>parts.every(q=>r.index.includes(q)));
    for(const b of all('#scopes button')){const name=b.dataset.scope;b.append(make('sup',String(name==='全部'?everything.length:everything.filter(r=>r.type===name).length)));}
    matches=everything.filter(r=>scope==='全部'||r.type===scope);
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
    const b=make('button',name);b.type='button';b.dataset.scope=name;
    b.onclick=()=>{pending='';scope=name;search();};
    $('scopes').append(b);
  }
  function open(filter='全部'){
    scope=filter;query.value='';pending='';loadIndex();search();dialog.showModal();query.focus();
  }
  for(const b of all('[data-search]'))b.onclick=()=>open(b.dataset.search||'全部');
  query.addEventListener('input',e=>{pending='';if(!e.isComposing)search();});
  query.addEventListener('compositionend',search);
  function lucky(){
    if(!records){pending='lucky';loadIndex();status.textContent='正在载入本地搜索索引…';return;}
    const firms=records.filter(r=>r.type==='企业');
    if(!firms.length){status.textContent='搜索索引尚未就绪，请稍后再试。';return;}
    const r=firms[Math.floor(Math.random()*firms.length)];
    scope='企业';query.value=r.title;search();
    status.textContent='抽到 '+r.info.split(' · ')[0]+'，点开看档案，或再抽一家。';
  }
  $('lucky').onclick=lucky;
  window.portalSearch=word=>{open();query.value=word;search();};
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
      // Firefox can deliver the next keystroke to the just-closed input.
      if((slash||shortcut)&&!document.querySelector('dialog[open]')&&
         (dialog.contains(e.target)||!e.target.closest('input,textarea,select,[contenteditable]'))){
        e.preventDefault();open();
      }
      return;
    }
    if(e.target===query && e.key==='Enter'){
      e.preventDefault();
      if(normalize(query.value)&&!records){pending='first';loadIndex();search();return;}
      if(query.value.trim()&&!normalize(query.value))return;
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
