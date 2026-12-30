'use strict';
// One column of the study is on screen at a time. Moving to another slides sideways,
// keeps its address, and remembers where each column was left. Without this script the
// same sections still open through their anchors.
const portalViews = (() => {
  const root = document.getElementById('views');
  const views = [...root.children].filter(el => el.classList.contains('view'));
  const primary = document.getElementById('primary');
  const secondary = document.getElementById('secondary');
  const pager = document.getElementById('pager');
  const tabs = [...primary.querySelectorAll('a')];
  const rows = [...secondary.querySelectorAll('[data-group]')];
  const steps = rows.flatMap(row => [...row.querySelectorAll('a')]);
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const instant = top => window.scrollTo({ top, behavior: 'instant' });
  const viewOf = node => (node === document.body ? views[0] : node?.closest?.('.view'));
  const find = hash => {
    try {
      return document.getElementById(decodeURIComponent(hash.replace(/^#/, ''))) || null;
    } catch {
      return null;
    }
  };
  // Each view reads as a page of its own, so it is announced with a title of its own.
  const title = document.createElement('h1');
  title.id = 'view-title';
  title.className = 'visually-hidden';
  let current = views[0],
    running = null,
    aim = null,
    base = document.title;

  // The other pages need more characters in Kaiti than the first one. Fetch them at the first
  // sign of use, so that a page slides in with its type already in place.
  const fetchType = () => {
    if (document.documentElement.lang === 'en' || navigator.connection?.saveData) return;
    // The face that answers for every other character belongs to the project list, which loads it itself.
    for (const face of document.fonts || [])
      if (/^"?Lisheng Kai"?$/.test(face.family) && !/2E80-9FFF/i.test(face.unicodeRange)) face.load().catch(() => {});
  };
  for (const sign of ['pointerdown', 'keydown', 'scroll'])
    addEventListener(sign, fetchType, { once: true, passive: true });

  // ---- names, tabs and the page turner
  const stepOf = view => steps.find(a => viewOf(find(a.hash)) === view);
  const tabOf = view => tabs.find(a => a.dataset.group === view.dataset.group);
  function nameOf(view) {
    const tab = tabOf(view)?.textContent.trim() || '',
      step = stepOf(view)?.textContent.trim();
    return step ? [tab, step] : ['', tab];
  }
  const addressOf = view => (stepOf(view) || tabOf(view)).hash;
  function ink(bar, link) {
    const mark = bar.querySelector('.ink');
    if (!mark) return;
    mark.hidden = !link || !link.offsetWidth;
    if (mark.hidden) return;
    mark.style.setProperty('--x', link.offsetLeft + 'px');
    mark.style.setProperty('--w', link.offsetWidth + 'px');
  }
  function centre(bar, link) {
    if (!link || bar.scrollWidth <= bar.clientWidth) return;
    bar.scrollTo({
      left: link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2,
      behavior: still() ? 'instant' : 'smooth'
    });
  }
  function mark() {
    const tab = tabOf(current),
      step = stepOf(current);
    for (const a of [...tabs, ...steps]) {
      if (a === tab || a === step) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    for (const row of rows) row.hidden = row.dataset.group !== current.dataset.group;
    secondary.classList.toggle('shown', !!step);
    ink(primary, tab);
    const row = step?.closest('[data-group]');
    if (row) {
      ink(row, step);
      centre(row, step);
    }
    turn('prev', views[views.indexOf(current) - 1]);
    turn('next', views[views.indexOf(current) + 1]);
    const [group, name] = nameOf(current);
    title.textContent = [group, name].filter(Boolean).join(' · ');
    if (current === views[0]) title.remove();
    else if (!title.isConnected) root.before(title);
    document.title = title.isConnected ? title.textContent + ' | ' + base : base;
  }
  function turn(side, view) {
    const a = pager.querySelector('[data-turn=' + side + ']');
    a.hidden = !view;
    if (!view) return;
    const [group, name] = nameOf(view);
    a.href = addressOf(view);
    a.querySelector('small').textContent = group;
    a.querySelector('b').textContent = name;
  }

  // ---- one view slides out while the next one slides in
  function settle() {
    if (!running) return;
    const { from, to, motions } = running;
    running = null;
    for (const motion of motions) motion.cancel();
    for (const view of views) {
      view.classList.toggle('on', view === current);
      view.classList.remove('leaving', 'waiting');
      view.style.removeProperty('top');
      view.style.removeProperty('transform');
    }
    from.inert = to.inert = false;
    root.classList.remove('sliding');
  }
  const head = document.querySelector('.sitehead');
  const depth = () => head.offsetHeight + (stepOf(current) ? secondary.offsetHeight : 0);
  function place(node, block = 'start') {
    const title = current.querySelector('h1, h2'),
      box = node?.getBoundingClientRect?.();
    // A view opens at its very top. Anything further down stops just below the header.
    if (!box || node === document.body || node === current || (block === 'start' && (node === title || node.contains(title))))
      return 0;
    const room = innerHeight - depth(),
      gap = block === 'center' ? Math.max(20, (room - box.height) / 2) : 20;
    return Math.max(0, box.top + scrollY - depth() - gap);
  }
  function show(view, { node, block, top, from: started = 0, instantly } = {}) {
    settle();
    aim = { node, block, top };
    if (view === current) {
      window.scrollTo({ top: top ?? place(node, block), behavior: still() || instantly ? 'instant' : 'smooth' });
      return;
    }
    const from = current,
      lead = from.getBoundingClientRect().top,
      side = views.indexOf(view) > views.indexOf(from) ? 1 : -1;
    current = view;
    view.classList.remove('waiting');
    view.style.removeProperty('top');
    view.classList.add('on');
    from.classList.add('leaving');
    root.classList.add('sliding');
    mark();
    instant(top ?? place(node, block));
    from.style.top = lead - root.getBoundingClientRect().top + 'px';
    running = { from, to: view, motions: [] };
    if (instantly || still() || !from.animate) return settle();
    from.inert = true;
    const width = root.clientWidth,
      left = Math.max(0.25, 1 - Math.abs(started) / width),
      timing = { duration: 220 + 380 * left, easing: 'cubic-bezier(.22,.74,.18,1)', fill: 'both' };
    const run = (el, a, b) =>
      el.animate([{ transform: 'translate3d(' + a + 'px,0,0)' }, { transform: 'translate3d(' + b + 'px,0,0)' }], timing);
    running.motions = [run(from, started, -side * width), run(view, side * width + started, 0)];
    const mine = running;
    running.motions[1].finished.then(
      () => running === mine && settle(),
      () => {}
    );
  }

  // ---- addresses and history
  const remember = () => {
    try {
      history.replaceState({ ...history.state, top: Math.round(scrollY) }, '');
    } catch {
      /* Some local viewers do not allow this. */
    }
  };
  function record(hash) {
    if ((location.hash || '#' + document.body.id) === hash) return;
    remember();
    try {
      history.pushState({ top: 0 }, '', hash);
    } catch {
      location.hash = hash;
    }
  }
  function open(id, { push = true, focus = false, ...rest } = {}) {
    const node = find(id),
      view = viewOf(node);
    if (!view) return false;
    if (node.tagName === 'DETAILS') node.open = true;
    const moved = view !== current,
      held = document.activeElement;
    if (push) record('#' + node.id);
    show(view, { node, ...rest });
    if (focus) {
      node.tabIndex = node.tabIndex < 0 ? -1 : node.tabIndex;
      node.focus({ preventScroll: true });
    } else if (moved && held?.closest?.('.view, .pager, dialog') && !view.contains(held)) {
      // The link that was used has just left the screen.
      view.tabIndex = -1;
      view.focus({ preventScroll: true });
    }
    return true;
  }
  // Other scripts ask for an element. Its view comes first, then the element itself.
  function to(node, block = 'start') {
    const view = viewOf(node);
    if (!view) return;
    if (view !== current) record(addressOf(view));
    else if (block === 'nearest') {
      const box = node.getBoundingClientRect();
      if (box.top >= depth() && box.bottom <= innerHeight - 14) return;
    }
    show(view, { node, block });
  }

  document.addEventListener('click', event => {
    const a = event.target.closest?.('a[href^="#"]');
    if (!a || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    if (!viewOf(find(a.hash))) return;
    event.preventDefault();
    open(a.hash);
  });
  window.addEventListener('popstate', event => {
    const hash = location.hash || '#' + document.body.id;
    if (!viewOf(find(hash))) return;
    open(hash, { push: false, top: event.state?.top });
  });
  let resting;
  window.addEventListener(
    'scroll',
    () => {
      clearTimeout(resting);
      resting = setTimeout(() => !running && remember(), 160);
    },
    { passive: true }
  );

  // ---- a finger drags the page, the keyboard turns it
  const neighbour = side => views[views.indexOf(current) + side];
  let drag;
  const own = 'input, select, textarea, #feature, svg.facade-svg, .atlas, [data-pan]';
  function sideways(node) {
    for (let el = node; el && el !== root; el = el.parentElement)
      if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
    return false;
  }
  root.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || !e.isPrimary || running) return (drag = null);
    if (e.clientX < 26 || e.clientX > innerWidth - 26 || e.target.closest(own) || sideways(e.target)) return (drag = null);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, dx: 0 };
  });
  root.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) return (drag = null);
      if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      drag.on = true;
      root.setPointerCapture?.(e.pointerId);
      root.classList.add('sliding');
    }
    const side = dx < 0 ? 1 : -1,
      next = neighbour(side);
    if (drag.next && drag.next !== next) {
      drag.next.classList.remove('waiting');
      drag.next.style.removeProperty('transform');
    }
    drag.next = next;
    drag.dx = next ? dx : dx * 0.22;
    drag.speed = dx / Math.max(1, e.timeStamp - drag.at);
    current.style.transform = 'translate3d(' + drag.dx + 'px,0,0)';
    if (next) {
      next.classList.add('waiting');
      next.style.top = Math.max(0, -root.getBoundingClientRect().top + head.offsetHeight) + 'px';
      next.style.transform = 'translate3d(' + (side * root.clientWidth + dx) + 'px,0,0)';
    }
  });
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const { on, next, dx, speed } = drag;
    drag = null;
    if (!on) return;
    const far = Math.abs(dx) > root.clientWidth * 0.28 || (Math.abs(speed) > 0.45 && Math.abs(dx) > 40);
    current.style.removeProperty('transform');
    if (next) next.style.removeProperty('transform');
    if (next && far && e.type === 'pointerup') {
      record(addressOf(next));
      show(next, { top: 0, from: dx });
      return;
    }
    const back = [
      current.animate([{ transform: 'translate3d(' + dx + 'px,0,0)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' })
    ];
    if (next)
      back.push(
        next.animate(
          [
            { transform: 'translate3d(' + (Math.sign(-dx) * root.clientWidth + dx) + 'px,0,0)' },
            { transform: 'translate3d(' + Math.sign(-dx) * root.clientWidth + 'px,0,0)' }
          ],
          { duration: 260, easing: 'ease-out' }
        )
      );
    running = { from: current, to: next || current, motions: back };
    const mine = running;
    back[0].finished.then(
      () => running === mine && settle(),
      () => {}
    );
  }
  root.addEventListener('pointerup', release);
  root.addEventListener('pointercancel', release);
  document.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (document.querySelector('dialog[open]')) return;
    const at = document.activeElement;
    if (at && at !== document.body && !at.matches('.view, #primary a, #secondary a, .pager a')) return;
    const next = neighbour(e.key === 'ArrowRight' ? 1 : -1);
    if (!next) return;
    e.preventDefault();
    record(addressOf(next));
    show(next, { top: 0 });
    if (at?.matches('#secondary a')) (stepOf(next) || tabOf(next)).focus({ preventScroll: true });
    else if (at?.matches('#primary a')) tabOf(next).focus({ preventScroll: true });
  });

  // ---- start
  // The other language takes more or less room. The heading being read stays where it is.
  let pin;
  document.getElementById('lang')?.addEventListener(
    'click',
    () => {
      const top = node => node.getBoundingClientRect().top,
        node = scrollY > 0 && [...current.querySelectorAll('h2, h3')].find(el => el.offsetParent && top(el) >= depth() - 2);
      pin = node && { node, top: top(node) };
      // One correction is enough. Browsers that anchor scrolling would add their own.
      if (pin) document.documentElement.style.overflowAnchor = 'none';
    },
    { capture: true }
  );
  window.addEventListener('site-language', () => {
    base = document.title;
    mark();
    requestAnimationFrame(() => {
      if (pin && pin.node.offsetParent) instant(scrollY + pin.node.getBoundingClientRect().top - pin.top);
      pin = null;
      requestAnimationFrame(() => document.documentElement.style.removeProperty('overflow-anchor'));
    });
  });
  const again = () => {
    ink(primary, tabOf(current));
    const step = stepOf(current);
    if (step) ink(step.closest('[data-group]'), step);
  };
  if ('ResizeObserver' in window) new ResizeObserver(again).observe(primary);
  window.addEventListener('resize', again);
  // Late fonts change line breaks. A jump made before then is aimed once more, unless the reader has moved on.
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown'])
    window.addEventListener(type, () => (aim = null), { passive: true, capture: true });
  document.fonts?.ready.then(() => {
    again();
    requestAnimationFrame(() => {
      if (aim && !running) instant(aim.top ?? place(aim.node, aim.block));
      aim = null;
    });
  });
  try {
    history.scrollRestoration = 'manual';
  } catch {
    /* Keep the browser default. */
  }
  root.classList.add('ready');
  document.documentElement.classList.add('paged');
  views[0].classList.add('on');
  mark();
  // An address may carry filters without naming a section. The filters say which one is meant.
  const filters = { cn: 'china', duty: 'us-duty', items: 'match', pack: 'match', kit: 'match', mode: 'market', item: 'market' };
  const hinted = () => {
    for (const key of new URLSearchParams(location.search).keys())
      if (filters[key.split('-')[0]]) return filters[key.split('-')[0]];
    return '';
  };
  // Scripts further down draw charts and lists, so the first jump waits for them.
  const begin = () => {
    const hash = location.hash || hinted();
    if (!location.hash && hash) {
      try {
        history.replaceState(history.state, '', '#' + hash);
      } catch {
        /* The view still opens, only the address stays short. */
      }
    }
    if (hash) open(hash, { push: false, instantly: true, top: history.state?.top });
    else if (history.state?.top) instant(history.state.top);
  };
  queueMicrotask(begin);
  return { open, to, get current() { return current; }, names: nameOf, views };
})();

'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const all = (s,r=document) => [...r.querySelectorAll(s)];
  const nav=$('primary'), menu=$('menu');
  function menuOpen(open){
    if(nav.classList.contains('open')===open)return;
    nav.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.querySelector('use').setAttribute('href',open?'#close':'#menu-icon');
  }
  menu.onclick=()=>menuOpen(!nav.classList.contains('open'));
  document.addEventListener('click',e=>{if(!menu.contains(e.target))menuOpen(false);});
  document.addEventListener('focusin',e=>{if(!menu.contains(e.target)&&!nav.contains(e.target))menuOpen(false);});
  document.addEventListener('keydown',e=>{
    if(!nav.classList.contains('open'))return;
    if(e.key==='Escape'){menuOpen(false);menu.focus();}
    if(e.key!=='Tab')return;
    const links=all('a',nav);
    if(e.target===menu&&!e.shiftKey){
      e.preventDefault();links[0].focus();
    }else if(e.target===links[0]&&e.shiftKey){
      e.preventDefault();menu.focus();
    }else if(e.target===links.at(-1)&&!e.shiftKey){
      // The tools follow the nav in the DOM. Resume tabbing after the toggle.
      menuOpen(false);menu.focus();
    }
  });
  // Choosing a section closes the menu, the views do the rest.
  nav.addEventListener('click',e=>{if(e.target.closest('a'))menuOpen(false);});
  window.addEventListener('resize',()=>{if(innerWidth>920)menuOpen(false);});

  const slides=all('.page');
  let index=0,touch;
  const picks=all('.topic-list button');
  picks.forEach((b,i)=>{b.onclick=()=>changeSlide(i-index);});
  function changeSlide(step){
    index=(index+step+slides.length)%slides.length;
    slides.forEach((slide,i)=>{slide.hidden=i!==index;});
    picks.forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)));
    $('position').textContent=String(index+1).padStart(2,'0');
    $('position').parentElement.style.setProperty('--step',(index*100)+'%');
    const label=document.documentElement.lang==='en'?'Topic ':'专题 ';
    $('slide-status').textContent=label+(index+1)+' / '+slides.length+'　'+slides[index].querySelector('h2').innerText.replaceAll('\n',' ');
  }
  $('next').onclick=()=>changeSlide(1);
  $('previous').onclick=()=>changeSlide(-1);
  $('feature').addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    const fromSlide=event.target.closest('.page');
    changeSlide(event.key==='ArrowRight'?1:-1);
    if(event.target.closest('.topic-list'))picks[index].focus({preventScroll:true});
    if(fromSlide)slides[index].querySelector('a').focus({preventScroll:true});
  });
  $('feature').addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null;},{passive:true});
  $('feature').addEventListener('touchend',e=>{
    if(!touch)return;
    const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
    if(Math.abs(dx)>60 && Math.abs(dx)>Math.abs(dy)*2)changeSlide(dx<0?1:-1);
    touch=null;
  },{passive:true});
})();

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
    return 'site/generated/research.html#directory'+(params.size?'?'+params:'');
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
    ['研究','六省市场简报','按建筑用途、进口商品与行业核查原值','site/generated/market-brief.html'],
    ['研究','组合筛选与采购拆分','按十项产品查看资料覆盖范围','index.html#match'],
    ['企业','六省企业名录','按省份、业务和证据状态筛选','site/generated/research.html#directory'],
    ['研究','七类材料对照','西江河采购需求与六省产品资料','site/generated/research.html#mapping-3'],
    ['手册','焊工资格与经验认定','工程手册 · 第 10 章','site/generated/guide.html#c10'],
    ['检查项','项目执行检查单','按办理阶段和进度筛选','site/generated/guide.html#tasks'],
    ['手册','项目资金测算','报价、回款与垫资峰值','site/generated/guide.html#finance'],
    ['来源','企业调查来源索引','按网址、公司或编号检索','site/generated/research.html#sources'],
    ['来源','工程手册资料索引','按机构、主题或编号检索','site/generated/guide.html#sources']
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
    script.src='site/generated/search-index.js'+(timeouts?'?retry='+timeouts:'');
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

