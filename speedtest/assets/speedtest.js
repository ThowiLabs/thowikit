/* ThowiSpeed — ventana de prueba de velocidad tipo Speedtest.
   Un solo archivo autocontenido: CSS e iconos incluidos.
   ThowiSpeed.open({ pingUrl, downloadUrl, uploadUrl, ipInfo })
   Sin endpoints la medición es simulada y se etiqueta como tal. */
(function () {
  'use strict';
  var CSS = [
    '.tk-speed-back{position:fixed;inset:0;z-index:1500;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:18px}',
    '.tk-speed{width:min(560px,100%);background:#101013;border:1px solid #2b2b31;border-radius:24px;padding:26px 28px 22px;color:#f5f5f7;font-family:Roboto,system-ui,sans-serif;box-shadow:0 30px 80px rgba(0,0,0,.65);text-align:center}',
    '.tk-speed-head{display:flex;align-items:center;gap:10px}',
    '.tk-speed-title{font-size:17px;font-weight:700;flex:1;text-align:left}',
    '.tk-speed-close{background:none;border:0;color:#a1a1a6;cursor:pointer;padding:6px;border-radius:10px}',
    '.tk-speed-close:hover{background:#1d1d20;color:#f5f5f7}',
    '.tk-speed-phase{color:#a1a1a6;font-size:13px;letter-spacing:.14em;text-transform:uppercase;margin-top:14px;min-height:18px}',
    '.tk-speed-gauge{position:relative;width:min(340px,86vw);margin:6px auto 0}',
    '.tk-speed-value{position:absolute;left:0;right:0;bottom:16%;font-size:52px;font-weight:800;line-height:1}',
    '.tk-speed-unit{position:absolute;left:0;right:0;bottom:4%;color:#a1a1a6;font-size:14px}',
    '.tk-speed-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:16px}',
    '.tk-speed-stat{background:#17171a;border:1px solid #232328;border-radius:16px;padding:12px 8px}',
    '.tk-speed-stat .lab{display:flex;align-items:center;justify-content:center;gap:6px;color:#a1a1a6;font-size:12.5px}',
    '.tk-speed-stat .num{font-size:21px;font-weight:700;margin-top:4px}',
    '.tk-speed-stat .num small{font-size:12px;color:#a1a1a6;font-weight:400}',
    '.tk-speed-net{display:flex;justify-content:center;gap:22px;flex-wrap:wrap;margin-top:16px;color:#a1a1a6;font-size:13.5px}',
    '.tk-speed-net span{display:inline-flex;align-items:center;gap:7px}',
    '.tk-speed-net b{color:#f5f5f7;font-weight:600}',
    '.tk-speed-btn{margin-top:18px;background:#0071e3;color:#fff;border:0;border-radius:99px;padding:12px 34px;font-size:15px;font-weight:700;cursor:pointer}',
    '.tk-speed-btn:hover{background:#2997ff}',
    '.tk-speed-btn:disabled{opacity:.45;cursor:default}',
    '.tk-speed-sim{margin-top:10px;color:#8a8a92;font-size:12px}'
  ].join('\n');
  var ICONS = {
    ping: '<path d="M2 12h4l2.5-6 4 12L15 12h7"/>',
    down: '<path d="M12 3v13"/><path d="m6 11 6 6 6-6"/><path d="M4 21h16"/>',
    up: '<path d="M12 16V3"/><path d="m6 8 6-6 6 6"/><path d="M4 21h16"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18"/>',
    isp: '<path d="M5 12a10 10 0 0 1 14 0"/><path d="M8.5 15.5a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1" fill="currentColor"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>'
  };
  function svg(path, size) {
    return '<svg width="' + (size || 16) + '" height="' + (size || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }
  function ensureCSS() {
    if (document.getElementById('tk-speed-css')) return;
    var style = document.createElement('style');
    style.id = 'tk-speed-css';
    style.textContent = CSS;
    document.head.appendChild(style);
  }
  // Escala logarítmica tipo Speedtest: 0..1000 Mbps en 240°.
  function angleFor(mbps) {
    var t = Math.log10(1 + Math.max(0, mbps)) / Math.log10(1001);
    return -120 + Math.min(1, t) * 240;
  }
  function arcPath(cx, cy, r, a0, a1) {
    function pt(a) {
      var rad = (a - 90) * Math.PI / 180;
      return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
    }
    var p0 = pt(a0), p1 = pt(a1);
    return 'M' + p0[0].toFixed(1) + ' ' + p0[1].toFixed(1) +
      ' A' + r + ' ' + r + ' 0 ' + (a1 - a0 > 180 ? 1 : 0) + ' 1 ' +
      p1[0].toFixed(1) + ' ' + p1[1].toFixed(1);
  }
  function gaugeSVG() {
    var ticks = [0, 1, 5, 10, 25, 50, 100, 250, 500, 1000];
    var marks = ticks.map(function (v) {
      var a = angleFor(v), rad = (a - 90) * Math.PI / 180;
      var x = 170 + 138 * Math.cos(rad), y = 170 + 138 * Math.sin(rad);
      return '<text x="' + x.toFixed(0) + '" y="' + y.toFixed(0) + '" fill="#8a8a92" font-size="11" text-anchor="middle" dominant-baseline="middle">' + v + '</text>';
    }).join('');
    return '<svg viewBox="0 0 340 300" width="100%" aria-hidden="true">' +
      '<path d="' + arcPath(170, 170, 118, -120, 120) + '" fill="none" stroke="#232328" stroke-width="14" stroke-linecap="round"/>' +
      '<path class="tk-speed-arc" d="" fill="none" stroke="#2997ff" stroke-width="14" stroke-linecap="round"/>' +
      marks +
      '<g class="tk-speed-needle" style="transform-origin:170px 170px">' +
        '<path d="M170 62 L176 170 L164 170 Z" fill="#f5f5f7"/>' +
        '<circle cx="170" cy="170" r="11" fill="#1d1d20" stroke="#3a3a41" stroke-width="2"/>' +
      '</g></svg>';
  }
  function open(opts) {
    opts = opts || {};
    ensureCSS();
    var simulated = !(opts.pingUrl && opts.downloadUrl && opts.uploadUrl);
    var back = document.createElement('div');
    back.className = 'tk-speed-back';
    back.innerHTML =
      '<div class="tk-speed" role="dialog" aria-modal="true" aria-label="Prueba de velocidad">' +
        '<div class="tk-speed-head"><span class="tk-speed-title">Prueba de velocidad</span>' +
        '<button class="tk-speed-close" type="button" aria-label="Cerrar">' + svg(ICONS.close, 18) + '</button></div>' +
        '<div class="tk-speed-phase">Listo para medir</div>' +
        '<div class="tk-speed-gauge">' + gaugeSVG() +
          '<div class="tk-speed-value">0</div><div class="tk-speed-unit">Mbps</div></div>' +
        '<div class="tk-speed-stats">' +
          '<div class="tk-speed-stat"><div class="lab">' + svg(ICONS.ping) + 'Ping</div><div class="num" data-stat="ping">—</div></div>' +
          '<div class="tk-speed-stat"><div class="lab">' + svg(ICONS.down) + 'Descarga</div><div class="num" data-stat="down">—</div></div>' +
          '<div class="tk-speed-stat"><div class="lab">' + svg(ICONS.up) + 'Subida</div><div class="num" data-stat="up">—</div></div>' +
        '</div>' +
        '<div class="tk-speed-net">' +
          '<span>' + svg(ICONS.globe) + 'IP <b data-net="ip">…</b></span>' +
          '<span>' + svg(ICONS.isp) + 'Proveedor <b data-net="isp">…</b></span>' +
        '</div>' +
        '<button class="tk-speed-btn" type="button">Iniciar prueba</button>' +
        (simulated ? '<div class="tk-speed-sim">Medición simulada en el navegador (plantilla)</div>' : '') +
      '</div>';
    document.body.appendChild(back);
    var phaseEl = back.querySelector('.tk-speed-phase');
    var valueEl = back.querySelector('.tk-speed-value');
    var arcEl = back.querySelector('.tk-speed-arc');
    var needleEl = back.querySelector('.tk-speed-needle');
    var btn = back.querySelector('.tk-speed-btn');
    var timers = [];
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function close() {
      timers.forEach(clearTimeout);
      back.remove();
      document.removeEventListener('keydown', onKey);
    }
    function onKey(ev) { if (ev.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    back.querySelector('.tk-speed-close').addEventListener('click', close);
    back.addEventListener('click', function (ev) { if (ev.target === back) close(); });
    function setGauge(mbps) {
      var a = angleFor(mbps);
      needleEl.style.transform = 'rotate(' + a + 'deg)';
      arcEl.setAttribute('d', mbps <= 0 ? '' : arcPath(170, 170, 118, -120, a));
      valueEl.textContent = mbps < 10 ? mbps.toFixed(1) : String(Math.round(mbps));
    }
    function setStat(name, value, unit) {
      back.querySelector('[data-stat="' + name + '"]').innerHTML =
        value + ' <small>' + unit + '</small>';
    }
    function animateTo(target, seconds, done) {
      var start = performance.now(), current = 0;
      (function frame(now) {
        var t = Math.min(1, (now - start) / (seconds * 1000));
        var ease = 1 - Math.pow(1 - t, 3);
        var jitter = t < 1 ? (Math.random() - 0.5) * target * 0.08 * (1 - t) : 0;
        current = Math.max(0, target * ease + jitter);
        setGauge(current);
        if (t < 1) requestAnimationFrame(frame);
        else { setGauge(target); if (done) done(target); }
      })(start);
    }
    function showNet() {
      var info = opts.ipInfo || { ip: '189.203.10.4', isp: 'Proveedor de ejemplo' };
      back.querySelector('[data-net="ip"]').textContent = info.ip || '—';
      back.querySelector('[data-net="isp"]').textContent = info.isp || '—';
    }
    function measureReal(url, method, bodyBytes) {
      var start = performance.now();
      var init = { method: method, cache: 'no-store' };
      if (bodyBytes) init.body = new Blob([new Uint8Array(bodyBytes)]);
      return fetch(url, init).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
        var seconds = (performance.now() - start) / 1000;
        var bytes = bodyBytes || buf.byteLength;
        return { ms: performance.now() - start, mbps: bytes * 8 / seconds / 1e6 };
      });
    }
    function run() {
      btn.disabled = true;
      btn.textContent = 'Midiendo…';
      ['ping', 'down', 'up'].forEach(function (n) {
        back.querySelector('[data-stat="' + n + '"]').textContent = '…';
      });
      setGauge(0);
      showNet();
      phaseEl.textContent = 'Detectando ping';
      var pingDone = function (ping) {
        setStat('ping', Math.round(ping), 'ms');
        phaseEl.textContent = 'Midiendo descarga';
        arcEl.setAttribute('stroke', '#2997ff');
        var downDone = function (down) {
          setStat('down', down < 10 ? down.toFixed(1) : Math.round(down), 'Mbps');
          phaseEl.textContent = 'Midiendo subida';
          arcEl.setAttribute('stroke', '#bf5af2');
          var upDone = function (up) {
            setStat('up', up < 10 ? up.toFixed(1) : Math.round(up), 'Mbps');
            phaseEl.textContent = 'Resultados';
            btn.disabled = false;
            btn.textContent = 'Repetir prueba';
            if (opts.onResult) opts.onResult({ ping: Math.round(ping), down: down, up: up });
          };
          if (simulated) animateTo(18 + Math.random() * 30, 3.2, upDone);
          else measureReal(opts.uploadUrl, 'POST', 2 * 1024 * 1024)
            .then(function (r) { animateTo(r.mbps, 1.2, upDone); })
            .catch(function () { upDone(0); });
        };
        if (simulated) animateTo(120 + Math.random() * 280, 3.6, downDone);
        else measureReal(opts.downloadUrl, 'GET')
          .then(function (r) { animateTo(r.mbps, 1.2, downDone); })
          .catch(function () { downDone(0); });
      };
      if (simulated) later(function () { pingDone(6 + Math.random() * 22); }, 900);
      else measureReal(opts.pingUrl, 'GET')
        .then(function (r) { pingDone(r.ms); })
        .catch(function () { pingDone(0); });
    }
    btn.addEventListener('click', run);
    if (opts.autoStart !== false) later(run, 350);
    return { close: close };
  }
  window.ThowiSpeed = { open: open };
})();
