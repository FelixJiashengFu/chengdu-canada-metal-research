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
        target.scrollIntoView({ block: 'start' });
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
        $('china-status').scrollIntoView({ block: 'center' });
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
  // Links to a folded panel should also unfold it.
  const unfold = hash => {
    if (['#china-market', '#china-rules', '#china-method'].includes(hash)) $(hash.slice(1)).open = true;
  };
  for (const a of document.querySelectorAll('a[href^="#china-"]'))
    a.addEventListener('click', () => unfold(a.hash));
  unfold(location.hash);
  // The full list is a separate file. Fetch it as the visitor approaches this section.
  if ('IntersectionObserver' in window && !chosen() && !wanted) {
    const watch = new IntersectionObserver(
      entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        watch.disconnect();
        if (!started) refresh();
      },
      { rootMargin: '300px' }
    );
    watch.observe(list);
  } else refresh();
})();
