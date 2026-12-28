'use strict';
(() => {
  const byId = id => document.getElementById(id);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const make = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  let english = location.hash === '#en' || new URLSearchParams(location.search).get('lang') === 'en';
  const t = (zh, en) => english ? en : zh;
  const translations = ['en','ph','label','alt'].flatMap(key => {
    const attr = { en:'textContent', ph:'placeholder', label:'ariaLabel', alt:'alt' }[key];
    return all('[data-'+key+']').map(node => [node, attr, node[attr], node.dataset[key]]);
  });
  byId('sign-plaque').onclick = () => {
    byId('plaque-image').setAttribute('href',document.querySelector('.store-sign img').src);
    byId('plaque-frame').showModal();
  };
  const nav = byId('navigation');
  const toggle = byId('menu-toggle');
  function menu(open) {
    nav.classList.toggle('open',open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.querySelector('use').setAttribute('href',open ? '#x' : '#menu');
  }
  toggle.onclick = () => menu(!nav.classList.contains('open'));
  document.addEventListener('click', e => {
    if (!toggle.contains(e.target)) menu(false);
  });
  document.addEventListener('focusin', e => {
    if (!toggle.contains(e.target) && !nav.contains(e.target)) menu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {menu(false); toggle.focus();}
  });
  toggle.addEventListener('keydown', e => {
    if (e.key === 'Tab' && !e.shiftKey && nav.classList.contains('open')) {
      e.preventDefault(); nav.querySelector('a').focus();
    }
  });
  const sections = all('a',nav).map(a => [a,byId(a.hash.slice(1))]);
  function currentSection() {
    const last = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
    const active = last ? sections.at(-1) : sections.filter(([,section]) =>
      section.getBoundingClientRect().top <= 125).at(-1);
    for (const item of sections) {
      if (item === active) item[0].setAttribute('aria-current','location');
      else item[0].removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll',currentSection,{passive:true});
  window.addEventListener('resize',() => { if (innerWidth>940) menu(false); currentSection(); });
  const materials = [
    ['R1','rail','不锈钢玻璃栏杆','Glass and stainless steel railings','总长、栏杆高度、玻璃规格与固定方式','Length, height, glazing specification and fixing method','m'],
    ['R2','rail','无障碍与盲文扶手','Accessible and tactile handrails','管径、长度、转角、盲文内容与图号','Diameter, length, bends, tactile text and drawing number','m'],
    ['R3','desk','智慧客服中心','Station service counter','平面图、台面尺寸、设备接口与安装范围','Layout, counter dimensions, interfaces and installation scope','set'],
    ['R4','door','不锈钢门窗及门套','Stainless steel doors, windows and surrounds','洞口尺寸、饰面、开启方向与五金','Opening dimensions, finish, handing and hardware','set'],
    ['R5','door','出入口金属构件','Entrance metalwork','节点图、截面、连接方式与饰面','Detail drawing, section, connections and finish','set'],
    ['R6','barrier','分流隔离栏','Queue barriers','固定或移动、长度、高度与底座','Fixed or portable, length, height and base type','set'],
    ['R7','barrier','伸缩带栏杆','Retractable belt barriers','立柱数量、带长、颜色与文字','Post count, belt length, colour and lettering','set'],
    ['R8','amenity','站台座椅','Platform benches','长度、座面材质、支座与固定方式','Length, seat material, supports and fixings','set'],
    ['R9','amenity','单程票回收箱','Ticket return boxes','尺寸、开口、锁具与标识','Size, opening, lock and signage','pc'],
    ['R10','amenity','分类回收箱','Recycling bins','容量、分类数量、饰面和使用环境','Capacity, compartments, finish and environment','set'],
    ['R11','floor','防汛备品柜','Flood equipment cabinets','柜体尺寸、存放内容、开启方式与标识','Dimensions, stored items, opening style and signage','set'],
    ['R12','floor','地面嵌槽与检修盖板','Floor channels and access covers','预留尺寸、盖板构造与地面交接图','Recess dimensions, cover build-up and floor detail','set'],
    ["R13","rail","不锈钢护栏","Stainless steel guardrails","总长、高度、立柱间距、材质与固定方式","Length, height, post spacing, grade and fixings","m"],
    ["R14","rail","不锈钢楼梯扶手","Stainless steel stair handrails","总长、截面、转角与墙面连接方式","Length, section, returns and wall connections","m"],
    ["D1","door","平开门","Hinged doors","洞口宽高、单扇或双扇、开启方向与五金","Opening size, leaf count, door swing and hardware","set"],
    ["D2","door","地弹门","Floor-spring doors","洞口宽高、门扇材质与重量、地弹簧要求","Opening size, door material, leaf weight and floor spring","set"],
    ["D3","door","感应门","Automatic sensor doors","通行净宽、开启方式、感应范围与电源接口","Clear width, operation, sensor range and power connection","set"],
    ["R15","door","无障碍卫生间电动门","Powered accessible toilet doors","门洞、通行净宽、控制方式与现场接口","Opening, clear width, controls and site connections","set"],
    ["R16","door","蜂窝铝板无障碍卫生间门","Accessible toilet doors with honeycomb panels","洞口、板厚、饰面与启闭要求","Opening, panel thickness, finish and operation","set"],
    ["R17","door","不锈钢逃生门","Stainless steel emergency exit doors","洞口净尺寸、开启方向、五金配置与设计图号","Opening, door swing, hardware and drawing number","set"],
    ["R18","floor","防洪挡板","Flood barriers","净宽、设计挡水高度、安装基面与存放位置","Clear width, design height, substrate and storage location","set"],
    ["R19","floor","不锈钢截水沟","Stainless steel drainage channels","总长、断面尺寸、开口宽度与地面衔接","Length, section size, slot width and floor junction","m"],
    ["C1","custom","定制不锈钢构件","Custom stainless steel components","构件用途、图号、材质、尺寸与表面处理","Use, drawing, material, dimensions and finish","pc"],
    ['D4','door','折叠玻璃门','Folding glass doors','净开口、折叠方向、门扇数量与轨道位置','Clear opening, folding direction, panel count and track position','set'],
    ['D5','door','金属框玻璃门组','Metal-framed glass doors','门扇分格、开启形式、玻璃与框料规格','Door divisions, opening type, glazing and frame material','set'],
    ['C2','custom','钣金加工件','Formed sheet metal','展开图、材质、板厚、孔位与折弯尺寸','Flat pattern, grade, thickness, holes and bends','pc'],
    ['C3','custom','定制展柜','Custom display cabinets','陈列物品、外形尺寸、材质、灯光与安装条件','Display items, overall size, materials, lighting and installation','set'],
    ['M1','steel','热镀锌钢板加工件','Hot-dip galvanized plates','板厚、孔位、折弯和热浸锌要求','Plate thickness, holes, bends and galvanizing requirements','t'],
    ['M2','steel','钢矩管','Rectangular steel tubes','截面尺寸、壁厚、钢级和表面处理','Section size, wall thickness, steel grade and finish','t'],
    ['M3','aluminium','建筑铝型材','Architectural aluminium extrusions','断面图号、合金牌号、T5 或 T6 状态和表面处理','Section drawing, alloy, T5 or T6 temper and finish','t'],
    ['M5','aluminium','铝单板','Solid aluminium panels','板厚、折边尺寸、饰面颜色和连接方式','Thickness, returns, colour, finish and fixing method','m²'],
    ['M4','glass','钢化玻璃与钢化夹胶玻璃','Tempered and laminated glass','各片厚度、夹层构造、尺寸、磨边和开孔','Lite thickness, interlayer, dimensions, edgework and holes','m²'],
    ['M6','openings','铝合金地弹门','Aluminium floor-spring doors','洞口尺寸、门扇重量、地弹簧和五金配置','Opening size, leaf weight, floor spring and hardware','m²'],
    ['M7','openings','成品铝合金气窗与门窗','Aluminium vents, windows and doors','窗型、净尺寸、开启方式、框料和安装范围','Type, clear dimensions, operation, framing and installation scope','m²']
  ].map(([id,group,zh,en,hint,ehint,unit]) => ({
    id,group,unit,name:()=>t(zh,en),prompt:()=>t(hint,ehint)
  }));
  const product = id => materials.find(m => m.id === id);
  const units = new Map([['t',['吨','t']],['kg',['千克','kg']],['m²',['平方米','m²']],['m',['米','m']],['pc',['件','pcs']],['set',['套','sets']]]);
  const unitName = unit => t(...units.get(unit));
  const fields = ['project','location','delivery','notes'];
  const limits = [100,130,10,1000];
  const family = byId('family'), list = byId('list'), lines = byId('lines');
  const maxLines = 100;
  let rows = [], dirty = false, messageTimer;
  function notify(text) {
    const msg = byId('message');
    (document.querySelector('dialog[open]') || document.body).append(msg);
    msg.hidden = false; msg.textContent = text;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => {msg.hidden=true;},3200);
  }
  for (const dialog of [list,family,byId('gallery'),byId('card'),byId('plaque-frame'),byId('review-order'),byId('sheet')]) {
    all('[data-close]',dialog).forEach(button => button.onclick = () => dialog.close());
    dialog.addEventListener('click',e => {
      const r = dialog.getBoundingClientRect();
      if(e.target===dialog && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)) dialog.close();
    });
    dialog.addEventListener('close',() => {
      if (dialog.contains(byId('message'))) byId('message').hidden=true;
    });
  }
  // Only the original catalogue is accepted by the existing order service.
  const onlineProduct = id => /^(?:R(?:[1-9]|1[0-2])|M[1-7])$/.test(id);
  const canSubmit = () => rows.length>0 && rows.every(row=>onlineProduct(row.id));
  function updateCount() {
    for (const badge of all('.badge')) {
      badge.textContent = rows.length;
      badge.hidden = rows.length===0 && !family.contains(badge);
    }
    byId('insert').disabled = rows.length >= maxLines;
    const online=document.body.classList.contains('online');
    const byWechat=!online || rows.some(row=>!onlineProduct(row.id));
    list.classList.toggle('wechat-only',byWechat);
    byId('preview-order').hidden=!byWechat;
    byId('preview-order').disabled=!rows.length;
    for (const id of ['copy','print','export']) byId(id).disabled = !rows.length;
    if (byId('continue-submit')) {
      byId('continue-submit').hidden=byWechat;
      byId('continue-submit').disabled=byWechat||!canSubmit();
    }
  }
  function add(id,spec='') {
    if (rows.length >= maxLines) {notify(t('一份清单最多 100 行。','A list is limited to 100 lines.')); return false;}
    rows.push({id, spec, quantity:'',unit:product(id).unit});
    dirty = true;
    updateCount();
    return true;
  }
  for (const card of all('.category')) {
    card.onclick = () => {
      const group = card.dataset.group, items = byId('family-items');
      byId('family-title').textContent = card.querySelector('strong').textContent;
      items.replaceChildren(card.querySelector('.crop').cloneNode(true));
      for (const m of materials.filter(m=>m.group===group)) {
        const article=make('article'), copy=make('div');
        copy.append(make('h3',m.name()),make('p',t('请注明','Specify ')+m.prompt()+t('。','.')));
        const addButton=make('button',t('加入清单 ＋','Add to list +'),'outline');
        addButton.setAttribute('aria-label',m.name()+t('，加入清单',', add to list'));
        addButton.onclick = () => {
          if(add(m.id)) {
            addButton.textContent=t('已添加 · 再加一行','Added · Add another');
            weldSparks(addButton);notify(m.name()+t('已加入清单',' added to list'));
          }
        };
        const more=make('button',t('用途与量尺提示','Uses and measuring tips'),'link');more.type='button';more.onclick=()=>details.openProduct(m.id);
        copy.append(more);article.append(copy,addButton); items.append(article);
      }
      family.showModal(); items.scrollTop=0;
    };
  }
  function field(name,control) {
    const label=make('label');label.append(make('span',name),control);return label;
  }
  function renderRows() {
    lines.replaceChildren();
    if (!rows.length) lines.append(make('p',t('在下方选择产品，点「添加一行」开始询价。','Choose a product below and select “Add line”.'),'empty'));
    rows.forEach((row,index) => {
      const m = product(row.id), section=make('div',undefined,'rfq-line'), head=make('div',undefined,'item-title');
      const remove=make('button');remove.type='button';remove.dataset.remove=String(index);
      remove.setAttribute('aria-label',t('移除第 '+(index+1)+' 行','Remove line '+(index+1)));
      remove.innerHTML='<svg class="ic" aria-hidden="true"><use href="#trash"/></svg>';
      remove.onclick=()=>{
        rows.splice(index,1);dirty=true;renderRows();
        (lines.querySelector('[data-remove="'+Math.min(index,rows.length-1)+'"]')||byId('product')).focus();
      };
      head.append(make('strong',String(index+1).padStart(2,'0')+'　'+m.name()),remove);
      const grid = make('div',undefined,'line-fields'),spec=make('input'),qty=make('input'),unit=make('select');
      spec.value=row.spec;spec.maxLength=300;spec.autocomplete='off';spec.placeholder=m.prompt();
      qty.type='text';qty.inputMode='decimal';qty.maxLength=16;qty.placeholder=t('待定','TBD');qty.autocomplete='off';
      qty.value=row.quantity;
      unit.replaceChildren(...[...units.keys()].map(u=>new Option(unitName(u),u)));
      unit.value=row.unit;
      spec.oninput=()=>{row.spec=spec.value;dirty=true;progress();};
      qty.oninput=()=>{row.quantity=qty.value;qty.setCustomValidity('');dirty=true;progress();};
      unit.onchange=()=>{row.unit=unit.value;dirty=true;};
      grid.append(field(t('规格与图号','Specification / drawing'),spec),field(t('数量','Quantity'),qty),field(t('单位','Unit'),unit));
      const help=make('div',undefined,'spec-tip'),label=make('span',t('点一下补进规格','Tap to add to the specification'));
      label.id='tip-'+index;spec.setAttribute('aria-describedby',label.id);help.append(label);
      for(const part of m.prompt().split(t('、',', ')).flatMap(s=>s.split(t('与',' and '))).map(s=>s.trim()).filter(Boolean)){
        const chip=make('button',part,'spec-chip');chip.type='button';
        chip.onclick=()=>{
          const text=(spec.value.trim()?spec.value.trim().replace(/[；;]$/,'')+t('；','; '):'')+part+t('：',': ');
          if(text.length>300){notify(t('规格已接近 300 字，其余可写在“其他要求”。','The specification is near 300 characters. Use “Other requirements” for the rest.'));return;}
          spec.value=text;row.spec=text;dirty=true;progress();spec.focus();
        };
        help.append(chip);
      }
      const about=make('button',t('产品说明','About this product'),'link');about.type='button';about.onclick=()=>details.openProduct(row.id);help.append(about);
      section.append(head,grid,help);lines.append(section);
    });
    updateCount();progress();
  }
  // Shows what is still missing so that a buyer can finish the request in one go.
  function progress(){
    const box=byId('readiness');if(!box)return;
    box.hidden=!rows.length;if(!rows.length)return;
    const steps=[
      [rows.every(r=>r.spec.trim()),t('每行都写了规格','Every line has a specification')],
      [rows.every(r=>r.quantity.trim()),t('每行都有数量','Every line has a quantity')],
      [byId('location').value.trim(),t('交货地点','Delivery location')],
      [byId('delivery').value,t('期望交期','Requested date')]
    ];
    const done=steps.filter(s=>s[0]).length,missing=steps.filter(s=>!s[0]).map(s=>s[1]);
    byId('ready-bar').value=done;
    byId('ready-text').textContent=missing.length?t('已填 '+done+' / 4。还可以补上：',done+' of 4 filled in. Still useful: ')+missing.join(t('、',', ')):t('四项都齐了，付先生一眼就能看懂。','All four are filled in. Easy to read at a glance.');
    if(done===4&&progress.last!==undefined&&progress.last<4)weldSparks(byId('ready-bar'));
    progress.last=done;
  }
  function openList(){
    all('dialog[open]').forEach(d=>d.close());
    renderRows();list.showModal();list.querySelector('.dialog-body').scrollTop=0;
  }
  all('[data-open-list]').forEach(button=>button.onclick=openList);
  byId('insert').onclick=()=>{
    if(add(byId('product').value)){
      renderRows(); const spec=lines.lastChild.querySelector('input');
      spec.focus();spec.scrollIntoView({block:'nearest'});
    }
  };
  fields.forEach(id=>byId(id).addEventListener('input',()=>{dirty=true;progress();}));
  let details;
  const openProduct=id=>details.openProduct(id),openProject=id=>details.openProject(id);
  const galleryTools=installGallery({byId,all,make,t,add,notify,product,openProduct});
  const refreshPortfolio=installPortfolio({byId,all,make,t,add,notify,product,openList,openProduct,openProject,...galleryTools});
  details=installDetails({byId,all,make,t,add,notify,product,materials,projects:projectList,openList,...galleryTools});
  function changeLanguage() {
    for (const [node,attr,zh,en] of translations) node[attr]=t(zh,en);
    document.documentElement.lang=t('zh-Hans','en');
    document.title=t('立圣金属 · 不锈钢工程与门窗系统','Lisheng Metal · Stainless Steelwork, Doors and Windows');
    const select=byId('product'),old=select.value;
    select.replaceChildren(...materials.map(m=>new Option(m.name()+(byId('continue-submit')&&!onlineProduct(m.id)?t(' · 微信询价',' · WeChat'):''),m.id)));
    if(old) select.value=old;
    galleryTools.refresh();refreshPortfolio();details.refresh();currentSection();
  }
  byId('lang').onclick=()=>{
    english=!english;changeLanguage();
    const next=new URL(location.href);
    if(english)next.searchParams.set('lang','en');else next.searchParams.delete('lang');
    if(next.hash==='#en')next.hash='';
    try{history.replaceState(null,'',next);}catch{ /* local file viewers may block URL updates */ }
  };
  changeLanguage();
  byId('view-card').onclick=()=>{
    const key=t('contact','contact-en');
    const photo=byId('contact-card');
    const src=stationPhotos.cards?.[key] || 'assets/'+key+'.png';
    photo.src=src;
    photo.alt=t('立圣金属 · 付先生','Lisheng Metal · Mr. Fu')+t(' · 中国 +86 182 0047 5850 · 北美 +1 416 457 3476 · 微信 18200475850',' · China +86 182 0047 5850 · North America +1 416 457 3476 · WeChat 18200475850');
    byId('download-card').href=src;
    byId('download-card').download=t('立圣金属-微信名片.png','Lisheng-Metal-Contact.png');
    byId('card').showModal();
  };
  byId('copy-wechat').onclick=byId('wechat').onclick=async event=>{
    const number=event.currentTarget.querySelector('strong');
    try{await navigator.clipboard.writeText(number.textContent);}
    catch{
      const selection=window.getSelection();selection.selectAllChildren(number);
      if(!document.execCommand('copy')){notify(t('微信号已选中，请手动复制。','WeChat ID selected. Copy it manually.'));return;}
      selection.removeAllRanges();
    }
    notify(t('已复制付先生的微信号。','WeChat ID copied.'));
  };
  function download(filename,mime,body) {
    const url=URL.createObjectURL(new Blob([body],{type:mime}));
    const a=make('a');a.href=url;a.download=filename;(list.open?list:document.body).append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  byId('vcard').onclick=()=>{
    const name=t('付先生','Mr. Fu'),org=t('成都立圣金属结构有限公司','Chengdu Lisheng Metal Structure Co., Ltd.');
    const phone=id=>byId(id).getAttribute('href').slice(4);
    const wechat=byId('wechat').querySelector('strong').textContent;
    const entries=['BEGIN:VCARD','VERSION:3.0','N:'+t('付','Fu')+';;;;','FN:'+name,
      'ORG:'+org.replaceAll(',','\\,'),'item1.TEL;TYPE=CELL,VOICE:'+phone('tel-china'),'item1.X-ABLabel:'+t('中国','China'),
      'item2.TEL;TYPE=WORK,VOICE:'+phone('tel-america'),'item2.X-ABLabel:'+t('北美','North America'),'NOTE:WeChat '+wechat,'END:VCARD',''];
    download('Lisheng-Fu.vcf','text/vcard;charset=utf-8',entries.join('\r\n'));
  };
  function draft() {
    return {format:'lisheng-rfq-1',fields:fields.map(id=>byId(id).value),rows};
  }
  function replaceDraft(data) {
    fields.forEach((id,i)=>{byId(id).value=data.fields[i];});
    rows=data.rows.map(({id,spec,quantity,unit})=>({id,spec,quantity,unit}));
    renderRows();dirty=false;
  }
  const hasEntries = () => rows.length>0 || fields.some(id=>byId(id).value);
  const validQty = v => v==='' || (/^\d{1,12}(?:\.\d{1,6})?$/.test(v) && Number(v)>0);
  function ready() {
    if (!rows.length) return false;
    const bad=rows.findIndex(row=>!validQty(row.quantity));
    if (bad>=0) {
      const input=all('[inputmode=decimal]',lines)[bad];
      input.setCustomValidity(t('数量请填正数，或留空表示待定。小数最多六位。','Enter a positive quantity with up to six decimal places, or leave it blank.'));
      input.focus();input.reportValidity();return false;
    }
    return byId('delivery').reportValidity();
  }
  const name = () => t('立圣金属-询价清单','Lisheng-RFQ')+'-'+new Date().toISOString().slice(0,10);
  byId('save').onclick=()=>{
    download(name()+'.json','application/json',JSON.stringify(draft(),null,2));
    dirty=false;notify(t('已生成草稿文件，可重新导入。','Draft created. Load the JSON file to resume.'));
  };
  byId('clear').onclick=()=>{
    if (!hasEntries() || confirm(t('确定清空当前清单和项目资料？','Clear the list and project details?'))) {
      replaceDraft({fields:['','','',''],rows:[]});byId('product').focus();
    }
  };
  byId('restore').onclick=()=>byId('draft-file').click();
  byId('draft-file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    try{
      if(file.size>500000)throw Error();
      const data=JSON.parse(await file.text());
      const fits=(v,n)=>typeof v==='string' && v.length<=n;
      if(data.format!=='lisheng-rfq-1' || !Array.isArray(data.fields) || data.fields.length!==4 ||
        !data.fields.every((v,i)=>fits(v,limits[i])) || !Array.isArray(data.rows) || data.rows.length>maxLines ||
        !data.rows.every(r=>r && product(r.id) && fits(r.spec,300) && fits(r.quantity,16) && units.has(r.unit)))throw Error();
      const date=make('input');date.type='date';date.value=data.fields[2];
      if(date.value!==data.fields[2])throw Error();
      if(hasEntries() && !confirm(t('用草稿替换当前清单？','Replace this list with the selected draft?')))return;
      replaceDraft(data);notify(t('已导入草稿。','Draft loaded.'));
    }catch{notify(t('无法识别该草稿，原清单已保留。','Invalid draft. Your current list is unchanged.'));}
  };
  const labels=()=>[t('项目名称','Project'),t('交货地点','Delivery location'),t('期望交期','Requested date'),t('其他要求','Other requirements')];
  const description=r=>(r.quantity||t('待定','TBD'))+' '+unitName(r.unit);
  if(typeof installRequests==='function'){
    installRequests({byId,make,t,list,ready,canSubmit,draft,product,description,notify,complete:()=>{dirty=false;}});
  }
  if(!document.body.classList.contains('online')){
    const openFromLink=()=>{
      if(location.hash==='#inquiry'&&!document.querySelector('dialog[open]')){
        openList();try{history.replaceState(null,'',location.pathname+location.search);}catch{ /* stays local */ }
      }
    };
    window.addEventListener('hashchange',openFromLink);openFromLink();
  }
  const reviewBox=byId('review-order');
  byId('preview-order').onclick=()=>{
    if(!ready())return;
    byId('preview-text').textContent=textList();
    list.close();reviewBox.showModal();reviewBox.querySelector('.dialog-body').scrollTop=0;
  };
  byId('resume').onclick=()=>{reviewBox.close();openList();};
  byId('save-text').onclick=()=>download(name()+'.txt','text/plain;charset=utf-8',textList());
  function textList(){
    const d=draft();
    return [t('立圣金属 · 工程询价清单','Lisheng Metal · Request for quotation'),...labels().map((label,i)=>label+'　'+(d.fields[i]||'—')),'',
      ...rows.map((r,i)=>(i+1)+'. '+product(r.id).name()+'　'+description(r)+'　'+(r.spec||'—'))].join('\n');
  }
  updateCount();
  byId('copy-final').onclick=byId('copy').onclick=async()=>{
    if(!ready())return;
    const body=textList();
    try{await navigator.clipboard.writeText(body);}
    catch{
      const copy=make('textarea');copy.value=body;(document.querySelector('dialog[open]')||list).append(copy);copy.select();
      let ok=false;
      try{ok=document.execCommand('copy');}catch{/* Use the visible list for manual copying. */}
      copy.remove();
      if(!ok&&reviewBox.open){
        window.getSelection()?.selectAllChildren(byId('preview-text'));
        notify(t('请长按选中的清单复制。','Press and hold the selected list to copy.'));
        return;
      }
      if(!ok){download(name()+'.txt','text/plain;charset=utf-8',body);notify(t('无法访问剪贴板，已改为导出文本。','Clipboard unavailable. Text file exported.'));return;}
    }
    notify(t('清单已复制，可粘贴到微信发送。','List copied. Paste it into WeChat to send.'));
  };
  byId('export').onclick=()=>{
    if(!ready())return;
    const cells=[['#',t('询价产品','Product'),t('规格与图号','Specification / drawing'),t('数量','Quantity'),t('单位','Unit'),...labels()]];
    const info=draft().fields;
    rows.forEach((r,i)=>cells.push([i+1,product(r.id).name(),r.spec,r.quantity,unitName(r.unit),...info]));
    const quote=v=>{
      const s=String(v);
      return '"'+(/^[\s\u0000-\u001f]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
    };
    download(name()+'.csv','text/csv;charset=utf-8','\ufeff'+cells.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n');
    dirty=false;notify(t('已生成询价 CSV，未对外发送。','CSV created. Nothing was submitted.'));
  };
  function preparePrint(){
    if(!list.open)return;
    const p=byId('printout'),info=draft().fields,brand=make('div',undefined,'print-brand');
    const company=make('div');
    company.append(make('b',t('成都立圣金属结构有限公司','Chengdu Lisheng Metal Structure Co., Ltd.')),
      make('p',t('付先生　中国 ','Mr. Fu　China ')+'+86 182 0047 5850　'+t('北美 ','North America ')+'+1 416 457 3476　'+t('微信 ','WeChat ')+'18200475850'));
    brand.append(document.querySelector('.brand img').cloneNode(),company);
    const title=make('div',undefined,'print-title');
    title.append(make('h1',t('立圣金属 · 工程询价清单','Lisheng Metal · Request for quotation')),
      make('span',new Date().toLocaleDateString(t('zh-CN','en-CA'))));
    p.replaceChildren(brand,title);
    const meta=make('div',undefined,'print-info');
    for(let i=0;i<3;i++){
      const cell=make('div');
      cell.append(make('small',labels()[i]),make('p',info[i]||'—'));meta.append(cell);
    }
    const table=make('table'),thead=table.createTHead().insertRow();
    for(const label of ['#',t('询价项目','Item'),t('规格与图号','Specification / drawing'),t('数量','Quantity')]){
      const cell=make('th',label);cell.scope='col';thead.append(cell);
    }
    const body=table.createTBody();
    rows.forEach((r,i)=>{
      const row=body.insertRow();
      for(const value of [i+1,product(r.id).name(),r.spec||'—',description(r)])row.insertCell().textContent=value;
    });
    p.append(meta,table,make('h3',labels()[3]),make('p',info[3]||'—'));
    p.append(make('p',t('本单用于询价，供货与交付条件须另行确认。','For quotation only. Confirm supply and delivery terms separately.'),'print-end'));
    document.body.classList.add('printing');
  }
  byId('print').onclick=()=>{if(ready()) window.print();};
  addEventListener('beforeprint',preparePrint);
  addEventListener('afterprint',()=>document.body.classList.remove('printing'));
  addEventListener('beforeunload',e=>{if(dirty&&hasEntries()){e.preventDefault();e.returnValue='';}});
})();
