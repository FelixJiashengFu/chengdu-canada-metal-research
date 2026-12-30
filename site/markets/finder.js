'use strict';
(() => {
  const { $, data, survey, t, word, build, action, focus, name } = marketKit;
  const dialog = $('finder'),
    input = $('find-input'),
    results = $('find-results');
  const plain = s =>
    s
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[\u0300-\u036f\s.,·–/()-]/g, '')
      .replaceAll('aluminum', 'aluminium');
  const sections = [
    [
      'china',
      '国内项目',
      'Projects in China',
      '招标 投标 中标 在建 政府 国企 民营 私人 成都 四川 tender bid award'
    ],
    ['china-market', '国内市场数据', 'Market in China', '固定资产投资 房地产 城市轨道 investment metro'],
    ['china-rules', '投标、资质与收款规则', 'Bidding and payment rules', '资质 保证金 付款期限 标准 qualification retention'],
    [
      'us',
      '美国市场',
      'US market',
      '建筑投资 进口来源 人口普查局 construction spending imports Census United States'
    ],
    [
      'us-duty',
      '美国关税测算',
      'US duty calculator',
      '关税 双反 反倾销 反补贴 232 301 税率 HTS tariff anti-dumping countervailing'
    ],
    [
      'us-rules',
      '美国准入规则',
      'US rules',
      '本土采购 付款 担保 签证 执照 税收协定 强迫劳动 BABA Buy America bond visa licence treaty'
    ],
    [
      'us-states',
      '美国各州与企业',
      'US states and companies',
      '加州 得州 纽约 佛州 州税 California Texas New York Florida states firms'
    ],
    [
      'market',
      '加拿大六省市场',
      'Canadian market data',
      '投资 进口 企业 行业 investment imports NAICS Statistics Canada'
    ],
    ['match', '产品配套对照', 'Product coverage', '档案 材料 组合 矩阵 manufacturers products'],
    ['provinces', '六省企业分布', 'Profile map', '地图 区域 provinces'],
    ['facade', '幕墙拆解', 'Façade explorer', '玻璃 立面 curtain wall'],
    ['compare', '中美加对比', 'China, US and Canada compared', '三国 三地 付款 关税 留款 compare payment duty'],
    ['calls', '中美加通话时间', 'Time to call', '时差 电话 成都 多伦多 纽约 洛杉矶 芝加哥 time zones Toronto New York Los Angeles Chengdu'],
    ['journey', '工程手册', 'Project guide', '工程 承包 焊工 建筑 welding construction'],
    ['terms', '术语表', 'Glossary', '缩写 terms'],
    ['market-method', '数据来源与计算方法', 'Data sources and methods', '统计局 官方 引用 statcan sources'],
    ['members', '研究资料', 'Research files', '下载 目录 资料包 download GitHub'],
    ['quiz', '八道小题', 'Quiz', '测试 test']
  ];
  function entries() {
    const list = [];
    function add(group, title, words, open, code) {
      list.push({ group, title, index: plain([title, ...words].join(' ')), open, code });
    }
    for (const [id, zh, eng, aliases] of sections)
      add(t('栏目', 'Section'), t(zh, eng), [zh, eng, aliases], () => {
        const node = $(id);
        if (node.tagName === 'DETAILS') node.open = true;
        focus(id);
      });
    add(
      t('简报', 'Brief'),
      t('六省研究简报', 'Market brief'),
      ['报告 分析 结论 报价 贸易措施 PDF market brief SIMA CBSA'],
      () => {
        location.href = document.querySelector('[data-brief]').href;
      }
    );
    const china = JSON.parse($('china-data').textContent);
    for (const [key, values] of Object.entries({ family: china.families, area: china.areas, owner: china.owners }))
      for (const [k, pair] of Object.entries(values))
        add(t('国内项目', 'China projects'), word(pair), pair, () => window.openChina({ [key]: k }));
    const america = JSON.parse($('us-data').textContent);
    for (const item of america.duties)
      add(
        t('美国关税', 'US duty'),
        word(item.name) + ' · ' + item.hts,
        [...item.name, item.hts, 'HTS HS 美国 关税 双反 tariff duty'],
        () => window.portalDuty(item.key)
      );
    for (const p of data.provinces)
      add(t('省份', 'Province'), name(p) + ' · ' + p, [p, ...survey.names[p]], () => {
        window.portalProvince(p);
        $('close-mix').focus({ preventScroll: true });
      });
    for (const [mode, m] of Object.entries(marketSeries.modes)) {
      const group = mode === 'trade' ? t('进口 · HS6', 'Imports · HS6') : word(m.label);
      for (const [item, pair] of Object.entries(m.list)) {
        add(
          group,
          marketSeries.dictionary(mode, item),
          [
            item,
            ...pair,
            group,
            mode === 'trade'
              ? 'HS' + item + ' 中国 清关 进口'
              : mode === 'locations'
                ? 'NAICS' + item + ' 地点'
                : '建筑投资 investment'
          ],
          () => window.openMarket({ mode, item, area: 'E' }),
          item
        );
      }
    }
    for (const [k, pair] of Object.entries(exploreText.products))
      add(t('产品对照', 'Products'), k + ' · ' + word(pair), [k, ...pair], () => window.openProductMatch(k));
    for (const part of exploreText.parts)
      add(t('幕墙拆解', 'Façade'), word(part.name), [part.id, ...part.name, ...part.check], () => {
        window.portalPart(part.id, true);
        focus('facade');
      });
    for (const [abbr, zh, eng] of exploreText.terms)
      add(t('术语', 'Term'), abbr + ' · ' + t(zh, eng), [abbr, zh, eng], () => {
        window.portalTerm(abbr);
        focus('term-panel');
      });
    exploreText.chapters.forEach(([summary, eng], i) => {
      add(
        t('第 ' + (i + 1) + ' 章', 'Chapter ' + (i + 1)),
        t(survey.chapters[i], eng),
        [survey.chapters[i], eng, summary],
        () => {
          window.portalChapter(i);
          focus('chapter-panel');
        }
      );
    });
    return list;
  }
  let index = [];
  function show() {
    const words = input.value.trim().split(/\s+/).map(plain).filter(Boolean);
    const phrase = words.join('');
    // A code typed in full comes first, then a match in the title.
    const rank = row => (row.code === phrase ? 2 : Number(plain(row.title).includes(phrase)));
    const found = words.length
      ? index.filter(row => words.every(w => row.index.includes(w))).sort((a, b) => rank(b) - rank(a))
      : index.slice(0, sections.length + 1);
    $('find-summary').textContent = words.length
      ? t(found.length + ' 条结果 · 按回车打开首项', found.length + ' results · Enter opens the first')
      : t('直接前往', 'Quick links');
    results.replaceChildren(
      ...found.map(row => {
        const b = action(null, () => {
          dialog.close();
          row.open();
        });
        b.append(build('small', row.group), build('span', row.title), build('span', '→'));
        return b;
      })
    );
    if (!found.length)
      results.append(
        build(
          'p',
          t(
            '试试“铝门窗”、761010 或 LMIA。企业名称请在完整资料包内查找。',
            'Try “window”, 761010 or LMIA. Business names are searchable in the full offline package.'
          )
        )
      );
    results.scrollTop = 0;
  }
  function open() {
    input.value = '';
    input.placeholder = t('省份、材料、HS 编码或术语', 'Province, product, HS code or term');
    index = entries();
    show();
    dialog.showModal();
    input.focus();
  }
  $('open-finder').onclick = open;
  $('find-close').onclick = () => dialog.close();
  input.oninput = show;
  input.onkeydown = e => {
    if (e.isComposing) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      results.querySelector('button')?.click();
    }
  };
  dialog.onkeydown = e => {
    if (!['ArrowUp', 'ArrowDown'].includes(e.key) || e.isComposing) return;
    e.preventDefault();
    if (e.target === input) {
      if (e.key === 'ArrowDown') results.querySelector('button')?.focus();
    } else if (results.contains(e.target)) {
      if (e.key === 'ArrowUp') (e.target.previousElementSibling || input).focus();
      else e.target.nextElementSibling?.focus();
    }
  };
  document.addEventListener('keydown', e => {
    if (
      e.defaultPrevented ||
      e.isComposing ||
      e.altKey ||
      document.querySelector('dialog[open]') ||
      (!dialog.contains(e.target) && e.target.closest('input, textarea, select, [contenteditable]'))
    )
      return;
    if (
      (e.key === '/' && !e.ctrlKey && !e.metaKey) ||
      ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')
    ) {
      e.preventDefault();
      open();
    }
  });
})();
