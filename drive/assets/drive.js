/* ThowiDrive: explorador de archivos tipo Google Drive en el estilo
   del kit, sin librerías y en UN solo archivo (incluye su CSS).
   Pensado para nubes privadas: tú conectas tu API con callbacks.

   <script src="drive.js"></script>
   var drive = ThowiDrive.mount(el, {
     rootLabel: 'Mi unidad',
     list: function (path) { return fetch(...).then(r => r.json()); },
       // -> { items: [{name,path,dir,size,modified,editable}], used, quota }
     thumbUrl: function (file) { return urlDeDescarga; }, // miniaturas
     onOpen: function (file, mediaItems) {},  // archivo (no carpeta)
     onDownload: function (file) {},          // o downloadUrl(file)
     onRename: function (file, newName) {},   // puede devolver promesa
     onCopy: function (file) {},
     onDelete: function (files) {},           // uno o varios
     onCreate: function (dir) {},             // botones Nuevo archivo/carpeta
     confirm: function (opts) { return Promise.resolve(true); }, // opcional
     promptName: function (title, value) { return Promise.resolve('x'); }
   });
   drive.refresh(); drive.path();

   Vista cuadrícula/lista, carpetas como tarjetas, miniaturas de
   imagen y video, selección con barra de acciones, menú ⋮ y clic
   derecho (Abrir, Descargar, Cambiar nombre, Crear una copia,
   Información, Eliminar), buscador y migas de pan. Lo que no
   conectes no aparece en el menú: solo funciones reales. */
