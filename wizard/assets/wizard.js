/* ThowiWizard: flujo guiado por pasos del kit.
   ThowiWizard.mount(el, { steps: [{title, html, validate}], onFinish }) */
(function () {
  'use strict';
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>\"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mount(el, opts) {
    opts = opts || {};
    var steps = opts.steps || [];
    var current = 0;
    function paint() {
      var step = steps[current];
      el.innerHTML = '<div class="tk-wizard-head">' + steps.map(function (s, i) {
        return '<span class="tk-wizard-step' + (i === current ? ' active' : i < current ? ' done' : '') + '">' +
          '<span class="tk-wizard-dot">' + (i < current ? '\u2713' : i + 1) + '</span>' + esc(s.title) + '</span>' +
          (i < steps.length - 1 ? '<span class="tk-wizard-line"></span>' : '');
      }).join('') + '</div>' +
        '<div class="tk-wizard-body">' + (step.html || '') + '</div>' +
        '<div class="tk-wizard-foot">' +
        (current > 0 ? '<button class="btn btn-ghost" type="button" data-prev>Atrás</button>' : '<span></span>') +
        '<button class="btn btn-solid" type="button" data-next>' +
        (current === steps.length - 1 ? (opts.finishText || 'Terminar') : 'Siguiente') + '</button></div>';
      var prev = el.querySelector('[data-prev]');
      if (prev) prev.addEventListener('click', function () { current--; paint(); });
      el.querySelector('[data-next]').addEventListener('click', async function () {
        if (step.validate && !(await step.validate(el))) return;
        if (current === steps.length - 1) { if (opts.onFinish) opts.onFinish(el); }
        else { current++; paint(); }
      });
      if (step.onShow) step.onShow(el);
    }
    paint();
    return { goTo: function (i) { current = Math.max(0, Math.min(i, steps.length - 1)); paint(); } };
  }
  window.ThowiWizard = { mount: mount };
})();
