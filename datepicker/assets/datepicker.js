/* ThowiDate: selector de fecha y rango del kit.
   ThowiDate.mount(input, { range: true, onChange: function (desde, hasta) {} }) */
(function () {
  'use strict';
  var months = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  function fmt(d) { return d ? d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
  function mount(input, opts) {
    opts = opts || {};
    var view = new Date(); view.setDate(1);
    var start = null, end = null, pop = null;
    input.readOnly = true;
    input.placeholder = opts.range ? 'Elige un rango de fechas' : 'Elige una fecha';
    function close() { if (pop) { pop.remove(); pop = null; document.removeEventListener('mousedown', outside); } }
    function outside(ev) { if (pop && !pop.contains(ev.target) && ev.target !== input) close(); }
    function paint() {
      var y = view.getFullYear(), m = view.getMonth();
      var first = new Date(y, m, 1);
      var startDay = (first.getDay() + 6) % 7;
      var days = new Date(y, m + 1, 0).getDate();
      var today = new Date(); today.setHours(0, 0, 0, 0);
      var html = '<div class="tk-cal-head"><button type="button" data-nav="-1" aria-label="Mes anterior">\u2039</button>' +
        '<strong>' + months[m] + ' ' + y + '</strong>' +
        '<button type="button" data-nav="1" aria-label="Mes siguiente">\u203a</button></div>' +
        '<div class="tk-cal-grid tk-cal-days"><span>L</span><span>M</span><span>X</span><span>J</span><span>V</span><span>S</span><span>D</span></div>' +
        '<div class="tk-cal-grid">';
      for (var i = 0; i < startDay; i++) html += '<span></span>';
      for (var d = 1; d <= days; d++) {
        var date = new Date(y, m, d);
        var cls = 'tk-cal-day';
        if (date.getTime() === today.getTime()) cls += ' today';
        if (start && date.getTime() === start.getTime()) cls += ' selected';
        if (end && date.getTime() === end.getTime()) cls += ' selected';
        if (start && end && date > start && date < end) cls += ' in-range';
        html += '<button type="button" class="' + cls + '" data-day="' + d + '">' + d + '</button>';
      }
      pop.innerHTML = html + '</div>';
    }
    function open() {
      if (pop) { close(); return; }
      pop = document.createElement('div');
      pop.className = 'tk-cal';
      var r = input.getBoundingClientRect();
      pop.style.left = (r.left + window.scrollX) + 'px';
      pop.style.top = (r.bottom + window.scrollY + 6) + 'px';
      document.body.appendChild(pop);
      paint();
      document.addEventListener('mousedown', outside);
      pop.addEventListener('click', function (ev) {
        var nav = ev.target.closest('[data-nav]');
        if (nav) { view.setMonth(view.getMonth() + parseInt(nav.dataset.nav, 10)); paint(); return; }
        var day = ev.target.closest('[data-day]');
        if (!day) return;
        var picked = new Date(view.getFullYear(), view.getMonth(), parseInt(day.dataset.day, 10));
        if (!opts.range) {
          start = picked; end = null; input.value = fmt(start);
          if (opts.onChange) opts.onChange(start, null);
          close();
        } else if (!start || (start && end)) {
          start = picked; end = null; input.value = fmt(start) + ' \u2192 \u2026'; paint();
        } else {
          end = picked;
          if (end < start) { var t = start; start = end; end = t; }
          input.value = fmt(start) + ' \u2192 ' + fmt(end);
          if (opts.onChange) opts.onChange(start, end);
          close();
        }
      });
    }
    input.addEventListener('click', open);
    return { value: function () { return { start: start, end: end }; } };
  }
  window.ThowiDate = { mount: mount };
})();
