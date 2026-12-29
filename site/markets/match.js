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
  const directory = p => 'research/index.html#directory?' + new URLSearchParams({ ...fields(), province: p });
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
