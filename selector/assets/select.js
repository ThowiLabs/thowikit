/* ThowiSelect: selector con búsqueda del kit.
   ThowiSelect.mount(el, { placeholder, options: [{value,label,hint,icon}], onChange }) */
(function () {
  'use strict';
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>\"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mount(el, opts) {
    opts = opts || {};
    var options = opts.options || [];
    var value = opts.value || null;
    el.innerHTML = '<div class="tk-select"><button type="button" class="form-control tk-select-btn" aria-haspopup="listbox" aria-expanded="false">' +
      '<span class="tk-select-label"></span><i class="bi bi-chevron-down"></i></button>' +
      '<div class="tk-select-pop" hidden><input class="form-control" type="search" placeholder="Buscar…" aria-label="Buscar opción">' +
      '<div class="tk-select-list" role="listbox"></div></div></div>';
    var btn = el.querySelector('.tk-select-btn');
    var label = el.querySelector('.tk-select-label');
    var pop = el.querySelector('.tk-select-pop');
    var search = el.querySelector('input');
    var list = el.querySelector('.tk-select-list');
    function paintLabel() {
      var found = options.find(function (o) { return o.value === value; });
      label.textContent = found ? found.label : (opts.placeholder || 'Elige una opción');
      label.classList.toggle('tk-muted', !found);
    }
    function paintList() {
      var q = search.value.trim().toLowerCase();
      var visible = options.filter(function (o) {
        return !q || (o.label + ' ' + (o.hint || '')).toLowerCase().indexOf(q) >= 0;
      });
      list.innerHTML = visible.map(function (o) {
        return '<button type="button" class="tk-select-item' + (o.value === value ? ' selected' : '') +
          '" data-value="' + esc(o.value) + '" role="option">' +
          (o.icon ? '<i class="bi ' + esc(o.icon) + '"></i>' : '') +
          '<span>' + esc(o.label) + '</span>' +
          (o.hint ? '<span class="tk-palette-hint">' + esc(o.hint) + '</span>' : '') + '</button>';
      }).join('') || '<div class="tk-palette-empty">Sin resultados.</div>';
    }
    function close() { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('mousedown', outside); }
    function outside(ev) { if (!el.contains(ev.target)) close(); }
    btn.addEventListener('click', function () {
      if (!pop.hidden) { close(); return; }
      pop.hidden = false; btn.setAttribute('aria-expanded', 'true');
      search.value = ''; paintList(); search.focus();
      document.addEventListener('mousedown', outside);
    });
    search.addEventListener('input', paintList);
    list.addEventListener('click', function (ev) {
      var item = ev.target.closest('[data-value]');
      if (!item) return;
      value = item.dataset.value;
      paintLabel(); close(); btn.focus();
      if (opts.onChange) opts.onChange(value);
    });
    paintLabel();
    return { value: function () { return value; } };
  }
  window.ThowiSelect = { mount: mount };
})();
