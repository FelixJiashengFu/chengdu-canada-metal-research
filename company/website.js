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
    47: [1279, 1706],
    48: [1280, 1706],
    49: [1280, 1706],
    canopy: [757, 1087]
  },
  albums: [
    {
      title: ['栏杆与扶手', 'Railings & handrails'],
      note: ['分区栏杆、楼梯护栏与无障碍扶手', 'Glass panels, stair rails and accessible handrails'],
      shots: [
        [10, '0 0 1500 1000', 'R1', '分区玻璃栏杆转角', 'Glass railing corner'],
        [3, '0 0 2200 1467', 'R1', '立柱与玻璃夹件', 'Post and glass clamps'],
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
      note: ['开放式服务台、封闭式票亭与台面细节', 'Open counters, enclosed booths and worktop details'],
      shots: [
        [33, '0 0 2200 1467', 'R3', '智慧客服中心全貌', 'Station service counter'],
        [47, '0 0 1279 1706', 'R3', '成都地铁站票亭', 'Chengdu Metro ticket booth'],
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
  atrium: [1280, 1706],
  arch: [898, 1751],
  column: [1280, 960],
  partition: [1280, 960],
  fins: [960, 1280],
  lattice: [960, 1280]
};
Object.assign(stationPhotos.images, extraPhotos);
const entrances = {
  title: ['出入口与站厅', 'Entrances and concourses'],
  shots: [
    ['arch', '0 0 898 1751', 'R20', '地铁出入口弧形玻璃罩棚', 'Arched glass canopy at a metro entrance'],
    ['column', '0 0 1280 960', 'R5', '入口立柱与柱脚底板', 'Entrance posts and base plates'],
    ['partition', '0 0 1280 960', 'R21', '站厅玻璃分隔栏', 'Glass divider in a station concourse']
  ]
};
const screens = {
  title: ['金属装饰格栅', 'Decorative metal screens'],
  shots: [
    ['fins', '0 0 960 1280', 'C4', '铜色装饰格栅', 'Bronze-tone screen'],
    ['lattice', '0 0 960 1280', 'C4', '镂空回纹细部', 'Pierced motif detail']
  ]
};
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
const fabrication = {
  title: ['钣金与加工件', 'Sheet metal and fabricated parts'],
  shots: [
    [49, '0 0 1280 1706', 'C2', '不锈钢折弯件', 'Bent stainless steel profiles'],
    [48, '0 0 1280 1706', 'C2', '长圆孔钢板件', 'Slotted steel plates']
  ]
};
// Banner headlines. The first slide repeats the server-rendered heading so the page reads the same without scripts.
const heroSlides = [
  [
    41,
    ['不锈钢工程与门窗系统', 'Stainless steelwork and door systems'],
    [
      '立圣 2007 年成立于成都，为车站、写字楼、商场和工厂供应并安装玻璃护栏、门窗与金属构件。',
      'Based in Chengdu since 2007, we supply and install glass railings, doors and metalwork for stations, offices, retail spaces and factories.'
    ]
  ],
  [
    20,
    ['玻璃护栏与不锈钢扶手', 'Glass railings and stainless steel handrails'],
    [
      '楼梯、坡道、站厅与中庭的护栏和扶手，按图纸核对尺寸后供货并安装。',
      'Railings and handrails for stairs, ramps, concourses and atriums, checked against your drawings, supplied and installed.'
    ]
  ],
  [
    33,
    ['轨道交通车站设施', 'Fittings for transit stations'],
    [
      '从出入口坡道到站厅，涵盖栏杆、客服中心、乘客座椅、分流设施与防汛构件。',
      'From entrance ramps to concourses: railings, service counters, seating, queue barriers and flood protection.'
    ]
  ],
  [
    'grid',
    ['建筑门窗与玻璃门组', 'Doors, windows and glass entrances'],
    [
      '平开门、地弹门、感应门与折叠门，按洞口尺寸、五金和开启方向逐樘配置。',
      'Hinged, floor-spring, sensor and folding doors, set out opening by opening with sizes, hardware and swing.'
    ]
  ]
];
// Order of the photograph strip. Numbers with a # are station albums, the rest are single photographs.
const stripOrder = [
  'arch',
  'fins',
  'partition',
  'column',
  'lattice',
  47,
  46,
  49,
  48,
  '#0',
  'pair',
  'grid',
  '#2',
  'retail',
  '#1',
  'atrium',
  '#3',
  '#4',
  '#5',
  'folding'
];
const stripNotes = {
  arch: ['黑色弧形立柱，玻璃待安装', 'Curved black posts, awaiting glazing'],
  column: ['立柱底部与地面交接处', 'Post bases at floor level'],
  partition: ['方立柱、玻璃夹与通长扶手', 'Square posts, clamps and continuous rail'],
  fins: ['竖向排列，底部折回', 'Vertical fins with curved ends'],
  lattice: ['镂空饰件与格栅间的连接', 'Patterned inserts between fins'],
  47: ['封闭式客服亭，不锈钢台面与围板', 'Enclosed booth with stainless steel counter and panels'],
  46: ['紧急疏散用，不锈钢框双扇玻璃门', 'Emergency exit, double glazed leaves in stainless steel'],
  49: ['槽形与盒形截面，成批码放', 'Channel and box sections, stacked in batches'],
  48: ['方形钢板三边开长圆孔，整托码放', 'Square plates with slots on three sides, on a pallet']
};
// Portrait originals need a different centre when a wide card crops them.
const focus = {
  47: '50% 26%',
  pair: '50% 42%',
  atrium: '50% 40%',
  48: '50% 62%',
  49: '50% 48%',
  arch: '50% 23%',
  column: '50% 78%',
  partition: '50% 51%',
  fins: '50% 56%',
  lattice: '50% 44%'
};
function installGallery({ byId, all, make, t, add, notify, product, openProduct, show }) {
  const gallery = byId('gallery');
  const albums = stationPhotos.albums;
  const shots = [buildings, fabrication, ...albums, entrances, screens].flatMap(album =>
    album.shots.map(([file, box, id, zh, en]) => ({
      file,
      box,
      id,
      title: () => t(zh, en),
      album
    }))
  );
  const banner = byId('hero-copy');
  const slides = heroSlides.map(([file, ...copy]) => ({ ...shots.find(p => p.file === file), copy }));
  let heroIndex = 0,
    paintedHero = 0,
    heroRequest = 0,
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
  const illustrations = new Set(['fins', 'lattice', 11, 39]);
  const detailSource = p =>
    illustrations.has(p.file)
      ? stationPhotos.views?.[p.file] || prefix + 'assets/views/' + p.file + '.webp'
      : source(p);
  // Initial gallery frames, in original pixels. Original files remain available.
  const frames = {
    partition: '100 28 1030 875',
    column: '44 46 1188 888',
    17: '145 80 1110 740',
    22: '225 170 1020 680',
    27: '244 173 1020 770',
    28: '345 48 750 900',
    30: '204 87 1050 830',
    37: '220 128 1080 660',
    36: '190 65 1150 850',
    6: '255 44 1160 906'
  };
  function loadPreview(img) {
    if (!img.dataset.preview) return;
    if (img.dataset.responsive) {
      img.sizes = 'auto, 360px';
      img.srcset = img.dataset.responsive;
      delete img.dataset.responsive;
    }
    img.src = img.dataset.preview;
    delete img.dataset.preview;
  }
  const firstFrame = byId('hero-frame').firstElementChild;
  const nearViewport =
    'IntersectionObserver' in window && !stationPhotos.files
      ? new IntersectionObserver(
          entries => {
            for (const { target, isIntersecting } of entries) {
              if (!isIntersecting) continue;
              nearViewport.unobserve(target);
              loadPreview(target);
            }
          },
          // Preload adjoining slides horizontally without adding 480px to the page's vertical margin.
          { rootMargin: '320px', scrollMargin: '0px 480px' }
        )
      : null;
  // The portable edition embeds its images. On the web, defer covers and
  // select a suitable source for the rendered width and device pixel ratio.
  function preview(p, { thumbnail = false, hero = false, cover = false, full = false } = {}) {
    const img = make('img');
    [img.width, img.height] = stationPhotos.images[p.file];
    img.alt = '';
    if (focus[p.file]) img.style.objectPosition = focus[p.file];
    img.decoding = 'async';
    if (!hero) img.loading = 'lazy';
    const original = detailSource(p);
    if (hero && !stationPhotos.files && !full && matchMedia('(max-width: 1120px)').matches) {
      img.src = prefix + 'assets/previews/' + p.file + '-guide.webp';
    } else if (stationPhotos.files || hero) {
      img.src = original;
    } else {
      img.onerror = () => {
        img.onerror = null;
        img.removeAttribute('srcset');
        img.src = source(p);
      };
      const size = full
        ? original
        : prefix + 'assets/previews/' + p.file + (thumbnail ? '-small' : '') + '.webp';
      img.dataset.preview = size;
      if (!full && !thumbnail && p.file !== 'canopy') {
        const pixels = illustrations.has(p.file) ? (typeof p.file === 'number' ? 1536 : 1086) : img.width;
        img.dataset.responsive = size + ' 640w, ' + original + ' ' + pixels + 'w';
      }
      if (cover && nearViewport) nearViewport.observe(img);
      else loadPreview(img);
    }
    return img;
  }
  function picture(p, original) {
    const ns = 'http://www.w3.org/2000/svg',
      svg = document.createElementNS(ns, 'svg');
    const [w, h] = stationPhotos.images[p.file];
    const img = document.createElementNS(ns, 'image');
    img.setAttribute('href', original ? source(p) : detailSource(p));
    if (!original && illustrations.has(p.file)) {
      img.addEventListener('error', () => img.setAttribute('href', source(p)), { once: true });
    }
    img.setAttribute('width', w);
    img.setAttribute('height', h);
    svg.setAttribute('viewBox', p.box);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', p.title());
    const [, , width, height] = p.box.split(' ').map(Number);
    svg.style.aspectRatio = width + '/' + height;
    svg.style.width = 'min(100%, calc(var(--photo-height) * ' + width / height + '))';
    svg.append(img);
    return svg;
  }
  async function showHero(shift = 0) {
    const previous = heroIndex;
    heroIndex = (heroIndex + shift + slides.length) % slides.length;
    const slide = slides[heroIndex],
      frame = byId('hero-frame');
    banner.querySelector('h1').textContent = t(...slide.copy[0]);
    banner.querySelector('p').textContent = t(...slide.copy[1]);
    byId('hero-caption').textContent = slide.title();
    all('#slide-steps button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === heroIndex)));
    if (previous === heroIndex) return;
    // Keep the old photograph in place until the next one can be painted.
    const target = heroIndex,
      request = ++heroRequest;
    if (target === paintedHero) return;
    let next = target === 0 ? firstFrame : preview(slide, { hero: true });
    const photo = next.tagName === 'IMG' ? next : next.querySelector('img');
    try {
      await photo.decode();
    } catch {
      if (request !== heroRequest) return;
      // A preview may be unavailable while a deployment propagates. Try the
      // original once, then return to the last complete slide and its caption.
      try {
        if (photo.getAttribute('src') === source(slide)) throw Error('photo');
        next = preview(slide, { hero: true, full: true });
        await next.decode();
      } catch {
        if (request !== heroRequest) return;
        heroIndex = paintedHero;
        showHero();
        rotate(false);
        rotation.stopped = true;
        notify(t('图片暂时无法载入，请稍后重试。', 'Could not load the image. Try again later.'));
        return;
      }
    }
    if (request !== heroRequest) return;
    paintedHero = target;
    if (frame.lastElementChild !== next) {
      frame.append(next);
      while (frame.childElementCount > 2) frame.firstElementChild.remove();
    }
  }
  // The banner advances by itself only on wide screens, and never against a
  // reduced motion setting. Any use of its controls hands it to the visitor.
  const rotation = { timer: 0, on: false, stopped: false };
  function rotate(on) {
    clearInterval(rotation.timer);
    rotation.on = on;
    banner.setAttribute('aria-live', on ? 'off' : 'polite');
    const button = byId('hero-pause');
    button.querySelector('use').setAttribute('href', on ? '#pause' : '#play');
    button.setAttribute('aria-label', on ? t('暂停自动切换', 'Pause slides') : t('自动切换', 'Play slides'));
    if (on)
      rotation.timer = setInterval(() => {
        const hero = byId('hero'),
          active = document.activeElement;
        // Focus on the play button itself must not hold the slides it just started.
        const busy = hero.matches(':hover') || (hero.contains(active) && active !== button);
        if (
          !document.hidden &&
          !busy &&
          !document.querySelector('dialog[open]') &&
          scrollY < hero.offsetHeight / 2
        )
          showHero(1);
      }, 6500);
  }
  function step(shift) {
    rotation.stopped = true;
    rotate(false);
    showHero(shift);
  }
  const roomy = matchMedia('(min-width: 941px)');
  function allowRotation() {
    const allowed = roomy.matches && !reduced.matches;
    byId('hero-pause').hidden = !allowed;
    rotate(allowed && !rotation.stopped);
  }
  roomy.addEventListener('change', allowRotation);
  reduced.addEventListener('change', allowRotation);
  byId('hero-pause').onclick = () => {
    rotation.stopped = rotation.on;
    rotate(!rotation.on);
  };
  byId('hero-photo').onclick = () =>
    open(shots, shots.indexOf(shots.find(p => p.file === slides[heroIndex].file)));
  // Paper copies always carry the main heading, whichever slide is showing.
  window.addEventListener('beforeprint', () => {
    banner.querySelector('h1').textContent = t(...slides[0].copy[0]);
    banner.querySelector('p').textContent = t(...slides[0].copy[1]);
  });
  window.addEventListener('afterprint', () => showHero());
  function showPhoto(shift = 0, original = false) {
    current = (current + shift + set.length) % set.length;
    const shot = set[current];
    const p = original || !frames[shot.file] ? shot : { ...shot, box: frames[shot.file] };
    const swap = byId('photo-version');
    const enhanced = illustrations.has(p.file);
    swap.hidden = !enhanced && !frames[p.file];
    swap.textContent = original
      ? enhanced
        ? t('查看示意图', 'Detail view')
        : t('查看局部', 'Closer view')
      : t('查看原片', 'Original');
    swap.onclick = () => showPhoto(0, !original);
    byId('gallery-title').textContent =
      t(...p.album.title) + (enhanced && !original ? t(' · 示意图', ' · Detail') : '');
    byId('number').textContent = current + 1 + ' / ' + set.length;
    const svg = picture(p, original);
    byId('picture').replaceChildren(svg);
    magnify(svg, p);
    byId('shot-title').textContent = p.title();
    byId('shot-note').textContent =
      p.file === 'arch'
        ? t('黑色弧形立柱已就位，玻璃待安装。', 'Black curved posts in place, awaiting glazing.')
        : p.example
          ? t('应用示意，规格以图纸为准。', 'Application example. See drawings for specifications.')
          : t('询价参数　', 'Specify ') + product(p.id).prompt();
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
    const track = byId('albums'),
      kept = track.scrollLeft;
    for (const img of all('img', track)) nearViewport?.unobserve(img);
    const card = (cls, photo, kind, title, note, action) => {
      const node = make('button', undefined, 'case ' + cls),
        words = make('span', undefined, 'case-copy');
      node.type = 'button';
      node.setAttribute('aria-haspopup', 'dialog');
      const frame = make('span', undefined, 'shot');
      frame.append(preview(photo, { cover: true }));
      words.append(make('small', kind), make('strong', title), make('span', note));
      node.append(frame, words);
      node.onclick = action;
      return node;
    };
    track.replaceChildren(
      ...stripOrder.map(key => {
        if (typeof key === 'string' && key[0] === '#') {
          const album = albums[key.slice(1)],
            items = shots.filter(p => p.album === album);
          return card(
            'album',
            items[0],
            t('车站设施', 'Station'),
            t(...album.title),
            t(...album.note) + t('，' + items.length + ' 张', ' · ' + items.length + ' photos'),
            () => open(items)
          );
        }
        const p = shots.find(shot => shot.file === key),
          set = shots.filter(other => other.album === p.album);
        const kind =
          p.album === entrances || p.album === screens
            ? p.album.title
            : p.album === fabrication
              ? ['钣金加工', 'Sheet metal']
              : p.album !== buildings
                ? ['车站设施', 'Station']
                : p.id === 'R1'
                  ? ['玻璃护栏', 'Railings']
                  : ['建筑门窗', 'Doors'];
        const note = stripNotes[key] ? t(...stripNotes[key]) : product(p.id).name();
        return card('single', p, t(...kind), p.title(), note, () => open(set, set.indexOf(p)));
      })
    );
    track.scrollLeft = kept;
    edges();
  }
  function edges() {
    const track = byId('albums');
    byId('cases-prev').setAttribute('aria-disabled', String(track.scrollLeft < 4));
    byId('cases-next').setAttribute(
      'aria-disabled',
      String(track.scrollLeft + track.clientWidth > track.scrollWidth - 4)
    );
  }
  const browse = direction => () => {
    const track = byId('albums');
    track.scrollBy({
      left: direction * track.clientWidth,
      behavior: reduced.matches ? 'instant' : 'smooth'
    });
  };
  byId('cases-prev').onclick = browse(-1);
  byId('cases-next').onclick = browse(1);
  byId('albums').addEventListener('scroll', edges, { passive: true });
  window.addEventListener('resize', edges);
  function drawControls() {
    byId('slide-steps').replaceChildren(
      ...slides.map((p, i) => {
        const button = make('button');
        button.type = 'button';
        button.setAttribute('aria-label', t('切换至', 'Show ') + t(...p.copy[0]));
        button.onclick = () => step(i - heroIndex);
        return button;
      })
    );
  }
  // Bring a card fully into view when it is reached with the keyboard.
  for (const strip of [byId('albums'), document.querySelector('.systems'), byId('scene-tabs')])
    strip.addEventListener('focusin', e => {
      if (e.target.matches(':focus-visible'))
        e.target.scrollIntoView({ block: 'nearest', inline: strip.id === 'albums' ? 'start' : 'nearest' });
    });
  byId('all-photos').onclick = () => open(shots);
  byId('hero-prev').onclick = () => step(-1);
  byId('hero-next').onclick = () => step(1);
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
  controls(byId('hero'), step);
  allowRotation();
  return {
    total: shots.length,
    refresh() {
      drawControls();
      showHero();
      rotate(rotation.on);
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
    shotFor: file => shots.find(p => p.file === file),
    shotsFor: id => shots.filter(p => p.id === id)
  };
}

;
// Keep the array valid JSON. The offline app and search-friendly pages share this catalogue.
const productData = [
  {
    "id": "R1",
    "types": [["立柱夹持式","Post and clamp"],["侧装式","Side-mounted"],["底槽式","Base channel"]],
    "group": "rail",
    "unit": "m",
    "label": ["不锈钢玻璃栏杆","Glass and stainless steel railings"],
    "aliases": ["玻璃护栏","不锈钢玻璃护栏","玻璃栏板","玻璃围栏","glass railings","glass balustrade","glass guardrail"],
    "hint": ["总长、栏杆高度、玻璃规格与固定方式","Length, height, glazing specification and fixing method"],
    "what": ["由不锈钢立柱、扶手及玻璃栏板组成。","Stainless steel posts and rails frame the glass panels."],
    "use": ["站厅分区、楼梯侧边、中庭临空处","Concourse partitions, stair edges and atrium openings"],
    "tip": ["分段标注栏高、转角、柱距及端部节点。","Indicate heights, corners, post spacing and terminations."],
    "std": ["guard","laminated"]
  },
  {
    "id": "R2",
    "types": [["单层扶手","Single rail"],["双层扶手","Two levels"],["带盲文标识","Tactile markers"]],
    "group": "rail",
    "unit": "m",
    "label": ["无障碍与盲文扶手","Accessible and tactile handrails"],
    "aliases": ["盲文栏杆","无障碍扶手","braille handrail","accessible rail"],
    "hint": ["管径、长度、转角、盲文内容与图号","Diameter, length, bends, tactile text and drawing number"],
    "what": ["连续扶手可配盲文标识，提示楼层与方向。","Continuous handrails can carry tactile floor and direction markers."],
    "use": ["坡道、楼梯两侧、车站出入口通道","Ramps, both sides of stairs and station approaches"],
    "tip": ["标明起止点、转角及端部水平延伸长度。","Mark bends, endpoints and horizontal extensions."],
    "std": ["handrail","ramp"]
  },
  {
    "id": "R3",
    "types": [["开放式服务台","Open counter"],["封闭式客服亭","Enclosed booth"],["高低双台面","Split-level counter"]],
    "group": "desk",
    "unit": "set",
    "label": ["智慧客服中心","Station service counter"],
    "aliases": ["站务服务台","客服台","咨询台","票亭","客服亭","station kiosk","ticket counter","ticket booth"],
    "hint": ["平面图、台面尺寸、设备接口与安装范围","Layout, counter dimensions, interfaces and installation scope"],
    "what": ["站务服务台集成票务、问讯及信息显示设备。","The counter integrates ticketing, enquiries and passenger displays."],
    "use": ["站厅客服、问讯处、游客中心","Concourse service desks, help points and visitor centres"],
    "tip": ["按设备清单复核开孔、布线及检修空间。","Check cut-outs, cable routes and service clearances against the equipment list."],
    "std": ["desk"]
  },
  {
    "id": "R4",
    "types": [["单扇门","Single leaf"],["双扇门","Double leaf"],["门套包边","Door surround"]],
    "group": "door",
    "unit": "set",
    "label": ["不锈钢门窗及门套","Stainless steel doors, windows and surrounds"],
    "hint": ["洞口尺寸、饰面、开启方向与五金","Opening dimensions, finish, handing and hardware"],
    "what": ["不锈钢门窗及门套用于洞口围护与饰面收口。","Stainless frames and surrounds finish the edges of openings."],
    "use": ["公共卫生间、设备间、站厅通道","Public washrooms, plant rooms and concourse passages"],
    "tip": ["分点实测洞口宽高，复核对角线及墙厚。","Measure the opening at several points. Check diagonals and wall thickness."],
    "std": ["door"]
  },
  {
    "id": "R5",
    "types": [["出入口立柱","Entrance posts"],["雨棚框架","Canopy frame"],["门洞包边","Opening trim"]],
    "group": "door",
    "unit": "set",
    "label": ["出入口金属构件","Entrance metalwork"],
    "hint": ["节点图、截面、连接方式与饰面","Detail drawing, section, connections and finish"],
    "what": ["用于出入口框架、包边及饰面衔接。","Metal sections frame entrances and finish adjoining surfaces."],
    "use": ["雨棚、门斗、出入口顶棚与侧墙","Canopies, vestibules and entrance walls"],
    "tip": ["复核构件截面、连接节点及排水方向。","Confirm profiles, connection details and drainage direction."]
  },
  {
    "id": "R6",
    "types": [["固定式","Fixed"],["移动式","Portable"],["组合式","Modular"]],
    "group": "barrier",
    "unit": "set",
    "label": ["分流隔离栏","Queue barriers"],
    "hint": ["固定或移动、长度、高度与底座","Fixed or portable, length, height and base type"],
    "what": ["固定式或移动式栏杆用于客流分隔与导向。","Fixed or portable barriers separate and direct passenger flows."],
    "use": ["进出站排队、活动现场、临时封闭","Station queues, events and temporary closures"],
    "tip": ["标明分段长度、开口位置及底座形式。","Specify run lengths, openings and base type."]
  },
  {
    "id": "R7",
    "types": [["单带式","Single belt"],["双带式","Double belt"],["壁挂式","Wall-mounted"]],
    "group": "barrier",
    "unit": "set",
    "label": ["伸缩带栏杆","Retractable belt barriers"],
    "hint": ["立柱数量、带长、颜色与文字","Post count, belt length, colour and lettering"],
    "what": ["可伸缩织带连接立柱，便于调整排队动线。","Retractable belts link posts to form adjustable queues."],
    "use": ["安检、售票、服务台前的排队区","Security, ticketing and service desk queues"],
    "tip": ["按排队平面图核定立柱数量与带长。","Use the queue plan to determine post count and belt lengths."]
  },
  {
    "id": "R8",
    "types": [["单座","Single seat"],["连排座椅","Linked seats"],["长凳","Bench"]],
    "group": "amenity",
    "unit": "set",
    "label": ["站台座椅","Platform benches"],
    "hint": ["长度、座面材质、支座与固定方式","Length, seat material, supports and fixings"],
    "what": ["公共候车座椅由座面、支座及固定件组成。","Waiting-area seating comprises seats, supports and fixings."],
    "use": ["站台、站厅、候诊与等候区","Platforms, concourses and waiting areas"],
    "tip": ["核对座椅总长、支座间距及安装基层。","Check overall length, support spacing and mounting surface."]
  },
  {
    "id": "R9",
    "types": [["独立箱体","Freestanding"],["嵌入式","Recessed"]],
    "group": "amenity",
    "unit": "pc",
    "label": ["单程票回收箱","Ticket return boxes"],
    "hint": ["尺寸、开口、锁具与标识","Size, opening, lock and signage"],
    "what": ["箱体设投票口及可取出的票卡收集容器。","A return slot feeds a removable ticket receptacle."],
    "use": ["闸机出口附近、站厅服务区","Near exit gates and concourse service points"],
    "tip": ["按票卡实样复核投入口及取票空间。","Check the slot and collection access against a sample ticket."]
  },
  {
    "id": "R10",
    "types": [["双分类","Two streams"],["多分类","Multiple streams"]],
    "group": "amenity",
    "unit": "set",
    "label": ["分类回收箱","Recycling bins"],
    "hint": ["容量、分类数量、饰面和使用环境","Capacity, compartments, finish and environment"],
    "what": ["分格箱体配独立内桶及分类标识。","Separate liners and labels identify each waste stream."],
    "use": ["站厅、站台、园区与商业公共区","Concourses, platforms, campuses and retail areas"],
    "tip": ["确认分类数量、单桶容量及标识要求。","Confirm the number, capacity and labels of each compartment."]
  },
  {
    "id": "R11",
    "types": [["平开门柜","Hinged doors"],["推拉门柜","Sliding doors"]],
    "group": "floor",
    "unit": "set",
    "label": ["防汛备品柜","Flood equipment cabinets"],
    "hint": ["柜体尺寸、存放内容、开启方式与标识","Dimensions, stored items, opening style and signage"],
    "what": ["集中存放防洪挡板、沙袋及配套工具。","Stores flood panels, sandbags and tools together."],
    "use": ["车站出入口、地下通道口","Station entrances and underpass openings"],
    "tip": ["按备品尺寸及重量核定柜体和隔板布置。","Size the cabinet and shelves for the stored equipment."]
  },
  {
    "id": "R12",
    "types": [["预埋槽","Recessed channel"],["整块盖板","One-piece cover"],["分块盖板","Segmented cover"]],
    "group": "floor",
    "unit": "set",
    "label": ["地面嵌槽与检修盖板","Floor channels and access covers"],
    "hint": ["预留尺寸、盖板构造与地面交接图","Recess dimensions, cover build-up and floor detail"],
    "what": ["嵌槽、边框与可拆盖板衔接地面铺装。","Recessed frames and removable covers integrate with the floor finish."],
    "use": ["检修口、管线井、可拆立柱的地面底座","Access pits, service shafts and sockets for removable posts"],
    "tip": ["复核预留洞口、饰面厚度及完成面标高。","Check recess size, finish thickness and finished floor level."]
  },
  {
    "id": "R13",
    "types": [["竖杆式","Vertical bars"],["横杆式","Horizontal rails"],["网板式","Mesh infill"]],
    "group": "rail",
    "unit": "m",
    "label": ["不锈钢护栏","Stainless steel guardrails"],
    "hint": ["总长、高度、立柱间距、材质与固定方式","Length, height, post spacing, grade and fixings"],
    "what": ["立柱与金属杆件组成防护栏体。","Posts and metal infill form the guard assembly."],
    "use": ["阳台、连廊、厂区通道、屋面","Balconies, walkways, plant access routes and roofs"],
    "tip": ["复核栏高、柱距、转角及安装环境。","Check height, post spacing, corners and exposure conditions."],
    "std": ["guard"]
  },
  {
    "id": "R14",
    "types": [["靠墙式","Wall-mounted"],["立柱式","Post-mounted"],["转角连续式","Continuous return"]],
    "group": "rail",
    "unit": "m",
    "label": ["不锈钢楼梯扶手","Stainless steel stair handrails"],
    "hint": ["总长、截面、转角与墙面连接方式","Length, section, returns and wall connections"],
    "what": ["沿楼梯坡度设置，可固定于墙面或栏杆。","The handrail follows the stair pitch and mounts to a wall or guard."],
    "use": ["疏散楼梯、办公楼梯、住宅公共楼梯","Exit stairs, office stairs and shared residential stairs"],
    "tip": ["实测梯段斜长，注明安装基层及转角做法。","Measure sloping lengths and specify the fixing surface and returns."],
    "std": ["handrail","stairwall"]
  },
  {
    "id": "D1",
    "types": [["单扇","Single leaf"],["双扇","Double leaf"],["子母门","Unequal leaves"]],
    "group": "door",
    "unit": "set",
    "label": ["平开门","Hinged doors"],
    "hint": ["洞口宽高、单扇或双扇、开启方向与五金","Opening size, leaf count, door swing and hardware"],
    "what": ["门扇沿侧边铰链轴线转动。","The leaf pivots on side-mounted hinges."],
    "use": ["办公室、设备间、楼梯间","Offices, plant rooms and stairwells"],
    "tip": ["在平面图中标明铰链侧及开启方向。","Mark hinge position and swing direction on plan."],
    "std": ["door"]
  },
  {
    "id": "D2",
    "types": [["单扇玻璃门","Single glass door"],["双扇玻璃门","Double glass doors"],["带侧亮","With sidelights"]],
    "group": "door",
    "unit": "set",
    "label": ["地弹门","Floor-spring doors"],
    "hint": ["洞口宽高、门扇材质与重量、地弹簧要求","Opening size, door material, leaf weight and floor spring"],
    "what": ["地弹簧控制门扇转动与回位。","A floor spring controls door movement and closing."],
    "use": ["商业入口、写字楼大堂","Shopfronts and office lobbies"],
    "tip": ["核对地弹簧预留深度及地下管线位置。","Check floor spring recess depth and concealed services."],
    "std": ["door"]
  },
  {
    "id": "D3",
    "types": [["单向平移","Single slide"],["双向对开","Bi-parting"],["套叠平移","Telescopic"]],
    "group": "door",
    "unit": "set",
    "label": ["感应门","Automatic sensor doors"],
    "aliases": ["自动门","自动感应门","automatic door","sliding doors"],
    "hint": ["通行净宽、开启方式、感应范围与电源接口","Clear width, operation, sensor range and power connection"],
    "what": ["感应装置触发门机，控制门扇自动启闭。","Sensors activate the operator to open and close the door."],
    "use": ["写字楼、医院、商场主入口","Main entrances of offices, hospitals and malls"],
    "tip": ["分别标注洞口宽度、通行净宽及门扇行程。","Specify opening width, clear passage and leaf travel separately."],
    "std": ["autodoor"]
  },
  {
    "id": "R15",
    "types": [["平移式","Sliding"],["平开式","Swing"]],
    "group": "door",
    "unit": "set",
    "label": ["无障碍卫生间电动门","Powered accessible toilet doors"],
    "hint": ["门洞、通行净宽、控制方式与现场接口","Opening, clear width, controls and site connections"],
    "what": ["电动门机配合无障碍控制装置和门锁。","A powered door with accessible controls and locking hardware."],
    "use": ["车站、商场和办公楼的无障碍卫生间","Accessible washrooms in stations, malls and offices"],
    "tip": ["核对按钮高度、电源位置及应急开启要求。","Check control heights, power location and emergency opening requirements."],
    "std": ["door"]
  },
  {
    "id": "R16",
    "types": [["单扇平开","Single swing"],["单扇平移","Single sliding"]],
    "group": "door",
    "unit": "set",
    "label": ["蜂窝铝板无障碍卫生间门","Accessible toilet doors with honeycomb panels"],
    "hint": ["洞口、板厚、饰面与启闭要求","Opening, panel thickness, finish and operation"],
    "what": ["铝蜂窝芯复合门板，适用于大尺寸门扇。","An aluminium honeycomb core forms a lightweight door panel."],
    "use": ["无障碍卫生间、宽幅隔断门","Accessible washrooms and wide partition doors"],
    "tip": ["按五金定位图确认门扇内部加强位置。","Locate reinforcement using the hardware layout."],
    "std": ["door"]
  },
  {
    "id": "R17",
    "types": [["单扇","Single leaf"],["双扇","Double leaf"]],
    "group": "door",
    "unit": "set",
    "label": ["不锈钢逃生门","Stainless steel emergency exit doors"],
    "aliases": ["紧急疏散门","安全出口门","应急门","evacuation door"],
    "hint": ["洞口净尺寸、开启方向、五金配置与设计图号","Opening, door swing, hardware and drawing number"],
    "what": ["用于疏散通道，配套五金按消防设计选定。","Egress doors use hardware specified in the fire safety design."],
    "use": ["车站出入口、公共建筑疏散口","Station entrances and public building exits"],
    "tip": ["按疏散图核对净宽、开启方向和五金配置。","Verify clear width, swing and hardware against the egress drawings."]
  },
  {
    "id": "R18",
    "types": [["单块插板","Single panel"],["分段组合","Segmented panels"]],
    "group": "floor",
    "unit": "set",
    "label": ["防洪挡板","Flood barriers"],
    "hint": ["净宽、设计挡水高度、安装基面与存放位置","Clear width, design height, substrate and storage location"],
    "what": ["可拆挡板与侧槽、密封件组成挡水系统。","Removable panels fit into side channels with perimeter seals."],
    "use": ["地铁出入口、地下车库坡道口","Metro entrances and car park ramps"],
    "tip": ["核对设计挡水高度、洞口净宽和地面标高。","Check design flood height, clear opening and floor levels."]
  },
  {
    "id": "R19",
    "types": [["直线段","Straight run"],["转角段","Corner"],["带盖板","With grating"]],
    "group": "floor",
    "unit": "m",
    "label": ["不锈钢截水沟","Stainless steel drainage channels"],
    "hint": ["总长、断面尺寸、开口宽度与地面衔接","Length, section size, slot width and floor junction"],
    "what": ["线性沟体收集地表水并接入排水系统。","A linear channel intercepts surface water and directs it to an outlet."],
    "use": ["出入口门槛外、清洗区、坡道下端","Outside thresholds, wash-down areas and ramp ends"],
    "tip": ["标明沟宽、沟深、坡向及排水口位置。","Specify channel width, depth, fall and outlet location."]
  },
  {
    "id": "R20",
    "types": [["弧形立柱配玻璃","Curved posts with glazing"],["顶棚及侧面玻璃","Roof and side glazing"],["仅金属骨架","Frame only"]],
    "group": "canopy",
    "unit": "set",
    "label": ["地铁出入口弧形玻璃罩棚","Arched glass canopy for metro entrances"],
    "aliases": ["黑立柱加玻璃","黑色立柱","弧形立柱","弧形雨棚","玻璃雨篷","地铁站口","进站口","站口玻璃棚","弯立柱","黑立柱玻璃","curved posts","station entrance canopy","arched frame","canopy glazing"],
    "hint": ["洞口尺寸、立柱弧线、玻璃分格与饰面","Opening dimensions, post profile, glazing layout and finish"],
    "what": ["黑色弧形立柱已就位，罩棚玻璃待安装。","The curved black posts are in place. Canopy glazing is pending."],
    "use": ["地铁站口、地下通道出入口","Metro entrances and underpasses"],
    "tip": ["复核立柱弧线、轴距及玻璃分格。","Confirm post curvature, centres and glazing divisions."]
  },
  {
    "id": "R21",
    "types": [["直线分隔","Straight run"],["转角分隔","Corner return"],["靠墙端部","Wall termination"]],
    "group": "barrier",
    "unit": "m",
    "label": ["站厅玻璃分隔栏","Station concourse glass dividers"],
    "aliases": ["玻璃分隔栏杆","站厅隔离栏","站内玻璃隔断","站厅玻璃栏杆","玻璃分流栏杆","concourse divider","station glass barrier"],
    "hint": ["分段长度、栏高、分格与端部做法","Run lengths, height, panel divisions and end details"],
    "what": ["透明栏板分隔站厅通道，保持视线通透。","Glazed panels separate concourse routes while preserving sightlines."],
    "use": ["站厅通道、进出站分区、安检区","Station concourses and screening areas"],
    "tip": ["分段标注栏高、转角和通行净宽。","Mark heights, corners and clear passage widths by section."]
  },
  {
    "id": "C1",
    "types": [["连接件","Connectors"],["支架","Brackets"],["异形构件","Custom profiles"]],
    "group": "custom",
    "unit": "pc",
    "label": ["定制不锈钢构件","Custom stainless steel components"],
    "hint": ["构件用途、图号、材质、尺寸与表面处理","Use, drawing, material, dimensions and finish"],
    "what": ["按深化图加工非标不锈钢构件。","Custom stainless steel components are fabricated to shop drawings."],
    "use": ["设备支架、包边、异形收口","Equipment brackets, trims and special closures"],
    "tip": ["注明图号、基准尺寸、公差及安装接口。","Specify drawing number, reference dimensions, tolerances and interfaces."]
  },
  {
    "id": "D4",
    "types": [["单侧收拢","One-sided stack"],["双侧收拢","Two-sided stack"]],
    "group": "door",
    "unit": "set",
    "label": ["折叠玻璃门","Folding glass doors"],
    "hint": ["净开口、折叠方向、门扇数量与轨道位置","Clear opening, folding direction, panel count and track position"],
    "what": ["多扇玻璃门沿轨道折叠收拢。","Glazed leaves fold into a stack along a track."],
    "use": ["餐饮外摆、展厅、会议室隔断","Cafe fronts, showrooms and meeting room partitions"],
    "tip": ["核对收拢尺寸、轨道位置及开启净宽。","Check stack size, track location and clear opening."]
  },
  {
    "id": "D5",
    "types": [["格栅分格","Divided lights"],["整片玻璃","Single pane"],["带固定侧窗","With side panels"]],
    "group": "door",
    "unit": "set",
    "label": ["金属框玻璃门组","Metal-framed glass doors"],
    "hint": ["门扇分格、开启形式、玻璃与框料规格","Door divisions, opening type, glazing and frame material"],
    "what": ["金属框玻璃门可与固定侧窗、上亮组合。","Framed glass doors can incorporate sidelights and transoms."],
    "use": ["商铺、办公入口、室内隔断","Shops, office entrances and interior partitions"],
    "tip": ["按立面图区分固定扇、活动扇及开启方向。","Identify fixed panels, operable leaves and swing directions."],
    "std": ["door","laminated"]
  },
  {
    "id": "C2",
    "types": [["折弯件","Bent profiles"],["开孔板","Punched plates"],["盒形件","Box sections"]],
    "group": "custom",
    "unit": "pc",
    "label": ["钣金加工件","Formed sheet metal"],
    "hint": ["展开图、材质、板厚、孔位与折弯尺寸","Flat pattern, grade, thickness, holes and bends"],
    "what": ["板材经切割、冲孔、折弯形成定制构件。","Cutting, punching and bending shape the sheet metal parts."],
    "use": ["机箱、支架、装饰盖板","Enclosures, brackets and decorative covers"],
    "tip": ["标明板厚、折弯半径及内外尺寸基准。","Specify thickness, bend radii and inside or outside dimensions."]
  },
  {
    "id": "C3",
    "types": [["独立展柜","Freestanding"],["靠墙展柜","Wall display"],["岛式展柜","Island display"]],
    "group": "custom",
    "unit": "set",
    "label": ["定制展柜","Custom display cabinets"],
    "hint": ["陈列物品、外形尺寸、材质、灯光与安装条件","Display items, overall size, materials, lighting and installation"],
    "what": ["按展品及场地尺寸定制柜体与陈列结构。","Display cases are sized for the exhibits and available space."],
    "use": ["商场专柜、展厅、企业陈列","Retail counters, showrooms and company displays"],
    "tip": ["核对展品尺寸、重量、展示面及设备接口。","Check exhibit size, weight, viewing sides and equipment connections."]
  },
  {
    "id": "C4",
    "types": [["竖向格栅","Vertical fins"],["镂空纹样","Pierced inserts"],["弧形收边","Curved returns"]],
    "group": "decor",
    "unit": "m²",
    "label": ["镂空金属装饰格栅","Decorative metal screens with pierced motifs"],
    "aliases": ["装饰格栅","铜色格栅","镂空装饰","金属屏风","花格","回纹","弧形收边","竖向格栅","decorative grille","bronze tone","patterned screen","ornamental metal fins"],
    "hint": ["立面尺寸、格栅间距、纹样与色板","Elevation, fin spacing, pattern and finish sample"],
    "what": ["铜色竖向格栅搭配镂空回纹饰件。","Bronze-tone fins frame pierced geometric inserts."],
    "use": ["入口立面、大堂背景墙、室内隔屏","Entrances, lobby walls and interior screens"],
    "tip": ["复核格栅间距、回弯半径及收口尺寸。","Check fin spacing, return radii and edge dimensions."]
  },
  {
    "id": "M1",
    "types": [["埋件板","Embed plates"],["连接板","Connection plates"],["支座板","Bearing plates"]],
    "group": "steel",
    "unit": "t",
    "label": ["热镀锌钢板加工件","Hot-dip galvanized plates"],
    "hint": ["板厚、孔位、折弯和热浸锌要求","Plate thickness, holes, bends and galvanizing requirements"],
    "what": ["钢板成形后热浸镀锌，形成防护层。","Formed steel plates receive a hot-dip zinc coating."],
    "use": ["幕墙埋件、连接板、支座","Embedded plates, connection plates and brackets for façades"],
    "tip": ["镀锌前复核孔位、板厚及折弯尺寸。","Check holes, plate thickness and bends before galvanizing."],
    "std": ["tender"]
  },
  {
    "id": "M2",
    "types": [["方形截面","Square section"],["矩形截面","Rectangular section"]],
    "group": "steel",
    "unit": "t",
    "label": ["钢矩管","Rectangular steel tubes"],
    "hint": ["截面尺寸、壁厚、钢级和表面处理","Section size, wall thickness, steel grade and finish"],
    "what": ["方形或矩形截面的空心钢管。","Hollow steel sections with square or rectangular profiles."],
    "use": ["幕墙龙骨、雨棚骨架、支撑框","Façade framing, canopy frames and supports"],
    "tip": ["按截面、壁厚、定尺长度及数量分项统计。","List each section, wall thickness, cut length and quantity."],
    "std": ["tender"]
  },
  {
    "id": "M3",
    "types": [["门窗框料","Window frames"],["幕墙立柱","Mullions"],["幕墙横梁","Transoms"]],
    "group": "aluminium",
    "unit": "t",
    "label": ["建筑铝型材","Architectural aluminium extrusions"],
    "hint": ["断面图号、合金牌号、T5 或 T6 状态和表面处理","Section drawing, alloy, T5 or T6 temper and finish"],
    "what": ["铝合金挤压型材用于门窗框及幕墙龙骨。","Extruded aluminium profiles form window frames and curtain wall members."],
    "use": ["门窗框、幕墙立柱与横梁","Window frames, mullions and transoms"],
    "tip": ["注明断面图号、合金牌号、热处理状态及饰面。","Specify the section drawing, alloy, temper and finish."],
    "std": ["tender"]
  },
  {
    "id": "M5",
    "types": [["平板","Flat panels"],["折边板","Folded panels"],["弧形板","Curved panels"]],
    "group": "aluminium",
    "unit": "m²",
    "label": ["铝单板","Solid aluminium panels"],
    "hint": ["板厚、折边尺寸、饰面颜色和连接方式","Thickness, returns, colour, finish and fixing method"],
    "what": ["单层铝板经折边、加筋及表面处理成形。","Folded aluminium panels incorporate stiffeners and a specified finish."],
    "use": ["幕墙层间、雨棚、包柱","Spandrels, canopies and column cladding"],
    "tip": ["核定板块尺寸、折边深度、加筋及色号。","Confirm panel size, returns, stiffeners and colour reference."],
    "std": ["tender"]
  },
  {
    "id": "M4",
    "types": [["单片钢化","Monolithic tempered"],["双片钢化夹胶","Two-ply laminated"],["多片钢化夹胶","Multi-ply laminated"]],
    "group": "glass",
    "unit": "m²",
    "label": ["钢化玻璃与钢化夹胶玻璃","Tempered and laminated glass"],
    "hint": ["各片厚度、夹层构造、尺寸、磨边和开孔","Lite thickness, interlayer, dimensions, edgework and holes"],
    "what": ["钢化夹胶玻璃由两片或多片钢化玻璃与中间膜复合而成。","Laminated tempered glass combines two or more tempered panes with an interlayer."],
    "use": ["幕墙、栏板、采光顶、玻璃门","Curtain walls, balustrades, skylights and glass doors"],
    "tip": ["钢化前确认成品尺寸、孔位及缺口。","Confirm finished dimensions, holes and notches before tempering."],
    "std": ["laminated","tender"]
  },
  {
    "id": "M6",
    "types": [["单扇","Single leaf"],["双扇","Double leaf"],["带固定侧窗","With side panels"]],
    "group": "openings",
    "unit": "m²",
    "label": ["铝合金地弹门","Aluminium floor-spring doors"],
    "hint": ["洞口尺寸、门扇重量、地弹簧和五金配置","Opening size, leaf weight, floor spring and hardware"],
    "what": ["铝合金框玻璃门配地弹簧启闭系统。","Aluminium-framed glass doors operate on floor springs."],
    "use": ["办公楼与商业建筑首层入口","Ground-floor entrances of offices and shops"],
    "tip": ["按门扇尺寸、重量和开启角度核对五金。","Match hardware to leaf size, weight and opening angle."],
    "std": ["door","tender"]
  },
  {
    "id": "M7",
    "types": [["固定窗","Fixed window"],["开启扇","Opening sash"],["高位气窗","High-level vent"]],
    "group": "openings",
    "unit": "m²",
    "label": ["成品铝合金气窗与门窗","Aluminium vents, windows and doors"],
    "hint": ["窗型、净尺寸、开启方式、框料和安装范围","Type, clear dimensions, operation, framing and installation scope"],
    "what": ["由框、扇、玻璃和五金预装成套的门窗。","Frames, leaves, glazing and hardware form a preassembled unit."],
    "use": ["幕墙开启扇、独立门窗洞口","Opening lights in façades and separate wall openings"],
    "tip": ["按编号列明洞口尺寸、开启形式及数量。","Schedule opening sizes, operation and quantities by mark."],
    "std": ["tender"]
  }
];

;
'use strict';

// Native dialogs own focus trapping and Escape. A child (e.g. a product photo)
// leaves its parent in place so closing it also restores the scroll position.
function createInterface({ byId, all, make, t }) {
  const stack = [];
  const current = () => stack.findLast(dialog => dialog.open);
  let messageTimer;
  function notify(text) {
    const msg = byId('message');
    const parent = current() || document.body;
    if (msg.parentNode !== parent) parent.append(msg);
    msg.hidden = false;
    msg.textContent = '';
    clearTimeout(messageTimer);
    requestAnimationFrame(() => {
      msg.textContent = text;
    });
    messageTimer = setTimeout(() => {
      msg.hidden = true;
    }, 3800);
  }
  function closeAll() {
    for (const dialog of [...stack].reverse()) if (dialog.open) dialog.close();
  }
  function show(dialog, { replace = false, focus } = {}) {
    if (replace) closeAll();
    if (dialog.open) {
      while (current() && current() !== dialog) current().close();
    } else {
      const previous = stack.indexOf(dialog);
      if (previous >= 0) stack.splice(previous, 1);
      stack.push(dialog);
      dialog.showModal();
    }
    if (focus) focus.focus({ preventScroll: true });
  }
  for (const dialog of all('dialog')) {
    // An online request cannot be dismissed while awaiting a receipt.
    if (dialog.id !== 'checkout') {
      for (const button of all('[data-close]', dialog)) button.onclick = () => dialog.close();
      dialog.addEventListener('click', e => {
        if (e.target !== dialog || e.detail === 0) return;
        const r = dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          dialog.close();
      });
    }
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      const index = stack.indexOf(dialog);
      if (index >= 0) stack.splice(index, 1);
      if (dialog.contains(byId('message'))) byId('message').hidden = true;
    });
  }

  function icon(name) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    node.setAttribute('class', 'ic');
    node.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(node.namespaceURI, 'use');
    use.setAttribute('href', '#' + name);
    node.append(use);
    return node;
  }
  function button(text, cls, action) {
    const node = make('button', text, cls);
    node.type = 'button';
    if (action) node.onclick = action;
    return node;
  }
  async function copyText(text, { source, success, fallback } = {}) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const opener = document.activeElement;
      const area = make('textarea');
      area.value = text;
      area.className = 'visually-hidden';
      area.readOnly = true;
      area.setAttribute('aria-label', t('复制内容', 'Text to copy'));
      (current() || document.body).append(area);
      area.select();
      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch {
        /* Use manual copy below. */
      }
      area.remove();
      opener?.focus({ preventScroll: true });
      if (!copied) {
        if (fallback) fallback();
        else if (source) {
          window.getSelection()?.selectAllChildren(source);
          notify(t('已选中文字，请手动复制。', 'Text selected. Copy it manually.'));
        } else notify(t('复制未成功，请手动选择文字。', 'Select the text to copy it manually.'));
        return false;
      }
    }
    notify(success || t('已复制', 'Copied'));
    return true;
  }
  return { notify, show, icon, button, copyText };
}

