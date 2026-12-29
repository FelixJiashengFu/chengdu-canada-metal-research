'use strict';
const stationPhotos = {
  images:{"3":[2200,1467],"5":[1500,1000],"6":[1500,1000],"7":[1500,1125],"8":[1279,1706],"10":[1500,1000],"11":[1500,1000],"12":[1500,1000],"13":[2200,1467],"14":[1500,1000],"15":[1500,1000],"16":[1500,1000],"17":[1500,1000],"18":[1500,1000],"19":[1500,1000],"20":[2200,1467],"22":[1500,1000],"23":[1500,1000],"24":[1500,1000],"25":[1500,1000],"26":[1500,1000],"27":[1500,1000],"28":[1500,1000],"29":[1500,1000],"30":[1500,1000],"31":[1500,1000],"32":[1500,1000],"33":[2200,1467],"34":[1500,1000],"35":[1500,1000],"36":[1500,1000],"37":[1500,1000],"38":[1500,1000],"39":[1500,1000],"40":[1500,1000],"41":[1500,1000],"42":[1500,1000],"43":[2200,1467],"44":[1500,1000],"45":[1500,1000],"46":[1500,1000],"canopy":[757,1087]},
  albums:[
    {title:["栏杆与扶手","Railings & handrails"],
     note:["分区栏杆、楼梯护栏与无障碍扶手","Glass panels, stair rails and accessible handrails"],
     shots:[
       [10,"0 0 1500 1000","R1","分区玻璃栏杆转角","Glass railing corner"],
       [3,"0 0 2200 1467","R1","不锈钢立柱与玻璃连接件","Stainless steel post and glass fittings"],
       [11,"0 0 1500 1000","R1","扶手与玻璃上沿","Handrail and glass edge"],
       [12,"0 0 1500 1000","R1","玻璃栏板夹具与横杆","Glass clamps and horizontal rail"],
       [13,"0 0 2200 1467","R1","站厅分区栏杆","Concourse partitions"],
       [20,"0 0 2200 1467","R1","楼梯与扶梯间的玻璃护栏","Balustrade between stairs and escalator"],
       [22,"0 0 1500 1000","R2","盲文扶手细节","Braille on the handrail"],
       [23,"0 0 1500 1000","R14","楼梯连续扶手","Continuous stair handrails"],
       [41,"0 0 1500 1000","R2","出入口无障碍坡道","Accessible station approach"],
       [42,"0 0 1500 1000","R2","坡道双层扶手","Two-level ramp handrails"],
       [43,"0 0 2200 1467","R13","室外栏杆转角接头","Outdoor handrail return"],
       [44,"0 0 1500 1000","R14","不锈钢管表面细节","Stainless steel tube finish"]
     ]},
    {title:["门窗与出入口","Doors & entrances"],
     note:["不锈钢门套、无障碍卫生间门与逃生门","Door surrounds, accessible doors and exit doors"],
     shots:[
       [5,"0 0 1500 1000","R4","公共卫生间不锈钢门套","Stainless steel doorway surrounds"],
       [6,"0 0 1500 1000","R4","门套与墙面收口","Door trim and wall finish"],
       [14,"0 0 1500 1000","R16","无障碍卫生间蜂窝铝板门","Aluminium honeycomb accessible toilet door"],
       [15,"0 0 1500 1000","R15","无障碍卫生间电动门开启状态","Automatic accessible toilet door in use"],
       [46,"0 0 1500 1000","R17","出入口不锈钢逃生门","Stainless steel emergency exit door"],
       ["canopy","16 48 721 281","R5","入口钢架玻璃顶棚","Glazed entrance canopy and frame"]
     ]},
    {title:["智慧客服中心","Station service counters"],
     note:["台面收口、玻璃挡板与设备接口","Counter edges, glass screens and equipment cutouts"],
     shots:[
       [33,"0 0 2200 1467","R3","智慧客服中心全貌","Station service counter"],
       [31,"0 0 1500 1000","R3","工作台面与设备接口","Counter worktop and equipment interfaces"],
       [32,"0 0 1500 1000","R3","客服标识与玻璃挡板","Service signage and glass screen"]
     ]},
    {title:["分流与隔离设施","Crowd management"],
     note:["铁马分流栏杆与伸缩带栏杆","Movable barriers and retractable stanchions"],
     shots:[
       [45,"0 0 1500 1000","R6","室外通道分流栏杆","Outdoor pedestrian barriers"],
       [24,"0 0 1500 1000","R6","不锈钢铁马分流栏杆","Portable stainless steel barriers"],
       [25,"0 0 1500 1000","R6","楼梯口铁马与底座","Base plates at a stair entrance"],
       [26,"0 0 1500 1000","R6","站厅通道隔离栏","Concourse queue dividers"],
       [34,"0 0 1500 1000","R7","安检区伸缩带栏杆","Security queue stanchions"],
       [35,"0 0 1500 1000","R7","站厅分流伸缩带","Retractable belts in the concourse"],
       [36,"0 0 1500 1000","R7","伸缩带立柱连接头","Stanchion belt connection"],
       [37,"0 0 1500 1000","R7","伸缩带标识细节","Printed belt detail"]
     ]},
    {title:["乘客服务设施","Passenger amenities"],
     note:["乘客座椅、票卡回收与垃圾分类","Seating, ticket returns and recycling stations"],
     shots:[
       [7,"0 0 1500 1125","R8","不锈钢乘客座椅","Stainless steel passenger bench"],
       [8,"0 0 1279 1706","R8","座椅侧面与支座","Bench side and supports"],
       [28,"0 0 1500 1000","R9","单程票回收箱","Ticket return box"],
       [27,"0 0 1500 1000","R10","不锈钢分类回收箱","Stainless steel recycling bins"],
       [30,"0 0 1500 1000","R10","分类箱箱体与底座","Recycling frames and base"],
       [29,"0 0 1500 1000","R10","室外分类回收箱","Outdoor waste sorting station"]
     ]},
    {title:["防汛与地面设施","Flood & floor fittings"],
     note:["防洪挡板、备品柜、检修盖板与截水沟","Flood barriers, storage, access covers and channels"],
     shots:[
       [18,"0 0 1500 1000","R11","不锈钢防汛备品柜","Flood equipment cabinet"],
       [16,"0 0 1500 1000","R11","站厅防汛备品存放区","Concourse flood equipment storage"],
       [17,"0 0 1500 1000","R18","防洪挡板与配套柜体","Flood panel and storage cabinet"],
       [19,"0 0 1500 1000","R11","防汛柜与地面预留位置","Cabinet and floor recess"],
       [40,"0 0 1500 1000","R12","地面检修盖板","Flush floor access cover"],
       [38,"0 0 1500 1000","R19","不锈钢截水沟与地面交接","Channel and floor junction"],
       [39,"0 0 1500 1000","R19","截水沟开口细节","Drainage slot detail"]
     ]}
  ]
};
const extraPhotos={
  grid:[1706,1280],folding:[1706,1280],pair:[1280,1706],retail:[1706,1280],atrium:[1280,1706]
};
Object.assign(stationPhotos.images,extraPhotos);
const buildings={
  title:['建筑门窗与护栏','Architectural doors and railings'],
  shots:[
    ['grid','0 0 1706 1280','D5','室内黑框格栅玻璃门','Black-framed interior glass doors'],
    ['folding','0 0 1706 1280','D4','折叠玻璃门开启状态','Folding doors in the open position'],
    ['pair','0 0 1280 1706','D5','西安南飞鸿商贸中心 · 双扇玻璃门','Nanfeihong Trade Center, Xi’an · Glazed doors'],
    ['retail','0 0 1706 1280','D5','商场入口门组与包边','Retail entrance doors and trim'],
    ['atrium','0 0 1280 1706','R1','中庭玻璃护栏与立柱','Atrium glass railing and posts']
  ]
};
function installGallery({byId,all,make,t,add,notify,product}) {
  const gallery=byId('gallery');
  const albums=stationPhotos.albums;
  const shots=[buildings,...albums].flatMap(album=>album.shots.map(([file,box,id,zh,en])=>({
    file,box,id,title:()=>t(zh,en),album
  })));
  const featured=[3,'grid',20,33].map(file=>shots.find(p=>p.file===file));
  let heroIndex=0, current=0, set=shots;
  // SVG images don't have native loading=lazy. Keep the original viewBox for
  // layout and attach the reference only when the cover approaches the screen.
  const deferred=new WeakMap();
  const observer='IntersectionObserver' in window ? new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting||!deferred.has(target))continue;
      observer.unobserve(target);
      target.querySelector('image').setAttribute('href',deferred.get(target));
      deferred.delete(target);
    }
  },{rootMargin:'440px'}):null;
  function picture(p,fit=false,lazy=false) {
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    const [w,h]=stationPhotos.images[p.file];
    const img=document.createElementNS(ns,'image');
    const src=Object.hasOwn(extraPhotos,p.file)?'assets/works/'+p.file+'.webp':
      'assets/station/'+(p.file==='canopy'?'canopy':'detail-'+String(p.file).padStart(2,'0'))+'.webp';
    const href=stationPhotos.files?.[p.file] || (lazy&&p.file===13?'assets/previews/13.webp':src);
    if(href!==src&&!stationPhotos.files){
      img.onerror=()=>{img.onerror=null;img.setAttribute('href',src);};
    }
    if(lazy&&observer){deferred.set(svg,href);observer.observe(svg);}
    else img.setAttribute('href',href);
    img.setAttribute('width',w);img.setAttribute('height',h);
    svg.setAttribute('viewBox',p.box);
    svg.setAttribute('preserveAspectRatio','xMidYMid slice');
    svg.setAttribute('focusable','false');svg.setAttribute('role','img');svg.setAttribute('aria-label',p.title());
    if(fit){
      const [,,width,height]=p.box.split(' ').map(Number);
      svg.style.aspectRatio=width+'/'+height;
      svg.style.width='min(100%, calc(var(--photo-height) * '+(width/height)+'))';
    }
    svg.append(img);
    return svg;
  }
  function showHero(shift=0){
    heroIndex=(heroIndex+shift+featured.length)%featured.length;
    const p=featured[heroIndex];
    byId('hero-frame').replaceChildren(picture(p));
    byId('hero-index').textContent=String(heroIndex+1).padStart(2,'0');
    byId('hero-caption').textContent=p.title();
    byId('focal-photo').setAttribute('aria-label',t('放大查看','View photo · ')+p.title());
    all('#slide-steps button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===heroIndex)));
  }
  function showPhoto(shift=0) {
    current=(current+shift+set.length)%set.length;
    const p=set[current];
    byId('gallery-title').textContent=t(...p.album.title);
    byId('number').textContent=(current+1)+' / '+set.length;
    byId('picture').replaceChildren(picture(p,true));
    byId('shot-title').textContent=p.title();
    byId('shot-note').textContent=product(p.id).prompt();
  }
  function open(items,start=0) {
    set=items;current=start;showPhoto();gallery.showModal();
  }
  function cards(){
    observer?.disconnect();
    const newer=shots.filter(p=>p.album===buildings);
    const extra=byId('work-gallery');
    extra.replaceChildren();
    for(const [n,p] of newer.entries()){
      const card=make('button',undefined,'architectural');
      card.type='button';card.setAttribute('aria-haspopup','dialog');
      card.setAttribute('aria-label',p.title());card.dataset.photo=p.file;
      const caption=make('span',undefined,'photo-text');
      caption.append(make('b',p.title()),document.querySelector('#scene-panel figcaption .ic').cloneNode(true));
      card.append(picture(p,false,true),caption);
      card.onclick=()=>open(newer,n);extra.append(card);
    }
    const container=byId('albums');
    container.replaceChildren();
    for(const album of albums){
      const items=shots.filter(p=>p.album===album);
      const card=make('button',undefined,'album');
      card.type='button';card.setAttribute('aria-haspopup','dialog');
      const frame=make('span',undefined,'photo-frame');
      frame.append(picture(items[0],false,true),make('span',items.length+t(' 张',' photos'),'photo-count'));
      const line=make('span',undefined,'category-name');
      line.append(make('strong',t(...album.title)),document.querySelector('.category-name .ic').cloneNode(true));
      card.append(frame,line,make('span',t(...album.note),'detail'));
      card.onclick=()=>open(items);
      container.append(card);
    }
  }
  function drawControls(){
    byId('slide-steps').replaceChildren(...featured.map((p,i)=>{
      const button=make('button');button.type='button';
      button.setAttribute('aria-label',t('切换至','Show ')+p.title());
      button.onclick=()=>showHero(i-heroIndex);return button;
    }));
  }
  byId('all-photos').onclick=()=>open(shots);
  byId('focal-photo').onclick=()=>open(shots,shots.indexOf(featured[heroIndex]));
  byId('hero-prev').onclick=()=>showHero(-1);
  byId('hero-next').onclick=()=>showHero(1);
  byId('photo-prev').onclick=()=>showPhoto(-1);
  byId('photo-next').onclick=()=>showPhoto(1);
  byId('add-photo').onclick=()=>{
    const shot=set[current];
    if (add(shot.id,shot.title()+' · '+t('尺寸按图','dimensions per drawing'))) {
      notify(product(shot.id).name()+t('已加入清单',' added to list'));
    }
  };
  function controls(node,change){
    let start;
    node.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();change(e.key==='ArrowLeft'?-1:1);
    });
    node.addEventListener('touchstart',e=>{
      start=e.touches.length===1?e.touches[0]:null;
    },{passive:true});
    node.addEventListener('touchend',e=>{
      if(!start)return;
      const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
      if(Math.abs(dx)>50 && Math.abs(dx)>2*Math.abs(dy))change(dx<0?1:-1);
      start=null;
    },{passive:true});
  }
  controls(gallery,showPhoto);controls(byId('hero-photo'),showHero);
  return {
    refresh(){drawControls();showHero();cards();},
    pictureFor:id=>picture(shots.find(p=>p.file===id),false,true),
    openPhoto:id=>open(shots,shots.findIndex(p=>p.file===id))
  };
}