(function () {
  'use strict';

  var CSS = [
    '.tk-drive{color:#f5f5f7;font-size:14.5px}',
    '.tk-drive-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px}',
    '.tk-drive-crumbs{display:flex;align-items:center;gap:4px;flex-wrap:wrap;font-size:15px}',
    '.tk-drive-crumbs button{background:none;border:0;color:#a1a1a6;cursor:pointer;padding:6px 8px;border-radius:8px;font:inherit}',
    '.tk-drive-crumbs button:hover{background:#1d1d20;color:#f5f5f7}',
    '.tk-drive-crumbs button.here{color:#f5f5f7;font-weight:700}',
    '.tk-drive-crumbs .sep{color:#636366}',
    '.tk-drive-search{margin-left:auto;background:#131316;border:1px solid #2e2e33;border-radius:99px;color:#f5f5f7;padding:9px 16px;min-width:210px;outline:none;font:inherit}',
    '.tk-drive-search:focus{border-color:#2997ff}',
    '.tk-drive-toggle{display:flex;border:1px solid #2e2e33;border-radius:99px;overflow:hidden}',
    '.tk-drive-toggle button{background:#131316;border:0;color:#a1a1a6;padding:8px 14px;cursor:pointer;display:flex}',
    '.tk-drive-toggle button.on{background:rgba(41,151,255,.22);color:#2997ff}',
    '.tk-drive-selbar{display:flex;align-items:center;gap:8px;background:#1d1d20;border:1px solid #2e2e33;border-radius:99px;padding:7px 14px;margin-bottom:14px}',
    '.tk-drive-selbar b{margin-right:6px}',
    '.tk-drive-act{background:none;border:0;color:#f5f5f7;cursor:pointer;padding:7px;border-radius:50%;display:inline-flex}',
    '.tk-drive-act:hover{background:rgba(255,255,255,.12)}',
    '.tk-drive-act:disabled{opacity:.32;cursor:not-allowed}',
    '.tk-drive h3{font-size:15px;margin:18px 0 10px;color:#f5f5f7}',
    '.tk-drive-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:14px}',
    '.tk-drive-folders{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:14px}',
    '.tk-drive-folder{display:flex;align-items:center;gap:11px;background:#131316;border:1px solid #232328;border-radius:14px;padding:15px 16px;cursor:pointer;user-select:none}',
    '.tk-drive-folder:hover{background:#1a1a1e}',
    '.tk-drive-folder.sel,.tk-drive-card.sel{background:rgba(41,151,255,.16);border-color:rgba(41,151,255,.55)}',
    '.tk-drive-folder .nm{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1}',
    '.tk-drive-card{background:#131316;border:1px solid #232328;border-radius:16px;overflow:hidden;cursor:pointer;user-select:none}',
    '.tk-drive-card:hover{background:#1a1a1e}',
    '.tk-drive-card-head{display:flex;align-items:center;gap:9px;padding:12px 14px}',
    '.tk-drive-card-head .nm{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1}',
    '.tk-drive-thumb{height:138px;margin:0 10px;border-radius:10px;background:#0b0b0d;display:flex;align-items:center;justify-content:center;overflow:hidden;color:#636366}',
    '.tk-drive-thumb img,.tk-drive-thumb video{width:100%;height:100%;object-fit:cover}',
    '.tk-drive-card-foot{padding:11px 14px;color:#a1a1a6;font-size:13px;display:flex;gap:8px;justify-content:space-between}',
    '.tk-drive-dots{background:none;border:0;color:#a1a1a6;cursor:pointer;padding:5px;border-radius:50%;display:inline-flex;flex:none}',
    '.tk-drive-dots:hover{background:rgba(255,255,255,.12);color:#f5f5f7}',
    '.tk-drive-list{width:100%;border-collapse:collapse}',
    '.tk-drive-list th{text-align:left;color:#a1a1a6;font-size:13px;padding:9px 12px;border-bottom:1px solid #232328}',
    '.tk-drive-list td{padding:11px 12px;border-bottom:1px solid #1b1b1f;vertical-align:middle}',
    '.tk-drive-list tr{cursor:pointer}',
    '.tk-drive-list tr:hover td{background:#16161a}',
    '.tk-drive-list tr.sel td{background:rgba(41,151,255,.14)}',
    '.tk-drive-empty{color:#a1a1a6;text-align:center;padding:44px 16px;border:1px dashed #2e2e33;border-radius:16px}',
    '.tk-drive-menu{position:fixed;z-index:1300;background:#1d1d20;border:1px solid #34343b;border-radius:14px;padding:7px;min-width:250px;box-shadow:0 22px 55px rgba(0,0,0,.6)}',
    '.tk-drive-menu button{display:flex;align-items:center;gap:12px;width:100%;background:none;border:0;color:#f5f5f7;padding:10px 12px;border-radius:9px;cursor:pointer;font:inherit;text-align:left}',
    '.tk-drive-menu button:hover{background:rgba(255,255,255,.09)}',
    '.tk-drive-menu button.danger{color:#ff6961}',
    '.tk-drive-menu button:disabled{opacity:.35;cursor:not-allowed}',
    '.tk-drive-menu hr{border:0;border-top:1px solid #2e2e33;margin:6px 4px}',
    '.tk-drive-menu .hint{margin-left:auto;color:#636366;font-size:12px}',
    '.tk-drive-quota{display:flex;align-items:center;gap:12px;margin-top:16px;color:#a1a1a6;font-size:13px}',
    '.tk-drive-meter{flex:1;height:7px;border-radius:99px;background:#232328;overflow:hidden}',
    '.tk-drive-meter div{height:100%;background:#2997ff;border-radius:99px}',
    '.tk-drive{position:relative}',
    '.tk-drive-drop{position:absolute;inset:0;z-index:5;display:none;align-items:center;justify-content:center;background:rgba(0,113,227,.14);border:2px dashed #2997ff;border-radius:16px;color:#f5f5f7;font-size:18px;font-weight:700;pointer-events:none}',
    '.tk-drive.dragging .tk-drive-drop{display:flex}',
    '.tk-drive-progress{position:fixed;right:22px;bottom:22px;z-index:1400;display:flex;align-items:center;gap:14px;background:#1d1d20;border:1px solid #34343b;border-radius:16px;padding:14px 18px;box-shadow:0 22px 55px rgba(0,0,0,.6);color:#f5f5f7;font-size:14px}',
    '.tk-drive-ring{transform:rotate(-90deg)}',
    '.tk-drive-ring .bg{stroke:#34343b}',
    '.tk-drive-ring .fg{stroke:#2997ff;stroke-linecap:round;transition:stroke-dashoffset .25s}',
    '.tk-photos-date{font-size:14.5px;font-weight:600;margin:26px 0 10px;color:#f5f5f7}',
    '.tk-photos-row{display:flex;gap:4px;margin-bottom:4px}',
    '.tk-photos-item{position:relative;overflow:hidden;background:#131316;cursor:pointer;flex:none}',
    '.tk-photos-item img,.tk-photos-item video{width:100%;height:100%;object-fit:cover;display:block}',
    '.tk-photos-item:hover img,.tk-photos-item:hover video{filter:brightness(1.12)}',
    '.tk-photos-badge{position:absolute;right:8px;bottom:8px;display:flex;align-items:center;gap:5px;color:#fff;font-size:12.5px;font-weight:600;text-shadow:0 1px 4px rgba(0,0,0,.8)}',
    '.tk-photos-check{position:absolute;left:8px;top:8px;width:22px;height:22px;border-radius:50%;background:#2997ff;color:#fff;display:none;align-items:center;justify-content:center;font-size:13px;font-weight:700}',
    '.tk-photos-item.sel{outline:3px solid #2997ff;outline-offset:-3px}',
    '.tk-photos-item.sel .tk-photos-check{display:flex}'
  ].join('\n');

  function injectCSS() {
    if (document.getElementById('thowi-drive-css')) return;
    var s = document.createElement('style');
    s.id = 'thowi-drive-css'; s.textContent = CSS;
    document.head.appendChild(s);
  }
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function svg(paths, size, color) {
    return '<svg width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="' + (color || 'currentColor') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none">' + paths + '</svg>';
  }
  var I = {
    folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" fill="currentColor" stroke="none"/>',
    dots: '<circle cx="12" cy="5" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.6" fill="currentColor" stroke="none"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    rename: '<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    open: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4"/><path d="m15.4 6.5-6.8 4"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    list: '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    video: '<rect x="2" y="5" width="15" height="14" rx="2"/><path d="m17 10 5-3v10l-5-3"/>',
    code: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
    file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    newFile: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M12 18v-6"/><path d="M9 15h6"/>',
    newFolder: '<path d="M12 10v6"/><path d="M9 13h6"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    move: '<path d="M5 9l-3 3 3 3"/><path d="M9 5l3-3 3 3"/><path d="M15 19l-3 3-3-3"/><path d="M19 9l3 3-3 3"/><path d="M2 12h20"/><path d="M12 2v20"/>',
    archive: '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>'
  };
  var EXT_ICON = [
    [/^(png|jpg|jpeg|gif|webp|svg|avif|bmp|ico)$/, 'image', '#ff6961'],
    [/^(mp4|webm|mov|m4v|ogv)$/, 'video', '#ff6961'],
    [/^(mp3|wav|ogg|m4a|flac)$/, 'music', '#bf5af2'],
    [/^(zip|rar|7z|tar|gz|xz)$/, 'archive', '#ff9f0a'],
    [/^(js|ts|go|py|php|html|css|json|sh|sql|md|yml|yaml|toml|ini|env|xml)$/, 'code', '#2997ff'],
    [/^pdf$/, 'file', '#ff6961']
  ];
  function fileIcon(name, size) {
    var ext = String(name || '').split('.').pop().toLowerCase();
    for (var i = 0; i < EXT_ICON.length; i++)
      if (EXT_ICON[i][0].test(ext)) return svg(I[EXT_ICON[i][1]], size || 20, EXT_ICON[i][2]);
    return svg(I.file, size || 20, '#a1a1a6');
  }
  function fmtSize(b) {
    if (!b) return '0 B';
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
    if (b < 1073741824) return (b / 1048576).toFixed(1) + ' MB';
    return (b / 1073741824).toFixed(2) + ' GB';
  }
  function fmtDate(v) {
    if (!v) return '';
    var d = new Date(v);
    return isNaN(d) ? '' : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function mount(el, opts) {
    opts = opts || {};
    injectCSS();
    var path = opts.path || '';
    var items = [], used = 0, quota = 0;
    var selected = new Set();
    var view = opts.view || 'grid';
    if (!opts.view) { try { view = localStorage.getItem('thowi-drive-view') || 'grid'; } catch (e) {} }
    var query = '';
    var lastClicked = null;

    el.innerHTML = '<div class="tk-drive">' +
      '<div class="tk-drive-bar">' +
        '<nav class="tk-drive-crumbs" aria-label="Ruta"></nav>' +
        '<input class="tk-drive-search" type="search" placeholder="Buscar en esta carpeta…" aria-label="Buscar">' +
        '<span class="tk-drive-toggle" role="group" aria-label="Vista">' +
          '<button type="button" data-view="list" title="Lista">' + svg(I.list, 18) + '</button>' +
          '<button type="button" data-view="grid" title="Cuadrícula">' + svg(I.grid, 18) + '</button>' +
          
        '</span>' +
      '</div>' +
      '<div class="tk-drive-sel"></div>' +
      '<div class="tk-drive-body"></div>' +
      '<div class="tk-drive-drop">Suelta para subir a esta carpeta</div>' +
      '<div class="tk-drive-quota" hidden><span class="tk-drive-meter"><div></div></span><span class="tk-drive-quota-text"></span></div>' +
    '</div>';
    var crumbsEl = el.querySelector('.tk-drive-crumbs');
    var bodyEl = el.querySelector('.tk-drive-body');
    var selEl = el.querySelector('.tk-drive-sel');
    var searchEl = el.querySelector('.tk-drive-search');
    if (opts.hideBar) el.querySelector('.tk-drive-bar').style.display = 'none';

    function mediaItems() {
      return items.filter(function (f) { return !f.dir && /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico|mp4|webm|mov|m4v|ogv)$/i.test(f.name); });
    }
    function confirmDlg(o) {
      if (opts.confirm) return opts.confirm(o);
      return Promise.resolve(true);
    }
    function refresh() {
      bodyEl.innerHTML = '<div class="tk-drive-empty">Cargando…</div>';
      return Promise.resolve(opts.list(path)).then(function (d) {
        items = (d && d.items) || [];
        used = (d && d.used) || 0; quota = (d && d.quota) || 0;
        selected.clear();
        render();
      });
    }
    function go(p) { path = p; query = ''; searchEl.value = ''; refresh(); }

    function render() {
      // migas
      var parts = path ? path.split('/') : [];
      var html = '<button type="button" data-go="" class="' + (parts.length ? '' : 'here') + '">' + esc(opts.rootLabel || 'Mi unidad') + '</button>';
      var acc = '';
      parts.forEach(function (part, i) {
        acc = acc ? acc + '/' + part : part;
        html += '<span class="sep">›</span><button type="button" data-go="' + esc(acc) + '" class="' + (i === parts.length - 1 ? 'here' : '') + '">' + esc(part) + '</button>';
      });
      crumbsEl.innerHTML = html;
      el.querySelectorAll('.tk-drive-toggle button').forEach(function (b) {
        b.classList.toggle('on', b.dataset.view === view);
      });
      renderSelBar();
      var visible = items.filter(function (f) {
        return !query || f.name.toLowerCase().indexOf(query) >= 0;
      });
      if (!visible.length) {
        bodyEl.innerHTML = '<div class="tk-drive-empty">' +
          (query ? 'Sin resultados para «' + esc(query) + '».' : 'Carpeta vacía. Sube algo o crea un archivo.') + '</div>';
      } else if (view === 'photos') renderPhotos(visible);
      else if (view === 'list') renderList(visible);
      else renderGrid(visible);
      var q = el.querySelector('.tk-drive-quota');
      if (quota > 0) {
        q.hidden = false;
        q.querySelector('.tk-drive-meter div').style.width = Math.min(100, used / quota * 100) + '%';
        q.querySelector('.tk-drive-quota-text').textContent = fmtSize(used) + ' de ' + fmtSize(quota);
      } else q.hidden = true;
    }

    function thumb(f) {
      var url = opts.thumbUrl ? opts.thumbUrl(f) : null;
      if (url && /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)$/i.test(f.name))
        return '<img loading="lazy" alt="" src="' + esc(url) + '">';
      if (url && /\.(mp4|webm|mov|m4v|ogv)$/i.test(f.name))
        return '<video preload="metadata" muted playsinline src="' + esc(url) + '#t=0.1"></video>';
      return fileIcon(f.name, 52);
    }
    function renderGrid(visible) {
      var folders = visible.filter(function (f) { return f.dir; });
      var files = visible.filter(function (f) { return !f.dir; });
      var html = '';
      if (folders.length) {
        html += '<h3>Carpetas</h3><div class="tk-drive-folders">' + folders.map(function (f) {
          return '<div class="tk-drive-folder' + (selected.has(f.path) ? ' sel' : '') + '" draggable="true" data-path="' + esc(f.path) + '" tabindex="0">' +
            svg(I.folder, 24, '#8e8e93') + '<span class="nm" title="' + esc(f.name) + '">' + esc(f.name) + '</span>' +
            '<button type="button" class="tk-drive-dots" data-menu="' + esc(f.path) + '" aria-label="Más acciones">' + svg(I.dots, 18) + '</button></div>';
        }).join('') + '</div>';
      }
      if (files.length) {
        html += '<h3>Archivos</h3><div class="tk-drive-grid">' + files.map(function (f) {
          return '<div class="tk-drive-card' + (selected.has(f.path) ? ' sel' : '') + '" draggable="true" data-path="' + esc(f.path) + '" tabindex="0">' +
            '<div class="tk-drive-card-head">' + fileIcon(f.name) +
              '<span class="nm" title="' + esc(f.name) + '">' + esc(f.name) + '</span>' +
              '<button type="button" class="tk-drive-dots" data-menu="' + esc(f.path) + '" aria-label="Más acciones">' + svg(I.dots, 18) + '</button></div>' +
            '<div class="tk-drive-thumb">' + thumb(f) + '</div>' +
            '<div class="tk-drive-card-foot"><span>' + esc(fmtDate(f.modified)) + '</span><span>' + fmtSize(f.size) + '</span></div>' +
          '</div>';
        }).join('') + '</div>';
      }
      bodyEl.innerHTML = html;
    }
    function renderList(visible) {
      bodyEl.innerHTML = '<table class="tk-drive-list"><thead><tr><th>Nombre</th><th>Modificado</th><th>Tamaño</th><th></th></tr></thead><tbody>' +
        visible.map(function (f) {
          return '<tr draggable="true" data-path="' + esc(f.path) + '" class="' + (selected.has(f.path) ? 'sel' : '') + '">' +
            '<td>' + (f.dir ? svg(I.folder, 20, '#8e8e93') : fileIcon(f.name)) +
            ' <strong>' + esc(f.name) + '</strong></td>' +
            '<td>' + esc(fmtDate(f.modified)) + '</td>' +
            '<td>' + (f.dir ? '—' : fmtSize(f.size)) + '</td>' +
            '<td style="text-align:right"><button type="button" class="tk-drive-dots" data-menu="' + esc(f.path) + '" aria-label="Más acciones">' + svg(I.dots, 18) + '</button></td></tr>';
        }).join('') + '</tbody></table>';
    }

    function renderPhotos(visible) {
      var media = visible.filter(function (f) {
        return !f.dir && /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico|mp4|webm|mov|m4v|ogv)$/i.test(f.name);
      }).sort(function (a, b) { return new Date(b.modified) - new Date(a.modified); });
      if (!media.length) {
        bodyEl.innerHTML = '<div class="tk-drive-empty">No hay fotos ni videos en esta carpeta.</div>';
        return;
      }
      var groups = [];
      media.forEach(function (f) {
        var d = f.modified ? new Date(f.modified) : new Date();
        var label = d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' })
          .replace('.', '') + (d.getFullYear() !== new Date().getFullYear() ? ' de ' + d.getFullYear() : '');
        var g = groups.find(function (x) { return x.label === label; });
        if (!g) { g = { label: label, items: [] }; groups.push(g); }
        g.items.push(f);
      });
      bodyEl.innerHTML = groups.map(function (g, gi) {
        return '<h3 class="tk-photos-date">' + esc(g.label) + '</h3>' +
          '<div class="tk-photos-group" data-group="' + gi + '"></div>';
      }).join('');
      groups.forEach(function (g, gi) {
        var box = bodyEl.querySelector('[data-group="' + gi + '"]');
        g.items.forEach(function (f) { f._ratio = /\.(mp4|webm|mov|m4v|ogv)$/i.test(f.name) ? 16 / 9 : 4 / 3; });
        function layout() {
          var width = box.clientWidth || bodyEl.clientWidth || 900;
          var targetH = width < 640 ? 160 : 260, gap = 4;
          var rows = [], row = [], rowW = 0;
          g.items.forEach(function (f) {
            var w = f._ratio * targetH;
            if (row.length && rowW + w + gap > width) { rows.push(row); row = []; rowW = 0; }
            row.push(f); rowW += w + gap;
          });
          if (row.length) rows.push(row);
          box.innerHTML = rows.map(function (r) {
            var sum = r.reduce(function (a, f) { return a + f._ratio; }, 0);
            var h = Math.min(targetH, (width - gap * (r.length - 1)) / sum);
            return '<div class="tk-photos-row">' + r.map(function (f) {
              var isVideo = /\.(mp4|webm|mov|m4v|ogv)$/i.test(f.name);
              var url = opts.thumbUrl ? opts.thumbUrl(f) : '';
              return '<div class="tk-photos-item' + (selected.has(f.path) ? ' sel' : '') + '" draggable="true" data-path="' + esc(f.path) + '" tabindex="0" title="' + esc(f.name) + '" style="width:' + Math.floor(f._ratio * h) + 'px;height:' + Math.floor(h) + 'px">' +
                (isVideo
                  ? '<video preload="metadata" muted playsinline src="' + esc(url) + '#t=0.1"></video>' +
                    '<span class="tk-photos-badge"><span class="dur"></span>' + svg('<circle cx="12" cy="12" r="10"/><path d="M10 8.5v7l6-3.5z" fill="currentColor" stroke="none"/>', 20) + '</span>'
                  : '<img loading="lazy" alt="' + esc(f.name) + '" src="' + esc(url) + '">') +
                '<span class="tk-photos-check">✓</span></div>';
            }).join('') + '</div>';
          }).join('');
          // ajustar proporción real y duración al cargar metadatos
          box.querySelectorAll('.tk-photos-item').forEach(function (node) {
            var f = byPath(node.dataset.path);
            var img = node.querySelector('img');
            if (img) img.addEventListener('load', function () {
              if (img.naturalWidth && Math.abs(f._ratio - img.naturalWidth / img.naturalHeight) > 0.05) {
                f._ratio = img.naturalWidth / img.naturalHeight;
                layout();
              }
            });
            var vid = node.querySelector('video');
            if (vid) vid.addEventListener('loadedmetadata', function () {
              if (vid.videoWidth) f._ratio = vid.videoWidth / vid.videoHeight;
              var dur = node.querySelector('.dur');
              if (dur && vid.duration) {
                var m = Math.floor(vid.duration / 60), sec = Math.floor(vid.duration % 60);
                dur.textContent = m + ':' + String(sec).padStart(2, '0');
              }
            });
          });
        }
        layout();
      });
    }
    function showProgress(label) {
      var card = document.createElement('div');
      card.className = 'tk-drive-progress';
      card.innerHTML =
        '<svg class="tk-drive-ring" width="44" height="44" viewBox="0 0 44 44">' +
          '<circle class="bg" cx="22" cy="22" r="19" fill="none" stroke-width="4"/>' +
          '<circle class="fg" cx="22" cy="22" r="19" fill="none" stroke-width="4" stroke-dasharray="119.4" stroke-dashoffset="119.4"/>' +
        '</svg><span class="tk-drive-progress-text"></span>';
      document.body.appendChild(card);
      var fg = card.querySelector('.fg');
      var text = card.querySelector('.tk-drive-progress-text');
      function report(percent, doneLabel) {
        var pct = Math.max(0, Math.min(100, percent));
        fg.style.strokeDashoffset = String(119.4 * (1 - pct / 100));
        text.textContent = doneLabel || (label + ' ' + pct + '%');
      }
      report(0);
      return {
        report: report,
        done: function (doneLabel) {
          report(100, doneLabel || 'Listo');
          setTimeout(function () { card.remove(); }, 1600);
        },
        fail: function (msg) {
          text.textContent = msg || 'No se pudo completar.';
          setTimeout(function () { card.remove(); }, 3200);
        }
      };
    }
    function downloadZip(files) {
      if (!opts.onDownloadZip) return;
      var progress = showProgress('Comprimiendo ' + files.length + ' elementos…');
      Promise.resolve(opts.onDownloadZip(files, progress.report))
        .then(function () { progress.done('ZIP listo, descargando…'); })
        .catch(function (e) { progress.fail(e && e.message); });
    }
    function selectedFiles() {
      return items.filter(function (f) { return selected.has(f.path); });
    }
    function renderSelBar() {
      if (!selected.size) { selEl.innerHTML = ''; return; }
      var one = selected.size === 1 ? selectedFiles()[0] : null;
      selEl.innerHTML = '<div class="tk-drive-selbar">' +
        '<button type="button" class="tk-drive-act" data-sel="clear" title="Quitar selección">' + svg(I.x, 18) + '</button>' +
        '<b>' + selected.size + ' seleccionado' + (selected.size > 1 ? 's' : '') + '</b>' +
        '<button type="button" class="tk-drive-act" data-sel="share" title="Compartir no está disponible" disabled>' + svg(I.share, 19) + '</button>' +
        (one && !one.dir && (opts.onDownload || opts.downloadUrl)
          ? '<button type="button" class="tk-drive-act" data-sel="download" title="Descargar">' + svg(I.download, 19) + '</button>' : '') +
        (!one && opts.onDownloadZip
          ? '<button type="button" class="tk-drive-act" data-sel="zip" title="Descargar como ZIP">' + svg(I.archive, 19) + '</button>' : '') +
        (opts.onMove
          ? '<button type="button" class="tk-drive-act" data-sel="move" title="Mover a…">' + svg(I.move, 19) + '</button>' : '') +
        (one && opts.onRename
          ? '<button type="button" class="tk-drive-act" data-sel="rename" title="Cambiar nombre">' + svg(I.rename, 19) + '</button>' : '') +
        (opts.onDelete
          ? '<button type="button" class="tk-drive-act" data-sel="delete" title="Eliminar">' + svg(I.trash, 19) + '</button>' : '') +
      '</div>';
    }

    function openFile(f) {
      if (f.dir) { go(f.path); return; }
      if (opts.onOpen) opts.onOpen(f, mediaItems());
    }
    function download(f) {
      if (opts.onDownload) { opts.onDownload(f); return; }
      if (opts.downloadUrl) {
        var a = document.createElement('a');
        a.href = opts.downloadUrl(f); a.download = '';
        document.body.appendChild(a); a.click(); a.remove();
      }
    }
    function rename(f) {
      var ask = opts.promptName
        ? opts.promptName('Cambiar nombre', f.name)
        : Promise.resolve(null);
      Promise.resolve(ask).then(function (name) {
        if (!name || name === f.name) return;
        Promise.resolve(opts.onRename(f, name)).then(refresh);
      });
    }
    function removeFiles(files) {
      confirmDlg({
        title: files.length > 1 ? 'Eliminar ' + files.length + ' elementos' : 'Eliminar ' + files[0].name,
        message: 'Se eliminará' + (files.length > 1 ? 'n' : '') + ' de tu carpeta. No se puede deshacer.',
        danger: true, confirmText: 'Eliminar'
      }).then(function (ok) {
        if (!ok) return;
        Promise.resolve(opts.onDelete(files)).then(refresh);
      });
    }
    function info(f) {
      if (opts.onInfo) { opts.onInfo(f); return; }
      confirmDlg({ title: f.name, confirmText: 'Cerrar',
        message: (f.dir ? 'Carpeta' : 'Archivo · ' + fmtSize(f.size)) +
          (f.modified ? ' · Modificado el ' + fmtDate(f.modified) : '') + ' · ' + f.path });
    }

    var menuEl = null;
    function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
    document.addEventListener('click', function (ev) {
      if (menuEl && !menuEl.contains(ev.target)) closeMenu();
    });
    function openMenu(f, x, y) {
      closeMenu();
      menuEl = document.createElement('div');
      menuEl.className = 'tk-drive-menu';
      var sel = selectedFiles();
      var multi = sel.length > 1 && selected.has(f.path);
      var rows = [];
      if (multi) {
        if (opts.onDownloadZip) rows.push(['zip', I.archive, 'Descargar como ZIP', '']);
        if (opts.onMove) rows.push(['move', I.move, 'Mover a…', '']);
        rows.push(['share', I.share, 'Compartir', 'disabled']);
        if (opts.onDelete) { rows.push(['-', '', '', '']); rows.push(['delete', I.trash, 'Eliminar ' + sel.length + ' elementos', 'danger']); }
      } else {
      rows.push(['open', I.open, f.dir ? 'Abrir carpeta' : 'Abrir', '']);
      if (!f.dir && (opts.onDownload || opts.downloadUrl)) rows.push(['download', I.download, 'Descargar', '']);
      if (opts.onRename) rows.push(['rename', I.rename, 'Cambiar nombre', '']);
      if (opts.onCopy) rows.push(['copy', I.copy, 'Crear una copia', '']);
      rows.push(['share', I.share, 'Compartir', 'disabled']);
      rows.push(['info', I.info, f.dir ? 'Información de la carpeta' : 'Información del archivo', '']);
      if (opts.onMove) rows.push(['move', I.move, 'Mover a…', '']);
      if (opts.onDelete) { rows.push(['-', '', '', '']); rows.push(['delete', I.trash, 'Eliminar', 'danger']); }
      }
      menuEl.innerHTML = rows.map(function (r) {
        if (r[0] === '-') return '<hr>';
        return '<button type="button" data-act="' + r[0] + '" class="' + (r[3] === 'danger' ? 'danger' : '') + '"' +
          (r[3] === 'disabled' ? ' disabled title="Compartir no está disponible"' : '') + '>' +
          svg(r[1], 19) + esc(r[2]) +
          (r[0] === 'share' ? '<span class="hint">no disponible</span>' : '') + '</button>';
      }).join('');
      document.body.appendChild(menuEl);
      var w = 260, h = menuEl.offsetHeight;
      menuEl.style.left = Math.min(x, innerWidth - w - 12) + 'px';
      menuEl.style.top = Math.min(y, innerHeight - h - 12) + 'px';
      menuEl.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-act]');
        if (!b || b.disabled) return;
        closeMenu();
        if (b.dataset.act === 'open') openFile(f);
        if (b.dataset.act === 'download') download(f);
        if (b.dataset.act === 'rename') rename(f);
        if (b.dataset.act === 'copy') Promise.resolve(opts.onCopy(f)).then(refresh);
        if (b.dataset.act === 'info') info(f);
        if (b.dataset.act === 'delete') removeFiles(multi ? sel : [f]);
        if (b.dataset.act === 'zip') downloadZip(sel);
        if (b.dataset.act === 'move') Promise.resolve(opts.onMove(multi ? sel : [f])).then(refresh);
      });
    }

    function paintSelection() {
      bodyEl.querySelectorAll('[data-path]').forEach(function (node) {
        node.classList.toggle('sel', selected.has(node.dataset.path));
      });
      renderSelBar();
    }
    function openEmptyMenu(x, y) {
      closeMenu();
      var rows = [];
      if (opts.onUpload) rows.push(['upload', I.upload, 'Subir archivos']);
      if (opts.onCreateFile) rows.push(['newFile', I.newFile, 'Nuevo archivo']);
      if (opts.onCreateFolder) rows.push(['newFolder', I.newFolder, 'Nueva carpeta']);
      if (!rows.length) return;
      menuEl = document.createElement('div');
      menuEl.className = 'tk-drive-menu';
      menuEl.innerHTML = rows.map(function (r) {
        return '<button type="button" data-act="' + r[0] + '">' + svg(r[1], 19) + esc(r[2]) + '</button>';
      }).join('');
      document.body.appendChild(menuEl);
      menuEl.style.left = Math.min(x, innerWidth - 272) + 'px';
      menuEl.style.top = Math.min(y, innerHeight - menuEl.offsetHeight - 12) + 'px';
      menuEl.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-act]');
        if (!b) return;
        closeMenu();
        if (b.dataset.act === 'upload') pickFiles();
        if (b.dataset.act === 'newFile') opts.onCreateFile(path);
        if (b.dataset.act === 'newFolder') opts.onCreateFolder(path);
      });
    }
    function pickFiles() {
      var input = document.createElement('input');
      input.type = 'file'; input.multiple = true; input.hidden = true;
      document.body.appendChild(input);
      input.addEventListener('change', function () {
        var files = Array.from(input.files || []);
        input.remove();
        if (files.length) uploadFiles(files);
      });
      input.click();
    }
    function uploadFiles(files) {
      if (!opts.onUpload) return;
      Promise.resolve(opts.onUpload(files, path)).then(refresh);
    }
    var dragDepth = 0;
    el.addEventListener('dragenter', function (ev) {
      if (!opts.onUpload || !ev.dataTransfer || !Array.from(ev.dataTransfer.types || []).includes('Files')) return;
      ev.preventDefault(); dragDepth++;
      el.querySelector('.tk-drive').classList.add('dragging');
    });
    el.addEventListener('dragover', function (ev) { if (opts.onUpload) ev.preventDefault(); });
    el.addEventListener('dragleave', function () {
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) el.querySelector('.tk-drive').classList.remove('dragging');
    });
    el.addEventListener('drop', function (ev) {
      if (!opts.onUpload) return;
      ev.preventDefault(); dragDepth = 0;
      el.querySelector('.tk-drive').classList.remove('dragging');
      var files = Array.from((ev.dataTransfer && ev.dataTransfer.files) || []);
      if (files.length) uploadFiles(files);
    });
    function byPath(p) { return items.find(function (f) { return f.path === p; }); }
    bodyEl.addEventListener('click', function (ev) {
      var menuBtn = ev.target.closest('[data-menu]');
      if (menuBtn) {
        ev.stopPropagation();
        var r = menuBtn.getBoundingClientRect();
        openMenu(byPath(menuBtn.dataset.menu), r.right - 260, r.bottom + 6);
        return;
      }
      var card = ev.target.closest('[data-path]');
      if (!card) return;
      var f = byPath(card.dataset.path);
      if (ev.ctrlKey || ev.metaKey) {
        if (selected.has(f.path)) selected.delete(f.path); else selected.add(f.path);
        lastClicked = f.path;
        paintSelection();
      } else if (ev.shiftKey && lastClicked) {
        var paths = items.map(function (i) { return i.path; });
        var a = paths.indexOf(lastClicked), b = paths.indexOf(f.path);
        if (a >= 0 && b >= 0) {
          for (var i = Math.min(a, b); i <= Math.max(a, b); i++) selected.add(paths[i]);
          paintSelection();
        }
      } else {
        // Un clic abre, como en Google Drive. Ctrl/Cmd+clic selecciona.
        selected.clear();
        paintSelection();
        openFile(f);
      }
    });
    bodyEl.addEventListener('dragstart', function (ev) {
      var card = ev.target.closest('[data-path]');
      if (card) ev.dataTransfer.setData('text/thowi-path', card.dataset.path);
    });
    bodyEl.addEventListener('dragover', function (ev) {
      var card = ev.target.closest('.tk-drive-folder');
      if (card) { ev.preventDefault(); card.classList.add('sel'); }
    });
    bodyEl.addEventListener('drop', function (ev) {
      var card = ev.target.closest('.tk-drive-folder');
      var src = ev.dataTransfer.getData('text/thowi-path');
      if (card && src && opts.onMoveTo) { ev.preventDefault(); Promise.resolve(opts.onMoveTo(src, card.dataset.path)).then(refresh); }
    });
    bodyEl.addEventListener('contextmenu' , function (ev) {
      var card = ev.target.closest('[data-path]');
      if (!card) { ev.preventDefault(); openEmptyMenu(ev.clientX, ev.clientY); return; }
      ev.preventDefault();
      var f = byPath(card.dataset.path);
      openMenu(f, ev.clientX, ev.clientY);
    });
    bodyEl.addEventListener('keydown', function (ev) {
      var card = ev.target.closest && ev.target.closest('[data-path]');
      if (card && ev.key === 'Enter') openFile(byPath(card.dataset.path));
    });
    crumbsEl.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-go]');
      if (b) go(b.dataset.go);
    });
    el.querySelector('.tk-drive-toggle').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-view]');
      if (!b) return;
      view = b.dataset.view;
      try { localStorage.setItem('thowi-drive-view', view); } catch (e) {}
      render();
    });
    var searchTimer = 0;
    searchEl.addEventListener('input', function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        query = searchEl.value.trim().toLowerCase();
        render();
      }, 160);
    });
    selEl.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-sel]');
      if (!b || b.disabled) return;
      var files = selectedFiles();
      if (b.dataset.sel === 'clear') { selected.clear(); paintSelection(); }
      if (b.dataset.sel === 'download' && files[0]) download(files[0]);
      if (b.dataset.sel === 'rename' && files[0]) rename(files[0]);
      if (b.dataset.sel === 'delete') removeFiles(files);
      if (b.dataset.sel === 'zip') downloadZip(files);
      if (b.dataset.sel === 'move') Promise.resolve(opts.onMove(files)).then(refresh);
    });

    refresh();
    return { refresh: refresh, go: go, path: function () { return path; },
      setQuery: function (q) { query = String(q || '').trim().toLowerCase(); render(); } };
  }

  window.ThowiDrive = { mount: mount };
})();