'use strict';
// Public reference copy for the interactive sections. Written for this page, in both languages.
// Counts come from the build. Links are official entry pages already listed in the study sources.
const exploreText={
  parts:[
    {id:'M2',name:['钢矩管','Steel tubes'],amount:['79.988 吨','79.988 t'],kg:79988,
      what:['空心方管，是幕墙背后的骨架，把风压和自重传给楼板。','Hollow rectangular tube. It is the frame behind the wall and carries wind and self-weight to the floors.'],
      check:['看截面、壁厚、钢级和防腐做法。只写“方管”还不够对照。','Compare section, wall thickness, steel grade and corrosion protection. “Square tube” alone is not enough.']},
    {id:'M1',name:['热镀锌钢板件','Galvanized plates'],amount:['11.311 吨','11.311 t'],kg:11311,
      what:['固定在楼板边缘的连接板。先切割、开孔、折弯，再整体浸入熔融锌液。','Connection plates at the slab edge. They are cut, drilled and bent first, then dipped in molten zinc.'],
      check:['看板厚、孔位，以及镀锌是在成形之前还是之后。','Compare thickness, hole positions and whether galvanizing comes before or after forming.']},
    {id:'M3',name:['铝型材','Aluminium extrusions'],amount:['40.84 吨','40.84 t'],kg:40840,
      what:['从模具里挤出来的长条，做成立柱和横梁，断面上的槽口正好卡住玻璃。','Long lengths pushed through a die to form mullions and transoms. The grooves in the section hold the glass.'],
      check:['看合金牌号、T5 或 T6 状态、断面图和表面处理。','Compare alloy, T5 or T6 temper, the die drawing and the finish.']},
    {id:'M4',name:['钢化玻璃类','Tempered and laminated glass'],amount:['6,011.64 m²','6,011.64 m²'],area:6011.64,
      what:['钢化让玻璃更强，夹胶让碎片粘住不掉。两道工序各管一件事。','Tempering makes glass stronger. Laminating keeps broken pieces in place. They are two separate processes.'],
      check:['钢化和夹胶要分开核对。有其中一项，不代表同一片玻璃两项都做。','Check tempering and laminating separately. Having one does not mean the same pane has both.']},
    {id:'M5',name:['铝单板','Aluminium panels'],amount:['1,368.75 m²','1,368.75 m²'],area:1368.75,
      what:['整块实心铝板折边后喷涂，常用来遮住楼板和梁所在的一段。','Solid aluminium sheet, folded and coated. It often covers the band where floor and beam sit.'],
      check:['和中间夹芯的铝塑复合板分清楚，两者的构造和防火表现不同。','Do not mix it up with composite panel, which has a core and behaves differently in fire.']},
    {id:'M6',name:['铝合金地弹门','Floor-spring doors'],amount:['85.54 m²','85.54 m²'],area:85.54,
      what:['首层的主入口。地弹簧埋在地面里，托住门扇，推开后自己回来。','The main entrance. A floor spring under the leaf carries its weight and swings it back.'],
      check:['门体、枢轴、地弹簧和拉手要一起核。门扇重量决定用哪种地弹簧。','Check door, pivots, floor spring and handles together. Leaf weight decides which spring is needed.']},
    {id:'M7',name:['铝门窗与气窗','Windows and vents'],amount:['560.97 m²','560.97 m²'],area:560.97,
      what:['在工厂装好的整樘窗，气窗是其中能打开通风的小扇。','Complete units assembled in the factory. The vent is the small sash that opens for air.'],
      check:['看开启方向、五金、密封，以及随附配件是否算在内。','Compare opening direction, hardware, seals and whether accessories are included.']}
  ],
  products:{CW:['玻璃幕墙系统','Curtain wall systems'],M1:['热镀锌钢板件','Galvanized plates'],M2:['钢矩管','Steel tubes'],M3:['铝型材','Aluminium extrusions'],M4:['钢化或夹层玻璃','Tempered or laminated glass'],M5:['铝单板','Aluminium panels'],M6:['铝合金地弹门','Floor-spring doors'],M7:['铝门窗与气窗','Windows and vents'],W:['隔离网','Fencing mesh'],T:['站务客服亭','Service kiosks']},
  provinces:{
    ON:{capital:['多伦多','Toronto'],speak:['英语为主','Mainly English'],zone:'America/Toronto',note:['普通焊工（456A）在安省不属于强制持证职业，但承压设备、工地规则和业主要求要另外核对。','General welding (456A) is not a compulsory trade in Ontario. Pressure equipment, site rules and client requirements are checked separately.'],
      links:[[['Skilled Trades Ontario · 焊工 456A','Skilled Trades Ontario · Welder 456A'],'https://www.skilledtradesontario.ca/trade-information/welder/'],[['TSSA · 承压焊资格','TSSA · Pressure welding'],'https://www.tssa.org/welding-or-brazing-procedure-personnel-qualification'],[['安省 · 开工通知','Ontario · Notice of project'],'https://www.ontario.ca/page/file-work-notice']]},
    QC:{capital:['魁北克市','Québec City'],speak:['法语为官方语言','French is the official language'],zone:'America/Toronto',note:['先判断工作是否属于 R-20 施工行业。属于的话，工人的从业凭证和雇主登记由 CCQ 管理。','First decide whether the work falls under the R-20 construction industry. If so, the CCQ handles worker certificates and employer registration.'],
      links:[[['CCQ · 从业资格','CCQ · Occupation certificate'],'https://www.ccq.org/en/qualification-acces-industrie/certificat-competence/occupation'],[['CCQ · 承包商登记','CCQ · Employers'],'https://www.ccq.org/en/qualification-acces-industrie/demarrage-entreprise/employeurs'],[['魁省 · 投标前要求','Québec · Before you bid'],'https://www.quebec.ca/gouvernement/faire-affaire-gouvernement/preparer-marches-publics/exigences']]},
    NB:{capital:['弗雷德里克顿','Fredericton'],speak:['英语和法语均为官方语言','Officially English and French'],zone:'America/Moncton',note:['涉及人员安全的焊缝，职业安全规例另有资格要求，和省职业证是两回事。','Safety regulations set extra requirements for welds that people’s safety depends on. That is separate from the trade certificate.'],
      links:[[['新不伦瑞克 · 有经验的技工','New Brunswick · Trained tradespeople'],'https://www.gnb.ca/en/topic/education-training/apprenticeship-trades/trained-trades-people.html'],[['新不伦瑞克 · 焊工证书','New Brunswick · Welder certificate'],'https://www.gnb.ca/en/topic/laws-safety/licensing-inspections/technical-inspections/welder-certificate.html']]},
    NS:{capital:['哈利法克斯','Halifax'],speak:['英语为主','Mainly English'],zone:'America/Halifax',note:['有经验的焊工可以申请直接考资格证，要先准备工时、推荐人和翻译材料。','Experienced welders can apply to challenge the exam. Hours, references and translations come first.'],
      links:[[['新斯科舍 · 焊工条例','Nova Scotia · Welder regulations'],'https://novascotia.ca/just/Regulations/regs/atqwelder.htm'],[['新斯科舍学徒局 · 经验考生','NSAA · Trade qualifiers'],'https://www.nsapprenticeship.ca/tradespersons/trade-qualifiers-military']]},
    PE:{capital:['夏洛特敦','Charlottetown'],speak:['英语为主','Mainly English'],zone:'America/Halifax',note:['面积最小的省，档案也最少。承压焊的实操考试有单独的报考条件。','The smallest province, with the fewest profiles. The pressure welding test has its own entry conditions.'],links:[]},
    NL:{capital:['圣约翰斯','St. John’s'],speak:['英语为主','Mainly English'],zone:'America/St_Johns',note:['岛屿部分的时间比大西洋时间早半小时，约电话时最容易算错。','Island time is half an hour ahead of Atlantic time, which is easy to get wrong when booking calls.'],links:[]}
  },
  chapters:[
    ['先想清楚自己卖的是货、加工还是施工，再判断值不值得做。','Decide whether you are selling goods, fabrication or construction before judging a job.','BizPaL','https://ised-isde.canada.ca/site/bizpal/en'],
    ['从准备到收款要经过哪些阶段，哪些可以同时进行。','Which stages run from preparation to payment, and which can overlap.','Ontario','https://www.ontario.ca/page/doing-business-government-ontario'],
    ['由谁来签约，在联邦还是省里注册公司。','Who signs, and whether to incorporate federally or provincially.','Corporations Canada','https://ised-isde.canada.ca/site/corporations-canada/en/business-corporations/how-incorporate-business'],
    ['合伙约定、开户和日常记录怎么安排。','How to handle partner agreements, bank accounts and records.','Corporations Canada','https://ised-isde.canada.ca/site/corporations-canada/en/business-corporations/corporate-records-and-other-corporate-obligations'],
    ['从中国出资、承包和派人，国内这边要办哪些手续。','What has to be done in China to invest, contract or send people abroad.','商务部 MOFCOM','https://hzs.mofcom.gov.cn/zcfb/dwcbgc/art/2018/art_462021433c7547d3be1e6fdc189ec940.html'],
    ['去哪里找工程，怎么看懂招标条件。','Where to find work and how to read tender conditions.','CanadaBuys','https://canadabuys.canada.ca/en/support/searching-award-notices-and-contract-history'],
    ['合同责任怎样划分，保险和保函有什么不同。','How contracts divide responsibility, and how insurance differs from bonds.','CanadaBuys','https://canadabuys.canada.ca/en/buyer-s-portal/buyer-s-guide/plan/financial-considerations/financial-security'],
    ['谁算真正的雇主，工资要通过哪些检验。','Who counts as the real employer and which wage tests apply.','ESDC','https://www.canada.ca/en/employment-social-development/services/foreign-workers/business-legitimacy.html'],
    ['每个人的雇主手续、工签和入境怎样一步步办。','Employer steps, work permits and entry, person by person.','IRCC','https://www.canada.ca/en/immigration-refugees-citizenship/services/work-canada/permit-outside/forms-documents.html'],
    ['中国焊工的经验怎样变成可以审核的证明。','How a Chinese welder’s experience becomes evidence that can be assessed.','CWB Group','https://www.cwbgroup.org/services/certification/welder-qualification-testing'],
    ['六省加上西部两省，考试和要求各有什么不同。','How exams and requirements differ across the six provinces and two western ones.','Job Bank','https://www.jobbank.gc.ca/marketreport/requirements/23242/ca'],
    ['人到了以后，开工前还要确认什么。','What to confirm before work starts once people arrive.','Ontario','https://www.ontario.ca/page/constructor-guideline'],
    ['税号、跨境付款和两国税务怎么衔接。','How tax numbers, cross-border payments and two tax systems fit together.','CRA','https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/business-registration/business-number-program-account/need-program-accounts.html'],
    ['从图纸算到报价，先找出盈亏线在哪里。','From drawings to a price, starting with the break-even line.','Job Bank','https://www.jobbank.gc.ca/wagereport/occupation/23242'],
    ['钱什么时候出去，什么时候回来，中间差多少。','When money goes out, when it comes back and how big the gap is.','CRA','https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/corporations/corporation-payments/paying-your-balance-corporation-tax.html'],
    ['工程款、留置权和争议分别走什么程序。','How payment, liens and disputes are handled.','Ontario','https://www.ontario.ca/laws/statute/90c30'],
    ['项目收尾要交什么，哪些事项必须再核实一次。','What to hand over at the end and what must be verified again.','Corporations Canada','https://www.ised-isde.canada.ca/site/corporations-canada/en/business-corporations/policy-annual-filings-canada-business-corporations-act']
  ],
  stages:[[1,5,['立项与公司','Set up']],[6,7,['投标与合同','Bid and sign']],[8,12,['人员与现场','People and site']],[13,17,['报价与收款','Price and collect']]],
  terms:[
    ['LMIA','劳动力市场影响评估','Labour Market Impact Assessment',['雇主申请的岗位评估，说明为什么需要雇外国工人。它不是工签，工人还要另外申请。','An assessment the employer applies for, explaining why a foreign worker is needed. It is not a work permit. The worker applies for that separately.'],'ESDC','https://www.canada.ca/en/employment-social-development/services/foreign-workers/median-wage.html','people'],
    ['Red Seal','红印','Red Seal endorsement',['盖在省级职业证上的跨省认可标记，方便持证人到别的省工作。它不提供移民身份。','An endorsement on a provincial trade certificate that is recognized across provinces. It gives no immigration status.'],'Red Seal','https://red-seal.ca/eng/about/program.shtml','people'],
    ['CoQ','资格证书','Certificate of Qualification',['省级主管机构发的职业资格证，证明持证人达到该工种要求。','A provincial certificate showing that the holder meets the standard for a trade.'],'Skilled Trades Ontario','https://www.skilledtradesontario.ca/experienced-workers/trade-equivalency-assessment/','people'],
    ['NOC','国家职业分类','National Occupational Classification',['按一个人实际做的工作来分类，焊工是 72106。企业的行业分类用的是 NAICS，两套不要混。','Classifies what a person does. Welders are 72106. Businesses use NAICS, which is a different system.'],'Job Bank','https://www.jobbank.gc.ca/wagereport/occupation/23242','people'],
    ['CWB','加拿大焊接局','CWB Group',['按加拿大标准认证焊接企业、考核焊工的机构。','The body that certifies welding companies and tests welders to Canadian standards.'],'CWB Group','https://www.cwbgroup.org/services/certification/welder-qualification-testing','weld'],
    ['CSA W47.1','钢材熔焊企业认证标准','Company certification for fusion welding of steel',['认证的对象是企业，看它的工程师、焊接主管、工艺和焊工是否配齐。个人不能拿它当证书。','It certifies companies: their engineer, supervisor, procedures and welders. A person cannot hold it.'],'CWB Group','https://www.cwbgroup.org/services/certification/company-certification/csa-w471-fusion-welding-of-steel','weld'],
    ['WPS','焊接工艺规程','Welding Procedure Specification',['写明一种接头怎么焊的说明书，包括材料、位置、电流和顺序。','The recipe for a joint: material, position, current and sequence.'],'','','weld'],
    ['WPQ','焊工技能评定','Welder Performance Qualification',['证明某位焊工能按某种工艺焊出合格焊缝。换工艺或位置，可能要重新考。','Shows that a named welder can make a sound weld with a given procedure. A new process or position may need a new test.'],'','','weld'],
    ['TSSA','安省技术标准与安全局','Technical Standards and Safety Authority',['监管安省锅炉、压力容器和管道等设备，承压焊的资格也归它管。','Regulates boilers, pressure vessels and piping in Ontario, including pressure welding.'],'TSSA','https://www.tssa.org/welding-or-brazing-procedure-personnel-qualification','weld'],
    ['CCQ','魁北克建筑委员会','Commission de la construction du Québec',['管理魁省 R-20 施工行业的从业凭证、雇主登记和集体协议。','Runs worker certificates, employer registration and labour agreements in Québec’s R-20 construction industry.'],'CCQ','https://www.ccq.org/en/loi-r20/etre-employeur/regles','site'],
    ['RBQ','魁北克建筑管理局','Régie du bâtiment du Québec',['给魁省承包商发执照的机构。执照按工程类别分，做哪一类就要有哪一类。','Licenses contractors in Québec. Licences are divided by type of work, and each type needs its own category.'],'CCQ','https://www.ccq.org/en/qualification-acces-industrie/demarrage-entreprise/employeurs','site'],
    ['WSIB','安省工伤保险局','Workplace Safety and Insurance Board',['负责安省工伤保险。施工前，发包人常要看承包商的清偿证明。','Handles workplace injury insurance in Ontario. Clients often ask contractors for a clearance certificate first.'],'WSIB','https://www.wsib.ca/en/operational-policy-manual/clearance-certificate-construction','site'],
    ['Constructor','施工牵头人','Constructor',['安省法规里对整个工地安全负责的一方，不一定就是名义上的总包。','The party responsible for safety across a whole Ontario site. It is not always the one called general contractor.'],'Ontario','https://www.ontario.ca/page/constructor-guideline','site'],
    ['Lien','留置权','Construction lien',['干了活没收到钱时，可以依法在工程或土地上主张的权利。期限很短，错过就没有了。','A legal claim on the property when work is unpaid. Deadlines are short and cannot be recovered once missed.'],'Ontario','https://www.ontario.ca/laws/statute/90c30','money'],
    ['Holdback','法定留款','Statutory holdback',['付款时依法先扣住的一小部分，等留置权期限过后再放。报价时要当成晚到的钱来算。','A small share of each payment held back by law until lien deadlines pass. Plan for it as money that arrives late.'],'Ontario','https://www.ontario.ca/laws/statute/90c30','money'],
    ['Bond','保函','Surety bond',['保证机构替承包商作出的担保。承包商违约时它先赔，之后会向承包商追偿。','A guarantee from a surety. It pays if the contractor defaults, then recovers the money from the contractor.'],'CanadaBuys','https://canadabuys.canada.ca/en/buyer-s-portal/buyer-s-guide/plan/financial-considerations/financial-security','money'],
    ['R105','非居民服务费预扣','Regulation 105 withholding',['付给非居民在加拿大提供服务的费用，付款方通常要先扣一部分交给税局。符合条件可以申请减免。','Payers usually withhold part of fees paid to non-residents for services in Canada. A waiver may be available.'],'CRA','https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/payroll/payroll-deductions-contributions/non-resident-deductions/applying-a-waiver-a-reduction-withholding.html','money'],
    ['AD / CVD','反倾销与反补贴税','Anti-dumping and countervailing duty',['双反税加在普通关税之上，按货品和出口企业分别定率。先用保证金率缴款，复审后多退少补。','Charged on top of ordinary duty, at rates set by product and exporter. Importers post deposits first, and a review settles the final amount.'],'Federal Register','https://www.govinfo.gov/content/pkg/FR-2026-04-06/html/2026-06647.htm','trade'],
    ['Section 232','232 条款','Section 232',['美国以国家安全为由加征的关税。列入清单的钢铝制品按完税价格全额征 50%，成品窗也在内。','US duty imposed on national security grounds. Listed steel and aluminium goods pay 50% of full customs value, finished windows included.'],'USITC · HTS','https://hts.usitc.gov/','trade'],
    ['Section 301','301 条款','Section 301',['美国针对中国商品加征的关税，按清单分为 7.5% 和 25% 等几档，和 232 条款可以叠加。','US duty aimed at Chinese goods, set by list at 7.5%, 25% and other rates. It can stack on Section 232.'],'USITC · HTS','https://hts.usitc.gov/','trade'],
    ['UFLPA','维吾尔强迫劳动预防法','Uyghur Forced Labor Prevention Act',['铝是重点行业。美国海关可以要求证明铝锭来自哪里，说不清就扣货，所以采购合同里就要写明溯源文件。','Aluminium is a priority sector. US customs can ask where the ingot came from and detain goods without an answer, so write origin records into the purchase contract.'],'USTR','https://ustr.gov/about-us/policy-offices/press-office/press-releases/2024/july/forced-labor-enforcement-task-force-publishes-updated-uyghur-forced-labor-prevention-act-strategy','trade'],
    ['SIMA','加拿大特别进口措施法','Special Import Measures Act',['加拿大征收双反税的法律依据。铝挤压材和单元墙体都在措施清单上，报价前先查出口商有没有单独税率。','The Canadian law behind anti-dumping and countervailing duty. Aluminium extrusions and unitized wall modules are both listed. Check for an exporter-specific rate before quoting.'],'CBSA','https://www.cbsa-asfc.gc.ca/sima-lmsi/mif-mev/','trade'],
    ['BABA','美国本土采购法案','Build America, Buy America Act',['用联邦补助的基础设施项目，钢铁和制造品要在美国生产。没有联邦资金的私人项目不受这条约束。','Federally funded infrastructure must use US-made iron, steel and manufactured products. Private work without federal money is outside the rule.'],'FTA','https://transit.dot.gov/buyamerica','trade'],
    ['Miller Act','米勒法案','Miller Act',['美国联邦施工合同超过 15 万美元，总包要交付款担保。分包和供货商没收到钱时，可以找担保公司。','US federal construction contracts above $150,000 need a payment bond. Unpaid subcontractors and suppliers can claim against it.'],'FAR 28.102-1','https://www.acquisition.gov/far/28.102-1','money'],
    ['Curtain wall','幕墙','Curtain wall',['挂在主体结构外面的围护墙，只承受自重和风，不替楼板受力。','An outer wall hung from the structure. It carries its own weight and wind, not the floors.'],'','','build'],
    ['HSS','空心结构钢管','Hollow structural section',['加拿大图纸上对方管、矩管和圆管的统称。','The Canadian drawing term for square, rectangular and round structural tube.'],'','','build'],
    ['T5 / T6','铝材热处理状态','Aluminium tempers',['T5 是挤压冷却后人工时效，T6 是固溶处理后人工时效。同一合金，T6 的强度通常更高。','T5 is cooled from extrusion then aged. T6 is solution treated then aged. For the same alloy, T6 is usually stronger.'],'','','build'],
    ['IGU','中空玻璃','Insulating glass unit',['两片或三片玻璃隔开一层气体并封边，主要用来保温。它不等于夹胶玻璃。','Two or three panes sealed around a gas gap, mainly for insulation. It is not the same as laminated glass.'],'','','build']
  ],
  termGroups:{people:['人员','People'],weld:['焊接','Welding'],site:['工地','Site'],money:['合同与钱','Money'],trade:['关税与贸易','Trade'],build:['材料与构造','Building']},
  quiz:[
    {q:['一片 1.5 m × 3 m 的 6+6 夹胶玻璃，大约有多重？','Roughly how heavy is a 1.5 m × 3 m pane of 6+6 laminated glass?'],a:[['35 kg','35 kg'],['135 kg','135 kg'],['350 kg','350 kg']],ok:1,
      why:['玻璃每毫米厚约 2.5 kg/m²。4.5 m² × 12 mm × 2.5 = 135 kg，一个人别逞强。','Glass weighs about 2.5 kg/m² per millimetre. 4.5 m² × 12 mm × 2.5 = 135 kg. Not a one-person lift.']},
    {q:['招标公示写“第一推荐”，是不是已经成交？','A notice says “ranked first”. Has the contract been awarded?'],a:[['已经成交','Yes, it is awarded'],['还没有，要等成交或中标结果','Not yet. Wait for the award'],['看公司规模','Depends on company size']],ok:1,
      why:['推荐只是评审排序。本站把“成交”和“推荐”分开写，就是这个原因。','A ranking is only the evaluation result. That is why this site lists awards and rankings separately.']},
    {q:['成品铝合金窗从成都发到美国，法定关税加起来大约多少？','What is the total statutory duty on a finished aluminium window shipped from Chengdu to the US?'],a:[['5.7%','5.7%'],['25%','25%'],['63.2%','63.2%']],ok:2,
      why:['基本税率 5.7%，232 条款 50%，301 条款 7.5%，逐项相加。只看第一行就报价，会报得特别勇敢。','A 5.7% base rate, 50% under Section 232 and 7.5% under Section 301, added together. Quoting from the first line alone is very brave.']},
    {q:['拿到 Red Seal 红印，能代替工签吗？','Does a Red Seal endorsement replace a work permit?'],a:[['能','Yes'],['只在安省能','Only in Ontario'],['不能','No']],ok:2,
      why:['红印说明你会这门手艺，工签说明你可以在加拿大工作。两件事，两个部门。','The Red Seal says you know the trade. A work permit says you may work in Canada. Two questions, two offices.']},
    {q:['铝型材标着“6063-T6”，T6 说的是什么？','An extrusion is marked 6063-T6. What does T6 mean?'],a:[['壁厚 6 mm','6 mm wall thickness'],['热处理状态','Heat treatment'],['第六号模具','Die number six']],ok:1,
      why:['6063 是合金牌号，T6 表示固溶处理加人工时效。壁厚要另外写。','6063 is the alloy. T6 means solution treated and artificially aged. Wall thickness is stated separately.']},
    {q:['哪种玻璃碎了以后，碎片会粘在一起？','Which glass keeps its pieces together after breaking?'],a:[['钢化玻璃','Tempered glass'],['中空玻璃','Insulating glass'],['夹胶玻璃','Laminated glass']],ok:2,
      why:['夹胶玻璃中间有胶片。钢化玻璃碎成小颗粒，中空玻璃的强项是保温。','Laminated glass has an interlayer. Tempered glass breaks into small pieces, and insulating glass is for warmth.']},
    {q:['单元式幕墙装好玻璃再发，能避开美国的铝挤压材双反令吗？','Does fitting the glass first keep a curtain wall unit outside the US extrusion orders?'],a:[['能，成品不算型材','Yes, a finished unit is not an extrusion'],['换个港口就能','Yes, through another port'],['不能，已被裁定在范围内','No, it has been ruled in scope']],ok:2,
      why:['商务部裁定幕墙单元在范围内，联邦巡回上诉法院 2019 年维持。带玻璃的整窗整门在范围外，两者别混。','Commerce ruled the units in scope and the Federal Circuit upheld it in 2019. Finished windows and doors with glass are outside, so keep the two apart.']},
    {q:['CSA W47.1 认证的是谁？','Who is certified under CSA W47.1?'],a:[['焊工个人','The individual welder'],['焊接企业','The welding company'],['焊条','The electrode']],ok:1,
      why:['它认证的是企业体系。焊工个人另有资格考试。','It certifies the company’s system. Individual welders take a separate test.']}
  ]
};

