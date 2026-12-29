'use strict';
(() => {
  const byId = id => document.getElementById(id);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const make = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  let english =
    location.hash === '#en' ||
    document.documentElement.lang === 'en' ||
    new URLSearchParams(location.search).get('lang') === 'en';
  const t = (zh, en) => (english ? en : zh);
  const translations = ['en', 'ph', 'label', 'alt'].flatMap(key => {
    const attr = { en: 'textContent', ph: 'placeholder', label: 'ariaLabel', alt: 'alt' }[key];
    return all('[data-' + key + ']').map(node => [
      node,
      attr,
      node.dataset['zh' + key[0].toUpperCase() + key.slice(1)] ?? node[attr],
      node.dataset[key]
    ]);
  });
  const storeTemplate = byId('store-template');
  const storeImage = storeTemplate?.content.querySelector('img') || document.querySelector('.store-sign img');
  const loadStore = () => {
    if (storeTemplate?.isConnected) storeTemplate.replaceWith(storeImage);
  };
  if (storeTemplate) {
    translations.push([
      storeImage,
      'alt',
      storeImage.dataset.zhAlt ?? storeImage.alt,
      storeImage.dataset.alt
    ]);
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        entries => {
          if (!entries.some(entry => entry.isIntersecting)) return;
          loadStore();
          observer.disconnect();
        },
        { rootMargin: '540px' }
      );
      observer.observe(storeTemplate.parentNode);
    } else loadStore();
  }
  byId('sign-plaque').onclick = () => {
    loadStore();
    byId('plaque-image').setAttribute('href', storeImage.src);
    ui.show(byId('plaque-frame'));
  };
  const base = { byId, all, make, t };
  const categories = document.querySelector('.categories');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        categories.classList.add('materials-ready');
        observer.disconnect();
      },
      { rootMargin: '500px' }
    );
    observer.observe(categories);
  } else categories.classList.add('materials-ready');
  const ui = createInterface(base);
  const currentSection = installNavigation(base);
  const materials = productData.map(item => ({
    ...item,
    name: () => t(...item.label),
    prompt: () => t(...item.hint),
    prompts: () =>
      t(...item.hint)
        .split(t('、', ', '))
        .flatMap(part => part.split(t('与', ' and ')))
        .map(s => s.trim())
        .filter(Boolean)
  }));
  const products = new Map(materials.map(m => [m.id, m]));
  const product = id => products.get(id);
  let details;
  const actions = {
    ...base,
    ...ui,
    product,
    materials,
    openProduct: id => details.openProduct(id),
    openProject: id => details.openProject(id)
  };
  const inquiry = installInquiry(actions);
  const shared = { ...actions, ...inquiry };
  const gallery = installGallery(shared);
  byId('product-total').textContent = products.size;
  byId('project-total').textContent = projectList.length;
  byId('photo-total').textContent = gallery.total;
  byId('city-total').textContent = cityList.length;
  for (const frame of all('[data-cover]')) {
    const key = frame.dataset.cover;
    frame.append(gallery.pictureFor(+key || key, { cover: true }));
  }
  const refreshPortfolio = installPortfolio({ ...shared, ...gallery });
  details = installDetails({ ...shared, projects: projectList, ...gallery });

  function changeLanguage() {
    for (const [node, attr, zh, en] of translations) node[attr] = t(zh, en);
    document.documentElement.lang = t('zh-Hans', 'en');
    byId('lang').lang = t('en', 'zh-Hans');
    for (const link of all('[data-guide]')) {
      link.setAttribute('href', t('/', '/en/') + 'products/' + link.dataset.guide + '/');
    }
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      canonical.href = document.querySelector('link[hreflang="' + t('zh-Hans', 'en') + '"]').href;
      document.querySelector('meta[property="og:url"]').content = canonical.href;
    }
    document.title = t(
      '成都立圣金属结构有限公司 | 不锈钢工程、玻璃护栏与门窗系统',
      'Lisheng Metal | Stainless Steelwork, Railings, Doors and Windows'
    );
    inquiry.refresh();
    gallery.refresh();
    refreshPortfolio();
    details.refresh();
    currentSection();
  }
  byId('lang').onclick = () => {
    english = !english;
    changeLanguage();
    const next = new URL(location.href);
    if (document.body.hasAttribute('data-home')) {
      next.pathname = t('/', '/en/');
      next.searchParams.delete('lang');
    } else if (english) next.searchParams.set('lang', 'en');
    else next.searchParams.delete('lang');
    if (next.hash === '#en') next.hash = '';
    try {
      history.replaceState(null, '', next);
    } catch {
      /* file viewers may block URL updates */
    }
  };
  inquiry.connect();
  changeLanguage();
  const asset = path => (document.body.dataset.assets || '') + path;
  byId('view-card').onclick = () => {
    const key = t('contact', 'contact-en');
    const photo = byId('contact-card');
    const src = stationPhotos.cards?.[key] || asset('assets/' + key + '.png');
    photo.src = src;
    photo.alt =
      t('立圣金属 · 付先生', 'Lisheng Metal · Mr. Fu') +
      t(
        ' · 中国 +86 182 0047 5850 · 北美 +1 416 457 3476 · 微信 18200475850',
        ' · China +86 182 0047 5850 · North America +1 416 457 3476 · WeChat 18200475850'
      );
    byId('download-card').href = src;
    byId('download-card').download = t('立圣金属-微信名片.png', 'Lisheng-Metal-Contact.png');
    ui.show(byId('card'));
  };
  byId('copy-wechat').onclick = byId('wechat').onclick = async event => {
    const number = event.currentTarget.querySelector('strong');
    await ui.copyText(number.textContent, {
      source: number,
      success: t('已复制付先生的微信号。', 'WeChat ID copied.')
    });
  };
  byId('vcard').onclick = () => {
    const name = t('付先生', 'Mr. Fu'),
      org = t('成都立圣金属结构有限公司', 'Chengdu Lisheng Metal Structure Co., Ltd.');
    const phone = id => byId(id).getAttribute('href').slice(4);
    const wechat = byId('wechat').querySelector('strong').textContent;
    const entries = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:' + t('付', 'Fu') + ';;;;',
      'FN:' + name,
      'ORG:' + org.replaceAll(',', '\\,'),
      'item1.TEL;TYPE=CELL,VOICE:' + phone('tel-china'),
      'item1.X-ABLabel:' + t('中国', 'China'),
      'item2.TEL;TYPE=WORK,VOICE:' + phone('tel-america'),
      'item2.X-ABLabel:' + t('北美', 'North America'),
      'NOTE:WeChat ' + wechat,
      'URL:https://www.cdlishengmetal.com/' + t('', 'en/'),
      'END:VCARD',
      ''
    ];
    inquiry.download('Lisheng-Fu.vcf', 'text/vcard;charset=utf-8', entries.join('\r\n'));
  };
  function openFromLink() {
    if (document.querySelector('dialog[open]')) return;
    const hash = location.hash.slice(1);
    if (hash === 'inquiry') {
      inquiry.openList();
    } else if (hash === 'catalogue') {
      details.openCatalogue();
    } else if (hash.startsWith('compare-')) {
      if (!details.openComparison(hash.slice(8).split(','))) return;
    } else if (hash.startsWith('product-') && product(hash.slice(8))) {
      details.openProduct(hash.slice(8));
    } else return;
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch {
      /* local file */
    }
  }
  window.addEventListener('hashchange', openFromLink);
  openFromLink();
})();
