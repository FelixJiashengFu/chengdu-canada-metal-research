'use strict';

// Dates refer to the company's registration, a published award and certificate
// periods. The station and workshop images illustrate products, not contract delivery.
const companyChapters = [
  {
    key: '2007',
    date: '2007.10.22',
    photo: 'store',
    tab: ['公司成立', 'Foundation'],
    title: ['立圣在成都成立', 'Founded in Chengdu'],
    text: [
      '成都立圣金属结构有限公司主营不锈钢构件、玻璃护栏和门窗系统的销售与安装，也可咨询钣金加工与展柜定制。',
      'Chengdu Lisheng Metal Structure Co., Ltd. supplies and installs stainless steelwork, glass railings, doors and windows. We also handle enquiries for custom sheet metal and display cabinets.'
    ],
    caption: ['立圣金属门店', 'Lisheng Metal storefront']
  },
  {
    key: '2022',
    date: '2022.10.21',
    photo: 48,
    tab: ['材料采购', 'Supply award'],
    title: ['西江河项目材料采购成交', 'Xijiang River supply award'],
    text: [
      '成都西江河项目综合楼的成交公告列明，立圣的材料包涵盖玻璃幕墙与铝合金门窗，包括钢板件、铝型材和钢化玻璃等七类材料。',
      'The Chengdu Xijiang River project awarded Lisheng a package of seven material lines for the complex’s curtain wall, doors and windows, including steel plates, aluminium profiles and tempered glass.'
    ],
    caption: ['材料示例 · 开孔钢板件', 'Material example · Slotted steel plates']
  },
  {
    key: '2025',
    date: '2025.03 — 2025.10',
    photo: 43,
    tab: ['资质与认证', 'Certification'],
    title: ['安全生产许可与体系认证', 'Safety and management systems'],
    text: [
      '安全生产许可证载明的有效期自 3 月 10 日起。10 月 29 日起，质量、环境和职业健康安全三项管理体系认证覆盖不锈钢门窗、栏杆的销售及相关管理活动。',
      'The work safety licence period began on 10 March. Three management system certificates dated 29 October cover quality, environmental and occupational safety management for door, window and railing sales.'
    ],
    caption: ['工艺细节 · 不锈钢扶手收口', 'Detail · Stainless steel handrail return']
  },
  {
    key: 'today',
    date: 'TODAY',
    photo: 13,
    tab: ['工程与服务', 'Projects'],
    title: ['从车站到商业空间', 'From stations to commercial spaces'],
    text: [
      '在成都地铁 30 号线和 8 号线二期，立圣参与的工程涉及不锈钢护栏与门体系统。西安南飞鸿商贸中心的项目采用金属框双扇玻璃门。',
      'Our work on Chengdu Metro Line 30 and Phase II of Line 8 covers stainless steel railings and door systems. The Nanfeihong Trade Center project in Xi’an uses paired glass doors with metal frames.'
    ],
    caption: ['应用示例 · 站厅玻璃分隔栏', 'Application · Glass concourse partitions']
  }
];
const productChapters = [
  {
    key: 'railings',
    photo: 20,
    tab: ['护栏与扶手', 'Railings'],
    title: ['玻璃护栏与扶手', 'Glass railings and handrails'],
    text: [
      '楼梯、坡道和中庭可按区段选配护栏与扶手。询价时请标明各段长度、转角和固定位置，以及玻璃、立柱与扶手的材质。',
      'Choose railings by stair, ramp or atrium. Include run lengths, corners, fixing points and your choice of glass, posts and handrail finish.'
    ],
    caption: ['楼梯与扶梯之间的玻璃护栏', 'Glass railing between stairs and escalator'],
    compare: ['R1', 'R13', 'R14']
  },
  {
    key: 'doors',
    photo: 'grid',
    tab: ['门窗系统', 'Doors'],
    title: ['门窗与玻璃门', 'Doors and windows'],
    text: [
      '从平开门、地弹门到自动感应门，可按通行方式和洞口尺寸选型。请说明每樘门的宽高、开启方向及五金要求。',
      'Choose hinged, floor-spring or automatic doors to suit the opening and traffic flow. Provide dimensions, swing direction and hardware requirements for each opening.'
    ],
    caption: ['室内金属格栅玻璃门', 'Metal-framed interior glass doors'],
    compare: ['D1', 'D2', 'D3']
  },
  {
    key: 'transit',
    photo: 33,
    tab: ['车站设施', 'Stations'],
    title: ['车站设施与构件', 'Station fittings'],
    text: [
      '按站厅、站台和出入口列出客服中心、隔离栏、座椅及防汛设施。固定设备需注明安装基面和接口，移动设备请说明数量及收纳要求。',
      'Plan service counters, barriers, seats and flood equipment by station area. Specify mounting points and connections for fixed fittings and storage needs for movable units.'
    ],
    caption: ['站厅智慧客服中心', 'Station service counter'],
    compare: ['R6', 'R7']
  },
  {
    key: 'materials',
    photo: 48,
    tab: ['工程材料', 'Materials'],
    title: ['钢材、铝材与玻璃', 'Steel, aluminium and glass'],
    text: [
      '钢板、矩管、铝型材和玻璃可按材料清单分项询价。请注明牌号、规格、数量和交货地，并区分原料、加工件和现场安装。',
      'Request plates, tubes, aluminium profiles and glazing by line item. List grades, sizes, quantities and destination, separating raw materials, fabrication and installation.'
    ],
    caption: ['开长圆孔的钢板件', 'Slotted steel plates'],
    compare: ['M3', 'M5']
  },
  {
    key: 'custom',
    photo: 49,
    tab: ['钣金定制', 'Fabrication'],
    title: ['钣金与定制加工', 'Custom metalwork'],
    text: [
      '从折弯件、装饰格栅到定制展柜，可按图纸核对加工要求。请提供材料、板厚、孔位和表面处理，展柜另需确认照明及运输通道。',
      'For bent parts, screens and cabinets, send drawings with material, thickness, hole layout and finish. Include lighting and delivery access for display cabinets.'
    ],
    caption: ['不锈钢折弯件', 'Bent stainless steel profiles'],
    compare: ['C1', 'C2']
  }
];

