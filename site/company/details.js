'use strict';
// A short burst of welding sparks answers a completed action. It never plays on its own.
function weldSparks(target){
  if(!target||matchMedia('(prefers-reduced-motion:reduce)').matches||!target.animate)return;
  const box=target.getBoundingClientRect();
  const layer=document.createElement('div');
  layer.className='sparks';layer.setAttribute('aria-hidden','true');
  layer.style.left=box.left+box.width/2+'px';layer.style.top=box.top+box.height/2+'px';
  (document.querySelector('dialog[open]')||document.body).append(layer);
  for(let i=0;i<16;i++){
    const spark=document.createElement('i'),angle=Math.PI*(1.05+.9*Math.random()),reach=34+Math.random()*62;
    const x=Math.cos(angle)*reach,y=Math.sin(angle)*reach,turn=Math.atan2(y,x)*180/Math.PI;
    layer.append(spark);
    spark.animate([
      {transform:'rotate('+turn+'deg) scaleX(.4)',opacity:1},
      {transform:'translate('+x+'px,'+y+'px) rotate('+turn+'deg) scaleX(1)',opacity:1,offset:.55},
      {transform:'translate('+x*1.25+'px,'+(y*.75+46)+'px) rotate(75deg) scaleX(.3)',opacity:0}
    ],{duration:620+Math.random()*380,easing:'cubic-bezier(.15,.7,.4,1)',fill:'forwards'});
  }
  setTimeout(()=>layer.remove(),1100);
}