function installNavigation({ byId, all }) {
  const nav = byId('navigation');
  const toggle = byId('menu-toggle');
  const links = all('a', nav);
  const sections = links.map(link => [link, byId(link.hash.slice(1))]);
  const compact = matchMedia('(max-width: 58.75em)');
  function menu(open) {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('use').setAttribute('href', open ? '#x' : '#menu');
  }
  const expanded = () => nav.classList.contains('open');
  toggle.onclick = () => menu(!expanded());
  document.addEventListener('click', e => {
    if (expanded() && !toggle.contains(e.target)) menu(false);
  });
  document.addEventListener('focusin', e => {
    if (expanded() && !toggle.contains(e.target) && !nav.contains(e.target)) menu(false);
  });
  document.addEventListener('keydown', e => {
    if (!expanded()) return;
    if (e.key === 'Escape') {
      menu(false);
      toggle.focus();
    }
    if (e.key !== 'Tab') return;
    if (e.target === toggle && !e.shiftKey) {
      e.preventDefault();
      links[0].focus();
    } else if (e.target === links[0] && e.shiftKey) {
      e.preventDefault();
      toggle.focus();
    } else if (e.target === links.at(-1) && !e.shiftKey) {
      menu(false);
      // Continue past the compact header, instead of cycling back into its tools.
      toggle.focus();
    }
  });
  for (const [link, target] of sections) {
    link.addEventListener('click', () => {
      menu(false);
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    });
  }
  let active;
  const mast = document.querySelector('.mast');
  function update() {
    mast.classList.toggle('solid', window.scrollY > 24);
    const last = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
    const edge = mast.offsetHeight + 12;
    const next = last
      ? links.at(-1)
      : sections.findLast(([, section]) => section.getBoundingClientRect().top <= edge)?.[0];
    if (next === active) return;
    for (const link of links) link.removeAttribute('aria-current');
    next?.setAttribute('aria-current', 'location');
    active = next;
  }
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  }
  compact.addEventListener('change', () => menu(false));
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, { passive: true });
  return schedule;
}

