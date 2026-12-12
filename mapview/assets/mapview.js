/* ThowiMap: mapa ligero con marcadores, sin librerías.
   Proyección simple sobre una rejilla; ideal para ubicaciones aproximadas.
   ThowiMap.mount(el, { markers: [{lat, lng, title, hint}], onSelect }) */
(function () {
  'use strict';
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>\"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mount(el, opts) {
    opts = opts || {};
    var markers = opts.markers || [];
    var lats = markers.map(function (m) { return m.lat; });
    var lngs = markers.map(function (m) { return m.lng; });
    var minLat = Math.min.apply(null, lats), maxLat = Math.max.apply(null, lats);
    var minLng = Math.min.apply(null, lngs), maxLng = Math.max.apply(null, lngs);
    var padLat = Math.max(1, (maxLat - minLat) * 0.25), padLng = Math.max(1, (maxLng - minLng) * 0.25);
    minLat -= padLat; maxLat += padLat; minLng -= padLng; maxLng += padLng;
    function pos(m) {
      return {
        x: (m.lng - minLng) / (maxLng - minLng) * 100,
        y: (1 - (m.lat - minLat) / (maxLat - minLat)) * 100
      };
    }
    el.innerHTML = '<div class="tk-map" role="img" aria-label="Mapa con ' + markers.length + ' marcadores">' +
      markers.map(function (m, i) {
        var p = pos(m);
        return '<button type="button" class="tk-map-marker" data-i="' + i + '" style="left:' + p.x + '%;top:' + p.y + '%" ' +
          'aria-label="' + esc(m.title) + '"><i class="bi bi-geo-alt-fill"></i><span>' + esc(m.title) + '</span></button>';
      }).join('') +
      '<div class="tk-map-info" hidden></div></div>';
    var info = el.querySelector('.tk-map-info');
    el.addEventListener('click', function (ev) {
      var marker = ev.target.closest('[data-i]');
      if (!marker) return;
      var m = markers[parseInt(marker.dataset.i, 10)];
      el.querySelectorAll('.tk-map-marker').forEach(function (x) { x.classList.remove('selected'); });
      marker.classList.add('selected');
      info.hidden = false;
      info.innerHTML = '<strong>' + esc(m.title) + '</strong>' + (m.hint ? '<span>' + esc(m.hint) + '</span>' : '');
      if (opts.onSelect) opts.onSelect(m);
    });
  }
  window.ThowiMap = { mount: mount };
})();
