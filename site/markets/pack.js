'use strict';
// Exact minimum set cover over the ten survey tags. The unit is a provincial
// profile, not a legal entity. A partial match is never used to fill a gap.
const marketPack = (() => {
  const { data, t, name, build, member, word, link, $, options, action, focus, download } = marketKit;
  const { tags, buckets } = data.match;
  const bit = k => 1 << tags.indexOf(k);
  const fromMask = mask => tags.filter(k => mask & bit(k));
  function plan(items, area, sector) {
    const goal = items.reduce((mask, k) => mask | bit(k), 0);
    const groups = new Map();
    let possible = 0;
    for (const [p, business, direct, , n] of buckets) {
      if ((area !== 'E' && area !== p) || (sector && sector !== business)) continue;
      const mask = goal & direct;
      if (!mask) continue;
      possible |= mask;
      groups.set(mask, (groups.get(mask) || 0) + n);
    }
    // Repeating a pattern never adds coverage. Keep the shortest plan for every union.
    const best = new Map([[0, []]]);
    const ordered = [...groups.keys()].sort((a, b) => fromMask(b).length - fromMask(a).length || a - b);
    for (const mask of ordered) {
      for (const [covered, choice] of [...best]) {
        const combined = covered | mask;
        if (!best.has(combined) || best.get(combined).length > choice.length + 1)
          best.set(combined, [...choice, mask]);
      }
    }
    const blocks = best
      .get(possible)
      .map(mask => ({
        items: fromMask(mask),
        count: [...groups].reduce((n, [x, hits]) => n + ((x & mask) === mask ? hits : 0), 0)
      }));
    return { missing: fromMask(goal & ~possible), blocks };
  }
  function draw(items, sector) {
    const area = $('pack-area'),
      output = $('pack-results');
    options(
      area,
      ['E', ...data.provinces].map(p => [p, p === 'E' ? t('允许跨省', 'Across all six') : name(p)]),
      area.value
    );
    area.onchange = () => {
      $('match-message').replaceChildren();
      draw(items, sector);
    };
    const { blocks, missing } = plan(items, area.value, sector);
    const products = keys => keys.map(k => word(exploreText.products[k])).join(' + ');
    const headline = !items.length
      ? t('请先选择产品。', 'Select products first.')
      : missing.length
        ? t(
            '有 ' + missing.length + ' 项未找到同类资料',
            'No direct evidence for ' + missing.length + (missing.length === 1 ? ' item' : ' items')
          )
        : t(
            '覆盖所选 ' + items.length + ' 项至少需要 ' + blocks.length + ' 份档案',
            'At least ' +
              blocks.length +
              (blocks.length === 1 ? ' profile' : ' profiles') +
              ' for ' +
              items.length +
              (items.length === 1 ? ' item' : ' items')
          );
    output.replaceChildren(build('h4', headline));
    if (missing.length)
      output.append(
        build('p', t('当前范围内仍缺 ', 'No direct match for ') + products(missing), 'missing-parts')
      );
    const list = build('ol');
    for (const { items: keys, count } of blocks) {
      const li = build('li');
      const params = new URLSearchParams({
        items: keys.join(','),
        rule: 'all',
        depth: 'direct',
        sector,
        province: area.value === 'E' ? '' : area.value
      });
      const text = count + t(' 份同类档案', count === 1 ? ' matching profile' : ' matching profiles');
      const node = member
        ? link(text + ' →', 'research/index.html#directory?' + params, 'jump-link')
        : build('span', text);
      li.append(build('span', products(keys)), node);
      list.append(li);
    }
    if (blocks.length) output.append(list);
    if (items.length) {
      const exportPlan = () => {
        const cols = [
          'date',
          'geography',
          'sector',
          'selected',
          'block',
          'products',
          'matching_profiles',
          'missing',
          'note'
        ];
        const info = ['2026-12-27', area.value, sector || 'all', items.join('|')];
        const notes = t(
          '仅同类资料的覆盖示例。供货和兼容性待核。',
          'Direct evidence only. Verify supply and compatibility.'
        );
        const rows = blocks.map((b, i) => [
          ...info,
          i + 1,
          products(b.items),
          b.count,
          products(missing),
          notes
        ]);
        if (!rows.length) rows.push([...info, null, null, 0, products(missing), notes]);
        download('CN-CA-coverage-' + area.value, [cols, ...rows], 'pack');
      };
      output.append(action(t('导出拆分方案', 'Export breakdown'), exportPlan, 'jump-link save-pack'));
    }
    if (items.join() !== 'M1,M2,M3,M4,M5,M6,M7')
      output.append(
        action(
          t('试算采购单全部七项 →', 'Try all seven tender items →'),
          () => {
            window.setMatchKit('tender');
            focus('pack-results');
          },
          'jump-link'
        )
      );
    const message = build('p', '', 'research-message');
    message.id = 'pack-message';
    output.append(message);
  }
  return { plan, draw };
})();
