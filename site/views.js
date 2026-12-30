'use strict';
// One column of the study is on screen at a time. Moving to another slides sideways,
// keeps its address, and remembers where each column was left. Without this script the
// same sections still open through their anchors.
const portalViews = (() => {
  const root = document.getElementById('views');
  const views = [...root.children].filter(el => el.classList.contains('view'));
  const primary = document.getElementById('primary');
  const secondary = document.getElementById('secondary');
  const pager = document.getElementById('pager');
  const tabs = [...primary.querySelectorAll('a')];
  const rows = [...secondary.querySelectorAll('[data-group]')];
  const steps = rows.flatMap(row => [...row.querySelectorAll('a')]);
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const instant = top => window.scrollTo({ top, behavior: 'instant' });
  const viewOf = node => (node === document.body ? views[0] : node?.closest?.('.view'));
  const find = hash => {
    try {
      return document.getElementById(decodeURIComponent(hash.replace(/^#/, ''))) || null;
    } catch {
      return null;
    }
  };
  // Each view reads as a page of its own, so it is announced with a title of its own.
  const title = document.createElement('h1');
  title.id = 'view-title';
  title.className = 'visually-hidden';
  let current = views[0],
    running = null,
    aim = null,
    base = document.title;

  // The other pages need more characters in Kaiti than the first one. Fetch them at the first
  // sign of use, so that a page slides in with its type already in place.
  const fetchType = () => {
    if (document.documentElement.lang === 'en' || navigator.connection?.saveData) return;
    // The face that answers for every other character belongs to the project list, which loads it itself.
    for (const face of document.fonts || [])
      if (/^"?Lisheng Kai"?$/.test(face.family) && !/2E80-9FFF/i.test(face.unicodeRange)) face.load().catch(() => {});
  };
  for (const sign of ['pointerdown', 'keydown', 'scroll'])
    addEventListener(sign, fetchType, { once: true, passive: true });

  // ---- names, tabs and the page turner
  const stepOf = view => steps.find(a => viewOf(find(a.hash)) === view);
  const tabOf = view => tabs.find(a => a.dataset.group === view.dataset.group);
  function nameOf(view) {
    const tab = tabOf(view)?.textContent.trim() || '',
      step = stepOf(view)?.textContent.trim();
    return step ? [tab, step] : ['', tab];
  }
  const addressOf = view => (stepOf(view) || tabOf(view)).hash;
  function ink(bar, link) {
    const mark = bar.querySelector('.ink');
    if (!mark) return;
    mark.hidden = !link || !link.offsetWidth;
    if (mark.hidden) return;
    mark.style.setProperty('--x', link.offsetLeft + 'px');
    mark.style.setProperty('--w', link.offsetWidth + 'px');
  }
  function centre(bar, link) {
    if (!link || bar.scrollWidth <= bar.clientWidth) return;
    bar.scrollTo({
      left: link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2,
      behavior: still() ? 'instant' : 'smooth'
    });
  }
  function mark() {
    const tab = tabOf(current),
      step = stepOf(current);
    for (const a of [...tabs, ...steps]) {
      if (a === tab || a === step) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    for (const row of rows) row.hidden = row.dataset.group !== current.dataset.group;
    secondary.classList.toggle('shown', !!step);
    ink(primary, tab);
    const row = step?.closest('[data-group]');
    if (row) {
      ink(row, step);
      centre(row, step);
    }
    turn('prev', views[views.indexOf(current) - 1]);
    turn('next', views[views.indexOf(current) + 1]);
    const [group, name] = nameOf(current);
    title.textContent = [group, name].filter(Boolean).join(' · ');
    if (current === views[0]) title.remove();
    else if (!title.isConnected) root.before(title);
    document.title = title.isConnected ? title.textContent + ' | ' + base : base;
  }
  function turn(side, view) {
    const a = pager.querySelector('[data-turn=' + side + ']');
    a.hidden = !view;
    if (!view) return;
    const [group, name] = nameOf(view);
    a.href = addressOf(view);
    a.querySelector('small').textContent = group;
    a.querySelector('b').textContent = name;
  }

  // ---- one view slides out while the next one slides in
  function settle() {
    if (!running) return;
    const { from, to, motions } = running;
    running = null;
    for (const motion of motions) motion.cancel();
    for (const view of views) {
      view.classList.toggle('on', view === current);
      view.classList.remove('leaving', 'waiting');
      view.style.removeProperty('top');
      view.style.removeProperty('transform');
    }
    from.inert = to.inert = false;
    root.classList.remove('sliding');
  }
  const head = document.querySelector('.sitehead');
  const depth = () => head.offsetHeight + (stepOf(current) ? secondary.offsetHeight : 0);
  function place(node, block = 'start') {
    const title = current.querySelector('h1, h2'),
      box = node?.getBoundingClientRect?.();
    // A view opens at its very top. Anything further down stops just below the header.
    if (!box || node === document.body || node === current || (block === 'start' && (node === title || node.contains(title))))
      return 0;
    const room = innerHeight - depth(),
      gap = block === 'center' ? Math.max(20, (room - box.height) / 2) : 20;
    return Math.max(0, box.top + scrollY - depth() - gap);
  }
  function show(view, { node, block, top, from: started = 0, instantly } = {}) {
    settle();
    aim = { node, block, top };
    if (view === current) {
      window.scrollTo({ top: top ?? place(node, block), behavior: still() || instantly ? 'instant' : 'smooth' });
      return;
    }
    const from = current,
      lead = from.getBoundingClientRect().top,
      side = views.indexOf(view) > views.indexOf(from) ? 1 : -1;
    current = view;
    view.classList.remove('waiting');
    view.style.removeProperty('top');
    view.classList.add('on');
    from.classList.add('leaving');
    root.classList.add('sliding');
    mark();
    instant(top ?? place(node, block));
    from.style.top = lead - root.getBoundingClientRect().top + 'px';
    running = { from, to: view, motions: [] };
    if (instantly || still() || !from.animate) return settle();
    from.inert = true;
    const width = root.clientWidth,
      left = Math.max(0.25, 1 - Math.abs(started) / width),
      timing = { duration: 220 + 380 * left, easing: 'cubic-bezier(.22,.74,.18,1)', fill: 'both' };
    const run = (el, a, b) =>
      el.animate([{ transform: 'translate3d(' + a + 'px,0,0)' }, { transform: 'translate3d(' + b + 'px,0,0)' }], timing);
    running.motions = [run(from, started, -side * width), run(view, side * width + started, 0)];
    const mine = running;
    running.motions[1].finished.then(
      () => running === mine && settle(),
      () => {}
    );
  }

  // ---- addresses and history
  const remember = () => {
    try {
      history.replaceState({ ...history.state, top: Math.round(scrollY) }, '');
    } catch {
      /* Some local viewers do not allow this. */
    }
  };
  function record(hash) {
    if ((location.hash || '#' + document.body.id) === hash) return;
    remember();
    try {
      history.pushState({ top: 0 }, '', hash);
    } catch {
      location.hash = hash;
    }
  }
  function open(id, { push = true, focus = false, ...rest } = {}) {
    const node = find(id),
      view = viewOf(node);
    if (!view) return false;
    if (node.tagName === 'DETAILS') node.open = true;
    const moved = view !== current,
      held = document.activeElement;
    if (push) record('#' + node.id);
    show(view, { node, ...rest });
    if (focus) {
      node.tabIndex = node.tabIndex < 0 ? -1 : node.tabIndex;
      node.focus({ preventScroll: true });
    } else if (moved && held?.closest?.('.view, .pager, dialog') && !view.contains(held)) {
      // The link that was used has just left the screen.
      view.tabIndex = -1;
      view.focus({ preventScroll: true });
    }
    return true;
  }
  // Other scripts ask for an element. Its view comes first, then the element itself.
  function to(node, block = 'start') {
    const view = viewOf(node);
    if (!view) return;
    if (view !== current) record(addressOf(view));
    else if (block === 'nearest') {
      const box = node.getBoundingClientRect();
      if (box.top >= depth() && box.bottom <= innerHeight - 14) return;
    }
    show(view, { node, block });
  }

  document.addEventListener('click', event => {
    const a = event.target.closest?.('a[href^="#"]');
    if (!a || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    if (!viewOf(find(a.hash))) return;
    event.preventDefault();
    open(a.hash);
  });
  window.addEventListener('popstate', event => {
    const hash = location.hash || '#' + document.body.id;
    if (!viewOf(find(hash))) return;
    open(hash, { push: false, top: event.state?.top });
  });
  let resting;
  window.addEventListener(
    'scroll',
    () => {
      clearTimeout(resting);
      resting = setTimeout(() => !running && remember(), 160);
    },
    { passive: true }
  );

  // ---- a finger drags the page, the keyboard turns it
  const neighbour = side => views[views.indexOf(current) + side];
  let drag;
  const own = 'input, select, textarea, #feature, svg.facade-svg, .atlas, [data-pan]';
  function sideways(node) {
    for (let el = node; el && el !== root; el = el.parentElement)
      if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
    return false;
  }
  root.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || !e.isPrimary || running) return (drag = null);
    if (e.clientX < 26 || e.clientX > innerWidth - 26 || e.target.closest(own) || sideways(e.target)) return (drag = null);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, dx: 0 };
  });
  root.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) return (drag = null);
      if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      drag.on = true;
      root.setPointerCapture?.(e.pointerId);
      root.classList.add('sliding');
    }
    const side = dx < 0 ? 1 : -1,
      next = neighbour(side);
    if (drag.next && drag.next !== next) {
      drag.next.classList.remove('waiting');
      drag.next.style.removeProperty('transform');
    }
    drag.next = next;
    drag.dx = next ? dx : dx * 0.22;
    drag.speed = dx / Math.max(1, e.timeStamp - drag.at);
    current.style.transform = 'translate3d(' + drag.dx + 'px,0,0)';
    if (next) {
      next.classList.add('waiting');
      next.style.top = Math.max(0, -root.getBoundingClientRect().top + head.offsetHeight) + 'px';
      next.style.transform = 'translate3d(' + (side * root.clientWidth + dx) + 'px,0,0)';
    }
  });
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const { on, next, dx, speed } = drag;
    drag = null;
    if (!on) return;
    const far = Math.abs(dx) > root.clientWidth * 0.28 || (Math.abs(speed) > 0.45 && Math.abs(dx) > 40);
    current.style.removeProperty('transform');
    if (next) next.style.removeProperty('transform');
    if (next && far && e.type === 'pointerup') {
      record(addressOf(next));
      show(next, { top: 0, from: dx });
      return;
    }
    const back = [
      current.animate([{ transform: 'translate3d(' + dx + 'px,0,0)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' })
    ];
    if (next)
      back.push(
        next.animate(
          [
            { transform: 'translate3d(' + (Math.sign(-dx) * root.clientWidth + dx) + 'px,0,0)' },
            { transform: 'translate3d(' + Math.sign(-dx) * root.clientWidth + 'px,0,0)' }
          ],
          { duration: 260, easing: 'ease-out' }
        )
      );
    running = { from: current, to: next || current, motions: back };
    const mine = running;
    back[0].finished.then(
      () => running === mine && settle(),
      () => {}
    );
  }
  root.addEventListener('pointerup', release);
  root.addEventListener('pointercancel', release);
  document.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (document.querySelector('dialog[open]')) return;
    const at = document.activeElement;
    if (at && at !== document.body && !at.matches('.view, #primary a, #secondary a, .pager a')) return;
    const next = neighbour(e.key === 'ArrowRight' ? 1 : -1);
    if (!next) return;
    e.preventDefault();
    record(addressOf(next));
    show(next, { top: 0 });
    if (at?.matches('#secondary a')) (stepOf(next) || tabOf(next)).focus({ preventScroll: true });
    else if (at?.matches('#primary a')) tabOf(next).focus({ preventScroll: true });
  });

  // ---- start
  // The other language takes more or less room. The heading being read stays where it is.
  let pin;
  document.getElementById('lang')?.addEventListener(
    'click',
    () => {
      const top = node => node.getBoundingClientRect().top,
        node = scrollY > 0 && [...current.querySelectorAll('h2, h3')].find(el => el.offsetParent && top(el) >= depth() - 2);
      pin = node && { node, top: top(node) };
      // One correction is enough. Browsers that anchor scrolling would add their own.
      if (pin) document.documentElement.style.overflowAnchor = 'none';
    },
    { capture: true }
  );
  window.addEventListener('site-language', () => {
    base = document.title;
    mark();
    requestAnimationFrame(() => {
      if (pin && pin.node.offsetParent) instant(scrollY + pin.node.getBoundingClientRect().top - pin.top);
      pin = null;
      requestAnimationFrame(() => document.documentElement.style.removeProperty('overflow-anchor'));
    });
  });
  const again = () => {
    ink(primary, tabOf(current));
    const step = stepOf(current);
    if (step) ink(step.closest('[data-group]'), step);
  };
  if ('ResizeObserver' in window) new ResizeObserver(again).observe(primary);
  window.addEventListener('resize', again);
  // Late fonts change line breaks. A jump made before then is aimed once more, unless the reader has moved on.
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown'])
    window.addEventListener(type, () => (aim = null), { passive: true, capture: true });
  document.fonts?.ready.then(() => {
    again();
    requestAnimationFrame(() => {
      if (aim && !running) instant(aim.top ?? place(aim.node, aim.block));
      aim = null;
    });
  });
  try {
    history.scrollRestoration = 'manual';
  } catch {
    /* Keep the browser default. */
  }
  root.classList.add('ready');
  document.documentElement.classList.add('paged');
  views[0].classList.add('on');
  mark();
  // An address may carry filters without naming a section. The filters say which one is meant.
  const filters = { cn: 'china', duty: 'us-duty', items: 'match', pack: 'match', kit: 'match', mode: 'market', item: 'market' };
  const hinted = () => {
    for (const key of new URLSearchParams(location.search).keys())
      if (filters[key.split('-')[0]]) return filters[key.split('-')[0]];
    return '';
  };
  // Scripts further down draw charts and lists, so the first jump waits for them.
  const begin = () => {
    const hash = location.hash || hinted();
    if (!location.hash && hash) {
      try {
        history.replaceState(history.state, '', '#' + hash);
      } catch {
        /* The view still opens, only the address stays short. */
      }
    }
    if (hash) open(hash, { push: false, instantly: true, top: history.state?.top });
    else if (history.state?.top) instant(history.state.top);
  };
  queueMicrotask(begin);
  return { open, to, get current() { return current; }, names: nameOf, views };
})();
