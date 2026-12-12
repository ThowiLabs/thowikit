/* ThowiAvatar: subir foto y recortarla en círculo.
   ThowiAvatar.mount(el, { onSave: function (dataURL) {} }) */
(function () {
  'use strict';
  function mount(el, opts) {
    opts = opts || {};
    el.innerHTML = '<div class="tk-avatar-box">' +
      '<canvas class="tk-avatar-canvas" width="260" height="260" aria-label="Vista previa del avatar"></canvas>' +
      '<div class="tk-avatar-controls">' +
      '<label class="btn btn-ghost btn-sm">Elegir foto<input type="file" accept="image/*" hidden></label>' +
      '<label class="tk-muted">Zoom <input type="range" min="1" max="3" step="0.01" value="1"></label>' +
      '<button class="btn btn-solid btn-sm" type="button" data-save disabled>Usar esta foto</button>' +
      '<span class="tk-muted">Arrastra para encuadrar</span></div></div>';
    var canvas = el.querySelector('canvas');
    var ctx = canvas.getContext('2d');
    var input = el.querySelector('input[type=file]');
    var zoom = el.querySelector('input[type=range]');
    var save = el.querySelector('[data-save]');
    var img = null, scale = 1, ox = 0, oy = 0, drag = null;
    function paint() {
      ctx.clearRect(0, 0, 260, 260);
      ctx.fillStyle = '#1d1d20'; ctx.fillRect(0, 0, 260, 260);
      if (!img) {
        ctx.fillStyle = '#a1a1a6'; ctx.font = '15px Roboto, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('Sin foto', 130, 135);
        return;
      }
      var base = Math.max(260 / img.width, 260 / img.height) * scale;
      var w = img.width * base, h = img.height * base;
      ctx.drawImage(img, (260 - w) / 2 + ox, (260 - h) / 2 + oy, w, h);
      ctx.strokeStyle = 'rgba(41,151,255,.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(130, 130, 126, 0, Math.PI * 2); ctx.stroke();
    }
    input.addEventListener('change', function () {
      var file = input.files[0];
      if (!file) return;
      var url = URL.createObjectURL(file);
      img = new Image();
      img.onload = function () { scale = 1; zoom.value = 1; ox = 0; oy = 0; save.disabled = false; paint(); };
      img.src = url;
    });
    zoom.addEventListener('input', function () { scale = parseFloat(zoom.value); paint(); });
    canvas.addEventListener('pointerdown', function (ev) { drag = { x: ev.clientX - ox, y: ev.clientY - oy }; canvas.setPointerCapture(ev.pointerId); });
    canvas.addEventListener('pointermove', function (ev) {
      if (!drag) return;
      ox = ev.clientX - drag.x; oy = ev.clientY - drag.y; paint();
    });
    canvas.addEventListener('pointerup', function () { drag = null; });
    save.addEventListener('click', function () {
      var out = document.createElement('canvas');
      out.width = 256; out.height = 256;
      var octx = out.getContext('2d');
      octx.beginPath(); octx.arc(128, 128, 128, 0, Math.PI * 2); octx.clip();
      octx.drawImage(canvas, 2, 2, 256, 256, 0, 0, 256, 256);
      if (opts.onSave) opts.onSave(out.toDataURL('image/png'));
    });
    paint();
  }
  window.ThowiAvatar = { mount: mount };
})();
