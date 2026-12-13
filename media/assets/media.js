/* ThowiMedia: visualizador de imágenes y reproductor de video del
   kit, sin librerías y en UN solo archivo (incluye su CSS): cópialo
   a cualquier proyecto y úsalo. Sirve para archivos propios o de CDN:
   solo necesita la URL.

   <script src="media.js"></script>
   ThowiMedia.openImage({ src: url, title: 'foto.png' });
   ThowiMedia.openVideo({ src: url, title: 'clip.mp4', poster: url2 });
   ThowiMedia.mountVideo(el, { src: url, title: 'clip.mp4' }); // incrustado
   ThowiMedia.kindFor('foto.PNG') -> 'image' | 'video' | null

   Imagen: zoom con rueda/botones, arrastrar para mover, girar,
   pantalla completa y descargar. Video: controles propios (play,
   barra con buffer, volumen, velocidad, PiP, pantalla completa),
   espacio pausa, flechas adelantan/atrasan 5 s. Esc cierra. */
(function () {
  'use strict';

  var CSS = [
    '.tk-media-back{position:fixed;inset:0;background:rgba(0,0,0,.78);backdrop-filter:blur(4px);z-index:1210;display:flex;align-items:center;justify-content:center;padding:18px}',
    '.tk-media-back.max{padding:0}',
    '.tk-media-win.max{width:100%;height:100dvh;max-height:none;border:0;border-radius:0}',
    '.tk-media-body{display:flex;flex-direction:column;flex:1;min-height:0}',
    '.tk-media-win.max .tk-img-stage{flex:1}',
    '.tk-media-win.max .tk-img-stage img{max-height:100%}',
    '.tk-media-win.max .tk-video{flex:1;display:flex;align-items:center}',
    '.tk-media-win.max .tk-video video{max-height:calc(100dvh - 118px)}',
    '.tk-media-win{width:min(1060px,100%);max-height:92vh;display:flex;flex-direction:column;background:#0b0b0d;border:1px solid #34343b;border-radius:16px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.65);color:#f5f5f7}',
    '.tk-media-head{display:flex;align-items:center;gap:10px;padding:10px 14px;background:#131316;border-bottom:1px solid #232328;font-size:14px}',
    '.tk-media-title{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.tk-media-meta{color:#a1a1a6;font-size:12.5px;white-space:nowrap}',
    '.tk-media-btn{margin-left:auto;background:#1d1d20;color:#f5f5f7;border:1px solid #34343b;border-radius:9px;padding:6px 11px;cursor:pointer;font-size:13px;text-decoration:none}',
    '.tk-media-btn:hover{border-color:#2997ff}',
    '.tk-media-btn+.tk-media-btn{margin-left:0}',
    '.tk-img-stage{position:relative;overflow:hidden;background:#000;min-height:300px;display:flex;align-items:center;justify-content:center;cursor:grab;touch-action:none}',
    '.tk-img-stage:active{cursor:grabbing}',
    '.tk-img-stage img{max-width:100%;max-height:76vh;user-select:none;-webkit-user-drag:none;transition:transform .12s ease}',
    '.tk-video{position:relative;background:#000;line-height:0}',
    '.tk-video video{width:100%;max-height:76vh;display:block}',
    '.tk-video-big{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.25);cursor:pointer;border:0}',
    '.tk-video-big span{width:74px;height:74px;border-radius:50%;background:rgba(0,113,227,.92);color:#fff;display:flex;align-items:center;justify-content:center;font-size:30px;padding-left:5px}',
    '.tk-video-bar{display:flex;align-items:center;gap:10px;padding:10px 14px;background:#131316;line-height:1.4}',
    '.tk-video-btn{background:none;border:0;color:#f5f5f7;cursor:pointer;font-size:17px;padding:4px 6px}',
    '.tk-video-btn:hover{color:#2997ff}',
    '.tk-video-seek{flex:1;-webkit-appearance:none;appearance:none;height:6px;border-radius:99px;background:#34343b;outline:none;cursor:pointer}',
    '.tk-video-seek::-webkit-slider-thumb{-webkit-appearance:none;width:15px;height:15px;border-radius:50%;background:#2997ff;cursor:pointer}',
    '.tk-video-seek::-moz-range-thumb{width:15px;height:15px;border:0;border-radius:50%;background:#2997ff;cursor:pointer}',
    '.tk-video-time{color:#a1a1a6;font-size:12.5px;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.tk-video-vol{width:74px;-webkit-appearance:none;appearance:none;height:5px;border-radius:99px;background:#34343b;outline:none;cursor:pointer}',
    '.tk-video-vol::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;border-radius:50%;background:#f5f5f7;cursor:pointer}',
    '.tk-video-vol::-moz-range-thumb{width:12px;height:12px;border:0;border-radius:50%;background:#f5f5f7;cursor:pointer}',
    '.tk-video-speed{background:#1d1d20;color:#f5f5f7;border:1px solid #34343b;border-radius:8px;padding:4px 6px;font-size:12.5px;cursor:pointer}'
  ].join('\n');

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

  function openShell(title, meta) {
    injectCSS();
    var back = document.createElement('div');
    back.className = 'tk-media-back';
    back.innerHTML =
      '<div class="tk-media-win" role="dialog" aria-modal="true">' +
        '<div class="tk-media-head">' +
          '<span class="tk-media-title"></span><span class="tk-media-meta"></span>' +
        '</div><div class="tk-media-body"></div>' +
      '</div>';
    back.querySelector('.tk-media-title').textContent = title || '';
    back.querySelector('.tk-media-meta').textContent = meta || '';
    document.body.appendChild(back);
    var head = back.querySelector('.tk-media-head');
    function addBtn(label, title2, fn, href) {
      var b = document.createElement(href ? 'a' : 'button');
      b.className = 'tk-media-btn'; b.textContent = label; b.title = title2;
      if (href) { b.href = href; b.setAttribute('download', ''); }
      else { b.type = 'button'; b.addEventListener('click', fn); }
      head.appendChild(b);
      return b;
    }
    function close() {
      document.removeEventListener('keydown', onKey);
      back.remove();
    }
    addBtn('⛶', 'Extender a toda la pantalla', function () {
      back.classList.toggle('max');
      back.querySelector('.tk-media-win').classList.toggle('max');
    });
    function onKey(ev) { if (ev.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    back.addEventListener('mousedown', function (ev) { if (ev.target === back) close(); });
    return { back: back, head: head, body: back.querySelector('.tk-media-body'),
             meta: back.querySelector('.tk-media-meta'), addBtn: addBtn, close: close };
  }

  function openImage(opts) {
    opts = opts || {};
    var sh = openShell(opts.title || 'Imagen');
    sh.body.innerHTML = '<div class="tk-img-stage"><img alt=""></div>';
    var stage = sh.body.querySelector('.tk-img-stage');
    var img = stage.querySelector('img');
    img.alt = opts.title || '';
    img.src = opts.src;
    var scale = 1, rot = 0, tx = 0, ty = 0;
    function paint() {
      img.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ') rotate(' + rot + 'deg)';
      sh.meta.textContent = Math.round(scale * 100) + '%';
    }
    img.addEventListener('load', function () {
      sh.meta.textContent = img.naturalWidth + ' × ' + img.naturalHeight + ' · 100%';
    });
    img.addEventListener('error', function () {
      sh.meta.textContent = 'No se pudo cargar la imagen.';
    });
    function zoom(f) { scale = Math.min(8, Math.max(0.1, scale * f)); paint(); }
    sh.addBtn('−', 'Alejar', function () { zoom(1 / 1.25); });
    sh.addBtn('+', 'Acercar', function () { zoom(1.25); });
    sh.addBtn('⟳', 'Girar', function () { rot = (rot + 90) % 360; paint(); });
    if (opts.download !== false) sh.addBtn('⬇', 'Descargar', null, opts.src);
    sh.addBtn('✕', 'Cerrar', sh.close);
    stage.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      var f = Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.0016));
      var r = stage.getBoundingClientRect();
      var cx = ev.clientX - r.left - r.width / 2;
      var cy = ev.clientY - r.top - r.height / 2;
      var next = Math.min(8, Math.max(0.1, scale * f));
      var k = next / scale;
      tx = cx - (cx - tx) * k;
      ty = cy - (cy - ty) * k;
      scale = next;
      paint();
    }, { passive: false });
    stage.addEventListener('dblclick', function () {
      scale = scale > 1 ? 1 : 2; tx = ty = 0; paint();
    });
    var pointers = new Map();
    var drag = null, pinch = null;
    stage.addEventListener('pointerdown', function (ev) {
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      stage.setPointerCapture(ev.pointerId);
      if (pointers.size === 1) drag = { x: ev.clientX - tx, y: ev.clientY - ty };
      if (pointers.size === 2) {
        var pts = Array.from(pointers.values());
        pinch = { d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), scale: scale, tx: tx, ty: ty,
                  mx: (pts[0].x + pts[1].x) / 2, my: (pts[0].y + pts[1].y) / 2 };
        drag = null;
      }
    });
    stage.addEventListener('pointermove', function (ev) {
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
        paint();
      } else if (drag) {
        tx = ev.clientX - drag.x; ty = ev.clientY - drag.y; paint();
      }
    });
    function endPointer(ev) {
      pointers.delete(ev.pointerId);
      if (pointers.size < 2) pinch = null;
      if (pointers.size === 1) {
        var pt = Array.from(pointers.values())[0];
        drag = { x: pt.x - tx, y: pt.y - ty };
      } else drag = null;
    }
    stage.addEventListener('pointerup', endPointer);
    stage.addEventListener('pointercancel', endPointer);
    paint();
    return { close: sh.close };
  }

  function fmtTime(s) {
    if (!isFinite(s)) return '0:00';
    s = Math.max(0, Math.floor(s));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    var mm = h ? String(m).padStart(2, '0') : String(m);
    return (h ? h + ':' : '') + mm + ':' + String(ss).padStart(2, '0');
  }

  function mountVideo(el, opts) {
    opts = opts || {};
    injectCSS();
    el.innerHTML =
      '<div class="tk-video">' +
        '<video preload="metadata" playsinline' + (opts.poster ? ' poster="' + esc(opts.poster) + '"' : '') + '></video>' +
        '<button type="button" class="tk-video-big" aria-label="Reproducir"><span>▶</span></button>' +
      '</div>' +
      '<div class="tk-video-bar">' +
        '<button type="button" class="tk-video-btn play" aria-label="Reproducir o pausar">▶</button>' +
        '<span class="tk-video-time cur">0:00</span>' +
        '<input type="range" class="tk-video-seek" min="0" max="1000" value="0" aria-label="Posición">' +
        '<span class="tk-video-time dur">0:00</span>' +
        '<button type="button" class="tk-video-btn mute" aria-label="Silenciar">🔊</button>' +
        '<input type="range" class="tk-video-vol" min="0" max="100" value="100" aria-label="Volumen">' +
        '<select class="tk-video-speed" aria-label="Velocidad">' +
          '<option value="0.5">0.5×</option><option value="1" selected>1×</option>' +
          '<option value="1.5">1.5×</option><option value="2">2×</option></select>' +
        '<button type="button" class="tk-video-btn pip" aria-label="Miniatura flotante">🗔</button>' +
        '<button type="button" class="tk-video-btn full" aria-label="Pantalla completa">⛶</button>' +
      '</div>';
    var box = el.querySelector('.tk-video');
    var video = el.querySelector('video');
    var big = el.querySelector('.tk-video-big');
    var playBtn = el.querySelector('.play');
    var seek = el.querySelector('.tk-video-seek');
    var cur = el.querySelector('.cur'), dur = el.querySelector('.dur');
    var muteBtn = el.querySelector('.mute'), vol = el.querySelector('.tk-video-vol');
    video.src = opts.src;
    function toggle() { if (video.paused) video.play(); else video.pause(); }
    big.addEventListener('click', toggle);
    video.addEventListener('click', toggle);
    playBtn.addEventListener('click', toggle);
    video.addEventListener('play', function () { big.style.display = 'none'; playBtn.textContent = '⏸'; });
    video.addEventListener('pause', function () { big.style.display = 'flex'; playBtn.textContent = '▶'; });
    video.addEventListener('loadedmetadata', function () { dur.textContent = fmtTime(video.duration); });
    video.addEventListener('error', function () { dur.textContent = 'sin soporte'; }, true);
    var seeking = false;
    video.addEventListener('timeupdate', function () {
      cur.textContent = fmtTime(video.currentTime);
      if (!seeking && video.duration) {
        var p = video.currentTime / video.duration * 100;
        seek.value = Math.round(p * 10);
        seek.style.background = 'linear-gradient(90deg,#2997ff ' + p + '%,#34343b ' + p + '%)';
      }
    });
    seek.addEventListener('input', function () {
      seeking = true;
      if (video.duration) cur.textContent = fmtTime(seek.value / 1000 * video.duration);
    });
    seek.addEventListener('change', function () {
      if (video.duration) video.currentTime = seek.value / 1000 * video.duration;
      seeking = false;
    });
    muteBtn.addEventListener('click', function () {
      video.muted = !video.muted;
      muteBtn.textContent = video.muted ? '🔇' : '🔊';
    });
    vol.addEventListener('input', function () {
      video.volume = vol.value / 100;
      video.muted = video.volume === 0;
      muteBtn.textContent = video.muted ? '🔇' : '🔊';
    });
    el.querySelector('.tk-video-speed').addEventListener('change', function (ev) {
      video.playbackRate = parseFloat(ev.target.value);
    });
    el.querySelector('.pip').addEventListener('click', function () {
      if (document.pictureInPictureElement) document.exitPictureInPicture();
      else if (video.requestPictureInPicture) video.requestPictureInPicture();
    });
    el.querySelector('.full').addEventListener('click', function () {
      if (box.requestFullscreen) box.requestFullscreen();
    });
    el.tabIndex = 0;
    el.addEventListener('keydown', function (ev) {
      if (ev.key === ' ') { ev.preventDefault(); toggle(); }
      if (ev.key === 'ArrowRight') video.currentTime += 5;
      if (ev.key === 'ArrowLeft') video.currentTime -= 5;
    });
    if (opts.autoplay) video.play().catch(function () {});
    return { video: video, toggle: toggle };
  }

  function openVideo(opts) {
    opts = opts || {};
    var sh = openShell(opts.title || 'Video');
    if (opts.download !== false) sh.addBtn('⬇', 'Descargar', null, opts.src);
    sh.addBtn('✕', 'Cerrar', sh.close);
    var player = mountVideo(sh.body, opts);
    return { close: sh.close, video: player.video };
  }

  function open(opts) {
    var kind = kindFor(opts && (opts.filename || opts.src || opts.title));
    if (kind === 'image') return openImage(opts);
    if (kind === 'video') return openVideo(opts);
    return null;
  }

  window.ThowiMedia = { openImage: openImage, openVideo: openVideo,
    mountVideo: mountVideo, open: open, kindFor: kindFor };
})();
