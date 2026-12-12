/* ThowiKit · Administración de servidor (cliente)
   Pinta métricas reales con ThowiCharts sobre hooks data-tk-*:
   cpu-gauge · mem-donut · disk-donut · history-line · proc-bars ·
   proc-table · host · os · kernel · uptime · load · cores ·
   cpu-val · mem-val · disk-val · swap-val · net-rx · net-tx ·
   net-iface · updated. Sondea el JSON cada 2 s. */
(function () {
  'use strict';

  function bytes(v) {
    if (!v && v !== 0) return '—';
    var units = ['B', 'KB', 'MB', 'GB', 'TB'];
    var i = 0;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    return (i === 0 ? v.toFixed(0) : v.toFixed(v >= 100 ? 0 : 1)) + ' ' + units[i];
  }
  function rate(v) { return bytes(v) + '/s'; }
  function pct(used, total) { return total > 0 ? used / total * 100 : 0; }
  function uptime(sec) {
    if (!sec) return '—';
    var d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60);
    if (d > 0) return d + ' d ' + h + ' h';
    if (h > 0) return h + ' h ' + m + ' min';
    return m + ' min';
  }

  function mount(root, opts) {
    opts = opts || {};
    var url = opts.url || '/admin/servidor/datos';
    var interval = opts.interval || 2000;
    function q(name) { return root.querySelector('[data-tk="' + name + '"]'); }
    function set(name, text) { var n = q(name); if (n) n.textContent = text; }

    var chartsOk = typeof window.ThowiCharts !== 'undefined';
    if (!chartsOk) set('error', 'Falta cargar charts.js: las gráficas no se pintan, pero los valores sí.');
    /* Las gráficas nacen con el primer dato: hasta entonces el skeleton
       del HTML conserva el tamaño exacto de cada tarjeta. */
    var cpuGauge = null, memDonut = null, diskDonut = null, history = null, procBars = null;
    function initCharts() {
      if (!chartsOk || cpuGauge || memDonut) return;
      cpuGauge = q('cpu-gauge') ? ThowiCharts.gauge(q('cpu-gauge'), 0, {
        max: 100, label: 'CPU', format: function (v) { return v.toFixed(0) + '%'; }
      }) : null;
      memDonut = q('mem-donut') ? ThowiCharts.donut(q('mem-donut'), [], {
        centerLabel: 'RAM usada', format: bytes
      }) : null;
      diskDonut = q('disk-donut') ? ThowiCharts.donut(q('disk-donut'), [], {
        centerLabel: 'disco usado', format: bytes
      }) : null;
      history = q('history-line') ? ThowiCharts.line(q('history-line'), [], {
        yMax: 100, height: 200, format: function (v) { return v.toFixed(0) + '%'; }
      }) : null;
      procBars = q('proc-bars') ? ThowiCharts.bars(q('proc-bars'), [], {
        format: function (v) { return v.toFixed(1) + '%'; }
      }) : null;
    }

    function paint(s) {
      initCharts();
      set('host', s.hostname || '—');
      set('os', s.os || '—');
      set('kernel', s.kernel || '—');
      set('uptime', uptime(s.uptimeSec));
      set('cores', s.cores + (s.cores === 1 ? ' núcleo' : ' núcleos'));
      set('load', s.load.map(function (v) { return v.toFixed(2); }).join(' · '));
      set('updated', s.sampledAt || '');
      set('cpu-val', s.cpuPercent.toFixed(1) + '%');
      set('mem-val', bytes(s.memUsed) + ' de ' + bytes(s.memTotal) +
        ' (' + pct(s.memUsed, s.memTotal).toFixed(0) + '%)');
      set('disk-val', bytes(s.diskUsed) + ' de ' + bytes(s.diskTotal) +
        ' (' + pct(s.diskUsed, s.diskTotal).toFixed(0) + '%) en ' + s.diskPath);
      set('swap-val', s.swapTotal > 0
        ? bytes(s.swapUsed) + ' de ' + bytes(s.swapTotal)
        : 'sin swap');
      set('net-iface', s.netIface || '—');
      set('net-rx', '↓ ' + rate(s.netRxRate));
      set('net-tx', '↑ ' + rate(s.netTxRate));
      set('net-total', bytes(s.netRxTotal) + ' recibidos · ' + bytes(s.netTxTotal) + ' enviados');

      if (cpuGauge) cpuGauge.update(s.cpuPercent);
      if (memDonut) memDonut.update([
        { label: 'Usada', value: s.memUsed, color: '#2997ff' },
        { label: 'Disponible', value: s.memAvail, color: '#30d158' }
      ], { centerValue: pct(s.memUsed, s.memTotal).toFixed(0) + '%' });
      if (diskDonut) diskDonut.update([
        { label: 'Usado', value: s.diskUsed, color: '#bf5af2' },
        { label: 'Libre', value: Math.max(0, s.diskTotal - s.diskUsed), color: '#64d2ff' }
      ], { centerValue: pct(s.diskUsed, s.diskTotal).toFixed(0) + '%' });
      if (history) history.update([
        { label: 'CPU %', color: '#2997ff', points: s.history.map(function (p) { return { label: p.label, value: p.cpu }; }) },
        { label: 'RAM %', color: '#30d158', points: s.history.map(function (p) { return { label: p.label, value: p.mem }; }) }
      ]);
      var procs = s.processes || [];
      if (procBars) procBars.update(procs.slice(0, 6).map(function (p) {
        return { label: p.name, value: p.cpu };
      }));
      var tbody = q('proc-table');
      if (tbody) {
        tbody.innerHTML = '';
        if (!procs.length) {
          tbody.innerHTML = '<tr><td colspan="4" class="tk-muted">Sin procesos legibles.</td></tr>';
        }
        procs.forEach(function (p) {
          var tr = document.createElement('tr');
          [String(p.pid), p.name, p.cpu.toFixed(1) + '%', bytes(p.memBytes)].forEach(function (text, i) {
            var td = document.createElement('td');
            if (i >= 2) td.className = 'num';
            if (i === 1) td.className = 'tk-mono';
            td.textContent = text;
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });
      }
    }

    var timer = null, stopped = false;
    function poll() {
      if (opts.simulate && window.ThowiSim) {
        paint(window.ThowiSim.snapshot());
        if (!stopped) timer = setTimeout(poll, interval);
        return;
      }
      fetch(url, { credentials: 'same-origin', headers: { 'Accept': 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (s) { paint(s); set('error', ''); })
        .catch(function (err) { set('error', 'Sin datos (' + err.message + '), reintentando…'); })
        .then(function () { if (!stopped) timer = setTimeout(poll, interval); });
    }
    poll();
    return { stop: function () { stopped = true; clearTimeout(timer); } };
  }

  window.ThowiServerAdmin = { mount: mount, bytes: bytes };
})();
