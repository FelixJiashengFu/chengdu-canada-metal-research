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
