'use strict';

// Native dialogs own focus trapping and Escape. A child (e.g. a product photo)
// leaves its parent in place so closing it also restores the scroll position.
function createInterface({ byId, all, make, t }) {
  const stack = [];
  const current = () => stack.findLast(dialog => dialog.open);
  let messageTimer;
  function notify(text) {
    const msg = byId('message');
    const parent = current() || document.body;
    if (msg.parentNode !== parent) parent.append(msg);
    msg.hidden = false;
    msg.textContent = '';
    clearTimeout(messageTimer);
    requestAnimationFrame(() => {
      msg.textContent = text;
    });
    messageTimer = setTimeout(() => {
      msg.hidden = true;
    }, 3800);
  }
  function closeAll() {
    for (const dialog of [...stack].reverse()) if (dialog.open) dialog.close();
  }
  function show(dialog, { replace = false, focus } = {}) {
    if (replace) closeAll();
    if (dialog.open) {
      while (current() && current() !== dialog) current().close();
    } else {
      const previous = stack.indexOf(dialog);
      if (previous >= 0) stack.splice(previous, 1);
      stack.push(dialog);
      dialog.showModal();
    }
    if (focus) focus.focus({ preventScroll: true });
  }
  for (const dialog of all('dialog')) {
    // An online request cannot be dismissed while awaiting a receipt.
    if (dialog.id !== 'checkout') {
      for (const button of all('[data-close]', dialog)) button.onclick = () => dialog.close();
      dialog.addEventListener('click', e => {
        if (e.target !== dialog || e.detail === 0) return;
        const r = dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          dialog.close();
      });
    }
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      const index = stack.indexOf(dialog);
      if (index >= 0) stack.splice(index, 1);
      if (dialog.contains(byId('message'))) byId('message').hidden = true;
    });
  }

  function icon(name) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    node.setAttribute('class', 'ic');
    node.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(node.namespaceURI, 'use');
    use.setAttribute('href', '#' + name);
    node.append(use);
    return node;
  }
  function button(text, cls, action) {
    const node = make('button', text, cls);
    node.type = 'button';
    if (action) node.onclick = action;
    return node;
  }
  async function copyText(text, { source, success, fallback } = {}) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const opener = document.activeElement;
      const area = make('textarea');
      area.value = text;
      area.className = 'visually-hidden';
      area.readOnly = true;
      area.setAttribute('aria-label', t('复制内容', 'Text to copy'));
      (current() || document.body).append(area);
      area.select();
      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch {
        /* Use manual copy below. */
      }
      area.remove();
      opener?.focus({ preventScroll: true });
      if (!copied) {
        if (fallback) fallback();
        else if (source) {
          window.getSelection()?.selectAllChildren(source);
          notify(t('已选中文字，请手动复制。', 'Text selected. Copy it manually.'));
        } else notify(t('复制未成功，请手动选择文字。', 'Select the text to copy it manually.'));
        return false;
      }
    }
    notify(success || t('已复制', 'Copied'));
    return true;
  }
  return { notify, show, icon, button, copyText };
}

function installNavigation({ byId, all }) {
  const nav = byId('navigation');
  const toggle = byId('menu-toggle');
  const links = all('a', nav);
  const sections = links.map(link => [
    link,
    byId({ products: 'applications', about: 'about' }[link.dataset.page] || link.hash.slice(1))
  ]);
  const compact = matchMedia('(max-width: 58.75em)');
  function menu(open) {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('use').setAttribute('href', open ? '#x' : '#menu');
  }
  const expanded = () => nav.classList.contains('open');
  toggle.onclick = () => menu(!expanded());
  document.addEventListener('click', e => {
    if (expanded() && !toggle.contains(e.target)) menu(false);
  });
  document.addEventListener('focusin', e => {
    if (expanded() && !toggle.contains(e.target) && !nav.contains(e.target)) menu(false);
  });
  document.addEventListener('keydown', e => {
    if (!expanded()) return;
    if (e.key === 'Escape') {
      menu(false);
      toggle.focus();
    }
    if (e.key !== 'Tab') return;
    if (e.target === toggle && !e.shiftKey) {
      e.preventDefault();
      links[0].focus();
    } else if (e.target === links[0] && e.shiftKey) {
      e.preventDefault();
      toggle.focus();
    } else if (e.target === links.at(-1) && !e.shiftKey) {
      menu(false);
      // Continue past the compact header, instead of cycling back into its tools.
      toggle.focus();
    }
  });
  for (const [link, target] of sections) {
    link.addEventListener('click', event => {
      menu(false);
      if (link.dataset.page || document.body.dataset.page || event.defaultPrevented) return;
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    });
  }
  let active;
  const mast = document.querySelector('.mast');
  function update() {
    const page = document.body.dataset.page;
    mast.classList.toggle('solid', !!page || window.scrollY > 24);
    const last = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
    const edge = mast.offsetHeight + 12;
    const next = page
      ? links.find(link => link.dataset.page === page)
      : last
        ? links.at(-1)
        : sections.findLast(([, section]) => section.getBoundingClientRect().top <= edge)?.[0];
    if (next === active && active?.getAttribute('aria-current') === (page ? 'page' : 'location')) return;
    for (const link of links) link.removeAttribute('aria-current');
    next?.setAttribute('aria-current', page ? 'page' : 'location');
    active = next;
  }
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  }
  compact.addEventListener('change', () => menu(false));
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, { passive: true });
  return schedule;
}
