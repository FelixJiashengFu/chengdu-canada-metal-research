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
  const previewSource = (p, small = false) =>
    prefix + 'assets/previews/' + p.file + (small ? '-small' : '') + '.webp';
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
      if (!img.sizes) img.sizes = 'auto, 360px';
      img.srcset = img.dataset.responsive;
      delete img.dataset.responsive;
    }
    img.src = img.dataset.preview;
    delete img.dataset.preview;
  }
  const firstFrame = byId('hero-frame').firstElementChild;
  const firstImage = firstFrame.querySelector('img');
  // <picture> chooses by format support, not by download success. The preload
  // can fail before the deferred application script has even started.
  if (firstImage) {
    firstImage.onerror = () => {
      if (firstImage.currentSrc.endsWith('.avif') && firstFrame.querySelector('[type="image/avif"]')) {
        for (const src of all('[type="image/avif"]', firstFrame)) src.remove();
      } else {
        firstImage.onerror = null;
        for (const src of all('source', firstFrame)) src.remove();
        firstImage.src = source(slides[0]);
      }
    };
    if (firstImage.complete && !firstImage.naturalWidth) firstImage.onerror();
  }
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
  // Observe fixed-size buttons inside the horizontal strip. Only create the
  // images near the current selection, even on a jump to the end.
  const nearbyThumbs =
    nearViewport &&
    new IntersectionObserver(
      entries => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting || !gallery.open || !target.isConnected) continue;
          nearbyThumbs.unobserve(target);
          target.append(preview(set[Number(target.dataset.thumb)], { thumbnail: true }));
        }
      },
      { root: byId('thumbs'), rootMargin: '0px 100px' }
    );
  gallery.addEventListener('close', () => {
    if (!gallery.open) nearbyThumbs?.disconnect();
  });
  // The portable edition embeds its images. On the web, defer covers and
  // select a suitable source for the rendered width and device pixel ratio.
  function preview(
    p,
    { thumbnail = false, hero = false, cover = false, full = false, chapter = false } = {}
  ) {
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
      const fallback = full
        ? illustrations.has(p.file)
          ? [source(p), previewSource(p)]
          : [previewSource(p)]
        : [source(p)];
      img.onerror = () => {
        const next = fallback.shift();
        if (!fallback.length) img.onerror = null;
        img.removeAttribute('srcset');
        img.src = next;
      };
      const size = full ? original : previewSource(p, thumbnail);
      img.dataset.preview = size;
      if (!full && !thumbnail && p.file !== 'canopy') {
        const pixels = illustrations.has(p.file) ? (typeof p.file === 'number' ? 1536 : 1086) : img.width;
        img.dataset.responsive = size + ' 640w, ' + original + ' ' + pixels + 'w';
      }
      // The gallery still opens the full photo. For a half-page spread,
      // use the existing guide crops instead of downloading 2,200px images.
      if (chapter) {
        img.loading = 'eager';
        img.sizes = '(max-width: 760px) 90vw, (max-width: 1440px) 46vw, 660px';
        if ([20, 33, 'grid'].includes(p.file)) {
          img.dataset.responsive =
            size + ' 640w, ' + prefix + 'assets/previews/' + p.file + '-guide.webp 1120w';
        } else if (p.file === 13 && matchMedia('(max-width: 640px)').matches) {
          delete img.dataset.responsive;
        }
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
    // A failed full-size request must not strand a customer on an empty viewer.
    // Keep the same photograph and offer an explicit retry if only a preview loads.
    const paths = [...new Set([original ? source(p) : detailSource(p), source(p)])];
    let retry;
    img.onerror = () => {
      const frame = byId('picture');
      if (!gallery.open || svg.parentNode !== frame) return;
      if (paths.length) {
        img.setAttribute('href', paths.shift());
        return;
      }
      if (!retry) {
        retry = make('button', undefined, 'photo-retry');
        retry.type = 'button';
        retry.onclick = () => {
          showPhoto(0, original);
          frame.focus({ preventScroll: true });
        };
        frame.append(retry);
        if (!stationPhotos.files) {
          retry.textContent = t('预览图 · 重试高清大图', 'Preview · Retry full image');
          img.setAttribute('href', previewSource(p));
          return;
        }
      }
      retry.textContent = t('图片未载入，点此重试', 'Photo unavailable · Retry');
    };
    img.setAttribute('href', paths.shift());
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
    byId('main-title').textContent = t(...slide.copy[0]);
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
    byId('main-title').textContent = t(...slides[0].copy[0]);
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
    nearbyThumbs?.disconnect();
    byId('thumbs').replaceChildren(
      ...set.map((p, i) => {
        const b = make('button');
        b.type = 'button';
        b.setAttribute('aria-label', i + 1 + ' · ' + p.title());
        if (nearbyThumbs) {
          b.dataset.thumb = String(i);
          nearbyThumbs.observe(b);
        } else b.append(preview(p, { thumbnail: true }));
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
    stopPreview: img => nearViewport?.unobserve(img),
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