;
'use strict';

// The import and tab restore paths accept the same bounded file format.
// Only copy RFQ fields from the allowlist. Checkout details stay in submit.js.
function parseRequestDraft(raw, { limits, maxLines, product, units }) {
  if (typeof raw !== 'string' || raw.length > 500000) throw Error('draft');
  const data = JSON.parse(raw);
  // A single-line input strips newlines. Never display one value but export another.
  const fits = (value, limit, multiline = false) =>
    typeof value === 'string' &&
    value.length <= limit &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value) &&
    (multiline || !/[\r\n]/.test(value));
  if (
    data?.format !== 'lisheng-rfq-1' ||
    !Array.isArray(data.fields) ||
    data.fields.length !== limits.length ||
    !data.fields.every((v, i) => fits(v, limits[i], i === 3)) ||
    !Array.isArray(data.rows) ||
    data.rows.length > maxLines
  )
    throw Error('draft');
  const date = document.createElement('input');
  date.type = 'date';
  date.value = data.fields[2];
  if (date.value !== data.fields[2]) throw Error('date');
  const rows = data.rows.map(row => {
    if (!row || !product(row.id) || !fits(row.spec, 300) || !fits(row.quantity, 16) || !units.has(row.unit))
      throw Error('line');
    const { id, spec, quantity, unit } = row;
    return { id, spec, quantity, unit };
  });
  return { format: 'lisheng-rfq-1', fields: data.fields, rows };
}

function installTabDraft({ byId: $, t, draft, parse, replaceDraft }) {
  const toggle = $('keep-in-tab'),
    status = $('tab-draft-status');
  const key = 'lisheng.rfq.draft.v1';
  const online = location.protocol === 'https:' && document.body.hasAttribute('data-home');
  const labels = {
    active: [
      '本标签页已暂存，可继续浏览选型指南。',
      'Saved in this tab. You can visit a product guide and return.'
    ],
    restored: ['已恢复本标签页的询价清单。', 'Your list has been restored in this tab.'],
    removed: ['已清除本标签页暂存。', 'Saved tab draft removed.'],
    failed: ['浏览器无法暂存，请下载草稿文件。', 'Tab storage is unavailable. Download a draft instead.'],
    unreadable: [
      '暂存内容无法读取，请导入已保存的草稿。',
      'Cannot restore this draft. Load a saved draft file.'
    ],
    removeFailed: [
      '无法清除暂存，请关闭这个标签页。',
      'Cannot clear storage. Close this tab to discard the draft.'
    ]
  };
  let state = '',
    timer,
    enabled = false;
  function report(next) {
    state = next;
    const label = next ? t(...labels[next]) : '';
    if (status.textContent !== label) status.textContent = label;
  }
  function forget() {
    clearTimeout(timer);
    if (!enabled) return;
    enabled = toggle.checked = false;
    try {
      sessionStorage.removeItem(key);
      report('removed');
    } catch {
      report('removeFailed');
    }
  }
  function flush() {
    clearTimeout(timer);
    if (!enabled) return false;
    try {
      sessionStorage.setItem(key, JSON.stringify(draft()));
      report('active');
      return true;
    } catch {
      forget();
      if (state !== 'removeFailed') report('failed');
      return false;
    }
  }
  function changed() {
    if (!enabled) return;
    clearTimeout(timer);
    timer = setTimeout(flush, 180);
  }
  function read() {
    let raw;
    try {
      raw = sessionStorage.getItem(key);
    } catch {
      report('failed');
      toggle.disabled = true;
      return;
    }
    if (raw === null) {
      if (enabled) {
        enabled = toggle.checked = false;
        replaceDraft({ fields: ['', '', '', ''], rows: [] });
        report('removed');
      }
      return;
    }
    try {
      const data = parse(raw);
      replaceDraft(data);
      enabled = toggle.checked = true;
      report('restored');
    } catch {
      enabled = toggle.checked = false;
      report('unreadable');
    }
  }
  if (online) {
    $('tab-draft').hidden = false;
    toggle.checked = false;
    read();
    toggle.onchange = () => {
      if (!toggle.checked) {
        forget();
        return;
      }
      enabled = true;
      flush();
    };
    // A guide can lead to a second instance of the company page in this
    // tab. Refresh the old page's snapshot after a back/forward cache hit.
    addEventListener('pageshow', e => {
      if (e.persisted && enabled) read();
    });
    addEventListener('pagehide', () => {
      if (enabled) flush();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && enabled) flush();
    });
  }
  return { flush, changed, forget, refresh: () => report(state) };
}

;
'use strict';

