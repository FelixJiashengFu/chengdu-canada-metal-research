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

  const pages = installPages({
    ...shared,
    ...gallery,
    ...details,
    storeImage,
    currentSection,
    updateLanguage(en) {
      if (english === en) return;
      english = en;
      changeLanguage();
    }
  });

  function changeLanguage() {
    for (const [node, attr, zh, en] of translations) node[attr] = t(zh, en);
    document.documentElement.lang = t('zh-Hans', 'en');
    byId('lang').lang = t('en', 'zh-Hans');
    for (const link of all('[data-guide]')) {
      link.setAttribute('href', t('/', '/en/') + 'products/' + link.dataset.guide + '/');
    }
    inquiry.refresh();
    gallery.refresh();
    refreshPortfolio();
    details.refresh();
    currentSection();
  }
  byId('lang').onclick = () => {
    english = !english;
    changeLanguage();
    pages.translate();
  };
  inquiry.connect();
  changeLanguage();
  pages.start();
  const asset = path => (document.body.dataset.assets || '') + path;
  const email = byId('company-email').querySelector('strong');
  byId('copy-email').onclick = () =>
    ui.copyText(email.textContent, {
      source: email,
      success: t('公司邮箱已复制', 'Email address copied')
    });
  for (const trigger of all('[data-code]')) {
    trigger.onclick = () => {
      const key = trigger.dataset.code;
      const isWechat = key === 'wechat';
      const label = isWechat ? t('微信', 'WeChat') : 'WhatsApp';
      const image = byId('qr-' + key);
      byId('code-heading').textContent = label + t(isWechat ? '二维码' : ' 二维码', ' QR code');
      byId('code-icon').setAttribute('href', isWechat ? '#wechat-icon' : '#wa-icon');
      const kind = isWechat ? t('微信号', 'WeChat ID') : t('电话', 'Phone');
      const number = byId('code-number');
      number.textContent = byId(isWechat ? 'wechat' : 'tel-china').querySelector('strong').textContent;
      byId('code-kind').textContent = kind;
      const copy = byId('code-copy');
      copy.onclick = () =>
        ui.copyText(isWechat ? number.textContent : byId('tel-china').getAttribute('href').slice(4), {
          source: number,
          success: isWechat
            ? t('微信号已复制', 'WeChat ID copied')
            : t('电话号码已复制', 'Phone number copied')
        });
      byId('code-image').src = image.src;
      byId('code-image').alt = image.alt;
      byId('code-hint').textContent = isWechat
        ? t(
            '微信扫一扫添加好友，也可保存后从相册识别。',
            'Scan to add Mr. Fu, or save the code and select it in WeChat’s scanner.'
          )
        : t('用 WhatsApp 扫码，或直接打开对话。', 'Scan with WhatsApp or open the chat directly.');
      byId('save-code').href = image.src;
      byId('save-code').download = 'Lisheng-' + key + '.png';
      byId('open-chat').href = byId('chat-' + key).href;
      byId('open-chat-title').textContent = t(isWechat ? '打开' : '打开 ', 'Open ') + label;
      ui.show(byId('code-viewer'));
    };
  }
  byId('view-card').onclick = () => {
    const key = t('contact', 'contact-en');
    const photo = byId('contact-card');
    const version = photo.dataset.version ? '?v=' + photo.dataset.version : '';
    const src = stationPhotos.cards?.[key] || asset('assets/' + key + '.png' + version);
    photo.src = src;
    photo.alt =
      t('立圣金属 · 付经理', 'Lisheng Metal · Mr. Fu') +
      ' · +86 182 0047 5850 · ' +
      email.textContent +
      t(' · 微信 ', ' · WeChat ') +
      '18200475850 · WhatsApp';
    byId('download-card').href = src;
    byId('download-card').download = t('立圣金属-微信名片.png', 'Lisheng-Metal-Contact.png');
    ui.show(byId('card'));
  };
  byId('copy-wechat').onclick = byId('wechat').onclick = async event => {
    const number = event.currentTarget.querySelector('strong');
    await ui.copyText(number.textContent, {
      source: number,
      success: t('已复制付经理的微信号。', 'WeChat ID copied.')
    });
  };
  byId('vcard').onclick = () => {
    const name = t('付经理', 'Mr. Fu'),
      org = t('成都立圣金属结构有限公司', 'Chengdu Lisheng Metal Structure Co., Ltd.');
    const phone = id => byId(id).getAttribute('href').slice(4);
    const wechat = byId('wechat').querySelector('strong').textContent;
    const entries = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:' + t('付', 'Fu') + ';;;;',
      'FN:' + name,
      'TITLE:' + t('经理', 'Manager'),
      'ORG:' + org.replaceAll(',', '\\,'),
      'item1.TEL;TYPE=CELL,VOICE:' + phone('tel-china'),
      'item1.X-ABLabel:' + t('中国', 'China'),
      'EMAIL;TYPE=INTERNET,WORK:' + email.textContent,
      'item2.URL:' + byId('chat-whatsapp').href,
      'item2.X-ABLabel:WhatsApp',
      'NOTE:WeChat ' + wechat,
      'URL:https://www.cdlishengmetal.com/' + t('', 'en/'),
      'END:VCARD',
      ''
    ];
    inquiry.download('Lisheng-Fu.vcf', 'text/vcard;charset=utf-8', entries.join('\r\n'));
  };
  function openFromLink() {
    // Reuse a sheet's back stack without displacing an active checkout or image viewer.
    if (document.querySelector('dialog[open]:not(#sheet)')) return;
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
      history.replaceState(history.state, '', location.pathname + location.search);
    } catch {
      /* local file */
    }
  }
  window.addEventListener('hashchange', openFromLink);
  openFromLink();
})();
