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

const productFamilies = {
  railings: 'rail',
  doors: 'door',
  transit: 'desk barrier amenity floor canopy',
  materials: 'steel aluminium glass openings',
  custom: 'custom decor'
};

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
  allowsOnline,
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
    if (document.body.hasAttribute('data-home')) link.pathname = t('/', '/en/');
    link.search = '';
    link.hash = hash;
    return link.href;
  };
  // The materials use a shared image. Do not fetch it (or eagerly paint every
  // photo in a long catalogue) until related rows approach the scrollport.
  const paints = new WeakMap();
  const previews =
    'IntersectionObserver' in window
      ? new IntersectionObserver(
          entries => {
            for (const { target, isIntersecting } of entries) {
              if (!isIntersecting || !target.isConnected || !sheet.open) continue;
              previews.unobserve(target);
              paints.get(target)?.();
              paints.delete(target);
            }
          },
          { root: body, rootMargin: '180px' }
        )
      : null;
  sheet.addEventListener('close', () => {
    if (!sheet.open) previews?.disconnect();
  });
  function thumb(item, defer = false) {
    const cover = make('span', undefined, 'thumb');
    cover.setAttribute('aria-hidden', 'true');
    const paint = () => paintThumb(cover, item);
    if (defer && previews) {
      paints.set(cover, paint);
      previews.observe(cover);
    } else paint();
    return cover;
  }
  function paintThumb(cover, item) {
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
    link.append(thumb(item, true), words, icon('arrow'));
    entry.append(link, toggleFor(item.id));
    return entry;
  }
  function openCatalogue(query) {
    if (typeof query === 'string') Object.assign(filters, { word: query.trim(), group: '', online: false });
    present(() => {
      previews?.disconnect();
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
        !document.body.classList.contains('online')
          ? t('离线清单可下载、复制或打印。', 'You can download, copy or print the offline list.')
          : !allowsOnline()
            ? t(
                '现有清单含微信询价产品，合并后整单通过微信发送。',
                'Your list already includes WeChat items. Send the combined list by WeChat.'
              )
            : codes.every(availableOnline)
              ? t('合并后可在线提交询价。', 'The combined list can be submitted online.')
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
    if (sheet.dataset.view !== 'catalogue') previews?.disconnect();
    updateSelection();
  }
  $('product-finder').onsubmit = e => {
    e.preventDefault();
    openCatalogue($('finder-input').value);
  };
  $('compare-open').onclick = () => openComparison();
  // Editions without guide pages open the matching part of the catalogue instead.
  function openFamily(key) {
    Object.assign(filters, { word: '', group: productFamilies[key], online: false });
    openCatalogue();
  }
  for (const card of all('[data-system]:not([data-guide])'))
    card.onclick = e => {
      e.preventDefault();
      openFamily(card.dataset.system);
    };
  $('choose-another').onclick = () => openCatalogue('');
  for (const link of all('[data-catalogue]:not([type="submit"])')) link.onclick = () => openCatalogue('');
  return { openCatalogue, openFamily, openComparison, productInfo, refresh, displayLink, canCompare };
}
