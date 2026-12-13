/* ThowiRich — editor de bloques estilo WordPress (Gutenberg).
   Un solo archivo autocontenido: CSS e iconos incluidos.
   Conceptos WP: insertador de bloques con buscador y categorías,
   barra de herramientas del bloque seleccionado, ajustes de
   Bloque/Documento, vista de lista, deshacer/rehacer, slash (/),
   + entre bloques, transformar, duplicar, mover y eliminar.
   ThowiRich.mount(el, { html, documentHTML }) -> { html(), setHTML() }
   ThowiRich.openWindow({ title, html, onSave }) */
(function () {
  'use strict';
  var CSS = [
    '.tk-rich{border-radius:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#f5f5f7;display:flex;flex-direction:column;min-height:0;background:#000;border:1px solid #2e2e33;border-radius:2px;overflow:hidden}',
    '.tk-rich-top{display:flex;align-items:center;gap:2px;background:#131316;border-bottom:1px solid #2e2e33;padding:6px 10px;position:sticky;top:0;z-index:30}',
    '.tk-rich-tbtn{background:none;border:0;color:#f5f5f7;width:36px;height:36px;border-radius:2px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}',
    '.tk-rich-tbtn:hover{color:#2997ff}',
    '.tk-rich-tbtn.on{background:#1d1d20;color:#f5f5f7}',
    '.tk-rich-tbtn[data-top="inserter"]{background:#0071e3;color:#fff;border-radius:2px}',
    '.tk-rich-tbtn[data-top="inserter"]:hover{background:#0071e3;color:#fff}',
    '.tk-rich-tbtn:disabled{opacity:.3;cursor:default}',
    '.tk-rich-top .sp{flex:1}',
    '.tk-rich-main{display:flex;align-items:stretch;min-height:0;background:#000}',
    '.tk-rich-inserter{width:350px;flex:none;background:#131316;border-right:1px solid #2e2e33;padding:16px;position:sticky;top:49px;max-height:calc(100vh - 140px);overflow:auto}',
    '.tk-rich-inserter h4{margin:20px 0 10px;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#a1a1a6}',
    '.tk-rich-search{width:100%;background:#131316;border:1px solid #3a3a40;border-radius:2px;color:#f5f5f7;padding:9px 12px;outline:none;font-size:14px}',
    '.tk-rich-search:focus{border-color:#2997ff;box-shadow:0 0 0 1px #2997ff}',
    '.tk-rich-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}',
    '.tk-rich-item{background:#131316;border:1px solid #2e2e33;border-radius:2px;color:#f5f5f7;padding:16px 4px 12px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:9px;font-size:12px;text-align:center}',
    '.tk-rich-item:hover{border-color:#2997ff;color:#2997ff}',
    '.tk-rich-item svg{color:#f5f5f7}',
    '.tk-rich-item:hover svg{color:#2997ff}',
    '.tk-rich-canvas{flex:1;min-width:0;background:#000;padding:56px 24px 80px;font-family:Georgia,"Noto Serif",serif}',
    '.tk-rich-blocks{max-width:840px;margin:28px auto 0}',
    '.tk-rich-block{position:relative;border:1px solid transparent;padding:2px 0;margin:0}',
    '.tk-rich-block:hover{border-color:#2e2e33}',
    '.tk-rich-block.sel{border-color:#2997ff;box-shadow:0 0 0 1px #2997ff}',
    '.tk-rich-blockbar{position:absolute;left:-1px;top:-43px;z-index:25;display:none;align-items:center;gap:1px;background:#131316;border:1px solid #3a3a40;border-radius:2px;padding:2px;box-shadow:0 2px 6px rgba(0,0,0,.15)}',
    '.tk-rich-block.sel>.tk-rich-blockbar{display:flex}',
    '.tk-rich-bbtn{background:none;border:0;color:#f5f5f7;min-width:34px;height:34px;border-radius:2px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0 7px;font-size:14px}',
    '.tk-rich-bbtn:hover{color:#2997ff}',
    '.tk-rich-bsep{width:1px;height:22px;background:#2e2e33;margin:0 3px}',
    '.tk-rich [contenteditable]{outline:none;min-height:1.4em}',
    '.tk-rich h1{font-size:40px;font-weight:700;line-height:1.15;margin:14px 0;color:#f5f5f7}',
    '.tk-rich h2{font-size:32px;font-weight:700;line-height:1.2;margin:14px 0;color:#f5f5f7}',
    '.tk-rich h3{font-size:24px;font-weight:700;line-height:1.25;margin:12px 0;color:#f5f5f7}',
    '.tk-rich h4{font-size:19px;font-weight:700;margin:10px 0;color:#f5f5f7}',
    '.tk-rich p{font-size:17px;line-height:1.7;margin:10px 0;color:#f5f5f7}',
    '.tk-rich blockquote{border-left:3px solid #1e1e1e;margin:16px 0;padding:4px 0 4px 20px;color:#f5f5f7;font-size:19px;line-height:1.65}',
    '.tk-rich ul,.tk-rich ol{margin:10px 0;padding-left:30px;line-height:1.7;font-size:17px;color:#f5f5f7}',
    '.tk-rich figure{margin:16px 0;text-align:center}',
    '.tk-rich figure img,.tk-rich figure video{max-width:100%;display:block;margin:0 auto}',
    '.tk-rich figcaption{color:#a1a1a6;font-size:13px;margin-top:9px}',
    '.tk-rich hr{border:0;border-top:2px solid #2e2e33;margin:28px auto;max-width:200px}',
    '.tk-rich pre{background:#000;border:1px solid #2e2e33;padding:18px;overflow:auto;font-size:14px;line-height:1.6;color:#f5f5f7}',
    '.tk-rich table{width:100%;border-collapse:collapse;margin:16px 0}',
    '.tk-rich th,.tk-rich td{border:1px solid #2e2e33;padding:10px 13px;text-align:left;color:#f5f5f7}',
    '.tk-rich th{background:#000}',
    '.tk-rich .wp-block-columns{display:flex;gap:28px}',
    '.tk-rich .wp-block-column{flex:1;min-width:0}',
    '.tk-rich .wp-block-gallery{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}',
    '.tk-rich .wp-block-gallery img{width:100%;height:160px;object-fit:cover}',
    '.tk-rich .wp-block-button a{display:inline-block;background:#0071e3;color:#fff;border-radius:2px;padding:12px 30px;font-weight:600;text-decoration:none}',
    '.tk-rich .wp-block-spacer{height:48px;background:repeating-linear-gradient(45deg,#f0f0f0,#f0f0f0 8px,#e0e0e0 8px,#e0e0e0 16px)}',
    '.tk-rich-between{height:18px;margin:-5px 0;position:relative;z-index:2}',
    '.tk-rich-between button{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:26px;height:26px;border-radius:50%;border:0;background:#0071e3;color:#fff;font-size:17px;line-height:1;cursor:pointer;opacity:0;transition:opacity .15s}',
    '.tk-rich-between:hover button{opacity:1}',
    '.tk-rich-menu{position:absolute;z-index:60;background:#131316;border:1px solid #2e2e33;border-radius:2px;padding:6px;box-shadow:0 4px 16px rgba(0,0,0,.18);min-width:240px;color:#f5f5f7}',
    '.tk-rich-menu button{display:flex;width:100%;gap:11px;align-items:center;background:none;border:0;color:#f5f5f7;padding:9px 11px;border-radius:2px;cursor:pointer;font-size:14px;text-align:left}',
    '.tk-rich-menu button:hover{background:#000;color:#2997ff}',
    '.tk-rich-menu .hint{color:#a1a1a6;font-size:12px;margin-left:auto}',
    '.tk-rich-menu .danger{color:#ff6961}',
    '.tk-rich-settings{width:300px;flex:none;background:#131316;border-left:1px solid #2e2e33;position:sticky;top:49px;max-height:calc(100vh - 140px);overflow:auto}',
    '.tk-rich-tabs{display:flex;border-bottom:1px solid #2e2e33}',
    '.tk-rich-tabs button{flex:1;background:none;border:0;color:#a1a1a6;padding:14px 0;cursor:pointer;font-size:13.5px;font-weight:600;border-bottom:3px solid transparent}',
    '.tk-rich-tabs button.on{color:#f5f5f7;border-bottom-color:#2997ff}',
    '.tk-rich-panel{padding:18px;color:#f5f5f7}',
    '.tk-rich-panel h5{margin:0 0 6px;font-size:13px}',
    '.tk-rich-panel .desc{color:#a1a1a6;font-size:12.5px;line-height:1.55}',
    '.tk-rich-panel label{font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#a1a1a6;display:block;margin:18px 0 7px}',
    '.tk-rich-panel select,.tk-rich-panel input{width:100%;background:#131316;border:1px solid #3a3a40;border-radius:2px;color:#f5f5f7;padding:9px 11px;outline:none}',
    '.tk-rich-listview{width:300px;flex:none;background:#131316;border-right:1px solid #2e2e33;padding:12px;position:sticky;top:49px}',
    '.tk-rich-listview button{display:flex;gap:10px;align-items:center;width:100%;background:none;border:0;color:#f5f5f7;padding:9px 10px;border-radius:2px;cursor:pointer;font-size:14px;text-align:left}',
    '.tk-rich-listview button:hover{background:#000}',
    '.tk-rich-listview button.on{background:#0071e3;color:#fff}',
    '.tk-rich-crumbs{max-width:840px;margin:22px auto 0;color:#a1a1a6;font-size:12.5px;display:flex;gap:6px;align-items:center}',
    '.tk-rich-back{position:fixed;inset:0;z-index:1500;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:18px}',
    '.tk-rich-win{width:min(1200px,100%);max-height:94vh;display:flex;flex-direction:column;background:#131316;border-radius:2px;color:#f5f5f7;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}',
    '.tk-rich-win-head{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid #2e2e33}',
    '.tk-rich-win-title{font-weight:600;flex:1}',
    '.tk-rich-win-body{overflow:auto}',
    '.tk-rich-save{background:#0071e3;color:#fff;border:0;border-radius:2px;padding:9px 20px;font-weight:600;cursor:pointer}',
    '.tk-rich-close{background:none;border:0;color:#a1a1a6;cursor:pointer;padding:6px;font-size:18px}',
    '@media (max-width:1100px){.tk-rich-inserter,.tk-rich-settings,.tk-rich-listview{position:fixed;z-index:70;top:64px;bottom:12px;max-height:none;box-shadow:0 12px 40px rgba(0,0,0,.25)}.tk-rich-inserter,.tk-rich-listview{left:10px}.tk-rich-settings{right:10px}}'
  ].join('\n');
  function ensureCSS() {
    if (document.getElementById('tk-rich-css')) return;
    var style = document.createElement('style');
    style.id = 'tk-rich-css';
    style.textContent = CSS;
    document.head.appendChild(style);
  }
  function svg(path, size) {
    return '<svg width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }
  var I = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1" fill="currentColor"/><circle cx="3.5" cy="12" r="1" fill="currentColor"/><circle cx="3.5" cy="18" r="1" fill="currentColor"/>',
    settings: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
    p: '<path d="M6 4h7a4 4 0 0 1 0 8H6z"/><path d="M6 4v16"/>',
    heading: '<path d="M5 5v14M15 5v14M5 12h10"/><path d="m17 15 4-1v6"/>',
    image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="m21 15-5-5-9 9"/>',
    gallery: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
    ul: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
    quote: '<path d="M5 17c-1.5-1-2-2.4-2-4.5C3 8 5.5 5 9 4l.6 1.8C7.4 6.6 6.2 8 6 10h3v7H5zm10 0c-1.5-1-2-2.4-2-4.5C13 8 15.5 5 19 4l.6 1.8c-2.2.8-3.4 2.2-3.6 4.2h3v7h-4z" fill="currentColor" stroke="none"/>',
    code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
    table: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>',
    button: '<rect x="3" y="8" width="18" height="8" rx="4"/>',
    columns: '<rect x="3" y="4" width="8" height="16" rx="1"/><rect x="13" y="4" width="8" height="16" rx="1"/>',
    divider: '<path d="M4 12h16"/>',
    spacer: '<path d="M12 4v16M8 7l4-3 4 3M8 17l4 3 4-3"/>',
    video: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z" fill="currentColor"/>',
    audio: '<path d="M9 18V6l10-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    html: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13 4l-2 16"/>',
    link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7L12.5 18.5"/>',
    alignLeft: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
    alignCenter: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
    alignRight: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
    more: '<circle cx="12" cy="5" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="19" r="1.4" fill="currentColor"/>',
    drag: '<circle cx="9" cy="6" r="1.2" fill="currentColor"/><circle cx="15" cy="6" r="1.2" fill="currentColor"/><circle cx="9" cy="12" r="1.2" fill="currentColor"/><circle cx="15" cy="12" r="1.2" fill="currentColor"/><circle cx="9" cy="18" r="1.2" fill="currentColor"/><circle cx="15" cy="18" r="1.2" fill="currentColor"/>'
  };
  var BLOCKS = {
    paragraph: { label: 'Párrafo', icon: I.p, cat: 'Texto', desc: 'Empieza con el bloque básico de todo texto.', html: '<p>Escribe / para elegir un bloque</p>' },
    heading: { label: 'Encabezado', icon: I.heading, cat: 'Texto', desc: 'Introduce nuevas secciones y organiza el contenido.', html: '<h2>Encabezado</h2>' },
    list: { label: 'Lista', icon: I.ul, cat: 'Texto', desc: 'Crea una lista con viñetas o numerada.', html: '<ul><li>Elemento de lista</li><li>Elemento de lista</li></ul>' },
    quote: { label: 'Cita', icon: I.quote, cat: 'Texto', desc: 'Destaca una cita textual.', html: '<blockquote>Escribe la cita…</blockquote>' },
    code: { label: 'Código', icon: I.code, cat: 'Texto', desc: 'Muestra código conservando los espacios.', html: '<pre>// código</pre>' },
    table: { label: 'Tabla', icon: I.table, cat: 'Texto', desc: 'Crea una tabla con filas y columnas.', html: '<table><thead><tr><th>Encabezado</th><th>Encabezado</th></tr></thead><tbody><tr><td>Celda</td><td>Celda</td></tr><tr><td>Celda</td><td>Celda</td></tr></tbody></table>' },
    image: { label: 'Imagen', icon: I.image, cat: 'Medios', desc: 'Inserta una imagen.', html: '<figure><img src="https://picsum.photos/seed/thowikit/1200/640" alt=""><figcaption>Añade un pie de foto</figcaption></figure>' },
    gallery: { label: 'Galería', icon: I.gallery, cat: 'Medios', desc: 'Muestra varias imágenes en una galería.', html: '<figure class="wp-block-gallery"><img src="https://picsum.photos/seed/a/600/450" alt=""><img src="https://picsum.photos/seed/b/600/450" alt=""><img src="https://picsum.photos/seed/c/600/450" alt=""></figure>' },
    video: { label: 'Vídeo', icon: I.video, cat: 'Medios', desc: 'Incrusta un vídeo.', html: '<figure><video controls src="https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4"></video><figcaption>Añade un pie de foto</figcaption></figure>' },
    audio: { label: 'Audio', icon: I.audio, cat: 'Medios', desc: 'Incrusta un reproductor de audio.', html: '<figure><audio controls style="width:100%"></audio><figcaption>Añade un pie de foto</figcaption></figure>' },
    file: { label: 'Archivo', icon: I.file, cat: 'Medios', desc: 'Añade un enlace para descargar un archivo.', html: '<p><a href="#" download>Descargar archivo</a></p>' },
    buttons: { label: 'Botones', icon: I.button, cat: 'Diseño', desc: 'Añade un botón de llamada a la acción.', html: '<div class="wp-block-button"><a href="#">Botón</a></div>' },
    columns: { label: 'Columnas', icon: I.columns, cat: 'Diseño', desc: 'Muestra el contenido en varias columnas.', html: '<div class="wp-block-columns"><div class="wp-block-column"><p>Columna uno</p></div><div class="wp-block-column"><p>Columna dos</p></div></div>' },
    separator: { label: 'Separador', icon: I.divider, cat: 'Diseño', desc: 'Crea una separación entre ideas.', html: '<hr>' },
    spacer: { label: 'Espaciador', icon: I.spacer, cat: 'Diseño', desc: 'Añade un espacio en blanco.', html: '<div class="wp-block-spacer" aria-hidden="true"></div>' },
    html: { label: 'HTML personalizado', icon: I.html, cat: 'Diseño', desc: 'Añade código HTML propio.', html: '<div><p>HTML personalizado</p></div>' }
  };
  var CATS = ['Texto', 'Medios', 'Diseño'];
  function kindOf(node) {
    if (!node) return 'paragraph';
    var tag = node.tagName;
    if (tag === 'P') return 'paragraph';
    if (/^H[1-6]$/.test(tag)) return 'heading';
    if (tag === 'UL' || tag === 'OL') return 'list';
    if (tag === 'BLOCKQUOTE') return 'quote';
    if (tag === 'PRE') return 'code';
    if (tag === 'TABLE') return 'table';
    if (tag === 'HR') return 'separator';
    if (node.classList && node.classList.contains('wp-block-columns')) return 'columns';
    if (node.classList && node.classList.contains('wp-block-button')) return 'buttons';
    if (node.classList && node.classList.contains('wp-block-spacer')) return 'spacer';
    if (node.classList && node.classList.contains('wp-block-gallery')) return 'gallery';
    if (tag === 'FIGURE') {
      if (node.querySelector('video')) return 'video';
      if (node.querySelector('audio')) return 'audio';
      return 'image';
    }
    return 'html';
  }
  function mount(el, opts) {
    opts = opts || {};
    ensureCSS();
    el.classList.add('tk-rich');
    el.innerHTML =
      '<div class="tk-rich-top">' +
        '<button class="tk-rich-tbtn" type="button" data-top="inserter" title="Insertador de bloques" aria-label="Insertador de bloques">' + svg(I.plus) + '</button>' +
        '<button class="tk-rich-tbtn" type="button" data-top="undo" title="Deshacer" aria-label="Deshacer">' + svg(I.undo) + '</button>' +
        '<button class="tk-rich-tbtn" type="button" data-top="redo" title="Rehacer" aria-label="Rehacer">' + svg(I.redo) + '</button>' +
        '<button class="tk-rich-tbtn" type="button" data-top="listview" title="Vista de lista" aria-label="Vista de lista">' + svg(I.list) + '</button>' +
        '<span class="sp"></span>' +
        '<button class="tk-rich-tbtn on" type="button" data-top="settings" title="Ajustes" aria-label="Ajustes">' + svg(I.settings) + '</button>' +
      '</div>' +
      '<div class="tk-rich-main">' +
        '<aside class="tk-rich-inserter" hidden></aside>' +
        '<aside class="tk-rich-listview" hidden></aside>' +
        '<div class="tk-rich-canvas">' + (opts.titleHTML || '') + '<div class="tk-rich-blocks"></div>' +
        '<div class="tk-rich-crumbs"></div></div>' +
        '<aside class="tk-rich-settings"></aside>' +
      '</div>';
    var blocksEl = el.querySelector('.tk-rich-blocks');
    var inserterEl = el.querySelector('.tk-rich-inserter');
    var listEl = el.querySelector('.tk-rich-listview');
    var settingsEl = el.querySelector('.tk-rich-settings');
    var crumbsEl = el.querySelector('.tk-rich-crumbs');
    var selected = null;
    var settingsTab = 'bloque';
    var history = [], future = [];
    function snapshot() {
      history.push(getHTML());
      if (history.length > 60) history.shift();
      future = [];
      paintHistory();
    }
    function paintHistory() {
      el.querySelector('[data-top="undo"]').disabled = history.length < 2;
      el.querySelector('[data-top="redo"]').disabled = !future.length;
    }
    function betweenEl() {
      var d = document.createElement('div');
      d.className = 'tk-rich-between';
      d.innerHTML = '<button type="button" title="Añadir bloque" aria-label="Añadir bloque">+</button>';
      return d;
    }
    function blockBar(kind) {
      var bar = document.createElement('div');
      bar.className = 'tk-rich-blockbar';
      bar.setAttribute('contenteditable', 'false');
      var textKinds = ['paragraph', 'heading', 'list', 'quote'];
      bar.innerHTML =
        '<button class="tk-rich-bbtn" type="button" data-bar="transform" title="Transformar a" aria-label="Transformar a">' + svg(BLOCKS[kind].icon, 18) + '<span style="font-size:10px;margin-left:2px">▾</span></button>' +
        '<span class="tk-rich-bsep"></span>' +
        '<button class="tk-rich-bbtn" type="button" data-bar="up" title="Mover hacia arriba" aria-label="Mover hacia arriba">↑</button>' +
        '<button class="tk-rich-bbtn" type="button" data-bar="drag" title="Arrastrar" aria-label="Arrastrar">' + svg(I.drag, 16) + '</button>' +
        '<button class="tk-rich-bbtn" type="button" data-bar="down" title="Mover hacia abajo" aria-label="Mover hacia abajo">↓</button>' +
        '<span class="tk-rich-bsep"></span>' +
        (textKinds.indexOf(kind) >= 0
          ? '<button class="tk-rich-bbtn" type="button" data-bar="align-left" title="Alinear a la izquierda" aria-label="Alinear a la izquierda">' + svg(I.alignLeft, 18) + '</button>' +
            '<button class="tk-rich-bbtn" type="button" data-bar="align-center" title="Alinear al centro" aria-label="Alinear al centro">' + svg(I.alignCenter, 18) + '</button>' +
            '<button class="tk-rich-bbtn" type="button" data-bar="align-right" title="Alinear a la derecha" aria-label="Alinear a la derecha">' + svg(I.alignRight, 18) + '</button>' +
            '<span class="tk-rich-bsep"></span>' +
            '<button class="tk-rich-bbtn" type="button" data-bar="bold" title="Negrita" aria-label="Negrita"><strong>B</strong></button>' +
            '<button class="tk-rich-bbtn" type="button" data-bar="italic" title="Cursiva" aria-label="Cursiva"><em>I</em></button>' +
            '<button class="tk-rich-bbtn" type="button" data-bar="strike" title="Tachado" aria-label="Tachado"><span style="text-decoration:line-through;font-size:11px;font-weight:700">ABC</span></button>' +
            '<button class="tk-rich-bbtn" type="button" data-bar="link" title="Enlace" aria-label="Enlace">' + svg(I.link, 17) + '</button>' +
            '<span class="tk-rich-bsep"></span>'
          : '') +
        '<button class="tk-rich-bbtn" type="button" data-bar="more" title="Más opciones" aria-label="Más opciones">' + svg(I.more, 18) + '</button>';
      return bar;
    }
    function wrapBlock(node) {
      var wrap = document.createElement('div');
      wrap.className = 'tk-rich-block';
      wrap.dataset.kind = kindOf(node);
      wrap.appendChild(blockBar(wrap.dataset.kind));
      wrap.appendChild(node);
      var editableTags = ['P', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'PRE', 'UL', 'OL', 'TABLE'];
      if (editableTags.indexOf(node.tagName) >= 0) node.setAttribute('contenteditable', 'true');
      node.querySelectorAll('figcaption, .wp-block-column p, .wp-block-button a').forEach(function (n) {
        n.setAttribute('contenteditable', 'true');
      });
      var img = node.tagName === 'FIGURE' ? node.querySelector('img') : null;
      if (img && !node.classList.contains('wp-block-gallery')) {
        img.title = 'Clic para cambiar la imagen';
        img.style.cursor = 'pointer';
        img.addEventListener('click', function () { changeImage(img); });
      }
      return wrap;
    }
    function changeImage(img) {
      if (opts.onPickImage) {
        Promise.resolve(opts.onPickImage()).then(function (url) { if (url) { img.src = url; snapshot(); } });
        return;
      }
      var input = document.createElement('input');
      input.type = 'file'; input.accept = 'image/*';
      input.addEventListener('change', function () {
        var file = input.files && input.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () { img.src = reader.result; snapshot(); };
        reader.readAsDataURL(file);
      });
      input.click();
    }
    function setHTML(html, keepHistory) {
      var tmp = document.createElement('div');
      tmp.innerHTML = html && html.trim() ? html : BLOCKS.paragraph.html;
      blocksEl.innerHTML = '';
      Array.prototype.slice.call(tmp.children).forEach(function (node) {
        blocksEl.appendChild(betweenEl());
        blocksEl.appendChild(wrapBlock(node));
      });
      blocksEl.appendChild(betweenEl());
      selected = null;
      paintSettings(); paintCrumbs(); paintList();
      if (!keepHistory) snapshot();
    }
    function getHTML() {
      return Array.prototype.filter.call(blocksEl.children, function (n) {
        return n.classList.contains('tk-rich-block');
      }).map(function (wrap) {
        var clone = wrap.children[1].cloneNode(true);
        clone.removeAttribute('contenteditable');
        clone.querySelectorAll('[contenteditable]').forEach(function (n) { n.removeAttribute('contenteditable'); });
        clone.querySelectorAll('img').forEach(function (img) {
          img.removeAttribute('title'); img.removeAttribute('style');
        });
        return clone.outerHTML;
      }).join('\n');
    }
    function select(wrap) {
      blocksEl.querySelectorAll('.tk-rich-block.sel').forEach(function (n) { n.classList.remove('sel'); });
      selected = wrap;
      if (wrap) wrap.classList.add('sel');
      paintSettings(); paintCrumbs(); paintList();
    }
    function insertBlock(kind, beforeWrap) {
      var tmp = document.createElement('div');
      tmp.innerHTML = BLOCKS[kind].html;
      var wrap = wrapBlock(tmp.firstChild);
      if (beforeWrap) {
        blocksEl.insertBefore(betweenEl(), beforeWrap);
        blocksEl.insertBefore(wrap, beforeWrap.previousSibling);
      } else {
        blocksEl.appendChild(betweenEl());
        blocksEl.appendChild(wrap);
      }
      select(wrap);
      var editable = wrap.querySelector('[contenteditable]');
      if (editable) { editable.focus(); document.execCommand('selectAll', false, null); }
      wrap.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      snapshot();
      return wrap;
    }
    function closeMenu() {
      document.querySelectorAll('.tk-rich-menu').forEach(function (m) { m.remove(); });
      document.removeEventListener('mousedown', menuOutside);
    }
    function menuOutside(ev) { if (!ev.target.closest('.tk-rich-menu')) closeMenu(); }
    function menu(anchor, items, onPick) {
      closeMenu();
      var box = document.createElement('div');
      box.className = 'tk-rich-menu';
      box.innerHTML = items.map(function (it) {
        return '<button type="button" data-pick="' + it.key + '" class="' + (it.danger ? 'danger' : '') + '">' +
          (it.icon ? svg(it.icon, 18) : '') + it.label +
          (it.hint ? '<span class="hint">' + it.hint + '</span>' : '') + '</button>';
      }).join('');
      document.body.appendChild(box);
      var r = anchor.getBoundingClientRect();
      box.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 250)) + 'px';
      box.style.top = (r.bottom + window.scrollY + 6) + 'px';
      box.addEventListener('mousedown', function (ev) {
        var b = ev.target.closest('[data-pick]');
        if (!b) return;
        ev.preventDefault(); closeMenu(); onPick(b.dataset.pick);
      });
      setTimeout(function () { document.addEventListener('mousedown', menuOutside); }, 0);
    }
    function blockItems() {
      return Object.keys(BLOCKS).map(function (k) {
        return { key: k, label: BLOCKS[k].label, icon: BLOCKS[k].icon, hint: '/' + k };
      });
    }
    function transform(wrap, kind) {
      var text = wrap.children[1].textContent;
      var tmp = document.createElement('div');
      tmp.innerHTML = BLOCKS[kind].html;
      var node = tmp.firstChild;
      if (/^(P|H1|H2|H3|H4|BLOCKQUOTE)$/.test(node.tagName)) node.textContent = text;
      var fresh = wrapBlock(node);
      blocksEl.replaceChild(fresh, wrap);
      select(fresh);
      var editable = fresh.querySelector('[contenteditable]');
      if (editable) editable.focus();
      snapshot();
    }
    function removeBlock(wrap) {
      var prev = wrap.previousElementSibling;
      wrap.remove();
      if (prev && prev.classList.contains('tk-rich-between')) prev.remove();
      if (!blocksEl.querySelector('.tk-rich-block')) setHTML('');
      select(null); snapshot();
    }
    function paintInserter(filter) {
      var q = (filter || '').toLowerCase();
      inserterEl.innerHTML =
        '<input class="tk-rich-search" type="search" placeholder="Buscar" aria-label="Buscar bloques" value="' + (filter || '') + '">' +
        CATS.map(function (cat) {
          var items = Object.keys(BLOCKS).filter(function (k) {
            return BLOCKS[k].cat === cat && (!q || BLOCKS[k].label.toLowerCase().indexOf(q) >= 0);
          });
          if (!items.length) return '';
          return '<h4>' + cat + '</h4><div class="tk-rich-grid">' + items.map(function (k) {
            return '<button class="tk-rich-item" type="button" data-insert="' + k + '">' +
              svg(BLOCKS[k].icon, 24) + BLOCKS[k].label + '</button>';
          }).join('') + '</div>';
        }).join('');
      var search = inserterEl.querySelector('.tk-rich-search');
      search.addEventListener('input', function () {
        var value = search.value;
        paintInserter(value);
        var again = inserterEl.querySelector('.tk-rich-search');
        again.focus();
        again.setSelectionRange(value.length, value.length);
      });
    }
    function paintList() {
      if (listEl.hidden) return;
      var wraps = blocksEl.querySelectorAll('.tk-rich-block');
      listEl.innerHTML = '<h4 style="margin:4px 8px 10px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#a1a1a6">Vista de lista</h4>' +
        Array.prototype.map.call(wraps, function (wrap, i) {
          var b = BLOCKS[wrap.dataset.kind];
          return '<button type="button" data-list="' + i + '" class="' + (wrap === selected ? 'on' : '') + '">' +
            svg(b.icon, 18) + b.label + '</button>';
        }).join('');
    }
    function paintCrumbs() {
      crumbsEl.innerHTML = selected
        ? 'Documento <span>›</span> <strong style="color:#f5f5f7">' + BLOCKS[selected.dataset.kind].label + '</strong>'
        : 'Documento';
    }
    function paintSettings() {
      if (settingsEl.hidden) return;
      var kind = selected ? selected.dataset.kind : null;
      var node = selected ? selected.children[1] : null;
      var blockPanel = '';
      if (!selected) {
        blockPanel = '<p class="desc">Selecciona un bloque para ver sus ajustes.</p>';
      } else {
        blockPanel =
          '<h5>' + BLOCKS[kind].label + '</h5><p class="desc">' + BLOCKS[kind].desc + '</p>';
        if (kind === 'heading') {
          blockPanel += '<label>Nivel</label><select data-set="level">' +
            [1, 2, 3, 4].map(function (n) {
              return '<option value="' + n + '"' + (node.tagName === 'H' + n ? ' selected' : '') + '>H' + n + '</option>';
            }).join('') + '</select>';
        }
        if (kind === 'list') {
          blockPanel += '<label>Tipo de lista</label><select data-set="listtype">' +
            '<option value="UL"' + (node.tagName === 'UL' ? ' selected' : '') + '>Viñetas</option>' +
            '<option value="OL"' + (node.tagName === 'OL' ? ' selected' : '') + '>Numerada</option></select>';
        }
        if (['paragraph', 'heading', 'quote'].indexOf(kind) >= 0) {
          blockPanel += '<label>Alineación</label><select data-set="align">' +
            [['', 'Por defecto'], ['left', 'Izquierda'], ['center', 'Centro'], ['right', 'Derecha']].map(function (o) {
              return '<option value="' + o[0] + '"' + ((node.style.textAlign || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
            }).join('') + '</select>';
        }
        if (kind === 'spacer') {
          blockPanel += '<label>Altura (px)</label><input type="number" data-set="spacer" min="8" max="400" value="' +
            (parseInt(node.style.height, 10) || 48) + '">';
        }
        if (kind === 'image' || kind === 'video' || kind === 'gallery') {
          blockPanel += '<label>Texto alternativo</label><input data-set="alt" placeholder="Describe la imagen" value="' +
            ((node.querySelector('img') || {}).alt || '') + '">';
          blockPanel += '<button type="button" data-set-action="replace" style="margin-top:14px;width:100%;background:#1d1d20;color:#f5f5f7;border:1px solid #2e2e33;border-radius:2px;padding:9px;cursor:pointer">Reemplazar imagen</button>';
          blockPanel += '<button type="button" data-set-action="url" style="margin-top:8px;width:100%;background:none;color:#2997ff;border:1px solid #2e2e33;border-radius:2px;padding:9px;cursor:pointer">Insertar desde URL</button>';
        }
        blockPanel += '<label>Clase CSS adicional</label><input data-set="class" placeholder="mi-clase" value="' +
          (node.className || '').replace(/wp-block-[a-z]+/g, '').trim() + '">';
      }
      settingsEl.innerHTML =
        '<div class="tk-rich-tabs">' +
          '<button type="button" data-tab="documento" class="' + (settingsTab === 'documento' ? 'on' : '') + '">Documento</button>' +
          '<button type="button" data-tab="bloque" class="' + (settingsTab === 'bloque' ? 'on' : '') + '">Bloque</button>' +
        '</div><div class="tk-rich-panel">' +
        (settingsTab === 'documento'
          ? (opts.documentHTML || '<p class="desc">Ajustes del documento.</p>')
          : blockPanel) +
        '</div>';
    }
    settingsEl.addEventListener('click', function (ev) {
      var tab = ev.target.closest('[data-tab]');
      if (tab) { settingsTab = tab.dataset.tab; paintSettings(); return; }
      var act = ev.target.closest('[data-set-action]');
      if (!act || !selected) return;
      var img = selected.children[1].querySelector('img');
      if (!img) return;
      if (act.dataset.setAction === 'replace') changeImage(img);
      else if (act.dataset.setAction === 'url' && window.ThowiModal && ThowiModal.form) {
        ThowiModal.form({ title: 'Insertar desde URL', confirmText: 'Insertar',
          bodyHTML: '<label class="form-label" for="richImgUrl">URL de la imagen</label>' +
            '<input class="form-control" id="richImgUrl" name="url" type="url" required placeholder="https://ejemplo.com/foto.jpg">'
        }).then(function (v) { if (v && v.url) { img.src = v.url; snapshot(); } });
      }
    });
    settingsEl.addEventListener('change', function (ev) {
      var input = ev.target.closest('[data-set]');
      if (!input || !selected) return;
      var node = selected.children[1];
      if (input.dataset.set === 'level') {
        var fresh = document.createElement('h' + input.value);
        fresh.innerHTML = node.innerHTML;
        fresh.setAttribute('contenteditable', 'true');
        selected.replaceChild(fresh, node);
      } else if (input.dataset.set === 'listtype') {
        var list = document.createElement(input.value.toLowerCase());
        list.innerHTML = node.innerHTML;
        list.setAttribute('contenteditable', 'true');
        selected.replaceChild(list, node);
      } else if (input.dataset.set === 'align') {
        node.style.textAlign = input.value;
      } else if (input.dataset.set === 'spacer') {
        node.style.height = Math.max(8, Number(input.value) || 48) + 'px';
      } else if (input.dataset.set === 'alt') {
        var img = node.querySelector('img'); if (img) img.alt = input.value;
      } else if (input.dataset.set === 'class') {
        var base = (node.className || '').match(/wp-block-[a-z]+/g) || [];
        node.className = base.concat(input.value.trim() ? [input.value.trim()] : []).join(' ');
      }
      snapshot();
    });
    inserterEl.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-insert]');
      if (!b) return;
      var before = selected ? selected.nextElementSibling : null;
      insertBlock(b.dataset.insert, before && before.classList.contains('tk-rich-block') ? before : null);
    });
    listEl.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-list]');
      if (!b) return;
      var wrap = blocksEl.querySelectorAll('.tk-rich-block')[Number(b.dataset.list)];
      if (wrap) {
        select(wrap);
        wrap.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    });
    el.querySelector('.tk-rich-top').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-top]');
      if (!b || b.disabled) return;
      if (b.dataset.top === 'inserter') {
        inserterEl.hidden = !inserterEl.hidden;
        listEl.hidden = true;
        b.classList.toggle('on', !inserterEl.hidden);
        if (!inserterEl.hidden) paintInserter('');
      } else if (b.dataset.top === 'listview') {
        listEl.hidden = !listEl.hidden;
        inserterEl.hidden = true;
        b.classList.toggle('on', !listEl.hidden);
        paintList();
      } else if (b.dataset.top === 'settings') {
        settingsEl.hidden = !settingsEl.hidden;
        b.classList.toggle('on', !settingsEl.hidden);
        paintSettings();
      } else if (b.dataset.top === 'undo' && history.length > 1) {
        future.push(history.pop());
        setHTML(history[history.length - 1], true);
        paintHistory();
      } else if (b.dataset.top === 'redo' && future.length) {
        var next = future.pop();
        history.push(next);
        setHTML(next, true);
        paintHistory();
      }
    });
    blocksEl.addEventListener('click', function (ev) {
      var between = ev.target.closest('.tk-rich-between button');
      if (between) {
        var next = between.parentElement.nextElementSibling;
        menu(between, blockItems(), function (kind) {
          insertBlock(kind, next && next.classList.contains('tk-rich-block') ? next : null);
        });
        return;
      }
      var wrap = ev.target.closest('.tk-rich-block');
      if (wrap) select(wrap);
    });
    blocksEl.addEventListener('mousedown', function (ev) {
      var b = ev.target.closest('[data-bar]');
      if (!b) return;
      var wrap = b.closest('.tk-rich-block');
      select(wrap);
      var action = b.dataset.bar;
      if (action === 'bold' || action === 'italic' || action === 'strike') {
        ev.preventDefault();
        document.execCommand(action === 'strike' ? 'strikeThrough' : action, false, null);
        snapshot();
      } else if (action === 'link') {
        ev.preventDefault();
        var selection = window.getSelection();
        var range = selection && selection.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
        if (window.ThowiModal && ThowiModal.form) {
          ThowiModal.form({
            title: 'Insertar enlace', confirmText: 'Insertar',
            bodyHTML: '<label class="form-label" for="richUrl">URL</label>' +
              '<input class="form-control" id="richUrl" name="url" type="url" required placeholder="https://ejemplo.com">'
          }).then(function (v) {
            if (!v || !v.url) return;
            if (range) { selection.removeAllRanges(); selection.addRange(range); }
            document.execCommand('createLink', false, v.url);
            snapshot();
          });
        }
      } else if (action.indexOf('align-') === 0) {
        wrap.children[1].style.textAlign = action.slice(6);
        snapshot(); paintSettings();
      } else if (action === 'transform') {
        menu(b, blockItems(), function (kind) { transform(wrap, kind); });
      } else if (action === 'up' || action === 'down') {
        var sibling = action === 'up'
          ? wrap.previousElementSibling && wrap.previousElementSibling.previousElementSibling
          : wrap.nextElementSibling && wrap.nextElementSibling.nextElementSibling;
        if (sibling && sibling.classList.contains('tk-rich-block')) {
          if (action === 'up') blocksEl.insertBefore(wrap, sibling.previousElementSibling);
          else blocksEl.insertBefore(sibling, wrap.previousElementSibling);
          select(wrap); snapshot();
        }
      } else if (action === 'more') {
        menu(b, [
          { key: 'duplicate', label: 'Duplicar', hint: 'Ctrl+D' },
          { key: 'before', label: 'Insertar antes' },
          { key: 'after', label: 'Insertar después' },
          { key: 'remove', label: 'Eliminar', hint: 'Supr', danger: true }
        ], function (pick) {
          if (pick === 'duplicate') {
            var clone = wrapBlock(wrap.children[1].cloneNode(true));
            var after = wrap.nextElementSibling;
            blocksEl.insertBefore(betweenEl(), after);
            blocksEl.insertBefore(clone, after.previousSibling);
            select(clone); snapshot();
          } else if (pick === 'before') {
            insertBlock('paragraph', wrap);
          } else if (pick === 'after') {
            var next2 = wrap.nextElementSibling && wrap.nextElementSibling.nextElementSibling;
            insertBlock('paragraph', next2 && next2.classList.contains('tk-rich-block') ? next2 : null);
          } else if (pick === 'remove') {
            removeBlock(wrap);
          }
        });
      }
    });
    blocksEl.addEventListener('input', function (ev) {
      var node = ev.target.closest('.tk-rich-block > *');
      if (!node) return;
      if (node.tagName === 'P' && node.textContent.trim() === '/') {
        menu(node, blockItems(), function (kind) {
          transform(node.parentElement, kind);
        });
      }
    });
    blocksEl.addEventListener('focusout', function () { snapshot(); });
    blocksEl.addEventListener('keydown', function (ev) {
      var node = ev.target.closest('.tk-rich-block > *');
      if (!node) return;
      var wrap = node.parentElement;
      if (ev.key === 'Enter' && !ev.shiftKey && /^H[1-6]$/.test(node.tagName)) {
        ev.preventDefault();
        var next = wrap.nextElementSibling && wrap.nextElementSibling.nextElementSibling;
        insertBlock('paragraph', next && next.classList.contains('tk-rich-block') ? next : null);
      } else if (ev.key === 'Backspace' && node.textContent.trim() === '' &&
          blocksEl.querySelectorAll('.tk-rich-block').length > 1) {
        ev.preventDefault();
        var prev = wrap.previousElementSibling && wrap.previousElementSibling.previousElementSibling;
        removeBlock(wrap);
        if (prev) {
          select(prev);
          var editable = prev.querySelector('[contenteditable]');
          if (editable) editable.focus();
        }
      }
    });
    setHTML(opts.html || '');
    return { html: getHTML, setHTML: setHTML };
  }
  function openWindow(opts) {
    opts = opts || {};
    ensureCSS();
    var back = document.createElement('div');
    back.className = 'tk-rich-back';
    back.innerHTML =
      '<div class="tk-rich-win" role="dialog" aria-modal="true" aria-label="Editor de bloques">' +
        '<div class="tk-rich-win-head"><span class="tk-rich-win-title"></span>' +
        '<button class="tk-rich-save" type="button">Guardar</button>' +
        '<button class="tk-rich-close" type="button" aria-label="Cerrar">×</button></div>' +
        '<div class="tk-rich-win-body"><div class="tk-rich-host"></div></div>' +
      '</div>';
    back.querySelector('.tk-rich-win-title').textContent = opts.title || 'Editor de bloques';
    document.body.appendChild(back);
    var editor = mount(back.querySelector('.tk-rich-host'), opts);
    function close() {
      back.remove();
      document.removeEventListener('keydown', onKey);
      if (opts.onClose) opts.onClose();
    }
    function onKey(ev) { if (ev.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    back.querySelector('.tk-rich-close').addEventListener('click', close);
    back.addEventListener('click', function (ev) { if (ev.target === back) close(); });
    back.querySelector('.tk-rich-save').addEventListener('click', function () {
      if (opts.onSave) opts.onSave(editor.html());
      close();
    });
    return { close: close, editor: editor };
  }
  window.ThowiRich = { mount: mount, openWindow: openWindow };
})();
