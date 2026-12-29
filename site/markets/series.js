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