// Keep edits in memory by default. An explicit opt-in enables this tab’s draft.
function installInquiry({
  byId,
  all,
  make,
  t,
  notify,
  product,
  materials,
  openProduct,
  show,
  copyText,
  icon
}) {
  const units = new Map([
    ['t', ['吨', 't']],
    ['kg', ['千克', 'kg']],
    ['m²', ['平方米', 'm²']],
    ['m', ['米', 'm']],
    ['pc', ['件', 'pcs']],
    ['set', ['套', 'sets']]
  ]);
  const unitName = unit => t(...units.get(unit));
  const fields = ['project', 'location', 'delivery', 'notes'];
  const limits = [100, 130, 10, 1000];
  const family = byId('family'),
    list = byId('list'),
    lines = byId('lines');
  const maxLines = 100;
  let rows = [],
    dirty = false,
    removed;
  const parse = raw => parseRequestDraft(raw, { limits, maxLines, product, units });
  let tabDraft;
  function markEdited() {
    dirty = true;
    tabDraft?.changed();
  }
  function offerUndo(item, index) {
    removed = { item, index };
    byId('removed-item').textContent = t('已移除', 'Removed ') + product(item.id).name();
    byId('undo-row').hidden = false;
  }
  function clearUndo() {
    removed = null;
    byId('undo-row').hidden = true;
  }
  byId('undo-remove').onclick = () => {
    if (!removed || rows.length >= maxLines) return;
    const { item, index } = removed;
    rows.splice(index, 0, item);
    markEdited();
    clearUndo();
    renderRows();
    lines.children[index].querySelector('input').focus();
    notify(t('已恢复', 'Restored ') + product(item.id).name());
  };
  // Only the original catalogue is accepted by the existing order service.
  const onlineProduct = id => /^(?:R(?:[1-9]|1[0-2])|M[1-7])$/.test(id);
  const availableOnline = id => document.body.classList.contains('online') && onlineProduct(id);
  const contains = id => rows.some(row => row.id === id);
  const canSubmit = () => rows.length > 0 && rows.every(row => onlineProduct(row.id));
  function updateCount() {
    for (const badge of all('.badge')) {
      badge.textContent = rows.length;
      badge.hidden = rows.length === 0 && !family.contains(badge);
    }
    byId('insert').disabled = rows.length >= maxLines;
    for (const control of all('[data-duplicate]', lines)) {
      if (control.disabled !== rows.length >= maxLines) control.disabled = rows.length >= maxLines;
    }
    if (rows.length >= maxLines) clearUndo();
    const online = document.body.classList.contains('online');
    const manual = rows.filter(row => !onlineProduct(row.id));
    const byWechat = !online || manual.length > 0;
    const route = byId('wechat-route');
    const reason =
      online && manual.length
        ? t(
            product(manual[0].id).name() + '需通过微信确认。',
            'Includes ' + product(manual[0].id).name() + ', which requires WeChat. '
          )
        : '';
    route.textContent =
      reason +
      t(
        '核对后复制整份清单，发给付经理（微信 18200475850）。',
        'Review and copy the full list for Mr. Fu on WeChat (18200475850).'
      );
    list.classList.toggle('wechat-only', byWechat);
    byId('preview-order').hidden = !byWechat;
    byId('preview-order').disabled = !rows.length;
    for (const id of ['copy', 'print', 'export']) byId(id).disabled = !rows.length;
    if (byId('continue-submit')) {
      byId('continue-submit').hidden = byWechat;
      byId('continue-submit').disabled = byWechat || !canSubmit();
    }
  }
  // Validate the entire selection before changing anything. Keep the existing
  // inputs mounted when a product sheet is opened over an active request.
  function addGroup(ids, spec = '', { skipExisting = false } = {}) {
    const pending = [...new Set(ids)].filter(id => !skipExisting || !contains(id));
    if (!pending.length) return true;
    if (rows.length + pending.length > maxLines) {
      const remaining = maxLines - rows.length;
      notify(
        t(
          '清单最多 100 行，还能添加 ' + remaining + ' 行。本次未添加。',
          'Limit of 100 lines. ' + remaining + ' available. Nothing added.'
        )
      );
      return false;
    }
    const additions = pending.map(id => ({ id, spec, quantity: '', unit: product(id).unit }));
    rows.push(...additions);
    markEdited();
    if (list.open) renderRows();
    else updateCount();
    return true;
  }
  const add = (id, spec = '') => addGroup([id], spec);
  for (const card of all('.category')) {
    card.onclick = () => {
      const group = card.dataset.group,
        items = byId('family-items');
      byId('family-title').textContent = card.querySelector('strong').textContent;
      items.replaceChildren(card.querySelector('.crop').cloneNode(true));
      for (const m of materials.filter(m => m.group === group)) {
        const article = make('article'),
          copy = make('div');
        copy.append(make('h3', m.name()), make('p', t('请注明', 'Specify ') + m.prompt() + t('。', '.')));
        const addButton = make('button', t('加入清单 ＋', 'Add to list +'), 'outline');
        const nameButton = () =>
          addButton.setAttribute('aria-label', addButton.textContent + ' · ' + m.name());
        nameButton();
        addButton.onclick = () => {
          if (add(m.id)) {
            addButton.textContent = t('已添加 · 再加一行', 'Added · Add another');
            nameButton();
            weldSparks(addButton);
            notify(m.name() + t('已加入清单', ' added to list'));
          }
        };
        const more = make('button', t('用途与量尺提示', 'Uses and measuring tips'), 'link');
        more.type = 'button';
        more.onclick = () => openProduct(m.id);
        copy.append(more);
        article.append(copy, addButton);
        items.append(article);
      }
      show(family);
      items.scrollTop = 0;
    };
  }
  function field(name, control) {
    const label = make('label');
    label.append(make('span', name), control);
    return label;
  }
  // Each line has its own object, even when the same product is used twice.
  // Keep unchanged inputs, selection and validation feedback across edits.
  let rowViews = new WeakMap();
  function renderRows() {
    if (!rows.length) {
      lines.replaceChildren(
        make(
          'p',
          t('在下方选择产品，点「添加一行」开始询价。', 'Choose a product below and select “Add line”.'),
          'empty'
        )
      );
    } else {
      const sections = rows.map((row, i) => {
        if (!rowViews.has(row)) rowViews.set(row, createRow(row));
        return rowViews.get(row)(i);
      });
      const retained = new Set(sections);
      for (const child of [...lines.children]) if (!retained.has(child)) child.remove();
      sections.forEach((node, i) => {
        const before = lines.children[i];
        if (before !== node) lines.insertBefore(node, before || null);
      });
    }
    updateCount();
    progress();
  }
  function createRow(row) {
    let index;
    const m = product(row.id),
      section = make('div', undefined, 'rfq-line'),
      head = make('div', undefined, 'item-title');
    const remove = make('button');
    remove.type = 'button';
    remove.append(icon('trash'));
    remove.onclick = () => {
      rows.splice(index, 1);
      markEdited();
      renderRows();
      offerUndo(row, index);
      (
        lines.querySelector('[data-remove="' + Math.min(index, rows.length - 1) + '"]') || byId('product')
      ).focus();
    };
    const duplicate = make('button', t('复制一行', 'Duplicate'), 'duplicate-line');
    duplicate.type = 'button';
    duplicate.onclick = () => {
      if (rows.length >= maxLines) return;
      clearUndo();
      rows.splice(index + 1, 0, { ...row });
      markEdited();
      renderRows();
      const copy = lines.children[index + 1].querySelector('input');
      copy.focus();
      copy.select();
      notify(
        t(
          '已复制到第 ' + (index + 2) + ' 行，可修改规格和数量。',
          'Copied to line ' + (index + 2) + '. Edit its specification and quantity.'
        )
      );
    };
    const title = make('strong');
    head.append(title, duplicate, remove);
    section.setAttribute('role', 'group');
    const grid = make('div', undefined, 'line-fields'),
      spec = make('input'),
      qty = make('input'),
      unit = make('select');
    spec.value = row.spec;
    spec.maxLength = 300;
    spec.autocomplete = 'off';
    spec.placeholder = m.prompt();
    qty.type = 'text';
    qty.inputMode = 'decimal';
    qty.maxLength = 16;
    qty.placeholder = t('待定', 'TBD');
    qty.autocomplete = 'off';
    qty.value = row.quantity;
    unit.replaceChildren(...[...units.keys()].map(u => new Option(unitName(u), u)));
    unit.value = row.unit;
    spec.oninput = () => {
      row.spec = spec.value;
      markEdited();
      progress(false);
    };
    const error = make('p', '', 'field-error');
    error.hidden = true;
    qty.oninput = () => {
      row.quantity = qty.value;
      qty.setCustomValidity('');
      qty.removeAttribute('aria-invalid');
      error.hidden = true;
      markEdited();
      progress();
    };
    unit.onchange = () => {
      row.unit = unit.value;
      markEdited();
      summarize();
    };
    grid.append(
      field(t('规格与图号', 'Specification / drawing'), spec),
      field(t('数量', 'Quantity'), qty),
      field(t('单位', 'Unit'), unit)
    );
    const help = make('div', undefined, 'spec-tip'),
      label = make('span', t('点一下补进规格', 'Tap to add to the specification'));
    help.append(label);
    for (const part of m.prompts()) {
      const chip = make('button', part, 'spec-chip');
      chip.type = 'button';
      chip.onclick = () => {
        const text =
          (spec.value.trim() ? spec.value.trim().replace(/[；;]$/, '') + t('；', '; ') : '') +
          part +
          t('：', ': ');
        if (text.length > 300) {
          notify(
            t(
              '规格已接近 300 字，其余可写在“其他要求”。',
              'The specification is near 300 characters. Use “Other requirements” for the rest.'
            )
          );
          return;
        }
        spec.value = text;
        row.spec = text;
        markEdited();
        progress(false);
        spec.focus();
      };
      help.append(chip);
    }
    const about = make('button', t('产品说明', 'About this product'), 'link');
    about.type = 'button';
    about.onclick = () => openProduct(row.id);
    help.append(about);
    section.append(head, grid, error, help);
    return position => {
      if (index === position) return section;
      index = position;
      title.textContent = String(index + 1).padStart(2, '0') + '　' + m.name();
      title.id = 'line-name-' + index;
      section.setAttribute('aria-labelledby', title.id);
      remove.dataset.remove = duplicate.dataset.duplicate = String(index);
      remove.setAttribute(
        'aria-label',
        t('移除第 ' + (index + 1) + ' 行', 'Remove line ' + (index + 1)) + ' · ' + m.name()
      );
      duplicate.setAttribute('aria-label', duplicate.textContent + ' · ' + (index + 1) + ' · ' + m.name());
      error.id = 'quantity-error-' + index;
      qty.setAttribute('aria-describedby', error.id);
      label.id = 'tip-' + index;
      spec.setAttribute('aria-describedby', label.id);
      return section;
    };
  }
  // Quantities are typed by the customer. Never combine unlike units or
  // invent a number for a blank field. Six places match the intake contract.
  function totals() {
    const sums = new Map();
    let missing = 0,
      invalid = 0;
    for (const { quantity, unit } of rows) {
      if (!quantity) {
        missing++;
        continue;
      }
      if (!validQty(quantity)) {
        invalid++;
        continue;
      }
      const [whole, fraction = ''] = quantity.split('.');
      const amount = BigInt(whole + fraction.padEnd(6, '0'));
      sums.set(unit, (sums.get(unit) || 0n) + amount);
    }
    const parts = [...sums].map(([unit, value]) => {
      const digits = String(value).padStart(7, '0');
      const decimal = digits.slice(-6).replace(/0+$/, '');
      const text = digits.slice(0, -6) + (decimal ? '.' + decimal : '');
      return text + ' ' + unitName(unit);
    });
    if (missing) parts.push(t(missing + ' 项数量待定', missing + ' TBD'));
    if (invalid) parts.push(t(invalid + ' 项数量需检查', invalid + ' to check'));
    return parts.join('  ·  ');
  }
  function summarize() {
    const box = byId('line-summary');
    box.hidden = rows.length < 2;
    if (box.hidden) return;
    const title = t(rows.length + ' 行 · 分单位合计', rows.length + ' lines · Totals by unit');
    const text = totals();
    if (box.firstElementChild.textContent !== title) box.firstElementChild.textContent = title;
    if (box.lastElementChild.textContent !== text) box.lastElementChild.textContent = text;
  }
  // Shows what is still missing so that a buyer can finish the request in one go.
  function progress(recount = true) {
    if (recount) summarize();
    const box = byId('readiness');
    if (!box) return;
    box.hidden = !rows.length;
    if (!rows.length) return;
    const steps = [
      [
        rows.every(
          r => r.spec.trim() && !/(?:规格待沟通|Specifications to follow|[：:])$/i.test(r.spec.trim())
        ),
        t('各项规格', 'Specifications')
      ],
      [rows.every(r => r.quantity.trim() && validQty(r.quantity)), t('各项数量', 'Quantities')],
      [byId('location').value.trim(), t('交货地点', 'Delivery location')],
      [byId('delivery').value, t('期望交期', 'Requested date')]
    ];
    const done = steps.filter(s => s[0]).length,
      missing = steps.filter(s => !s[0]).map(s => s[1]);
    byId('ready-bar').value = done;
    const summary = missing.length
      ? t('已填 ' + done + ' / 4，可选填', 'Optional details (' + done + ' of 4). You can add ') +
        missing.join(t('、', ', '))
      : t('规格、数量、地点和交期已填齐。', 'Specifications, quantities, location and date are complete.');
    if (byId('ready-text').textContent !== summary) byId('ready-text').textContent = summary;
    if (done === 4 && progress.last !== undefined && progress.last < 4) weldSparks(byId('ready-bar'));
    progress.last = done;
  }
  function openList() {
    renderRows();
    show(list, { replace: true });
    list.querySelector('.dialog-body').scrollTop = 0;
  }
  all('[data-open-list]').forEach(button => (button.onclick = openList));
  byId('insert').onclick = () => {
    if (add(byId('product').value)) {
      const spec = lines.lastChild.querySelector('input');
      spec.focus();
      spec.scrollIntoView({ block: 'nearest' });
    }
  };
  fields.forEach(id =>
    byId(id).addEventListener('input', () => {
      markEdited();
      progress(false);
    })
  );
  function draft() {
    return { format: 'lisheng-rfq-1', fields: fields.map(id => byId(id).value), rows };
  }
  function replaceDraft(data) {
    clearUndo();
    fields.forEach((id, i) => {
      byId(id).value = data.fields[i];
    });
    rows = data.rows;
    if (list.open) renderRows();
    else {
      lines.replaceChildren();
      updateCount();
    }
    dirty = false;
  }
  const hasEntries = () => rows.length > 0 || fields.some(id => byId(id).value);
  const validQty = v => v === '' || (/^\d{1,12}(?:\.\d{1,6})?$/.test(v) && Number(v) > 0);
  function ready() {
    if (!rows.length) return false;
    const bad = rows.findIndex(row => !validQty(row.quantity));
    if (bad >= 0) {
      const input = all('[inputmode=decimal]', lines)[bad];
      const message = t(
        '数量请填正数，最多 6 位小数。待定可留空。',
        'Enter a positive quantity with up to six decimal places, or leave it blank.'
      );
      const error = byId('quantity-error-' + bad);
      error.textContent = message;
      error.hidden = false;
      input.setCustomValidity(message);
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      input.closest('.rfq-line').scrollIntoView({ block: 'nearest' });
      return false;
    }
    return byId('delivery').reportValidity();
  }
  function download(filename, mime, body) {
    const url = URL.createObjectURL(new Blob([body], { type: mime }));
    const anchor = make('a');
    anchor.href = url;
    anchor.download = filename;
    (document.activeElement.closest('dialog') || document.body).append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  const name = () => t('立圣金属-询价清单', 'Lisheng-RFQ') + '-' + new Date().toISOString().slice(0, 10);
  byId('save').onclick = () => {
    download(name() + '.json', 'application/json', JSON.stringify(draft(), null, 2));
    dirty = false;
    notify(t('已生成草稿文件，可重新导入。', 'Draft created. Load the JSON file to resume.'));
  };
  byId('clear').onclick = () => {
    if (!hasEntries() || confirm(t('确定清空当前清单和项目资料？', 'Clear the list and project details?'))) {
      tabDraft.forget();
      replaceDraft({ fields: ['', '', '', ''], rows: [] });
      byId('product').focus();
    }
  };
  byId('restore').onclick = () => byId('draft-file').click();
  let importNumber = 0;
  byId('draft-file').onchange = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const request = ++importNumber;
    try {
      if (file.size > 500000) throw Error();
      const data = parse(await file.text());
      if (request !== importNumber || !list.open) return;
      if (hasEntries() && !confirm(t('用草稿替换当前清单？', 'Replace this list with the selected draft?')))
        return;
      replaceDraft(data);
      tabDraft.flush();
      notify(t('已导入草稿。', 'Draft loaded.'));
    } catch {
      if (request !== importNumber || !list.open) return;
      notify(t('无法识别该草稿，原清单已保留。', 'Invalid draft. Your current list is unchanged.'));
    }
  };
  list.addEventListener('close', () => {
    if (!list.open) importNumber++;
  });
  const labels = () => [
    t('项目名称', 'Project'),
    t('交货地点', 'Delivery location'),
    t('期望交期', 'Requested date'),
    t('其他要求', 'Other requirements')
  ];
  const description = r => (r.quantity || t('待定', 'TBD')) + ' ' + unitName(r.unit);
  function connect() {
    tabDraft = installTabDraft({ byId, t, draft, parse, replaceDraft });
    if (typeof installRequests === 'function') {
      installRequests({
        byId,
        make,
        t,
        list,
        show,
        copyText,
        ready,
        canSubmit,
        draft,
        product,
        description,
        totals,
        reviewForWechat,
        complete: () => {
          dirty = false;
          tabDraft.forget();
          clearUndo();
        }
      });
    }
    updateCount();
  }
  const reviewBox = byId('review-order');
  function reviewForWechat() {
    if (!ready()) return;
    byId('preview-text').textContent = textList();
    show(reviewBox);
    reviewBox.querySelector('.dialog-body').scrollTop = 0;
  }
  byId('preview-order').onclick = reviewForWechat;
  byId('resume').onclick = () => reviewBox.close();
  byId('save-text').onclick = () => download(name() + '.txt', 'text/plain;charset=utf-8', textList());
  function textList() {
    const d = draft();
    return [
      t('立圣金属 · 工程询价清单', 'Lisheng Metal · Request for quotation'),
      ...labels().map((label, i) => label + '　' + (d.fields[i] || '—')),
      '',
      ...rows.map(
        (r, i) => i + 1 + '. ' + product(r.id).name() + '　' + description(r) + '　' + (r.spec || '—')
      ),
      ...(rows.length > 1 ? ['', t('分单位合计　', 'Totals by unit　') + totals()] : [])
    ].join('\n');
  }
  byId('copy-final').onclick = byId('copy').onclick = async () => {
    if (!ready()) return;
    const body = textList();
    await copyText(body, {
      source: reviewBox.open ? byId('preview-text') : null,
      success: t('清单已复制，可粘贴到微信发送。', 'List copied. Paste it into WeChat to send.'),
      fallback: reviewBox.open
        ? null
        : () => {
            download(name() + '.txt', 'text/plain;charset=utf-8', body);
            notify(t('无法访问剪贴板，已改为导出文本。', 'Clipboard unavailable. Text file exported.'));
          }
    });
  };
  byId('export').onclick = () => {
    if (!ready()) return;
    const cells = [
      [
        '#',
        t('询价产品', 'Product'),
        t('规格与图号', 'Specification / drawing'),
        t('数量', 'Quantity'),
        t('单位', 'Unit'),
        ...labels()
      ]
    ];
    const info = draft().fields;
    rows.forEach((r, i) =>
      cells.push([i + 1, product(r.id).name(), r.spec, r.quantity, unitName(r.unit), ...info])
    );
    const quote = v => {
      const s = String(v);
      return '"' + (/^[\s\u0000-\u001f]*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"';
    };
    download(
      name() + '.csv',
      'text/csv;charset=utf-8',
      '\ufeff' + cells.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n'
    );
    dirty = false;
    notify(t('已生成询价 CSV，未对外发送。', 'CSV created. Nothing was submitted.'));
  };
  function preparePrint() {
    if (!list.open) return;
    const p = byId('printout'),
      info = draft().fields,
      brand = make('div', undefined, 'print-brand');
    const company = make('div');
    company.append(
      make('b', t('成都立圣金属结构有限公司', 'Chengdu Lisheng Metal Structure Co., Ltd.')),
      make(
        'p',
        t('付经理　电话 ', 'Mr. Fu　Tel. ') +
          '+86 182 0047 5850　' +
          t('邮箱 ', 'Email ') +
          byId('company-email').textContent.trim() +
          '　' +
          t('微信 ', 'WeChat ') +
          '18200475850'
      )
    );
    brand.append(document.querySelector('.brand .logo').cloneNode(true), company);
    const title = make('div', undefined, 'print-title');
    title.append(
      make('h1', t('立圣金属 · 工程询价清单', 'Lisheng Metal · Request for quotation')),
      make('span', new Date().toLocaleDateString(t('zh-CN', 'en-CA')))
    );
    p.replaceChildren(brand, title);
    const meta = make('div', undefined, 'print-info');
    for (let i = 0; i < 3; i++) {
      const cell = make('div');
      cell.append(make('small', labels()[i]), make('p', info[i] || '—'));
      meta.append(cell);
    }
    const table = make('table'),
      thead = table.createTHead().insertRow();
    for (const label of [
      '#',
      t('询价项目', 'Item'),
      t('规格与图号', 'Specification / drawing'),
      t('数量', 'Quantity')
    ]) {
      const cell = make('th', label);
      cell.scope = 'col';
      thead.append(cell);
    }
    const body = table.createTBody();
    rows.forEach((r, i) => {
      const row = body.insertRow();
      for (const value of [i + 1, product(r.id).name(), r.spec || '—', description(r)])
        row.insertCell().textContent = value;
    });
    p.append(meta, table);
    if (rows.length > 1) p.append(make('p', t('分单位合计　', 'Totals by unit　') + totals()));
    p.append(make('h3', labels()[3]), make('p', info[3] || '—'));
    p.append(
      make(
        'p',
        t(
          '本单用于询价，供货与交付条件须另行确认。',
          'For quotation only. Confirm supply and delivery terms separately.'
        ),
        'print-end'
      )
    );
    document.body.classList.add('printing');
  }
  byId('print').onclick = () => {
    if (ready()) window.print();
  };
  addEventListener('beforeprint', preparePrint);
  addEventListener('afterprint', () => document.body.classList.remove('printing'));
  function refresh() {
    tabDraft.refresh();
    // Labels, options and prompts are localized when a row is created.
    rowViews = new WeakMap();
    if (list.open) renderRows();
    else lines.replaceChildren();
    const select = byId('product'),
      previous = select.value;
    const online = document.body.classList.contains('online');
    select.replaceChildren(
      ...materials.map(
        m =>
          new Option(m.name() + (online && !onlineProduct(m.id) ? t(' · 微信询价', ' · WeChat') : ''), m.id)
      )
    );
    if (previous) select.value = previous;
    if (removed) offerUndo(removed.item, removed.index);
    updateCount();
  }
  addEventListener('beforeunload', e => {
    if (dirty && hasEntries() && !tabDraft.flush()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  return { add, addGroup, contains, availableOnline, unitName, openList, connect, refresh, download };
}

;
'use strict';

// Company-provided examples. Labels describe the supplied scope only.
// No project row makes an inference from the product gallery.
const projectList = [
  [
    'cd30',
    'rail',
    '成都地铁30号线',
    'Chengdu Metro Line 30',
    '不锈钢护栏、门体系统',
    'Stainless steel railings and door systems',
    4,
    'R13 R4'
  ],
  [
    'cd8',
    'rail',
    '成都地铁8号线二期',
    'Chengdu Metro Line 8, Phase II',
    '不锈钢护栏、门体系统',
    'Stainless steel railings and door systems',
    4,
    'R13 R4'
  ],
  [
    'nanfeihong',
    'doors',
    '西安南飞鸿商贸中心',
    'Nanfeihong Trade Center, Xi’an',
    '金属框双扇玻璃门',
    'Double-leaf glazed doors',
    0,
    'D5',
    '南飞鸿商贸中心',
    'pair'
  ],
  ['xian', 'doors', '西安云拓中心', 'Yuntuo Center, Xi’an', '平开门', 'Hinged doors', 0, 'D1'],
  [
    'guomao19',
    'guards',
    '国贸地产19亩栏杆项目',
    'Guomao Real Estate · 19-mu site',
    '建筑栏杆',
    'Architectural railings',
    0,
    'R13'
  ],
  [
    'guomao39',
    'guards',
    '国贸地产39亩栏杆项目',
    'Guomao Real Estate · 39-mu site',
    '建筑栏杆',
    'Architectural railings',
    0,
    'R13'
  ],
  ['guiyang', 'doors', '贵阳惠城', 'Huicheng, Guiyang', '地弹门', 'Floor-spring doors', 0, 'D2'],
  ['hangzhou', 'doors', '杭州绿发中心', 'Lüfa Center, Hangzhou', '感应门', 'Automatic sensor doors', 0, 'D3'],
  ['sw', 'guards', '西南电力院护栏', 'Southwest Electric Power Institute', '护栏', 'Guardrails', 0, 'R13'],
  [
    'cd',
    'rail',
    '成德线车站',
    'Chengdu–Deyang regional rail stations',
    '市域（郊）铁路成都至德阳线',
    'Chengdu–Deyang corridor',
    0,
    '',
    '成德地铁站 成德线 S11'
  ],
  [
    'cm',
    'rail',
    '成眉线车站',
    'Chengdu–Meishan regional rail stations',
    '市域（郊）铁路成都至眉山线',
    'Chengdu–Meishan corridor',
    0,
    '',
    '成眉地铁站 成眉线 S5'
  ],
  [
    'jc',
    'rail',
    '煎茶车辆段',
    'Jiancha Depot',
    '成眉线车辆段',
    'Chengdu–Meishan regional rail',
    0,
    '',
    '成眉线 S5'
  ],
  ['sy', 'rail', '沈阳地铁6号线', 'Shenyang Metro Line 6', '城市轨道交通', 'Urban rail', 0, ''],
  [
    'tj',
    'rail',
    '天津滨海B1线',
    'Tianjin Binhai Line B1',
    '滨海新区轨道交通',
    'Binhai rail transit',
    0,
    '',
    '天津轨道交通B1线'
  ],
  ['gz', 'rail', '广州地铁13号线', 'Guangzhou Metro Line 13', '城市轨道交通', 'Urban rail', 0, ''],
  ['air', 'more', '天府机场', 'Tianfu Airport', '机场项目', 'Airport', 19, '', '成都天府国际机场'],
  ['park', 'more', '成都华商创新港', 'Huashang Innovation Hub, Chengdu', '成都', 'Chengdu', 0, '']
];
const settingsList = [
  {
    key: 'metro',
    tab: ['轨道交通', 'Transit'],
    title: ['车站出入口与站厅', 'Station entrances and concourses'],
    photo: 13,
    description: [
      '按出入口、楼梯和站厅分区整理清单。栏杆注明总长和安装位置，客服中心可另附平面尺寸与设备接口。',
      'Group items by entrance, staircase or concourse. Include railing lengths, locations, counter layouts and equipment connections.'
    ],
    ids: ['R1', 'R2', 'R3', 'R15', 'R8', 'R18', 'R20', 'R21']
  },
  {
    key: 'office',
    tab: ['写字楼', 'Offices'],
    title: ['大堂、楼梯与办公区', 'Lobbies, stairs and offices'],
    photo: 'grid',
    description: [
      '门窗可按楼层、洞口编号分组，注明开启方向、饰面及五金要求。楼梯扶手请标出转角和与墙面的连接位置。',
      'Group openings by floor and mark. Note the door swing, finish and hardware. For stair rails, mark bends and wall connections.'
    ],
    ids: ['D1', 'D2', 'D3', 'D4', 'R14', 'R1']
  },
  {
    key: 'retail',
    tab: ['商场', 'Retail'],
    title: ['商场入口与中庭', 'Storefronts and atriums'],
    photo: 'atrium',
    description: [
      '主入口可按通行净宽、门扇数量和开启方式询价。中庭玻璃护栏请注明直线段、转角及与地面的固定方式。',
      'For entrance doors, specify the clear opening, leaf count and operation. For atrium balustrades, include straight runs, corners and floor fixings.'
    ],
    ids: ['D3', 'D2', 'R1', 'D5', 'C3', 'R7', 'C4']
  },
  {
    key: 'plant',
    tab: ['工厂', 'Factories'],
    title: ['厂区通道与设备区', 'Plant walkways and equipment areas'],
    photo: 43,
    borrowed: true,
    description: [
      '按通道、楼梯和设备检修区分别列项。请说明室内外环境、安装基面、所需材质和检修口的预留尺寸。',
      'List walkways, stairs and maintenance areas separately. Include exposure conditions, mounting surfaces, material grade and access opening sizes.'
    ],
    ids: ['R13', 'R14', 'R12', 'R19', 'D1', 'C1']
  },
  {
    key: 'homes',
    tab: ['住宅与园区', 'Homes'],
    title: ['住宅楼梯与园区连廊', 'Residential stairs and walkways'],
    photo: 23,
    borrowed: true,
    description: [
      '按楼栋或单元统计栏杆和扶手长度，可将标准段与转角段分开。需要按图定制时，请注明图号、表面处理和安装范围。',
      'List rails by building or unit, separating straight sections from corners. Include detail numbers, finish and installation scope for custom work.'
    ],
    ids: ['R13', 'R1', 'R14', 'R2', 'R5', 'C1']
  }
];

// Cities taken from the project names above or, for the depot, from the public report in notes.js.
// Anchor the controls to the city symbols on the original 800 × 604 Tianditu map.
// Only 14 records have a city. The three other records remain in the full portfolio.
const cityList = [
  { name: ['成都', 'Chengdu'], at: [352, 399], side: 'west', ids: 'cd30 cd8 cd cm jc air park' },
  { name: ['西安', 'Xi’an'], at: [417, 344], side: 'west', ids: 'nanfeihong xian' },
  { name: ['天津', 'Tianjin'], at: [517, 259], side: 'west', ids: 'tj' },
  { name: ['沈阳', 'Shenyang'], at: [583, 213], side: 'east', ids: 'sy' },
  { name: ['杭州', 'Hangzhou'], at: [566, 399], side: 'east', ids: 'hangzhou' },
  { name: ['贵阳', 'Guiyang'], at: [386, 465], side: 'west', ids: 'guiyang' },
  { name: ['广州', 'Guangzhou'], at: [479, 519], side: 'west', ids: 'gz' }
];

function installPortfolio({
  byId: $,
  all,
  make,
  t,
  addGroup,
  product,
  icon,
  button,
  pictureFor,
  openPhoto,
  openList,
  openProduct,
  openProject
}) {
  const tabs = $('scene-tabs'),
    panel = $('scene-panel'),
    filters = $('project-filters'),
    search = $('project-query');
  const groups = [
    ['all', '全部', 'All'],
    ['rail', '轨道交通', 'Rail'],
    ['doors', '建筑门窗', 'Doors'],
    ['guards', '栏杆护栏', 'Railings'],
    ['more', '其他项目', 'Other']
  ];
  const place = () => location.hash.slice(1);
  let chosen = Math.max(
      0,
      settingsList.findIndex(s => s.key === place())
    ),
    group = 'all',
    everything = false;
  const selected = new Map(settingsList.map(s => [s.key, new Set()]));
  function showSelection() {
    const ids = selected.get(settingsList[chosen].key);
    $('use-scene').disabled = !ids.size;
    $('use-label').textContent = ids.size
      ? t('加入询价清单（' + ids.size + '）', 'Add to list (' + ids.size + ')')
      : t('加入询价清单', 'Add to list');
    for (const item of all('.pick', panel)) {
      item.setAttribute('aria-pressed', String(ids.has(item.dataset.item)));
      item.querySelector('use').setAttribute('href', ids.has(item.dataset.item) ? '#tick' : '#plus');
    }
  }
  function scene(index, withFocus = false) {
    chosen = index;
    const s = settingsList[index];
    const buttons = all('[role=tab]', tabs);
    buttons.forEach((b, i) => {
      b.tabIndex = i === index ? 0 : -1;
      b.setAttribute('aria-selected', String(i === index));
    });
    if (withFocus) buttons[index].focus();
    panel.setAttribute('aria-labelledby', 'scene-' + s.key);
    $('scene-image').onclick = () => openPhoto(s.photo);
    $('scene-cap').textContent =
      s.key === 'metro'
        ? t('站厅实拍，查看大图', 'Station photograph, enlarge')
        : s.key === 'office'
          ? t('室内格栅玻璃门实拍，查看大图', 'Interior glass doors, enlarge photo')
          : s.key === 'retail'
            ? t('中庭玻璃护栏实拍，查看大图', 'Atrium railing, enlarge photo')
            : t('配图为车站实拍，作构件参考', 'Station photo, shown as a component reference');
    $('scene-title').textContent = t(...s.title);
    $('scene-description').textContent = t(...s.description);
    $('choices').replaceChildren(
      ...s.ids.map(id => {
        const item = product(id),
          b = button(undefined, 'pick');
        b.dataset.item = id;
        b.append(icon('plus'), make('span', item.name()));
        b.title = item.prompt();
        b.onclick = () => {
          const set = selected.get(s.key);
          if (set.has(id)) set.delete(id);
          else set.add(id);
          showSelection();
        };
        const more = button(undefined, 'pick-more');
        more.append(icon('info'));
        more.onclick = () => openProduct(id);
        more.setAttribute('aria-haspopup', 'dialog');
        more.setAttribute('aria-label', item.name() + t('，查看说明', ', details'));
        const cell = make('div', undefined, 'pick-cell');
        cell.append(b, more);
        return cell;
      })
    );
    showSelection();
  }
  $('use-scene').onclick = () => {
    const s = settingsList[chosen],
      ids = selected.get(s.key);
    if (!ids.size) return;
    if (!addGroup(ids, t(...s.tab) + ' · ' + t('规格待沟通', 'Specifications to follow'))) return;
    ids.clear();
    showSelection();
    // The add button becomes disabled after moving the selection to the list.
    // Provide a persistent focus target for Escape.
    if ($('use-scene').disabled) tabs.querySelector('[aria-selected=true]').focus({ preventScroll: true });
    openList();
  };
  tabs.onkeydown = e => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const n = settingsList.length;
    scene(
      e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (chosen + (e.key === 'ArrowLeft' ? -1 : 1) + n) % n,
      true
    );
  };
  function drawTabs() {
    tabs.replaceChildren(
      ...settingsList.map((s, i) => {
        const b = button(undefined, 'sector');
        b.id = 'scene-' + s.key;
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-controls', 'scene-panel');
        const frame = make('span', undefined, 'shot');
        frame.append(pictureFor(s.photo, { cover: true }));
        if (s.borrowed) frame.append(make('small', t('车站实拍', 'Station photo')));
        const label = make('span', undefined, 'name');
        label.append(icon('i-' + s.key), make('strong', t(...s.tab)));
        b.append(frame, label);
        b.onclick = () => scene(i);
        return b;
      })
    );
    scene(chosen);
  }
  let city = 0;
  const mapImage = document.querySelector('.map-frame img');
  const pins = $('map-points');
  function syncMap() {
    pins.hidden = !mapImage.naturalWidth;
  }
  mapImage.addEventListener('load', syncMap);
  mapImage.addEventListener('error', syncMap);
  syncMap();
  const locations = cityList.map(item => ({
    ...item,
    rows: item.ids.split(' ').map(id => projectList.find(row => row[0] === id))
  }));
  const cityCount = count => t(count + ' 项工程', count + (count === 1 ? ' project' : ' projects'));
  function showCity(index) {
    city = index;
    const { name, rows } = locations[index];
    for (const group of [$('route-stops'), pins]) {
      all('button', group).forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
    }
    const title = make('h3');
    title.append(icon('i-pin'), t(...name), make('span', cityCount(rows.length)));
    const names = make('ul', undefined, 'route-names');
    for (const row of rows) {
      const item = make('li');
      const b = button(undefined, 'city-project', () => openProject(row[0]));
      b.setAttribute('aria-haspopup', 'dialog');
      const projectName = make('span', t(row[2], row[3]));
      if (rows.length < 3) projectName.append(make('small', t(row[4], row[5])));
      b.append(projectName, icon('right'));
      item.append(b);
      names.append(item);
    }
    $('route-detail').replaceChildren(title, names);
    $('chengdu-note').hidden = index !== 0;
  }
  function drawCities() {
    const stops = $('route-stops');
    stops.replaceChildren();
    pins.replaceChildren();
    locations.forEach(({ name, at, side, rows }, i) => {
      const label = t(...name);
      const choose = () => showCity(i);
      const stop = button(label, 'stop', choose);
      stop.append(make('sup', String(rows.length)));
      const pin = button(undefined, 'map-point ' + side, choose);
      pin.style.left = (at[0] / 800) * 100 + '%';
      pin.style.top = (at[1] / 604) * 100 + '%';
      pin.append(make('span', label));
      for (const control of [stop, pin]) {
        control.setAttribute('aria-controls', 'route-detail');
        control.setAttribute('aria-label', label + ' · ' + cityCount(rows.length));
      }
      stops.append(stop);
      pins.append(pin);
    });
    showCity(city);
  }
  const normalize = text =>
    text
      .normalize('NFKC')
      .replace(/[\s·,，.、\-–—]+/g, '')
      .toLowerCase();
  const searchable = projectList.map(row => ({
    row,
    text: normalize(row.slice(2, 6).join(' ') + (row[8] || ''))
  }));
  const cards = new Map();
  function projects() {
    const keyword = normalize(search.value.trim());
    const output = $('project-items');
    const matches = searchable.filter(
      ({ row, text }) => (group === 'all' || row[1] === group) && text.includes(keyword)
    );
    // The full list is long. Start with two rows unless the visitor is filtering or searching.
    const brief = !everything && group === 'all' && !keyword;
    const nodes = matches.map(({ row }, n) => {
      if (!cards.has(row)) cards.set(row, projectCard(row));
      const line = cards.get(row);
      line.hidden = brief && n >= 8;
      return line;
    });
    output.replaceChildren(...nodes);
    function projectCard(row) {
      const [id, type, zh, en, zNote, eNote, , products] = row;
      const line = make('li', undefined, 'job');
      line.dataset.project = id;
      line.dataset.kind = type;
      const words = make('div');
      const name = make('strong'),
        opener = button(t(zh, en), 'job-open');
      opener.setAttribute('aria-haspopup', 'dialog');
      opener.onclick = () => openProject(id);
      name.append(opener);
      words.append(name, make('span', t(zNote, eNote)));
      const actions = make('div', undefined, 'job-actions');
      line.append(words);
      if (row[9]) {
        const preview = button(t('查看实拍', 'View photo'), 'case-link');
        preview.append(icon('zoom'));
        preview.setAttribute('aria-haspopup', 'dialog');
        preview.setAttribute('aria-label', preview.textContent + ' · ' + t(zh, en));
        preview.onclick = () => openPhoto(row[9]);
        actions.append(preview);
      }
      if (products) {
        const b = button(t('同类询价', 'Similar RFQ'), 'similar');
        b.setAttribute('aria-label', t(zh, en) + ' · ' + b.textContent);
        b.append(icon('plus'));
        b.onclick = () => {
          const spec =
            t('参考', 'Reference: ') + t(zh, en) + ' · ' + t('按本项目图纸', 'use my project drawings');
          if (addGroup(products.split(' '), spec)) openList();
        };
        actions.append(b);
      }
      if (actions.childElementCount) line.append(actions);
      return line;
    }
    $('record-count').textContent = t(
      brief ? '显示 8 / ' + matches.length + ' 项' : '显示 ' + matches.length + ' 项',
      'Showing ' + (brief ? '8 of ' : '') + matches.length + (matches.length === 1 ? ' project' : ' projects')
    );
    $('more-projects').hidden = !brief;
    $('more-projects').textContent = t(
      '显示全部 ' + matches.length + ' 项工程',
      'Show all ' + matches.length + ' projects'
    );
    $('no-records').hidden = matches.length !== 0;
    all('button', filters).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.group === group)));
    $('clear-project-query').hidden = search.value.length === 0;
  }
  function drawFilters() {
    filters.replaceChildren(
      ...groups.map(([id, zh, en]) => {
        const b = button(t(zh, en), 'filter');
        b.dataset.group = id;
        b.append(make('sup', String(projectList.filter(row => id === 'all' || row[1] === id).length)));
        b.onclick = () => {
          group = id;
          projects();
        };
        return b;
      })
    );
    projects();
  }
  $('more-projects').onclick = () => {
    everything = true;
    projects();
    all('.job-open', $('project-items'))[8].focus();
  };
  search.oninput = event => {
    if (!event.isComposing) projects();
  };
  search.addEventListener('compositionend', projects);
  $('clear-project-query').onclick = () => {
    search.value = '';
    projects();
    search.focus();
  };
  $('clear-filters').onclick = () => {
    group = 'all';
    search.value = '';
    projects();
    search.focus();
  };
  function openFromHash() {
    const i = settingsList.findIndex(s => s.key === place());
    if (i > -1) {
      scene(i);
      $('sectors').scrollIntoView({ behavior: 'instant' });
    }
  }
  window.addEventListener('hashchange', openFromHash);
  if (settingsList.some(s => s.key === place())) requestAnimationFrame(openFromHash);
  return () => {
    cards.clear();
    drawTabs();
    drawFilters();
    drawCities();
  };
}