'use strict';
// Interactive sections shared by the public overview and the members' home page.
// Each block starts only when its container exists, so both pages can use the same file.
(() => {
  const $=id=>document.getElementById(id);
  const all=(s,r=document)=>[...r.querySelectorAll(s)];
  if(!$('insight-data'))return;
  const data=JSON.parse($('insight-data').textContent);
  const stats=JSON.parse($('regional-data').textContent);
  const members=document.body.classList.contains('members');
  const isEn=()=>document.documentElement.lang==='en';
  const t=(zh,en)=>isEn()?en:zh,say=pair=>pair[isEn()?1:0];
  const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
  const button=(text,cls,action)=>{const b=make('button',text,cls);b.type='button';b.onclick=action;return b;};
  const ns='http://www.w3.org/2000/svg';
  const svg=(tag,attrs={})=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
  const icon=name=>{const i=svg('svg',{class:'ic','aria-hidden':'true'});i.append(svg('use',{href:'#'+name}));return i;};
  const outside=(label,url)=>{const a=make('a',label+' ↗','ref-link');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
  const codes=Object.keys(data.names);
  const place=p=>say(data.names[p]);
  const redraws=[];
  const on=(id,setup)=>{if($(id)){const draw=setup($(id));if(draw){redraws.push(draw);draw();}}};
  const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
  // Welding sparks answer a finished action. They never play on their own.
  function sparks(target){
    if(still()||!target?.animate)return;
    const box=target.getBoundingClientRect(),layer=make('div',undefined,'sparks');
    layer.setAttribute('aria-hidden','true');layer.style.left=box.left+box.width/2+'px';layer.style.top=box.top+box.height/2+'px';
    (document.querySelector('dialog[open]')||document.body).append(layer);
    for(let i=0;i<18;i++){
      const s=make('i'),angle=Math.PI*(1.05+.9*Math.random()),r=36+Math.random()*70,x=Math.cos(angle)*r,y=Math.sin(angle)*r,turn=Math.atan2(y,x)*180/Math.PI;
      layer.append(s);
      s.animate([{transform:'rotate('+turn+'deg) scaleX(.4)',opacity:1},{transform:'translate('+x+'px,'+y+'px) rotate('+turn+'deg)',opacity:1,offset:.55},
        {transform:'translate('+x*1.25+'px,'+(y*.75+50)+'px) rotate(75deg) scaleX(.3)',opacity:0}],{duration:640+Math.random()*400,easing:'cubic-bezier(.15,.7,.4,1)',fill:'forwards'});
    }
    setTimeout(()=>layer.remove(),1150);
  }
  const listLink=(province,tag)=>'site/generated/research.html#directory?'+new URLSearchParams({...(province&&{province}),product:tag,level:'2'});

  // Figures: each headline number opens the way it was counted.
  on('fact',dialog=>{
    const total=stats[''],perProvince=codes.map(p=>total.provinces[p]);
    const views={
      provinces:()=>[t('六个省，从安大略到大西洋','Six provinces, from Ontario to the Atlantic'),t('研究范围是加拿大东部。点一个省，直接看它的情况。','The study covers eastern Canada. Choose a province to see its details.'),
        codes.map(p=>[place(p),total.provinces[p],()=>{dialog.close();window.portalProvince?.(p);}])],
      records:()=>[t('400 份档案是怎么数的','How the 400 profiles are counted'),t('一家企业在两个省有业务，就在两省各记一份。合并后是 '+total.groups+' 个经营组合。','A business active in two provinces has a profile in each. Combined, they form '+total.groups+' business groups.'),
        Object.entries(data.sectors).map(([k,pair])=>[say(pair),stats[k].count,()=>{dialog.close();window.portalSector?.(k);}])],
      checks:()=>[t('208 个检查项分在 17 章','208 checks across 17 chapters'),t('每一项写明找谁办、要什么材料、看到什么凭证才算完成。','Each one names who handles it, what is needed and what proof shows it is done.'),
        exploreText.stages.map(([a,b,pair],i)=>[say(pair),data.checks.slice(a-1,b).reduce((x,y)=>x+y,0),()=>{dialog.close();window.portalChapter?.(a-1);}])],
      sources:()=>[t('来源条目不等于独立来源','Entries are not separate sources'),t('两套资料各自编号，同一个机构的不同页面会分别计数，所以合计数偏大。','The two studies number their sources separately. Pages from one organization count one by one, so the total runs high.'),
        [[t('企业调查','Company survey'),data.sources[0]],[t('工程手册','Construction guide'),data.sources[1]]]]
    };
    let current='';
    function show(){
      if(!current)return;
      const [title,text,rows]=views[current](),max=Math.max(...rows.map(r=>r[1]));
      $('fact-title').textContent=title;
      const list=make('div',undefined,'fact-rows');
      for(const [label,n,action] of rows){
        const row=action?button(undefined,'fact-row',action):make('div',undefined,'fact-row');
        const track=make('span',undefined,'track'),bar=make('i');bar.style.setProperty('--width',100*n/max+'%');track.append(bar);
        row.append(make('span',label),track,make('b',n.toLocaleString('en-CA')));if(action)row.append(icon('next-icon'));list.append(row);
      }
      $('fact-body').replaceChildren(make('p',text),list);
    }
    all('[data-fact]').forEach(b=>{b.onclick=()=>{current=b.dataset.fact;show();dialog.showModal();};});
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    dialog.addEventListener('click',e=>{const r=dialog.getBoundingClientRect();if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close();});
    return show;
  });

  // Province detail, filled whenever the map selection changes.
  // Reuse the formatters, not the offsets. DST can change within a Chengdu day.
  const formatters=new Map();
  function formatter(zone,kind){
    const locale=kind==='offset'?'en-US':t('zh-CN','en-GB');
    const key=locale+'/'+zone+'/'+kind;
    if(!formatters.has(key)){
      const time={hour:'2-digit',minute:'2-digit',hourCycle:'h23'};
      const options=kind==='offset'?{...time,year:'numeric',month:'2-digit',day:'2-digit'}:
        kind==='weekday'?{weekday:'short'}:time;
      formatters.set(key,new Intl.DateTimeFormat(locale,{timeZone:zone,...options}));
    }
    return formatters.get(key);
  }
  const localTime=(zone,date=new Date())=>formatter(zone,'weekday').format(date)+' '+formatter(zone,'time').format(date);
  function offset(zone,date=new Date()){
    const parts=Object.fromEntries(formatter(zone,'offset').formatToParts(date).map(p=>[p.type,p.value]));
    return Math.round((Date.UTC(+parts.year,parts.month-1,+parts.day,+parts.hour,+parts.minute)-Math.floor(date/60000)*60000)/60000);
  }
  const gapText=minutes=>{const h=Math.abs(minutes)/60;return (Number.isInteger(h)?h:h.toFixed(1))+t(' 小时',' h');};
  let detailProvince='';
  function provinceDetail(p){
    const box=$('province-detail');if(!box)return;
    detailProvince=p;box.replaceChildren();if(!p)return;
    const info=exploreText.provinces[p],n=stats[''].provinces[p],place_=data.places[p];
    const about=make('section');about.append(make('h4',t('认识一下','At a glance')));
    const facts=make('dl');
    const behind=offset('Asia/Shanghai')-offset(info.zone);
    const rows=[[t('省会','Capital'),say(info.capital)],[t('语言','Language'),say(info.speak)],[t('当地现在','Local time now'),localTime(info.zone)],[t('比成都晚','Behind Chengdu'),gapText(behind)],
      [t('占样本','Share of sample'),(100*n/stats[''].count).toFixed(1)+'%'],[t('涉及市镇','Places covered'),place_.count+t(' 个','')]];
    for(const [k,v] of rows){const d=make('div');d.append(make('dt',k),make('dd',v));facts.append(d);}
    about.append(facts);
    if(place_.top.length)about.append(make('p',t('档案较多的地方：','Most profiles: ')+place_.top.map(([c,k])=>c+' '+k).join(t('、',', ')),'note'));
    const market=make('div',undefined,'province-market');
    market.append(button(t('查看本省建筑投资','Building investment'),'step-link',()=>window.openMarket?.({mode:'invest',item:'nonres',basis:'nominal',area:p})),
      button(t('查铝门窗类进口','Door and window imports'),'step-link',()=>window.openMarket?.({mode:'trade',item:'761010',basis:'world',area:p})));
    about.append(market);
    const range=make('section');range.append(make('h4',t('这些产品能找到几家','Who lists each product')));
    const rowsBox=make('div',undefined,'coverage'),max=Math.max(1,...Object.values(data.matrix).map(m=>m[p][0]+m[p][1]));
    for(const [tag,m] of Object.entries(data.matrix)){
      const [same,part]=m[p],isPart=exploreText.parts.some(x=>x.id===tag),label=say(exploreText.products[tag]);
      const row=members?make('a',undefined,'cover-row'):button(undefined,'cover-row',()=>isPart?window.portalPart?.(tag,true):window.openProductMatch?.(tag));
      if(members)row.href=listLink(p,tag);
      row.setAttribute('aria-description',t('同类 '+same+' 份，部分相关 '+part+' 份',same+' similar, '+part+' partly related'));
      const track=make('span',undefined,'stack'),a=make('i'),b=make('i');a.style.width=100*same/max+'%';b.style.width=100*part/max+'%';track.append(a,b);
      row.append(make('span',label),track,make('b',String(same)));rowsBox.append(row);
    }
    range.append(rowsBox,make('p',t('深色是有同类产品资料，浅色是部分相关。数量不代表供货能力。','Dark means similar products are documented, light means partly related. Counts do not show capacity.'),'note'));
    const go=make('section');go.append(make('h4',t('焊工和开工先看哪里','Where to check first')),make('p',say(info.note)));
    const links=make('p',undefined,'refs');for(const [label,url] of info.links)links.append(outside(say(label),url));
    if(!info.links.length)links.append(outside(t('Job Bank · 各省焊工要求','Job Bank · Welder requirements by province'),'https://www.jobbank.gc.ca/marketreport/requirements/23242/ca'));
    go.append(links);
    const next=codes[(codes.indexOf(p)+1)%codes.length];
    if(!members)go.append(button(t('接着看','Next: ')+place(next),'step-link',()=>window.portalProvince?.(next)));
    else{const a=make('a',t('打开该省 '+n+' 份档案','Open '+n+' profiles'),'step-link');a.href='site/generated/research.html#directory?province='+p;go.append(a);}
    box.append(about,range,go);
  }
  window.portalDetail=provinceDetail;
  redraws.push(()=>provinceDetail(detailProvince));
  on('province-tabs',tabs=>{
    let chosen=codes[0];
    const draw=()=>{
      tabs.replaceChildren(...codes.map(p=>{const b=button(place(p),'tab',()=>{chosen=p;draw();tabs.children[codes.indexOf(p)].focus({preventScroll:true});});b.setAttribute('aria-pressed',String(p===chosen));return b;}));
      provinceDetail(chosen);
    };
    return draw;
  });

  // Phone times: one shared instant, read in six time zones from west to east.
  on('clock-rows',rows=>{
    const zones=[['Asia/Shanghai',['成都','Chengdu']],['America/Los_Angeles',['洛杉矶、西雅图','Los Angeles, Seattle']],['America/Chicago',['芝加哥、达拉斯、休斯敦','Chicago, Dallas, Houston']],['America/Toronto',['多伦多、蒙特利尔、纽约','Toronto, Montréal, New York']],['America/Halifax',['哈利法克斯、蒙克顿、夏洛特敦','Halifax, Moncton, Charlottetown']],['America/St_Johns',['圣约翰斯','St. John’s']]];
    const east=zones.findIndex(([zone])=>zone==='America/Toronto');
    const slider=$('clock-slider');
    let midnight,good,followNow=true;
    const minuteOf=(at,shift)=>((at+shift)%1440+1440)%1440;
    const kind=m=>m>=540&&m<1080?'work':m>=480&&m<1320?'awake':'sleep';
    const words={work:['上班时间','Working hours'],awake:['还醒着','Awake'],sleep:['多半在睡觉','Probably asleep']};
    const lines=zones.map(([zone,name])=>{
      const row=make('div',undefined,'clock-row'),strip=make('span',undefined,'strip');
      const title=make('b'),time=make('time'),state=make('span');
      strip.setAttribute('aria-hidden','true');
      row.append(title,time,strip,state);rows.append(row);
      return {zone,name,title,time,strip,state};
    });
    const clock=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
    function prepareDay(start){
      midnight=start;
      const slots=lines.map(({zone,strip})=>{
        // Most days have one UTC offset. On transition days sample each slot
        // separately to preserve the missing/repeated hour and NL's half hour.
        const first=offset(zone,new Date(start*60000)),last=offset(zone,new Date((start+1410)*60000));
        const states=Array.from({length:48},(_,i)=>{
          const at=start+i*30;
          return kind(minuteOf(at,first===last?first:offset(zone,new Date(at*60000))));
        });
        strip.replaceChildren(...states.map(cls=>make('i',undefined,cls)));
        return states;
      });
      good=[];
      for(let i=0;i<48;i++){
        if(slots[0][i]==='sleep'||slots[east][i]==='sleep')continue;
        if(good.length&&good.at(-1)[1]===i*30)good.at(-1)[1]+=30;
        else good.push([i*30,i*30+30]);
      }
    }
    function draw(){
      const now=Date.now()/60000,shift=offset('Asia/Shanghai');
      const start=Math.floor((now+shift)/1440)*1440-shift;
      if(start!==midnight)prepareDay(start);
      // Rounding 23:53 to 00:00 would show the wrong weekday in every zone.
      if(followNow)slider.value=Math.min(Number(slider.max),Math.round((now-start)/15)*15);
      const minute=Number(slider.value),at=start+minute,instant=new Date(at*60000);
      const descriptions=[];
      const awake=lines.map(({zone,name,title,time,strip,state})=>{
        const status=kind(minuteOf(at,offset(zone,instant))),text=localTime(zone,instant);
        title.textContent=say(name);time.textContent=text;
        strip.style.setProperty('--at',minute/1440*100+'%');
        state.className='state '+status;state.textContent=say(words[status]);
        descriptions.push(say(name)+' '+text);
        return status!=='sleep';
      });
      slider.setAttribute('aria-valuetext',descriptions.join(t('，',', ')));
      const inBoth=awake[0]&&awake[east],allUp=awake.every(Boolean);
      $('clock-advice').textContent=(allUp?t('这个点六地都醒着，可以打。','Everyone is awake. Go ahead and call.'):inBoth?t('成都和多伦多都醒着，其他地方有人在睡，看清楚再拨。','Chengdu and Toronto are awake. Someone elsewhere is not, so check the row first.'):t('这个点总有一边在睡觉，先发消息吧。','Someone is asleep at this hour. Send a message instead.'))+t('',' ')+
        t('今天成都和多伦多、纽约都在 8 点到 22 点之间的时段：','Today Chengdu, Toronto and New York are all between 08:00 and 22:00 during ')+good.map(([a,b])=>clock(a)+'–'+clock(b)).join(t('，',' and '))+t('（成都时间）。',' (Chengdu time).');
    }
    slider.oninput=()=>{followNow=false;draw();};
    $('clock-now').onclick=()=>{followNow=true;draw();slider.focus({preventScroll:true});};
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw();});
    window.addEventListener('pageshow',event=>{if(event.persisted)draw();});
    return draw;
  });

  // The façade: solid boxes in one orthographic view, pulled apart along the outward axis.
  on('facade-stage',stage=>{
    const parts=exploreText.parts,slider=$('facade-slider');
    let chosen='M4';
    const U=62,X=[.93*U,.2*U],Y=[-.56*U,.37*U],Z=[0,-U];
    const at=(x,y,z)=>[x*X[0]+y*Y[0]+z*Z[0],x*X[1]+y*Y[1]+z*Z[1]];
    const boxes=[],add=(id,layer,x,z,w,h,y=0,d=.12,cls='')=>boxes.push({id,layer,x,y,z,w,h,d,cls});
    for(const z of [-.32,3.42,7.1])add('',0,-.25,z,9.5,.3,-2.2,2.0);
    for(const z of [3.44,7.12])for(const x of [0,3,6,9])add('M1',1,x-.24,z,.48,.27,-.12,.1);
    for(const x of [0,3,6,9])add('M2',2,x-.11,0,.22,7.35,0,.26);
    for(const z of [3.0,4.05])for(const x of [.11,3.11,6.11])add('M2',2,x,z,2.78,.17,.03,.2);
    for(const x of [0,3,6,9])add('M3',3,x-.07,0,.14,7.35,.3,.24);
    for(const z of [0,2.95,4.12,7.25])for(const x of [.07,3.07,6.07]){if(z===0&&x>3&&x<6)continue;add('M3',3,x,z,2.86,.11,.32,.2);}
    for(const x of [.1,6.1])add('M4',4,x,.13,2.8,2.8,.56,.07,'glass');
    for(const x of [.1,3.1])add('M4',4,x,4.25,2.8,2.98,.56,.07,'glass');
    add('M4',4,6.1,4.25,2.8,1.7,.56,.07,'glass');
    for(const x of [.08,3.08,6.08])add('M5',4.35,x,3.0,2.84,1.2,.6,.1);
    for(const x of [3.12,4.54]){
      add('M6',5.1,x,.02,1.34,.12,.62,.1);add('M6',5.1,x+.12,.14,1.1,2.62,.65,.04,'glass');add('M6',5.1,x,.14,.12,2.62,.62,.1);add('M6',5.1,x+1.22,.14,.12,2.62,.62,.1);add('M6',5.1,x,2.76,1.34,.12,.62,.1);
    }
    add('M7',5.1,6.1,6.02,2.8,.1,.62,.1);add('M7',5.1,6.2,6.12,2.6,1.0,.65,.04,'glass');add('M7',5.1,6.1,6.12,.1,1.0,.62,.1);add('M7',5.1,8.8,6.12,.1,1.0,.62,.1);add('M7',5.1,6.1,7.12,2.8,.1,.62,.1);
    const order=['M2','M1','M3','M4','M5','M6','M7'];
    const drawing=svg('svg',{class:'facade-svg',role:'group'});
    stage.append(drawing);
    const groups=new Map(),layers=[],axes=[];
    // One frame that fits both the closed and the fully open wall.
    const frame=[];
    for(const b of boxes)for(const open of [0,1.32])for(const x of [b.x,b.x+b.w])for(const z of [b.z,b.z+b.h])for(const y of [b.y,b.y+b.d])frame.push(at(x,y+b.layer*open,z));
    const [left,top_]=[0,1].map(k=>Math.min(...frame.map(p=>p[k]))-8),[right,bottom]=[0,1].map(k=>Math.max(...frame.map(p=>p[k]))+8);
    drawing.setAttribute('viewBox',[left,top_,right-left,bottom-top_].map(Math.round).join(' '));
    // Orthographic projection is linear. Draw each face once and translate
    // each rigid layer along Y, preserving titles and hit targets while dragging.
    function buildWall(){
      for(const [x,z] of [[0,0],[9,0],[0,7.35],[9,7.35]]){
        const a=at(x,-.1,z),line=svg('line',{x1:a[0],y1:a[1],class:'axis'});
        axes.push({x,z,line});drawing.append(line);
      }
      const depths=[...new Set(boxes.map(b=>b.layer))].sort((a,b)=>a-b);
      for(const layer of depths)for(const id of [...new Set(boxes.filter(b=>b.layer===layer).map(b=>b.id))]){
        const g=svg('g',{class:'part '+(id||'floor')});
        for(const b of boxes.filter(v=>v.layer===layer&&v.id===id).sort((p,q)=>p.y-q.y||p.x-q.x||p.z-q.z)){
          const y0=b.y,y1=y0+b.d,x1=b.x+b.w,z1=b.z+b.h;
          const face=(cls,...pts)=>g.append(svg('polygon',{points:pts.map(p=>at(...p).map(v=>v.toFixed(1)).join(',')).join(' '),class:cls+' '+b.cls}));
          face('side',[x1,y0,b.z],[x1,y1,b.z],[x1,y1,z1],[x1,y0,z1]);
          face('top',[b.x,y0,z1],[x1,y0,z1],[x1,y1,z1],[b.x,y1,z1]);
          face('front',[b.x,y1,b.z],[x1,y1,b.z],[x1,y1,z1],[b.x,y1,z1]);
        }
        if(id){g.addEventListener('click',()=>choose(id));g.prepend(svg('title'));groups.set(id,g);}
        if(layer)layers.push({g,layer});
        drawing.append(g);
      }
    }
    buildWall();
    function paint(){
      const open=Number(slider.value)/100*1.32;
      for(const {x,z,line} of axes){
        const [endX,endY]=at(x,5.1*open+.7,z);
        line.setAttribute('x2',endX);line.setAttribute('y2',endY);
      }
      for(const {g,layer} of layers)g.setAttribute('transform','translate('+at(0,layer*open,0).join(' ')+')');
    }
    function mark(){for(const [id,g] of groups)g.classList.toggle('chosen',id===chosen);drawing.setAttribute('aria-label',t('幕墙分层图，当前选中 ','Exploded façade, selected: ')+say(parts.find(p=>p.id===chosen).name));}
    const number=n=>n<10?n.toFixed(1):Math.round(n).toLocaleString('en-CA');
    function panel(){
      const part=parts.find(p=>p.id===chosen),counts=data.matrix[chosen];
      const like=part.area?t('铺开约有 '+number(part.area/420)+' 个标准篮球场大。','Laid flat, about '+number(part.area/420)+' basketball courts.'):t('大约是 '+number(part.kg/100)+' 只大熊猫的体重，按每只 100 kg 计。','About the weight of '+number(part.kg/100)+' giant pandas at 100 kg each.');
      const head=make('div',undefined,'amount');head.append(make('strong',say(part.amount)),make('span',like));
      const bars=make('div',undefined,'coverage'),max=Math.max(1,...codes.map(p=>counts[p][0]+counts[p][1]));
      for(const p of codes){
        const [same,rest]=counts[p],row=members?make('a',undefined,'cover-row'):button(undefined,'cover-row',()=>window.portalProvince?.(p));
        if(members)row.href=listLink(p,chosen);
        row.setAttribute('aria-description',t('同类 '+same+' 份，部分相关 '+rest+' 份',same+' similar, '+rest+' partly related'));
        const track=make('span',undefined,'stack'),a=make('i'),b=make('i');a.style.width=100*same/max+'%';b.style.width=100*rest/max+'%';track.append(a,b);
        row.append(make('span',place(p)),track,make('b',String(same)));bars.append(row);
      }
      const i=order.indexOf(chosen),step=(d,label,name)=>{const b=button(undefined,'round',()=>choose(order[(i+d+order.length)%order.length],d));b.setAttribute('aria-label',label);b.append(icon(name));return b;};
      const foot=make('div',undefined,'part-foot');foot.append(step(-1,t('上一层','Previous part'),'prev'),make('span',(i+1)+' / '+order.length),step(1,t('下一层','Next part'),'next-icon'));
      if(members){const a=make('a',t('查阅同类档案','Open matching profiles'),'step-link');a.href=listLink('',chosen);foot.append(a);}
      $('part-panel').replaceChildren(make('h3',say(part.name)),make('p',say(part.what)),head,make('h4',t('对照供应商时','When comparing suppliers')),make('p',say(part.check)),make('h4',t('六省有同类产品资料的档案','Profiles with similar products, by province')),bars,make('p',t('白色是同类，灰色是部分相关。点省名看该省情况。','White means similar, grey means partly related. Select a province for details.'),'note'),foot);
    }
    let centering;
    function choose(id,direction){
      chosen=id;mark();panel();
      all('#part-buttons button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.part===id)));
      // Only the narrow layout scrolls. Measure after the other panels have rendered.
      cancelAnimationFrame(centering);
      if(matchMedia('(max-width:920px)').matches)centering=requestAnimationFrame(()=>{
        const box=$('part-buttons'),chip=box.querySelector('[aria-pressed=true]');
        if(chip)box.scrollTo({left:chip.offsetLeft-box.clientWidth/2+chip.offsetWidth/2,behavior:still()?'instant':'smooth'});
      });
      if(direction)$('part-panel').querySelector(direction<0?'.round:first-of-type':'.round:last-of-type')?.focus({preventScroll:true});
    }
    window.portalPart=(id,scroll)=>{if(!parts.some(p=>p.id===id))return;choose(id);if(scroll)portalViews.open('facade');};
    let play=0;
    slider.oninput=()=>{cancelAnimationFrame(play);paint();label();};
    $('facade-toggle').onclick=()=>{
      const from=Number(slider.value),to=from>50?0:100;cancelAnimationFrame(play);
      if(still()){slider.value=to;paint();return label();}
      const start=performance.now(),run=now=>{const k=Math.min(1,(now-start)/900),e=1-(1-k)**3;slider.value=from+(to-from)*e;paint();if(k<1)play=requestAnimationFrame(run);else label();};
      play=requestAnimationFrame(run);
    };
    const label=()=>{$('facade-toggle').textContent=Number(slider.value)>50?t('合起来','Put together'):t('拆开看','Pull apart');};
    return ()=>{
      for(const [id,g] of groups)g.firstChild.textContent=say(parts.find(p=>p.id===id).name);
      $('part-buttons').replaceChildren(...order.map(id=>{const b=button(say(parts.find(p=>p.id===id).name),'tab',()=>choose(id));b.dataset.part=id;return b;}));
      paint();choose(chosen);label();
    };
  });

  // Seventeen chapters as columns. Height is the number of checks in each.
  on('chapter-columns',columns=>{
    let index=0;
    const max=Math.max(...data.checks),stageOf=i=>exploreText.stages.find(([a,b])=>i+1>=a&&i+1<=b);
    function show(i,focus){
      index=i;const [zh,en,label,url]=exploreText.chapters[i],n=data.checks[i],number=String(i+1).padStart(2,'0');
      all('button',columns).forEach((b,k)=>{b.setAttribute('aria-pressed',String(k===i));b.tabIndex=k===i?0:-1;});
      if(focus)all('button',columns)[i].focus({preventScroll:true});
      const refs=make('p',undefined,'refs');refs.append(outside(label,url));
      const body=[make('p',t('第 '+number+' 章，','Chapter '+number+', ')+say(stageOf(i)[2]),'note'),make('h3',t(data.chapters[i],en)),...(isEn()?[]:[make('p',zh)]),
        make('p',t('本章配有 '+n+' 个检查项。先从官方入口看起：',n+' checks go with this chapter. Start with the official page:')),refs];
      if(members){const a=make('a',t('阅读这一章','Read this chapter'),'step-link');a.href='site/generated/guide.html#c'+number;const b=make('a',t('打开检查项','Open the checks'),'step-link');b.href='site/generated/guide.html#tasks-'+number;refs.append(a,b);}
      $('chapter-panel').replaceChildren(...body);
    }
    columns.addEventListener('keydown',e=>{
      const go={ArrowLeft:-1,ArrowRight:1}[e.key];if(!go)return;
      e.preventDefault();show((index+go+17)%17,true);
    });
    window.portalChapter=i=>{show(i);portalViews.open('journey');};
    return ()=>{
      columns.replaceChildren(...exploreText.stages.map(([a,b,pair])=>{
        const g=make('div',undefined,'stage');g.style.setProperty('--n',b-a+1);
        const set=make('div');
        for(let i=a-1;i<b;i++){
          const c=button(undefined,'column',()=>show(i)),bar=make('i');bar.style.height=100*data.checks[i]/max+'%';
          c.setAttribute('aria-description',t('第 '+(i+1)+' 章，','Chapter '+(i+1)+', ')+data.checks[i]+t(' 个检查项',' checks'));
          c.append(make('b',String(data.checks[i])),bar,make('span',String(i+1).padStart(2,'0')));set.append(c);
        }
        g.append(set,make('p',say(pair)));return g;
      }));
      show(index);
    };
  });

  // Terms: search across both languages, one definition at a time.
  on('term-list',list=>{
    let group='',word='',current='LMIA';
    const input=$('term-search'),plain=s=>s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f\s.·/-]/g,'');
    function show(code,reveal=false){
      current=code;const [abbr,zh,en,text,label,url]=exploreText.terms.find(x=>x[0]===code);
      all('button',list).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.term===code)));
      const nodes=[make('h3',abbr),make('p',t(zh+'，'+en,en),'note'),make('p',say(text))];
      if(url){const p=make('p',undefined,'refs');p.append(outside(label,url));nodes.push(p);}
      if(members){const p=make('p',undefined,'refs');p.append(button(t('在全站搜索','Search this site'),'step-link',()=>window.portalSearch?.(abbr==='Lien'?'留置':abbr==='Bond'?'保函':abbr==='Constructor'?'constructor':abbr.split(' / ')[0])));nodes.push(p);}
      $('term-panel').replaceChildren(...nodes);
      if(reveal&&matchMedia('(max-width:920px)').matches)portalViews.to($('term-panel'),'nearest');
    }
    function fill(){
      const key=plain(word),inName=x=>plain(x.slice(0,3).join(' ')).includes(key);
      const found=exploreText.terms.filter(x=>(!group||x[6]===group)&&plain(x.slice(0,4).flat().join(' ')).includes(key)).sort((a,b)=>inName(b)-inName(a));
      list.replaceChildren(...found.map(x=>{const b=button(undefined,'term',e=>show(x[0],e.detail>0));b.dataset.term=x[0];b.setAttribute('aria-controls','term-panel');b.append(make('b',x[0]),make('span',t(x[1],x[2])));return b;}));
      if(!found.length){
        list.append(make('p',t('这里没有这个词。换个写法，或清空搜索再看。','No such term here. Try another spelling or clear the search.'),'note'));
        $('term-panel').replaceChildren();
      }
      if(found.length)show(found.some(x=>x[0]===current)?current:found[0][0]);
      all('#term-groups button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.group===group)));
    }
    input.oninput=()=>{word=input.value.trim();fill();};
    window.portalTerm=code=>{
      if(!exploreText.terms.some(x=>x[0]===code))return;
      group='';word='';input.value='';current=code;fill();
      portalViews.open('terms');
    };
    return ()=>{
      input.placeholder=t('搜索缩写、中文或英文','Search in Chinese or English');
      $('term-groups').replaceChildren(...[['',['全部','All']],...Object.entries(exploreText.termGroups)].map(([k,pair])=>{const b=button(say(pair),'tab',()=>{group=k;fill();});b.dataset.group=k;return b;}));
      fill();
    };
  });

  on('quiz-card',card=>{
    const answers=[];let i=0;
    const cheers=[['这题你会。','You know this one.'],['稳。','Solid.'],['答对了。','Correct.']];
    function draw(){
      const total=exploreText.quiz.length;
      if(i>=total){
        const right=answers.filter((a,k)=>a===exploreText.quiz[k].ok).length;
        const line=right===total?t('满分。可以戴上焊帽了。','Full marks. Put the welding helmet on.'):right>=total*.6?t('底子不错，剩下的看一遍解释就记住了。','A good base. One look at the explanations will fix the rest.'):t('没关系，这些本来就容易混。翻翻上面的术语，再来一次。','No problem, these are easy to mix up. Look through the terms and try again.');
        const again=button(t('再来一次','Try again'),'btn strong',()=>{answers.length=0;i=0;draw();});
        const score=make('strong',right+' / '+total,'score');
        card.replaceChildren(score,make('p',line),again);
        if(right===total)sparks(score);
        return;
      }
      const item=exploreText.quiz[i],picked=answers[i];
      const options=make('div',undefined,'options');
      item.a.forEach((pair,k)=>{
        const b=button(say(pair),'option',()=>{answers[i]=k;draw();const picks=all('.option',card);if(k===item.ok)sparks(picks[k]);card.querySelector('.btn')?.focus({preventScroll:true});});
        if(picked!==undefined){b.disabled=true;if(k===item.ok)b.classList.add('right');else if(k===picked)b.classList.add('wrong');}
        options.append(b);
      });
      const nodes=[make('p',(i+1)+' / '+total,'note'),make('h3',say(item.q)),options];
      if(picked!==undefined){
        const why=make('div',undefined,'why');why.setAttribute('role','status');
        why.append(make('b',picked===item.ok?say(cheers[i%3]):t('正确答案：','Answer: ')+say(item.a[item.ok])),make('p',say(item.why)));
        nodes.push(why,button(i<total-1?t('下一题','Next question'):t('看结果','See result'),'btn strong',()=>{i++;draw();}));
      }
      card.replaceChildren(...nodes);
    }
    return draw;
  });

  on('member-files',box=>()=>{
    const items=[
      [['研究报告','Research report'],['43 页正文，附证据索引。','43 pages with an evidence index.']],
      [['六省企业名录','Company directory'],['400 份档案，可按省、产品和证据状态筛选，两到四家并排比较。','400 profiles with filters by province, product and evidence, plus side-by-side comparison.']],
      [['企业核查册','Company checklists'],['592 页，每家公司逐题列出已核和未核。','592 pages listing what is and is not verified for each company.']],
      [['工程手册','Construction guide'],['17 章全文，每条规定都能点回原始出处。','17 full chapters, with every rule linked to its source.']],
      [['执行检查单','Project checks'],['208 项，可以记录进度并导出。','208 items with progress tracking and export.']],
      [['资金测算','Cash flow calculator'],['改工期和账期，看垫资峰值在哪一周。','Change duration and payment terms to see the peak funding week.']]
    ];
    const base=$('repo-link').href+'/tree/main/';
    const study=base+'research/lisheng-eastern-canada-20261227/';
    const guide=base+'canada-construction-entry/';
    const destinations=[study.replace('/tree/','/blob/')+'REPORT.md',study+'provinces',study+'pdf',guide,guide+'data',guide+'chapters'];
    items.push([['市场统计与复算','Market data'],['统计原表、提取方法、数据校验与复核记录。','Source tables, extraction method, checks and review log.']]);
    destinations.push(base+'research/eastern-markets-20261229/');
    box.replaceChildren(...items.map(([name,text],i)=>{
      const d=make('details'),s=make('summary',say(name));
      s.append(icon('plus'));
      const url=destinations[i];
      const p=make('p',say(text));p.append(' ',outside(t('查看资料','Open files'),url));
      d.append(s,p);return d;
    }));
  });
  window.addEventListener('site-language',()=>redraws.forEach(draw=>draw()));
  window.portalSparks=sparks;
})();

