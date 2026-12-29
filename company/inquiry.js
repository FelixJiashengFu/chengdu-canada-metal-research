'use strict';

// Keep edits in memory by default. An explicit opt-in enables this tab’s draft.
function installInquiry({
  byId,
  all,
  make,
  t,
  notify,
  product,
  materials,
  openProduct,
  show,
  copyText,
  icon
}) {
  const units = new Map([
    ['t', ['吨', 't']],
    ['kg', ['千克', 'kg']],
    ['m²', ['平方米', 'm²']],
    ['m', ['米', 'm']],
    ['pc', ['件', 'pcs']],
    ['set', ['套', 'sets']]
  ]);
  const unitName = unit => t(...units.get(unit));
  const fields = ['project', 'location', 'delivery', 'notes'];
  const limits = [100, 130, 10, 1000];
  const family = byId('family'),
    list = byId('list'),
    lines = byId('lines');
  const maxLines = 100;
  let rows = [],
    dirty = false,
    removed;
  const parse = raw => parseRequestDraft(raw, { limits, maxLines, product, units });
  let tabDraft, reviewingOnline;
  function markEdited() {
    dirty = true;
    tabDraft?.changed();
  }
  function offerUndo(item, index) {
    removed = { item, index };
    byId('removed-item').textContent = t('已移除', 'Removed ') + product(item.id).name();
    byId('undo-row').hidden = false;
  }
  function clearUndo() {
    removed = null;
    byId('undo-row').hidden = true;
  }
  byId('undo-remove').onclick = () => {
    if (!removed || rows.length >= maxLines) return;
    const { item, index } = removed;
    rows.splice(index, 0, item);
    markEdited();
    clearUndo();
    renderRows();
    lines.children[index].querySelector('input').focus();
    notify(t('已恢复', 'Restored ') + product(item.id).name());
  };
  // Only the original catalogue is accepted by the existing order service.
  const onlineProduct = id => /^(?:R(?:[1-9]|1[0-2])|M[1-7])$/.test(id);
  const availableOnline = id => document.body.classList.contains('online') && onlineProduct(id);
  const contains = id => rows.some(row => row.id === id);
  const allowsOnline = () => rows.every(row => onlineProduct(row.id));
  const canSubmit = () => rows.length > 0 && allowsOnline();
  function updateCount() {
    for (const badge of all('.badge')) {
      badge.textContent = rows.length;
      badge.hidden = rows.length === 0 && !family.contains(badge);
    }
    byId('insert').disabled = rows.length >= maxLines;
    for (const control of all('[data-duplicate]', lines)) {
      if (control.disabled !== rows.length >= maxLines) control.disabled = rows.length >= maxLines;
    }
    if (rows.length >= maxLines) clearUndo();
    const online = document.body.classList.contains('online');
    const manual = rows.filter(row => !onlineProduct(row.id));
    const byWechat = !online || manual.length > 0;
    const route = byId('wechat-route');
    const reason =
      online && manual.length
        ? t(
            product(manual[0].id).name() + '需通过微信确认。',
            'Includes ' + product(manual[0].id).name() + ', which requires WeChat. '
          )
        : '';
    route.textContent =
      reason +
      t(
        '核对后复制整份清单，发给付经理（微信 18200475850）。',
        'Review and copy the full list for Mr. Fu on WeChat (18200475850).'
      );
    list.classList.toggle('wechat-only', byWechat);
    byId('preview-order').hidden = !byWechat;
    byId('preview-order').disabled = !rows.length;
    for (const id of ['copy', 'print', 'export']) byId(id).disabled = !rows.length;
    if (byId('continue-submit')) {
      byId('continue-submit').hidden = byWechat;
      byId('continue-submit').disabled = byWechat || !canSubmit();
    }
  }
  // Validate the entire selection before changing anything. Keep the existing
  // inputs mounted when a product sheet is opened over an active request.
  function addGroup(ids, spec = '', { skipExisting = false } = {}) {
    const pending = [...new Set(ids)].filter(id => !skipExisting || !contains(id));
    if (!pending.length) return true;
    if (rows.length + pending.length > maxLines) {
      const remaining = maxLines - rows.length;
      notify(
        t(
          '清单最多 100 行，还能添加 ' + remaining + ' 行。本次未添加。',
          'Limit of 100 lines. ' + remaining + ' available. Nothing added.'
        )
      );
      return false;
    }
    const additions = pending.map(id => ({ id, spec, quantity: '', unit: product(id).unit }));
    rows.push(...additions);
    markEdited();
    if (list.open) renderRows();
    else updateCount();
    return true;
  }
  const add = (id, spec = '') => addGroup([id], spec);
  for (const card of all('.category')) {
    card.onclick = () => {
      const group = card.dataset.group,
        items = byId('family-items');
      byId('family-title').textContent = card.querySelector('strong').textContent;
      items.replaceChildren(card.querySelector('.crop').cloneNode(true));
      for (const m of materials.filter(m => m.group === group)) {
        const article = make('article'),
          copy = make('div');
        copy.append(make('h3', m.name()), make('p', t('请注明', 'Specify ') + m.prompt() + t('。', '.')));
        const addButton = make('button', t('加入清单 ＋', 'Add to list +'), 'outline');
        const nameButton = () =>
          addButton.setAttribute('aria-label', addButton.textContent + ' · ' + m.name());
        nameButton();
        addButton.onclick = () => {
          if (add(m.id)) {
            addButton.textContent = t('已添加 · 再加一行', 'Added · Add another');
            nameButton();
            weldSparks(addButton);
            notify(m.name() + t('已加入清单', ' added to list'));
          }
        };
        const more = make('button', t('用途与量尺提示', 'Uses and measuring tips'), 'link');
        more.type = 'button';
        more.onclick = () => openProduct(m.id);
        copy.append(more);
        article.append(copy, addButton);
        items.append(article);
      }
      show(family);
      items.scrollTop = 0;
    };
  }
  function field(name, control) {
    const label = make('label');
    label.append(make('span', name), control);
    return label;
  }
  // Each line has its own object, even when the same product is used twice.
  // Keep unchanged inputs, selection and validation feedback across edits.
  let rowViews = new WeakMap();
  function renderRows() {
    if (!rows.length) {
      lines.replaceChildren(
        make(
          'p',
          t('在下方选择产品，点「添加一行」开始询价。', 'Choose a product below and select “Add line”.'),
          'empty'
        )
      );
    } else {
      const sections = rows.map((row, i) => {
        if (!rowViews.has(row)) rowViews.set(row, createRow(row));
        return rowViews.get(row)(i);
      });
      const retained = new Set(sections);
      for (const child of [...lines.children]) if (!retained.has(child)) child.remove();
      sections.forEach((node, i) => {
        const before = lines.children[i];
        if (before !== node) lines.insertBefore(node, before || null);
      });
    }
    updateCount();
    progress();
  }
  function createRow(row) {
    let index;
    const m = product(row.id),
      section = make('div', undefined, 'rfq-line'),
      head = make('div', undefined, 'item-title');
    const remove = make('button');
    remove.type = 'button';
    remove.append(icon('trash'));
    remove.onclick = () => {
      rows.splice(index, 1);
      markEdited();
      renderRows();
      offerUndo(row, index);
      (
        lines.querySelector('[data-remove="' + Math.min(index, rows.length - 1) + '"]') || byId('product')
      ).focus();
    };
    const duplicate = make('button', t('复制一行', 'Duplicate'), 'duplicate-line');
    duplicate.type = 'button';
    duplicate.onclick = () => {
      if (rows.length >= maxLines) return;
      clearUndo();
      rows.splice(index + 1, 0, { ...row });
      markEdited();
      renderRows();
      const copy = lines.children[index + 1].querySelector('input');
      copy.focus();
      copy.select();
      notify(
        t(
          '已复制到第 ' + (index + 2) + ' 行，可修改规格和数量。',
          'Copied to line ' + (index + 2) + '. Edit its specification and quantity.'
        )
      );
    };
    const title = make('strong');
    head.append(title, duplicate, remove);
    section.setAttribute('role', 'group');
    const grid = make('div', undefined, 'line-fields'),
      spec = make('input'),
      qty = make('input'),
      unit = make('select');
    spec.value = row.spec;
    spec.maxLength = 300;
    spec.autocomplete = 'off';
    spec.placeholder = m.prompt();
    qty.type = 'text';
    qty.inputMode = 'decimal';
    qty.maxLength = 16;
    qty.placeholder = t('待定', 'TBD');
    qty.autocomplete = 'off';
    qty.value = row.quantity;
    unit.replaceChildren(...[...units.keys()].map(u => new Option(unitName(u), u)));
    unit.value = row.unit;
    spec.oninput = () => {
      row.spec = spec.value;
      markEdited();
      progress(false);
    };
    const error = make('p', '', 'field-error');
    error.hidden = true;
    qty.oninput = () => {
      row.quantity = qty.value;
      qty.setCustomValidity('');
      qty.removeAttribute('aria-invalid');
      error.hidden = true;
      markEdited();
      progress();
    };
    unit.onchange = () => {
      row.unit = unit.value;
      markEdited();
      summarize();
    };
    grid.append(
      field(t('规格与图号', 'Specification / drawing'), spec),
      field(t('数量', 'Quantity'), qty),
      field(t('单位', 'Unit'), unit)
    );
    const help = make('div', undefined, 'spec-tip'),
      label = make('span', t('点一下补进规格', 'Tap to add to the specification'));
    help.append(label);
    for (const part of m.prompts()) {
      const chip = make('button', part, 'spec-chip');
      chip.type = 'button';
      chip.onclick = () => {
        const text =
          (spec.value.trim() ? spec.value.trim().replace(/[；;]$/, '') + t('；', '; ') : '') +
          part +
          t('：', ': ');
        if (text.length > 300) {
          notify(
            t(
              '规格已接近 300 字，其余可写在“其他要求”。',
              'The specification is near 300 characters. Use “Other requirements” for the rest.'
            )
          );
          return;
        }
        spec.value = text;
        row.spec = text;
        markEdited();
        progress(false);
        spec.focus();
      };
      help.append(chip);
    }
    const about = make('button', t('产品说明', 'About this product'), 'link');
    about.type = 'button';
    about.onclick = () => openProduct(row.id);
    help.append(about);
    section.append(head, grid, error, help);
    return position => {
      if (index === position) return section;
      index = position;
      title.textContent = String(index + 1).padStart(2, '0') + '　' + m.name();
      title.id = 'line-name-' + index;
      section.setAttribute('aria-labelledby', title.id);
      remove.dataset.remove = duplicate.dataset.duplicate = String(index);
      remove.setAttribute(
        'aria-label',
        t('移除第 ' + (index + 1) + ' 行', 'Remove line ' + (index + 1)) + ' · ' + m.name()
      );
      duplicate.setAttribute('aria-label', duplicate.textContent + ' · ' + (index + 1) + ' · ' + m.name());
      error.id = 'quantity-error-' + index;
      qty.setAttribute('aria-describedby', error.id);
      label.id = 'tip-' + index;
      spec.setAttribute('aria-describedby', label.id);
      return section;
    };
  }
  // Quantities are typed by the customer. Never combine unlike units or
  // invent a number for a blank field. Six places match the intake contract.
  function totals() {
    const sums = new Map();
    let missing = 0,
      invalid = 0;
    for (const { quantity, unit } of rows) {
      if (!quantity) {
        missing++;
        continue;
      }
      if (!validQty(quantity)) {
        invalid++;
        continue;
      }
      const [whole, fraction = ''] = quantity.split('.');
      const amount = BigInt(whole + fraction.padEnd(6, '0'));
      sums.set(unit, (sums.get(unit) || 0n) + amount);
    }
    const parts = [...sums].map(([unit, value]) => {
      const digits = String(value).padStart(7, '0');
      const decimal = digits.slice(-6).replace(/0+$/, '');
      const text = digits.slice(0, -6) + (decimal ? '.' + decimal : '');
      return text + ' ' + unitName(unit);
    });
    if (missing) parts.push(t(missing + ' 项数量待定', missing + ' TBD'));
    if (invalid) parts.push(t(invalid + ' 项数量需检查', invalid + ' to check'));
    return parts.join('  ·  ');
  }
  function summarize() {
    const box = byId('line-summary');
    box.hidden = rows.length < 2;
    if (box.hidden) return;
    const title = t(rows.length + ' 行 · 分单位合计', rows.length + ' lines · Totals by unit');
    const text = totals();
    if (box.firstElementChild.textContent !== title) box.firstElementChild.textContent = title;
    if (box.lastElementChild.textContent !== text) box.lastElementChild.textContent = text;
  }
  // Shows what is still missing so that a buyer can finish the request in one go.
  function progress(recount = true) {
    if (recount) summarize();
    const box = byId('readiness');
    if (!box) return;
    box.hidden = !rows.length;
    if (!rows.length) return;
    const steps = [
      [
        rows.every(
          r => r.spec.trim() && !/(?:规格待沟通|Specifications to follow|[：:])$/i.test(r.spec.trim())
        ),
        t('各项规格', 'Specifications')
      ],
      [rows.every(r => r.quantity.trim() && validQty(r.quantity)), t('各项数量', 'Quantities')],
      [byId('location').value.trim(), t('交货地点', 'Delivery location')],
      [byId('delivery').value, t('期望交期', 'Requested date')]
    ];
    const done = steps.filter(s => s[0]).length,
      missing = steps.filter(s => !s[0]).map(s => s[1]);
    byId('ready-bar').value = done;
    const summary = missing.length
      ? t('已填 ' + done + ' / 4，可选填', 'Optional details (' + done + ' of 4). You can add ') +
        missing.join(t('、', ', '))
      : t('规格、数量、地点和交期已填齐。', 'Specifications, quantities, location and date are complete.');
    if (byId('ready-text').textContent !== summary) byId('ready-text').textContent = summary;
    if (done === 4 && progress.last !== undefined && progress.last < 4) weldSparks(byId('ready-bar'));
    progress.last = done;
  }
  function openList() {
    renderRows();
    show(list, { replace: true });
    list.querySelector('.dialog-body').scrollTop = 0;
  }
  all('[data-open-list]').forEach(button => (button.onclick = openList));
  byId('insert').onclick = () => {
    if (add(byId('product').value)) {
      const spec = lines.lastChild.querySelector('input');
      spec.focus();
      spec.scrollIntoView({ block: 'nearest' });
    }
  };
  fields.forEach(id =>
    byId(id).addEventListener('input', () => {
      markEdited();
      progress(false);
    })
  );
  function draft() {
    return { format: 'lisheng-rfq-1', fields: fields.map(id => byId(id).value), rows };
  }
  function replaceDraft(data) {
    clearUndo();
    fields.forEach((id, i) => {
      byId(id).value = data.fields[i];
    });
    rows = data.rows;
    if (list.open) renderRows();
    else {
      lines.replaceChildren();
      updateCount();
    }
    dirty = false;
  }
  const hasEntries = () => rows.length > 0 || fields.some(id => byId(id).value);
  const validQty = v => v === '' || (/^\d{1,12}(?:\.\d{1,6})?$/.test(v) && Number(v) > 0);
  function ready() {
    if (!rows.length) return false;
    const bad = rows.findIndex(row => !validQty(row.quantity));
    if (bad >= 0) {
      const input = all('[inputmode=decimal]', lines)[bad];
      const message = t(
        '数量请填正数，最多 6 位小数。待定可留空。',
        'Enter a positive quantity with up to six decimal places, or leave it blank.'
      );
      const error = byId('quantity-error-' + bad);
      error.textContent = message;
      error.hidden = false;
      input.setCustomValidity(message);
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      input.closest('.rfq-line').scrollIntoView({ block: 'nearest' });
      return false;
    }
    return byId('delivery').reportValidity();
  }
  function download(filename, mime, body) {
    const url = URL.createObjectURL(new Blob([body], { type: mime }));
    const anchor = make('a');
    anchor.href = url;
    anchor.download = filename;
    (document.activeElement.closest('dialog') || document.body).append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  const name = () => t('立圣金属-询价清单', 'Lisheng-RFQ') + '-' + new Date().toISOString().slice(0, 10);
  byId('save').onclick = () => {
    download(name() + '.json', 'application/json', JSON.stringify(draft(), null, 2));
    dirty = false;
    notify(t('已生成草稿文件，可重新导入。', 'Draft created. Load the JSON file to resume.'));
  };
  byId('clear').onclick = () => {
    if (!hasEntries() || confirm(t('确定清空当前清单和项目资料？', 'Clear the list and project details?'))) {
      tabDraft.forget();
      replaceDraft({ fields: ['', '', '', ''], rows: [] });
      byId('product').focus();
    }
  };
  byId('restore').onclick = () => byId('draft-file').click();
  let importNumber = 0;
  byId('draft-file').onchange = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const request = ++importNumber;
    try {
      if (file.size > 500000) throw Error();
      const data = parse(await file.text());
      if (request !== importNumber || !list.open) return;
      if (hasEntries() && !confirm(t('用草稿替换当前清单？', 'Replace this list with the selected draft?')))
        return;
      replaceDraft(data);
      tabDraft.flush();
      notify(t('已导入草稿。', 'Draft loaded.'));
    } catch {
      if (request !== importNumber || !list.open) return;
      notify(t('无法识别该草稿，原清单已保留。', 'Invalid draft. Your current list is unchanged.'));
    }
  };
  list.addEventListener('close', () => {
    if (!list.open) importNumber++;
  });
  const labels = () => [
    t('项目名称', 'Project'),
    t('交货地点', 'Delivery location'),
    t('期望交期', 'Requested date'),
    t('其他要求', 'Other requirements')
  ];
  const description = r => (r.quantity || t('待定', 'TBD')) + ' ' + unitName(r.unit);
  function restoreTab(data) {
    // A history entry can be restored with an older confirmation visible.
    // A changed list must be reviewed again; keep the existing fields if unchanged.
    if (JSON.stringify(data) === JSON.stringify(draft())) return;
    replaceDraft(data);
    if (reviewBox.open || reviewingOnline?.()) {
      openList();
      notify(t('本标签页的清单已更新，请重新核对。', 'Your list changed in this tab. Review it again.'));
    }
  }
  function connect() {
    tabDraft = installTabDraft({ byId, t, draft, parse, replaceDraft: restoreTab, hasEntries });
    if (typeof installRequests === 'function') {
      reviewingOnline = installRequests({
        byId,
        make,
        t,
        list,
        show,
        copyText,
        ready,
        canSubmit,
        draft,
        product,
        description,
        totals,
        reviewForWechat,
        complete: () => {
          dirty = false;
          tabDraft.forget();
          clearUndo();
        }
      });
    }
    updateCount();
  }
  const reviewBox = byId('review-order');
  function reviewForWechat() {
    if (!ready()) return;
    byId('preview-text').textContent = textList();
    show(reviewBox);
    reviewBox.querySelector('.dialog-body').scrollTop = 0;
  }
  byId('preview-order').onclick = reviewForWechat;
  byId('resume').onclick = () => reviewBox.close();
  byId('save-text').onclick = () => download(name() + '.txt', 'text/plain;charset=utf-8', textList());
  function textList() {
    const d = draft();
    return [
      t('立圣金属 · 工程询价清单', 'Lisheng Metal · Request for quotation'),
      ...labels().map((label, i) => label + '　' + (d.fields[i] || '—')),
      '',
      ...rows.map(
        (r, i) => i + 1 + '. ' + product(r.id).name() + '　' + description(r) + '　' + (r.spec || '—')
      ),
      ...(rows.length > 1 ? ['', t('分单位合计　', 'Totals by unit　') + totals()] : [])
    ].join('\n');
  }
  byId('copy-final').onclick = byId('copy').onclick = async () => {
    if (!ready()) return;
    const body = textList();
    await copyText(body, {
      source: reviewBox.open ? byId('preview-text') : null,
      success: t('清单已复制，可粘贴到微信发送。', 'List copied. Paste it into WeChat to send.'),
      fallback: reviewBox.open
        ? null
        : () => {
            download(name() + '.txt', 'text/plain;charset=utf-8', body);
            notify(t('无法访问剪贴板，已改为导出文本。', 'Clipboard unavailable. Text file exported.'));
          }
    });
  };
  byId('export').onclick = () => {
    if (!ready()) return;
    const cells = [
      [
        '#',
        t('询价产品', 'Product'),
        t('规格与图号', 'Specification / drawing'),
        t('数量', 'Quantity'),
        t('单位', 'Unit'),
        ...labels()
      ]
    ];
    const info = draft().fields;
    rows.forEach((r, i) =>
      cells.push([i + 1, product(r.id).name(), r.spec, r.quantity, unitName(r.unit), ...info])
    );
    const quote = v => {
      const s = String(v);
      return '"' + (/^[\s\u0000-\u001f]*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"';
    };
    download(
      name() + '.csv',
      'text/csv;charset=utf-8',
      '\ufeff' + cells.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n'
    );
    dirty = false;
    notify(t('已生成询价 CSV，未对外发送。', 'CSV created. Nothing was submitted.'));
  };
  function preparePrint() {
    if (!list.open) return;
    const p = byId('printout'),
      info = draft().fields,
      brand = make('div', undefined, 'print-brand');
    const company = make('div');
    company.append(
      make('b', t('成都立圣金属结构有限公司', 'Chengdu Lisheng Metal Structure Co., Ltd.')),
      make(
        'p',
        t('付经理　电话 ', 'Mr. Fu　Tel. ') +
          '+86 182 0047 5850　' +
          t('邮箱 ', 'Email ') +
          byId('company-email').textContent.trim() +
          '　' +
          t('微信 ', 'WeChat ') +
          '18200475850'
      )
    );
    brand.append(document.querySelector('.brand .logo').cloneNode(true), company);
    const title = make('div', undefined, 'print-title');
    title.append(
      make('h1', t('立圣金属 · 工程询价清单', 'Lisheng Metal · Request for quotation')),
      make('span', new Date().toLocaleDateString(t('zh-CN', 'en-CA')))
    );
    p.replaceChildren(brand, title);
    const meta = make('div', undefined, 'print-info');
    for (let i = 0; i < 3; i++) {
      const cell = make('div');
      cell.append(make('small', labels()[i]), make('p', info[i] || '—'));
      meta.append(cell);
    }
    const table = make('table'),
      thead = table.createTHead().insertRow();
    for (const label of [
      '#',
      t('询价项目', 'Item'),
      t('规格与图号', 'Specification / drawing'),
      t('数量', 'Quantity')
    ]) {
      const cell = make('th', label);
      cell.scope = 'col';
      thead.append(cell);
    }
    const body = table.createTBody();
    rows.forEach((r, i) => {
      const row = body.insertRow();
      for (const value of [i + 1, product(r.id).name(), r.spec || '—', description(r)])
        row.insertCell().textContent = value;
    });
    p.append(meta, table);
    if (rows.length > 1) p.append(make('p', t('分单位合计　', 'Totals by unit　') + totals()));
    p.append(make('h3', labels()[3]), make('p', info[3] || '—'));
    p.append(
      make(
        'p',
        t(
          '本单用于询价，供货与交付条件须另行确认。',
          'For quotation only. Confirm supply and delivery terms separately.'
        ),
        'print-end'
      )
    );
    document.body.classList.add('printing');
  }
  byId('print').onclick = () => {
    if (ready()) window.print();
  };
  addEventListener('beforeprint', preparePrint);
  addEventListener('afterprint', () => document.body.classList.remove('printing'));
  function refresh() {
    tabDraft.refresh();
    // Labels, options and prompts are localized when a row is created.
    rowViews = new WeakMap();
    if (list.open) renderRows();
    else lines.replaceChildren();
    const select = byId('product'),
      previous = select.value;
    const online = document.body.classList.contains('online');
    select.replaceChildren(
      ...materials.map(
        m =>
          new Option(m.name() + (online && !onlineProduct(m.id) ? t(' · 微信询价', ' · WeChat') : ''), m.id)
      )
    );
    if (previous) select.value = previous;
    if (removed) offerUndo(removed.item, removed.index);
    updateCount();
  }
  addEventListener('beforeunload', e => {
    if (dirty && hasEntries() && !tabDraft.flush()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  return {
    add,
    addGroup,
    contains,
    availableOnline,
    allowsOnline,
    unitName,
    openList,
    connect,
    refresh,
    download
  };
}