;
'use strict';
// Reference copy for the detail sheets. Product notes are general trade guidance for preparing a
// request. They do not describe stock, certification or work already completed by the company.
// Figures below were read from the linked pages on 27–28 Dec 2026. They help compare drawings and do not replace design.
const codeNotes={
  guard:{text:['中国 GB 55031-2022 第 6.6.1 条：临空部位栏杆垂直高度不小于 1.10 m。加拿大国家建筑规范第 3.4.6.6 条：疏散楼梯、坡道及平台的护栏不低于 1,070 mm，开口不能让直径 100 mm 的球通过。',
      'China, GB 55031-2022 clause 6.6.1: guards at drops are at least 1.10 m high. Canada, National Building Code 3.4.6.6: guards on exit stairs, ramps and landings are at least 1,070 mm, with no opening that passes a 100 mm sphere.'],refs:['cn-civil','ca-guard']},
  laminated:{text:['中国 GB 55031-2022 第 6.6.2 条：楼梯、阳台、中庭等临空部位的玻璃栏板应采用夹层玻璃。','China, GB 55031-2022 clause 6.6.2: glass balustrades at stairs, balconies and atriums must be laminated.'],refs:['cn-civil']},
  handrail:{text:['中国 GB 55019-2021 第 2.8.1 条：单层扶手高 850–900 mm，双层扶手的下层高 650–700 mm。加拿大 CAN-ASC-2.3 第 5.1.6 条：上层 850–1,000 mm，下层 600–750 mm。',
      'China, GB 55019-2021 clause 2.8.1: 850–900 mm for a single rail, with a second rail at 650–700 mm. Canada, CAN-ASC-2.3 clause 5.1.6: upper rail 850–1,000 mm, lower rail 600–750 mm.'],refs:['cn-access','ca-rail']},
  stairwall:{text:['中国 GB 55031-2022 第 5.3.3 条：靠墙扶手边缘距墙面完成面净距不小于 40 mm。加拿大 CAN-ASC-2.3 第 5.1.6.6 条：扶手上部 270° 范围内至少留 60 mm。','China, GB 55031-2022 clause 5.3.3: at least 40 mm between a wall rail and the finished wall. Canada, CAN-ASC-2.3 clause 5.1.6.6: at least 60 mm clear around the top 270° of the rail.'],refs:['cn-civil','ca-rail']},
  ramp:{text:['中国 GB 55019-2021 第 2.3 节：轮椅坡道纵坡不大于 1:12，通行净宽不小于 1.20 m，每段提升高度不大于 750 mm。','China, GB 55019-2021 section 2.3: wheelchair ramps no steeper than 1:12, at least 1.20 m clear, with no more than 750 mm rise per run.'],refs:['cn-access']},
  door:{text:['中国 GB 55019-2021 第 2.5.4 条：新建和扩建建筑的无障碍门，开启后通行净宽不小于 900 mm，改造时不小于 800 mm。','China, GB 55019-2021 clause 2.5.4: accessible doors give at least 900 mm clear in new and extended buildings, 800 mm in alterations.'],refs:['cn-access']},
  autodoor:{text:['中国 GB 55019-2021 第 2.5.5 条：无障碍自动门开启后的通行净宽不小于 1.00 m。','China, GB 55019-2021 clause 2.5.5: accessible automatic doors give at least 1.00 m clear.'],refs:['cn-access']},
  desk:{text:['中国 GB 55019-2021 第 3.6.4 条：低位服务设施上表面高 700–850 mm，下方留出容膝容脚空间。','China, GB 55019-2021 clause 3.6.4: low service counters are 700–850 mm high with knee and toe space below.'],refs:['cn-access']},
  tender:{text:['这类材料见于西江河项目的公开采购清单。清单列出需求量，不代表最终交付量。','This material appears in the public Xijiang River tender schedule. Quantities there are requirements, not delivered amounts.'],refs:['tender']}
};
const references={
  'cn-civil':[['北京市规划自然资源委 · 标准摘录 2022 年第 3 期','Beijing planning authority · Standards digest 2022-3'],'https://ghzrzyw.beijing.gov.cn/biaozhunguanli/bzzl/202209/P020220929592779805981.pdf'],
  'cn-access':[['北京市规划自然资源委 · 标准摘录 2021 年第 4 期','Beijing planning authority · Standards digest 2021-4'],'https://ghzrzyw.beijing.gov.cn/biaozhunguanli/bzzl/202112/P020211228345970190464.pdf'],
  'ca-guard':[['加拿大国家研究委员会 · 3.4.6.6 护栏条文','National Research Council Canada · 3.4.6.6 Guards'],'https://nrc.canada.ca/en/certifications-evaluations-standards/codes-canada/codes-development-process/public-review/2022/pcfs/nbc20_divb_03.04.06.06._000361.html'],
  'ca-rail':[['加拿大无障碍标准 CAN-ASC-2.3','Accessibility Standards Canada · CAN-ASC-2.3'],'https://accessible.canada.ca/node/454'],
  tender:[['山东高速采购网 · 材料清单','Shandong Hi-Speed procurement · Material schedule'],'http://zbcg.sdhsg.com/article/92933'],
  award:[['山东高速采购网 · 成交公告','Shandong Hi-Speed procurement · Award notice'],'http://zbcg.sdhsg.com/article/94599'],
  cd30a:[['每日经济新闻 · 2025.12.16','National Business Daily · 16 Dec 2025'],'https://www.nbd.com.cn/articles/2025-12-16/4183337.html'],
  cd30b:[['凤凰网 · 30 号线一期亮相','ifeng.com · Line 30 Phase I'],'https://news.ifeng.com/c/8oBzI84miAN'],
  cd8:[['光明网 · 2024.12.18','Guangming Online · 18 Dec 2024'],'https://m.gmw.cn/toutiao/2024-12/18/content_1303926103.htm'],
  s11:[['网易 · 成德线、成眉线进展','NetEase · S11 and S5 progress'],'https://c.m.163.com/news/a/L2UIVVLT0514FD4Q.html'],
  s5:[['人民日报 · 2026.12.03','People’s Daily · 3 Dec 2026'],'https://www.peopleapp.com/column/30053686634-500007813366'],
  sy6:[['沈阳晚报 · 初步设计调整获批','Shenyang Evening News · Revised design approved'],'https://finance.sina.cn/2023-03-02/detail-imyinyii7765765.d.html'],
  b1:[['天津经济广播 · 2026.04.10','Tianjin Economic Radio · 10 Apr 2026'],'https://finance.sina.cn/2026-04-10/detail-inhtyrvy1370076.d.html?vt=4'],
  gz13:[['广州市政府 · 开通公告','Guangzhou government · Opening notice'],'https://www.gz.gov.cn/zwfw/zxfw/jtfw/content/post_11159360.html'],
  tfu:[['中国新闻网 · 2021.06.27','China News · 27 Jun 2021'],'https://www.chinanews.com.cn/cj/2021/06-27/9508223.shtml'],
  hz:[['杭州网 · 2026.11.15','Hangzhou Online · 15 Nov 2026'],'https://hznews.hangzhou.com.cn/jingji/content/2026-11/15/content_9371886.htm'],
  jzsc:[['全国建筑市场监管公共服务平台','National construction market supervision platform'],'https://jzsc.mohurd.gov.cn/'],
  cnca:[['全国认证认可信息公共服务平台','National certification and accreditation information platform'],'https://cx.cnca.cn/CertECloud/index/index/page']
};
// Public reports describe the whole line or building, never this company's share of it.
const projectNotes={
  cd30:{place:['成都','Chengdu'],facts:[[['开通','Opened'],['2025 年 12 月 16 日','16 Dec 2025']],[['长度','Length'],['27.76 km','27.76 km']],[['车站','Stations'],['24 座，均在地下','24, all underground']]],
    text:['一期从双流机场 2 航站楼东站到龙泉站，东西向穿过四个区。','Phase I runs east to west from Shuangliu Airport Terminal 2 East to Longquan.'],refs:['cd30a','cd30b']},
  cd8:{place:['成都','Chengdu'],facts:[[['开通','Opened'],['2024 年 12 月 19 日','19 Dec 2024']],[['新增长度','Added length'],['7.61 km','7.61 km']],[['换乘','Interchange'],['龙港站接 19 号线','Line 19 at Longgang']]],
    text:['二期把既有的 8 号线向西南、东北两端延长，开通后全线贯通运行。','Phase II extends the original line at both its south-west and north-east ends.'],refs:['cd8']},
  nanfeihong:{place:['西安','Xi’an'],facts:[],text:['公司提供了这处双扇玻璃门的实拍，可以直接放大看门框、拉手和地面交接。','The company supplied a site photograph. Zoom in on the frame, handles and floor junction.'],refs:[]},
  xian:{place:['西安','Xi’an'],facts:[],text:['公司资料列明为平开门。','Listed by the company as hinged doors.'],refs:[]},
  guomao19:{place:['国贸地产','Guomao Real Estate'],facts:[],text:['公司资料列明为建筑栏杆，以 19 亩地块命名。','Listed by the company as architectural railings, named after the 19-mu site.'],refs:[]},
  guomao39:{place:['国贸地产','Guomao Real Estate'],facts:[],text:['公司资料列明为建筑栏杆，以 39 亩地块命名。','Listed by the company as architectural railings, named after the 39-mu site.'],refs:[]},
  guiyang:{place:['贵阳','Guiyang'],facts:[],text:['公司资料列明为地弹门。','Listed by the company as floor-spring doors.'],refs:[]},
  hangzhou:{place:['杭州','Hangzhou'],facts:[[['位置','Area'],['钱江新城','Qianjiang New City']],[['高度','Height'],['249.98 m','249.98 m']],[['外立面','Façade'],['分段玻璃幕墙','Segmented glass curtain wall']]],
    text:['公开报道把它的立面比作竹节与风帆。公司资料列明的是感应门。','Press reports liken its façade to bamboo and sails. The company lists automatic sensor doors.'],refs:['hz']},
  sw:{place:['西南电力院','Southwest Electric Power Institute'],facts:[],text:['公司资料列明为护栏。','Listed by the company as guardrails.'],refs:[]},
  cd:{place:['成都至德阳','Chengdu to Deyang'],facts:[[['线路','Line'],['市域铁路 S11','Regional line S11']],[['长度','Length'],['70.87 km','70.87 km']],[['车站','Stations'],['15 座','15']]],
    text:['从成都韦家碾站到德阳北站。公开报道显示 2026 年仍在建设。','From Weijianian in Chengdu to Deyang North. Reports in 2026 show it still under construction.'],refs:['s11']},
  cm:{place:['成都至眉山','Chengdu to Meishan'],facts:[[['线路','Line'],['市域铁路 S5','Regional line S5']],[['起止','Route'],['红莲站至眉山东站','Honglian to Meishan East']],[['进度','Progress'],['2026 年 12 月全线贯通','Structure joined up in Dec 2026']]],
    text:['最后一榀箱梁落位后全线贯通，通车后两市之间最快 30 分钟。','The last box girder is in place. Once open, the fastest trip between the two cities will take 30 minutes.'],refs:['s5']},
  jc:{place:['成都','Chengdu'],facts:[[['所属线路','Line'],['市域铁路 S5 成眉线','Regional line S5']]],text:['车辆段是列车停放、清洗和检修的地方。','A depot is where trains are parked, washed and maintained.'],refs:['s5']},
  sy:{place:['沈阳','Shenyang'],facts:[[['一期长度','Phase I length'],['34.51 km','34.51 km']],[['车站','Stations'],['29 座，其中 14 座换乘','29, including 14 interchanges']],[['敷设','Alignment'],['全部在地下','Entirely underground']]],
    text:['南北向骨干线，也是首条通向苏家屯区的地铁。数据取自 2023 年获批的调整方案。','A north–south trunk line and the first metro to Sujiatun. Figures come from the revised design approved in 2023.'],refs:['sy6']},
  tj:{place:['天津滨海新区','Binhai, Tianjin'],facts:[[['一期长度','Phase I length'],['31.5 km','31.5 km']],[['车站','Stations'],['22 座','22']],[['敷设','Alignment'],['全部在地下','Entirely underground']]],
    text:['北起黄港欣嘉园，南至中部新城，串联滨海西站和于家堡。2026 年仍在建设。','Runs from Xinjiayuan south through Binhai West Station and Yujiapu. Still under construction in 2026.'],refs:['b1']},
  gz:{place:['广州','Guangzhou'],facts:[[['二期西段','Phase II west'],['25.3 km，19 座车站','25.3 km, 19 stations']],[['公告开通时间','Announced opening'],['2026 年 12 月 30 日 12 时','30 Dec 2026, noon']],[['贯通后全长','Full length'],['约 60.6 km','About 60.6 km']]],
    text:['从鸦岗到天河公园的西段接通后，13 号线横贯广州六个区。','Once the Yagang to Tianhe Park section joins, Line 13 crosses six districts of Guangzhou.'],refs:['gz13']},
  air:{place:['成都','Chengdu'],facts:[[['投运','Opened'],['2021 年 6 月 27 日','27 Jun 2021']],[['航站楼','Terminals'],['71 万平方米','710,000 m²']],[['跑道','Runways'],['本期 3 条','3 in the first phase']]],
    text:['距成都市中心约 50 公里，由地铁 18 号线连接市区。','About 50 km from the city centre and linked to it by Metro Line 18.'],refs:['tfu']},
  park:{place:['成都','Chengdu'],facts:[],text:['公司资料只列出项目名称。','The company lists the project name only.'],refs:[]}
};
// Only certificate fields already disclosed in the public company profile.
const credentialNotes = [
  {
    id: 'labour', icon: 'i-shield', until: '2027-04-22',
    scope: ['施工劳务不分等级', 'Construction labour services, ungraded'],
    note: ['幕墙、钢结构等专业承包资质另行核定。', 'Façade and structural steel contracting require separate qualifications.'],
    registry: 'jzsc'
  },
  {
    id: 'safety', icon: 'i-helmet', from: '2025-03-10', until: '2028-03-10',
    scope: ['建筑施工', 'Construction work'],
    note: ['各项目须另行编制安全方案并开展现场交底。', 'Each project requires its own safety plan and on-site safety briefing.'],
    registry: 'jzsc'
  },
  {
    id: 'quality', from: '2025-10-29', until: '2028-10-28',
    scope: ['不锈钢门窗、栏杆的销售', 'Sales of stainless steel doors, windows and railings'],
    note: ['本认证适用于质量管理体系，单项产品质量以相应检测报告为准。', 'Certification covers the quality management system. Product test results are documented separately.'],
    registry: 'cnca'
  },
  {
    id: 'environment', from: '2025-10-29', until: '2028-10-28',
    scope: ['不锈钢门窗、栏杆的销售及相关场所涉及的环境管理活动', 'Environmental management of stainless steel door, window and railing sales and the associated premises'],
    note: ['认证范围不含产品环保等级或碳足迹评价。', 'Product environmental ratings and carbon footprint assessments are outside the scope of this certificate.'],
    registry: 'cnca'
  },
  {
    id: 'health', from: '2025-10-29', until: '2028-10-28',
    scope: ['不锈钢门窗、栏杆的销售及相关场所涉及的职业健康安全管理活动', 'Occupational health and safety management of stainless steel door, window and railing sales and the associated premises'],
    note: ['施工现场安全许可与人员培训记录另行管理。', 'Site safety permits and training records are maintained separately.'],
    registry: 'cnca'
  }
];
const processNotes=[
  {give:[['平面图、立面图或手绘草图','Plans, elevations or a hand sketch'],['各楼层、洞口或车站的数量','Quantities by floor, opening or station'],['带尺寸参照的现场照片','Site photos with a ruler in frame'],['图纸版本号和日期','Drawing revision and date']],
   settle:['供货范围及专业界面','Scope of supply and trade interfaces'],watch:['图纸与现场尺寸有差异时，先确认尺寸依据。','Resolve discrepancies between drawings and site measurements.']},
  {give:[['材质牌号，例如 304 或 316','Material grade, such as 304 or 316'],['饰面，例如拉丝、镜面或喷涂','Finish, such as brushed, mirror or coated'],['节点做法或参考照片','Connection details or reference photos'],['是否需要材质证明','Whether material certificates are needed']],
   settle:['样品或色板由谁确认','Who signs off samples and colours'],watch:['饰面颜色和拉丝方向以实样为准。','Check colour and grain against an approved sample.']},
  {give:[['卸货位置和可进场时间','Unloading point and access hours'],['电梯或吊装口的净尺寸','Clear size of lifts and hoist openings'],['地面、墙面是否已完成','Whether floors and walls are finished'],['现场联系人','Site contact']],
   settle:['成品保护责任及期限','Who protects the finished work, and until when'],watch:['按运输通道及电梯净尺寸确定构件分段。','Confirm access and lift clearances before defining section lengths.']},
  {give:[['验收依据和参加人员','Acceptance criteria and attendees'],['需要的资料清单','Documents required'],['易损件的备用数量','Spare quantities for wear parts'],['日常清洁方式','Cleaning routine']],
   settle:['缺陷记录的格式和处理时限','How defects are logged and by when they are closed'],watch:['不锈钢清洁应避免含氯漂白剂和钢丝球。','Avoid chlorine bleach and steel wool on stainless steel.']}
];
// Positions are percentages of the photograph and mark visible parts only.
const closeUps=[
  {"file":"arch","kind":"entry","title":["弧形罩棚","Arched canopy"],"crop":[6,50],"points":[
    [32,30,"R20",["弧形立柱","Curved post"],["黑色弧形立柱构成罩棚骨架，玻璃待安装。","Black curved posts form the canopy frame. Glazing is pending."]],
    [81,42,"R5",["竖向边框","Vertical jamb"],["边框限定洞口净宽，与弧形骨架衔接。","The jamb defines the clear opening alongside the curved frame."]],
    [65,46,"R20",["玻璃安装位","Glazing opening"],["玻璃分格及边部固定方式以深化图为准。","Shop drawings define panel sizes and edge fixings."]]
  ]},
  {"file":"partition","kind":"rail","title":["站厅分隔栏","Glass divider"],"points":[
    [48,35,"R21",["通长扶手","Continuous rail"],["扶手沿分隔栏通长布置，转角处单独分段。","The top rail follows the divider, with separate corner sections."]],
    [29,63,"R21",["方形立柱","Square post"],["立柱间距决定相邻栏板的分格。","Post spacing sets the panel layout."]],
    [72,47,"R1",["玻璃夹件","Glass clamp"],["夹件将玻璃边部固定在立柱上。","Clamps secure the panel edges to the posts."]],
    [58,74,"M4",["透明栏板","Clear panel"],["透明栏板分隔通道，保持视线通透。","Clear panels separate walkways while preserving sightlines."]]
  ]},
  {"file":"fins","kind":"decor","title":["装饰格栅","Metal fins"],"crop":[20,76],"points":[
    [48,43,"C4",["竖向格栅","Vertical fins"],["竖片按模数排布，间距控制立面通透度。","Fin spacing controls visibility through the screen."]],
    [73,35,"C4",["镂空饰件","Pierced inserts"],["镂空饰件分层布置，形成连续纹样。","Staggered inserts form a repeating pattern."]],
    [77,86,"C2",["底部回弯","Curved return"],["竖片下端弧形回折，形成圆弧收边。","The fins curve back at the base to form a rounded edge."]],
    [86,54,"C4",["石材收口","Stone interface"],["格栅边缘与石材完成面之间预留接缝。","The screen meets the stone finish at a recessed joint."]]
  ]},
  {"file":"column","kind":"entry","title":["入口柱脚","Post bases"],"points":[
    [40,37,"R5",["金属立柱","Metal post"],["立柱沿洞口布置，柱位以轴线定位。","The post centreline locates the frame in the opening."]],
    [47,82,"R5",["柱脚底板","Base plate"],["底板连接立柱与基层，尺寸按节点图核定。","The plate joins the post to the base. Verify dimensions against the detail."]],
    [83,88,"C2",["固定孔位","Fixing holes"],["孔位按中心距和板边距标注。","Locate holes by their centres and edge distances."]],
    [67,72,"R5",["地面交接","Floor interface"],["柱脚收口以地面完成标高为基准。","Finished floor level sets the post trim height."]]
  ]},
  {"file":"lattice","kind":"decor","title":["镂空纹样","Pierced motif"],"crop":[6,75],"points":[
    [30,23,"C4",["镂空回纹","Geometric cut-outs"],["回纹按单元重复，开孔方向与立面图一致。","The geometric motif repeats in the direction shown on the elevation."]],
    [59,24,"C4",["连接杆","Connecting rod"],["连接杆横向贯穿相邻格栅单元。","The rod spans adjacent fins."]],
    [59,65,"C4",["圆角底边","Rounded edge"],["饰件底部采用圆角过渡。","The insert has a rounded lower edge."]],
    [44,58,"C2",["竖片折边","Folded edge"],["折边形成竖向轮廓，宽度见截面图。","The fold defines the fin profile. See the section for its width."]]
  ]},
  {"file":3,"kind":"rail","title":["玻璃栏杆立柱","Glass railing post"],"points":[
    [25,39,"R1",["扶手","Handrail"],["圆管扶手沿楼梯坡度连续布置。","The tubular rail follows the stair pitch."]],
    [44,27,"R1",["分段接缝","Rail joint"],["接缝连接相邻扶手管段。","The joint connects adjacent rail sections."]],
    [51,47,"R1",["盖形螺母","Cap nut"],["圆头封闭外露螺纹，减少勾挂。","The domed cap covers exposed threads."]],
    [44,83,"R1",["玻璃夹","Glass clamp"],["夹件位于栏板边缘，与立柱连接。","Clamps connect the glass edge to the post."]],
    [31,62,"M4",["玻璃上沿","Top edge"],["栏板上沿与扶手平行，按实测坡度放样。","The glass edge follows the measured handrail slope."]]
  ]},
  {"file":20,"kind":"rail","title":["楼梯玻璃护栏","Stair balustrade"],"points":[
    [21,60,"R14",["扶手回弯","Returned end"],["扶手端部向立柱回弯收口。","The handrail returns to the end post."]],
    [36,66,"M4",["斜边玻璃","Raked glass"],["玻璃斜边按楼梯坡度分段放样。","The pane profile follows the stair pitch."]],
    [45,46,"R1",["双夹点立柱","Twin-clamp post"],["立柱上下两处夹件固定栏板。","Upper and lower clamps secure the glass panel."]],
    [9,74,"R14",["踏步前缘","Stair nosing"],["踏步前缘为扶手高度的测量基准。","The stair nosing is the reference for handrail height."]]
  ]},
  {"file":33,"kind":"station","title":["站务客服中心","Service counter"],"points":[
    [23,55,"R3",["低位台面","Lower counter"],["低位服务台预留轮椅靠近空间。","The lower counter accommodates a seated approach."]],
    [39,44,"R3",["内嵌屏幕","Display"],["屏幕开孔按设备外形和安装尺寸定位。","The display cut-out follows the equipment dimensions."]],
    [81,45,"R3",["玻璃挡板","Glass screen"],["透明挡板分隔服务区与操作区。","A transparent screen separates the public and staff areas."]],
    [67,30,"R3",["导向标识","Wayfinding sign"],["竖向标识用于识别站务服务点。","The upright sign identifies the service point."]],
    [59,63,"R3",["台面收口","Counter edge"],["台面转角采用弧形过渡。","A rounded return finishes the counter corner."]]
  ]},
  {"file":"grid","kind":"entry","title":["黑框格栅门","Black-framed doors"],"points":[
    [22,39,"D5",["门扇分格","Glazing bars"],["金属框条将玻璃立面划分为小格。","Metal bars divide the glazed door into smaller sections."]],
    [62,56,"D5",["门扇拉手","Door pull"],["拉手沿活动扇竖框布置。","The handle runs along the door stile."]],
    [28,86,"D5",["下部实板","Lower panel"],["门扇下部实板与上部玻璃分区。","A solid lower panel sits beneath the glazing."]],
    [91,39,"D5",["门框收口","Frame junction"],["门框边缘与墙面饰层交接。","The outer frame meets the wall finish."]]
  ]},
  {"file":42,"kind":"rail","title":["坡道三道扶手","Ramp rails"],"points":[
    [55,27,"R2",["上层扶手","Upper rail"],["上层扶手沿坡道连续设置。","The upper handrail follows the ramp."]],
    [31,57,"R2",["中层扶手","Middle rail"],["中层扶手提供较低的握持位置。","The middle rail offers a lower grip."]],
    [30,14,"R13",["弯顶立柱","Looped post"],["立柱顶部弯折成连续圆弧。","The post forms a continuous loop at the top."]],
    [55,81,"R13",["柱脚底板","Post base"],["底板连接立柱与坡道基层。","The base plate connects the post to the ramp."]]
  ]}
];