'use strict';
// All numbers and labels come from the local build. URLs carry only validated facets.
const marketKit = (() => {
  const $ = id => document.getElementById(id);
  const data = JSON.parse($('market-data').textContent);
  const survey = JSON.parse($('insight-data').textContent);
  const member = document.body.classList.contains('members');
  const en = () => document.documentElement.lang === 'en';
  const t = (zh, english) => (en() ? english : zh);
  const word = pair => pair[+en()];
  const name = p =>
    p === 'E'
      ? t('六省合计', 'Six provinces')
      : p === 'CA'
        ? t('加拿大全国', 'Canada')
        : word(survey.names[p]);
  const build = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const action = (text, handler, cls) => {
    const node = build('button', text, cls);
    node.type = 'button';
    node.onclick = handler;
    return node;
  };
  const link = (text, href, cls) => {
    const node = build('a', text, cls);
    node.href = href;
    return node;
  };
  const options = (element, items, value) => {
    element.replaceChildren(...items.map(([k, label]) => new Option(label, k)));
    element.value = items.some(([k]) => k === value) ? value : items[0][0];
  };
  const focus = id => {
    const node = $(id);
    if (!node) return;
    node.tabIndex = -1;
    node.focus({ preventScroll: true });
    portalViews.to(node);
  };
  const share = async (id, fields) => {
    const box = $(id + '-message');
    // Redrawing, exporting or starting another copy invalidates this attempt.
    // Never let a late clipboard response replace a load error and its retry button.
    const pending = document.createTextNode(t('正在复制…', 'Copying…'));
    box.replaceChildren(pending);
    const url = new URL(
      en()
        ? 'https://www.cdlishengmetal.com/en/research.html'
        : 'https://www.cdlishengmetal.com/research.html'
    );
    for (const [key, value] of Object.entries(fields)) if (value) url.searchParams.set(key, value);
    url.hash = id;
    try {
      await navigator.clipboard.writeText(url.href);
      if (pending.parentNode !== box) return;
      box.textContent = t('已复制此视图的官网链接。', 'Copied a public link to this view.');
    } catch {
      if (pending.parentNode !== box) return;
      const field = build('input');
      field.readOnly = true;
      field.value = url.href;
      field.setAttribute('aria-label', t('手动复制链接', 'Copy link manually'));
      box.replaceChildren(t('请选择并复制下方链接。', 'Select and copy this link.'), field);
      field.focus();
      field.select();
    }
  };
  function download(name, rows, message) {
    // Only fixed labels, codes and calculated values are exported, never search input.
    const cell = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
    const content = rows.map(row => row.map(cell).join(',')).join('\r\n');
    const url = URL.createObjectURL(
      new Blob(['\uFEFF', content, '\r\n'], { type: 'text/csv;charset=utf-8' })
    );
    const a = link('', url);
    a.download = name + '.csv';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    $(message + '-message').textContent = t(
      '已生成 CSV，原表未列值的单元格保留为空。',
      'CSV prepared. Unreported cells are blank.'
    );
  }
  // A note about the last copy or export is in the language it was written in.
  addEventListener('site-language', () => {
    for (const note of document.querySelectorAll('[id$="-message"]'))
      if (!note.childElementCount) note.textContent = '';
  });
  const valid = (obj, key) => !!key && Object.hasOwn(obj, key);
  const query = new URLSearchParams(location.search);
  const all = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  return {
    $,
    all,
    data,
    survey,
    member,
    en,
    t,
    word,
    name,
    build,
    action,
    link,
    options,
    focus,
    share,
    download,
    valid,
    query
  };
})();

