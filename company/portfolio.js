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
  stopPreview,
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
    for (const img of all('img', tabs)) stopPreview(img);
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