;
'use strict';

// Search product fields individually. Joining labels into one string creates
// false matches across two adjacent translations, and loses word order freedom.
function createProductSearch(materials, families) {
  const normalize = text => text.normalize('NFKC').toLowerCase().replace(/[‘’']/g, '');
  const terms = text =>
    normalize(text)
      .split(/[\s,，、;；/·–—-]+/u)
      .filter(Boolean);
  const compact = text => terms(text).join('');
  const names = new Map(families.map(([key, ...labels]) => [key, labels]));
  const entries = materials.map(item => ({
    item,
    key: item.id.toLowerCase(),
    names: [...item.label, ...(item.aliases || [])].map(compact),
    fields: [...item.hint, ...item.what, ...item.use, ...item.types.flat(), ...names.get(item.group)].map(
      compact
    )
  }));
  return function search(query, group, eligible) {
    const words = [...new Set(terms(query))];
    const full = words.join('');
    const groups = group ? new Set(group.split(' ')) : null;
    const matches = [];
    for (const { item, key, names, fields } of entries) {
      if ((groups && !groups.has(item.group)) || !eligible(item.id)) continue;
      let score = 0;
      if (full === key) score = 1000;
      else if (names.includes(full)) score = 500;
      else {
        for (const word of words) {
          if (word === key) score += 100;
          else if (names.includes(word)) score += 15;
          else if (names.some(value => value.includes(word))) score += 6;
          else if (fields.some(value => value.includes(word))) score += 1;
          else {
            score = -1;
            break;
          }
        }
      }
      if (score >= 0) matches.push({ item, score });
    }
    return matches.sort((a, b) => b.score - a.score).map(entry => entry.item);
  };
}

function installCatalogue({
  byId: $,
  make,
  all,
  t,
  button,
  icon,
  notify,
  copyText,
  materials,
  product,
  shotsFor,
  thumbFor,
  sheet,
  body,
  foot,
  heading,
  present,
  backToCatalogue,
  viewList,
  openProduct,
  openList,
  addGroup,
  contains,
  availableOnline,
  unitName
}) {
  const families = [
    ['', '全部分类', 'All categories'],
    ['rail', '栏杆扶手', 'Railings'],
    ['door', '门系统', 'Doors'],
    ['desk barrier amenity floor canopy', '车站设施', 'Station fittings'],
    ['canopy', '出入口罩棚', 'Entrance canopies'],
    ['desk', '服务台', 'Counters'],
    ['barrier', '分流设施', 'Barriers'],
    ['amenity', '乘客设施', 'Amenities'],
    ['floor', '防汛地面', 'Flood and floor'],
    ['custom decor', '定制加工', 'Custom metalwork'],
    ['custom', '定制构件', 'Custom parts'],
    ['decor', '装饰格栅', 'Decorative screens'],
    ['steel aluminium glass openings', '工程材料', 'Materials'],
    ['steel', '钢材', 'Steel'],
    ['aluminium', '铝材', 'Aluminium'],
    ['glass', '玻璃', 'Glass'],
    ['openings', '铝门窗', 'Windows']
  ];
  let search;
  const selection = new Set();
  const filters = { group: '', word: '', online: false };
  const max = 3;
  const channel = id => (availableOnline(id) ? t('在线询价', 'Online RFQ') : t('微信询价', 'WeChat'));
  const canCompare = () => selection.size >= 2;
  const countText = () => t('对比产品', 'Compare') + (selection.size ? ' (' + selection.size + ')' : '');
  const itemName = id => product(id).name();
  const displayLink = hash => {
    const link = new URL(document.querySelector('link[rel=canonical]')?.href || location.href);
    link.search = '';
    link.hash = hash;
    return link.href;
  };
  function thumb(item) {
    const cover = make('span', undefined, 'thumb');
    cover.setAttribute('aria-hidden', 'true');
    const shot = shotsFor(item.id)[0];
    if (shot) cover.append(thumbFor(shot));
    else if (['steel', 'aluminium', 'glass', 'openings'].includes(item.group)) {
      cover.classList.add('crop', item.group);
      cover.append(make('span'));
    } else {
      cover.classList.add('code-thumb');
      const drawing = 'drawing-' + item.id;
      if ($(drawing)) cover.append(icon(drawing));
      else cover.textContent = item.id;
    }
    return cover;
  }

  function updateSelection() {
    $('compare-label').textContent = countText();
    for (const control of all('[data-compare-id]', sheet)) {
      const id = control.dataset.compareId,
        checked = selection.has(id);
      if (control.getAttribute('aria-pressed') === String(checked)) continue;
      control.setAttribute('aria-pressed', String(checked));
      control.querySelector('use').setAttribute('href', checked ? '#tick' : '#plus');
      control.closest('.catalogue-entry')?.classList.toggle('selected', checked);
    }
    const compare = $('compare-start');
    if (compare) {
      const detail = sheet.dataset.view === 'detail';
      compare.disabled = !canCompare() && !(detail && selection.size === 1);
      compare.textContent = detail && selection.size === 1 ? t('再选一项', 'Select another') : countText();
    }
    const status = $('compare-status');
    if (status)
      status.textContent = selection.size
        ? t('已选 ' + selection.size + ' / ' + max + ' 项', 'Selected ' + selection.size + ' of ' + max)
        : t('可对比 2–3 种产品', 'Compare 2–3 products');
    const picks = $('compare-picks');
    if (picks) {
      picks.replaceChildren(
        ...[...selection].map(id => {
          const remove = button(id, 'chosen-product', () => {
            selection.delete(id);
            updateSelection();
            ($('compare-picks').firstElementChild || $('catalogue-search')).focus();
          });
          remove.title = itemName(id);
          remove.setAttribute(
            'aria-label',
            id + ' · ' + t('移出对比', 'Remove from comparison') + ' · ' + itemName(id)
          );
          remove.append(icon('x'));
          return remove;
        })
      );
    }
  }
  function toggleFor(id) {
    const control = button(undefined, 'compare-toggle', () => {
      if (selection.has(id)) selection.delete(id);
      else if (selection.size < max) selection.add(id);
      else {
        const status = $('compare-status');
        const text = t('已满 3 项，请先移除一项。', 'Remove one of the three to switch.');
        if (status) status.textContent = text;
        else notify(text);
        return;
      }
      updateSelection();
    });
    const label = t('对比', 'Compare');
    control.dataset.compareId = id;
    control.append(icon('plus'), make('span', label));
    control.setAttribute('aria-label', label + ' · ' + itemName(id));
    return control;
  }
  function productInfo(item) {
    const info = make('div', undefined, 'product-tools');
    const code = make('span', item.id, 'product-code');
    const compare = button(t('查看对比', 'View comparison'), 'link', () =>
      canCompare() ? openComparison() : openCatalogue('')
    );
    compare.id = 'compare-start';
    const family = families.find(([key]) => key === item.group);
    info.append(
      code,
      make('span', t(family[1], family[2]), 'product-group'),
      make('span', channel(item.id), 'channel'),
      toggleFor(item.id),
      compare
    );
    return info;
  }
  function catalogueItem(item) {
    const entry = make('div', undefined, 'catalogue-entry');
    const link = button(undefined, 'catalogue-item', () => openProduct(item.id));
    const words = make('span', undefined, 'catalogue-words');
    const meta = make('span', undefined, 'catalogue-meta');
    meta.append(make('span', item.id, 'product-code'), make('span', channel(item.id), 'channel'));
    words.append(meta, make('b', item.name()), make('small', t(...item.use)));
    link.append(thumb(item), words, icon('arrow'));
    entry.append(link, toggleFor(item.id));
    return entry;
  }
  function openCatalogue(query) {
    if (typeof query === 'string') Object.assign(filters, { word: query.trim(), group: '', online: false });
    present(() => {
      sheet.dataset.view = 'catalogue';
      heading(t('产品目录', 'Product catalogue'));
      const tools = make('div', undefined, 'catalogue-tools');
      const input = make('input');
      input.type = 'search';
      input.id = 'catalogue-search';
      input.maxLength = 60;
      input.value = filters.word;
      input.placeholder = t('产品、编号或用途', 'Product, code or use');
      const label = make('label', t('搜索中英文产品', 'Search in English or Chinese'), 'search-label');
      label.htmlFor = input.id;
      const categories = make('select');
      categories.id = 'catalogue-group';
      categories.setAttribute('aria-label', t('按类别筛选', 'Filter by category'));
      for (const [id, zh, en] of families) categories.add(new Option(t(zh, en), id));
      categories.value = filters.group;
      const count = make('p', undefined, 'sheet-fine');
      count.setAttribute('role', 'status');
      const online = make('input');
      online.type = 'checkbox';
      online.id = 'catalogue-online';
      online.checked = filters.online;
      const only = make('label', undefined, 'only-online');
      only.append(online, make('span', t('仅在线询价', 'Online RFQ only')));
      only.hidden = !document.body.classList.contains('online');
      const results = make('div', undefined, 'catalogue');
      // Reuse localized buttons and thumbnails for the life of this catalogue.
      const entries = new Map();
      let previous;
      const reset = button(t('清除搜索与筛选', 'Clear search and filters'), 'outline', () => {
        Object.assign(filters, { group: '', word: '', online: false });
        input.value = categories.value = '';
        online.checked = false;
        fill();
        input.focus();
      });
      function fill() {
        search ??= createProductSearch(materials, families);
        const items = search(filters.word, filters.group, id => !filters.online || availableOnline(id));
        const order = items.map(item => item.id).join(',');
        if (order === previous) return;
        previous = order;
        count.textContent = items.length
          ? t(
              '找到 ' + items.length + ' 种产品',
              items.length + (items.length === 1 ? ' product' : ' products')
            )
          : t('没有匹配项，请调整搜索词或筛选。', 'No matching products. Try fewer words or clear filters.');
        reset.hidden = items.length > 0;
        results.replaceChildren(
          ...items.map(item => {
            if (!entries.has(item.id)) entries.set(item.id, catalogueItem(item));
            return entries.get(item.id);
          })
        );
        updateSelection();
      }
      const onQuery = event => {
        if (event.isComposing) return;
        filters.word = input.value;
        fill();
      };
      input.oninput = onQuery;
      input.addEventListener('compositionend', onQuery);
      categories.onchange = () => {
        filters.group = categories.value;
        fill();
      };
      online.onchange = () => {
        filters.online = online.checked;
        fill();
      };
      const meta = make('div', undefined, 'catalogue-count');
      meta.append(count, only);
      tools.append(input, categories);
      body.append(label, tools, meta, reset, results);
      const summary = make('div', undefined, 'compare-info');
      const status = make('span');
      status.id = 'compare-status';
      status.setAttribute('role', 'status');
      const picks = make('div');
      picks.id = 'compare-picks';
      picks.setAttribute('role', 'group');
      picks.setAttribute('aria-label', t('已选产品', 'Selected products'));
      summary.append(status, picks);
      const compare = button(undefined, 'primary', () => openComparison());
      compare.id = 'compare-start';
      foot.append(summary, viewList(), compare);
      fill();
    });
  }
  function openComparison(ids) {
    if (ids) {
      const codes = [...new Set(ids)];
      if (codes.length < 2 || codes.length > max || codes.some(code => !product(code))) return false;
      selection.clear();
      for (const code of codes) selection.add(code);
      updateSelection();
    }
    if (!canCompare()) {
      openCatalogue();
      return true;
    }
    present(() => {
      const codes = [...selection];
      sheet.dataset.view = 'compare';
      heading(t('产品对比', 'Product comparison'));
      const matrix = make('div', undefined, 'comparison');
      matrix.style.setProperty('--items', codes.length);
      const heads = make('div', undefined, 'comparison-head');
      for (const code of codes) {
        const item = product(code);
        const link = button(undefined, 'comparison-product', () => openProduct(code));
        const info = make('span');
        info.append(make('span', item.id, 'product-code'), make('b', item.name()));
        link.append(thumb(item), info, icon('arrow'));
        heads.append(link);
      }
      matrix.append(heads);
      const fields = [
        [t('适用位置', 'Typical uses'), m => t(...m.use)],
        [t('询价所需信息', 'What to specify'), m => m.prompt()],
        [t('默认单位', 'Default unit'), m => unitName(m.unit)],
        [t('量尺提示', 'Measuring tips'), m => t(...m.tip)],
        [t('询价渠道', 'Quote method'), m => channel(m.id)]
      ];
      for (const [title, get] of fields) {
        const section = make('section', undefined, 'comparison-group');
        const values = make('dl');
        for (const code of codes) {
          const pair = make('div'),
            item = product(code);
          pair.append(make('dt', code + ' · ' + item.name()), make('dd', get(item)));
          values.append(pair);
        }
        section.append(make('h3', title), values);
        matrix.append(section);
      }
      body.append(matrix);
      const pending = codes.filter(id => !contains(id));
      const note = make(
        'p',
        codes.every(availableOnline)
          ? t('所选产品均支持在线询价。', 'Each selected product supports online enquiries.')
          : t(
              '含微信询价产品，合并后整单通过微信发送。',
              'This selection includes WeChat items. Send the combined list by WeChat.'
            ),
        'sheet-tip'
      );
      if (pending.length < codes.length)
        note.append(
          ' ' + t('已在清单中的产品不会重复添加。', 'Products already in the list will not be added twice.')
        );
      body.append(note);
      if (location.protocol === 'https:')
        body.append(
          button(t('复制对比链接', 'Copy comparison link'), 'link', () =>
            copyText(displayLink('compare-' + codes.join(',')))
          )
        );
      const edit = button(t('修改选择', 'Edit selection'), 'outline', () => {
        if (backToCatalogue()) return;
        openCatalogue();
      });
      const proceed = button(
        pending.length ? t('加入询价清单', 'Add to RFQ') : t('查看询价清单', 'View RFQ list'),
        'primary',
        () => {
          if (addGroup(codes, '', { skipExisting: true })) openList();
        }
      );
      foot.append(edit, proceed);
    });
    return true;
  }
  function refresh() {
    updateSelection();
  }
  $('product-finder').onsubmit = e => {
    e.preventDefault();
    openCatalogue($('finder-input').value);
  };
  $('compare-open').onclick = () => openComparison();
  // Editions without guide pages open the matching part of the catalogue instead.
  const systems = {
    railings: 'rail',
    doors: 'door',
    transit: 'desk barrier amenity floor canopy',
    materials: 'steel aluminium glass openings',
    custom: 'custom decor'
  };
  for (const card of all('[data-system]:not([data-guide])'))
    card.onclick = e => {
      e.preventDefault();
      Object.assign(filters, { word: '', group: systems[card.dataset.system], online: false });
      openCatalogue();
    };
  $('choose-another').onclick = () => openCatalogue('');
  for (const link of all('[data-catalogue]:not([type="submit"])')) link.onclick = () => openCatalogue('');
  return { openCatalogue, openComparison, productInfo, refresh, displayLink, canCompare };
}

;
'use strict';
// A short burst of welding sparks answers a completed action. It never plays on its own.
function weldSparks(target) {
  if (!target || matchMedia('(prefers-reduced-motion:reduce)').matches || !target.animate) return;
  const box = target.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'sparks';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.left = box.left + box.width / 2 + 'px';
  layer.style.top = box.top + box.height / 2 + 'px';
  (target.closest('dialog[open]') || document.body).append(layer);
  for (let i = 0; i < 16; i++) {
    const spark = document.createElement('i'),
      angle = Math.PI * (1.05 + 0.9 * Math.random()),
      reach = 34 + Math.random() * 62;
    const x = Math.cos(angle) * reach,
      y = Math.sin(angle) * reach,
      turn = (Math.atan2(y, x) * 180) / Math.PI;
    layer.append(spark);
    spark.animate(
      [
        { transform: 'rotate(' + turn + 'deg) scaleX(.4)', opacity: 1 },
        {
          transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + turn + 'deg) scaleX(1)',
          opacity: 1,
          offset: 0.55
        },
        {
          transform: 'translate(' + x * 1.25 + 'px,' + (y * 0.75 + 46) + 'px) rotate(75deg) scaleX(.3)',
          opacity: 0
        }
      ],
      { duration: 620 + Math.random() * 380, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'forwards' }
    );
  }
  setTimeout(() => layer.remove(), 1100);
}

function installDetails({
  byId: $,
  all,
  make,
  t,
  add,
  notify,
  product,
  icon,
  button,
  show,
  copyText,
  materials,
  projects,
  shotFor,
  shotsFor,
  pictureFor,
  thumbFor,
  openPhoto,
  openSet,
  openList,
  addGroup,
  contains,
  availableOnline,
  unitName
}) {
  const sheet = $('sheet'),
    body = $('sheet-body'),
    foot = $('sheet-actions'),
    back = $('sheet-back');
  let trail = [],
    redraw = null;
  const say = pair => t(...pair);
  const block = (title, ...nodes) => {
    const s = make('section', undefined, 'sheet-block');
    s.append(make('h3', title), ...nodes);
    return s;
  };
  const list = (items, cls) => {
    const ul = make('ul', undefined, cls);
    for (const x of items) {
      const li = make('li');
      li.append(x);
      ul.append(li);
    }
    return ul;
  };
  const cite = keys => {
    const p = make('p', undefined, 'sheet-refs');
    for (const key of keys) {
      const [label, url] = references[key],
        a = make('a', say(label) + ' ↗');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      p.append(a);
    }
    return p;
  };
  function present(draw, { keep = false, restore } = {}) {
    if (!keep && sheet.open && redraw) {
      const controls = all('button,a,input,select', body);
      const index = controls.indexOf(document.activeElement);
      trail.push({
        draw: redraw,
        view: sheet.dataset.view,
        index,
        top: body.scrollTop
      });
    }
    if (!sheet.open) trail = [];
    sheet.dataset.view = 'detail';
    delete sheet.dataset.product;
    redraw = draw;
    body.replaceChildren();
    foot.replaceChildren();
    draw();
    catalogue.refresh();
    back.hidden = !trail.length;
    const previous = restore && all('button,a,input,select', body)[restore.index];
    show(sheet, { focus: previous || $('sheet-title') });
    body.scrollTop = restore?.top || 0;
    if (previous) previous.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  back.onclick = () => {
    const last = trail.pop();
    if (last?.view === 'compare' && !catalogue.canCompare()) {
      if (!backToCatalogue()) openCatalogue('');
      return;
    }
    if (last) present(last.draw, { keep: true, restore: last });
  };
  sheet.addEventListener('close', () => {
    if (!sheet.open) {
      redraw = null;
      trail = [];
    }
  });
  const heading = (title, note) => {
    $('sheet-title').textContent = title;
    if (note) body.append(make('p', note, 'sheet-lead'));
  };
  const viewList = () => button(t('查看询价清单', 'View RFQ list'), 'outline', openList);
  function addButton(id, spec) {
    const b = button(t('加入询价清单', 'Add to list'), 'primary', () => {
      if (!add(id, spec())) return;
      b.textContent = t('已加入，再加一行', 'Added. Add another');
      weldSparks(b);
      notify(product(id).name() + t('已加入清单', ' added to list'));
    });
    return b;
  }
  const productLink = id => {
    const b = button(undefined, 'chip', () => openProduct(id));
    b.append(make('span', product(id).name()), icon('arrow'));
    return b;
  };
  function photoStrip(shots) {
    const strip = make('div', undefined, 'sheet-photos');
    shots.slice(0, 8).forEach((shot, i) => {
      const b = button(undefined, 'sheet-photo', () => openSet(shots, i));
      b.setAttribute('aria-label', t('放大查看', 'View photo · ') + shot.title());
      b.setAttribute('aria-haspopup', 'dialog');
      b.dataset.photo = shot.file;
      const caption = make('span', shot.title());
      caption.append(icon('zoom'));
      b.append(pictureFor(shot.file), caption);
      strip.append(b);
    });
    return strip;
  }
  function openProduct(id, fromPhoto) {
    let choice = -1;
    present(() => {
      const item = product(id),
        note = item;
      sheet.dataset.product = id;
      heading(item.name());
      const intro = make('div', undefined, 'product-intro');
      intro.append(catalogue.productInfo(item), make('p', say(note.what), 'sheet-lead'));
      body.append(intro);
      const examples = closeUps.filter(c => c.points.some(p => p[2] === id)).map(c => shotFor(c.file));
      const shots = [...new Set([...examples, ...shotsFor(id)])]
        .sort((a, b) => Number(b.file === fromPhoto) - Number(a.file === fromPhoto))
        .map(shot => (shot.id === id ? shot : { ...shot, id, example: true }));
      if (shots.length) {
        const photos = photoStrip(shots);
        const noteText = shots.some(s => s.example)
          ? t('应用示意，规格以图纸为准。', 'Illustrative applications. See drawings for specifications.')
          : '';
        const media = make('div', undefined, 'product-media');
        media.append(photos);
        if (noteText) media.append(make('p', noteText, 'sheet-fine'));
        body.append(media);
      }
      const types = make('div', undefined, 'type-picker');
      types.setAttribute('role', 'group');
      types.setAttribute('aria-label', t('选型参考', 'Configuration examples'));
      const status = make('p', undefined, 'sheet-fine');
      status.setAttribute('role', 'status');
      const addLine = addButton(id, () => (choice < 0 ? '' : say(item.types[choice])));
      function selectType(n) {
        choice = n;
        [...types.children].forEach((el, k) => el.setAttribute('aria-pressed', String(k === n)));
        status.textContent =
          n < 0
            ? t('选中后随产品加入清单。', 'Optional. Included when you add the product.')
            : t('将写入清单　', 'For your list · ') + say(item.types[n]);
        addLine.textContent = t('加入询价清单', 'Add to list');
      }
      item.types.forEach((pair, n) => {
        const option = button(say(pair), 'type-option', () => selectType(choice === n ? -1 : n));
        option.prepend(icon('tick'));
        types.append(option);
      });
      selectType(choice);
      const picker = block(t('选型参考', 'Options'), types, status);
      picker.querySelector('h3').append(make('small', t('默认单位 · ', 'Unit · ') + unitName(item.unit)));
      body.append(picker);
      body.append(block(t('常见位置', 'Typical locations'), make('p', say(note.use))));
      const wanted = item.prompts();
      body.append(block(t('询价参数', 'Enquiry details'), list(wanted, 'ticks')));
      const tip = make('p', say(note.tip), 'sheet-tip');
      body.append(block(t('尺寸复核', 'Dimensions'), tip));
      if (note.std) {
        const rules = note.std.map(key => {
          const div = make('div');
          div.append(make('p', say(codeNotes[key].text)), cite(codeNotes[key].refs));
          return div;
        });
        const sources = make('details', undefined, 'sheet-block product-sources');
        const summary = make('summary', t('标准与依据', 'Codes and sources'));
        summary.append(icon('down'));
        sources.append(
          summary,
          ...rules,
          make(
            'p',
            t('以项目设计及当地适用规范为准。', 'Project documents and applicable local codes govern.'),
            'sheet-fine'
          )
        );
        body.append(sources);
      }
      const used = projects.filter(row => row[7].split(' ').includes(id));
      if (used.length)
        body.append(
          block(
            t('列有同类产品的工程', 'Projects listing this type'),
            list(
              used.map(row => button(t(row[2], row[3]), 'link', () => openProject(row[0]))),
              'plain'
            )
          )
        );
      const related = {
        M4: ['R1', 'R21', 'R20', 'D5'],
        R20: ['R5', 'M4', 'R21'],
        C4: ['C2', 'C1', 'M5'],
        R21: ['R1', 'R6', 'M4']
      };
      const near =
        related[id]?.map(product) || materials.filter(m => m.group === item.group && m.id !== id).slice(0, 4);
      if (near.length) {
        const row = make('div', undefined, 'chips');
        row.append(...near.map(m => productLink(m.id)));
        body.append(block(t('关联产品', 'Related products'), row));
      }
      const share = button(t('复制产品链接', 'Copy link'), 'link', () => {
        copyText(catalogue.displayLink('product-' + id), {
          success: t('产品链接已复制', 'Product link copied')
        });
      });
      share.prepend(icon('copy-icon'));
      if (location.protocol === 'https:') foot.append(share);
      foot.append(viewList(), addLine);
    });
  }
  function openProject(id) {
    present(() => {
      const row = projects.find(p => p[0] === id),
        note = projectNotes[id],
        codes = row[7] ? row[7].split(' ') : [];
      heading(
        t(row[2], row[3]),
        t(row[4], row[5]) + (row[4] === note.place[0] ? '' : ' · ' + say(note.place))
      );
      if (row[9]) {
        const b = button(undefined, 'sheet-hero', () => openPhoto(row[9]));
        b.setAttribute('aria-label', t('查看实拍 · ', 'View photograph · ') + t(row[2], row[3]));
        b.append(pictureFor(row[9]));
        body.append(b);
      }
      if (note.facts.length) {
        const facts = make('dl', undefined, 'facts');
        for (const [name, value] of note.facts) {
          const div = make('div');
          div.append(make('dt', say(name)), make('dd', say(value)));
          facts.append(div);
        }
        body.append(facts);
      }
      body.append(make('p', say(note.text)));
      if (note.refs.length) body.append(cite(note.refs));
      body.append(
        make(
          'p',
          note.refs.length
            ? t(
                '公开报道按项目名称查得，介绍的是整个项目。立圣的供货范围以公司资料为准，未据此推断数量、金额或验收。',
                'Reports were matched by project name and describe the whole project. Lisheng’s scope follows the company’s own records. Quantities, value and acceptance are not implied.'
              )
            : t(
                '暂未找到可公开核对的项目报道，这里只列公司提供的名称和范围。',
                'No public report was found for this project. Only the name and scope supplied by the company are shown.'
              ),
          'sheet-fine'
        )
      );
      if (codes.length) {
        const row2 = make('div', undefined, 'chips');
        row2.append(...codes.map(productLink));
        body.append(block(t('涉及的产品', 'Products involved'), row2));
        foot.append(
          viewList(),
          button(t('按同类项目询价', 'Request something similar'), 'primary', () => {
            const spec =
              t('参考', 'Reference: ') +
              t(row[2], row[3]) +
              ' · ' +
              t('按本项目图纸', 'use my project drawings');
            if (addGroup(codes, spec)) openList();
          })
        );
      } else {
        foot.append(
          button(t('看看全部产品', 'Browse all products'), 'outline', () => openCatalogue()),
          viewList()
        );
      }
      const order = projects.map(p => p[0]),
        at = order.indexOf(id),
        next = projects[(at + 1) % projects.length];
      body.append(
        button(t('下一个项目　', 'Next project　') + t(next[2], next[3]), 'text-link', () => {
          redraw = null;
          openProject(next[0]);
        })
      );
    });
  }
  function backToCatalogue() {
    const previous = trail.findLastIndex(page => page.view === 'catalogue');
    if (previous < 0) {
      trail = [];
      redraw = null;
      return false;
    }
    const [last] = trail.splice(previous);
    present(last.draw, { keep: true, restore: last });
    return true;
  }
  const catalogue = installCatalogue({
    byId: $,
    make,
    all,
    t,
    button,
    icon,
    notify,
    copyText,
    materials,
    product,
    shotsFor,
    thumbFor,
    sheet,
    body,
    foot,
    heading,
    present,
    backToCatalogue,
    viewList,
    openProduct,
    openList,
    addGroup,
    contains,
    availableOnline,
    unitName
  });
  const { openCatalogue, openComparison } = catalogue;
  const registeredName = $('about-h').dataset.zhEn || $('about-h').textContent;
  function openCredential(index) {
    present(
      () => {
        sheet.dataset.view = 'credential';
        sheet.scrollTop = 0;
        const cert = credentialNotes[index];
        const card = all('#qualifications .credentials > div')[index];
        const management = cert.registry === 'cnca';
        const holder = make('span', $('about-h').textContent);
        if (holder.textContent !== registeredName) {
          const registered = make('span', registeredName, 'credential-registered');
          registered.lang = 'zh-Hans';
          holder.append(registered);
        }
        const code = document.querySelector('.registry [data-copy]').dataset.copy;
        const [registry, url] = references[cert.registry];
        const title = card.querySelector('strong').textContent;
        heading(title + (management ? t('认证', ' certification') : ''));
        $('sheet-title').prepend(icon(cert.icon || 'i-award'));

        const record = make('dl', undefined, 'credential-record');
        function field(label, ...values) {
          const row = make('div');
          const value = make('dd');
          value.append(...values);
          row.append(make('dt', label), value);
          record.append(row);
        }
        const date = iso => {
          const time = make('time', iso.replaceAll('-', '.'));
          time.dateTime = iso;
          return time;
        };
        const copyCode = button(undefined, 'credential-copy', () =>
          copyText(code, { success: t('统一社会信用代码已复制', 'Credit code copied') })
        );
        copyCode.append(icon('copy-icon'), t('复制', 'Copy'));
        copyCode.setAttribute('aria-label', t('复制信用代码', 'Copy credit code'));
        const credit = make('div', undefined, 'credential-code');
        credit.append(make('span', code), copyCode);
        field(t('持证单位', 'Certificate holder'), holder);
        field(t('统一社会信用代码', 'Unified social credit code'), credit);
        if (management) field(t('认证标准', 'Standard'), card.querySelector('small').textContent);
        const scope = management
          ? t('认证范围', 'Certified scope')
          : cert.id === 'labour'
            ? t('资质类别及等级', 'Category and grade')
            : t('许可范围', 'Licensed activity');
        field(scope, say(cert.scope));
        const period = make('span', undefined, 'validity');
        if (cert.from) period.append(date(cert.from), t(' 至 ', ' to '));
        period.append(date(cert.until));
        field(cert.from ? t('证载有效期', 'Listed validity') : t('证载有效期至', 'Listed expiry'), period);
        body.append(record, make('p', say(cert.note), 'credential-note'));

        const lookup = make('section', undefined, 'credential-lookup');
        const link = make('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.append(make('span', say(registry)), icon('ne'));
        const instructions = management
          ? t(
              '可按企业全称查询认证信息。证书状态以认证机构公布的信息为准。',
              'Search by registered company name. Confirm the current status with the certification body.'
            )
          : t(
              '请使用企业全称或统一社会信用代码查询。证书状态以发证机关公布的信息为准。',
              'Search by company name or credit code. Confirm the current status with the issuing authority.'
            );
        lookup.append(make('h3', t('核实', 'Verification')), link, make('p', instructions));
        body.append(lookup);

        const total = credentialNotes.length;
        const move = step => () => openCredential((index + total + step) % total);
        const previous = button(undefined, 'credential-nav', move(-1));
        const next = button(undefined, 'credential-nav', move(1));
        previous.append(icon('left'), make('span', t('上一项', 'Previous')));
        next.append(make('span', t('下一项', 'Next')), icon('right'));
        const counter = make('span', undefined, 'credential-index');
        const number = n => String(n).padStart(2, '0');
        counter.append(make('b', number(index + 1)), ' / ' + number(total));
        foot.append(previous, counter, next);
      },
      { keep: true }
    );
  }
  const prepared = processNotes.map(() => new Set());
  function openStep(index) {
    present(() => {
      const note = processNotes[index],
        item = all('[data-step]')[index].closest('li'),
        done = prepared[index];
      heading(item.querySelector('h3').textContent, item.querySelector('p').textContent);
      const status = make('p', undefined, 'sheet-fine');
      status.setAttribute('role', 'status');
      const box = make('div', undefined, 'prep');
      const tell = () => {
        status.textContent =
          done.size === note.give.length
            ? t('这一步的资料齐了。', 'Everything for this step is ready.')
            : t(
                '已备 ' + done.size + ' / ' + note.give.length + ' 项',
                done.size + ' of ' + note.give.length + ' ready'
              );
      };
      note.give.forEach((pair, i) => {
        const label = make('label'),
          tick = make('input');
        tick.type = 'checkbox';
        tick.checked = done.has(i);
        tick.onchange = () => {
          if (tick.checked) done.add(i);
          else done.delete(i);
          tell();
          if (done.size === note.give.length) weldSparks(tick);
        };
        label.append(tick, make('span', say(pair)));
        box.append(label);
      });
      tell();
      body.append(
        block(t('您可以先备好', 'What to prepare'), box, status),
        block(t('这一步要谈定', 'Settle at this step'), make('p', say(note.settle))),
        block(t('容易忽略', 'Often missed'), make('p', say(note.watch), 'sheet-tip'))
      );
      foot.append(
        button(t('复制这份准备清单', 'Copy this checklist'), 'outline', () =>
          copy(
            item.querySelector('h3').textContent +
              '\n' +
              note.give.map((p, i) => (done.has(i) ? '☑ ' : '□ ') + say(p)).join('\n')
          )
        )
      );
      if (index < processNotes.length - 1)
        foot.append(
          button(t('下一步', 'Next step'), 'primary', () => {
            redraw = null;
            openStep(index + 1);
          })
        );
      else foot.append(button(t('打开询价清单', 'Open RFQ list'), 'primary', openList));
    });
  }
  const copy = text => copyText(text);
  all('[data-copy]').forEach(b => {
    b.onclick = () => copy(b.dataset.copy);
  });
  all('[data-cred]').forEach(b => {
    b.onclick = () => openCredential(+b.dataset.cred);
  });
  all('[data-certificate]').forEach(b => {
    b.onclick = () => openCredential(+b.dataset.certificate);
  });
  all('[data-step]').forEach(b => {
    b.onclick = () => openStep(+b.dataset.step);
  });
  all('[data-product]').forEach(b => {
    b.onclick = () => openProduct(b.dataset.product);
  });

  // Coordinates refer to the original field photo. A portrait can show a
  // closer crop on the page, while the viewer always retains the full photo.
  const stage = $('closeup-photo'),
    tabs = $('closeup-tabs'),
    chooser = $('closeup-kind');
  const seen = new Set();
  const total = closeUps.reduce((n, c) => n + c.points.length, 0);
  const meter = $('closeup-meter');
  meter.max = total;
  const params = new URLSearchParams(location.search);
  const requested = closeUps.find(c => String(c.file) === params.get('diagram'));
  const mark = Number(params.get('point'));
  let view = requested || closeUps[0],
    selectedPoint =
      requested && Number.isInteger(mark) && mark >= 1 && mark <= requested.points.length ? mark - 1 : 0,
    visible = closeUps;
  const position = n => String(n).padStart(2, '0');
  const nameOf = c => (c.file === 'arch' ? product('R20').name() : say(c.title));
  function showPoint(i, focus = false) {
    selectedPoint = i;
    const [, , id, title, text] = view.points[i];
    const dots = all('.dot', stage);
    for (const buttons of [dots, all('#closeup-list button')]) {
      buttons.forEach((b, n) => b.setAttribute('aria-pressed', String(i === n)));
    }
    const more = button(product(id).name(), 'field-product', () => openProduct(id, view.file));
    more.setAttribute('aria-haspopup', 'dialog');
    more.prepend(make('small', t('查看产品', 'Details')));
    more.append(icon('arrow'));
    const head = make('h4', say(title));
    head.prepend(make('span', position(i + 1)));
    $('closeup-text').replaceChildren(head, make('p', say(text)), more);
    seen.add(view.file + '-' + i);
    meter.value = seen.size;
    $('closeup-progress').textContent = t(
      '已看 ' + seen.size + ' / ' + total + ' 处',
      seen.size + ' / ' + total + ' viewed'
    );
    if (focus) dots[i].focus({ preventScroll: true });
    if (seen.size === total && !showPoint.done) {
      showPoint.done = true;
      weldSparks(meter);
    }
  }
  const tiles = closeUps.map(c => {
    const b = button(undefined, 'field-thumb', () => showCloseUp(c));
    b.append(pictureFor(c.file, { cover: true, thumbnail: true }), make('span'));
    tabs.append(b);
    return b;
  });
  function showCloseUp(c, initial = 0, focus = false) {
    view = c;
    const active = tiles[closeUps.indexOf(c)];
    tiles.forEach(b => b.setAttribute('aria-pressed', String(b === active)));
    if (focus) active.focus({ preventScroll: true });
    if (
      active.offsetLeft < tabs.scrollLeft ||
      active.offsetLeft + active.offsetWidth > tabs.scrollLeft + tabs.clientWidth
    ) {
      tabs.scrollLeft = active.offsetLeft - (tabs.clientWidth - active.offsetWidth) / 2;
    }
    $('closeup-index').textContent = position(visible.indexOf(c) + 1);
    $('closeup-count').textContent = ' / ' + position(visible.length);
    $('closeup-title').textContent = nameOf(c);
    const [w, h] = stationPhotos.images[c.file];
    const [top, height] = c.crop || [0, 100];
    stage.style.aspectRatio = w + ' / ' + (h * height) / 100;
    const old = stage.querySelector('img');
    if (old?.dataset.file !== String(c.file)) {
      const image = pictureFor(c.file, { cover: true, full: true });
      image.dataset.file = c.file;
      image.style.height = 10000 / height + '%';
      image.style.top = (-100 * top) / height + '%';
      stage.replaceChildren(image);
    } else stage.replaceChildren(old);
    stage.firstChild.alt = nameOf(c);
    $('closeup-list').replaceChildren(
      ...c.points.map(([x, y, , title], n) => {
        const dot = button(String(n + 1), 'dot', () => showPoint(n));
        dot.style.left = x + '%';
        dot.style.top = (100 * (y - top)) / height + '%';
        dot.setAttribute('aria-label', n + 1 + ' · ' + say(title));
        dot.setAttribute('aria-controls', 'closeup-text');
        stage.append(dot);
        const b = button(undefined, 'field-part', () => showPoint(n));
        b.append(make('i', String(n + 1)), make('span', say(title)));
        b.setAttribute('aria-controls', 'closeup-text');
        return b;
      })
    );
    showPoint(initial);
  }
  function drawCloseUps() {
    visible = closeUps.filter(c => !chooser.value || c.kind === chooser.value);
    tiles.forEach((b, i) => {
      b.hidden = !visible.includes(closeUps[i]);
      b.lastChild.textContent = say(closeUps[i].title);
    });
    for (const id of ['closeup-prev', 'closeup-next']) $(id).disabled = visible.length < 2;
    if (visible.includes(view)) showCloseUp(view, selectedPoint);
    else showCloseUp(visible[0]);
  }
  const permalink = $('closeup-copy-link');
  permalink.hidden = location.protocol !== 'https:' || !document.body.hasAttribute('data-home');
  permalink.onclick = () => {
    const url = new URL(document.querySelector('link[rel=canonical]').href);
    url.searchParams.set('diagram', view.file);
    url.searchParams.set('point', selectedPoint + 1);
    url.hash = 'closeup';
    copyText(url.href, { success: t('已复制当前标注的链接。', 'Link to this detail copied.') });
  };
  chooser.onchange = drawCloseUps;
  const step = n => showCloseUp(visible[(visible.indexOf(view) + n + visible.length) % visible.length]);
  $('closeup-prev').onclick = () => step(-1);
  $('closeup-next').onclick = () => step(1);
  $('closeup-zoom').onclick = () => openPhoto(view.file);
  for (const target of [tabs, stage, $('closeup-list')])
    target.addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key))
        return;
      const pictures = target === tabs;
      const n = pictures ? visible.length : view.points.length;
      const at = pictures ? visible.indexOf(view) : selectedPoint;
      const next =
        e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (at + (e.key === 'ArrowRight' ? 1 : -1) + n) % n;
      e.preventDefault();
      if (pictures) showCloseUp(visible[next], 0, true);
      else {
        showPoint(next, target === stage);
        if (target !== stage) target.children[next].focus({ preventScroll: true });
      }
    });

  return {
    openProduct,
    openProject,
    openCatalogue,
    openComparison,
    refresh() {
      catalogue.refresh();
      drawCloseUps();
      if (sheet.open && redraw) present(redraw, { keep: true });
    }
  };
}