'use strict';
// A missing cell stays distinct from a published 0. Ratios use sums, never averages of rates.
const marketSeries = (() => {
  const { data, t, word, en, name, valid } = marketKit;
  const periods = {
    ytd: [36, 10, '2026 年 1–10 月', 'Jan–Oct 2026'],
    rolling: [34, 12, '近 12 个月 · 至 2026.10', '12 months to Oct 2026'],
    q3: [42, 3, '2026 年第三季度', 'Q3 2026'],
    h1: [36, 6, '2026 年上半年', 'Jan–Jun 2026'],
    2025: [24, 12, '2025 全年', 'Full year 2025'],
    2024: [12, 12, '2024 全年', 'Full year 2024'],
    custom: [36, 10, '自选月份', 'Custom months']
  };
  const bands = ['1–4', '5–9', '10–19', '20–49', '50–99', '100–199', '200–499', '500+'];
  const modes = {
    invest: {
      list: data.structures,
      fallback: 'nonres',
      label: ['建筑类型', 'Building type'],
      basis: ['价格口径', 'Prices'],
      options: { nominal: ['现价', 'Current CAD'], real: ['2023 年不变价', '2023 CAD'] }
    },
    trade: {
      list: data.products,
      fallback: '761010',
      label: ['商品 · HS6', 'Product · HS6'],
      basis: ['原产地', 'Origin'],
      options: { world: ['全球（含中国）', 'World incl. China'], CN: ['中国原产', 'China'] }
    },
    locations: {
      list: data.industries,
      fallback: '332321',
      label: ['行业 · NAICS', 'Industry · NAICS'],
      basis: ['雇员规模', 'Employees'],
      options: {
        total: ['全部有雇员地点', 'All with employees'],
        ...Object.fromEntries(bands.map((b, i) => ['b' + (i + 1), [b + ' 人', b]]))
      }
    }
  };
  const dictionary = (mode, k) => (mode === 'invest' ? '' : k + ' · ') + word(modes[mode].list[k]);
  function validate({ mode, item, basis, period, area, from, to }) {
    if (!valid(modes, mode)) mode = 'invest';
    const m = modes[mode];
    const dates = data.months;
    const first = dates.indexOf(from) >= 12 ? dates.indexOf(from) : 36;
    const last = dates.indexOf(to);
    return {
      mode,
      item: valid(m.list, item) ? item : m.fallback,
      basis: valid(m.options, basis) ? basis : Object.keys(m.options)[0],
      period: valid(periods, period) ? period : 'ytd',
      from: dates[first],
      to: dates[last < first ? Math.min(first + 11, dates.length - 1) : Math.min(last, first + 11)],
      area: [...data.provinces, 'E', 'CA'].includes(area) ? area : 'E'
    };
  }
  const sum = cells => cells.reduce((s, v) => (v == null ? s : (s ?? 0) + v), null);
  const ratio = (x, y) => (x == null || !y ? null : (100 * x) / y);
  const change = (x, y) => (x == null || !y ? null : (100 * (x - y)) / y);
  const whole = v => (v == null ? '—' : v.toLocaleString('en-CA'));
  const percent = (v, signed = false) => {
    if (v == null) return '—';
    const n = +v.toFixed(2);
    return (signed && n > 0 ? '+' : '') + n.toFixed(2) + '%';
  };
  const amount = (value, isCount = false) => {
    if (value == null) return ['—', ''];
    if (isCount) return [whole(value), t('个经营地点', 'locations')];
    const [mult, unit] = en()
      ? value >= 1e9
        ? [1e9, 'B CAD']
        : value >= 1e6
          ? [1e6, 'M CAD']
          : value >= 1e4
            ? [1e3, 'K CAD']
            : [1, 'CAD']
      : value >= 1e8
        ? [1e8, '亿加元']
        : value >= 1e4
          ? [1e4, '万加元']
          : [1, '加元'];
    return [mult === 1 ? whole(value) : (value / mult).toFixed(2), unit];
  };
  const valueText = (x, count = false) => (count ? whole(x) : amount(x).join(' ').trim());
  function read(state) {
    const { mode, item, basis, period } = state;
    const business = mode === 'locations',
      trade = mode === 'trade';
    const [start, len, zh, eng] =
      period === 'custom'
        ? [
            data.months.indexOf(state.from),
            data.months.indexOf(state.to) - data.months.indexOf(state.from) + 1,
            state.from + ' 至 ' + state.to,
            state.from + ' to ' + state.to
          ]
        : periods[period];
    const range = business ? t('2026 年 6 月', 'June 2026') : t(zh, eng);
    const label = dictionary(mode, item);
    const unit = word(modes[mode].options[basis]);
    const primary = business ? data.locations[item] : data[mode][item + '-' + basis];
    const band = basis === 'total' ? 0 : Number(basis.slice(1));
    const current = business ? bands : data.months.slice(start, start + len);
    const previous = business ? [] : data.months.slice(start - 12, start + len - 12);
    function vector(series, place) {
      if (place !== 'E') return series[place];
      return series.ON.map((_, i) => sum(data.provinces.map(p => series[p][i])));
    }
    function total(series, p) {
      return sum(vector(series, p).slice(start, start + len));
    }
    function stats(p) {
      const raw = vector(primary, p);
      const now = business ? raw.slice(1) : raw.slice(start, start + len);
      const prior = business ? [] : raw.slice(start - 12, start - 12 + len);
      const value = business ? raw[band] : sum(now);
      const base = sum(prior);
      const cn = trade ? total(data.trade[item + '-CN'], p) : null;
      const world = trade ? total(data.trade[item + '-world'], p) : null;
      const months = now.filter(v => v != null).length,
        priorMonths = prior.filter(v => v != null).length;
      return {
        p,
        now,
        prior,
        value,
        base,
        yoy: change(value, base),
        cn,
        world,
        months,
        priorMonths,
        sparse: trade && (months < now.length || priorMonths < prior.length),
        share: trade ? ratio(cn, world) : business ? ratio(value, raw[0]) : null,
        overall: business ? raw[0] : null
      };
    }
    const byPlace = Object.fromEntries(['E', ...data.provinces, 'CA'].map(p => [p, stats(p)]));
    const rows = data.provinces.map(p => byPlace[p]).sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
    const active = byPlace[state.area];
    const metric = business
      ? t('经营地点', 'Locations')
      : trade
        ? t('进口额', 'Imports')
        : t('投资额', 'Investment');
    return {
      active,
      rows,
      byPlace,
      state,
      business,
      trade,
      current,
      previous,
      label,
      unit,
      metric,
      range,
      band
    };
  }
  const licence =
    'Adapted from Statistics Canada, Investment in Building Construction and Canadian International Merchandise Trade (Jan 2023–Oct 2026), Canadian Business Counts, with employees (June 2026). This does not constitute an endorsement by Statistics Canada of this product.';
  function exportRows(view) {
    const { business, trade, state, current, previous, label, byPlace, unit } = view;
    const reference = business ? '33-10-1174-01' : trade ? 'CIMT HS6' : '34-10-0293-01';
    const headings = [
      'row_type',
      'series',
      'code',
      'category',
      'area',
      'geography',
      'basis',
      'measure',
      'period',
      'value',
      'prior_period',
      'prior_value',
      'change_pct',
      'CN_CAD',
      'world_CAD',
      'CN_pct',
      'months_reported',
      'prior_months_reported',
      'months_in_period',
      'compiled',
      'attribution'
    ];
    const result = [headings];
    for (const p of ['E', ...data.provinces, 'CA']) {
      const d = byPlace[p];
      const lead = [reference, state.item, label, p, name(p), unit, business ? 'locations' : 'CAD'];
      const tail = [data.asOf, licence];
      const ratioText = v => (v == null ? null : Number(v.toFixed(6)));
      result.push([
        'selection',
        ...lead,
        business ? '2026-06' : current[0] + '/' + current.at(-1),
        d.value,
        business ? null : previous[0] + '/' + previous.at(-1),
        d.base,
        ratioText(d.yoy),
        d.cn,
        d.world,
        trade ? ratioText(d.share) : null,
        business ? null : d.months,
        business ? null : d.priorMonths,
        business ? null : current.length,
        ...tail
      ]);
      const series = key =>
        p === 'E'
          ? data.provinces.map(code => data.trade[state.item + '-' + key][code])
          : [data.trade[state.item + '-' + key][p]];
      const at = (key, m) => sum(series(key).map(s => s[data.months.indexOf(m)]));
      current.forEach((m, i) => {
        if (business) {
          result.push([
            'band',
            ...lead.slice(0, 5),
            bands[i] + ' employees',
            'locations',
            '2026-06',
            d.now[i],
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            ...tail
          ]);
        } else {
          const cn = trade ? at('CN', m) : null,
            w = trade ? at('world', m) : null;
          result.push([
            'month',
            ...lead,
            m,
            d.now[i],
            previous[i],
            d.prior[i],
            ratioText(change(d.now[i], d.prior[i])),
            cn,
            w,
            ratioText(ratio(cn, w)),
            Number(d.now[i] != null),
            Number(d.prior[i] != null),
            1,
            ...tail
          ]);
        }
      });
    }
    return result;
  }
  return {
    periods,
    modes,
    bands,
    validate,
    read,
    dictionary,
    sum,
    ratio,
    change,
    whole,
    percent,
    amount,
    valueText,
    exportRows
  };
})();

'use strict';
// The SVG is a projection of the accessible data table. A single slider supports
// the pointer, touch, Home/End and arrow keys, including the sparse trade series.
const marketPlot = (() => {
  const { $, build, t, en } = marketKit;
  const { whole, change, percent, bands } = marketSeries;
  const svg = (tag, attrs, text) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (text != null) node.textContent = text;
    return node;
  };
  const nice = value => {
    if (!value) return 1;
    const step = 10 ** Math.floor(Math.log10(value));
    return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => x * step >= value) * step;
  };
  function ticks(max, business) {
    const units = business
      ? [[1, t('个', 'locations')]]
      : en()
        ? [
            [1e9, 'B CAD'],
            [1e6, 'M CAD'],
            [1e3, 'K CAD'],
            [1, 'CAD']
          ]
        : [
            [1e8, '亿加元'],
            [1e4, '万加元'],
            [1, '加元']
          ];
    const [scale, unit] = units.find(([v]) => max >= v) || units.at(-1);
    const step = Math.max(1, Math.ceil(nice(max / 4)));
    return { limit: step * 4, label: i => String(+((i * step) / scale).toFixed(3)), unit };
  }
  const path = (cells, x, y) => {
    let connected = false,
      d = '';
    cells.forEach((v, i) => {
      if (v == null) {
        connected = false;
        return;
      }
      d += (connected ? 'L' : 'M') + x(i) + ' ' + y(v) + ' ';
      connected = true;
    });
    return d;
  };
  let model, lastWidth;
  const box = $('plot'),
    slider = $('plot-index');
  function render(width) {
    if (!model) return;
    const { business, current, previous, active, band } = model;
    const { now, prior } = active;
    lastWidth = width;
    const height = width < 480 ? 202 : 238;
    const peak = Math.max(0, ...now, ...prior);
    const { limit, label, unit } = ticks(peak, business);
    const margin = 11 + Math.max(...[0, 1, 2, 3, 4].map(i => label(i).length)) * 7;
    const inner = width - margin - 16;
    const single = current.length === 1;
    const step = inner / (current.length - (business || single ? 0 : 1));
    const x = i => margin + step * (i + (business || single ? 0.5 : 0));
    const y = v => height - 29 - ((height - 46) * v) / limit;
    const fig = svg('svg', {
      viewBox: [0, 0, width, height].join(' '),
      width: '100%',
      height,
      'aria-hidden': 'true'
    });
    const line = (x1, y1, x2, y2, cls) => svg('line', { x1, y1, x2, y2, class: cls });
    for (let i = 0; i <= 4; i++) {
      const pos = y((i * limit) / 4);
      fig.append(
        line(margin, pos, width - 16, pos, 'gridline'),
        svg('text', { x: margin - 10, y: pos + 4, 'text-anchor': 'end' }, label(i))
      );
    }
    const caption = m => {
      if (business) return m;
      const index = Number(m.slice(5));
      return en()
        ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][index - 1]
        : index + '月';
    };
    const stride = business ? (step < 56 ? 2 : 1) : step < 29 ? 3 : step < 36 ? 2 : 1;
    current.forEach((m, i) => {
      if (i % stride === 0)
        fig.append(svg('text', { x: x(i), y: height - 5, 'text-anchor': 'middle' }, caption(m)));
    });
    if (business) {
      const w = Math.min(step * 0.68, 54);
      now.forEach((v, i) => {
        if (v != null)
          fig.append(
            svg('rect', {
              x: x(i) - w / 2,
              y: y(v),
              width: w,
              height: y(0) - y(v),
              class: i + 1 === band ? 'band chosen' : 'band'
            })
          );
        else fig.append(svg('text', { x: x(i), y: y(0) - 6, 'text-anchor': 'middle' }, '—'));
      });
    } else {
      for (const [series, style] of [
        [prior, 'prior'],
        [now, 'current']
      ]) {
        const d = path(series, x, y);
        if (style === 'current' && series.every(v => v != null)) {
          fig.append(
            svg('path', {
              class: 'area',
              d: d + 'L' + x(now.length - 1) + ' ' + y(0) + ' L' + x(0) + ' ' + y(0) + ' Z'
            })
          );
        }
        fig.append(svg('path', { d, class: 'trace ' + style, fill: 'none' }));
        series.forEach((v, i) => {
          if (v != null)
            fig.append(
              svg('circle', { cx: x(i), cy: y(v), r: style === 'current' ? 3.6 : 2.8, class: 'dot ' + style })
            );
        });
      }
    }
    if (now.every(v => v == null) && prior.every(v => v == null))
      fig.append(
        svg(
          'text',
          { x: width / 2, y: height / 2, 'text-anchor': 'middle' },
          t('该组合没有列值', 'No reported values')
        )
      );
    const cursor = svg('g', { class: 'crosshair' });
    fig.append(cursor);
    $('plot-svg').replaceChildren(fig);
    const key = (label, cls) => build('span', label, cls);
    const range = dates => (dates.length === 1 ? dates[0] : dates[0] + ' – ' + dates.at(-1));
    $('legend').replaceChildren(
      ...(business
        ? [key(t('按雇员人数分组', 'Locations by employee band'), 'now')]
        : [key(range(current), 'now'), key(range(previous), 'then')]),
      key(unit, 'axis-unit')
    );
    const inset = business ? step / 2 : 0;
    slider.style.left = margin + inset - 9 + 'px';
    // Keep the transparent touch target inside the chart while a fold or
    // rotation is waiting for ResizeObserver to redraw the ticks.
    slider.style.width = 'calc(100% - ' + (width - inner + 2 * inset - 18) + 'px)';
    slider.max = String(current.length - 1);
    slider.hidden = single;
    const read = () => {
      const i = Number(slider.value);
      cursor.replaceChildren(line(x(i), y(0), x(i), 10, 'cursor-line'));
      if (now[i] != null) cursor.append(svg('circle', { cx: x(i), cy: y(now[i]), r: 5, class: 'marker' }));
      const readout = $('plot-readout');
      const stat = (date, v) => build('span', date + '  ' + whole(v));
      readout.replaceChildren(
        ...(business
          ? [stat(bands[i] + t(' 人 · 经营地点', ' employees · locations'), now[i])]
          : [
              stat(current[i], now[i]),
              stat(previous[i], prior[i]),
              build('b', percent(change(now[i], prior[i]), true)),
              build('small', 'CAD')
            ])
      );
      slider.setAttribute('aria-valuetext', [...readout.children].map(el => el.textContent).join(', '));
    };
    slider.oninput = read;
    slider.onpointermove = e => {
      if (e.pointerType !== 'mouse' || e.buttons || e.target === document.activeElement) return;
      const bounds = slider.getBoundingClientRect(),
        end = current.length - 1;
      const index = Math.max(
        0,
        Math.min(end, Math.round((end * (e.clientX - bounds.left - 9)) / (bounds.width - 18)))
      );
      if (index !== Number(slider.value)) {
        slider.value = String(index);
        read();
      }
    };
    read();
  }
  let pending = false;
  const resize = () => {
    if (pending) return;
    pending = true;
    // Updating the plot can also change its height. Write outside the
    // observer delivery cycle, and ignore panels hidden during a data load.
    requestAnimationFrame(() => {
      pending = false;
      const width = Math.floor(box.getBoundingClientRect().width);
      if (width && lastWidth !== Math.max(230, width)) render(Math.max(230, width));
    });
  };
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(box);
  else window.addEventListener('resize', resize);
  return view => {
    model = view;
    slider.max = String(view.current.length - 1);
    slider.value = String(view.business ? Math.max(0, view.band - 1) : view.current.length - 1);
    slider.hidden = view.current.length === 1;
    // New data does not change the chart width. Coalesce the first measurement
    // with layout instead of forcing a full reflow on every filter change.
    if (lastWidth) render(lastWidth);
    else resize();
  };
})();

'use strict';
// These are prompts to look up the CBSA product definition, not rules for assigning duty.
const marketScope = state => {
  const { $, t, build, link } = marketKit;
  const desk = $('scope-desk');
  desk.hidden = state.mode !== 'trade';
  if (desk.hidden) return;
  const code = state.item;
  const panel = $('scope-detail'),
    references = JSON.parse($('official-links').textContent);
  const source = (k, label) => {
    const a = link(label + ' ↗', references[k]);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  };
  const ae = ['760421', '760429', '761010', '761090'].includes(code);
  const uwm = ['700800', '761010', '761090'].includes(code);
  const metal = /^(73|76)/.test(code);
  desk.querySelector('summary span').textContent =
    'HS ' +
    code +
    ' · ' +
    t('进口前复核', 'Pre-import checks') +
    (ae || uwm ? ' · ' + [ae ? 'AE' : '', uwm ? 'UWM' : ''].filter(Boolean).join(' / ') : '');
  panel.replaceChildren(
    build(
      'p',
      t(
        '截至 2026 年 12 月 29 日。六位编码用于市场统计，不能决定某一批货适用的税率或贸易措施。逐票核对商品定义、排除条款、原产地、出口地和进口日期。',
        'Reviewed on 29 December 2026. A six-digit statistical code cannot determine duties for a shipment. Check the product definition, exclusions, origin, export country and import date.'
      )
    )
  );
  function topic(key, title, text) {
    const s = build('section');
    s.append(build('h3', title), build('p', text), source(key, t('查官方原文', 'Official details')));
    panel.append(s);
  }
  if (ae)
    topic(
      'AE',
      t('AE · 铝挤压材', 'AE · Aluminium extrusions'),
      t(
        '加拿大边境服务局的涉华铝挤压材条目列有这一税号前缀。需比对加工方式、合金系列、截面尺寸、壁厚、每米重量及具体排除项。不能只凭门窗用途判断。',
        'The CBSA entry for certain extrusions from China lists this tariff prefix. Check the process, alloy, section size, wall thickness, mass per metre and exclusions. End use alone is insufficient.'
      )
    );
  if (uwm)
    topic(
      'UWM',
      t('UWM · 单元式墙体', 'UWM · Unitized wall modules'),
      t(
        '这一前缀也见于涉华单元式墙体条目。先确认出运时是独立材料还是装配框架，再对照模块连接和填充形式。该定义区分单元式与构件式、点支式系统。',
        'This prefix appears in the CBSA entry for certain unitized modules from China. Document the frame, assembly, connection and infill at shipment. The definition distinguishes unitized, stick and point-fixed systems.'
      )
    );
  if (metal)
    topic(
      'finance',
      t('钢铝附加税与配额', 'Steel and aluminium measures'),
      t(
        '核对完整税号、适用日期、配额及例外。向进口方确认是否需要钢材熔炼浇铸地或铝材冶炼铸造地证明。附加税和反倾销、反补贴措施须分开复核。',
        'Check the full tariff item, effective dates, quota and exceptions. Ask the importer about supporting metal production records. Review surtaxes separately from anti-dumping and countervailing measures.'
      )
    );
  panel.append(
    build(
      'p',
      t(
        '以下入口供复核，未列出的项目也需查最新清单。具体适用范围以生效裁定为准。',
        'Consult the full list even where no example is shown here. The applicable order or finding governs.'
      )
    ),
    source('SIMA', t('现行措施清单', 'Measures in force')),
    source('scope', t('范围裁定程序', 'Scope rulings'))
  );
};

