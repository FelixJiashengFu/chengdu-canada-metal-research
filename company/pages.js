'use strict';

// The official site has real entry URLs. Use the same document on internal
// navigation so unsent quotes, quick-enquiry fields and scene choices survive.
function installPages(context) {
  const { byId: $, all, t, make, notify, currentSection, updateLanguage } = context;
  const body = document.body;
  const hosted = body.hasAttribute('data-home');
  const home = $('home-flow');
  const stage = $('chapters');
  const routes = ['products', 'about'];
  const titles = {
    home: [
      '成都立圣金属结构有限公司 | 不锈钢工程、玻璃护栏与门窗系统',
      'Lisheng Metal | Stainless Steelwork, Railings, Doors and Windows'
    ],
    about: ['关于立圣 · 发展历程 | 成都立圣金属结构有限公司', 'About Lisheng | Company history'],
    products: ['产品体系 | 成都立圣金属结构有限公司', 'Products | Lisheng Metal']
  };
  const route = () => {
    const key = hosted
      ? location.pathname.split('/').filter(x => x && x !== 'en')[0]
      : new URLSearchParams(location.search).get('view');
    return routes.includes(key) ? key : '';
  };
  const primary = (page, en) => (en ? '/en/' : '/') + (page ? page + '/' : '');
  function address(page, { hash = '', slide = '', keep = false } = {}) {
    const url = new URL(location.href);
    const en = t(false, true);
    if (hosted) {
      url.pathname = primary(page, en);
      url.searchParams.delete('lang');
    } else {
      if (page) url.searchParams.set('view', page);
      else url.searchParams.delete('view');
      if (en) url.searchParams.set('lang', 'en');
      else url.searchParams.delete('lang');
    }
    if (!keep) {
      url.hash = hash;
      for (const name of ['slide', 'diagram', 'point']) url.searchParams.delete(name);
      if (slide) url.searchParams.set('slide', slide);
    }
    if (url.hash === '#en') url.hash = '';
    return url;
  }

  function links(page) {
    document.title = t(...titles[page || 'home']);
    for (const link of all('a[data-page]')) link.href = address(link.dataset.page);
    for (const link of all('header a:not([data-page]), footer a[href*="#"]:not([data-page])')) {
      if (link.hash) link.href = page ? address('', { hash: link.hash }) : link.hash;
    }
    if (!hosted) return;
    const canonical = document.querySelector('link[rel="canonical"]');
    const origin = new URL(canonical.href).origin;
    canonical.href = origin + primary(page, t(false, true));
    for (const a of all('link[hreflang]')) a.href = origin + primary(page, a.hreflang === 'en');
    document.querySelector('meta[property="og:url"]').content = canonical.href;
    document.querySelector('meta[property="og:title"]').content = document.title;
  }

  let assets;
  function load() {
    if (!body.dataset.chapterScript) {
      return typeof installChapters === 'function' ? Promise.resolve() : Promise.reject();
    }
    // Only the production homepage defers the horizontal layouts.
    if (!assets) {
      const style = make('link');
      style.rel = 'stylesheet';
      style.href = body.dataset.chapterStyle;
      const script = make('script');
      script.src = body.dataset.chapterScript;
      const nodes = typeof installChapters === 'function' ? [style] : [style, script];
      $('navigation').setAttribute('aria-busy', 'true');
      assets = Promise.all(
        nodes.map(
          node =>
            new Promise((resolve, reject) => {
              node.onload = resolve;
              node.onerror = reject;
              document.head.append(node);
            })
        )
      )
        .catch(error => {
          style.remove();
          script.remove();
          assets = null;
          throw error;
        })
        .finally(() => $('navigation').removeAttribute('aria-busy'));
    }
    return assets;
  }

  let carousel;
  let navigation = 0;
  function render(page, { focus = false, position, slide } = {}) {
    const was = body.dataset.page;
    carousel?.destroy();
    carousel = null;
    stage.replaceChildren();
    const oldHeading = $('main-title');
    const tag = page ? 'h2' : 'h1';
    if (oldHeading.localName !== tag) {
      const heading = make(tag, oldHeading.textContent);
      heading.id = oldHeading.id;
      oldHeading.replaceWith(heading);
    }
    home.hidden = !!page;
    stage.hidden = !page;
    if (page) {
      body.dataset.page = page;
      const initial = slide || new URLSearchParams(location.search).get('slide');
      const hooks = { ...context, homeAddress: id => address('', { hash: '#' + id }) };
      carousel = installChapters(hooks, stage, page, initial, id => {
        history.replaceState(history.state, '', address(page, { slide: id }));
      });
    } else delete body.dataset.page;
    links(page);
    currentSection();
    const target = page ? $('chapters-title') : $(location.hash.slice(1)) || $('main');
    if (focus) {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
    if (position !== undefined) window.scrollTo({ top: position, behavior: 'instant' });
    else if (focus && !page) target.scrollIntoView({ behavior: 'instant' });
    if ((was || page) && was !== page && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const view = page ? stage : home;
      view.animate?.([{ transform: 'translateX(' + (page ? 84 : -84) + 'px)' }, { transform: 'none' }], {
        duration: 340,
        easing: 'cubic-bezier(.2,.7,.2,1)'
      });
    }
  }

  async function navigate(page, { hash, back = false, initial = false, fromHistory = false } = {}) {
    const request = ++navigation;
    const originY = scrollY;
    if (page) {
      try {
        await load();
      } catch {
        if (request === navigation)
          notify(t('页面加载失败，请重试。', 'Page could not load. Please try again.'));
        return;
      }
    }
    if (request !== navigation) return;
    const prior = body.dataset.page;
    const from = history.state?.from;
    if (!initial && !fromHistory) {
      const fromHash = prior ? history.state?.homeHash : location.hash;
      const next = address(page, { hash: back ? fromHash || '' : hash });
      if (next.href !== location.href) {
        history.replaceState({ ...history.state, y: originY }, '', location.href);
        history.pushState(page ? { from: prior ? from : originY, homeHash: fromHash } : {}, '', next);
      }
    }
    const position = fromHistory ? history.state?.y : back ? from || 0 : page ? 0 : undefined;
    render(page, { focus: !initial, position: initial ? undefined : position });
    // The browser may follow an older #anchor after firing popstate. Restore
    // the exact point within the section once that native jump has run.
    if (fromHistory && position !== undefined) {
      requestAnimationFrame(() => {
        if (request === navigation) window.scrollTo({ top: position, behavior: 'instant' });
      });
    }
  }

  function start() {
    const first = route();
    if (first) navigate(first, { initial: true });
    else links('');
    document.addEventListener('click', event => {
      if (
        event.defaultPrevented ||
        event.button ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      )
        return;
      const link = event.target.closest('a');
      if (!link || link.target || link.hasAttribute('download')) return;
      const page = link.dataset.page;
      if (page) {
        event.preventDefault();
        navigate(page);
      } else if (body.dataset.page && link.matches('header a,footer a,#chapters [data-home-link]')) {
        if (!link.hash || !$(link.hash.slice(1))) return;
        event.preventDefault();
        navigate('', { hash: link.hash, back: link.hasAttribute('data-return') });
      } else navigation++;
    });
    window.addEventListener('popstate', () => {
      const page = route();
      updateLanguage(
        hosted
          ? location.pathname.startsWith('/en/') || new URLSearchParams(location.search).get('lang') === 'en'
          : new URLSearchParams(location.search).get('lang') === 'en' || location.hash === '#en'
      );
      if (page || body.dataset.page) navigate(page, { fromHistory: true });
      else links('');
    });
  }
  function translate() {
    const page = body.dataset.page || '';
    try {
      history.replaceState(history.state, '', address(page, { keep: true }));
    } catch {
      // Some local document viewers do not expose URL state.
    }
    if (page && carousel) render(page, { slide: carousel.selected() });
    else links(page);
  }
  return { start, translate };
}