function installDetails({byId:$,all,make,t,add,notify,product,materials,projects,shotsFor,pictureFor,thumbFor,openPhoto,openSet,openList}){
  const sheet=$('sheet'),body=$('sheet-body'),foot=$('sheet-actions'),back=$('sheet-back');
  let trail=[],redraw=null;
  const say=pair=>t(...pair);
  const icon=name=>{
    const node=document.createElementNS('http://www.w3.org/2000/svg','svg');
    node.setAttribute('class','ic');node.setAttribute('aria-hidden','true');
    const use=document.createElementNS(node.namespaceURI,'use');use.setAttribute('href','#'+name);node.append(use);return node;
  };
  const button=(text,cls,action)=>{const b=make('button',text,cls);b.type='button';b.onclick=action;return b;};
  const block=(title,...nodes)=>{const s=make('section',undefined,'sheet-block');s.append(make('h3',title),...nodes);return s;};
  const list=(items,cls)=>{const ul=make('ul',undefined,cls);for(const x of items){const li=make('li');li.append(x);ul.append(li);}return ul;};
  const cite=keys=>{
    const p=make('p',undefined,'sheet-refs');
    for(const key of keys){
      const [label,url]=references[key],a=make('a',say(label)+' ↗');
      a.href=url;a.target='_blank';a.rel='noopener noreferrer';p.append(a);
    }
    return p;
  };
  function present(draw,{keep=false}={}){
    if(!keep&&sheet.open&&redraw)trail.push(redraw);
    if(!sheet.open)trail=[];
    redraw=draw;body.replaceChildren();foot.replaceChildren();
    draw();
    back.hidden=!trail.length;
    for(const other of all('dialog[open]'))if(other!==sheet)other.close();
    if(!sheet.open)sheet.showModal();
    body.scrollTop=0;
  }
  back.onclick=()=>{const last=trail.pop();if(last)present(last,{keep:true});};
  sheet.addEventListener('close',()=>{if(!sheet.open){redraw=null;trail=[];}});
  const heading=(title,note)=>{$('sheet-title').textContent=title;if(note)body.append(make('p',note,'sheet-lead'));};
  const viewList=()=>button(t('查看询价清单','View RFQ list'),'outline',openList);
  function addButton(id,spec,label){
    const b=button(label||t('加入询价清单','Add to list'),'primary',()=>{
      if(!add(id,spec))return;
      b.textContent=t('已加入，再加一行','Added. Add another');
      weldSparks(b);notify(product(id).name()+t('已加入清单',' added to list'));
    });
    return b;
  }
  const productLink=id=>{
    const b=button(undefined,'chip',()=>openProduct(id));
    b.append(make('span',product(id).name()),icon('arrow'));return b;
  };
  function photoStrip(shots){
    const strip=make('div',undefined,'sheet-photos');
    shots.slice(0,8).forEach((shot,i)=>{
      const b=button(undefined,'sheet-photo',()=>openSet(shots,i));
      b.setAttribute('aria-label',t('放大查看','View photo · ')+shot.title());
      b.append(pictureFor(shot.file));strip.append(b);
    });
    return strip;
  }
  function openProduct(id){
    present(()=>{
      const item=product(id),note=productNotes[id],shots=shotsFor(id);
      heading(item.name(),say(note.what));
      if(shots.length)body.append(photoStrip(shots));
      body.append(block(t('常见位置','Typical places'),make('p',say(note.use))));
      const wanted=item.prompt().split(t('、',', ')).flatMap(s=>s.split(t('与',' and '))).map(s=>s.trim()).filter(Boolean);
      body.append(block(t('询价时请写','Include in your request'),list(wanted,'ticks')));
      const tip=make('p',say(note.tip),'sheet-tip');body.append(block(t('量尺提示','Before you measure'),tip));
      if(note.std){
        const rules=note.std.map(key=>{const div=make('div');div.append(make('p',say(codeNotes[key].text)),cite(codeNotes[key].refs));return div;});
        body.append(block(t('标准与依据','Codes and sources'),...rules,make('p',t('摘自公开页面，供核对图纸时参考。实际要求以项目设计和当地主管部门为准。','Read from public pages to help compare drawings. The project design and local authority govern.'),'sheet-fine')));
      }
      if(note.tool)body.append(button(t('用算量工具估重量','Estimate the weight'),'text-link',()=>{sheet.close();showTool(note.tool);$('estimate').scrollIntoView();}));
      const used=projects.filter(row=>row[7].split(' ').includes(id));
      if(used.length)body.append(block(t('列有同类产品的工程','Projects listing this type'),list(used.map(row=>button(t(row[2],row[3]),'link',()=>openProject(row[0]))),'plain')));
      const near=materials.filter(m=>m.group===item.group&&m.id!==id).slice(0,4);
      if(near.length){const row=make('div',undefined,'chips');row.append(...near.map(m=>productLink(m.id)));body.append(block(t('同类产品','Related products'),row));}
      foot.append(viewList(),addButton(id,t('规格待补充','Specifications to follow')));
    });
  }
  function openProject(id){
    present(()=>{
      const row=projects.find(p=>p[0]===id),note=projectNotes[id],codes=row[7]?row[7].split(' '):[];
      heading(t(row[2],row[3]),t(row[4],row[5])+(row[4]===note.place[0]?'':' · '+say(note.place)));
      if(row[9]){
        const b=button(undefined,'sheet-hero',()=>openPhoto(row[9]));
        b.setAttribute('aria-label',t('查看实拍 · ','View photograph · ')+t(row[2],row[3]));
        b.append(pictureFor(row[9]));body.append(b);
      }
      if(note.facts.length){
        const facts=make('dl',undefined,'facts');
        for(const [name,value] of note.facts){const div=make('div');div.append(make('dt',say(name)),make('dd',say(value)));facts.append(div);}
        body.append(facts);
      }
      body.append(make('p',say(note.text)));
      if(note.refs.length)body.append(cite(note.refs));
      body.append(make('p',note.refs.length?
        t('公开报道按项目名称查得，介绍的是整个项目。立圣的供货范围以公司资料为准，未据此推断数量、金额或验收。','Reports were matched by project name and describe the whole project. Lisheng’s scope follows the company’s own records. Quantities, value and acceptance are not implied.'):
        t('暂未找到可公开核对的项目报道，这里只列公司提供的名称和范围。','No public report was found for this project. Only the name and scope supplied by the company are shown.'),'sheet-fine'));
      if(codes.length){
        const row2=make('div',undefined,'chips');row2.append(...codes.map(productLink));
        body.append(block(t('涉及的产品','Products involved'),row2));
        foot.append(viewList(),button(t('按同类项目询价','Request something similar'),'primary',()=>{
          for(const code of codes)if(!add(code,t('参考','Reference: ')+t(row[2],row[3])+' · '+t('按本项目图纸','use my project drawings')))break;
          openList();
        }));
      }else{
        foot.append(button(t('看看全部产品','Browse all products'),'outline',()=>openCatalogue()),viewList());
      }
      const order=projects.map(p=>p[0]),at=order.indexOf(id),next=projects[(at+1)%projects.length];
      body.append(button(t('下一个项目　','Next project　')+t(next[2],next[3]),'text-link',()=>{redraw=null;openProject(next[0]);}));
    });
  }
  const families=[['','全部','All'],['rail','栏杆扶手','Railings'],['door','门系统','Doors'],['desk','服务台','Counters'],['barrier','分流设施','Barriers'],['amenity','乘客设施','Amenities'],['floor','防汛地面','Flood and floor'],['custom','定制加工','Custom'],['steel','钢材','Steel'],['aluminium','铝材','Aluminium'],['glass','玻璃','Glass'],['openings','铝门窗','Windows']];
  const plain=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
  function openCatalogue(group='',word=''){
    present(function draw(){
      heading(t('全部产品','All products'));
      const box=make('input');box.type='search';box.value=word;box.maxLength=40;box.placeholder=t('搜索产品、用途或材料','Search products, uses or materials');box.setAttribute('aria-label',box.placeholder);
      const tabs=make('div',undefined,'catalogue-tabs'),out=make('div',undefined,'catalogue'),count=make('p',undefined,'sheet-fine');
      count.setAttribute('role','status');
      const fill=()=>{
        const key=plain(word);
        const found=materials.filter(m=>(!group||m.group===group)&&plain([m.id,m.name(),m.prompt(),...productNotes[m.id].what,...productNotes[m.id].use].join(' ')).includes(key));
        count.textContent=found.length?t('共 '+found.length+' 种，点开看说明','Showing '+found.length+'. Select one for details'):t('没有找到。换个说法试试，或选“定制不锈钢构件”。','Nothing found. Try another word, or choose custom stainless steel components.');
        out.replaceChildren(...found.map(m=>{
          const b=button(undefined,'catalogue-item',()=>openProduct(m.id)),shot=shotsFor(m.id)[0],words=make('span');
          const thumb=make('span',undefined,'thumb');
          if(shot)thumb.append(thumbFor(shot));
          else if(['steel','aluminium','glass','openings'].includes(m.group)){thumb.className='thumb crop '+m.group;thumb.append(make('span'));}
          else thumb.append(icon('plus'));
          words.append(make('b',m.name()),make('small',say(productNotes[m.id].use)));
          b.append(thumb,words,icon('arrow'));return b;
        }));
        for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.group===group));
      };
      for(const [key,zh,en] of families){const b=button(t(zh,en),'filter-chip',()=>{group=key;fill();});b.dataset.group=key;tabs.append(b);}
      box.oninput=()=>{word=box.value.trim();fill();};
      body.append(box,tabs,count,out);fill();foot.append(viewList());
    });
  }
  const dayMs=86400000;
  function openCredential(index){
    present(()=>{
      const note=credentialNotes[index],row=all('#qualifications .credentials>div')[index];
      heading(row.querySelector('strong').textContent,say(note.means));
      const end=Date.parse(note.until+'T23:59:59+08:00'),now=Date.now(),left=Math.ceil((end-now)/dayMs);
      const clock=make('div',undefined,'validity');
      clock.append(make('strong',left>0?left.toLocaleString(t('zh-CN','en-CA'))+t(' 天',' days'):t('证载日期已过','Listed date has passed')),
        make('span',t('距证载到期日 ','until the listed expiry, ')+note.until.replaceAll('-','.')));
      if(note.from){
        const start=Date.parse(note.from+'T00:00:00+08:00'),bar=make('progress');
        bar.max=end-start;bar.value=Math.max(0,Math.min(end-start,now-start));
        bar.setAttribute('aria-label',t('证载有效期已过去的比例','Share of the listed validity already elapsed'));clock.append(bar);
      }
      body.append(clock,block(t('证书覆盖','Covers'),list([say(note.covers)],'ticks')),
        block(t('证书不覆盖','Does not cover'),list([say(note.excludes)],'crosses')));
      body.append(block(t('自己核实','Check it yourself'),make('p',t('在下方平台输入企业全称或统一社会信用代码 91510106667566627H，看证书状态和范围是否一致。天数按您设备的日期计算，不代表证书当前有效。',
        'Search the platform by company name or credit code 91510106667566627H and compare the status and scope. The day count uses your device’s date and does not confirm that the certificate is currently valid.')),cite(note.refs)));
      foot.append(button(t('复制信用代码','Copy credit code'),'outline',()=>copy('91510106667566627H')));
      const next=(index+1)%credentialNotes.length;
      foot.append(button(t('下一项证书','Next certificate'),'primary',()=>{redraw=null;openCredential(next);}));
    });
  }
  const prepared=processNotes.map(()=>new Set());
  function openStep(index){
    present(()=>{
      const note=processNotes[index],item=all('#process li')[index],done=prepared[index];
      heading(item.querySelector('h3').textContent,item.querySelector('p').textContent);
      const status=make('p',undefined,'sheet-fine');status.setAttribute('role','status');
      const box=make('div',undefined,'prep');
      const tell=()=>{status.textContent=done.size===note.give.length?t('这一步的资料齐了。','Everything for this step is ready.'):t('已备 '+done.size+' / '+note.give.length+' 项',done.size+' of '+note.give.length+' ready');};
      note.give.forEach((pair,i)=>{
        const label=make('label'),tick=make('input');tick.type='checkbox';tick.checked=done.has(i);
        tick.onchange=()=>{if(tick.checked)done.add(i);else done.delete(i);tell();if(done.size===note.give.length)weldSparks(tick);};
        label.append(tick,make('span',say(pair)));box.append(label);
      });
      tell();
      body.append(block(t('您可以先备好','What to prepare'),box,status),block(t('这一步要谈定','Settle at this step'),make('p',say(note.settle))),block(t('容易忽略','Often missed'),make('p',say(note.watch),'sheet-tip')));
      foot.append(button(t('复制这份准备清单','Copy this checklist'),'outline',()=>copy(item.querySelector('h3').textContent+'\n'+note.give.map((p,i)=>(done.has(i)?'☑ ':'□ ')+say(p)).join('\n'))));
      if(index<processNotes.length-1)foot.append(button(t('下一步','Next step'),'primary',()=>{redraw=null;openStep(index+1);}));
      else foot.append(button(t('打开询价清单','Open RFQ list'),'primary',openList));
    });
  }
  async function copy(text){
    try{await navigator.clipboard.writeText(text);notify(t('已复制','Copied'));}
    catch{
      const area=make('textarea');area.value=text;(document.querySelector('dialog[open]')||document.body).append(area);area.select();
      let ok=false;try{ok=document.execCommand('copy');}catch{/* The text stays visible on the page. */}
      area.remove();notify(ok?t('已复制','Copied'):t('无法访问剪贴板，请手动选择文字复制。','Clipboard unavailable. Select the text to copy it.'));
    }
  }
  all('[data-copy]').forEach(b=>{b.onclick=()=>copy(b.dataset.copy);});
  all('[data-cred]').forEach(b=>{b.onclick=()=>openCredential(+b.dataset.cred);});
  all('[data-step]').forEach(b=>{b.onclick=()=>openStep(+b.dataset.step);});
  all('[data-product]').forEach(b=>{b.onclick=()=>openProduct(b.dataset.product);});

  // Close-up photographs: every numbered point is also a row in the list beside it.
  let view=0,point=0;const seen=new Set();
  function showPoint(i,focus=false){
    point=i;const [,,id,title,text]=closeUps[view].points[i];
    all('#closeup-photo .dot').forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    all('#closeup-list button').forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    $('closeup-text').replaceChildren(make('h4',say(title)),make('p',say(text)));
    const more=button(t('了解','About ')+product(id).name(),'text-link',()=>openProduct(id));more.append(icon('arrow'));$('closeup-text').append(more);
    seen.add(view+'-'+i);
    const total=closeUps.reduce((n,c)=>n+c.points.length,0);
    $('closeup-progress').textContent=seen.size===total?t('全部看点都看过了，好眼力。','You found every detail. Sharp eyes.'):t('已看 '+seen.size+' / '+total+' 处',seen.size+' of '+total+' details viewed');
    if(focus)all('#closeup-photo .dot')[i].focus({preventScroll:true});
    if(seen.size===total&&!showPoint.done){showPoint.done=true;weldSparks($('closeup-progress'));}
  }
  function showCloseUp(i){
    view=i;const c=closeUps[i],stage=$('closeup-photo');
    all('#closeup-tabs button').forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    const svg=pictureFor(c.file);stage.replaceChildren(svg);
    const [w,h]=stationPhotos.images[c.file];stage.style.aspectRatio=w+'/'+h;
    c.points.forEach(([x,y,,title],n)=>{
      const dot=button(String(n+1),'dot',()=>{showPoint(n);});
      dot.style.left=x+'%';dot.style.top=y+'%';dot.setAttribute('aria-label',say(title));stage.append(dot);
    });
    $('closeup-list').replaceChildren(...c.points.map(([,,,title],n)=>{
      const b=button(undefined,'',()=>showPoint(n));b.append(make('i',String(n+1)),make('span',say(title)));return b;
    }));
    showPoint(0);
  }
  function drawCloseUps(){
    const keep=point;
    $('closeup-tabs').replaceChildren(...closeUps.map((c,i)=>button(say(c.title),'filter-chip',()=>showCloseUp(i))));
    showCloseUp(view);showPoint(keep);
  }
  $('closeup-photo').addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    const n=closeUps[view].points.length;e.preventDefault();showPoint((point+(e.key==='ArrowRight'?1:-1)+n)%n,true);
  });

  // Quantity helpers. Geometry and density only, with the assumptions printed beside each answer.
  let tool='rail';
  const tools={
    rail:{fields:[['len','总长','Total length','m',12,.5,500],['gap','立柱最大间距','Maximum post spacing','m',1.2,.3,3],['high','栏杆高度','Rail height','mm',1100,300,2000]],
      solve({len,gap,high}){
        const bays=Math.max(1,Math.ceil(len/gap-1e-9)),step=len/bays,area=len*high/1000;
        return {main:t((bays+1)+' 根立柱',(bays+1)+' posts'),rows:[[t('分成','Bays'),t(bays+' 跨',String(bays))],[t('实际间距','Actual spacing'),step.toFixed(3)+' m'],[t('立面面积','Elevation area'),area.toFixed(2)+' m²']],
          note:high<1070?t('低于两国条文中常见的 1,070–1,100 mm。用在临空处时请先问设计单位。','Below the 1,070–1,100 mm found in both countries’ codes. Ask the designer before using it at a drop.'):t('按直线段、两端都有立柱计算。转角、门口和扶手延伸段另加，结构强度由设计单位复核。','Assumes one straight run with a post at each end. Add for corners, gates and extensions. Strength is for the designer to check.'),
          spec:t('总长 '+len+' m，高 '+high+' mm，约 '+(bays+1)+' 根立柱，间距 '+step.toFixed(2)+' m','Length '+len+' m, height '+high+' mm, about '+(bays+1)+' posts at '+step.toFixed(2)+' m'),id:'R1',qty:len,unit:'m',draw:railDrawing(len,high,bays)};
      }},
    glass:{fields:[['w','宽','Width','mm',1500,100,6000],['h','高','Height','mm',1100,100,6000],['th','玻璃总厚','Total glass thickness','mm',12,3,60],['n','片数','Panes','',10,1,5000,1]],
      solve({w,h,th,n}){
        const area=w*h/1e6,one=area*th*2.5,all=one*n;
        return {main:one.toFixed(1)+t(' kg / 片',' kg each'),rows:[[t('单片面积','Area per pane'),area.toFixed(3)+' m²'],[t('合计面积','Total area'),(area*n).toFixed(2)+' m²'],[t('合计重量','Total weight'),weight(all)]],
          note:t('按每毫米厚 2.5 kg/m² 计算，夹胶片重量很小，未计入。例如 6+6 夹胶玻璃的总厚填 12。','Uses 2.5 kg/m² per millimetre. The interlayer is light and left out. For 6+6 laminated glass, enter 12.'),
          spec:t('宽 '+w+' × 高 '+h+' mm，玻璃总厚 '+th+' mm，共 '+n+' 片',w+' × '+h+' mm, '+th+' mm glass in total, '+n+' panes'),id:'M4',qty:+(area*n).toFixed(3),unit:'m²',draw:pandas(one,t('单片','One pane')),fun:one};
      }},
    tube:{fields:[['a','截面宽','Width','mm',100,10,600],['b','截面高','Depth','mm',50,10,600],['th','壁厚','Wall thickness','mm',4,.5,30],['len','每根长度','Length each','m',6,.1,24],['n','根数','Pieces','',20,1,5000,1]],
      check:({a,b,th})=>th*2<Math.min(a,b)||t('壁厚的两倍要小于截面的短边。','Twice the wall thickness must be less than the shorter side.'),
      solve({a,b,th,len,n}){
        const metre=(a*b-(a-2*th)*(b-2*th))*7850/1e6,one=metre*len;
        return {main:metre.toFixed(2)+' kg/m',rows:[[t('单根重量','Weight each'),one.toFixed(1)+' kg'],[t('总长','Total length'),(len*n).toFixed(1)+' m'],[t('合计重量','Total weight'),weight(one*n)]],
          note:t('按钢密度 7,850 kg/m³ 和直角截面计算。实际圆角管略轻，结算以检尺或过磅为准。','Uses 7,850 kg/m³ and square corners. Real tubes with rounded corners weigh slightly less. Settle on measured or scale weight.'),
          spec:t('矩管 '+a+'×'+b+'×'+th+' mm，每根 '+len+' m，共 '+n+' 根','Tube '+a+'×'+b+'×'+th+' mm, '+len+' m each, '+n+' pieces'),id:'M2',qty:+(one*n/1000).toFixed(3),unit:'t',draw:pandas(one*n,t('合计','Total'))};
      }}
  };
  const values={rail:{},glass:{},tube:{}};
  const weight=kg=>kg>=1000?(kg/1000).toFixed(2)+' t':kg.toFixed(1)+' kg';
  const svgNode=(tag,attrs)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
  function railDrawing(len,high,bays){
    const shown=Math.min(bays,24),w=640,h=190,svg=svgNode('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':t('栏杆立面示意','Railing elevation')});
    const step=(w-40)/shown,rise=48+Math.max(0,Math.min(1,(high-300)/1700))*92,base=h-24,top=base-rise;
    for(let i=0;i<shown;i++)svg.append(svgNode('rect',{x:20+i*step+6,y:top+13,width:Math.max(2,step-12),height:Math.max(8,rise-22),class:'pane'}));
    for(let i=0;i<=shown;i++)svg.append(svgNode('rect',{x:20+i*step-2.5,y:top,width:5,height:rise,class:'post'}));
    svg.append(svgNode('line',{x1:12,x2:w-12,y1:top,y2:top,class:'railing'}),svgNode('line',{x1:0,x2:w,y1:base,y2:base,class:'ground'}));
    const label=svgNode('text',{x:w/2,y:h-5,'text-anchor':'middle'});label.textContent=bays>shown?t('图中只画前 '+shown+' 跨','First '+shown+' bays shown'):t('示意图，高度比例已放大','Sketch, height exaggerated');svg.append(label);
    return svg;
  }
  // A friendly scale: an adult giant panda is taken as 100 kg.
  function pandas(kg,label){
    const count=kg/100,box=make('div',undefined,'pandas'),row=make('div');
    const whole=Math.min(12,Math.floor(count)),part=count-Math.floor(count);
    row.setAttribute('aria-hidden','true');
    const face=share=>{const s=make('i','🐼');s.style.setProperty('--share',share*100+'%');return s;};
    for(let i=0;i<whole;i++)row.append(face(1));
    if(whole<12&&(part>.04||!whole))row.append(face(Math.max(.08,part)));
    if(count>12)row.append(make('b','×'+Math.round(count).toLocaleString('en-CA')));
    box.append(row,make('p',label+t('约等于 ',' is about ')+(count<10?count.toFixed(1):Math.round(count).toLocaleString('en-CA'))+t(' 只大熊猫，按每只 100 kg 计。',' giant pandas at 100 kg each.')));
    return box;
  }
  function calculate(){
    const spec=tools[tool],data={},out=$('estimate-result');let bad='';
    for(const [key,zh,en,unit,start,min,max,whole] of spec.fields){
      const input=$('est-'+key),n=Number(input.value);values[tool][key]=input.value;
      const wrong=input.value.trim()===''||!Number.isFinite(n)||n<min||n>max||Boolean(whole&&!Number.isInteger(n));
      input.setAttribute('aria-invalid',String(wrong));
      if(wrong&&!bad)bad=t(zh+'请填 '+min+' 到 '+max+(whole?' 之间的整数':' 之间的数')+(unit?'，单位 '+unit:'')+'。',en+': enter a '+(whole?'whole number':'number')+' from '+min+' to '+max+(unit?' '+unit:'')+'.');
      data[key]=n;
    }
    if(!bad&&spec.check){const ok=spec.check(data);if(ok!==true)bad=ok;}
    out.replaceChildren();
    if(bad){out.append(make('p',bad,'est-error'));return;}
    const r=spec.solve(data),facts=make('dl',undefined,'facts');
    for(const [k,v] of r.rows){const d=make('div');d.append(make('dt',k),make('dd',v));facts.append(d);}
    const put=button(t('把结果写进询价清单','Put this in my RFQ list'),'primary',()=>{
      if(add(r.id,r.spec,r.qty>0?String(r.qty):'',r.unit)){weldSparks(put);notify(product(r.id).name()+t('已连同数量加入清单',' added with quantity'));}
    });
    out.append(make('strong',r.main,'est-main'),facts,r.draw,make('p',r.note,'sheet-fine'),put);
  }
  function showTool(name){
    tool=name;all('#estimate-tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===name)));
    $('estimate-fields').replaceChildren(...tools[name].fields.map(([key,zh,en,unit,start,min,max,whole])=>{
      const label=make('label'),input=make('input'),wrap=make('span',undefined,'with-unit');
      input.id='est-'+key;input.type='text';input.inputMode=whole?'numeric':'decimal';input.autocomplete='off';input.maxLength=8;input.value=values[name][key]??start;
      input.oninput=calculate;wrap.append(input,make('i',unit));label.append(make('span',t(zh,en)),wrap);return label;
    }));
    calculate();
  }
  function drawTools(){
    $('estimate-tabs').replaceChildren(...[['rail','栏杆分跨','Railing bays'],['glass','玻璃重量','Glass weight'],['tube','矩管重量','Tube weight']].map(([key,zh,en])=>{
      const b=button(t(zh,en),'filter-chip',()=>showTool(key));b.dataset.tool=key;return b;
    }));
    showTool(tool);
  }
  $('choose-another').onclick=()=>openCatalogue();
  return {openProduct,openProject,openCatalogue,refresh(){drawCloseUps();drawTools();if(sheet.open&&redraw)present(redraw,{keep:true});}};
}