'use strict';
(() => {
  const { $, all, data, t, name, word, build, action, options, share, download, query, focus } = marketKit;
  const {
    modes,
    periods,
    validate,
    read,
    dictionary,
    change,
    percent,
    ratio,
    whole,
    amount,
    valueText,
    exportRows
  } = marketSeries;
  const state = validate(Object.fromEntries(query));
  const series = $('series-select'),
    basis = $('basis-select'),
    area = $('area-select'),
    period = $('period-select');
  const from = $('period-from'),
    to = $('period-to');
  function months() {
    const custom = state.period === 'custom' && state.mode !== 'locations';
    $('custom-period').hidden = !custom;
    if (!custom) return;
    const start = data.months.indexOf(state.from);
    options(
      from,
      data.months.slice(12).map(m => [m, m]),
      state.from
    );
    options(
      to,
      data.months.slice(start, start + 12).map(m => [m, m]),
      state.to
    );
  }
  const modeButtons = all('[data-mode]');
  const remembered = {};
  let view;
  // Only the hosted edition has an extra set of monthly observations.
  // A shared promise coalesces quick selection changes and can be retried.
  let loading,
    timeouts = 0,
    revision = 0;
  function needsMonthly() {
    return (
      data.monthly &&
      state.mode !== 'locations' &&
      !Object.hasOwn(data[state.mode], state.item + '-' + state.basis)
    );
  }
  function monthly() {
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      const script = build('script');
      // A timed-out script can still be in flight. Don't coalesce its retry.
      const url = new URL(data.monthly.url, location.href);
      if (timeouts) url.searchParams.set('retry', String(timeouts));
      script.src = url.href;
      script.integrity = data.monthly.integrity;
      const timer = setTimeout(() => {
        timeouts++;
        finish(false);
      }, 15000);
      function finish(ok) {
        clearTimeout(timer);
        script.onload = script.onerror = null;
        script.remove();
        const extra = window.marketMonthly;
        delete window.marketMonthly;
        if (!ok || !extra?.invest || !extra?.trade) {
          reject(new Error('Monthly data unavailable'));
          return;
        }
        Object.assign(data.invest, extra.invest);
        Object.assign(data.trade, extra.trade);
        resolve();
      }
      script.onload = () => finish(true);
      script.onerror = () => finish(false);
      document.head.append(script);
    }).finally(() => {
      loading = null;
    });
    return loading;
  }
  function filters() {
    const m = modes[state.mode];
    for (const b of modeButtons) b.setAttribute('aria-pressed', String(state.mode === b.dataset.mode));
    $('series-label').textContent = word(m.label);
    $('basis-label').textContent = word(m.basis);
    options(
      series,
      Object.keys(m.list).map(k => [k, dictionary(state.mode, k)]),
      state.item
    );
    options(
      basis,
      Object.entries(m.options).map(([k, pair]) => [k, word(pair)]),
      state.basis
    );
    $('period-field').hidden = state.mode === 'locations';
    options(
      period,
      ['ytd', 'rolling', 'q3', 'h1', '2025', '2024', 'custom'].map(k => [k, word(periods[k].slice(2))]),
      state.period
    );
    months();
    options(
      area,
      ['E', ...data.provinces, 'CA'].map(p => [p, name(p)]),
      state.area
    );
    draw();
  }
  function choose(next) {
    remembered[state.mode] = { item: state.item, basis: state.basis };
    Object.assign(
      state,
      validate({
        area: state.area,
        period: state.period,
        from: state.from,
        to: state.to,
        ...remembered[next.mode],
        ...next
      })
    );
    filters();
  }
  function selectArea(p, scroll = false, trigger = p) {
    state.area = p;
    area.value = p;
    draw();
    if (scroll || matchMedia('(max-width: 850px)').matches) focus('plot-title');
    else
      $('market-rows')
        .querySelector('[data-area="' + trigger + '"]')
        ?.focus({ preventScroll: true });
  }
  function headline() {
    const { active, business, trade, byPlace, metric, range, label, unit } = view;
    const [num, suffix] = amount(active.value, business);
    $('plot-title').textContent = [name(active.p), label, unit].join(' · ');
    const stat = business
      ? percent(ratio(active.value, byPlace.CA.value))
      : percent(active.yoy, true) + (active.sparse && active.yoy != null ? '*' : '');
    const note = business ? t('占全国', 'of Canada') : t('同比', 'YoY');
    $('headline-value').replaceChildren(
      build('strong', num),
      build('span', suffix),
      build('b', business ? t(note + ' ' + stat, stat + ' ' + note) : note + ' ' + stat, 'delta'),
      build('small', range)
    );
    $('ranking-title').textContent = metric + ' · ' + range;
    const cn = t('中国占比', 'CN share');
    const rows = $('market-rows'),
      max = Math.max(1, ...view.rows.map(d => d.value || 0));
    const row = (tag, c1, c2, c3, c4, click) => {
      const node = click ? action(null, click, 'market-row') : build(tag, null, 'market-row rank-head');
      node.append(c1, c2, c3, c4);
      return node;
    };
    rows.replaceChildren(
      row(
        'div',
        build('span', trade ? t('清关省份', 'Clearance') : t('省份', 'Province')),
        build('span', ''),
        build('span', metric),
        build('span', business ? t('占全国', 'National %') : t('同比', 'YoY'))
      )
    );
    for (const d of view.rows) {
      const track = build('span', null, 'meter'),
        fill = build('i');
      fill.style.width = (100 * (d.value || 0)) / max + '%';
      track.append(fill);
      const label = build('span', name(d.p), 'province-label');
      const prop = business ? ratio(d.value, byPlace.CA.value) : d.yoy;
      const b = row(
        'button',
        label,
        track,
        build('b', valueText(d.value, business)),
        build('span', percent(prop, !business) + (d.sparse && prop != null ? '*' : '')),
        () => selectArea(state.area === d.p ? 'E' : d.p, false, d.p)
      );
      b.dataset.area = d.p;
      b.setAttribute('aria-pressed', String(d.p === state.area));
      b.setAttribute(
        'aria-description',
        [
          whole(d.value),
          business ? t('个经营地点', 'locations') : 'CAD',
          note,
          percent(prop, !business),
          t('查看图表', 'view chart')
        ].join(' ')
      );
      rows.append(b);
    }
    const compare = business
      ? t('雇员档位与全国使用相同口径。', 'The same employee band is used for Canada.')
      : trade
        ? cn + ' ' + percent(active.share)
        : t('未季调 · 同月对比', 'Unadjusted · same months');
    $('market-context').replaceChildren(
      build('span', compare),
      action(t('六省合计', 'Six provinces'), () => selectArea('E', true), 'jump-link'),
      action(t('全国', 'Canada'), () => selectArea('CA', true), 'jump-link')
    );
    if (trade && view.rows.some(d => d.sparse && d.yoy != null)) {
      $('market-context').append(
        build(
          'small',
          t(
            '* 有月份未列值。仅加总有值月份，点击省份查看覆盖情况。',
            '* Some months are unreported. Sums use reported values only. Select a province for coverage.'
          )
        )
      );
    }
  }
  function analysis() {
    const { business, trade, active, byPlace } = view;
    const box = $('data-note'),
      p = name(active.p);
    const note = build('p');
    let jump;
    if (trade) {
      note.textContent = t(
        p +
          '所列进口额中，中国原产 ' +
          valueText(active.cn) +
          '，全球来源 ' +
          valueText(active.world) +
          '，中国占比 ' +
          percent(active.share) +
          '。清关省份可能与最终使用地不同。',
        p +
          ' · China ' +
          valueText(active.cn) +
          ' of ' +
          valueText(active.world) +
          ' from all origins (' +
          percent(active.share) +
          '). Goods may be used outside the province of clearance.'
      );
      jump = action(
        state.basis === 'CN' ? t('看全球来源', 'All origins') : t('只看中国原产', 'China only'),
        () => {
          choose({ ...state, basis: state.basis === 'CN' ? 'world' : 'CN' });
          focus('plot-title');
        },
        'jump-link'
      );
    } else if (business) {
      const east = byPlace.E.value,
        ca = byPlace.CA.value;
      note.textContent = t(
        '这个行业和雇员规模下，六省合计 ' +
          whole(east) +
          ' 个经营地点，全国 ' +
          whole(ca) +
          ' 个。地点数按营业地点统计，同一企业可计多处。',
        'For this industry and size band, ' +
          whole(east) +
          ' locations are reported in the six provinces and ' +
          whole(ca) +
          ' nationwide. One business can operate several locations.'
      );
      jump = action(t('查看企业样本', 'Explore profiles'), () => focus('provinces'), 'jump-link');
    } else {
      const other = read({ ...state, basis: state.basis === 'real' ? 'nominal' : 'real' }).active;
      const [nom, real] = state.basis === 'real' ? [other, active] : [active, other];
      note.textContent = t(
        p +
          '的现价投资同比 ' +
          percent(nom.yoy, true) +
          '，剔除价格变化后为 ' +
          percent(real.yoy, true) +
          '。建筑投资涵盖整个工程，不能直接折算为幕墙订单。',
        p +
          ' · ' +
          percent(nom.yoy, true) +
          ' year over year at current prices and ' +
          percent(real.yoy, true) +
          ' in 2023 dollars. Whole-building investment does not measure façade orders.'
      );
      jump = action(
        state.basis === 'real' ? t('切换到现价', 'Show current CAD') : t('查看不变价', 'Show 2023 CAD'),
        () => {
          choose({ ...state, basis: state.basis === 'real' ? 'nominal' : 'real' });
          focus('plot-title');
        },
        'jump-link'
      );
    }
    if (active.value == null)
      note.textContent = t(
        '原表没有列出该组合的数值，不能据此判定为零。可更换省份、类别或统计口径。',
        'No value is reported for this combination. A missing observation is not a zero. Try another area or category.'
      );
    if (trade) {
      const months = active.months + '/' + view.current.length,
        prior = active.priorMonths + '/' + view.current.length;
      note.append(
        build(
          'small',
          t(
            '当前口径有值月份 · 本期 ' + months + '，上年同期 ' + prior + '。',
            'Months with values for this origin · selected ' + months + ', previous ' + prior + '.'
          ) +
            (active.sparse
              ? t(' 未列值月份保留空缺，谨慎比较。', ' Missing months remain blank. Compare with caution.')
              : '')
        )
      );
    }
    box.replaceChildren(note, jump);
  }
  function values() {
    const { current, previous, business, trade, active, byPlace, label, unit, range } = view;
    const yearly = business
      ? [t('经营地点', 'Locations'), t('全规模', 'All sizes'), t('占全国', 'National %')]
      : [t('本期', 'Selected'), t('上年同期', 'Prior'), t('同比', 'YoY')];
    const geo = [
      t('地区', 'Area'),
      ...yearly,
      ...(trade
        ? [
            t('中国原产', 'China'),
            t('全球', 'World'),
            t('中国占比', 'CN %'),
            t('本期有值月', 'Months'),
            t('同期有值月', 'Prior months')
          ]
        : [])
    ];
    const amountUnit = business ? t('个', 'locations') : 'CAD';
    function table(title, cols, rows) {
      const wrap = build('div', null, 'market-scroll'),
        el = build('table');
      el.createCaption().textContent = title;
      const header = el.createTHead().insertRow();
      cols.forEach(col => {
        const th = build('th', col);
        th.scope = 'col';
        header.append(th);
      });
      const body = el.createTBody();
      for (const [title, ...cols] of rows) {
        const row = body.insertRow(),
          th = build('th', title);
        th.scope = 'row';
        row.append(th);
        for (const v of cols) row.insertCell().textContent = v;
      }
      wrap.append(el);
      wrap.setAttribute('tabindex', '0');
      wrap.setAttribute('role', 'region');
      wrap.setAttribute('aria-label', title);
      return wrap;
    }
    const rows = Object.values(byPlace).map(d => [
      name(d.p),
      whole(d.value),
      whole(business ? d.overall : d.base),
      business ? percent(ratio(d.value, byPlace.CA.value)) : percent(d.yoy, true),
      ...(trade
        ? [
            whole(d.cn),
            whole(d.world),
            percent(d.share),
            d.months + '/' + current.length,
            d.priorMonths + '/' + current.length
          ]
        : [])
    ]);
    const x = business
      ? [t('雇员人数', 'Employees'), t('经营地点', 'Locations')]
      : [t('月份', 'Month'), 'CAD', t('上年同月', 'Prior month last year'), 'CAD', t('同比', 'YoY')];
    const monthly = current.map((m, i) => [
      m,
      whole(active.now[i]),
      ...(business
        ? []
        : [previous[i], whole(active.prior[i]), percent(change(active.now[i], active.prior[i]), true)])
    ]);
    $('market-table').replaceChildren(
      table([label, range, unit, amountUnit].join(' · '), geo, rows),
      table(
        [name(active.p), business ? t('各雇员档位', 'All size bands') : unit, amountUnit].join(' · '),
        x,
        monthly
      )
    );
  }
  const details = $('detail-values');
  let tableView;
  function refreshTable() {
    if (details.open && view && tableView !== view) {
      values();
      tableView = view;
    }
  }
  details.addEventListener('toggle', refreshTable);
  function draw() {
    const request = ++revision;
    const message = $('market-message');
    message.replaceChildren();
    const missing = Boolean(needsMonthly());
    marketScope(state);
    details.hidden = missing;
    $('market-export').disabled = $('market-share').disabled = missing;
    $('market-results').hidden = missing;
    if (missing) {
      view = null;
      message.textContent = t('正在载入月度数据…', 'Loading monthly data…');
      monthly().then(
        () => {
          if (request === revision) draw();
        },
        () => {
          if (request !== revision) return;
          message.replaceChildren(
            t(
              '月度数据载入失败。请检查网络或选择其他指标。',
              'Monthly data unavailable. Check your connection or select another series. '
            ),
            action(t('重试', 'Try again'), draw, 'jump-link')
          );
        }
      );
      return;
    }
    view = read(state);
    headline();
    marketPlot(view);
    analysis();
    refreshTable();
  }
  for (const b of modeButtons) b.onclick = () => choose({ mode: b.dataset.mode });
  for (const [select, key] of [
    [series, 'item'],
    [area, 'area'],
    [basis, 'basis'],
    [period, 'period']
  ]) {
    select.onchange = () => {
      state[key] = select.value;
      if (key === 'period') months();
      draw();
    };
  }
  from.onchange = () => {
    Object.assign(state, validate({ ...state, from: from.value }));
    months();
    draw();
  };
  to.onchange = () => {
    state.to = to.value;
    draw();
  };
  $('market-share').onclick = () => {
    const { mode, item, basis, period, area, from, to } = state;
    share('market', {
      mode,
      item,
      basis,
      area,
      ...(!view.business && { period, ...(period === 'custom' && { from, to }) })
    });
  };
  $('market-export').onclick = () =>
    download(
      'CN-CA-' + state.item + '-' + state.basis + '-' + (view.business ? '202606' : state.period),
      exportRows(view),
      'market'
    );
  window.openMarket = params => {
    choose(params);
    focus('market');
  };
  window.addEventListener('site-language', filters);
  addEventListener('pageshow', e => {
    if (e.persisted) filters();
  });
  filters();
})();

'use strict';
// Exact minimum set cover over the ten survey tags. The unit is a provincial
// profile, not a legal entity. A partial match is never used to fill a gap.
const marketPack = (() => {
  const { data, t, build, member, word, link, $, action, focus, download } = marketKit;
  const { tags, buckets } = data.match;
  const bit = k => 1 << tags.indexOf(k);
  const fromMask = mask => tags.filter(k => mask & bit(k));
  function plan(items, area, sector) {
    const goal = items.reduce((mask, k) => mask | bit(k), 0);
    const groups = new Map();
    let possible = 0;
    for (const [p, business, direct, , n] of buckets) {
      if ((area !== 'E' && area !== p) || (sector && sector !== business)) continue;
      const mask = goal & direct;
      if (!mask) continue;
      possible |= mask;
      groups.set(mask, (groups.get(mask) || 0) + n);
    }
    // Repeating a pattern never adds coverage. Keep the shortest plan for every union.
    const best = new Map([[0, []]]);
    const ordered = [...groups.keys()].sort((a, b) => fromMask(b).length - fromMask(a).length || a - b);
    for (const mask of ordered) {
      for (const [covered, choice] of [...best]) {
        const combined = covered | mask;
        if (!best.has(combined) || best.get(combined).length > choice.length + 1)
          best.set(combined, [...choice, mask]);
      }
    }
    const blocks = best.get(possible).map(mask => ({
      items: fromMask(mask),
      count: [...groups].reduce((n, [x, hits]) => n + ((x & mask) === mask ? hits : 0), 0)
    }));
    return { missing: fromMask(goal & ~possible), blocks };
  }
  function draw(items, sector) {
    const area = $('pack-area'),
      output = $('pack-results');
    const { blocks, missing } = plan(items, area.value, sector);
    const products = keys => keys.map(k => word(exploreText.products[k])).join(' + ');
    const headline = !items.length
      ? t('请先选择产品。', 'Select products first.')
      : missing.length
        ? t(
            '有 ' + missing.length + ' 项未找到同类资料',
            'No direct evidence for ' + missing.length + (missing.length === 1 ? ' item' : ' items')
          )
        : t(
            '覆盖所选 ' + items.length + ' 项至少需要 ' + blocks.length + ' 份档案',
            'At least ' +
              blocks.length +
              (blocks.length === 1 ? ' profile' : ' profiles') +
              ' for ' +
              items.length +
              (items.length === 1 ? ' item' : ' items')
          );
    output.replaceChildren(build('h4', headline));
    if (missing.length)
      output.append(
        build('p', t('当前范围内仍缺 ', 'No direct match for ') + products(missing), 'missing-parts')
      );
    const list = build('ol');
    for (const { items: keys, count } of blocks) {
      const li = build('li');
      const params = new URLSearchParams({
        items: keys.join(','),
        rule: 'all',
        depth: 'direct',
        sector,
        province: area.value === 'E' ? '' : area.value
      });
      const text = count + t(' 份同类档案', count === 1 ? ' matching profile' : ' matching profiles');
      const node = member
        ? link(text + ' →', 'site/generated/research.html#directory?' + params, 'jump-link')
        : build('span', text);
      li.append(build('span', products(keys)), node);
      list.append(li);
    }
    if (blocks.length) output.append(list);
    if (items.length) {
      const exportPlan = () => {
        const cols = [
          'date',
          'geography',
          'sector',
          'selected',
          'block',
          'products',
          'matching_profiles',
          'missing',
          'note'
        ];
        const info = ['2026-12-27', area.value, sector || 'all', items.join('|')];
        const notes = t(
          '仅同类资料的覆盖示例。供货和兼容性待核。',
          'Direct evidence only. Verify supply and compatibility.'
        );
        const rows = blocks.map((b, i) => [
          ...info,
          i + 1,
          products(b.items),
          b.count,
          products(missing),
          notes
        ]);
        if (!rows.length) rows.push([...info, null, null, 0, products(missing), notes]);
        download('CN-CA-coverage-' + area.value, [cols, ...rows], 'pack');
      };
      output.append(action(t('导出拆分方案', 'Export breakdown'), exportPlan, 'jump-link save-pack'));
    }
    if (items.join() !== 'M1,M2,M3,M4,M5,M6,M7')
      output.append(
        action(
          t('试算采购单全部七项 →', 'Try all seven tender items →'),
          () => {
            window.setMatchKit('tender');
            focus('pack-results');
          },
          'jump-link'
        )
      );
    const message = build('p', '', 'research-message');
    message.id = 'pack-message';
    output.append(message);
  }
  return { plan, draw };
})();

