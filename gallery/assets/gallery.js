/* ThowiGallery: rejilla de imágenes con lightbox.
   ThowiGallery.mount(el, { images: [{src, alt, caption}] }) */
(function () {
  'use strict';
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>\"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mount(el, opts) {
    opts = opts || {};
    var images = opts.images || [];
    el.innerHTML = '<div class="tk-gallery">' + images.map(function (img, i) {
      return '<button type="button" class="tk-gallery-item" data-i="' + i + '" aria-label="Ampliar ' + esc(img.alt || 'imagen') + '">' +
        '<img src="' + esc(img.src) + '" alt="' + esc(img.alt || '') + '" loading="lazy"></button>';
    }).join('') + '</div>';
    function open(index) {
      var overlay = document.createElement('div');
      overlay.className = 'tk-modal-overlay show';
      function paint() {
        var img = images[index];
        overlay.innerHTML = '<figure class="tk-lightbox">' +
          '<img src="' + esc(img.src) + '" alt="' + esc(img.alt || '') + '">' +
          (img.caption ? '<figcaption>' + esc(img.caption) + '</figcaption>' : '') +
          '<div class="tk-lightbox-nav">' +
          '<button class="btn btn-ghost btn-sm" data-prev aria-label="Anterior">\u2039</button>' +
          '<span>' + (index + 1) + ' / ' + images.length + '</span>' +
          '<button class="btn btn-ghost btn-sm" data-next aria-label="Siguiente">\u203a</button>' +
          '<button class="btn btn-ghost btn-sm" data-close>Cerrar</button></div></figure>';
      }
      paint();
      document.body.appendChild(overlay);
      document.body.classList.add('tk-modal-open');
      function close() { overlay.remove(); document.body.classList.remove('tk-modal-open'); document.removeEventListener('keydown', onKey); }
      function onKey(ev) {
        if (ev.key === 'Escape') close();
        if (ev.key === 'ArrowRight') { index = (index + 1) % images.length; paint(); }
        if (ev.key === 'ArrowLeft') { index = (index - 1 + images.length) % images.length; paint(); }
      }
      document.addEventListener('keydown', onKey);
      overlay.addEventListener('click', function (ev) {
        if (ev.target === overlay || ev.target.closest('[data-close]')) close();
        else if (ev.target.closest('[data-next]')) { index = (index + 1) % images.length; paint(); }
        else if (ev.target.closest('[data-prev]')) { index = (index - 1 + images.length) % images.length; paint(); }
      });
    }
    el.addEventListener('click', function (ev) {
      var item = ev.target.closest('[data-i]');
      if (item) open(parseInt(item.dataset.i, 10));
    });
  }
  window.ThowiGallery = { mount: mount };
})();
