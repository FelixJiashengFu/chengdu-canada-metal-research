'use strict';
// A short burst of welding sparks answers a completed action. It never plays on its own.
function weldSparks(target) {
  if (!target || matchMedia('(prefers-reduced-motion:reduce)').matches || !target.animate) return;
  const box = target.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'sparks';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.left = box.left + box.width / 2 + 'px';
  layer.style.top = box.top + box.height / 2 + 'px';
  (target.closest('dialog[open]') || document.body).append(layer);
  for (let i = 0; i < 16; i++) {
    const spark = document.createElement('i'),
      angle = Math.PI * (1.05 + 0.9 * Math.random()),
      reach = 34 + Math.random() * 62;
    const x = Math.cos(angle) * reach,
      y = Math.sin(angle) * reach,
      turn = (Math.atan2(y, x) * 180) / Math.PI;
    layer.append(spark);
    spark.animate(
      [
        { transform: 'rotate(' + turn + 'deg) scaleX(.4)', opacity: 1 },
        {
          transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + turn + 'deg) scaleX(1)',
          opacity: 1,
          offset: 0.55
        },
        {
          transform: 'translate(' + x * 1.25 + 'px,' + (y * 0.75 + 46) + 'px) rotate(75deg) scaleX(.3)',
          opacity: 0
        }
      ],
      { duration: 620 + Math.random() * 380, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'forwards' }
    );
  }
  setTimeout(() => layer.remove(), 1100);
}