'use strict';
(() => {
  const {
    $,
    data,
    survey,
    member,
    t,
    word,
    name,
    build,
    action,
    link,
    query,
    valid,
    options,
    share,
    download,
    focus
  } = marketKit;
  const { tags, buckets } = data.match;
  const areas = data.provinces;
  const kits = {
    system: ['CW', 'M7'],
    steel: ['M1', 'M2'],
    glass: ['M3', 'M4'],
    door: ['M6', 'M7'],
    tender: tags.slice(1, 8)
  };
  const matrix = $('product-matrix'),
    kit = $('match-kit'),
    scope = $('match-depth'),
    rule = $('match-rule'),
    sector = $('match-sector');
  const label = k => word(exploreText.products[k]);
  const filters = (q, allowed, fallback) => (allowed.includes(query.get(q)) ? query.get(q) : fallback);
  const definitions = [
    [
      '幕墙系统或制作、供装服务。仅有入口、框架或局部立面算部分相关。',
      'Curtain wall systems, fabrication or installation. Frames or entrances alone are partial.'
    ],
    [
      '钢板制件和热浸镀锌都要有资料。只有一种工序时要另查。',
      'Evidence of both plate fabrication and hot-dip galvanizing. One process alone is partial.'
    ],
    [
      '查矩形钢管或矩形空心型钢。壁厚、钢级和防腐另核。',
      'Rectangular steel tubing or HSS. Check gauge, grade and coating separately.'
    ],
    [
      '查挤压型材或直接加工。铝框不证明型材可以单独供应。',
      'Extrusions or direct processing. Frames alone do not prove supply of profiles.'
    ],
    [
      '钢化或夹层有明确资料。同一片玻璃是否兼具两种工序仍待核。',
      'Tempered or laminated glass. Confirm both treatments separately for a single pane.'
    ],
    [
      '核实实心板或建筑铝板系统。复合板不能直接当作实心单板。',
      'Solid panels or architectural plate systems. Composite cladding requires separate review.'
    ],
    [
      '查商用铝或玻璃入口和地弹簧选项。普通闭门器只算部分相关。',
      'Commercial aluminium or glass entrances with floor springs. Generic closers are partial.'
    ],
    [
      '查铝门、铝窗成品或系统。气窗开启方式与配件另核。',
      'Finished aluminium doors or windows, or systems. Verify vents and hardware separately.'
    ],
    [
      '查金属网、网片或网式隔断。仅配件或相似用途算部分相关。',
      'Metal mesh, panels or partitions. Accessories or similar applications alone are partial.'
    ],
    [
      '查有人售票亭或完整交易亭方案。服务窗或柜台部件算部分相关。',
      'Staffed ticket booths or full kiosks. Windows or counter parts alone are partial.'
    ]
  ];
  const related = [
    '761090',
    '730890',
    '730661',
    '760421',
    '700719',
    '760612',
    '830260',
    '761010',
    '731431',
    null
  ];
  const initial = (query.get('items') || '').split(',').filter(k => tags.includes(k));
  let selected = new Set(initial.length ? initial : kits.system);
  const picked = () => tags.filter(k => selected.has(k));
  const fields = () => ({
    items: picked().join(','),
    depth: scope.value,
    rule: rule.value,
    sector: sector.value
  });
  const directory = p => 'site/generated/research.html#directory?' + new URLSearchParams({ ...fields(), province: p });
  const bit = k => 1 << tags.indexOf(k);
  const head = (tag, text, where) => {
    const cell = build(tag, text);
    if (where) cell.scope = where;
    return cell;
  };
  const areaKeys = ['E', ...areas];
  const setKit = () => {
    kit.value = Object.keys(kits).find(k => kits[k].join() === picked().join()) || 'custom';
  };
  function table() {
    const header = build('tr');
    header.append(head('th', t('产品 / 档案数', 'Product / profiles'), 'col'));
    for (const p of areas) {
      const cell = head('th', null, 'col');
      const b = action(p, () => showProvince(p));
      b.setAttribute('aria-label', p + ' · ' + name(p) + t('，查看省份', ' · open province'));
      b.title = name(p);
      cell.append(b);
      header.append(cell);
    }
    matrix.tHead.replaceChildren(header);
    matrix.tBodies[0].replaceChildren(
      ...tags.map(k => {
        const row = build('tr'),
          th = head('th', null, 'row'),
          holder = build('label');
        const input = build('input');
        input.type = 'checkbox';
        input.value = k;
        input.checked = selected.has(k);
        input.onchange = () => {
          if (input.checked) selected.add(k);
          else selected.delete(k);
          setKit();
          draw();
        };
        holder.append(input, build('span', label(k)));
        th.append(holder);
        row.append(th);
        for (const p of areas) row.append(head('td'));
        return row;
      })
    );
    const foot = build('tr');
    foot.append(head('th', t('组合匹配', 'Matched'), 'row'), ...areas.map(() => head('td')));
    matrix.tFoot.replaceChildren(foot);
    $('match-definitions').replaceChildren(
      ...tags.map((k, i) => {
        const node = build('p');
        node.append(build('b', k + ' · ' + label(k)), word(definitions[i]));
        return node;
      })
    );
  }
  function showProvince(p) {
    if (member) {
      const button = $('province-tabs').children[Object.keys(survey.names).indexOf(p)];
      button?.click();
      focus('province-tabs');
    } else {
      window.portalProvince(p);
      $('close-mix').focus({ preventScroll: true });
    }
  }
  function stats() {
    const bits = picked().reduce((mask, k) => mask | bit(k), 0);
    const counts = Object.fromEntries(
      areaKeys.map(p => [p, { total: 0, hits: 0, items: Object.fromEntries(tags.map(k => [k, 0])) }])
    );
    for (const [p, s, direct, broad, n] of buckets) {
      if (sector.value && sector.value !== s) continue;
      const mask = scope.value === 'direct' ? direct : broad;
      const hit = bits !== 0 && (rule.value === 'all' ? (mask & bits) === bits : !!(mask & bits));
      for (const key of [p, 'E']) {
        const row = counts[key];
        row.total += n;
        if (hit) row.hits += n;
        for (const k of tags) if (mask & bit(k)) row.items[k] += n;
      }
    }
    return counts;
  }
  function outcome(counts) {
    const keys = picked(),
      hits = counts.E.hits;
    const box = $('match-outcome'),
      next = $('match-next');
    next.replaceChildren();
    $('match-share').disabled = $('match-export').disabled = !keys.length;
    if (!keys.length) {
      box.replaceChildren(
        build(
          'p',
          t(
            '勾选表中的产品，或选择一个常用组合。',
            'Select one or more products in the table or choose a preset.'
          )
        )
      );
      return;
    }
    const pct = counts.E.total ? ((100 * hits) / counts.E.total).toFixed(1) + '%' : '—';
    const head = build('div');
    head.append(
      build('strong', String(hits)),
      build('span', t('份 / ' + counts.E.total + ' 份档案', 'of ' + counts.E.total + ' profiles'))
    );
    const products = keys.map(label).join(rule.value === 'all' ? ' + ' : t(' 或 ', ' or '));
    box.replaceChildren(
      head,
      build('p', products),
      build(
        'p',
        t('占当前样本的 ', 'Share of filtered sample · ') +
          pct +
          ' · ' +
          scope.selectedOptions[0].textContent,
        'note'
      )
    );
    if (!hits) {
      const best = Math.max(...keys.map(k => counts.E.items[k]));
      next.append(
        build(
          'p',
          t(
            '没有档案满足当前条件。' +
              (best ? '可分项查看，逐项核对供货边界。' : '可扩大证据范围或清除主营方向。'),
            'No profiles meet these conditions. Try individual products or broaden the evidence filter.'
          )
        )
      );
      if (rule.value === 'all' && keys.length > 1)
        next.append(
          action(
            t('改为符合任一项', 'Try any product'),
            () => {
              rule.value = 'any';
              draw();
              rule.focus();
            },
            'match-cta'
          )
        );
      else next.append(action(t('恢复初始条件', 'Restore defaults'), reset, 'match-cta'));
    } else {
      const list = build('div', null, 'match-breakdown');
      const provinces = areas.filter(p => counts[p].hits).sort((a, b) => counts[b].hits - counts[a].hits);
      list.append(
        ...provinces.map(p => {
          const node = member ? link('', directory(p)) : action('', () => showProvince(p));
          node.append(build('span', name(p)), build('b', counts[p].hits + ' →'));
          node.setAttribute(
            'aria-description',
            t(member ? '查看匹配名单' : '查看省份概览', 'View province overview')
          );
          return node;
        })
      );
      next.append(list);
      next.append(
        member
          ? link('打开匹配名单 →', directory(''), 'match-cta')
          : link(t('获取完整企业资料 →', 'Get the directory →'), '#members', 'match-cta')
      );
    }
    const hs = [...new Set(keys.map(k => related[tags.indexOf(k)]).filter(Boolean))];
    if (hs.length) {
      const refs = build('div', null, 'related-trade');
      refs.append(build('span', t('相关进口品类 · 仅作参考', 'Related imports · indicative only')));
      for (const k of hs) {
        const btn = action(
          'HS ' + k + ' ↗',
          () => window.openMarket({ mode: 'trade', item: k, basis: 'world', area: 'E' }),
          'jump-link'
        );
        btn.title = word(data.products[k]);
        btn.setAttribute('aria-label', 'HS ' + k + ' · ' + btn.title);
        refs.append(btn);
      }
      next.append(refs);
    }
  }
  const pack = $('pack');
  const packArea = $('pack-area');
  function refreshPack() {
    if (pack.open) marketPack.draw(picked(), sector.value);
  }
  pack.addEventListener('toggle', () => {
    $('match-message').replaceChildren();
    refreshPack();
  });
  packArea.onchange = () => {
    $('match-message').replaceChildren();
    refreshPack();
  };
  // Individual counts only depend on the sector and the evidence threshold.
  // Changing the selected combination only changes the footer and outcome.
  let matrixKey;
  function draw() {
    $('match-message').replaceChildren();
    const counts = stats(),
      peak = Math.max(1, ...areas.flatMap(p => Object.values(counts[p].items)));
    const key = [document.documentElement.lang, sector.value, scope.value].join('/');
    tags.forEach((k, i) => {
      const row = matrix.tBodies[0].rows[i];
      row.classList.toggle('checked', selected.has(k));
      row.querySelector('input').checked = selected.has(k);
      if (key === matrixKey) return;
      areas.forEach((p, j) => {
        const n = counts[p].items[k],
          cell = row.cells[j + 1];
        cell.textContent = n;
        cell.dataset.heat = n === 0 ? 0 : Math.ceil(Math.sqrt(n / peak) * 5);
        cell.title = name(p) + ' · ' + label(k) + ' · ' + n;
      });
    });
    matrixKey = key;
    areas.forEach(
      (p, j) => (matrix.tFoot.rows[0].cells[j + 1].textContent = selected.size ? counts[p].hits : '—')
    );
    outcome(counts);
    refreshPack();
  }
  function setItems(items) {
    selected = new Set(items);
    setKit();
    draw();
  }
  function reset() {
    $('pack-area').value = 'E';
    sector.value = '';
    scope.value = 'direct';
    rule.value = 'all';
    setItems(kits.system);
    kit.focus({ preventScroll: true });
  }
  function setup() {
    options(
      packArea,
      areaKeys.map(p => [p, p === 'E' ? t('允许跨省', 'Across all six') : name(p)]),
      packArea.value || filters('pack', areaKeys, 'E')
    );
    matrixKey = undefined;
    const sectors = [
      ['', t('全部业务方向', 'All sectors')],
      ...Object.entries(survey.sectors).map(([k, v]) => [k, word(v)])
    ];
    options(
      sector,
      sectors,
      sector.options.length > 1 ? sector.value : filters('sector', Object.keys(survey.sectors), '')
    );
    setKit();
    table();
    draw();
  }
  scope.value = filters('depth', ['direct', 'related'], 'direct');
  rule.value = filters('rule', ['all', 'any'], 'all');
  kit.onchange = () => setItems(valid(kits, kit.value) ? kits[kit.value] : []);
  scope.onchange = rule.onchange = sector.onchange = draw;
  $('match-reset').onclick = reset;
  $('match-share').onclick = () =>
    share('match', { ...fields(), ...($('pack').open && { pack: $('pack-area').value }) });
  $('match-export').onclick = () => {
    const counts = stats();
    const head = [
      'date',
      'area',
      'geography',
      'sector',
      'evidence',
      'condition',
      'selected',
      'total_profiles',
      'matched_profiles',
      ...tags.map(k => k + ' ' + label(k))
    ];
    const rows = areaKeys.map(p => [
      '2026-12-27',
      p,
      name(p),
      sector.value || 'all',
      scope.value,
      rule.value,
      picked().join('|'),
      counts[p].total,
      counts[p].hits,
      ...tags.map(k => counts[p].items[k])
    ]);
    download('CN-CA-products-' + picked().join('-'), [head, ...rows], 'match');
  };
  window.openProductMatch = k => {
    if (!tags.includes(k)) return;
    sector.value = '';
    scope.value = 'direct';
    rule.value = 'all';
    setItems([k]);
    focus('match');
  };
  window.setMatchKit = key => {
    if (!valid(kits, key)) return;
    scope.value = 'direct';
    rule.value = 'all';
    setItems(kits[key]);
  };
  window.addEventListener('site-language', setup);
  setup();
  if (areaKeys.includes(query.get('pack'))) pack.open = true;
})();

