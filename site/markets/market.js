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
