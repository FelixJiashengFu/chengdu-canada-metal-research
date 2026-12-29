'use strict';
const stationPhotos = {
  images: {
    3: [2200, 1467],
    5: [1500, 1000],
    6: [1500, 1000],
    7: [1500, 1125],
    8: [1279, 1706],
    10: [1500, 1000],
    11: [1500, 1000],
    12: [1500, 1000],
    13: [2200, 1467],
    14: [1500, 1000],
    15: [1500, 1000],
    16: [1500, 1000],
    17: [1500, 1000],
    18: [1500, 1000],
    19: [1500, 1000],
    20: [2200, 1467],
    22: [1500, 1000],
    23: [1500, 1000],
    24: [1500, 1000],
    25: [1500, 1000],
    26: [1500, 1000],
    27: [1500, 1000],
    28: [1500, 1000],
    29: [1500, 1000],
    30: [1500, 1000],
    31: [1500, 1000],
    32: [1500, 1000],
    33: [2200, 1467],
    34: [1500, 1000],
    35: [1500, 1000],
    36: [1500, 1000],
    37: [1500, 1000],
    38: [1500, 1000],
    39: [1500, 1000],
    40: [1500, 1000],
    41: [1500, 1000],
    42: [1500, 1000],
    43: [2200, 1467],
    44: [1500, 1000],
    45: [1500, 1000],
    46: [1500, 1000],
    canopy: [757, 1087]
  },
  albums: [
    {
      title: ['栏杆与扶手', 'Railings & handrails'],
      note: ['分区栏杆、楼梯护栏与无障碍扶手', 'Glass panels, stair rails and accessible handrails'],
      shots: [
        [10, '0 0 1500 1000', 'R1', '分区玻璃栏杆转角', 'Glass railing corner'],
        [3, '0 0 2200 1467', 'R1', '不锈钢立柱与玻璃连接件', 'Stainless steel post and glass fittings'],
        [11, '0 0 1500 1000', 'R1', '扶手与玻璃上沿', 'Handrail and glass edge'],
        [12, '0 0 1500 1000', 'R1', '玻璃栏板夹具与横杆', 'Glass clamps and horizontal rail'],
        [13, '0 0 2200 1467', 'R1', '站厅分区栏杆', 'Concourse partitions'],
        [20, '0 0 2200 1467', 'R1', '楼梯与扶梯间的玻璃护栏', 'Balustrade between stairs and escalator'],
        [22, '0 0 1500 1000', 'R2', '盲文扶手细节', 'Braille on the handrail'],
        [23, '0 0 1500 1000', 'R14', '楼梯连续扶手', 'Continuous stair handrails'],
        [41, '0 0 1500 1000', 'R2', '出入口无障碍坡道', 'Accessible station approach'],
        [42, '0 0 1500 1000', 'R2', '坡道双层扶手', 'Two-level ramp handrails'],
        [43, '0 0 2200 1467', 'R13', '室外栏杆转角接头', 'Outdoor handrail return'],
        [44, '0 0 1500 1000', 'R14', '不锈钢管表面细节', 'Stainless steel tube finish']
      ]
    },
    {
      title: ['门窗与出入口', 'Doors & entrances'],
      note: ['不锈钢门套、无障碍卫生间门与逃生门', 'Door surrounds, accessible doors and exit doors'],
      shots: [
        [5, '0 0 1500 1000', 'R4', '公共卫生间不锈钢门套', 'Stainless steel doorway surrounds'],
        [6, '0 0 1500 1000', 'R4', '门套与墙面收口', 'Door trim and wall finish'],
        [14, '0 0 1500 1000', 'R16', '无障碍卫生间蜂窝铝板门', 'Aluminium honeycomb accessible toilet door'],
        [15, '0 0 1500 1000', 'R15', '无障碍卫生间电动门开启状态', 'Automatic accessible toilet door in use'],
        [46, '0 0 1500 1000', 'R17', '出入口不锈钢逃生门', 'Stainless steel emergency exit door'],
        ['canopy', '16 48 721 281', 'R5', '入口钢架玻璃顶棚', 'Glazed entrance canopy and frame']
      ]
    },
    {
      title: ['智慧客服中心', 'Station service counters'],
      note: ['台面收口、玻璃挡板与设备接口', 'Counter edges, glass screens and equipment cutouts'],
      shots: [
        [33, '0 0 2200 1467', 'R3', '智慧客服中心全貌', 'Station service counter'],
        [31, '0 0 1500 1000', 'R3', '工作台面与设备接口', 'Counter worktop and equipment interfaces'],
        [32, '0 0 1500 1000', 'R3', '客服标识与玻璃挡板', 'Service signage and glass screen']
      ]
    },
    {
      title: ['分流与隔离设施', 'Crowd management'],
      note: ['铁马分流栏杆与伸缩带栏杆', 'Movable barriers and retractable stanchions'],
      shots: [
        [45, '0 0 1500 1000', 'R6', '室外通道分流栏杆', 'Outdoor pedestrian barriers'],
        [24, '0 0 1500 1000', 'R6', '不锈钢铁马分流栏杆', 'Portable stainless steel barriers'],
        [25, '0 0 1500 1000', 'R6', '楼梯口铁马与底座', 'Base plates at a stair entrance'],
        [26, '0 0 1500 1000', 'R6', '站厅通道隔离栏', 'Concourse queue dividers'],
        [34, '0 0 1500 1000', 'R7', '安检区伸缩带栏杆', 'Security queue stanchions'],
        [35, '0 0 1500 1000', 'R7', '站厅分流伸缩带', 'Retractable belts in the concourse'],
        [36, '0 0 1500 1000', 'R7', '伸缩带立柱连接头', 'Stanchion belt connection'],
        [37, '0 0 1500 1000', 'R7', '伸缩带标识细节', 'Printed belt detail']
      ]
    },
    {
      title: ['乘客服务设施', 'Passenger amenities'],
      note: ['乘客座椅、票卡回收与垃圾分类', 'Seating, ticket returns and recycling stations'],
      shots: [
        [7, '0 0 1500 1125', 'R8', '不锈钢乘客座椅', 'Stainless steel passenger bench'],
        [8, '0 0 1279 1706', 'R8', '座椅侧面与支座', 'Bench side and supports'],
        [28, '0 0 1500 1000', 'R9', '单程票回收箱', 'Ticket return box'],
        [27, '0 0 1500 1000', 'R10', '不锈钢分类回收箱', 'Stainless steel recycling bins'],
        [30, '0 0 1500 1000', 'R10', '分类箱箱体与底座', 'Recycling frames and base'],
        [29, '0 0 1500 1000', 'R10', '室外分类回收箱', 'Outdoor waste sorting station']
      ]
    },
    {
      title: ['防汛与地面设施', 'Flood & floor fittings'],
      note: ['防洪挡板、备品柜、检修盖板与截水沟', 'Flood barriers, storage, access covers and channels'],
      shots: [
        [18, '0 0 1500 1000', 'R11', '不锈钢防汛备品柜', 'Flood equipment cabinet'],
        [16, '0 0 1500 1000', 'R11', '站厅防汛备品存放区', 'Concourse flood equipment storage'],
        [17, '0 0 1500 1000', 'R18', '防洪挡板与配套柜体', 'Flood panel and storage cabinet'],
        [19, '0 0 1500 1000', 'R11', '防汛柜与地面预留位置', 'Cabinet and floor recess'],
        [40, '0 0 1500 1000', 'R12', '地面检修盖板', 'Flush floor access cover'],
        [38, '0 0 1500 1000', 'R19', '不锈钢截水沟与地面交接', 'Channel and floor junction'],
        [39, '0 0 1500 1000', 'R19', '截水沟开口细节', 'Drainage slot detail']
      ]
    }
  ]
};
const extraPhotos = {
  grid: [1706, 1280],
  folding: [1706, 1280],
  pair: [1280, 1706],
  retail: [1706, 1280],
  atrium: [1280, 1706]
};
Object.assign(stationPhotos.images, extraPhotos);
const buildings = {
  title: ['建筑门窗与护栏', 'Architectural doors and railings'],
  shots: [
    ['grid', '0 0 1706 1280', 'D5', '室内黑框格栅玻璃门', 'Black-framed interior glass doors'],
    ['folding', '0 0 1706 1280', 'D4', '折叠玻璃门开启状态', 'Folding doors in the open position'],
    [
      'pair',
      '0 0 1280 1706',
      'D5',
      '西安南飞鸿商贸中心 · 双扇玻璃门',
      'Nanfeihong Trade Center, Xi’an · Glazed doors'
    ],
    ['retail', '0 0 1706 1280', 'D5', '商场入口门组与包边', 'Retail entrance doors and trim'],
    ['atrium', '0 0 1280 1706', 'R1', '中庭玻璃护栏与立柱', 'Atrium glass railing and posts']
  ]
};
function installGallery({ byId, all, make, t, add, notify, product, openProduct, show }) {
  const gallery = byId('gallery');
  const albums = stationPhotos.albums;
  const shots = [buildings, ...albums].flatMap(album =>
    album.shots.map(([file, box, id, zh, en]) => ({
      file,
      box,
      id,
      title: () => t(zh, en),
      album
    }))
  );
  const featured = [3, 'grid', 20, 33].map(file => shots.find(p => p.file === file));
  let heroIndex = 0,
    current = 0,
    set = shots;
  const prefix = document.body.dataset.assets || '';
  const source = p =>
    stationPhotos.files?.[p.file] ||
    prefix +
      (Object.hasOwn(extraPhotos, p.file)
        ? 'assets/works/' + p.file + '.webp'
        : 'assets/station/' +
          (p.file === 'canopy' ? 'canopy' : 'detail-' + String(p.file).padStart(2, '0')) +
          '.webp');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const firstFrame = byId('hero-frame').firstElementChild;
  const nearViewport =
    'IntersectionObserver' in window && !stationPhotos.files
      ? new IntersectionObserver(
          entries => {
            for (const { target, isIntersecting } of entries) {
              if (!isIntersecting) continue;
              nearViewport.unobserve(target);
              target.src = target.dataset.preview;
              delete target.dataset.preview;
            }
          },
          { rootMargin: '480px' }
        )
      : null;
  // The offline single-file edition already contains the originals. On the
  // web, gallery covers never need to download all full-size photographs.
  function preview(p, { thumbnail = false, hero = false, cover = false } = {}) {
    const img = make('img');
    [img.width, img.height] = stationPhotos.images[p.file];
    img.alt = '';
    img.decoding = 'async';
    if (!hero) img.loading = 'lazy';
    const original = source(p);
    if (stationPhotos.files || hero) {
      img.src = original;
    } else {
      img.onerror = () => {
        img.onerror = null;
        img.src = original;
      };
      const size = prefix + 'assets/previews/' + p.file + (thumbnail ? '-small' : '') + '.webp';
      if (cover && nearViewport) {
        img.dataset.preview = size;
        nearViewport.observe(img);
      } else img.src = size;
    }
    return img;
  }
  function picture(p, fit = false) {
    const ns = 'http://www.w3.org/2000/svg',
      svg = document.createElementNS(ns, 'svg');
    const [w, h] = stationPhotos.images[p.file];
    const img = document.createElementNS(ns, 'image');
    img.setAttribute('href', source(p));
    img.setAttribute('width', w);
    img.setAttribute('height', h);
    svg.setAttribute('viewBox', p.box);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', p.title());
    if (fit) {
      const [, , width, height] = p.box.split(' ').map(Number);
      svg.style.aspectRatio = width + '/' + height;
      svg.style.width = 'min(100%, calc(var(--photo-height) * ' + width / height + '))';
    }
    svg.append(img);
    return svg;
  }
  function showHero(shift = 0) {
    heroIndex = (heroIndex + shift + featured.length) % featured.length;
    const p = featured[heroIndex];
    const frame = byId('hero-frame');
    if (frame.querySelector('img')?.getAttribute('src') !== source(p)) {
      frame.replaceChildren(heroIndex === 0 ? firstFrame : preview(p, { hero: true }));
    }
    byId('hero-index').textContent = String(heroIndex + 1).padStart(2, '0');
    byId('hero-caption').textContent = p.title();
    all('#slide-steps button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === heroIndex)));
  }
  function showPhoto(shift = 0) {
    current = (current + shift + set.length) % set.length;
    const p = set[current];
    byId('gallery-title').textContent = t(...p.album.title);
    byId('number').textContent = current + 1 + ' / ' + set.length;
    const svg = picture(p, true);
    byId('picture').replaceChildren(svg);
    magnify(svg, p);
    byId('shot-title').textContent = p.title();
    byId('shot-note').textContent = t('询价建议注明　', 'Include ') + product(p.id).prompt();
    all('#thumbs button').forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === current));
      b.tabIndex = i === current ? 0 : -1;
      if (i === current) {
        const strip = byId('thumbs');
        strip.scrollTo({
          left: b.offsetLeft - strip.clientWidth / 2 + b.offsetWidth / 2,
          behavior: shift && !reduced.matches ? 'smooth' : 'instant'
        });
        if (strip.contains(document.activeElement)) b.focus({ preventScroll: true });
      }
    });
  }
  // Zoom by moving the SVG window, so the photograph stays sharp to its full resolution.
  let zoom = { reset() {}, step() {}, level: 1 };
  function magnify(svg, p) {
    const [x0, y0, w0, h0] = p.box.split(' ').map(Number),
      fingers = new Map();
    let level = 1,
      cx = x0 + w0 / 2,
      cy = y0 + h0 / 2,
      gap = 0;
    const limit = (v, a, b) => Math.min(b, Math.max(a, v));
    function draw() {
      level = limit(level, 1, 4);
      const w = w0 / level,
        h = h0 / level;
      cx = limit(cx, x0 + w / 2, x0 + w0 - w / 2);
      cy = limit(cy, y0 + h / 2, y0 + h0 - h / 2);
      svg.setAttribute('viewBox', [cx - w / 2, cy - h / 2, w, h].join(' '));
      svg.classList.toggle('zoomed', level > 1);
      zoom.level = level;
      if (level === 1 && byId('pan-tools').contains(document.activeElement)) byId('zoom-in').focus();
      byId('pan-tools').hidden = level === 1;
      // Kept focusable at the limits so that arrow keys still reach the dialog.
      byId('zoom-in').setAttribute('aria-disabled', String(level >= 4));
      byId('zoom-out').setAttribute('aria-disabled', String(level <= 1));
      byId('zoom-level').textContent = Math.round(level * 100) + '%';
    }
    const at = e => {
      const r = svg.getBoundingClientRect();
      return [
        cx + (((e.clientX - r.left) / r.width - 0.5) * w0) / level,
        cy + (((e.clientY - r.top) / r.height - 0.5) * h0) / level
      ];
    };
    function to(next, e) {
      if (e) {
        const [px, py] = at(e),
          k = level / limit(next, 1, 4);
        cx = px + (cx - px) * k;
        cy = py + (cy - py) * k;
      }
      level = next;
      draw();
    }
    svg.ondblclick = e => to(level > 1 ? 1 : 2.5, e);
    // Leave the browser's page zoom and normal vertical scrolling intact.
    svg.onwheel = e => {
      if (!e.ctrlKey && level > 1 && e.shiftKey) {
        e.preventDefault();
        to(level * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e);
      }
    };
    svg.onpointerdown = e => {
      fingers.set(e.pointerId, e);
      if (level > 1 || fingers.size > 1) svg.setPointerCapture(e.pointerId);
      gap = 0;
    };
    svg.onpointermove = e => {
      const last = fingers.get(e.pointerId);
      if (!last) return;
      const r = svg.getBoundingClientRect();
      if (fingers.size === 2) {
        fingers.set(e.pointerId, e);
        const [a, b] = [...fingers.values()],
          d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        if (gap)
          to((level * d) / gap, {
            clientX: (a.clientX + b.clientX) / 2,
            clientY: (a.clientY + b.clientY) / 2
          });
        gap = d;
        return;
      }
      if (level > 1) {
        cx -= (((e.clientX - last.clientX) / r.width) * w0) / level;
        cy -= (((e.clientY - last.clientY) / r.height) * h0) / level;
        draw();
      }
      fingers.set(e.pointerId, e);
    };
    svg.onpointerup = svg.onpointercancel = e => {
      fingers.delete(e.pointerId);
      gap = 0;
    };
    function pan(direction) {
      const [dx, dy] = { Left: [-1, 0], Right: [1, 0], Up: [0, -1], Down: [0, 1] }[direction];
      cx += (dx * w0) / level / 5;
      cy += (dy * h0) / level / 5;
      draw();
    }
    zoom = { level: 1, step: n => to(level * n), reset: () => to(1), pan };
    draw();
  }
  function thumbs() {
    byId('thumbs').replaceChildren(
      ...set.map((p, i) => {
        const b = make('button'),
          img = preview(p, { thumbnail: true });
        b.type = 'button';
        b.setAttribute('aria-label', i + 1 + ' · ' + p.title());
        b.append(img);
        b.onclick = () => showPhoto(i - current);
        return b;
      })
    );
    byId('thumbs').hidden = set.length < 2;
  }
  function open(items, start = 0) {
    set = items;
    current = start;
    thumbs();
    show(gallery);
    showPhoto();
    gallery.scrollTop = 0;
  }
  function cards() {
    nearViewport?.disconnect();
    const newer = shots.filter(p => p.album === buildings);
    const extra = byId('work-gallery');
    extra.replaceChildren();
    for (const [n, p] of newer.entries()) {
      const card = make('button', undefined, 'architectural');
      card.type = 'button';
      card.setAttribute('aria-haspopup', 'dialog');
      card.setAttribute('aria-label', p.title());
      card.dataset.photo = p.file;
      const caption = make('span', undefined, 'photo-text');
      caption.append(
        make('b', p.title()),
        document.querySelector('#scene-panel figcaption .ic').cloneNode(true)
      );
      card.append(preview(p, { cover: true }), caption);
      card.onclick = () => open(newer, n);
      extra.append(card);
    }
    const container = byId('albums');
    container.replaceChildren();
    for (const album of albums) {
      const items = shots.filter(p => p.album === album);
      const card = make('button', undefined, 'album');
      card.type = 'button';
      card.setAttribute('aria-haspopup', 'dialog');
      const frame = make('span', undefined, 'photo-frame');
      frame.append(
        preview(items[0], { cover: true }),
        make('span', items.length + t(' 张', ' photos'), 'photo-count')
      );
      const line = make('span', undefined, 'category-name');
      line.append(
        make('strong', t(...album.title)),
        document.querySelector('.category-name .ic').cloneNode(true)
      );
      card.append(frame, line, make('span', t(...album.note), 'detail'));
      card.onclick = () => open(items);
      container.append(card);
    }
  }
  function drawControls() {
    byId('slide-steps').replaceChildren(
      ...featured.map((p, i) => {
        const button = make('button');
        button.type = 'button';
        button.setAttribute('aria-label', t('切换至', 'Show ') + p.title());
        button.onclick = () => showHero(i - heroIndex);
        return button;
      })
    );
  }
  byId('all-photos').onclick = () => open(shots);
  byId('focal-photo').onclick = () => open(shots, shots.indexOf(featured[heroIndex]));
  byId('hero-prev').onclick = () => showHero(-1);
  byId('hero-next').onclick = () => showHero(1);
  byId('photo-prev').onclick = () => showPhoto(-1);
  byId('photo-next').onclick = () => showPhoto(1);
  byId('zoom-in').onclick = () => zoom.step(1.5);
  byId('zoom-out').onclick = () => zoom.step(1 / 1.5);
  byId('zoom-reset').onclick = () => zoom.reset();
  for (const button of all('[data-pan]')) button.onclick = () => zoom.pan(button.dataset.pan);
  byId('picture').onkeydown = e => {
    if (zoom.level <= 1 || !/^Arrow(Up|Down|Left|Right)$/.test(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    zoom.pan(e.key.slice(5));
  };
  byId('thumbs').onkeydown = e => {
    if (e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    showPhoto((e.key === 'Home' ? 0 : set.length - 1) - current);
  };
  byId('about-photo').onclick = () => openProduct(set[current].id);
  byId('add-photo').onclick = () => {
    const shot = set[current];
    if (add(shot.id, shot.title() + ' · ' + t('尺寸按图', 'dimensions per drawing'))) {
      weldSparks(byId('add-photo'));
      notify(product(shot.id).name() + t('已加入清单', ' added to list'));
    }
  };
  function controls(node, change) {
    let start;
    node.addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      change(e.key === 'ArrowLeft' ? -1 : 1);
      if (node !== gallery && e.target.closest('#slide-steps'))
        byId('slide-steps').children[heroIndex].focus();
    });
    node.addEventListener(
      'touchstart',
      e => {
        start = e.touches.length === 1 && !e.target.closest('#thumbs,.pan-tools') ? e.touches[0] : null;
      },
      { passive: true }
    );
    node.addEventListener(
      'touchend',
      e => {
        if (!start) return;
        const dx = e.changedTouches[0].clientX - start.clientX,
          dy = e.changedTouches[0].clientY - start.clientY;
        if (!(node === gallery && zoom.level > 1) && Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy))
          change(dx < 0 ? 1 : -1);
        start = null;
      },
      { passive: true }
    );
  }
  controls(gallery, showPhoto);
  controls(byId('hero-photo'), showHero);
  return {
    total: shots.length,
    refresh() {
      drawControls();
      showHero();
      cards();
    },
    pictureFor: (id, options) =>
      preview(
        shots.find(p => p.file === id),
        options
      ),
    openPhoto: id =>
      open(
        shots,
        shots.findIndex(p => p.file === id)
      ),
    openSet: open,
    // List pictures load only when scrolled into view.
    thumbFor: shot => preview(shot, { thumbnail: true }),
    shotsFor: id => shots.filter(p => p.id === id)
  };
}