function installDetails({
  byId: $,
  all,
  make,
  t,
  add,
  notify,
  product,
  icon,
  button,
  show,
  copyText,
  materials,
  projects,
  shotFor,
  shotsFor,
  pictureFor,
  stopPreview,
  thumbFor,
  openPhoto,
  openSet,
  openList,
  addGroup,
  contains,
  availableOnline,
  allowsOnline,
  unitName
}) {
  const sheet = $('sheet'),
    body = $('sheet-body'),
    foot = $('sheet-actions'),
    back = $('sheet-back');
  let trail = [],
    redraw = null;
  const say = pair => t(...pair);
  const block = (title, ...nodes) => {
    const s = make('section', undefined, 'sheet-block');
    s.append(make('h3', title), ...nodes);
    return s;
  };
  const list = (items, cls) => {
    const ul = make('ul', undefined, cls);
    for (const x of items) {
      const li = make('li');
      li.append(x);
      ul.append(li);
    }
    return ul;
  };
  const cite = keys => {
    const p = make('p', undefined, 'sheet-refs');
    for (const key of keys) {
      const [label, url] = references[key],
        a = make('a', say(label) + ' ↗');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      p.append(a);
    }
    return p;
  };
  function present(draw, { keep = false, restore } = {}) {
    if (!keep && sheet.open && redraw) {
      const controls = all('button,a,input,select', body);
      const index = controls.indexOf(document.activeElement);
      trail.push({
        draw: redraw,
        view: sheet.dataset.view,
        index,
        top: body.scrollTop
      });
    }
    if (!sheet.open) trail = [];
    sheet.dataset.view = 'detail';
    delete sheet.dataset.product;
    redraw = draw;
    body.replaceChildren();
    foot.replaceChildren();
    draw();
    catalogue.refresh();
    back.hidden = !trail.length;
    const previous = restore && all('button,a,input,select', body)[restore.index];
    show(sheet, { focus: previous || $('sheet-title') });
    body.scrollTop = restore?.top || 0;
    if (previous) previous.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  back.onclick = () => {
    const last = trail.pop();
    if (last?.view === 'compare' && !catalogue.canCompare()) {
      if (!backToCatalogue()) openCatalogue('');
      return;
    }
    if (last) present(last.draw, { keep: true, restore: last });
  };
  sheet.addEventListener('close', () => {
    if (!sheet.open) {
      redraw = null;
      trail = [];
    }
  });
  const heading = (title, note) => {
    $('sheet-title').textContent = title;
    if (note) body.append(make('p', note, 'sheet-lead'));
  };
  const viewList = () => button(t('查看询价清单', 'View RFQ list'), 'outline', openList);
  function addButton(id, spec) {
    const b = button(t('加入询价清单', 'Add to list'), 'primary', () => {
      if (!add(id, spec())) return;
      b.textContent = t('已加入，再加一行', 'Added. Add another');
      weldSparks(b);
      notify(product(id).name() + t('已加入清单', ' added to list'));
    });
    return b;
  }
  const productLink = id => {
    const b = button(undefined, 'chip', () => openProduct(id));
    b.append(make('span', product(id).name()), icon('arrow'));
    return b;
  };
  function photoStrip(shots) {
    const strip = make('div', undefined, 'sheet-photos');
    shots.slice(0, 8).forEach((shot, i) => {
      const b = button(undefined, 'sheet-photo', () => openSet(shots, i));
      b.setAttribute('aria-label', t('放大查看', 'View photo · ') + shot.title());
      b.setAttribute('aria-haspopup', 'dialog');
      b.dataset.photo = shot.file;
      const caption = make('span', shot.title());
      caption.append(icon('zoom'));
      b.append(pictureFor(shot.file), caption);
      strip.append(b);
    });
    return strip;
  }
  function openProduct(id, fromPhoto) {
    // A gallery opened from this exact product already has a sheet beneath it.
    // Return to that sheet instead of rebuilding it and losing the chosen type.
    if (sheet.open && sheet.dataset.product === id && $('gallery').open) {
      show(sheet);
      return;
    }
    let choice = -1;
    present(() => {
      const item = product(id),
        note = item;
      sheet.dataset.product = id;
      heading(item.name());
      const intro = make('div', undefined, 'product-intro');
      intro.append(catalogue.productInfo(item), make('p', say(note.what), 'sheet-lead'));
      body.append(intro);
      const examples = closeUps.filter(c => c.points.some(p => p[2] === id)).map(c => shotFor(c.file));
      const shots = [...new Set([...examples, ...shotsFor(id)])]
        .sort((a, b) => Number(b.file === fromPhoto) - Number(a.file === fromPhoto))
        .map(shot => (shot.id === id ? shot : { ...shot, id, example: true }));
      if (shots.length) {
        const photos = photoStrip(shots);
        const noteText = shots.some(s => s.example)
          ? t('应用示意，规格以图纸为准。', 'Illustrative applications. See drawings for specifications.')
          : '';
        const media = make('div', undefined, 'product-media');
        media.append(photos);
        if (noteText) media.append(make('p', noteText, 'sheet-fine'));
        body.append(media);
      }
      const types = make('div', undefined, 'type-picker');
      types.setAttribute('role', 'group');
      types.setAttribute('aria-label', t('选型参考', 'Configuration examples'));
      const status = make('p', undefined, 'sheet-fine');
      status.setAttribute('role', 'status');
      const addLine = addButton(id, () => (choice < 0 ? '' : say(item.types[choice])));
      function selectType(n) {
        choice = n;
        [...types.children].forEach((el, k) => el.setAttribute('aria-pressed', String(k === n)));
        status.textContent =
          n < 0
            ? t('选中后随产品加入清单。', 'Optional. Included when you add the product.')
            : t('将写入清单　', 'For your list · ') + say(item.types[n]);
        addLine.textContent = t('加入询价清单', 'Add to list');
      }
      item.types.forEach((pair, n) => {
        const option = button(say(pair), 'type-option', () => selectType(choice === n ? -1 : n));
        option.prepend(icon('tick'));
        types.append(option);
      });
      selectType(choice);
      const picker = block(t('选型参考', 'Options'), types, status);
      picker.querySelector('h3').append(make('small', t('默认单位 · ', 'Unit · ') + unitName(item.unit)));
      body.append(picker);
      body.append(block(t('常见位置', 'Typical locations'), make('p', say(note.use))));
      const wanted = item.prompts();
      body.append(block(t('询价参数', 'Enquiry details'), list(wanted, 'ticks')));
      const tip = make('p', say(note.tip), 'sheet-tip');
      body.append(block(t('尺寸复核', 'Dimensions'), tip));
      if (note.std) {
        const rules = note.std.map(key => {
          const div = make('div');
          div.append(make('p', say(codeNotes[key].text)), cite(codeNotes[key].refs));
          return div;
        });
        const sources = make('details', undefined, 'sheet-block product-sources');
        const summary = make('summary', t('标准与依据', 'Codes and sources'));
        summary.append(icon('down'));
        sources.append(
          summary,
          ...rules,
          make(
            'p',
            t('以项目设计及当地适用规范为准。', 'Project documents and applicable local codes govern.'),
            'sheet-fine'
          )
        );
        body.append(sources);
      }
      const used = projects.filter(row => row[7].split(' ').includes(id));
      if (used.length)
        body.append(
          block(
            t('列有同类产品的工程', 'Projects listing this type'),
            list(
              used.map(row => button(t(row[2], row[3]), 'link', () => openProject(row[0]))),
              'plain'
            )
          )
        );
      const related = {
        M4: ['R1', 'R21', 'R20', 'D5'],
        R20: ['R5', 'M4', 'R21'],
        C4: ['C2', 'C1', 'M5'],
        R21: ['R1', 'R6', 'M4']
      };
      const near =
        related[id]?.map(product) || materials.filter(m => m.group === item.group && m.id !== id).slice(0, 4);
      if (near.length) {
        const row = make('div', undefined, 'chips');
        row.append(...near.map(m => productLink(m.id)));
        body.append(block(t('关联产品', 'Related products'), row));
      }
      const share = button(t('复制产品链接', 'Copy link'), 'link', () => {
        copyText(catalogue.displayLink('product-' + id), {
          success: t('产品链接已复制', 'Product link copied')
        });
      });
      share.prepend(icon('copy-icon'));
      if (location.protocol === 'https:') foot.append(share);
      foot.append(viewList(), addLine);
    });
  }
  function openProject(id) {
    present(() => {
      const row = projects.find(p => p[0] === id),
        note = projectNotes[id],
        codes = row[7] ? row[7].split(' ') : [];
      heading(
        t(row[2], row[3]),
        t(row[4], row[5]) + (row[4] === note.place[0] ? '' : ' · ' + say(note.place))
      );
      if (row[9]) {
        const b = button(undefined, 'sheet-hero', () => openPhoto(row[9]));
        b.setAttribute('aria-label', t('查看实拍 · ', 'View photograph · ') + t(row[2], row[3]));
        b.append(pictureFor(row[9]));
        body.append(b);
      }
      if (note.facts.length) {
        const facts = make('dl', undefined, 'facts');
        for (const [name, value] of note.facts) {
          const div = make('div');
          div.append(make('dt', say(name)), make('dd', say(value)));
          facts.append(div);
        }
        body.append(facts);
      }
      body.append(make('p', say(note.text)));
      if (note.refs.length) body.append(cite(note.refs));
      body.append(
        make(
          'p',
          note.refs.length
            ? t(
                '公开报道按项目名称查得，介绍的是整个项目。立圣的供货范围以公司资料为准，未据此推断数量、金额或验收。',
                'Reports were matched by project name and describe the whole project. Lisheng’s scope follows the company’s own records. Quantities, value and acceptance are not implied.'
              )
            : t(
                '暂未找到可公开核对的项目报道，这里只列公司提供的名称和范围。',
                'No public report was found for this project. Only the name and scope supplied by the company are shown.'
              ),
          'sheet-fine'
        )
      );
      if (codes.length) {
        const row2 = make('div', undefined, 'chips');
        row2.append(...codes.map(productLink));
        body.append(block(t('涉及的产品', 'Products involved'), row2));
        foot.append(
          viewList(),
          button(t('按同类项目询价', 'Request something similar'), 'primary', () => {
            const spec =
              t('参考', 'Reference: ') +
              t(row[2], row[3]) +
              ' · ' +
              t('按本项目图纸', 'use my project drawings');
            if (addGroup(codes, spec)) openList();
          })
        );
      } else {
        foot.append(
          button(t('看看全部产品', 'Browse all products'), 'outline', () => openCatalogue()),
          viewList()
        );
      }
      const order = projects.map(p => p[0]),
        at = order.indexOf(id),
        next = projects[(at + 1) % projects.length];
      body.append(
        button(t('下一个项目　', 'Next project　') + t(next[2], next[3]), 'text-link', () => {
          redraw = null;
          openProject(next[0]);
        })
      );
    });
  }
  function backToCatalogue() {
    const previous = trail.findLastIndex(page => page.view === 'catalogue');
    if (previous < 0) {
      trail = [];
      redraw = null;
      return false;
    }
    const [last] = trail.splice(previous);
    present(last.draw, { keep: true, restore: last });
    return true;
  }
  const catalogue = installCatalogue({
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
  });
  const { openCatalogue, openComparison } = catalogue;
  const registeredName = $('about-h').dataset.zhEn || $('about-h').textContent;
  function openCredential(index) {
    present(
      () => {
        sheet.dataset.view = 'credential';
        sheet.scrollTop = 0;
        const cert = credentialNotes[index];
        const card = all('#qualifications .credentials > div')[index];
        const management = cert.registry === 'cnca';
        const holder = make('span', $('about-h').textContent);
        if (holder.textContent !== registeredName) {
          const registered = make('span', registeredName, 'credential-registered');
          registered.lang = 'zh-Hans';
          holder.append(registered);
        }
        const code = document.querySelector('.registry [data-copy]').dataset.copy;
        const [registry, url] = references[cert.registry];
        const title = card.querySelector('strong').textContent;
        heading(title + (management ? t('认证', ' certification') : ''));
        $('sheet-title').prepend(icon(cert.icon || 'i-award'));

        const record = make('dl', undefined, 'credential-record');
        function field(label, ...values) {
          const row = make('div');
          const value = make('dd');
          value.append(...values);
          row.append(make('dt', label), value);
          record.append(row);
        }
        const date = iso => {
          const time = make('time', iso.replaceAll('-', '.'));
          time.dateTime = iso;
          return time;
        };
        const copyCode = button(undefined, 'credential-copy', () =>
          copyText(code, { success: t('统一社会信用代码已复制', 'Credit code copied') })
        );
        copyCode.append(icon('copy-icon'), t('复制', 'Copy'));
        copyCode.setAttribute('aria-label', t('复制信用代码', 'Copy credit code'));
        const credit = make('div', undefined, 'credential-code');
        credit.append(make('span', code), copyCode);
        field(t('持证单位', 'Certificate holder'), holder);
        field(t('统一社会信用代码', 'Unified social credit code'), credit);
        if (management) field(t('认证标准', 'Standard'), card.querySelector('small').textContent);
        const scope = management
          ? t('认证范围', 'Certified scope')
          : cert.id === 'labour'
            ? t('资质类别及等级', 'Category and grade')
            : t('许可范围', 'Licensed activity');
        field(scope, say(cert.scope));
        const period = make('span', undefined, 'validity');
        if (cert.from) period.append(date(cert.from), t(' 至 ', ' to '));
        period.append(date(cert.until));
        field(cert.from ? t('证载有效期', 'Listed validity') : t('证载有效期至', 'Listed expiry'), period);
        body.append(record, make('p', say(cert.note), 'credential-note'));

        const lookup = make('section', undefined, 'credential-lookup');
        const link = make('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.append(make('span', say(registry)), icon('ne'));
        const instructions = management
          ? t(
              '可按企业全称查询认证信息。证书状态以认证机构公布的信息为准。',
              'Search by registered company name. Confirm the current status with the certification body.'
            )
          : t(
              '请使用企业全称或统一社会信用代码查询。证书状态以发证机关公布的信息为准。',
              'Search by company name or credit code. Confirm the current status with the issuing authority.'
            );
        lookup.append(make('h3', t('核实', 'Verification')), link, make('p', instructions));
        body.append(lookup);

        const total = credentialNotes.length;
        const move = step => () => openCredential((index + total + step) % total);
        const previous = button(undefined, 'credential-nav', move(-1));
        const next = button(undefined, 'credential-nav', move(1));
        previous.append(icon('left'), make('span', t('上一项', 'Previous')));
        next.append(make('span', t('下一项', 'Next')), icon('right'));
        const counter = make('span', undefined, 'credential-index');
        const number = n => String(n).padStart(2, '0');
        counter.append(make('b', number(index + 1)), ' / ' + number(total));
        foot.append(previous, counter, next);
      },
      { keep: true }
    );
  }
  const prepared = processNotes.map(() => new Set());
  function openStep(index) {
    present(() => {
      const note = processNotes[index],
        item = all('[data-step]')[index].closest('li'),
        done = prepared[index];
      heading(item.querySelector('h3').textContent, item.querySelector('p').textContent);
      const status = make('p', undefined, 'sheet-fine');
      status.setAttribute('role', 'status');
      const box = make('div', undefined, 'prep');
      const tell = () => {
        status.textContent =
          done.size === note.give.length
            ? t('这一步的资料齐了。', 'Everything for this step is ready.')
            : t(
                '已备 ' + done.size + ' / ' + note.give.length + ' 项',
                done.size + ' of ' + note.give.length + ' ready'
              );
      };
      note.give.forEach((pair, i) => {
        const label = make('label'),
          tick = make('input');
        tick.type = 'checkbox';
        tick.checked = done.has(i);
        tick.onchange = () => {
          if (tick.checked) done.add(i);
          else done.delete(i);
          tell();
          if (done.size === note.give.length) weldSparks(tick);
        };
        label.append(tick, make('span', say(pair)));
        box.append(label);
      });
      tell();
      body.append(
        block(t('您可以先备好', 'What to prepare'), box, status),
        block(t('这一步要谈定', 'Settle at this step'), make('p', say(note.settle))),
        block(t('容易忽略', 'Often missed'), make('p', say(note.watch), 'sheet-tip'))
      );
      foot.append(
        button(t('复制这份准备清单', 'Copy this checklist'), 'outline', () =>
          copy(
            item.querySelector('h3').textContent +
              '\n' +
              note.give.map((p, i) => (done.has(i) ? '☑ ' : '□ ') + say(p)).join('\n')
          )
        )
      );
      if (index < processNotes.length - 1)
        foot.append(
          button(t('下一步', 'Next step'), 'primary', () => {
            redraw = null;
            openStep(index + 1);
          })
        );
      else foot.append(button(t('打开询价清单', 'Open RFQ list'), 'primary', openList));
    });
  }
  const copy = text => copyText(text);
  all('[data-copy]').forEach(b => {
    b.onclick = () => copy(b.dataset.copy);
  });
  all('[data-cred]').forEach(b => {
    b.onclick = () => openCredential(+b.dataset.cred);
  });
  all('[data-certificate]').forEach(b => {
    b.onclick = () => openCredential(+b.dataset.certificate);
  });
  all('[data-step]').forEach(b => {
    b.onclick = () => openStep(+b.dataset.step);
  });
  all('[data-product]').forEach(b => {
    b.onclick = () => openProduct(b.dataset.product);
  });

  // Coordinates refer to the original field photo. A portrait can show a
  // closer crop on the page, while the viewer always retains the full photo.
  const stage = $('closeup-photo'),
    tabs = $('closeup-tabs'),
    chooser = $('closeup-kind');
  const seen = new Set();
  const total = closeUps.reduce((n, c) => n + c.points.length, 0);
  const meter = $('closeup-meter');
  meter.max = total;
  const params = new URLSearchParams(location.search);
  const requested = closeUps.find(c => String(c.file) === params.get('diagram'));
  const mark = Number(params.get('point'));
  let view = requested || closeUps[0],
    selectedPoint =
      requested && Number.isInteger(mark) && mark >= 1 && mark <= requested.points.length ? mark - 1 : 0,
    visible = closeUps;
  const position = n => String(n).padStart(2, '0');
  const nameOf = c => (c.file === 'arch' ? product('R20').name() : say(c.title));
  function showPoint(i, focus = false) {
    selectedPoint = i;
    const [, , id, title, text] = view.points[i];
    const dots = all('.dot', stage);
    for (const buttons of [dots, all('#closeup-list button')]) {
      buttons.forEach((b, n) => b.setAttribute('aria-pressed', String(i === n)));
    }
    const more = button(product(id).name(), 'field-product', () => openProduct(id, view.file));
    more.setAttribute('aria-haspopup', 'dialog');
    more.prepend(make('small', t('查看产品', 'Details')));
    more.append(icon('arrow'));
    const head = make('h4', say(title));
    head.prepend(make('span', position(i + 1)));
    $('closeup-text').replaceChildren(head, make('p', say(text)), more);
    seen.add(view.file + '-' + i);
    meter.value = seen.size;
    $('closeup-progress').textContent = t(
      '已看 ' + seen.size + ' / ' + total + ' 处',
      seen.size + ' / ' + total + ' viewed'
    );
    if (focus) dots[i].focus({ preventScroll: true });
    if (seen.size === total && !showPoint.done) {
      showPoint.done = true;
      weldSparks(meter);
    }
  }
  const tiles = closeUps.map(c => {
    const b = button(undefined, 'field-thumb', () => showCloseUp(c));
    b.append(pictureFor(c.file, { cover: true, thumbnail: true }), make('span'));
    tabs.append(b);
    return b;
  });
  function showCloseUp(c, initial = 0, focus = false) {
    view = c;
    const active = tiles[closeUps.indexOf(c)];
    tiles.forEach(b => b.setAttribute('aria-pressed', String(b === active)));
    if (focus) active.focus({ preventScroll: true });
    if (
      active.offsetLeft < tabs.scrollLeft ||
      active.offsetLeft + active.offsetWidth > tabs.scrollLeft + tabs.clientWidth
    ) {
      tabs.scrollLeft = active.offsetLeft - (tabs.clientWidth - active.offsetWidth) / 2;
    }
    $('closeup-index').textContent = position(visible.indexOf(c) + 1);
    $('closeup-count').textContent = ' / ' + position(visible.length);
    $('closeup-title').textContent = nameOf(c);
    const [w, h] = stationPhotos.images[c.file];
    const [top, height] = c.crop || [0, 100];
    stage.style.aspectRatio = w + ' / ' + (h * height) / 100;
    const old = stage.querySelector('img');
    if (old?.dataset.file !== String(c.file)) {
      if (old) stopPreview(old);
      const image = pictureFor(c.file, { cover: true, full: true });
      image.dataset.file = c.file;
      image.style.height = 10000 / height + '%';
      image.style.top = (-100 * top) / height + '%';
      stage.replaceChildren(image);
    } else stage.replaceChildren(old);
    stage.firstChild.alt = nameOf(c);
    $('closeup-list').replaceChildren(
      ...c.points.map(([x, y, , title], n) => {
        const dot = button(String(n + 1), 'dot', () => showPoint(n));
        dot.style.left = x + '%';
        dot.style.top = (100 * (y - top)) / height + '%';
        dot.setAttribute('aria-label', n + 1 + ' · ' + say(title));
        dot.setAttribute('aria-controls', 'closeup-text');
        stage.append(dot);
        const b = button(undefined, 'field-part', () => showPoint(n));
        b.append(make('i', String(n + 1)), make('span', say(title)));
        b.setAttribute('aria-controls', 'closeup-text');
        return b;
      })
    );
    showPoint(initial);
  }
  function drawCloseUps() {
    visible = closeUps.filter(c => !chooser.value || c.kind === chooser.value);
    tiles.forEach((b, i) => {
      b.hidden = !visible.includes(closeUps[i]);
      b.lastChild.textContent = say(closeUps[i].title);
    });
    for (const id of ['closeup-prev', 'closeup-next']) $(id).disabled = visible.length < 2;
    if (visible.includes(view)) showCloseUp(view, selectedPoint);
    else showCloseUp(visible[0]);
  }
  const permalink = $('closeup-copy-link');
  permalink.hidden = location.protocol !== 'https:' || !document.body.hasAttribute('data-home');
  permalink.onclick = () => {
    const url = new URL(document.querySelector('link[rel=canonical]').href);
    url.searchParams.set('diagram', view.file);
    url.searchParams.set('point', selectedPoint + 1);
    url.hash = 'closeup';
    copyText(url.href, { success: t('已复制当前标注的链接。', 'Link to this detail copied.') });
  };
  chooser.onchange = drawCloseUps;
  const step = n => showCloseUp(visible[(visible.indexOf(view) + n + visible.length) % visible.length]);
  $('closeup-prev').onclick = () => step(-1);
  $('closeup-next').onclick = () => step(1);
  $('closeup-zoom').onclick = () => openPhoto(view.file);
  for (const target of [tabs, stage, $('closeup-list')])
    target.addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key))
        return;
      const pictures = target === tabs;
      const n = pictures ? visible.length : view.points.length;
      const at = pictures ? visible.indexOf(view) : selectedPoint;
      const next =
        e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (at + (e.key === 'ArrowRight' ? 1 : -1) + n) % n;
      e.preventDefault();
      if (pictures) showCloseUp(visible[next], 0, true);
      else {
        showPoint(next, target === stage);
        if (target !== stage) target.children[next].focus({ preventScroll: true });
      }
    });

  return {
    openProduct,
    openProject,
    openCatalogue,
    openFamily: catalogue.openFamily,
    openCredential,
    openComparison,
    refresh() {
      catalogue.refresh();
      drawCloseUps();
      if (sheet.open && redraw) present(redraw, { keep: true });
    }
  };
}
