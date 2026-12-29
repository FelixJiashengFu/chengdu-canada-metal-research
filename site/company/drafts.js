'use strict';

// The import and tab restore paths accept the same bounded file format.
// Only copy RFQ fields from the allowlist. Checkout details stay in submit.js.
function parseRequestDraft(raw, { limits, maxLines, product, units }) {
  if (typeof raw !== 'string' || raw.length > 500000) throw Error('draft');
  const data = JSON.parse(raw);
  // A single-line input strips newlines. Never display one value but export another.
  const fits = (value, limit, multiline = false) =>
    typeof value === 'string' &&
    value.length <= limit &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value) &&
    (multiline || !/[\r\n]/.test(value));
  if (
    data?.format !== 'lisheng-rfq-1' ||
    !Array.isArray(data.fields) ||
    data.fields.length !== limits.length ||
    !data.fields.every((v, i) => fits(v, limits[i], i === 3)) ||
    !Array.isArray(data.rows) ||
    data.rows.length > maxLines
  )
    throw Error('draft');
  const date = document.createElement('input');
  date.type = 'date';
  date.value = data.fields[2];
  if (date.value !== data.fields[2]) throw Error('date');
  const rows = data.rows.map(row => {
    if (!row || !product(row.id) || !fits(row.spec, 300) || !fits(row.quantity, 16) || !units.has(row.unit))
      throw Error('line');
    const { id, spec, quantity, unit } = row;
    return { id, spec, quantity, unit };
  });
  return { format: 'lisheng-rfq-1', fields: data.fields, rows };
}

function installTabDraft({ byId: $, t, draft, parse, replaceDraft, hasEntries }) {
  const toggle = $('keep-in-tab'),
    status = $('tab-draft-status');
  const key = 'lisheng.rfq.draft.v1';
  const online = location.protocol === 'https:' && document.body.hasAttribute('data-home');
  const labels = {
    active: [
      '本标签页已暂存，可继续浏览选型指南。',
      'Saved in this tab. You can visit a product guide and return.'
    ],
    restored: ['已恢复本标签页的询价清单。', 'Your list has been restored in this tab.'],
    removed: ['已清除本标签页暂存。', 'Saved tab draft removed.'],
    failed: ['浏览器无法暂存，请下载草稿文件。', 'Tab storage is unavailable. Download a draft instead.'],
    unreadable: [
      '暂存内容无法读取，请导入已保存的草稿。',
      'Cannot restore this draft. Load a saved draft file.'
    ],
    removeFailed: [
      '无法清除暂存，请关闭这个标签页。',
      'Cannot clear storage. Close this tab to discard the draft.'
    ]
  };
  let state = '',
    timer,
    enabled = false;
  function report(next) {
    state = next;
    const label = next ? t(...labels[next]) : '';
    if (status.textContent !== label) status.textContent = label;
  }
  function forget() {
    clearTimeout(timer);
    if (!enabled) return;
    enabled = toggle.checked = false;
    try {
      sessionStorage.removeItem(key);
      report('removed');
    } catch {
      report('removeFailed');
    }
  }
  function flush() {
    clearTimeout(timer);
    if (!enabled) return false;
    try {
      sessionStorage.setItem(key, JSON.stringify(draft()));
      report('active');
      return true;
    } catch {
      forget();
      if (state !== 'removeFailed') report('failed');
      return false;
    }
  }
  function changed() {
    if (!enabled) return;
    clearTimeout(timer);
    timer = setTimeout(flush, 180);
  }
  function read() {
    let raw;
    try {
      raw = sessionStorage.getItem(key);
    } catch {
      report('failed');
      toggle.disabled = true;
      return;
    }
    if (raw === null) {
      if (enabled) {
        enabled = toggle.checked = false;
        replaceDraft({ fields: ['', '', '', ''], rows: [] });
        report('removed');
      }
      return;
    }
    try {
      const data = parse(raw);
      replaceDraft(data);
      enabled = toggle.checked = true;
      report('restored');
    } catch {
      enabled = toggle.checked = false;
      report('unreadable');
    }
  }
  if (online) {
    $('tab-draft').hidden = false;
    toggle.checked = false;
    read();
    toggle.onchange = () => {
      if (!toggle.checked) {
        forget();
        return;
      }
      enabled = true;
      flush();
    };
    // A guide can lead to a second instance of the company page in this
    // tab. Refresh the old page's snapshot after a back/forward cache hit.
    addEventListener('pageshow', e => {
      // A previously empty page may predate the opt-in on a guide's product
      // page. Recover its tab draft without overwriting unsaved local edits.
      if (e.persisted && (enabled || !hasEntries())) read();
    });
    addEventListener('pagehide', () => {
      if (enabled) flush();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && enabled) flush();
    });
  }
  return { flush, changed, forget, refresh: () => report(state) };
}
