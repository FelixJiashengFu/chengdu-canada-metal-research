'use strict';

// Only the public GitHub Pages build loads this module. Drafts remain local.
function installRequests({
  byId: $,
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
  complete
}) {
  const dialog = $('checkout'),
    form = $('checkout-form'),
    submit = $('send-inquiry'),
    buyer = $('buyer-contact');
  const endpoint = 'https://lisheng-rfq.molastria.workers.dev/api/inquiries';
  const sitekey = '0x4AAAAAAHEncvWSfAd0i8Jt';
  // Keep this boundary in sync with the Worker and the Turnstile hostname.
  if (
    location.origin !== 'https://www.cdlishengmetal.com' ||
    !/^\/(?:company\/|en\/)?(?:index\.html)?$/.test(location.pathname)
  )
    return;
  document.body.classList.add('online');
  const fields = {
    phone: ['回电号码', 'Phone number', '含区号或国家代码', 'Include area or country code', 'tel', 'tel'],
    wechat: ['微信号', 'WeChat ID', '请填写可添加的微信号', 'Enter your WeChat ID', 'text', 'off'],
    email: ['电子邮箱', 'Email address', 'name@example.com', 'name@example.com', 'email', 'email']
  };
  let inFlight = false,
    token = '',
    widget = null,
    loadPromise,
    timer,
    cycle = 0;
  let snapshot,
    lastBody = '',
    requestId = '',
    lastReceipt = null;
  const contacts = { phone: '', wechat: '', email: '' };
  let previous = 'phone';

  function contactType() {
    contacts[previous] = buyer.value;
    previous = $('buyer-method').value;
    const [zh, en, ph, eph, type, autocomplete] = fields[previous];
    $('contact-label').textContent = t(zh, en);
    buyer.type = type;
    buyer.autocomplete = autocomplete;
    buyer.value = contacts[previous];
    buyer.placeholder = t(ph, eph);
    clearError(buyer);
  }
  $('buyer-method').onchange = contactType;
  function clearError(input) {
    input.setCustomValidity('');
    input.removeAttribute('aria-invalid');
    $(input.id + '-error').hidden = true;
  }
  function invalid(input, text) {
    const field = $(input.id + '-error');
    field.textContent = text;
    field.hidden = false;
    input.setCustomValidity(text);
    input.setAttribute('aria-invalid', 'true');
    input.focus();
  }
  for (const input of [buyer, $('buyer-name'), $('consent')]) {
    input.addEventListener('input', () => clearError(input));
    input.addEventListener('invalid', () => {
      const text =
        input === $('consent')
          ? t('请先确认本次询价的联系用途。', 'Please confirm how your details will be used.')
          : input === buyer
            ? t('请按选择的渠道填写联系方式。', 'Enter contact details for the selected method.')
            : t('请填写您的称呼。', 'Enter your name.');
      const field = $(input.id + '-error');
      field.textContent = text;
      field.hidden = false;
      input.setAttribute('aria-invalid', 'true');
    });
  }

  function message(text = '') {
    $('submission-error').textContent = text;
    $('submission-error').hidden = !text;
    if (text) $('submission-error').focus();
  }
  function verification(text = '', retry = false) {
    $('challenge-note').textContent = text;
    $('reload-check').hidden = !retry;
    $('manual-review').hidden = !retry;
  }
  function lockSending(active) {
    inFlight = active;
    for (const el of [
      'edit-list',
      'leave-checkout',
      'buyer-name',
      'buyer-contact',
      'buyer-method',
      'consent',
      'reload-check'
    ]) {
      $(el).disabled = active;
    }
    submit.disabled = active || !token;
    submit.querySelector('span').textContent = active
      ? t('正在提交…', 'Submitting…')
      : t('确认提交询价', 'Submit request');
    form.setAttribute('aria-busy', String(active));
  }
  function loadVerifier() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (loadPromise) return loadPromise;
    loadPromise = new Promise((resolve, reject) => {
      const script = make('script');
      const timeout = setTimeout(() => {
        script.remove();
        reject(new Error('verification'));
      }, 13000);
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = () => {
        clearTimeout(timeout);
        if (window.turnstile) resolve(window.turnstile);
        else reject(new Error('verification'));
      };
      script.onerror = () => {
        clearTimeout(timeout);
        script.remove();
        reject(new Error('verification'));
      };
      document.head.append(script);
    }).catch(e => {
      loadPromise = null;
      throw e;
    });
    return loadPromise;
  }
  function clearChallenge() {
    cycle++;
    clearTimeout(timer);
    token = '';
    submit.disabled = true;
    if (widget !== null && window.turnstile) {
      try {
        window.turnstile.remove(widget);
      } catch {}
      widget = null;
    }
    $('challenge').replaceChildren();
  }
  async function verify() {
    clearChallenge();
    const id = cycle;
    const failed = () => {
      if (id !== cycle) return;
      clearTimeout(timer);
      token = '';
      submit.disabled = true;
      verification(
        t(
          '验证暂时不可用，可重试或通过下方微信联系。',
          'Verification unavailable. Retry or use WeChat below.'
        ),
        true
      );
    };
    verification(t('正在载入安全验证…', 'Loading verification…'));
    try {
      const service = await loadVerifier();
      if (!dialog.open || id !== cycle) return;
      timer = setTimeout(failed, 45000);
      widget = service.render($('challenge'), {
        sitekey,
        action: 'lisheng_rfq',
        theme: 'light',
        language: t('zh-cn', 'en'),
        size: $('challenge').clientWidth < 300 ? 'compact' : 'flexible',
        'response-field': false,
        retry: 'never',
        'before-interactive-callback': () => {
          if (id === cycle)
            verification(t('请完成左侧或上方的验证。', 'Complete the verification to continue.'));
        },
        'after-interactive-callback': () => {
          if (id === cycle) verification();
        },
        callback: value => {
          if (id !== cycle) return;
          clearTimeout(timer);
          token = value;
          submit.disabled = inFlight;
          verification();
        },
        'expired-callback': () => {
          if (id === cycle) {
            token = '';
            submit.disabled = true;
            verification(t('验证已过期，请重新验证。', 'Verification expired. Please retry.'), true);
          }
        },
        'error-callback': () => {
          failed();
          return true;
        },
        'timeout-callback': failed
      });
    } catch {
      failed();
    }
  }
  $('reload-check').onclick = () => {
    if (!inFlight) void verify();
  };
  $('manual-review').onclick = () => {
    if (inFlight) return;
    dialog.close();
    show(list, { focus: $('continue-submit') });
    reviewForWechat();
  };
  function summary() {
    snapshot = JSON.parse(JSON.stringify(draft()));
    const count = snapshot.rows.length;
    $('summary-title').textContent =
      (snapshot.fields[0] || t('材料清单', 'Material list')) +
      t(' · 共 ' + count + ' 项', ' · ' + count + ' line' + (count > 1 ? 's' : ''));
    const box = $('summary-items');
    box.replaceChildren();
    for (const row of snapshot.rows) {
      const line = make('div');
      line.append(make('b', product(row.id).name()), make('span', description(row)));
      if (row.spec) line.append(make('p', row.spec));
      box.append(line);
    }
    if (count > 1) box.append(make('p', t('分单位合计　', 'Totals by unit　') + totals()));
    const [, location, date, notes] = snapshot.fields;
    if (location) box.append(make('p', t('交货地点　', 'Delivery location · ') + location));
    if (date) box.append(make('p', t('期望交期　', 'Requested date · ') + date));
    if (notes) box.append(make('p', t('其他要求　', 'Other requirements · ') + notes));
  }
  $('continue-submit').onclick = () => {
    if (!canSubmit() || !ready()) return;
    summary();
    contactType();
    message();
    $('consent').checked = false;
    $('receipt').hidden = true;
    form.hidden = false;
    for (const input of [buyer, $('buyer-name'), $('consent')]) clearError(input);
    $('checkout-title').textContent = t('确认询价', 'Confirm your request');
    list.close();
    show(dialog);
    form.querySelector('.dialog-body').scrollTop = 0;
    lockSending(false);
    void verify();
  };
  $('edit-list').onclick = () => {
    if (inFlight) return;
    dialog.close();
    show(list, { focus: $('continue-submit') });
  };
  dialog.addEventListener('cancel', e => {
    if (inFlight) e.preventDefault();
  });
  $('leave-checkout').onclick = () => {
    if (!inFlight) dialog.close();
  };
  dialog.addEventListener('close', () => {
    clearChallenge();
    if (!$('receipt').hidden) {
      $('buyer-name').value = '';
      buyer.value = '';
      for (const key of Object.keys(contacts)) contacts[key] = '';
    }
  });
  $('finish').onclick = () => dialog.close();
  $('copy-number').onclick = async () => {
    const source = $('reference-number');
    if (await copyText(source.textContent, { source })) $('copy-number').textContent = t('已复制', 'Copied');
  };
  function showReceipt(receipt) {
    complete();
    clearChallenge();
    form.hidden = true;
    $('receipt').hidden = false;
    $('checkout-title').textContent = t('收单回执', 'Receipt');
    $('reference-number').textContent = receipt.reference;
    $('copy-number').textContent = t('复制单号', 'Copy reference');
    $('received-at').textContent =
      t('登记时间　', 'Received · ') + new Date(receipt.received * 1000).toLocaleString(t('zh-CN', 'en-CA'));
    $('receipt').querySelector('h3').focus();
  }
  function requestIdentifier() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const data = crypto.getRandomValues(new Uint8Array(16));
    data[6] = (data[6] & 15) | 64;
    data[8] = (data[8] & 63) | 128;
    return Array.from(data, b => b.toString(16).padStart(2, '0'))
      .join('')
      .replace(/^(.{8})(.{4})(.{4})(.{4})(.+)$/, '$1-$2-$3-$4-$5');
  }
  function errorText(error) {
    if (error === 'verification')
      return t('安全验证未通过，请重新验证再提交。', 'Verification failed. Please verify again.');
    if (error === 'too_many')
      return t(
        '请求较多，请稍后再试或直接联系付先生。',
        'Too many requests. Please try later or contact Mr. Fu.'
      );
    if (error === 'size')
      return t('清单过长，请分批提交。', 'This request is too long. Please split it into smaller requests.');
    if (['invalid_fields', 'quantity', 'date', 'items', 'contact', 'consent'].includes(error))
      return t('请检查联系信息、材料数量和日期。', 'Check the contact details, quantities and date.');
    return t(
      '未取得回执。内容已保留，重试相同清单不会重复收单。也可返回复制清单，发给付先生。',
      'No receipt yet. Your list is still here. Retry with the same details, or go back and copy your request for Mr. Fu.'
    );
  }
  form.onsubmit = async event => {
    event.preventDefault();
    if (inFlight || !token || !snapshot || !canSubmit() || !$('consent').checked) return;
    const method = $('buyer-method').value,
      contact = buyer.value.trim(),
      name = $('buyer-name').value.trim();
    if (!name) {
      invalid($('buyer-name'), t('请填写您的称呼。', 'Enter your name.'));
      return;
    }
    const good = {
      phone: /^[+\d][\d(). \-]{5,28}$/.test(contact) && contact.replace(/\D/g, '').length >= 7,
      wechat: /^[+a-zA-Z0-9][\w-]{4,49}$/.test(contact),
      email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact)
    };
    if (!good[method]) {
      invalid(buyer, t('请检查联系方式和所选渠道。', 'Check your contact details and selected method.'));
      return;
    }
    const [project, destination, date, notes] = snapshot.fields;
    const payload = {
      project,
      location: destination,
      delivery: date,
      notes,
      rows: snapshot.rows,
      name,
      contact,
      method,
      language: t('zh', 'en'),
      consent: true,
      policy: 'rfq-1',
      website: $('unfilled').value
    };
    const content = JSON.stringify(payload);
    if (lastBody !== content) {
      lastBody = content;
      requestId = requestIdentifier();
      lastReceipt = null;
    }
    if (lastReceipt) {
      showReceipt(lastReceipt);
      return;
    }
    lockSending(true);
    message();
    const controller = new AbortController();
    const retryTimer = setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        headers: { 'content-type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ ...payload, requestId, token })
      });
      const result = await response.json();
      if (
        !response.ok ||
        result.ok !== true ||
        !/^LS-\d{6}-[0-9A-F]{10}$/.test(result.reference) ||
        !Number.isInteger(result.received)
      ) {
        throw new Error(result.error || 'unavailable');
      }
      lastReceipt = result;
      showReceipt(result);
    } catch (e) {
      message(errorText(e.message));
      void verify();
    } finally {
      clearTimeout(retryTimer);
      lockSending(false);
    }
  };
}