;
'use strict';

// Only the public GitHub Pages build loads this module. Drafts remain local.
function installRequests({
  byId: $,
  make,
  t,
  list,
  show,
  copyText,
  ready,
  canSubmit,
  draft,
  product,
  description,
  totals,
  reviewForWechat,
  complete
}) {
  const dialog = $('checkout'),
    form = $('checkout-form'),
    submit = $('send-inquiry'),
    buyer = $('buyer-contact');
  const endpoint = 'https://lisheng-rfq.molastria.workers.dev/api/inquiries';
  const sitekey = '0x4AAAAAAHEncvWSfAd0i8Jt';
  // Keep this boundary in sync with the Worker and the Turnstile hostname.
  if (
    location.origin !== 'https://www.cdlishengmetal.com' ||
    !/^\/(?:company\/|en\/)?(?:index\.html)?$/.test(location.pathname)
  )
    return;
  document.body.classList.add('online');
  const fields = {
    phone: ['回电号码', 'Phone number', '含区号或国家代码', 'Include area or country code', 'tel', 'tel'],
    wechat: ['微信号', 'WeChat ID', '请填写可添加的微信号', 'Enter your WeChat ID', 'text', 'off'],
    email: ['电子邮箱', 'Email address', 'name@example.com', 'name@example.com', 'email', 'email']
  };
  let inFlight = false,
    token = '',
    widget = null,
    loadPromise,
    timer,
    cycle = 0;
  let snapshot,
    lastBody = '',
    requestId = '',
    lastReceipt = null;
  const quickForm = $('quick-form');
  const fileInput = $('quick-file');
  let quick = null;
  let quickId = '';
  const contacts = { phone: '', wechat: '', email: '' };
  let previous = 'phone';

  function contactType() {
    contacts[previous] = buyer.value;
    previous = $('buyer-method').value;
    const [zh, en, ph, eph, type, autocomplete] = fields[previous];
    $('contact-label').textContent = t(zh, en);
    buyer.type = type;
    buyer.autocomplete = autocomplete;
    buyer.value = contacts[previous];
    buyer.placeholder = t(ph, eph);
    clearError(buyer);
  }
  $('buyer-method').onchange = contactType;
  function clearError(input) {
    input.setCustomValidity('');
    input.removeAttribute('aria-invalid');
    $(input.id + '-error').hidden = true;
  }
  function invalid(input, text) {
    const field = $(input.id + '-error');
    field.textContent = text;
    field.hidden = false;
    input.setCustomValidity(text);
    input.setAttribute('aria-invalid', 'true');
    input.focus();
  }
  for (const input of [buyer, $('buyer-name'), $('consent')]) {
    input.addEventListener('input', () => clearError(input));
    input.addEventListener('invalid', () => {
      const text =
        input === $('consent')
          ? t('请先确认本次询价的联系用途。', 'Please confirm how your details will be used.')
          : input === buyer
            ? t('请按选择的渠道填写联系方式。', 'Enter contact details for the selected method.')
            : t('请填写您的称呼。', 'Enter your name.');
      const field = $(input.id + '-error');
      field.textContent = text;
      field.hidden = false;
      input.setAttribute('aria-invalid', 'true');
    });
  }

  function message(text = '') {
    $('submission-error').textContent = text;
    $('submission-error').hidden = !text;
    if (text) $('submission-error').focus();
  }
  function verification(text = '', retry = false) {
    $('challenge-note').textContent = text;
    $('reload-check').hidden = !retry;
    $('manual-review').hidden = !retry || Boolean(quick);
  }
  function lockSending(active) {
    inFlight = active;
    for (const el of [
      'edit-list',
      'leave-checkout',
      'buyer-name',
      'buyer-contact',
      'buyer-method',
      'consent',
      'reload-check'
    ]) {
      $(el).disabled = active || Boolean(quick && el.startsWith('buyer-'));
    }
    submit.disabled = active || !token;
    submit.querySelector('span').textContent = active
      ? t('正在提交…', 'Submitting…')
      : t('确认提交询价', 'Submit request');
    form.setAttribute('aria-busy', String(active));
  }
  function loadVerifier() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (loadPromise) return loadPromise;
    loadPromise = new Promise((resolve, reject) => {
      const script = make('script');
      const timeout = setTimeout(() => {
        script.remove();
        reject(new Error('verification'));
      }, 13000);
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = () => {
        clearTimeout(timeout);
        if (window.turnstile) resolve(window.turnstile);
        else reject(new Error('verification'));
      };
      script.onerror = () => {
        clearTimeout(timeout);
        script.remove();
        reject(new Error('verification'));
      };
      document.head.append(script);
    }).catch(e => {
      loadPromise = null;
      throw e;
    });
    return loadPromise;
  }
  function clearChallenge() {
    cycle++;
    clearTimeout(timer);
    token = '';
    submit.disabled = true;
    if (widget !== null && window.turnstile) {
      try {
        window.turnstile.remove(widget);
      } catch {}
      widget = null;
    }
    $('challenge').replaceChildren();
  }
  async function verify() {
    clearChallenge();
    const id = cycle;
    const failed = () => {
      if (id !== cycle) return;
      clearTimeout(timer);
      token = '';
      submit.disabled = true;
      verification(
        t(
          '验证暂时不可用，可重试或通过下方微信联系。',
          'Verification unavailable. Retry or use WeChat below.'
        ),
        true
      );
    };
    verification(t('正在载入安全验证…', 'Loading verification…'));
    try {
      const service = await loadVerifier();
      if (!dialog.open || id !== cycle) return;
      timer = setTimeout(failed, 45000);
      widget = service.render($('challenge'), {
        sitekey,
        action: 'lisheng_rfq',
        theme: 'light',
        language: t('zh-cn', 'en'),
        size: $('challenge').clientWidth < 300 ? 'compact' : 'flexible',
        'response-field': false,
        retry: 'never',
        'before-interactive-callback': () => {
          if (id === cycle)
            verification(t('请完成左侧或上方的验证。', 'Complete the verification to continue.'));
        },
        'after-interactive-callback': () => {
          if (id === cycle) verification();
        },
        callback: value => {
          if (id !== cycle) return;
          clearTimeout(timer);
          token = value;
          submit.disabled = inFlight;
          verification();
        },
        'expired-callback': () => {
          if (id === cycle) {
            token = '';
            submit.disabled = true;
            verification(t('验证已过期，请重新验证。', 'Verification expired. Please retry.'), true);
          }
        },
        'error-callback': () => {
          failed();
          return true;
        },
        'timeout-callback': failed
      });
    } catch {
      failed();
    }
  }
  $('reload-check').onclick = () => {
    if (!inFlight) void verify();
  };
  $('manual-review').onclick = () => {
    if (inFlight) return;
    dialog.close();
    show(list, { focus: $('continue-submit') });
    reviewForWechat();
  };
  function summary() {
    snapshot = JSON.parse(JSON.stringify(draft()));
    const count = snapshot.rows.length;
    $('summary-title').textContent =
      (snapshot.fields[0] || t('材料清单', 'Material list')) +
      t(' · 共 ' + count + ' 项', ' · ' + count + ' line' + (count > 1 ? 's' : ''));
    const box = $('summary-items');
    box.replaceChildren();
    for (const row of snapshot.rows) {
      const line = make('div');
      line.append(make('b', product(row.id).name()), make('span', description(row)));
      if (row.spec) line.append(make('p', row.spec));
      box.append(line);
    }
    if (count > 1) box.append(make('p', t('分单位合计　', 'Totals by unit　') + totals()));
    const [, location, date, notes] = snapshot.fields;
    if (location) box.append(make('p', t('交货地点　', 'Delivery location · ') + location));
    if (date) box.append(make('p', t('期望交期　', 'Requested date · ') + date));
    if (notes) box.append(make('p', t('其他要求　', 'Other requirements · ') + notes));
  }
  function confirmRequest() {
    dialog.dataset.kind = quick ? 'quick' : 'list';
    $('edit-list').textContent = t('返回修改', quick ? 'Edit enquiry' : 'Back to list');
    form.querySelector('.request-summary').open = Boolean(quick);
    message();
    $('consent').checked = false;
    $('receipt').hidden = true;
    form.hidden = false;
    for (const input of [buyer, $('buyer-name'), $('consent')]) clearError(input);
    $('checkout-title').textContent = t('确认询价', 'Confirm your request');
    lockSending(false);
    show(dialog);
    form.querySelector('.dialog-body').scrollTop = 0;
    void verify();
  }
  $('continue-submit').onclick = () => {
    if (!canSubmit() || !ready()) return;
    quick = null;
    summary();
    contactType();
    list.close();
    confirmRequest();
  };
  $('edit-list').onclick = () => {
    if (inFlight) return;
    dialog.close();
    if (quick) $('quick-message').focus();
    else show(list, { focus: $('continue-submit') });
  };

  // This form and the catalogue have separate contents, retry keys and completion state.
  const fileTypes = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
  function selectedFile() {
    return fileInput.files[0];
  }
  function fileLabel(file) {
    return file.name + ' · ' + Math.ceil(file.size / 1000) + ' KB';
  }
  function describeFile() {
    const file = selectedFile();
    $('quick-filename').textContent = file ? fileLabel(file) : '';
    $('file-help').hidden = Boolean(file);
    $('remove-file').hidden = !file;
  }
  function quickError(message = '', input) {
    const error = $('quick-error');
    error.textContent = message;
    error.hidden = !message;
    if (input) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', 'quick-error');
      input.focus();
    }
  }
  function editQuick() {
    quickId = '';
    for (const field of quickForm.querySelectorAll('[aria-invalid]')) {
      field.removeAttribute('aria-invalid');
      if (field === fileInput) field.setAttribute('aria-describedby', 'file-help');
      else field.removeAttribute('aria-describedby');
    }
    quickError();
  }
  function validFile(file) {
    if (!file) return true;
    const ext = file.name.split('.').at(-1).toLowerCase();
    return (
      Object.hasOwn(fileTypes, ext) &&
      (!file.type || file.type === fileTypes[ext]) &&
      file.name.includes('.') &&
      file.size > 0 &&
      file.size <= 1000000
    );
  }
  function checkFile() {
    const file = selectedFile();
    describeFile();
    if (validFile(file)) return true;
    quickError(
      t('请选择不超过 1 MB 的 PDF、JPG 或 PNG 文件。', 'Choose a PDF, JPG or PNG up to 1 MB.'),
      fileInput
    );
    return false;
  }
  quickForm.addEventListener('input', editQuick);
  fileInput.onchange = () => {
    editQuick();
    checkFile();
  };
  $('remove-file').onclick = () => {
    fileInput.value = '';
    editQuick();
    describeFile();
    fileInput.focus();
  };
  quickForm.onsubmit = event => {
    event.preventDefault();
    if (inFlight || dialog.open) return;
    const name = $('quick-name').value.trim();
    const email = $('quick-email').value.trim();
    const phone = $('quick-phone').value.trim();
    const notes = $('quick-message').value.trim();
    if (!name) return quickError(t('请填写您的称呼。', 'Enter your name.'), $('quick-name'));
    if (phone && (!/^[+\d][\d(). \-]{5,28}$/.test(phone) || phone.replace(/\D/g, '').length < 7))
      return quickError(t('请检查电话号码。', 'Check the phone number.'), $('quick-phone'));
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
      return quickError(t('请检查邮箱地址。', 'Check the email address.'), $('quick-email'));
    if (!notes) return quickError(t('请填写询价内容。', 'Describe your requirements.'), $('quick-message'));
    if (!checkFile()) return;
    quickError();
    const file = selectedFile();
    quick = { name, email, phone, notes, file };
    quickId ||= requestIdentifier();
    $('summary-title').textContent = t('快速询价', 'Enquiry details');
    const box = $('summary-items');
    box.replaceChildren();
    for (const [label, value] of [
      [t('联系人', 'Name'), name],
      [t('联系电话', 'Phone'), phone],
      [t('电子邮箱', 'Email'), email],
      [t('询价内容', 'Project requirements'), notes],
      [t('附件', 'Attachment'), file && fileLabel(file)]
    ]) {
      if (!value) continue;
      const line = make('div');
      line.append(make('b', label), make('span', value));
      box.append(line);
    }
    confirmRequest();
  };
  quickForm.hidden = false;

  // Read a file only after the customer has reviewed the request and agreed to send it.
  async function packFile(file) {
    const raw = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onabort = reader.onerror = () => reject(new Error('attachment'));
      reader.readAsDataURL(file);
    });
    return { type: fileTypes[file.name.split('.').at(-1).toLowerCase()], data: raw };
  }
  dialog.addEventListener('cancel', e => {
    if (inFlight) e.preventDefault();
  });
  $('leave-checkout').onclick = () => {
    if (!inFlight) dialog.close();
  };
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    clearChallenge();
    if (!quick && !$('receipt').hidden) {
      $('buyer-name').value = '';
      buyer.value = '';
      for (const key of Object.keys(contacts)) contacts[key] = '';
    }
    quick = null;
  });
  $('finish').onclick = () => dialog.close();
  $('copy-number').onclick = async () => {
    const source = $('reference-number');
    if (await copyText(source.textContent, { source })) $('copy-number').textContent = t('已复制', 'Copied');
  };
  function showReceipt(receipt) {
    if (quick) {
      quickForm.reset();
      editQuick();
      describeFile();
    } else complete();
    clearChallenge();
    form.hidden = true;
    $('receipt').hidden = false;
    $('checkout-title').textContent = t('收单回执', 'Receipt');
    $('reference-number').textContent = receipt.reference;
    $('copy-number').textContent = t('复制单号', 'Copy reference');
    $('received-at').textContent =
      t('登记时间　', 'Received · ') + new Date(receipt.received * 1000).toLocaleString(t('zh-CN', 'en-CA'));
    $('receipt').querySelector('h3').focus();
  }
  function requestIdentifier() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const data = crypto.getRandomValues(new Uint8Array(16));
    data[6] = (data[6] & 15) | 64;
    data[8] = (data[8] & 63) | 128;
    return Array.from(data, b => b.toString(16).padStart(2, '0'))
      .join('')
      .replace(/^(.{8})(.{4})(.{4})(.{4})(.+)$/, '$1-$2-$3-$4-$5');
  }
  function errorText(error) {
    if (error === 'verification')
      return t('安全验证未通过，请重新验证再提交。', 'Verification failed. Please verify again.');
    if (error === 'too_many')
      return t(
        '请求较多，请稍后再试或直接联系付经理。',
        'Too many requests. Please try later or contact Mr. Fu.'
      );
    if (quick && (error === 'attachment' || error === 'size'))
      return t(
        '文件无法接收，请返回后更换附件或改用公司邮箱。',
        'Unable to accept the file. Choose a different attachment or contact us by email.'
      );
    if (quick && error === 'attachment_capacity')
      return t(
        '附件暂时无法接收。请移除附件后提交，并通过公司邮箱补充文件。',
        'Attachments are temporarily unavailable. Remove the file and send it separately by email.'
      );
    if (quick)
      return t(
        '尚未取得回执，请重试或通过公司邮箱联系。已为您保留本次内容。',
        'No receipt yet. Your enquiry is still here. Retry or contact us by email.'
      );
    if (error === 'size')
      return t('清单过长，请分批提交。', 'This request is too long. Please split it into smaller requests.');
    if (['invalid_fields', 'quantity', 'date', 'items', 'contact', 'consent'].includes(error))
      return t('请检查联系信息、材料数量和日期。', 'Check the contact details, quantities and date.');
    return t(
      '未取得回执。内容已保留，重试相同清单不会重复收单。也可返回复制清单，发给付经理。',
      'No receipt yet. Your list is still here. Retry with the same details, or go back and copy your request for Mr. Fu.'
    );
  }
  form.onsubmit = async event => {
    event.preventDefault();
    if (inFlight || !token || !$('consent').checked) return;
    if (quick) {
      const { name, email, phone, notes } = quick;
      return sendRequest(
        {
          name,
          email,
          phone,
          notes,
          language: t('zh', 'en'),
          consent: true,
          policy: 'quick-2',
          website: $('unfilled').value
        },
        quickId
      );
    }
    if (!snapshot || !canSubmit()) return;
    const method = $('buyer-method').value,
      contact = buyer.value.trim(),
      name = $('buyer-name').value.trim();
    if (!name) {
      invalid($('buyer-name'), t('请填写您的称呼。', 'Enter your name.'));
      return;
    }
    const good = {
      phone: /^[+\d][\d(). \-]{5,28}$/.test(contact) && contact.replace(/\D/g, '').length >= 7,
      wechat: /^[+a-zA-Z0-9][\w-]{4,49}$/.test(contact),
      email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact)
    };
    if (!good[method]) {
      invalid(buyer, t('请检查联系方式和所选渠道。', 'Check your contact details and selected method.'));
      return;
    }
    const [project, destination, date, notes] = snapshot.fields;
    const payload = {
      project,
      location: destination,
      delivery: date,
      notes,
      rows: snapshot.rows,
      name,
      contact,
      method,
      language: t('zh', 'en'),
      consent: true,
      policy: 'rfq-2',
      website: $('unfilled').value
    };
    const content = JSON.stringify(payload);
    if (lastBody !== content) {
      lastBody = content;
      requestId = requestIdentifier();
      lastReceipt = null;
    }
    if (lastReceipt) {
      showReceipt(lastReceipt);
      return;
    }
    return sendRequest(payload, requestId);
  };
  async function sendRequest(payload, id) {
    lockSending(true);
    message();
    const controller = new AbortController();
    const retryTimer = setTimeout(() => controller.abort(), 18000);
    try {
      if (quick?.file) payload.attachment = await packFile(quick.file);
      const response = await fetch(quick ? endpoint + '/quick' : endpoint, {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        headers: { 'content-type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ ...payload, requestId: id, token })
      });
      const result = await response.json();
      if (
        !response.ok ||
        result.ok !== true ||
        !/^LS-\d{6}-[0-9A-F]{10}$/.test(result.reference) ||
        !Number.isInteger(result.received)
      ) {
        throw new Error(result.error || 'unavailable');
      }
      if (!quick) lastReceipt = result;
      showReceipt(result);
    } catch (e) {
      message(errorText(e.message));
      void verify();
    } finally {
      clearTimeout(retryTimer);
      lockSending(false);
    }
  }
}

