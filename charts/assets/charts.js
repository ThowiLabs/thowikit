/* ThowiKit · Gráficas interactivas en SVG (sin librerías)
   donut · gauge · line · bars — tooltip, leyenda conmutable, en vivo. */
(function () {
  'use strict';
  var PALETTE = ['#2997ff', '#30d158', '#ff9f0a', '#bf5af2', '#64d2ff', '#ff375f', '#ffd60a', '#98989f'];
  var SVGNS = 'http://www.w3.org/2000/svg';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function svg(tag, attrs) {
    var n = document.createElementNS(SVGNS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  function fmtDefault(v) {
    if (v == null || isNaN(v)) return '—';
    var a = Math.abs(v);
    if (a >= 1000) return v.toLocaleString('es-MX', { maximumFractionDigits: 0 });
    if (a >= 100) return v.toFixed(0);
    if (a >= 10) return v.toFixed(1).replace(/\.0$/, '');
    return v.toFixed(2).replace(/0$/, '').replace(/\.$/, '');
  }
  function colorOf(d, i) { return d.color || PALETTE[i % PALETTE.length]; }
  function tooltip(parent) {
    var t = el('div', 'tk-tooltip');
    parent.appendChild(t);
    return {
      show: function (html, x, y) {
        t.innerHTML = html;
        t.classList.add('show');
        var pw = parent.clientWidth, tw = t.offsetWidth;
        t.style.left = Math.max(4, Math.min(x + 14, pw - tw - 4)) + 'px';
        t.style.top = Math.max(4, y - 14) + 'px';
      },
      hide: function () { t.classList.remove('show'); }
    };
  }

  /* ---------------- Donut ---------------- */
  function donut(container, data, opts) {
    opts = opts || {};
    var format = opts.format || fmtDefault;
    var hidden = {};
    container.classList.add('tk-chart');
    container.innerHTML = '';
    var wrap = el('div', 'tk-donut-wrap');
    var box = el('div', 'tk-donut');
    var center = el('div', 'tk-donut-center');
    var cv = el('div', 'v'), cl = el('div', 'l', opts.centerLabel || '');
    center.appendChild(cv); center.appendChild(cl);
    var legend = el('ul', 'tk-legend');
    box.appendChild(center);
    wrap.appendChild(box);
    if (opts.legend !== false) wrap.appendChild(legend);
    container.appendChild(wrap);
    var tip = tooltip(container);
    var current = data || [];

    function render() {
      var size = opts.size || 168, thick = opts.thickness || 20;
      var r = (size - thick) / 2, c = 2 * Math.PI * r, cx = size / 2;
      var total = current.reduce(function (s, d) { return s + (hidden[d.label] ? 0 : Math.max(0, d.value)); }, 0);
      var old = box.querySelector('svg'); if (old) old.remove();
      var s = svg('svg', { viewBox: '0 0 ' + size + ' ' + size, role: 'img' });
      s.appendChild(svg('circle', { cx: cx, cy: cx, r: r, fill: 'none', stroke: '#26262b', 'stroke-width': thick }));
      var acc = 0, segs = [];
      current.forEach(function (d, i) {
        if (hidden[d.label] || d.value <= 0 || total <= 0) return;
        var frac = d.value / total;
        var seg = svg('circle', {
          cx: cx, cy: cx, r: r, fill: 'none', stroke: colorOf(d, i),
          'stroke-width': thick, 'stroke-linecap': 'butt',
          'stroke-dasharray': Math.max(0, frac * c - 2) + ' ' + c,
          transform: 'rotate(' + (-90 + acc * 360) + ' ' + cx + ' ' + cx + ')',
          'class': 'tk-seg'
        });
        seg.dataset.idx = i;
        s.appendChild(seg); segs.push(seg);
        acc += frac;
      });
      box.insertBefore(s, center);
      cv.textContent = opts.centerValue != null ? opts.centerValue : format(total);
      cl.textContent = opts.centerLabel || '';

      legend.innerHTML = '';
      current.forEach(function (d, i) {
        var li = el('li', hidden[d.label] ? 'off' : '');
        var sw = el('span', 'sw'); sw.style.background = colorOf(d, i);
        li.appendChild(sw);
        li.appendChild(el('span', null, d.label));
        li.appendChild(el('span', 'val', format(d.value)));
        li.title = 'Clic para mostrar u ocultar';
        li.addEventListener('click', function () { hidden[d.label] = !hidden[d.label]; render(); });
        li.addEventListener('mouseenter', function () { highlight(i, d, total); });
        li.addEventListener('mouseleave', clearHi);
        legend.appendChild(li);
      });
      segs.forEach(function (seg) {
        var i = +seg.dataset.idx, d = current[i];
        seg.addEventListener('mousemove', function (ev) {
          var rect = container.getBoundingClientRect();
          highlight(i, d, total);
          tip.show('<div class="t">' + d.label + '</div><strong>' + format(d.value) + '</strong> · ' +
            (total > 0 ? (d.value / total * 100).toFixed(1) : '0') + '%',
            ev.clientX - rect.left, ev.clientY - rect.top);
        });
        seg.addEventListener('mouseleave', function () { tip.hide(); clearHi(); });
      });
      function highlight(i, d, tot) {
        segs.forEach(function (seg) { seg.classList.toggle('dim', +seg.dataset.idx !== i); });
        cv.textContent = format(d.value);
        cl.textContent = d.label + (tot > 0 ? ' · ' + (d.value / tot * 100).toFixed(1) + '%' : '');
      }
      function clearHi() {
        segs.forEach(function (seg) { seg.classList.remove('dim'); });
        cv.textContent = opts.centerValue != null ? opts.centerValue : format(total);
        cl.textContent = opts.centerLabel || '';
      }
    }
    render();
    return { update: function (d, o) { current = d || []; if (o) opts = Object.assign({}, opts, o); render(); } };
  }

  /* ---------------- Gauge ---------------- */
  function gauge(container, value, opts) {
    opts = opts || {};
    var format = opts.format || fmtDefault;
    var max = opts.max || 100;
    container.classList.add('tk-chart');
    container.innerHTML = '';
    var box = el('div', 'tk-donut'); box.style.width = (opts.size || 190) + 'px'; box.style.margin = '0 auto';
    var center = el('div', 'tk-donut-center'); center.style.justifyContent = 'flex-end'; center.style.paddingBottom = '12%';
    var cv = el('div', 'v'), cl = el('div', 'l', opts.label || '');
    center.appendChild(cv); center.appendChild(cl);
    box.appendChild(center); container.appendChild(box);
    var current = value;
    function color(v) {
      var p = max > 0 ? v / max : 0;
      if (p >= 0.9) return '#ff453a';
      if (p >= 0.75) return '#ff9f0a';
      return opts.color || '#2997ff';
    }
    function arc(cx, cy, r, from, to) {
      var a0 = Math.PI * (1 - from), a1 = Math.PI * (1 - to);
      var x0 = cx + r * Math.cos(a0), y0 = cy - r * Math.sin(a0);
      var x1 = cx + r * Math.cos(a1), y1 = cy - r * Math.sin(a1);
      return 'M ' + x0 + ' ' + y0 + ' A ' + r + ' ' + r + ' 0 0 1 ' + x1 + ' ' + y1;
    }
    function render() {
      var size = opts.size || 190, thick = opts.thickness || 18;
      var r = (size - thick) / 2, cx = size / 2, cy = size / 2;
      var frac = Math.max(0, Math.min(1, max > 0 ? current / max : 0));
      var old = box.querySelector('svg'); if (old) old.remove();
      var s = svg('svg', { viewBox: '0 0 ' + size + ' ' + (size * 0.62), role: 'img' });
      s.appendChild(svg('path', { d: arc(cx, cy, r, 0, 1), fill: 'none', stroke: '#26262b', 'stroke-width': thick, 'stroke-linecap': 'round' }));
      if (frac > 0.003) s.appendChild(svg('path', {
        d: arc(cx, cy, r, 0, frac), fill: 'none', stroke: color(current),
        'stroke-width': thick, 'stroke-linecap': 'round'
      }));
      box.insertBefore(s, center);
      cv.textContent = format(current);
      cl.textContent = opts.label || '';
    }
    render();
    return { update: function (v, o) { current = v; if (o) { opts = Object.assign({}, opts, o); if (o.max) max = o.max; } render(); } };
  }

  /* ---------------- Líneas en vivo ---------------- */
  function line(container, series, opts) {
    opts = opts || {};
    var format = opts.format || fmtDefault;
    var hidden = {};
    container.classList.add('tk-chart');
    container.innerHTML = '';
    var legend = el('ul', 'tk-legend');
    legend.style.flexDirection = 'row'; legend.style.flexWrap = 'wrap'; legend.style.marginBottom = '8px';
    var plot = el('div'); plot.style.position = 'relative';
    container.appendChild(legend); container.appendChild(plot);
    var tip = tooltip(plot);
    var current = series || [];

    function pointsOf(s) {
      return (s.points || s.values || []).map(function (p) {
        return typeof p === 'number' ? { label: '', value: p } : p;
      });
    }
    function render() {
      var W = Math.max(280, plot.clientWidth || container.clientWidth || 560);
      var H = opts.height || 190, padL = 44, padR = 10, padT = 10, padB = 22;
      var iw = W - padL - padR, ih = H - padT - padB;
      var visible = current.filter(function (s) { return !hidden[s.label]; });
      var maxV = opts.yMax || 0, n = 0;
      visible.forEach(function (s) {
        var pts = pointsOf(s); n = Math.max(n, pts.length);
        pts.forEach(function (p) { if (p.value > maxV) maxV = p.value; });
      });
      if (!opts.yMax) maxV = maxV > 0 ? maxV * 1.15 : 1;
      plot.querySelectorAll('svg').forEach(function (n2) { n2.remove(); });
      var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' });
      for (var g = 0; g <= 4; g++) {
        var y = padT + ih - (ih * g / 4);
        s.appendChild(svg('line', { x1: padL, x2: W - padR, y1: y, y2: y, stroke: '#26262b', 'stroke-width': 1 }));
        var t = svg('text', { x: padL - 7, y: y + 4, 'text-anchor': 'end', fill: '#6e6e73', 'font-size': 11 });
        t.textContent = format(maxV * g / 4);
        s.appendChild(t);
      }
      function X(i) { return padL + (n <= 1 ? iw / 2 : iw * i / (n - 1)); }
      function Y(v) { return padT + ih - ih * Math.max(0, Math.min(1, v / maxV)); }
      var cross = svg('line', { y1: padT, y2: padT + ih, stroke: '#42424a', 'stroke-width': 1, opacity: 0 });
      var dots = [];
      visible.forEach(function (ser, si) {
        var pts = pointsOf(ser), col = colorOf(ser, current.indexOf(ser));
        if (pts.length < 2) return;
        var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.value).toFixed(1); }).join(' ');
        if (si === 0 && opts.area !== false) {
          s.appendChild(svg('path', {
            d: d + ' L' + X(pts.length - 1) + ' ' + (padT + ih) + ' L' + X(0) + ' ' + (padT + ih) + ' Z',
            fill: col, opacity: 0.13, stroke: 'none'
          }));
        }
        s.appendChild(svg('path', { d: d, fill: 'none', stroke: col, 'stroke-width': 2.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
        var dot = svg('circle', { r: 4, fill: col, stroke: '#000', 'stroke-width': 1.5, opacity: 0 });
        s.appendChild(dot); dots.push({ dot: dot, ser: ser, pts: pts });
      });
      s.appendChild(cross);
      if (n > 1) {
        var first = pointsOf(visible[0] || { points: [] });
        [0, n - 1].forEach(function (i) {
          if (!first[i] || !first[i].label) return;
          var t = svg('text', { x: X(i), y: H - 5, 'text-anchor': i ? 'end' : 'start', fill: '#6e6e73', 'font-size': 11 });
          t.textContent = first[i].label;
          s.appendChild(t);
        });
      }
      var hit = svg('rect', { x: padL, y: padT, width: iw, height: ih, fill: 'transparent' });
      s.appendChild(hit);
      plot.insertBefore(s, plot.firstChild);
      hit.addEventListener('mousemove', function (ev) {
        if (n < 2) return;
        var rect = plot.getBoundingClientRect();
        var px = (ev.clientX - rect.left) * (W / rect.width);
        var i = Math.round((px - padL) / iw * (n - 1));
        i = Math.max(0, Math.min(n - 1, i));
        cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.setAttribute('opacity', 1);
        var rows = [], label = '';
        dots.forEach(function (d2) {
          var p = d2.pts[i]; if (!p) { d2.dot.setAttribute('opacity', 0); return; }
          label = p.label || label;
          d2.dot.setAttribute('cx', X(i)); d2.dot.setAttribute('cy', Y(p.value)); d2.dot.setAttribute('opacity', 1);
          rows.push('<div><span style="color:' + colorOf(d2.ser, current.indexOf(d2.ser)) + '">●</span> ' +
            d2.ser.label + ' <strong>' + format(p.value) + '</strong></div>');
        });
        tip.show((label ? '<div class="t">' + label + '</div>' : '') + rows.join(''),
          ev.clientX - rect.left, ev.clientY - rect.top);
      });
      hit.addEventListener('mouseleave', function () {
        tip.hide(); cross.setAttribute('opacity', 0);
        dots.forEach(function (d2) { d2.dot.setAttribute('opacity', 0); });
      });
      legend.innerHTML = '';
      current.forEach(function (ser, i) {
        var li = el('li', hidden[ser.label] ? 'off' : '');
        var sw = el('span', 'sw'); sw.style.background = colorOf(ser, i);
        li.appendChild(sw); li.appendChild(el('span', null, ser.label));
        li.title = 'Clic para mostrar u ocultar';
        li.addEventListener('click', function () { hidden[ser.label] = !hidden[ser.label]; render(); });
        legend.appendChild(li);
      });
    }
    render();
    if (window.ResizeObserver) new ResizeObserver(function () { render(); }).observe(container);
    return { update: function (s2, o) { current = s2 || []; if (o) opts = Object.assign({}, opts, o); render(); } };
  }

  /* ---------------- Barras ---------------- */
  function bars(container, data, opts) {
    opts = opts || {};
    var format = opts.format || fmtDefault;
    container.innerHTML = '';
    var box = el('div', 'tk-bars');
    container.appendChild(box);
    var current = data || [];
    function render() {
      var max = opts.max || current.reduce(function (m, d) { return Math.max(m, d.value); }, 0) || 1;
      box.innerHTML = '';
      if (!current.length) { box.appendChild(el('div', 'tk-empty', 'Sin datos todavía.')); return; }
      current.forEach(function (d, i) {
        var row = el('div', 'tk-bar-row');
        row.appendChild(el('span', 'lbl', d.label));
        var track = el('div', 'tk-bar-track');
        var fill = el('div', 'tk-bar-fill');
        fill.style.background = colorOf(d, i);
        fill.style.width = '0%';
        track.appendChild(fill);
        row.appendChild(track);
        row.appendChild(el('span', 'val', format(d.value)));
        box.appendChild(row);
        requestAnimationFrame(function () {
          fill.style.width = Math.max(0, Math.min(100, d.value / max * 100)) + '%';
        });
      });
    }
    render();
    return { update: function (d, o) { current = d || []; if (o) opts = Object.assign({}, opts, o); render(); } };
  }

  window.ThowiCharts = { donut: donut, gauge: gauge, line: line, bars: bars, palette: PALETTE, format: fmtDefault };
})();
