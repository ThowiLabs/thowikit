/* ThowiPalette: paleta de comandos (Ctrl+K / Cmd+K) del kit.

   ThowiPalette.register([
     { group: 'Ir a', title: 'Servidor', hint: 'Métricas', icon: 'bi-hdd-stack', href: '/servidor' },
     { group: 'Acciones', title: 'Crear token', icon: 'bi-key', run: function () {} }
   ]);
   Flechas para moverse, Enter para ejecutar, Esc para cerrar. */
(function () {
  'use strict';
  var actions = [];
  var overlay = null, input = null, list = null, active = 0, visible = [];

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>\"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function register(items) { actions = actions.concat(items || []); }

  function paint() {
    var q = input.value.trim().toLowerCase();
    visible = actions.filter(function (a) {
      return !q || (a.title + ' ' + (a.hint || '') + ' ' + (a.group || '')).toLowerCase().indexOf(q) >= 0;
    });
    active = Math.min(active, Math.max(0, visible.length - 1));
    var html = '', lastGroup = null;
    visible.forEach(function (a, i) {
      if (a.group && a.group !== lastGroup) {
        html += '<div class="tk-palette-group">' + esc(a.group) + '</div>';
        lastGroup = a.group;
      }
      html += '<button type="button" class="tk-palette-item' + (i === active ? ' active' : '') +
        '" data-i="' + i + '"><i class="bi ' + esc(a.icon || 'bi-arrow-right-short') + '"></i>' +
        '<span class="tk-palette-title">' + esc(a.title) + '</span>' +
        (a.hint ? '<span class="tk-palette-hint">' + esc(a.hint) + '</span>' : '') + '</button>';
    });
    list.innerHTML = html || '<div class="tk-palette-empty">Sin resultados.</div>';
    var activeEl = list.querySelector('.tk-palette-item.active');
    if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
  }

  function close() {
    if (!overlay) return;
    overlay.remove(); overlay = null;
    document.body.classList.remove('tk-modal-open');
  }
  function run(a) {
    close();
    if (!a) return;
    if (a.href) location.href = a.href;
    else if (a.run) a.run();
  }
  function open() {
    if (overlay) { close(); return; }
    overlay = document.createElement('div');
    overlay.className = 'tk-modal-overlay tk-palette-overlay';
    overlay.innerHTML = '<div class="tk-palette" role="dialog" aria-modal="true" aria-label="Paleta de comandos">' +
      '<div class="tk-palette-search"><i class="bi bi-search"></i>' +
      '<input type="search" placeholder="Escribe un comando o sección…" aria-label="Buscar comando">' +
      '<kbd>esc</kbd></div><div class="tk-palette-list" role="listbox"></div></div>';
    document.body.appendChild(overlay);
    document.body.classList.add('tk-modal-open');
    input = overlay.querySelector('input');
    list = overlay.querySelector('.tk-palette-list');
    active = 0;
    requestAnimationFrame(function () { overlay.classList.add('show'); input.focus(); });
    paint();
    input.addEventListener('input', function () { active = 0; paint(); });
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); active = Math.min(active + 1, visible.length - 1); paint(); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); active = Math.max(active - 1, 0); paint(); }
      else if (ev.key === 'Enter') { ev.preventDefault(); run(visible[active]); }
      else if (ev.key === 'Escape') { ev.preventDefault(); close(); }
    });
    list.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-i]');
      if (b) run(visible[parseInt(b.dataset.i, 10)]);
    });
    overlay.addEventListener('mousedown', function (ev) { if (ev.target === overlay) close(); });
  }
  document.addEventListener('keydown', function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
      ev.preventDefault(); open();
    }
  });
  window.ThowiPalette = { register: register, open: open, close: close };
})();
