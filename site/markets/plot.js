'use strict';
// The SVG is a projection of the accessible data table. A single slider supports
// the pointer, touch, Home/End and arrow keys, including the sparse trade series.
const marketPlot = (() => {
  const { $, build, t, en } = marketKit;
  const { whole, change, percent, bands } = marketSeries;
  const svg = (tag, attrs, text) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (text != null) node.textContent = text;
    return node;
  };
  const nice = value => {
    if (!value) return 1;
    const step = 10 ** Math.floor(Math.log10(value));
    return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => x * step >= value) * step;
  };
  function ticks(max, business) {
    const units = business
      ? [[1, t('个', 'locations')]]
      : en()
        ? [
            [1e9, 'B CAD'],
            [1e6, 'M CAD'],
            [1e3, 'K CAD'],
            [1, 'CAD']
          ]
        : [
            [1e8, '亿加元'],
            [1e4, '万加元'],
            [1, '加元']
          ];
    const [scale, unit] = units.find(([v]) => max >= v) || units.at(-1);
    const step = Math.max(1, Math.ceil(nice(max / 4)));
    return { limit: step * 4, label: i => String(+((i * step) / scale).toFixed(3)), unit };
  }
  const path = (cells, x, y) => {
    let connected = false,
      d = '';
    cells.forEach((v, i) => {
      if (v == null) {
        connected = false;
        return;
      }
      d += (connected ? 'L' : 'M') + x(i) + ' ' + y(v) + ' ';
      connected = true;
    });
    return d;
  };
  let model, lastWidth;
  const box = $('plot'),
    slider = $('plot-index');
  function render(width) {
    if (!model) return;
    const { business, current, previous, active, band } = model;
    const { now, prior } = active;
    lastWidth = width;
    const height = width < 480 ? 202 : 238;
    const peak = Math.max(0, ...now, ...prior);
    const { limit, label, unit } = ticks(peak, business);
    const margin = 11 + Math.max(...[0, 1, 2, 3, 4].map(i => label(i).length)) * 7;
    const inner = width - margin - 16;
    const single = current.length === 1;
    const step = inner / (current.length - (business || single ? 0 : 1));
    const x = i => margin + step * (i + (business || single ? 0.5 : 0));
    const y = v => height - 29 - ((height - 46) * v) / limit;
    const fig = svg('svg', {
      viewBox: [0, 0, width, height].join(' '),
      width: '100%',
      height,
      'aria-hidden': 'true'
    });
    const line = (x1, y1, x2, y2, cls) => svg('line', { x1, y1, x2, y2, class: cls });
    for (let i = 0; i <= 4; i++) {
      const pos = y((i * limit) / 4);
      fig.append(
        line(margin, pos, width - 16, pos, 'gridline'),
        svg('text', { x: margin - 10, y: pos + 4, 'text-anchor': 'end' }, label(i))
      );
    }
    const caption = m => {
      if (business) return m;
      const index = Number(m.slice(5));
      return en()
        ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][index - 1]
        : index + '月';
    };
    const stride = business ? (step < 56 ? 2 : 1) : step < 29 ? 3 : step < 36 ? 2 : 1;
    current.forEach((m, i) => {
      if (i % stride === 0)
        fig.append(svg('text', { x: x(i), y: height - 5, 'text-anchor': 'middle' }, caption(m)));
    });
    if (business) {
      const w = Math.min(step * 0.68, 54);
      now.forEach((v, i) => {
        if (v != null)
          fig.append(
            svg('rect', {
              x: x(i) - w / 2,
              y: y(v),
              width: w,
              height: y(0) - y(v),
              class: i + 1 === band ? 'band chosen' : 'band'
            })
          );
        else fig.append(svg('text', { x: x(i), y: y(0) - 6, 'text-anchor': 'middle' }, '—'));
      });
    } else {
      for (const [series, style] of [
        [prior, 'prior'],
        [now, 'current']
      ]) {
        const d = path(series, x, y);
        if (style === 'current' && series.every(v => v != null)) {
          fig.append(
            svg('path', {
              class: 'area',
              d: d + 'L' + x(now.length - 1) + ' ' + y(0) + ' L' + x(0) + ' ' + y(0) + ' Z'
            })
          );
        }
        fig.append(svg('path', { d, class: 'trace ' + style, fill: 'none' }));
        series.forEach((v, i) => {
          if (v != null)
            fig.append(
              svg('circle', { cx: x(i), cy: y(v), r: style === 'current' ? 3.6 : 2.8, class: 'dot ' + style })
            );
        });
      }
    }
    if (now.every(v => v == null) && prior.every(v => v == null))
      fig.append(
        svg(
          'text',
          { x: width / 2, y: height / 2, 'text-anchor': 'middle' },
          t('该组合没有列值', 'No reported values')
        )
      );
    const cursor = svg('g', { class: 'crosshair' });
    fig.append(cursor);
    $('plot-svg').replaceChildren(fig);
    const key = (label, cls) => build('span', label, cls);
    const range = dates => (dates.length === 1 ? dates[0] : dates[0] + ' – ' + dates.at(-1));
    $('legend').replaceChildren(
      ...(business
        ? [key(t('按雇员人数分组', 'Locations by employee band'), 'now')]
        : [key(range(current), 'now'), key(range(previous), 'then')]),
      key(unit, 'axis-unit')
    );
    const inset = business ? step / 2 : 0;
    slider.style.left = margin + inset - 9 + 'px';
    // Keep the transparent touch target inside the chart while a fold or
    // rotation is waiting for ResizeObserver to redraw the ticks.
    slider.style.width = 'calc(100% - ' + (width - inner + 2 * inset - 18) + 'px)';
    slider.max = String(current.length - 1);
    slider.hidden = single;
    const read = () => {
      const i = Number(slider.value);
      cursor.replaceChildren(line(x(i), y(0), x(i), 10, 'cursor-line'));
      if (now[i] != null) cursor.append(svg('circle', { cx: x(i), cy: y(now[i]), r: 5, class: 'marker' }));
      const readout = $('plot-readout');
      const stat = (date, v) => build('span', date + '  ' + whole(v));
      readout.replaceChildren(
        ...(business
          ? [stat(bands[i] + t(' 人 · 经营地点', ' employees · locations'), now[i])]
          : [
              stat(current[i], now[i]),
              stat(previous[i], prior[i]),
              build('b', percent(change(now[i], prior[i]), true)),
              build('small', 'CAD')
            ])
      );
      slider.setAttribute('aria-valuetext', [...readout.children].map(el => el.textContent).join(', '));
    };
    slider.oninput = read;
    slider.onpointermove = e => {
      if (e.pointerType !== 'mouse' || e.buttons || e.target === document.activeElement) return;
      const bounds = slider.getBoundingClientRect(),
        end = current.length - 1;
      const index = Math.max(
        0,
        Math.min(end, Math.round((end * (e.clientX - bounds.left - 9)) / (bounds.width - 18)))
      );
      if (index !== Number(slider.value)) {
        slider.value = String(index);
        read();
      }
    };
    read();
  }
  let pending = false;
  const resize = () => {
    if (pending) return;
    pending = true;
    // Updating the plot can also change its height. Write outside the
    // observer delivery cycle, and ignore panels hidden during a data load.
    requestAnimationFrame(() => {
      pending = false;
      const width = Math.floor(box.getBoundingClientRect().width);
      if (width && lastWidth !== Math.max(230, width)) render(Math.max(230, width));
    });
  };
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(box);
  else window.addEventListener('resize', resize);
  return view => {
    model = view;
    slider.max = String(view.current.length - 1);
    slider.value = String(view.business ? Math.max(0, view.band - 1) : view.current.length - 1);
    slider.hidden = view.current.length === 1;
    // New data does not change the chart width. Coalesce the first measurement
    // with layout instead of forcing a full reflow on every filter change.
    if (lastWidth) render(lastWidth);
    else resize();
  };
})();
