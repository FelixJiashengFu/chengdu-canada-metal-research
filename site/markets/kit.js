'use strict';
// All numbers and labels come from the local build. URLs carry only validated facets.
const marketKit = (() => {
  const $ = id => document.getElementById(id);
  const data = JSON.parse($('market-data').textContent);
  const survey = JSON.parse($('insight-data').textContent);
  const member = document.body.classList.contains('members');
  const en = () => document.documentElement.lang === 'en';
  const t = (zh, english) => (en() ? english : zh);
  const word = pair => pair[+en()];
  const name = p =>
    p === 'E'
      ? t('六省合计', 'Six provinces')
      : p === 'CA'
        ? t('加拿大全国', 'Canada')
        : word(survey.names[p]);
  const build = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const action = (text, handler, cls) => {
    const node = build('button', text, cls);
    node.type = 'button';
    node.onclick = handler;
    return node;
  };
  const link = (text, href, cls) => {
    const node = build('a', text, cls);
    node.href = href;
    return node;
  };
  const options = (element, items, value) => {
    element.replaceChildren(...items.map(([k, label]) => new Option(label, k)));
    element.value = items.some(([k]) => k === value) ? value : items[0][0];
  };
  const focus = id => {
    const node = $(id);
    if (!node) return;
    node.tabIndex = -1;
    node.focus({ preventScroll: true });
    portalViews.to(node);
  };
  const share = async (id, fields) => {
    const box = $(id + '-message');
    // Redrawing, exporting or starting another copy invalidates this attempt.
    // Never let a late clipboard response replace a load error and its retry button.
    const pending = document.createTextNode(t('正在复制…', 'Copying…'));
    box.replaceChildren(pending);
    const url = new URL(
      en()
        ? 'https://www.cdlishengmetal.com/en/research.html'
        : 'https://www.cdlishengmetal.com/research.html'
    );
    for (const [key, value] of Object.entries(fields)) if (value) url.searchParams.set(key, value);
    url.hash = id;
    try {
      await navigator.clipboard.writeText(url.href);
      if (pending.parentNode !== box) return;
      box.textContent = t('已复制此视图的官网链接。', 'Copied a public link to this view.');
    } catch {
      if (pending.parentNode !== box) return;
      const field = build('input');
      field.readOnly = true;
      field.value = url.href;
      field.setAttribute('aria-label', t('手动复制链接', 'Copy link manually'));
      box.replaceChildren(t('请选择并复制下方链接。', 'Select and copy this link.'), field);
      field.focus();
      field.select();
    }
  };
  function download(name, rows, message) {
    // Only fixed labels, codes and calculated values are exported, never search input.
    const cell = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
    const content = rows.map(row => row.map(cell).join(',')).join('\r\n');
    const url = URL.createObjectURL(
      new Blob(['\uFEFF', content, '\r\n'], { type: 'text/csv;charset=utf-8' })
    );
    const a = link('', url);
    a.download = name + '.csv';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    $(message + '-message').textContent = t(
      '已生成 CSV，原表未列值的单元格保留为空。',
      'CSV prepared. Unreported cells are blank.'
    );
  }
  // A note about the last copy or export is in the language it was written in.
  addEventListener('site-language', () => {
    for (const note of document.querySelectorAll('[id$="-message"]'))
      if (!note.childElementCount) note.textContent = '';
  });
  const valid = (obj, key) => !!key && Object.hasOwn(obj, key);
  const query = new URLSearchParams(location.search);
  const all = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  return {
    $,
    all,
    data,
    survey,
    member,
    en,
    t,
    word,
    name,
    build,
    action,
    link,
    options,
    focus,
    share,
    download,
    valid,
    query
  };
})();