;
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
  let english =
    location.hash === '#en' ||
    document.documentElement.lang === 'en' ||
    new URLSearchParams(location.search).get('lang') === 'en';
  const t = (zh, en) => (english ? en : zh);
  const translations = ['en', 'ph', 'label', 'alt'].flatMap(key => {
    const attr = { en: 'textContent', ph: 'placeholder', label: 'ariaLabel', alt: 'alt' }[key];
    return all('[data-' + key + ']').map(node => [
      node,
      attr,
      node.dataset['zh' + key[0].toUpperCase() + key.slice(1)] ?? node[attr],
      node.dataset[key]
    ]);
  });
  const storeTemplate = byId('store-template');
  const storeImage = storeTemplate?.content.querySelector('img') || document.querySelector('.store-sign img');
  const loadStore = () => {
    if (storeTemplate?.isConnected) storeTemplate.replaceWith(storeImage);
  };
  if (storeTemplate) {
    translations.push([
      storeImage,
      'alt',
      storeImage.dataset.zhAlt ?? storeImage.alt,
      storeImage.dataset.alt
    ]);
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        entries => {
          if (!entries.some(entry => entry.isIntersecting)) return;
          loadStore();
          observer.disconnect();
        },
        { rootMargin: '540px' }
      );
      observer.observe(storeTemplate.parentNode);
    } else loadStore();
  }
  byId('sign-plaque').onclick = () => {
    loadStore();
    byId('plaque-image').setAttribute('href', storeImage.src);
    ui.show(byId('plaque-frame'));
  };
  const base = { byId, all, make, t };
  const categories = document.querySelector('.categories');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        categories.classList.add('materials-ready');
        observer.disconnect();
      },
      { rootMargin: '500px' }
    );
    observer.observe(categories);
  } else categories.classList.add('materials-ready');
  const ui = createInterface(base);
  const currentSection = installNavigation(base);
  const materials = productData.map(item => ({
    ...item,
    name: () => t(...item.label),
    prompt: () => t(...item.hint),
    prompts: () =>
      t(...item.hint)
        .split(t('、', ', '))
        .flatMap(part => part.split(t('与', ' and ')))
        .map(s => s.trim())
        .filter(Boolean)
  }));
  const products = new Map(materials.map(m => [m.id, m]));
  const product = id => products.get(id);
  let details;
  const actions = {
    ...base,
    ...ui,
    product,
    materials,
    openProduct: id => details.openProduct(id),
    openProject: id => details.openProject(id)
  };
  const inquiry = installInquiry(actions);
  const shared = { ...actions, ...inquiry };
  const gallery = installGallery(shared);
  byId('product-total').textContent = products.size;
  byId('project-total').textContent = projectList.length;
  byId('photo-total').textContent = gallery.total;
  byId('city-total').textContent = cityList.length;
  for (const frame of all('[data-cover]')) {
    const key = frame.dataset.cover;
    frame.append(gallery.pictureFor(+key || key, { cover: true }));
  }
  const refreshPortfolio = installPortfolio({ ...shared, ...gallery });
  details = installDetails({ ...shared, projects: projectList, ...gallery });

  function changeLanguage() {
    for (const [node, attr, zh, en] of translations) node[attr] = t(zh, en);
    document.documentElement.lang = t('zh-Hans', 'en');
    byId('lang').lang = t('en', 'zh-Hans');
    for (const link of all('[data-guide]')) {
      link.setAttribute('href', t('/', '/en/') + 'products/' + link.dataset.guide + '/');
    }
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      canonical.href = document.querySelector('link[hreflang="' + t('zh-Hans', 'en') + '"]').href;
      document.querySelector('meta[property="og:url"]').content = canonical.href;
    }
    document.title = t(
      '成都立圣金属结构有限公司 | 不锈钢工程、玻璃护栏与门窗系统',
      'Lisheng Metal | Stainless Steelwork, Railings, Doors and Windows'
    );
    inquiry.refresh();
    gallery.refresh();
    refreshPortfolio();
    details.refresh();
    currentSection();
  }
  byId('lang').onclick = () => {
    english = !english;
    changeLanguage();
    const next = new URL(location.href);
    if (document.body.hasAttribute('data-home')) {
      next.pathname = t('/', '/en/');
      next.searchParams.delete('lang');
    } else if (english) next.searchParams.set('lang', 'en');
    else next.searchParams.delete('lang');
    if (next.hash === '#en') next.hash = '';
    try {
      history.replaceState(null, '', next);
    } catch {
      /* file viewers may block URL updates */
    }
  };
  inquiry.connect();
  changeLanguage();
  const asset = path => (document.body.dataset.assets || '') + path;
  const email = byId('company-email').querySelector('strong');
  byId('copy-email').onclick = () =>
    ui.copyText(email.textContent, {
      source: email,
      success: t('公司邮箱已复制', 'Email address copied')
    });
  for (const trigger of all('[data-code]')) {
    trigger.onclick = () => {
      const key = trigger.dataset.code;
      const isWechat = key === 'wechat';
      const label = isWechat ? t('微信', 'WeChat') : 'WhatsApp';
      const image = byId('qr-' + key);
      byId('code-heading').textContent = label + t(isWechat ? '二维码' : ' 二维码', ' QR code');
      byId('code-image').src = image.src;
      byId('code-image').alt = image.alt;
      byId('code-hint').textContent = isWechat
        ? t(
            '使用微信扫一扫，或保存后从相册识别。',
            'Scan with WeChat, or save the QR code and select it in WeChat’s scanner.'
          )
        : t('请使用 WhatsApp 扫码，或直接打开对话。', 'Scan with WhatsApp or open the chat directly.');
      byId('save-code').href = image.src;
      byId('save-code').download = 'Lisheng-' + key + '.png';
      byId('open-chat').href = byId('chat-' + key).href;
      byId('open-chat-title').textContent = t('打开', 'Open ') + label;
      ui.show(byId('code-viewer'));
    };
  }
  byId('view-card').onclick = () => {
    const key = t('contact', 'contact-en');
    const photo = byId('contact-card');
    const version = photo.dataset.version ? '?v=' + photo.dataset.version : '';
    const src = stationPhotos.cards?.[key] || asset('assets/' + key + '.png' + version);
    photo.src = src;
    photo.alt =
      t('立圣金属 · 付经理', 'Lisheng Metal · Mr. Fu') +
      ' · +86 182 0047 5850 · ' +
      email.textContent +
      t(' · 微信 ', ' · WeChat ') +
      '18200475850 · WhatsApp';
    byId('download-card').href = src;
    byId('download-card').download = t('立圣金属-微信名片.png', 'Lisheng-Metal-Contact.png');
    ui.show(byId('card'));
  };
  byId('copy-wechat').onclick = byId('wechat').onclick = async event => {
    const number = event.currentTarget.querySelector('strong');
    await ui.copyText(number.textContent, {
      source: number,
      success: t('已复制付经理的微信号。', 'WeChat ID copied.')
    });
  };
  byId('vcard').onclick = () => {
    const name = t('付经理', 'Mr. Fu'),
      org = t('成都立圣金属结构有限公司', 'Chengdu Lisheng Metal Structure Co., Ltd.');
    const phone = id => byId(id).getAttribute('href').slice(4);
    const wechat = byId('wechat').querySelector('strong').textContent;
    const entries = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:' + t('付', 'Fu') + ';;;;',
      'FN:' + name,
      'TITLE:' + t('经理', 'Manager'),
      'ORG:' + org.replaceAll(',', '\\,'),
      'item1.TEL;TYPE=CELL,VOICE:' + phone('tel-china'),
      'item1.X-ABLabel:' + t('中国', 'China'),
      'EMAIL;TYPE=INTERNET,WORK:' + email.textContent,
      'item2.URL:' + byId('chat-whatsapp').href,
      'item2.X-ABLabel:WhatsApp',
      'NOTE:WeChat ' + wechat,
      'URL:https://www.cdlishengmetal.com/' + t('', 'en/'),
      'END:VCARD',
      ''
    ];
    inquiry.download('Lisheng-Fu.vcf', 'text/vcard;charset=utf-8', entries.join('\r\n'));
  };
  function openFromLink() {
    // Reuse a sheet's back stack without displacing an active checkout or image viewer.
    if (document.querySelector('dialog[open]:not(#sheet)')) return;
    const hash = location.hash.slice(1);
    if (hash === 'inquiry') {
      inquiry.openList();
    } else if (hash === 'catalogue') {
      details.openCatalogue();
    } else if (hash.startsWith('compare-')) {
      if (!details.openComparison(hash.slice(8).split(','))) return;
    } else if (hash.startsWith('product-') && product(hash.slice(8))) {
      details.openProduct(hash.slice(8));
    } else return;
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch {
      /* local file */
    }
  }
  window.addEventListener('hashchange', openFromLink);
  openFromLink();
})();
