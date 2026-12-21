/* ThowiMedia: visor de imágenes y video estilo Google Photos, sin
   librerías y en UN solo archivo (incluye su CSS): cópialo a
   cualquier proyecto. Imagen y video viven en el MISMO visor a
   pantalla completa, con navegación entre elementos.

   <script src="media.js"></script>
   ThowiMedia.open({ src: url, filename: 'foto.png' });
   ThowiMedia.open({ items: [{src, filename, title}, ...], index: 0,
                     onDelete: function (item) {} });
   ThowiMedia.openImage({ src, title });  ThowiMedia.openVideo({ src, title });
   ThowiMedia.mountVideo(el, { src });    // reproductor incrustado
   ThowiMedia.kindFor('foto.PNG') -> 'image' | 'video' | null

   Sirve con URL propia o de CDN. Imagen: zoom con rueda, pellizco
   de touchpad y dos dedos en Android, arrastrar, girar. Video:
   controles overlay (play, progreso, volumen, velocidad, PiP,
   pantalla completa). Flechas ‹ › y deslizar navegan; Esc cierra;
   las barras se ocultan solas. */
(function () {
  'use strict';

  var CSS = [
    '.tk-media-back{position:fixed;inset:0;background:#000;z-index:1210;color:#fff;font-family:inherit}',
    '.tk-media-stage{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;overflow:hidden;touch-action:none}',
    '.tk-media-stage img{max-width:100%;max-height:100%;user-select:none;-webkit-user-drag:none;will-change:transform}',
    '.tk-media-stage video{width:100%;height:100%;object-fit:contain;background:#000}',
    '.tk-media-top{position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:6px;padding:14px 18px;background:linear-gradient(180deg,rgba(0,0,0,.55),transparent);transition:opacity .25s;z-index:3}',
    '.tk-media-title{font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-right:8px;text-shadow:0 1px 4px rgba(0,0,0,.6)}',
    '.tk-media-meta{color:rgba(255,255,255,.75);font-size:13px;white-space:nowrap}',
    '.tk-media-icon{display:inline-flex;align-items:center;justify-content:center;margin-left:auto;background:none;border:0;color:#fff;cursor:pointer;font-size:21px;line-height:1;padding:9px;border-radius:50%;text-decoration:none;text-shadow:0 1px 4px rgba(0,0,0,.6)}',
    '.tk-media-icon:hover{background:rgba(255,255,255,.14)}',
    '.tk-media-icon:disabled{opacity:.32;cursor:not-allowed}',
    '.tk-media-icon:disabled:hover{background:none}',
    '.tk-media-icon+.tk-media-icon{margin-left:0}',
    '.tk-media-nav{display:flex;position:absolute;top:50%;transform:translateY(-50%);background:none;border:0;color:#fff;font-size:44px;line-height:1;padding:18px 14px;cursor:pointer;z-index:3;text-shadow:0 1px 6px rgba(0,0,0,.7);transition:opacity .25s}',
    '.tk-media-nav:hover{background:rgba(255,255,255,.1);border-radius:50%}',
    '.tk-media-nav.prev{left:8px}.tk-media-nav.next{right:8px}',
    '.tk-media-back.idle .tk-media-top,.tk-media-back.idle .tk-media-nav,.tk-media-back.idle .tk-vcontrols{opacity:0;pointer-events:none}',
    '.tk-media-info{position:absolute;top:64px;right:18px;background:rgba(19,19,22,.92);border:1px solid #34343b;border-radius:14px;padding:14px 16px;font-size:13.5px;z-index:4;max-width:min(340px,86vw)}',
    '.tk-media-info b{display:block;margin-bottom:6px;word-break:break-all}',
    '.tk-media-info span{color:#a1a1a6;display:block;line-height:1.7}',
    '.tk-vcontrols{position:absolute;left:0;right:0;bottom:0;padding:26px 22px 16px;background:linear-gradient(0deg,rgba(0,0,0,.65),transparent);transition:opacity .25s;z-index:3}',
    '.tk-vseek{width:100%;-webkit-appearance:none;appearance:none;height:4px;border-radius:99px;background:rgba(255,255,255,.35);outline:none;cursor:pointer;display:block;margin-bottom:12px}',
    '.tk-vseek::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:#ff3b30;cursor:pointer}',
    '.tk-vseek::-moz-range-thumb{width:14px;height:14px;border:0;border-radius:50%;background:#ff3b30;cursor:pointer}',
    '.tk-vrow{display:flex;align-items:center;gap:8px}',
    '.tk-vbtn{background:rgba(0,0,0,.45);border:0;color:#fff;cursor:pointer;font-size:17px;width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center}',
    '.tk-vbtn:hover{background:rgba(255,255,255,.18)}',
    '.tk-vtime{background:rgba(0,0,0,.45);border-radius:99px;padding:9px 14px;font-size:13.5px;font-variant-numeric:tabular-nums}',
    '.tk-vvol{width:74px;-webkit-appearance:none;appearance:none;height:4px;border-radius:99px;background:rgba(255,255,255,.4);outline:none;cursor:pointer}',
    '.tk-vvol::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;border-radius:50%;background:#fff;cursor:pointer}',
    '.tk-vvol::-moz-range-thumb{width:12px;height:12px;border:0;border-radius:50%;background:#fff;cursor:pointer}',
    '.tk-vspeed{background:rgba(0,0,0,.45);color:#fff;border:0;border-radius:99px;padding:9px 10px;font-size:13px;cursor:pointer;margin-left:auto}',
    '.tk-video-embed{position:relative;background:#000;border-radius:14px;overflow:hidden;line-height:0}',
    '.tk-video-embed video{width:100%;max-height:76vh;display:block}',
    '.tk-video-embed .tk-vcontrols{padding:20px 16px 12px}',
    '.tk-vbig{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:none;border:0;cursor:pointer;z-index:2}',
    '.tk-vbig span{width:72px;height:72px;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;display:flex;align-items:center;justify-content:center;font-size:28px;padding-left:5px}'
  ].join('\n');


  // Iconos SVG de trazo propios (estilo Lucide), sin fuentes ni emoji.
  function svgIcon(paths, size) {
    return '<svg width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  }
  var ICON = {
    back: svgIcon('<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>'),
    info: svgIcon('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'),
    share: svgIcon('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4"/><path d="m15.4 6.5-6.8 4"/>'),
    download: svgIcon('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>'),
    trash: svgIcon('<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
    minus: svgIcon('<path d="M5 12h14"/>'),
    plus: svgIcon('<path d="M12 5v14"/><path d="M5 12h14"/>'),
    rotate: svgIcon('<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>'),
    prev: svgIcon('<path d="m15 18-6-6 6-6"/>', 40),
    next: svgIcon('<path d="m9 18 6-6-6-6"/>', 40),
    play: svgIcon('<path d="M6 4.5v15l13-7.5z" fill="currentColor" stroke="none"/>', 20),
    pause: svgIcon('<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>', 20),
    vol: svgIcon('<path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9.4 9.4 0 0 1 0 13"/>', 20),
    mute: svgIcon('<path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><path d="m16 9 6 6"/><path d="m22 9-6 6"/>', 20),
    pip: svgIcon('<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="12" y="12" width="7" height="5" rx="1" fill="currentColor" stroke="none"/>', 20),
    full: svgIcon('<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M16 3h3a2 2 0 0 1 2 2v3"/><path d="M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>', 20)
  };

  function injectCSS() {
    if (document.getElementById('thowi-media-css')) return;
    var s = document.createElement('style');
    s.id = 'thowi-media-css'; s.textContent = CSS;
    document.head.appendChild(s);
  }
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  var IMG = { png: 1, jpg: 1, jpeg: 1, gif: 1, webp: 1, svg: 1, avif: 1, bmp: 1, ico: 1 };
  var VID = { mp4: 1, webm: 1, mov: 1, m4v: 1, ogv: 1 };
  function kindFor(name) {
    var ext = String(name || '').split('?')[0].split('.').pop().toLowerCase();
    if (IMG[ext]) return 'image';
    if (VID[ext]) return 'video';
    return null;
  }
  function fmtTime(s) {
    if (!isFinite(s)) return '0:00';
    s = Math.max(0, Math.floor(s));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(ss).padStart(2, '0');
  }

  // Controles de video overlay, compartidos por visor e incrustado.
  function videoControls(box, video) {
    var bar = document.createElement('div');
    bar.className = 'tk-vcontrols';
    bar.innerHTML =
      '<input type="range" class="tk-vseek" min="0" max="1000" value="0" aria-label="Posición">' +
      '<div class="tk-vrow">' +
        '<button type="button" class="tk-vbtn play" aria-label="Reproducir o pausar"></button>' +
        '<button type="button" class="tk-vbtn mute" aria-label="Silenciar"></button>' +
        '<input type="range" class="tk-vvol" min="0" max="100" value="100" aria-label="Volumen">' +
        '<span class="tk-vtime">0:00 / 0:00</span>' +
        '<select class="tk-vspeed" aria-label="Velocidad">' +
          '<option value="0.5">0.5×</option><option value="1" selected>1×</option>' +
          '<option value="1.5">1.5×</option><option value="2">2×</option></select>' +
        '<button type="button" class="tk-vbtn pip" aria-label="Miniatura flotante"></button>' +
        '<button type="button" class="tk-vbtn full" aria-label="Pantalla completa"></button>' +
      '</div>';
    box.appendChild(bar);
    var play = bar.querySelector('.play'), seek = bar.querySelector('.tk-vseek');
    var time = bar.querySelector('.tk-vtime'), mute = bar.querySelector('.mute');
    var vol = bar.querySelector('.tk-vvol');
    play.innerHTML = ICON.play; mute.innerHTML = ICON.vol;
    bar.querySelector('.pip').innerHTML = ICON.pip;
    bar.querySelector('.full').innerHTML = ICON.full;
    function toggle() { if (video.paused) video.play(); else video.pause(); }
    play.addEventListener('click', toggle);
    video.addEventListener('play', function () { play.innerHTML = ICON.pause; });
    video.addEventListener('pause', function () { play.innerHTML = ICON.play; });
    var seeking = false;
    function paintSeek() {
      var p = video.duration ? video.currentTime / video.duration * 100 : 0;
      if (!seeking) seek.value = Math.round(p * 10);
      seek.style.background = 'linear-gradient(90deg,#ff3b30 ' + p + '%,rgba(255,255,255,.35) ' + p + '%)';
      time.textContent = fmtTime(video.currentTime) + ' / ' + fmtTime(video.duration);
    }
    video.addEventListener('timeupdate', paintSeek);
    video.addEventListener('loadedmetadata', paintSeek);
    seek.addEventListener('input', function () {
      seeking = true;
      if (video.duration) time.textContent = fmtTime(seek.value / 1000 * video.duration) + ' / ' + fmtTime(video.duration);
    });
    seek.addEventListener('change', function () {
      if (video.duration) video.currentTime = seek.value / 1000 * video.duration;
      seeking = false;
    });
    mute.addEventListener('click', function () {
      video.muted = !video.muted;
      mute.innerHTML = video.muted ? ICON.mute : ICON.vol;
    });
    vol.addEventListener('input', function () {
      video.volume = vol.value / 100;
      video.muted = video.volume === 0;
      mute.innerHTML = video.muted ? ICON.mute : ICON.vol;
    });
    bar.querySelector('.tk-vspeed').addEventListener('change', function (ev) {
      video.playbackRate = parseFloat(ev.target.value);
    });
    bar.querySelector('.pip').addEventListener('click', function () {
      if (document.pictureInPictureElement) document.exitPictureInPicture();
      else if (video.requestPictureInPicture) video.requestPictureInPicture();
    });
    bar.querySelector('.full').addEventListener('click', function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (box.requestFullscreen) box.requestFullscreen();
    });
    return { toggle: toggle, bar: bar };
  }

  function mountVideo(el, opts) {
    opts = opts || {};
    injectCSS();
    el.innerHTML = '<div class="tk-video-embed"><video preload="metadata" playsinline' +
      (opts.poster ? ' poster="' + esc(opts.poster) + '"' : '') + '></video>' +
      '<button type="button" class="tk-vbig" aria-label="Reproducir"><span></span></button></div>';
    var box = el.querySelector('.tk-video-embed');
    var video = el.querySelector('video');
    var big = el.querySelector('.tk-vbig');
    big.querySelector('span').innerHTML = ICON.play;
    video.src = opts.src;
    var ctl = videoControls(box, video);
    big.addEventListener('click', ctl.toggle);
    video.addEventListener('click', ctl.toggle);
    video.addEventListener('play', function () { big.style.display = 'none'; });
    video.addEventListener('pause', function () { big.style.display = 'flex'; });
    if (opts.autoplay) video.play().catch(function () {});
    return { video: video, toggle: ctl.toggle };
  }

  // Visor único imagen/video a pantalla completa.
  function open(opts) {
    opts = opts || {};
    injectCSS();
    var items = opts.items && opts.items.length ? opts.items.slice()
      : [{ src: opts.src, filename: opts.filename, title: opts.title, poster: opts.poster }];
    var index = Math.min(Math.max(opts.index || 0, 0), items.length - 1);
    var back = document.createElement('div');
    back.className = 'tk-media-back';
    back.innerHTML =
      '<div class="tk-media-stage"></div>' +
      '<div class="tk-media-top">' +
        '<button type="button" class="tk-media-icon back" aria-label="Volver" style="margin-left:0"></button>' +
        '<span class="tk-media-title"></span><span class="tk-media-meta"></span>' +
      '</div>' +
      '<button type="button" class="tk-media-nav prev" aria-label="Anterior"></button>' +
      '<button type="button" class="tk-media-nav next" aria-label="Siguiente"></button>';
    document.body.appendChild(back);
    var stage = back.querySelector('.tk-media-stage');
    var top = back.querySelector('.tk-media-top');
    var titleEl = back.querySelector('.tk-media-title');
    var metaEl = back.querySelector('.tk-media-meta');
    var prevBtn = back.querySelector('.prev'), nextBtn = back.querySelector('.next');
    var video = null, idleTimer = 0, cancelZoom = null;

    function wake() {
      back.classList.remove('idle');
      clearTimeout(idleTimer);
      idleTimer = setTimeout(function () { back.classList.add('idle'); }, 3000);
    }
    back.addEventListener('mousemove', wake);
    back.addEventListener('touchstart', wake, { passive: true });

    function icon(label, title, fn, href) {
      var b = document.createElement(href ? 'a' : 'button');
      b.className = 'tk-media-icon'; b.innerHTML = label; b.title = title;
      if (href) { b.href = href; b.setAttribute('download', ''); }
      else { b.type = 'button'; b.addEventListener('click', fn); }
      top.appendChild(b);
      return b;
    }
    function close() {
      if (cancelZoom) cancelZoom();
      document.removeEventListener('keydown', onKey);
      clearTimeout(idleTimer);
      if (video) video.pause();
      back.remove();
      if (opts.onClose) opts.onClose();
    }
    back.querySelector('.back').innerHTML = ICON.back;
    prevBtn.innerHTML = ICON.prev; nextBtn.innerHTML = ICON.next;
    back.querySelector('.back').addEventListener('click', close);

    function show(i) {
      index = Math.min(Math.max(i, 0), items.length - 1);
      var item = items[index];
      var kind = kindFor(item.filename || item.src);
      titleEl.textContent = item.title || item.filename || '';
      metaEl.textContent = items.length > 1 ? (index + 1) + ' de ' + items.length : '';
      prevBtn.style.display = index > 0 ? '' : 'none';
      nextBtn.style.display = index < items.length - 1 ? '' : 'none';
      // reconstruir iconos según tipo
      Array.from(top.querySelectorAll('.tk-media-icon:not(.back)')).forEach(function (b) { b.remove(); });
      var info = back.querySelector('.tk-media-info');
      if (info) info.remove();
      video = null;
      stage.innerHTML = '';
      if (kind === 'video') showVideo(item); else showImage(item);
      icon(ICON.info, 'Información', function () { toggleInfo(item, kind); });
      var shareBtn = icon(ICON.share, opts.share === true ? 'Compartir' : 'Compartir no está disponible', function () { share(item); });
      if (opts.share !== true) shareBtn.disabled = true;
      if (opts.download !== false) icon(ICON.download, 'Descargar', null, item.src);
      if (opts.onDelete) icon(ICON.trash, 'Eliminar', function () {
        var r = opts.onDelete(item);
        var done = function () {
          items.splice(index, 1);
          if (!items.length) close(); else show(Math.min(index, items.length - 1));
        };
        if (r && r.then) r.then(done); else done();
      });
      wake();
    }
    function toggleInfo(item, kind) {
      var old = back.querySelector('.tk-media-info');
      if (old) { old.remove(); return; }
      var box = document.createElement('div');
      box.className = 'tk-media-info';
      var extra = '';
      var img = stage.querySelector('img');
      if (img && img.naturalWidth) extra = '<span>' + img.naturalWidth + ' × ' + img.naturalHeight + ' px</span>';
      if (video && video.duration) extra = '<span>Duración ' + fmtTime(video.duration) + '</span>' +
        (video.videoWidth ? '<span>' + video.videoWidth + ' × ' + video.videoHeight + ' px</span>' : '');
      box.innerHTML = '<b>' + esc(item.title || item.filename || '') + '</b>' +
        '<span>' + (kind === 'video' ? 'Video' : 'Imagen') + '</span>' + extra;
      back.appendChild(box);
    }
    function share(item) {
      var url = new URL(item.src, location.href).href;
      if (navigator.share) navigator.share({ title: item.title || '', url: url }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url);
    }

    function showImage(item) {
      var img = document.createElement('img');
      img.alt = item.title || '';
      img.src = item.src;
      stage.appendChild(img);
      var scale = 1, rot = 0, tx = 0, ty = 0;
      // Zoom suave: estado objetivo + interpolación con rAF (easing
      // exponencial). Rueda, doble clic, botones y teclado mueven el
      // objetivo anclado al cursor/centro; el pellizco y el arrastre
      // van directos, sin retraso.
      var tScale = 1, tRot = 0, tTx = 0, tTy = 0, raf = 0, lastT = 0;
      function paint() {
        img.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ') rotate(' + rot + 'deg)';
      }
      function animarZoom(t) {
        var dt = lastT ? Math.min(50, t - lastT) : 16;
        lastT = t;
        var k = 1 - Math.exp(-dt / 70);
        scale += (tScale - scale) * k;
        tx += (tTx - tx) * k;
        ty += (tTy - ty) * k;
        rot += (tRot - rot) * k;
        if (Math.abs(tScale - scale) < 0.001 && Math.abs(tTx - tx) < 0.1 &&
            Math.abs(tTy - ty) < 0.1 && Math.abs(tRot - rot) < 0.05) {
          scale = tScale; tx = tTx; ty = tTy; rot = tRot % 360; tRot = rot;
          raf = 0; lastT = 0; paint(); return;
        }
        paint();
        raf = requestAnimationFrame(animarZoom);
      }
      function arrancar() { if (!raf) { lastT = 0; raf = requestAnimationFrame(animarZoom); } }
      function cancelarZoom() {
        if (raf) cancelAnimationFrame(raf);
        raf = 0; lastT = 0;
        tScale = scale; tTx = tx; tTy = ty; tRot = rot;
      }
      cancelZoom = cancelarZoom;
      function zoomSuave(next, cx, cy) {
        next = Math.min(8, Math.max(0.1, next));
        var k = next / tScale;
        tTx = cx - (cx - tTx) * k; tTy = cy - (cy - tTy) * k;
        tScale = next; arrancar();
      }
      icon(ICON.minus, 'Alejar', function () { zoomSuave(tScale / 1.25, 0, 0); });
      icon(ICON.plus, 'Acercar', function () { zoomSuave(tScale * 1.25, 0, 0); });
      icon(ICON.rotate, 'Girar', function () { tRot += 90; arrancar(); });
      stage.onwheel = function (ev) {
        ev.preventDefault();
        var f = Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.0016));
        var r = stage.getBoundingClientRect();
        var cx = ev.clientX - r.left - r.width / 2;
        var cy = ev.clientY - r.top - r.height / 2;
        zoomSuave(tScale * f, cx, cy); wake();
      };
      stage.ondblclick = function (ev) {
        if (tScale > 1) { tScale = 1; tTx = 0; tTy = 0; arrancar(); }
        else {
          var r = stage.getBoundingClientRect();
          zoomSuave(2, ev.clientX - r.left - r.width / 2, ev.clientY - r.top - r.height / 2);
        }
      };
      var pointers = new Map(), drag = null, pinch = null, swipeX = null;
      stage.onpointerdown = function (ev) {
        cancelarZoom();
        pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        stage.setPointerCapture(ev.pointerId);
        if (pointers.size === 1) { drag = { x: ev.clientX - tx, y: ev.clientY - ty }; swipeX = ev.clientX; }
        if (pointers.size === 2) {
          var pts = Array.from(pointers.values());
          pinch = { d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), scale: scale, tx: tx, ty: ty,
                    mx: (pts[0].x + pts[1].x) / 2, my: (pts[0].y + pts[1].y) / 2 };
          drag = null; swipeX = null;
        }
      };
      stage.onpointermove = function (ev) {
        if (!pointers.has(ev.pointerId)) return;
        pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        if (pinch && pointers.size === 2) {
          var pts = Array.from(pointers.values());
          var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          var mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2;
          var r = stage.getBoundingClientRect();
          var cx = pinch.mx - r.left - r.width / 2;
          var cy = pinch.my - r.top - r.height / 2;
          scale = Math.min(8, Math.max(0.1, pinch.scale * d / pinch.d));
          var k = scale / pinch.scale;
          tx = cx - (cx - pinch.tx) * k + (mx - pinch.mx);
          ty = cy - (cy - pinch.ty) * k + (my - pinch.my);
          tScale = scale; tTx = tx; tTy = ty;
          paint();
        } else if (drag && scale > 1) {
          tx = ev.clientX - drag.x; ty = ev.clientY - drag.y;
          tTx = tx; tTy = ty; paint();
        }
      };
      function endPointer(ev) {
        var wasSwipe = swipeX != null && scale <= 1 && pointers.size === 1;
        var dx = wasSwipe ? ev.clientX - swipeX : 0;
        pointers.delete(ev.pointerId);
        if (pointers.size < 2) pinch = null;
        if (pointers.size === 1) {
          var pt = Array.from(pointers.values())[0];
          drag = { x: pt.x - tx, y: pt.y - ty };
        } else drag = null;
        swipeX = null;
        if (dx < -60 && index < items.length - 1) show(index + 1);
        else if (dx > 60 && index > 0) show(index - 1);
      }
      stage.onpointerup = endPointer;
      stage.onpointercancel = endPointer;
      paint();
    }

    function showVideo(item) {
      video = document.createElement('video');
      video.preload = 'metadata';
      video.playsInline = true;
      if (item.poster) video.poster = item.poster;
      video.src = item.src;
      stage.appendChild(video);
      var ctl = videoControls(back, video);
      var big = document.createElement('button');
      big.type = 'button'; big.className = 'tk-vbig'; big.setAttribute('aria-label', 'Reproducir');
      big.innerHTML = '<span>' + ICON.play + '</span>';
      back.appendChild(big);
      big.addEventListener('click', ctl.toggle);
      video.addEventListener('click', ctl.toggle);
      video.addEventListener('play', function () { big.style.display = 'none'; wake(); });
      video.addEventListener('pause', function () { big.style.display = 'flex'; wake(); });
      stage.onwheel = null; stage.ondblclick = null;
      stage.onpointerdown = stage.onpointermove = stage.onpointerup = stage.onpointercancel = null;
      // limpiar controles al cambiar de elemento
      var cleanup = function () { ctl.bar.remove(); big.remove(); };
      back.addEventListener('tk-media-cleanup', cleanup, { once: true });
    }

    var origShow = show;
    show = function (i) {
      if (cancelZoom) cancelZoom();
      back.dispatchEvent(new Event('tk-media-cleanup'));
      origShow(i);
    };
    prevBtn.addEventListener('click', function () { show(index - 1); });
    nextBtn.addEventListener('click', function () { show(index + 1); });
    function onKey(ev) {
      if (ev.key === 'Escape') close();
      if (ev.key === 'ArrowRight' && index < items.length - 1) show(index + 1);
      if (ev.key === 'ArrowLeft' && index > 0) show(index - 1);
      if (ev.key === ' ' && video) { ev.preventDefault(); if (video.paused) video.play(); else video.pause(); }
      wake();
    }
    document.addEventListener('keydown', onKey);
    show(index);
    return { close: close, show: show };
  }

  function openImage(opts) { return open(opts); }
  function openVideo(opts) { return open(opts); }

  window.ThowiMedia = { open: open, openImage: openImage, openVideo: openVideo,
    mountVideo: mountVideo, kindFor: kindFor };
})();
