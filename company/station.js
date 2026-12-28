'use strict';
// Each viewBox frames a supplied photo, including individual panels on brochure pages.
const stationPhotos = {
  images: {
    'rail-joint':[767,533],canopy:[757,1087],'portal-face':[763,549],portal:[751,527],
    seat:[571,797],'seat-front':[434,384],guard:[1320,764],flood:[1198,822],
    storage:[1081,819],threshold:[1018,324],stairs:[919,921],braille:[1099,876],
    steps:[898,1442],queue:[1320,1718],bins:[767,942],ticket:[870,943],desk:[888,486],
    'desk-inside':[891,1211],belt:[881,1264],'belt-hall':[1092,1513],
    'service-door':[1039,707],outdoor:[1252,1278],ramp:[754,1172],floor:[1320,274]
  },
  albums:[
    {
      cover:1,
      title:['栏杆与扶手','Railings & handrails'],
      note:['玻璃栏板、楼梯扶手与无障碍坡道','Glass balustrades, stair rails and accessible ramps'],
      shots:[
        ['rail-joint','29 32 693 461','R1','玻璃栏板连接节点','Glass balustrade fittings'],
        ['stairs','16 39 880 859','R1','楼梯玻璃栏杆与不锈钢扶手','Stair balustrade and stainless steel handrail'],
        ['braille','38 15 1033 794','R2','扶手上的盲文标识','Braille detail on a handrail'],
        ['steps','9 52 856 1272','R1','楼梯两侧的连续扶手','Continuous rails on both sides of a staircase'],
        ['guard','14 18 460 350','R1','站厅转角栏杆','Corner detail of a concourse railing'],
        ['ramp','14 634 718 474','R2','室外坡道双层扶手','Two-level ramp handrails'],
        ['ramp','11 33 719 478','R2','电梯入口无障碍坡道','Accessible approach to a station lift']
      ]
    },
    {
      title:['站厅客服中心','Station service counters'],
      note:['服务台、工作区与台面收口','Service desks, work areas and counter edges'],
      shots:[
        ['desk','12 44 816 406','R3','站厅客服中心','Concourse customer service desk'],
        ['desk-inside','12 28 852 494','R3','客服工作台与设备接口','Worktop and equipment interfaces'],
        ['desk-inside','10 685 850 506','R3','客服台标识与玻璃挡板','Counter signage and glass screen']
      ]
    },
    {
      title:['出入口与门套','Entrances & door surrounds'],
      note:['不锈钢门窗、门套与墙面衔接','Stainless steel doors, trim and wall junctions'],
      shots:[
        ['portal','22 23 720 478','R4','站内通道金属门套','Metal surrounds in the station passage'],
        ['service-door','29 24 990 655','R4','站房金属门与百叶','Station door and louvres'],
        ['portal-face','14 40 720 478','R4','金属包边与墙板收口','Trim and cladding junctions'],
        ['canopy','16 48 721 281','R5','出入口钢架玻璃顶棚','Glazed entrance canopy and frame']
      ]
    },
    {
      title:['客流引导设施','Passenger flow control'],
      note:['固定隔离栏、移动护栏与伸缩带','Fixed barriers, portable rails and retractable belts'],
      shots:[
        ['outdoor','13 41 1233 1228','R6','站外通道隔离栏','Outdoor pedestrian barriers'],
        ['queue','66 74 1134 755','R6','站内移动式围栏','Movable concourse barriers'],
        ['queue','67 910 1131 750','R6','楼梯口分流栏杆','Stair entrance queue divider'],
        ['belt','22 19 585 548','R7','安检区伸缩带栏杆','Retractable security queue barrier'],
        ['belt-hall','254 146 591 546','R7','站厅排队伸缩带','Concourse queuing belts']
      ]
    },
    {
      title:['乘客服务设施','Passenger amenities'],
      note:['站台座椅、票卡回收与分类箱','Platform seating, ticket returns and recycling bins'],
      shots:[
        ['seat','18 31 522 698','R8','站台候车座椅','Platform bench'],
        ['seat-front','3 38 411 308','R8','座椅支座与横杆','Bench supports and crossbar'],
        ['ticket','9 29 840 487','R9','单程票回收箱','Single-journey ticket return box'],
        ['bins','18 432 740 485','R10','站内分类回收箱','Indoor recycling station'],
        ['ticket','9 544 840 382','R10','站外分类回收箱','Outdoor recycling station']
      ]
    },
    {
      title:['防汛与地面设施','Flood & floor fittings'],
      note:['防汛备品柜、嵌槽与检修盖板','Equipment cabinets, floor channels and access covers'],
      shots:[
        ['storage','3 29 1053 770','R11','不锈钢防汛备品柜','Stainless steel flood equipment cabinets'],
        ['flood','30 40 1160 768','R11','防汛备品存放区','Flood equipment storage area'],
        ['threshold','11 4 1000 286','R12','地面预留槽细节','Recessed floor channel'],
        ['floor','438 4 392 248','R12','线性嵌槽','Linear floor joint'],
        ['floor','872 4 390 248','R12','地面检修盖板','Flush access cover']
      ]
    }
  ]
};

function installGallery({byId,all,make,t,add,notify,product}) {
  const gallery=byId('gallery');
  const albums=stationPhotos.albums;
  const shots=albums.flatMap(album=>album.shots.map(([file,box,id,zh,en])=>({
    file,box,id,title:()=>t(zh,en),album
  })));
  const featured=['braille','stairs','outdoor'].map(file=>shots.find(p=>p.file===file));
  let heroIndex=0, current=0, set=shots;
  function picture(p,fit=false) {
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    const [w,h]=stationPhotos.images[p.file];
    const img=document.createElementNS(ns,'image');
    img.setAttribute('href',stationPhotos.files?.[p.file] || 'assets/station/'+p.file+'.webp');
    img.setAttribute('width',w);img.setAttribute('height',h);
    svg.setAttribute('viewBox',p.box);
    svg.setAttribute('preserveAspectRatio','xMidYMid slice');
    svg.setAttribute('role','img');svg.setAttribute('aria-label',p.title());
    if(fit){
      const [,,width,height]=p.box.split(' ').map(Number);
      svg.style.aspectRatio=width+'/'+height;
      // Small source crops stop at 1.3x so they stay crisp.
      svg.style.width='min(100%, '+Math.round(width*1.3)+'px, calc(var(--photo-height) * '+(width/height)+'))';
    }
    svg.append(img);
    return svg;
  }
  function showHero(shift=0){
    heroIndex=(heroIndex+shift+featured.length)%featured.length;
    const p=featured[heroIndex];
    byId('focal-photo').replaceChildren(picture(p));
    byId('hero-index').textContent=(heroIndex+1)+' / '+featured.length;
    byId('hero-caption').textContent=p.title();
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
    const container=byId('albums');
    container.replaceChildren();
    for(const album of albums){
      const items=shots.filter(p=>p.album===album);
      // The first album leads the grid; cover picks the shot that holds up at that size.
      const start=album.cover||0;
      const card=make('button',undefined,album===albums[0]?'album lead':'album');
      card.type='button';card.setAttribute('aria-haspopup','dialog');
      const frame=make('span',undefined,'photo-frame');
      frame.append(picture(items[start]));
      const line=make('span',undefined,'category-name');
      line.append(make('strong',t(...album.title)),make('span',items.length+t(' 张',' photos'),'photo-count'));
      card.append(frame,line,make('span',t(...album.note),'detail'));
      card.onclick=()=>open(items,start);
      container.append(card);
    }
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
  return ()=>{showHero();cards();};
}