function installChapters(ctx, root, page, initial, onChange) {
  const { make, button, icon, t, byId, openPhoto, pictureFor, storeImage, materials } = ctx;
  const about = page === 'about';
  const entries = about ? companyChapters : productChapters;
  const size = entries.length;
  const title = about ? t('关于立圣', 'About Lisheng') : t('产品体系', 'Products');
  const serial = i => String(i + 1).padStart(2, '0');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let current = Math.max(
    0,
    entries.findIndex(row => row.key === initial)
  );
  const control = (label, glyph, fn) => {
    const el = button(undefined, 'chapter-arrow', fn);
    el.setAttribute('aria-label', label);
    el.setAttribute('aria-controls', 'chapter-frame');
    el.append(icon(glyph));
    return el;
  };
  const link = (copy, section, cls, glyph) => {
    const a = make('a', undefined, cls);
    a.href = ctx.homeAddress(section);
    a.dataset.homeLink = '';
    a.append(make('span', copy));
    if (glyph) a.append(icon(glyph));
    return a;
  };
  function action(copy, handler, cls = 'chapter-cta', glyph = 'arrow') {
    const el = button(undefined, cls, handler);
    el.setAttribute('aria-haspopup', 'dialog');
    el.append(make('span', copy), icon(glyph));
    return el;
  }

  const wrap = make('div', undefined, 'wrap chapter-wrap');
  const heading = make('div', undefined, 'chapter-heading');
  const titleBox = make('div', undefined, 'chapter-title');
  const h = make('h1', title);
  h.id = 'chapters-title';
  h.tabIndex = -1;
  const sub = make('span', about ? 'Company history' : 'Product families', 'en-sub');
  sub.lang = 'en';
  sub.setAttribute('aria-hidden', 'true');
  titleBox.append(h, sub);
  const back = link(t('返回首页', 'Back to home'), 'top', 'chapter-home');
  back.dataset.return = '';
  back.prepend(icon('back'));
  heading.append(titleBox, back);
  const rail = make('div', undefined, 'chapter-rail');
  const tabs = make('div', undefined, 'chapter-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute(
    'aria-label',
    about ? t('发展历程', 'Company history') : t('产品分类', 'Product families')
  );
  const controls = make('div', undefined, 'chapter-controls');
  const count = make('span', undefined, 'chapter-count');
  count.setAttribute('aria-hidden', 'true');
  const prev = control(t('上一页', 'Previous slide'), 'left', () => step(-1));
  const next = control(t('下一页', 'Next slide'), 'right', () => step(1));
  controls.append(count, prev, next);
  rail.append(tabs, controls);
  const frame = make('div', undefined, 'chapter-frame');
  frame.id = 'chapter-frame';
  const status = make('p', undefined, 'visually-hidden');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-atomic', 'true');
  const below = make('div', undefined, 'chapter-more');
  wrap.append(heading, rail, frame, status, below);
  root.append(wrap);
  const shortNames = about
    ? t(['成立', '采购', '认证', '工程'], ['Founded', 'Award', 'ISO', 'Projects'])
    : t(['护栏', '门窗', '车站', '材料', '钣金'], ['Rails', 'Doors', 'Transit', 'Materials', 'Custom']);
  const selectors = entries.map((row, i) => {
    const tab = button(undefined, 'chapter-tab', () => select(i));
    tab.id = 'chapter-tab-' + row.key;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', 'chapter-' + row.key);
    tab.append(
      make('b', about ? (row.key === 'today' ? t('至今', 'Today') : row.key) : serial(i)),
      make('span', t(...row.tab), 'chapter-long'),
      make('span', shortNames[i], 'chapter-short')
    );
    tabs.append(tab);
    return tab;
  });
  const panels = entries.map((row, i) => {
    const panel = make('section', undefined, 'chapter-slide');
    panel.id = 'chapter-' + row.key;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', selectors[i].id);
    panel.hidden = true;
    frame.append(panel);
    return panel;
  });
  function family(row) {
    const groups = productFamilies[row.key].split(' ');
    return materials.filter(m => groups.includes(m.group));
  }
  function populate(index) {
    const row = entries[index],
      panel = panels[index];
    if (panel.childElementCount) return panel;
    const copy = make('div', undefined, 'chapter-copy');
    const label = about
      ? row.key === 'today'
        ? t('业务现况', 'TODAY')
        : row.date
      : t(
          '系列 ' + serial(index) + '  /  共 ' + family(row).length + ' 种产品',
          'Series ' + serial(index) + '  /  ' + family(row).length + ' products'
        );
    const line = make('p', label, 'chapter-tag');
    const headline = make('h2', t(...row.title));
    const description = make('p', t(...row.text), 'chapter-description');
    const actions = make('div', undefined, 'chapter-actions');
    if (about) {
      if (row.key === '2007')
        actions.append(link(t('查看工商登记', 'Company registration'), 'about', 'chapter-cta', 'arrow'));
      if (row.key === '2022') {
        const notice = link(t('查看成交公示', 'Award notice'), 'projects', 'chapter-cta', 'arrow');
        notice.addEventListener('click', () => {
          byId('projects').querySelector('details').open = true;
        });
        actions.append(notice);
      }
      if (row.key === '2025')
        actions.append(
          link(t('查看资质与认证', 'View qualifications'), 'qualifications', 'chapter-cta', 'arrow')
        );
      if (row.key === 'today')
        actions.append(link(t('浏览工程项目', 'Browse projects'), 'portfolio', 'chapter-cta', 'arrow'));
      actions.append(link(t('联系我们', 'Contact us'), 'contact', 'chapter-alt', 'ne'));
    } else {
      actions.append(action(t('查看本类产品', 'Browse this range'), () => ctx.openFamily(row.key)));
      actions.append(
        action(
          t('对比产品', 'Compare products'),
          () => ctx.openComparison(row.compare),
          'chapter-alt',
          'compare'
        )
      );
    }
    copy.append(line, headline, description, actions);
    const store = row.photo === 'store';
    const photo = button(undefined, 'chapter-photo' + (store ? ' chapter-store' : ''), () =>
      store ? byId('sign-plaque').click() : openPhoto(row.photo)
    );
    photo.setAttribute('aria-haspopup', 'dialog');
    const image = store ? storeImage.cloneNode(false) : pictureFor(row.photo, { chapter: true });
    if (store && image.srcset)
      image.onerror = () => {
        image.onerror = null;
        image.removeAttribute('srcset');
      };
    image.fetchPriority = 'high';
    image.loading = 'eager';
    image.draggable = false;
    image.alt = store ? storeImage.alt : '';
    const labelText = store ? t('放大查看竖牌', 'Enlarge plaque') : t(...row.caption);
    const cap = make('span', undefined, 'chapter-caption');
    cap.append(make('span', labelText), icon('zoom'));
    photo.append(image, cap);
    panel.append(copy, photo);
    return panel;
  }

  function more(row) {
    below.replaceChildren();
    const heading = make('div', undefined, 'chapter-more-head');
    if (!about) {
      const items = family(row);
      heading.append(
        make('h2', t('本系列产品', 'In this range')),
        action(t('搜索全部产品', 'Search all products'), () => ctx.openCatalogue(''), 'text-link', 'find')
      );
      const grid = make('div', undefined, 'chapter-items');
      for (const item of items) {
        const el = action(item.name(), () => ctx.openProduct(item.id), 'chapter-item');
        el.prepend(make('b', item.id));
        grid.append(el);
      }
      below.append(heading, grid);
      if (document.body.hasAttribute('data-home')) {
        const guides = make('a', undefined, 'chapter-guide text-link');
        guides.href = t('/', '/en/') + 'products/' + row.key + '/';
        guides.target = '_blank';
        guides.rel = 'noopener noreferrer';
        guides.append(make('span', t('查看完整选型指南', 'Read the full selection guide')), icon('ne'));
        below.append(guides);
      }
      return;
    }
    if (row.key === '2025') {
      heading.append(make('h2', t('证照与认证', 'Licences and certificates')));
      const list = make('div', undefined, 'chapter-items');
      ctx.all('#qualifications .credentials [data-cred]').forEach((item, i) => {
        const cert = action(item.textContent, () => ctx.openCredential(i), 'chapter-item');
        cert.prepend(icon(i < 2 ? 'i-shield' : 'i-award'));
        list.append(cert);
      });
      below.append(heading, list);
    } else if (row.key === '2007') {
      const details = make('dl', undefined, 'chapter-registry');
      const fields = ctx.all('#about .registry dl > div');
      for (const n of [0, 1, 3]) {
        const field = fields[n].cloneNode(true);
        const copy = field.querySelector('[data-copy]');
        if (copy) copy.onclick = () => ctx.copyText(copy.dataset.copy);
        details.append(field);
      }
      below.append(details);
    } else if (row.key === '2022') {
      const record = byId('projects').querySelector('.record');
      const note = make('p', record.querySelector('p').textContent);
      const source = record.querySelector('.refs').cloneNode(true);
      const area = make('div', undefined, 'chapter-source');
      area.append(note, source);
      below.append(area);
    } else {
      const jobs = make('div', undefined, 'chapter-items');
      for (const [key, label] of [
        ['cd30', t('成都地铁 30 号线', 'Chengdu Metro Line 30')],
        ['cd8', t('成都地铁 8 号线二期', 'Chengdu Metro Line 8, Phase II')],
        ['nanfeihong', t('西安南飞鸿商贸中心', 'Nanfeihong Trade Center, Xi’an')]
      ]) {
        const el = action(label, () => ctx.openProject(key), 'chapter-item');
        el.prepend(icon('i-building'));
        jobs.append(el);
      }
      below.append(jobs);
    }
  }

  function announce() {
    const row = entries[current];
    selectors.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === current));
      tab.tabIndex = i === current ? 0 : -1;
    });
    count.replaceChildren(make('b', serial(current)), ' / ' + serial(size - 1));
    status.textContent = current + 1 + ' / ' + size + ' · ' + t(...row.title);
    const active = selectors[current];
    const left = active.offsetLeft - (tabs.clientWidth - active.offsetWidth) / 2;
    tabs.scrollTo({ left, behavior: motion.matches ? 'instant' : 'smooth' });
    more(row);
  }
  const cyclic = index => (index + size) % size;
  function step(dir) {
    select(cyclic(current + dir), dir);
  }
  const track = installSlideGestures(frame, panels, populate, () => current, step, motion);
  function select(index, dir = Math.sign(index - current)) {
    if (index === current) return;
    const focused = panels[current].contains(document.activeElement);
    track.move(index, dir);
    current = index;
    announce();
    if (focused || tabs.contains(document.activeElement)) selectors[current].focus({ preventScroll: true });
    onChange(index ? entries[index].key : '');
  }
  function keyboard(event) {
    if (!root.contains(event.target) && event.target !== document.body) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
    const onTab = tabs.contains(event.target);
    if (!onTab && !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    const delta = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!delta && !['Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (delta) step(delta);
    else select(event.key === 'Home' ? 0 : size - 1);
    if (onTab) selectors[current].focus({ preventScroll: true });
  }
  document.addEventListener('keydown', keyboard);
  populate(current).hidden = false;
  announce();
  return {
    selected: () => entries[current].key,
    destroy: () => {
      track.destroy();
      document.removeEventListener('keydown', keyboard);
    }
  };
}

// Keep vertical scrolling and pinch zoom native. Only capture a pointer when
// it is clearly moving sideways, so tapping a photo still opens its viewer.
function installSlideGestures(frame, panels, populate, selected, step, motion) {
  let start = null,
    dx = 0,
    wheel = 0,
    wheelEnd,
    turned = false,
    blockClick = false;
  const scope = new AbortController();
  const signal = scope.signal;
  const transform = pixels => 'translate3d(' + pixels + 'px,0,0)';
  const adjacent = dir => (selected() + dir + panels.length) % panels.length;
  function reset() {
    panels.forEach((panel, i) => {
      for (const a of panel.getAnimations()) a.cancel();
      panel.hidden = i !== selected();
      panel.inert = i !== selected();
      panel.style.transform = '';
      panel.classList.remove('leaving');
    });
  }
  function animate(panel, startAt, endAt, outgoing) {
    panel.hidden = false;
    panel.inert = outgoing;
    panel.classList.toggle('leaving', outgoing);
    if (motion.matches || !panel.animate || startAt === endAt) {
      panel.hidden = outgoing;
      return;
    }
    const animation = panel.animate([{ transform: transform(startAt) }, { transform: transform(endAt) }], {
      duration: 310,
      easing: 'cubic-bezier(.22,.72,.22,1)'
    });
    if (outgoing)
      animation.onfinish = () => {
        if (panel.inert) panel.hidden = true;
      };
  }
  function move(index, dir) {
    const from = panels[selected()],
      to = populate(index);
    reset();
    animate(from, dx, -dir * frame.clientWidth, true);
    animate(to, dx + dir * frame.clientWidth, 0, false);
    dx = 0;
  }
  function end(cancel) {
    if (!start) return;
    const elapsed = performance.now() - start.time;
    start = null;
    frame.classList.remove('dragging');
    if (!dx) return;
    const dir = dx < 0 ? 1 : -1;
    const distance = Math.abs(dx);
    if (
      !cancel &&
      (distance >= Math.min(90, frame.clientWidth * 0.18) || (elapsed < 280 && distance >= 32))
    ) {
      step(dir);
    } else {
      reset();
      if (!motion.matches) {
        animate(panels[selected()], dx, 0, false);
        animate(panels[adjacent(dir)], dx + dir * frame.clientWidth, dir * frame.clientWidth, true);
      }
      dx = 0;
    }
  }
  frame.addEventListener(
    'pointerdown',
    e => {
      if (!e.isPrimary) {
        end(true);
        return;
      }
      if (e.button !== 0) return;
      blockClick = false;
      start = { x: e.clientX, y: e.clientY, id: e.pointerId, time: performance.now() };
    },
    { signal }
  );
  frame.addEventListener(
    'pointermove',
    e => {
      if (!start || start.id !== e.pointerId) return;
      const x = e.clientX - start.x,
        y = e.clientY - start.y;
      if (!blockClick) {
        if (Math.max(Math.abs(x), Math.abs(y)) < 9) return;
        if (Math.abs(x) < Math.abs(y) * 1.25) {
          start = null;
          return;
        }
        if (!frame.hasPointerCapture(e.pointerId)) frame.setPointerCapture(e.pointerId);
        blockClick = true;
        frame.classList.add('dragging');
        reset();
      }
      if (dx * x <= 0 && dx !== 0) reset();
      if (!x) {
        dx = 0;
        return;
      }
      dx = Math.max(-frame.clientWidth, Math.min(frame.clientWidth, x));
      if (motion.matches) return;
      const dir = dx < 0 ? 1 : -1;
      const other = populate(adjacent(dir));
      other.inert = true;
      other.classList.add('leaving');
      other.hidden = false;
      other.style.transform = transform(dx + dir * frame.clientWidth);
      panels[selected()].style.transform = transform(dx);
    },
    { signal }
  );
  frame.addEventListener('dragstart', e => e.preventDefault(), { signal });
  frame.addEventListener(
    'click',
    e => {
      if (!blockClick || e.detail === 0) return;
      e.preventDefault();
      e.stopPropagation();
      blockClick = false;
    },
    { signal, capture: true }
  );
  window.addEventListener(
    'pointerup',
    e => {
      if (start?.id === e.pointerId) end(false);
    },
    { signal }
  );
  window.addEventListener('pointercancel', () => end(true), { signal });
  window.addEventListener('blur', () => end(true), { signal });
  frame.addEventListener(
    'wheel',
    e => {
      if (e.ctrlKey || Math.abs(e.deltaX) < Math.max(2, Math.abs(e.deltaY) * 1.4)) return;
      e.preventDefault();
      clearTimeout(wheelEnd);
      wheelEnd = setTimeout(() => {
        wheel = 0;
        turned = false;
      }, 180);
      if (turned) return;
      wheel += e.deltaX * (e.deltaMode === 1 ? 16 : 1);
      if (Math.abs(wheel) > 45) {
        step(Math.sign(wheel));
        turned = true;
      }
    },
    { signal, passive: false }
  );
  return {
    move,
    destroy() {
      scope.abort();
      clearTimeout(wheelEnd);
    }
  };
}
