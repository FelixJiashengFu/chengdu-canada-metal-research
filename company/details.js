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
  shotsFor,
  pictureFor,
  thumbFor,
  openPhoto,
  openSet,
  openList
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
      const controls = all('button,a,input', body);
      const index = controls.indexOf(document.activeElement);
      trail.push({
        draw: redraw,
        index,
        top: body.scrollTop,
        tabLeft: body.querySelector('.catalogue-tabs')?.scrollLeft
      });
    }
    if (!sheet.open) trail = [];
    redraw = draw;
    body.replaceChildren();
    foot.replaceChildren();
    draw();
    back.hidden = !trail.length;
    const previous = restore && all('button,a,input', body)[restore.index];
    show(sheet, { focus: previous || $('sheet-title') });
    body.scrollTop = restore?.top || 0;
    const tabs = body.querySelector('.catalogue-tabs');
    if (tabs) tabs.scrollLeft = restore?.tabLeft || 0;
    if (previous) previous.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  back.onclick = () => {
    const last = trail.pop();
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
  function addButton(id, spec, label) {
    const b = button(label || t('加入询价清单', 'Add to list'), 'primary', () => {
      if (!add(id, spec)) return;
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
      b.append(pictureFor(shot.file));
      strip.append(b);
    });
    return strip;
  }
  function openProduct(id) {
    present(() => {
      const item = product(id),
        note = item,
        shots = shotsFor(id);
      heading(item.name(), say(note.what));
      if (shots.length) body.append(photoStrip(shots));
      body.append(block(t('常见位置', 'Typical places'), make('p', say(note.use))));
      const wanted = item.prompts();
      body.append(block(t('询价时请写', 'Include in your request'), list(wanted, 'ticks')));
      const tip = make('p', say(note.tip), 'sheet-tip');
      body.append(block(t('量尺提示', 'Before you measure'), tip));
      if (note.std) {
        const rules = note.std.map(key => {
          const div = make('div');
          div.append(make('p', say(codeNotes[key].text)), cite(codeNotes[key].refs));
          return div;
        });
        body.append(
          block(
            t('标准与依据', 'Codes and sources'),
            ...rules,
            make(
              'p',
              t(
                '摘自公开页面，供核对图纸时参考。实际要求以项目设计和当地主管部门为准。',
                'Read from public pages to help compare drawings. The project design and local authority govern.'
              ),
              'sheet-fine'
            )
          )
        );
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
      const near = materials.filter(m => m.group === item.group && m.id !== id).slice(0, 4);
      if (near.length) {
        const row = make('div', undefined, 'chips');
        row.append(...near.map(m => productLink(m.id)));
        body.append(block(t('同类产品', 'Related products'), row));
      }
      const share = button(t('复制产品链接', 'Copy link'), 'link', () => {
        const url = new URL(location.href);
        url.hash = 'product-' + id;
        copyText(url.href, { success: t('产品链接已复制', 'Product link copied') });
      });
      if (location.protocol === 'https:') foot.append(share);
      foot.append(viewList(), addButton(id, ''));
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
            for (const code of codes)
              if (
                !add(
                  code,
                  t('参考', 'Reference: ') +
                    t(row[2], row[3]) +
                    ' · ' +
                    t('按本项目图纸', 'use my project drawings')
                )
              )
                break;
            openList();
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
  const families = [
    ['', '全部', 'All'],
    ['rail', '栏杆扶手', 'Railings'],
    ['door', '门系统', 'Doors'],
    ['desk', '服务台', 'Counters'],
    ['barrier', '分流设施', 'Barriers'],
    ['amenity', '乘客设施', 'Amenities'],
    ['floor', '防汛地面', 'Flood and floor'],
    ['custom', '定制加工', 'Custom'],
    ['steel', '钢材', 'Steel'],
    ['aluminium', '铝材', 'Aluminium'],
    ['glass', '玻璃', 'Glass'],
    ['openings', '铝门窗', 'Windows']
  ];
  const plain = s => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  function openCatalogue(group = '', word = '') {
    present(function draw() {
      heading(t('全部产品', 'All products'));
      const box = make('input');
      box.type = 'search';
      box.value = word;
      box.maxLength = 60;
      box.id = 'catalogue-search';
      box.placeholder = t(
        '产品名、材料或用途，如“玻璃护栏”',
        'Product, material or use, e.g. glass railings'
      );
      const label = make('label', t('搜索中英文产品', 'Search in English or Chinese'), 'search-label');
      label.htmlFor = box.id;
      const tabs = make('div', undefined, 'catalogue-tabs'),
        out = make('div', undefined, 'catalogue'),
        count = make('p', undefined, 'sheet-fine');
      count.setAttribute('role', 'status');
      tabs.setAttribute('role', 'group');
      tabs.setAttribute('aria-label', t('产品类别', 'Product categories'));
      const reset = button(t('清除搜索与筛选', 'Clear search and filters'), 'outline', () => {
        group = '';
        word = '';
        box.value = '';
        fill();
        box.focus();
      });
      const fill = () => {
        const key = plain(word);
        const found = materials.filter(m => {
          const match = m.id.toLowerCase() === key;
          const text = plain([...m.label, ...(m.aliases || []), ...m.hint, ...m.what, ...m.use].join(' '));
          return (!group || m.group === group) && (match || text.includes(key));
        });
        reset.hidden = found.length > 0;
        count.textContent = found.length
          ? t(
              '共 ' + found.length + ' 种，选择产品查看规格和询价建议。',
              'Showing ' + found.length + '. Choose a product for details and quoting tips.'
            )
          : t(
              '没有匹配的产品。请缩短关键词或清除筛选。',
              'No matching products. Try fewer words or clear the filters.'
            );
        out.replaceChildren(
          ...found.map(m => {
            const b = button(undefined, 'catalogue-item', () => openProduct(m.id)),
              shot = shotsFor(m.id)[0],
              words = make('span');
            const thumb = make('span', undefined, 'thumb');
            if (shot) thumb.append(thumbFor(shot));
            else if (['steel', 'aluminium', 'glass', 'openings'].includes(m.group)) {
              thumb.className = 'thumb crop ' + m.group;
              thumb.append(make('span'));
            } else thumb.append(icon('plus'));
            words.append(make('b', m.name()), make('small', say(m.use)));
            b.append(thumb, words, icon('arrow'));
            return b;
          })
        );
        for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.dataset.group === group));
      };
      for (const [key, zh, en] of families) {
        const b = button(t(zh, en), 'filter-chip', () => {
          group = key;
          fill();
        });
        b.dataset.group = key;
        tabs.append(b);
      }
      box.oninput = () => {
        word = box.value.trim();
        fill();
      };
      body.append(label, box, tabs, count, reset, out);
      fill();
      foot.append(viewList());
    });
  }
  const dayMs = 86400000;
  function openCredential(index) {
    present(() => {
      const note = credentialNotes[index],
        row = all('#qualifications .credentials>div')[index];
      heading(row.querySelector('strong').textContent, say(note.means));
      const end = Date.parse(note.until + 'T23:59:59+08:00'),
        now = Date.now(),
        left = Math.ceil((end - now) / dayMs);
      const clock = make('div', undefined, 'validity');
      clock.append(
        make(
          'strong',
          left > 0
            ? left.toLocaleString(t('zh-CN', 'en-CA')) + t(' 天', ' days')
            : t('证载日期已过', 'Listed date has passed')
        ),
        make('span', t('距证载到期日 ', 'until the listed expiry, ') + note.until.replaceAll('-', '.'))
      );
      if (note.from) {
        const start = Date.parse(note.from + 'T00:00:00+08:00'),
          bar = make('progress');
        bar.max = end - start;
        bar.value = Math.max(0, Math.min(end - start, now - start));
        bar.setAttribute(
          'aria-label',
          t('证载有效期已过去的比例', 'Share of the listed validity already elapsed')
        );
        clock.append(bar);
      }
      body.append(
        clock,
        block(t('证书覆盖', 'Covers'), list([say(note.covers)], 'ticks')),
        block(t('证书不覆盖', 'Does not cover'), list([say(note.excludes)], 'crosses'))
      );
      body.append(
        block(
          t('自己核实', 'Check it yourself'),
          make(
            'p',
            t(
              '在下方平台输入企业全称或统一社会信用代码 91510106667566627H，看证书状态和范围是否一致。天数按您设备的日期计算，不代表证书当前有效。',
              'Search the platform by company name or credit code 91510106667566627H and compare the status and scope. The day count uses your device’s date and does not confirm that the certificate is currently valid.'
            )
          ),
          cite(note.refs)
        )
      );
      foot.append(button(t('复制信用代码', 'Copy credit code'), 'outline', () => copy('91510106667566627H')));
      const next = (index + 1) % credentialNotes.length;
      foot.append(
        button(t('下一项证书', 'Next certificate'), 'primary', () => {
          redraw = null;
          openCredential(next);
        })
      );
    });
  }
  const prepared = processNotes.map(() => new Set());
  function openStep(index) {
    present(() => {
      const note = processNotes[index],
        item = all('#process li')[index],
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
  all('[data-step]').forEach(b => {
    b.onclick = () => openStep(+b.dataset.step);
  });
  all('[data-product]').forEach(b => {
    b.onclick = () => openProduct(b.dataset.product);
  });

  // Close-up photographs: every numbered point is also a row in the list beside it.
  let view = 0,
    point = 0;
  const seen = new Set();
  function showPoint(i, focus = false) {
    point = i;
    const [, , id, title, text] = closeUps[view].points[i];
    all('#closeup-photo .dot').forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
    all('#closeup-list button').forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
    $('closeup-text').replaceChildren(make('h3', say(title)), make('p', say(text)));
    const more = button(t('了解', 'About ') + product(id).name(), 'text-link', () => openProduct(id));
    more.append(icon('arrow'));
    $('closeup-text').append(more);
    seen.add(view + '-' + i);
    const total = closeUps.reduce((n, c) => n + c.points.length, 0);
    $('closeup-progress').textContent =
      seen.size === total
        ? t('全部看点都看过了，好眼力。', 'You found every detail. Sharp eyes.')
        : t('已看 ' + seen.size + ' / ' + total + ' 处', seen.size + ' of ' + total + ' details viewed');
    if (focus) all('#closeup-photo .dot')[i].focus({ preventScroll: true });
    if (seen.size === total && !showPoint.done) {
      showPoint.done = true;
      weldSparks($('closeup-progress'));
    }
  }
  function showCloseUp(i) {
    view = i;
    const c = closeUps[i],
      stage = $('closeup-photo');
    all('#closeup-tabs button').forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
    const svg = pictureFor(c.file);
    stage.replaceChildren(svg);
    const [w, h] = stationPhotos.images[c.file];
    stage.style.aspectRatio = w + '/' + h;
    c.points.forEach(([x, y, , title], n) => {
      const dot = button(String(n + 1), 'dot', () => {
        showPoint(n);
      });
      dot.style.left = x + '%';
      dot.style.top = y + '%';
      dot.setAttribute('aria-label', n + 1 + ' · ' + say(title));
      stage.append(dot);
    });
    $('closeup-list').replaceChildren(
      ...c.points.map(([, , , title], n) => {
        const b = button(undefined, '', () => showPoint(n));
        b.append(make('i', String(n + 1)), make('span', say(title)));
        return b;
      })
    );
    showPoint(0);
  }
  function drawCloseUps() {
    const keep = point;
    $('closeup-tabs').replaceChildren(
      ...closeUps.map((c, i) => button(say(c.title), 'filter-chip', () => showCloseUp(i)))
    );
    showCloseUp(view);
    showPoint(keep);
  }
  $('closeup-photo').addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const n = closeUps[view].points.length;
    e.preventDefault();
    showPoint((point + (e.key === 'ArrowRight' ? 1 : -1) + n) % n, true);
  });

  $('choose-another').onclick = () => openCatalogue();
  for (const button of all('[data-catalogue]')) button.onclick = () => openCatalogue();
  return {
    openProduct,
    openProject,
    openCatalogue,
    refresh() {
      drawCloseUps();
      if (sheet.open && redraw) present(redraw, { keep: true });
    }
  };
}
