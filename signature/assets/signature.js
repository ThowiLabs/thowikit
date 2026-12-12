/* ThowiSignature: firma digital en lienzo, con dedo o mouse.
   ThowiSignature.mount(el, { onSave: function (dataURL) {} }) */
(function () {
  'use strict';
  function mount(el, opts) {
    opts = opts || {};
    el.innerHTML = '<div class="tk-signature"><canvas width="640" height="220" aria-label="Lienzo de firma"></canvas>' +
      '<div class="tk-signature-foot"><span class="tk-muted">Firma dentro del recuadro</span>' +
      '<span class="ms-auto d-flex gap-2"><button class="btn btn-ghost btn-sm" type="button" data-clear>Borrar</button>' +
      '<button class="btn btn-solid btn-sm" type="button" data-save>Guardar firma</button></span></div></div>';
    var canvas = el.querySelector('canvas');
    var ctx = canvas.getContext('2d');
    ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#f5f5f7';
    var drawing = false, dirty = false;
    function point(ev) {
      var r = canvas.getBoundingClientRect();
      return { x: (ev.clientX - r.left) * canvas.width / r.width, y: (ev.clientY - r.top) * canvas.height / r.height };
    }
    canvas.addEventListener('pointerdown', function (ev) {
      drawing = true; dirty = true;
      var p = point(ev); ctx.beginPath(); ctx.moveTo(p.x, p.y);
      canvas.setPointerCapture(ev.pointerId);
    });
    canvas.addEventListener('pointermove', function (ev) {
      if (!drawing) return;
      var p = point(ev); ctx.lineTo(p.x, p.y); ctx.stroke();
    });
    ['pointerup', 'pointercancel'].forEach(function (name) {
      canvas.addEventListener(name, function () { drawing = false; });
    });
    el.querySelector('[data-clear]').addEventListener('click', function () {
      ctx.clearRect(0, 0, canvas.width, canvas.height); dirty = false;
    });
    el.querySelector('[data-save]').addEventListener('click', function () {
      if (!dirty) {
        if (window.ThowiModal) ThowiModal.message({ kind: 'error', message: 'Primero firma en el recuadro.' });
        return;
      }
      if (opts.onSave) opts.onSave(canvas.toDataURL('image/png'));
    });
    return { clear: function () { ctx.clearRect(0, 0, canvas.width, canvas.height); dirty = false; } };
  }
  window.ThowiSignature = { mount: mount };
})();