'use strict';
(() => {
  const { $, t, en, word, build, action, link, options, share, download, valid, query } = marketKit;
  const info = JSON.parse($('china-data').textContent);
  const { families, owners, products, areas, counts, soon, size } = info;
  const matrix = $('china-matrix'),
    status = $('china-status'),
    list = $('china-list'),
    more = $('china-more'),
    find = $('china-query');
  const selects = {
    family: $('china-family'),
    owner: $('china-owner'),
    stage: $('china-stage'),
    area: $('china-area'),
    basis: $('china-basis')
  };
  // Four groups by what a supplier can do next. "past" holds tenders whose deadline has gone by.
  const stages = {
    act: ['可投标或入库', 'Open to bid or register'],
    won: ['已定标，找中标方', 'Awarded, approach the contractor'],
    build: ['在建', 'Under construction'],
    plan: ['拟建与计划', 'Planned']
  };
  const evidence = {
    listed: ['公告写明', 'Named in the notice'],
    inferred: ['按工程类型推断', 'Inferred from the type of work']
  };
  const labels = {
    open: ['可投标', 'Open'],
    framework: ['长期征集', 'Standing call'],
    evaluated: ['候选公示', 'Preferred bidder'],
    awarded: ['已定标', 'Awarded'],
    closed: ['已截止', 'Closed'],
    past: ['已过截止日', 'Deadline passed'],
    building: ['在建', 'Building'],
    plan: ['拟建', 'Planned']
  };
  const group = {
    open: 'act',
    framework: 'act',
    evaluated: 'won',
    awarded: 'won',
    closed: 'won',
    past: 'won',
    building: 'build',
    plan: 'plan'
  };
  const order = ['open', 'framework', 'won', 'building', 'plan', 'closed', 'past'];
  const rank = row => order.indexOf(state(row).replace(/^(evaluated|awarded)$/, 'won'));
  // Tender deadlines are stated in Beijing time.
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());
  const state = row => (row.s === 'open' && row.d && row.d < today ? 'past' : row.s);
  const step = 12;
  let started = false,
    retry = 0,
    shown = step,
    wanted;

  const day = value => {
    const [y, m, d] = value.split('-').map(Number);
    if (en()) {
      const month = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[m - 1];
      return (d ? d + ' ' : '') + month + ' ' + y;
    }
    return y + ' 年 ' + m + ' 月' + (d ? ' ' + d + ' 日' : '');
  };
  // Figures are published in units of 10,000 yuan. Never add precision the notice does not have.
  const money = wan => {
    if (wan == null) return '';
    const tidy = (n, digits) => n.toLocaleString('en-US', { maximumFractionDigits: digits });
    if (en()) return wan >= 100 ? '¥' + tidy(wan / 100, 2) + ' million' : '¥' + tidy(wan * 10000, 0);
    return wan >= 10000 ? tidy(wan / 10000, 2) + ' 亿元' : tidy(wan, 2) + ' 万元';
  };
  const plain = s =>
    s
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\s·,，。、()（）\-–—]+/g, '');

  // Each language has its own file. Keep both once loaded, and never request one twice at a time.
  const lists = {};
  const loading = {};
  const language = () => (en() ? 'en' : 'zh');
  function load(lang = language()) {
    if (lists[lang]) return Promise.resolve();
    if (loading[lang]) return loading[lang];
    loading[lang] = new Promise((resolve, reject) => {
      const file = info.files[lang];
      const script = build('script');
      const url = new URL(file.url, document.baseURI);
      if (retry) url.searchParams.set('retry', String(retry));
      script.src = url.href;
      if (file.integrity) script.integrity = file.integrity;
      const timer = setTimeout(() => finish(false), 15000);
      function finish(ok) {
        clearTimeout(timer);
        script.onload = script.onerror = null;
        script.remove();
        const got = window.chinaProjects;
        delete window.chinaProjects;
        if (!ok || !Array.isArray(got) || got.length !== size) {
          retry++;
          reject(new Error('Project list unavailable'));
          return;
        }
        lists[lang] = got.map(row => ({ ...row, index: plain(searchText(row)) }));
        resolve();
      }
      script.onload = () => finish(true);
      script.onerror = () => finish(false);
      document.head.append(script);
    }).finally(() => {
      loading[lang] = null;
    });
    return loading[lang];
  }
  function searchText(row) {
    return [
      row.id,
      row.no,
      row.n,
      row.b,
      row.c,
      row.r,
      row.k,
      row.w,
      ...areas[row.a],
      ...row.p.flatMap(code => [code, ...products[code]])
    ].join(' ');
  }

  function filtered() {
    const words = find.value.trim().split(/\s+/).map(plain).filter(Boolean);
    const { family, owner, stage, area, basis } = selects;
    return lists[language()]
      .filter(
        row =>
          (!family.value || row.f.includes(family.value)) &&
          (!owner.value || row.o === owner.value) &&
          (!stage.value || group[state(row)] === stage.value) &&
          (!area.value || row.a === area.value) &&
          (!basis.value || (basis.value === 'listed') === !!row.l) &&
          words.every(w => row.index.includes(w))
      )
      .sort((a, b) => {
        if (rank(a) !== rank(b)) return rank(a) - rank(b);
        if (state(a) === 'open') return (a.d || '9999').localeCompare(b.d || '9999');
        return (b.t || '').localeCompare(a.t || '');
      });
  }
  const chosen = () => Object.values(selects).some(s => s.value) || !!find.value.trim();

  function productLink(code) {
    const name = word(products[code]);
    if (!info.sold.includes(code)) return build('span', name);
    // The header link already points to the right company page for this edition and language.
    const home = document.querySelector('.corporate').getAttribute('href').split('#')[0];
    return link(name, home + '#product-' + code);
  }
  function field(name, body) {
    if (!body) return [];
    const dd = build('dd');
    dd.append(body);
    return [build('dt', name), dd];
  }
  function card(row) {
    const now = state(row);
    const item = build('details', null, 'cn-row');
    item.id = 'china-' + row.id;
    const head = build('summary');
    const when = build('span', null, 'cn-when');
    const badge = build('b', word(labels[now]));
    badge.dataset.stage = now;
    when.append(badge);
    if (row.d && ['open', 'past'].includes(now))
      when.append(build('span', t(day(row.d) + '截止', 'Closes ' + day(row.d))));
    else if (row.t)
      when.append(
        build(
          'span',
          ['building', 'plan'].includes(now) ? t('近况 ' + day(row.t), 'As of ' + day(row.t)) : day(row.t)
        )
      );
    const title = build('span', null, 'cn-name');
    title.append(
      build('strong', row.n),
      build('span', [row.b, row.c, word(owners[row.o])].filter(Boolean).join(' · '))
    );
    const listing = codes => codes.map(code => word(products[code])).join(t('、', ', '));
    const need = build(
      'span',
      row.l ? listing(row.l.slice(0, 4)) : t('可能用到', 'May need ') + listing(row.p.slice(0, 3)),
      'cn-need'
    );
    const cost = build('span', null, 'cn-cost');
    if (row.m != null) cost.append(build('b', money(row.m)), build('span', row.mw));
    const plus = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    plus.setAttribute('class', 'ic');
    plus.setAttribute('aria-hidden', 'true');
    plus.append(document.createElementNS('http://www.w3.org/2000/svg', 'use'));
    plus.firstChild.setAttribute('href', '#plus');
    head.append(when, title, need, cost, plus);
    item.append(head);
    // Most rows are never opened, so their text is only laid out on request.
    item.addEventListener('toggle', () => {
      if (item.open && item.children.length === 1) item.append(body(row));
    });
    return item;
  }
  function body(row) {
    const box = build('div', null, 'cn-body');
    const facts = build('dl');
    const goods = codes => {
      if (!codes.length) return null;
      const box = build('span', null, 'cn-products');
      box.append(...codes.map(productLink));
      return box;
    };
    const named = row.l || [];
    facts.append(
      ...field(t('标段或包件', 'Package'), row.k),
      ...field(t('需要什么', 'What it needs'), row.r),
      ...field(t('公告写明的产品', 'Products named'), goods(named)),
      ...field(t('可能还用到', 'May also need'), goods(row.p.filter(code => !named.includes(code)))),
      ...field(t('怎么切入', 'Way in'), row.e),
      ...field(t('门槛', 'Requirements'), row.q),
      ...field(t('中标方或总包', 'Contractor'), row.w),
      ...field(t('工期', 'Schedule'), row.x),
      ...field(t('编号', 'Notice no.'), row.no),
      ...field(t('尚未核实', 'Not verified'), row.v)
    );
    const refs = build('ul');
    for (const [url, title, publisher, date, access] of row.u) {
      const a = link(title + '\u00a0↗', url);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      const li = build('li');
      const how = access === 'page' ? t('已读原文', 'Page read') : t('仅见检索摘要', 'Search excerpt only');
      li.append(a, build('span', [publisher, date, how].filter(Boolean).join(' · ')));
      refs.append(li);
    }
    const sources = build('div', null, 'cn-sources');
    sources.append(build('h4', t('出处', 'Sources')), refs);
    box.append(facts, sources);
    return box;
  }

  function draw() {
    if (!lists[language()]) return;
    $('china-message').replaceChildren();
    const found = filtered();
    status.textContent = t(
      (chosen() ? '符合条件的项目 ' : '全部项目 ') + found.length + ' 个',
      found.length + (found.length === 1 ? ' project' : ' projects') + (chosen() ? ' match' : '')
    );
    $('china-reset').hidden = !chosen();
    $('china-export').disabled = !found.length;
    list.replaceChildren(...found.slice(0, shown).map(card));
    if (!found.length)
      list.append(
        build(
          'p',
          t(
            '没有同时符合这些条件的项目。少选一项再试。',
            'No project meets all of these conditions. Remove one and try again.'
          ),
          'cn-none'
        )
      );
    const rest = found.length - shown;
    more.hidden = rest <= 0;
    more.textContent = t('再看 ' + Math.min(rest, 24) + ' 个', 'Show ' + Math.min(rest, 24) + ' more');
    for (const cell of matrix.querySelectorAll('button')) {
      const on = cell.dataset.family === selects.family.value && cell.dataset.owner === selects.owner.value;
      cell.setAttribute('aria-pressed', String(on && !!(cell.dataset.family || cell.dataset.owner)));
    }
    if (wanted) {
      const at = found.findIndex(row => row.id === wanted);
      if (at >= shown) {
        shown = at + 1;
        draw();
        return;
      }
      const target = $('china-' + wanted);
      wanted = '';
      if (target) {
        target.open = true;
        target.querySelector('summary').focus({ preventScroll: true });
        portalViews.to(target);
      }
    }
  }
  function refresh() {
    shown = step;
    show();
  }
  function show() {
    started = true;
    if (lists[language()]) {
      draw();
      return;
    }
    status.textContent = t('正在载入项目名单…', 'Loading projects…');
    load().then(draw, () => {
      status.textContent = '';
      $('china-message').replaceChildren(
        t('项目名单载入失败。', 'The project list did not load. '),
        action(t('重试', 'Try again'), show, 'jump-link')
      );
    });
  }
  function choose(values) {
    find.value = '';
    for (const [key, select] of Object.entries(selects)) select.value = values[key] || '';
    refresh();
  }
  function reveal(id) {
    wanted = id;
    choose({});
  }

  function table() {
    const cell = (tag, scope, content) => {
      const node = build(tag);
      if (scope) node.scope = scope;
      node.append(content);
      return node;
    };
    const head = build('tr');
    head.append(
      cell('th', 'col', t('产品 / 项目数', 'Product / projects')),
      // A zero-width space lets the longer Chinese labels wrap between words on phones.
      ...Object.values(owners).map(pair => cell('th', 'col', word(pair).replace('与', '与\u200b'))),
      cell('th', 'col', t('合计', 'Total'))
    );
    matrix.tHead.replaceChildren(head);
    const peak = Math.max(
      1,
      ...Object.keys(families).flatMap(f => Object.keys(owners).map(o => counts[f][o]))
    );
    const number = (family, owner) => {
      const n = counts[family || 'all'][owner || 'all'];
      const td = build('td');
      if (family && owner) td.dataset.heat = n ? Math.ceil(Math.sqrt(n / peak) * 5) : 0;
      const b = action(String(n), () => {
        choose({ family, owner });
        portalViews.to($('china-status'), 'center');
      });
      b.dataset.family = family;
      b.dataset.owner = owner;
      b.disabled = !n;
      b.setAttribute(
        'aria-label',
        [
          family ? word(families[family]) : t('全部产品', 'All products'),
          owner && word(owners[owner]),
          t(n + ' 个项目', n + ' projects')
        ]
          .filter(Boolean)
          .join(' · ')
      );
      td.append(b);
      return td;
    };
    const line = family => {
      const tr = build('tr');
      tr.append(
        cell('th', 'row', family ? word(families[family]) : t('不重复项目', 'Distinct projects')),
        ...Object.keys(owners).map(owner => number(family, owner)),
        number(family, '')
      );
      return tr;
    };
    matrix.tBodies[0].replaceChildren(...Object.keys(families).map(line));
    matrix.tFoot.replaceChildren(line(''));
  }
  function closing() {
    const current = soon.filter(row => row.d >= today).slice(0, 4);
    const box = $('china-soon');
    if (!current.length) {
      box.replaceChildren(
        build(
          'p',
          t(
            '收录的投标都已过截止日。已定标和在建项目仍可联系中标方。',
            'Every recorded tender has closed. Awarded and active projects can still be approached through the contractor.'
          )
        )
      );
      return;
    }
    box.replaceChildren(
      ...current.map(row => {
        const b = action(null, () => reveal(row.id));
        b.append(build('span', day(row.d)), build('strong', word(row.n)), build('small', word(row.c)));
        return b;
      })
    );
  }
  function setup() {
    const keep = Object.fromEntries(Object.entries(selects).map(([k, s]) => [k, s.value]));
    const pairs = object => Object.entries(object).map(([k, pair]) => [k, word(pair)]);
    options(selects.family, [['', t('全部产品', 'All products')], ...pairs(families)], keep.family);
    options(selects.owner, [['', t('全部业主', 'All owners')], ...pairs(owners)], keep.owner);
    options(selects.stage, [['', t('全部进度', 'All stages')], ...pairs(stages)], keep.stage);
    options(selects.area, [['', t('全国', 'All regions')], ...pairs(areas)], keep.area);
    options(selects.basis, [['', t('不限', 'Any')], ...pairs(evidence)], keep.basis);
    find.placeholder = t('城市、业主或产品', 'City, owner or product');
    table();
    closing();
    if (started) show();
  }

  for (const select of Object.values(selects)) select.onchange = refresh;
  find.oninput = refresh;
  $('china-reset').onclick = () => {
    choose({});
    selects.family.focus({ preventScroll: true });
  };
  more.onclick = () => {
    const at = shown;
    shown += 24;
    draw();
    list.children[at]?.querySelector('summary').focus({ preventScroll: true });
  };
  $('china-share').onclick = () =>
    share('china', Object.fromEntries(Object.entries(selects).map(([k, s]) => ['cn-' + k, s.value])));
  $('china-export').onclick = () => {
    load().then(() => {
      const head = [
        t('编号', 'ID'),
        t('项目', 'Project'),
        t('标段或包件', 'Package'),
        t('业主', 'Owner'),
        t('业主性质', 'Owner type'),
        t('省份', 'Province'),
        t('城市', 'City'),
        t('进度', 'Stage'),
        t('发布', 'Published'),
        t('截止', 'Deadline'),
        t('金额（万元）', 'Amount (10,000 yuan)'),
        t('金额口径', 'Amount basis'),
        t('需要什么', 'Needs'),
        t('公告写明的产品', 'Products named in the notice'),
        t('可能用到的产品', 'Products it may need'),
        t('中标方或总包', 'Contractor'),
        t('怎么切入', 'Way in'),
        t('门槛', 'Requirements'),
        t('尚未核实', 'Not verified'),
        t('出处', 'Sources')
      ];
      const table = filtered().map(row => [
        row.id,
        row.n,
        row.k,
        row.b,
        word(owners[row.o]),
        word(areas[row.a]),
        row.c,
        word(labels[state(row)]),
        row.t,
        row.d,
        row.m,
        row.mw,
        row.r,
        ...[row.l || [], row.p.filter(code => !(row.l || []).includes(code))].map(codes =>
          codes.map(code => code + ' ' + word(products[code])).join(' | ')
        ),
        row.w,
        row.e,
        row.q,
        row.v,
        row.u.map(s => s[0]).join(' ')
      ]);
      download('lisheng-china-projects-2026-12-29', [head, ...table], 'china');
    }, refresh);
  };

  setup();
  for (const [key, select] of Object.entries(selects)) {
    const value = query.get('cn-' + key);
    const allowed = { family: families, owner: owners, stage: stages, area: areas, basis: evidence }[key];
    if (valid(allowed, value)) select.value = value;
  }
  const direct = query.get('cn');
  if (/^CN-\d{3}$/.test(direct || '')) wanted = direct;
  window.addEventListener('site-language', setup);
  // Used by the site search and by the product table further down the page.
  window.openChina = values => {
    choose(values);
    marketKit.focus('china-title');
  };
  // The full list is a separate file. Fetch it once this view is open.
  if ('IntersectionObserver' in window && !chosen() && !wanted) {
    const watch = new IntersectionObserver(
      entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        watch.disconnect();
        if (!started) refresh();
      },
      { rootMargin: '300px' }
    );
    watch.observe(document.getElementById('china'));
  } else refresh();
})();

'use strict';
// United States: order the charts, work out a duty bill, filter the rules, export the tables.
// Every number comes from the local build. A customs value typed here stays on this page.
(() => {
  const { $, all, t, word, build, link, share, download, query } = marketKit;
  const source = $('us-data');
  if (!source) return;
  const data = JSON.parse(source.textContent);
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Rows glide to their new places, so the eye can follow each one.
  function reorder(box, score) {
    const rows = [...box.children],
      before = new Map(rows.map(row => [row, row.offsetTop]));
    rows.sort((a, b) => score(b) - score(a));
    box.append(...rows);
    if (still() || !box.offsetWidth) return;
    for (const row of rows) {
      const shift = before.get(row) - row.offsetTop;
      if (shift)
        row.animate?.([{ transform: 'translateY(' + shift + 'px)' }, { transform: 'none' }], {
          duration: 420,
          easing: 'cubic-bezier(.2,.7,.2,1)'
        });
    }
  }
  function choose(group, handler) {
    for (const button of all('button', group))
      button.onclick = () => {
        for (const other of all('button', group)) other.setAttribute('aria-pressed', String(other === button));
        handler(button.dataset);
      };
  }
  choose($('us-types-order'), ({ order }) => {
    $('us-types').classList.toggle('by-change', order === 'change');
    reorder($('us-types'), row => Number(row.dataset[order]));
  });
  choose($('us-goods-order'), ({ origin }) => {
    reorder($('us-stacks'), row => Number(row.dataset[origin]));
    for (const row of all('.us-stack', $('us-stacks')))
      row.querySelector('b').textContent = Number(row.dataset[origin]).toFixed(1) + '%';
  });

  // ---- duty bench
  const parts = [
    ['mfn', '基本税率', 'Base rate'],
    ['s232', '232 条款，钢铝制品', 'Section 232, metals'],
    ['s301', '301 条款，对华', 'Section 301, China'],
    ['labour', '301 条款，强迫劳动', 'Section 301, forced labour']
  ];
  const FEE = { rate: 0.3464, low: 34.58, high: 670.86, port: 0.125 };
  const picks = all('#duty-list button');
  const find = key => data.duties.find(item => item.key === key);
  const round = n => Math.round(n * 100) / 100;
  const shown = n => String(round(n)) + '%';
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  let chosen = find(query.get('duty')) || find('window');
  function amount() {
    const digits = $('duty-value').value.replace(/[^\d]/g, '').slice(0, 9);
    return Number(digits || 0);
  }
  function bill() {
    const value = amount(),
      order = data.remedies[chosen.remedy],
      extra = order && $('duty-remedy').checked ? order.rate : 0;
    const lines = parts
      .map(([cls, zh, en], i) => ({ cls, name: t(zh, en), rate: chosen.parts[i], sum: (value * chosen.parts[i]) / 100 }))
      .filter(line => line.rate);
    const statutory = round(lines.reduce((sum, line) => sum + line.rate, 0));
    if (extra) lines.push({ cls: 'order', name: word(order.kind), rate: extra, sum: (value * extra) / 100 });
    const duty = round(statutory + extra);
    // The processing fee has a floor and a ceiling. Harbour maintenance applies to sea freight.
    const fee = value ? Math.min(FEE.high, Math.max(FEE.low, (value * FEE.rate) / 100)) + (value * FEE.port) / 100 : 0;
    lines.push({ cls: 'fee', name: t('货物处理费与港口维护费', 'Processing and harbour fees'), sum: fee });
    return { value, order, extra, lines, statutory, duty, total: lines.reduce((sum, line) => sum + line.sum, 0) };
  }
  function draw() {
    const { value, order, extra, lines, duty, total } = bill();
    for (const button of picks) button.setAttribute('aria-pressed', String(button.dataset.duty === chosen.key));
    $('duty-name').textContent = word(chosen.name);
    $('duty-code').textContent = 'HTS ' + chosen.hts;
    $('duty-total').textContent = shown(duty);
    $('duty-kind').textContent = extra
      ? t('完税价格的关税，已计入双反', 'of customs value, trade remedy included')
      : t('完税价格的法定关税', 'of customs value in duty');
    const check = $('duty-remedy').closest('label');
    check.hidden = !order;
    if (order)
      $('duty-remedy-label').textContent =
        t('计入', 'Add: ') + word(order.kind) + ' ' + shown(order.rate);
    $('duty-bar').replaceChildren(
      ...lines
        .filter(line => line.rate)
        .map(line => {
          const bar = build('s', null, line.cls);
          bar.style.width = (100 * line.rate) / duty + '%';
          return bar;
        })
    );
    const list = build('dl');
    for (const line of lines) {
      const row = build('div', null, line.cls);
      row.append(build('dt', line.name), build('dd', line.rate ? shown(line.rate) : ''), build('dd', money(line.sum)));
      list.append(row);
    }
    const sum = build('div', null, 'sum');
    sum.append(
      build('dt', t('口岸应缴合计', 'Due at the border')),
      build('dd', value ? shown((100 * total) / value) : ''),
      build('dd', money(total))
    );
    list.append(sum);
    $('duty-lines').replaceChildren(list);
    $('duty-note').textContent = word(chosen.note);
    const refs = [
      link(t('逐项税率查询 ↗', 'Rate lookup ↗'), chosen.url),
      link(t('美国税则第 24 版 ↗', 'US tariff schedule, Rev. 24 ↗'), 'https://hts.usitc.gov/')
    ];
    for (const a of refs) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    $('duty-links').replaceChildren(...refs);
  }
  function pick(key) {
    if (!find(key)) return;
    chosen = find(key);
    draw();
  }
  for (const button of picks)
    button.onclick = () => {
      pick(button.dataset.duty);
      // On a phone the bill is under the list.
      const panel = document.querySelector('.duty-panel');
      if (innerWidth <= 920) portalViews.to(panel);
    };
  $('duty-value').oninput = draw;
  $('duty-value').onblur = () => {
    $('duty-value').value = amount().toLocaleString('en-US');
    draw();
  };
  $('duty-remedy').onchange = draw;
  // The search box opens a product directly.
  window.portalDuty = key => {
    pick(key);
    portalViews.open('us-duty');
  };

  // ---- rules
  choose($('us-rule-tabs'), ({ kind }) => {
    for (const article of all('article', $('us-rule-list'))) article.hidden = !!kind && article.dataset.kind !== kind;
  });
  window.portalRule = kind => {
    const button = $('us-rule-tabs').querySelector('[data-kind="' + kind + '"]');
    button?.click();
    portalViews.open('us-rules');
  };

  // ---- share and export
  $('us-share').onclick = () => share('us', {});
  $('us-export').onclick = () => {
    const rows = [[t('表', 'Table'), t('项目', 'Item'), t('指标', 'Measure'), t('数值', 'Value'), t('单位', 'Unit')]];
    const spend = t('建筑投资 1 至 10 月', 'Construction, Jan to Oct'),
      windows = t('铝门窗进口 HS 761010', 'Window imports HS 761010'),
      origin = t('2024 年进口', '2024 imports'),
      duty = t('中国原产关税', 'Duty on Chinese origin');
    for (const [zh, en, old, now] of data.spend)
      rows.push([spend, t(zh, en), '2025', old, t('百万美元', 'US$ million')], [spend, t(zh, en), '2026', now, t('百万美元', 'US$ million')]);
    for (const [period, world, china] of data.imports)
      rows.push([windows, period, t('全球', 'World'), world, 'US$'], [windows, period, t('中国原产', 'China'), china, 'US$']);
    for (const [code, zh, en, ...values] of data.goods)
      [t('全球', 'World'), t('中国', 'China'), t('加拿大', 'Canada'), t('墨西哥', 'Mexico')].forEach((name, i) =>
        rows.push([origin, code + ' ' + t(zh, en), name, values[i], t('千美元', 'US$ thousand')])
      );
    for (const item of data.duties)
      item.parts.forEach((rate, i) => rows.push([duty, item.hts + ' ' + word(item.name), t(parts[i][1], parts[i][2]), rate, '%']));
    download(t('美国市场数据', 'us-market-data'), rows, 'us');
  };

  window.addEventListener('site-language', draw);
  draw();
})();
