/* ThowiRich — editor visual por bloques tipo WordPress.
   Un solo archivo autocontenido: CSS e iconos incluidos.
   ThowiRich.openWindow({ title, html, onSave })  ventana completa
   ThowiRich.mount(el, { html }) -> { html(), setHTML() } */
(function () {
  'use strict';
  var CSS = [
    '.tk-rich{font-family:Roboto,system-ui,sans-serif;color:#f5f5f7}',
    '.tk-rich-bar{position:sticky;top:0;z-index:5;display:flex;gap:4px;flex-wrap:wrap;background:#17171a;border:1px solid #2b2b31;border-radius:14px;padding:8px;margin-bottom:14px}',
    '.tk-rich-btn{background:none;border:0;color:#f5f5f7;border-radius:9px;padding:7px 10px;cursor:pointer;font-size:13.5px;display:inline-flex;align-items:center;gap:6px}',
    '.tk-rich-btn:hover{background:#232328}',
    '.tk-rich-sep{width:1px;background:#2b2b31;margin:4px 4px}',
    '.tk-rich-block{position:relative;border:1px solid transparent;border-radius:12px;padding:6px 44px 6px 12px;margin-bottom:4px}',
    '.tk-rich-block:hover,.tk-rich-block:focus-within{border-color:#2b2b31;background:#121215}',
    '.tk-rich-tools{position:absolute;right:6px;top:6px;display:none;flex-direction:column;gap:2px}',
    '.tk-rich-block:hover .tk-rich-tools,.tk-rich-block:focus-within .tk-rich-tools{display:flex}',
    '.tk-rich-tools button{background:#1d1d20;border:1px solid #2b2b31;color:#a1a1a6;border-radius:7px;width:26px;height:24px;cursor:pointer;font-size:12px;line-height:1}',
    '.tk-rich-tools button:hover{color:#f5f5f7}',
    '.tk-rich [contenteditable]{outline:none;min-height:1.4em}',
    '.tk-rich h1{font-size:34px;font-weight:800;line-height:1.15;margin:8px 0}',
    '.tk-rich h2{font-size:26px;font-weight:750;line-height:1.2;margin:8px 0}',
    '.tk-rich h3{font-size:20px;font-weight:700;line-height:1.25;margin:6px 0}',
    '.tk-rich p{font-size:16.5px;line-height:1.65;margin:6px 0;color:#e8e8ea}',
    '.tk-rich blockquote{border-left:3px solid #2997ff;margin:10px 0;padding:4px 0 4px 16px;color:#c7c7cc;font-size:17px;line-height:1.6}',
    '.tk-rich ul,.tk-rich ol{margin:6px 0;padding-left:26px;line-height:1.65;font-size:16.5px}',
    '.tk-rich figure{margin:10px 0;text-align:center}',
    '.tk-rich figure img{max-width:100%;border-radius:14px;display:block;margin:0 auto}',
    '.tk-rich figcaption{color:#a1a1a6;font-size:13px;margin-top:8px}',
    '.tk-rich hr{border:0;border-top:1px solid #2b2b31;margin:18px 0}',
    '.tk-rich pre{background:#0b0b0d;border:1px solid #232328;border-radius:12px;padding:14px;overflow:auto;font-size:13.5px;line-height:1.55}',
    '.tk-rich .tk-rich-cta{display:inline-block;background:#0071e3;color:#fff;border-radius:99px;padding:11px 26px;font-weight:700;text-decoration:none}',
    '.tk-rich-add{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px}',
    '.tk-rich-add button{background:#17171a;border:1px dashed #34343b;color:#a1a1a6;border-radius:99px;padding:8px 14px;cursor:pointer;font-size:13px}',
    '.tk-rich-add button:hover{color:#f5f5f7;border-color:#2997ff}',
    '.tk-rich-back{position:fixed;inset:0;z-index:1500;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:18px}',
    '.tk-rich-win{width:min(860px,100%);max-height:92vh;display:flex;flex-direction:column;background:#101013;border:1px solid #2b2b31;border-radius:22px;color:#f5f5f7;font-family:Roboto,system-ui,sans-serif;box-shadow:0 30px 80px rgba(0,0,0,.65)}',
    '.tk-rich-win-head{display:flex;align-items:center;gap:10px;padding:16px 20px;border-bottom:1px solid #232328}',
    '.tk-rich-win-title{font-weight:700;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.tk-rich-win-body{overflow:auto;padding:18px 22px}',
    '.tk-rich-save{background:#0071e3;color:#fff;border:0;border-radius:99px;padding:9px 22px;font-weight:700;cursor:pointer}',
    '.tk-rich-save:hover{background:#2997ff}',
    '.tk-rich-close{background:none;border:0;color:#a1a1a6;cursor:pointer;padding:6px;border-radius:10px}',
    '.tk-rich-close:hover{background:#1d1d20;color:#f5f5f7}',
    '.tk-rich-between{height:14px;margin:-4px 0;position:relative;z-index:2}',
    '.tk-rich-between button{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:26px;height:26px;border-radius:50%;border:1px solid #34343b;background:#1d1d20;color:#2997ff;font-size:17px;line-height:1;cursor:pointer;opacity:0;transition:opacity .15s}',
    '.tk-rich-between:hover button{opacity:1}',
    '.tk-rich-menu{position:absolute;z-index:20;background:#1d1d20;border:1px solid #34343b;border-radius:14px;padding:6px;box-shadow:0 18px 44px rgba(0,0,0,.55);min-width:210px}',
    '.tk-rich-menu button{display:flex;width:100%;gap:10px;align-items:center;background:none;border:0;color:#f5f5f7;padding:9px 11px;border-radius:9px;cursor:pointer;font-size:14px;text-align:left}',
    '.tk-rich-menu button:hover,.tk-rich-menu button.on{background:#2a2a30}',
    '.tk-rich-menu .hint{color:#8a8a92;font-size:12px;margin-left:auto}'
  ].join('\n');
  function ensureCSS() {
    if (document.getElementById('tk-rich-css')) return;
    var style = document.createElement('style');
    style.id = 'tk-rich-css';
    style.textContent = CSS;
    document.head.appendChild(style);
  }
  var BLOCKS = {
    p: { label: 'Párrafo', html: '<p>Escribe aquí…</p>' },
    h1: { label: 'Título 1', html: '<h1>Título grande</h1>' },
    h2: { label: 'Título 2', html: '<h2>Título mediano</h2>' },
    h3: { label: 'Título 3', html: '<h3>Título pequeño</h3>' },
    image: { label: 'Imagen', html: '<figure><img src="https://picsum.photos/seed/thowikit/1200/640" alt=""><figcaption>Pie de foto</figcaption></figure>' },
    quote: { label: 'Cita', html: '<blockquote>Una cita destacada.</blockquote>' },
    list: { label: 'Lista', html: '<ul><li>Primer punto</li><li>Segundo punto</li></ul>' },
    divider: { label: 'Separador', html: '<hr>' },
    button: { label: 'Botón', html: '<p style="text-align:center"><a class="tk-rich-cta" href="#">Botón</a></p>' },
    code: { label: 'Código', html: '<pre>código aquí</pre>' }
  };
  function mount(el, opts) {
    opts = opts || {};
    ensureCSS();
    el.classList.add('tk-rich');
    el.innerHTML =
      '<div class="tk-rich-bar" role="toolbar" aria-label="Formato">' +
        '<button class="tk-rich-btn" type="button" data-cmd="bold"><strong>B</strong></button>' +
        '<button class="tk-rich-btn" type="button" data-cmd="italic"><em>I</em></button>' +
        '<button class="tk-rich-btn" type="button" data-cmd="underline"><u>U</u></button>' +
        '<span class="tk-rich-sep"></span>' +
        '<button class="tk-rich-btn" type="button" data-cmd="link">Enlace</button>' +
        '<span class="tk-rich-sep"></span>' +
        '<button class="tk-rich-btn" type="button" data-align="left">Izquierda</button>' +
        '<button class="tk-rich-btn" type="button" data-align="center">Centro</button>' +
        '<button class="tk-rich-btn" type="button" data-align="right">Derecha</button>' +
      '</div>' +
      '<div class="tk-rich-blocks"></div>' +
      '<div class="tk-rich-add">' +
        Object.keys(BLOCKS).map(function (k) {
          return '<button type="button" data-add="' + k + '">+ ' + BLOCKS[k].label + '</button>';
        }).join('') +
      '</div>';
    var blocksEl = el.querySelector('.tk-rich-blocks');
    function wrapBlock(node) {
      var wrap = document.createElement('div');
      wrap.className = 'tk-rich-block';
      wrap.appendChild(node);
      var tools = document.createElement('div');
      tools.className = 'tk-rich-tools';
      tools.innerHTML =
        '<button type="button" data-transform title="Cambiar tipo de bloque" aria-label="Cambiar tipo de bloque">⇄</button>' +
        '<button type="button" data-up title="Subir bloque" aria-label="Subir bloque">↑</button>' +
        '<button type="button" data-down title="Bajar bloque" aria-label="Bajar bloque">↓</button>' +
        '<button type="button" data-remove title="Eliminar bloque" aria-label="Eliminar bloque">×</button>';
      wrap.appendChild(tools);
      if (node.tagName !== 'HR' && node.tagName !== 'FIGURE') {
        node.setAttribute('contenteditable', 'true');
      }
      if (node.tagName === 'FIGURE') {
        var cap = node.querySelector('figcaption');
        if (cap) cap.setAttribute('contenteditable', 'true');
        var img = node.querySelector('img');
        if (img) {
          img.title = 'Clic para cambiar la imagen';
          img.style.cursor = 'pointer';
          img.addEventListener('click', function () {
            changeImage(img);
          });
        }
      }
      return wrap;
    }
    function changeImage(img) {
      if (opts.onPickImage) {
        Promise.resolve(opts.onPickImage()).then(function (url) { if (url) img.src = url; });
        return;
      }
      var input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.addEventListener('change', function () {
        var file = input.files && input.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () { img.src = reader.result; };
        reader.readAsDataURL(file);
      });
      input.click();
    }
    function betweenEl() {
      var d = document.createElement('div');
      d.className = 'tk-rich-between';
      d.innerHTML = '<button type="button" title="Añadir bloque aquí" aria-label="Añadir bloque aquí">+</button>';
      return d;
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
      var editable = wrap.querySelector('[contenteditable]');
      if (editable) { editable.focus(); document.execCommand('selectAll', false, null); }
      wrap.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return wrap;
    }
    function blockMenu(anchor, onPick) {
      closeMenu();
      var menu = document.createElement('div');
      menu.className = 'tk-rich-menu';
      menu.innerHTML = Object.keys(BLOCKS).map(function (k) {
        return '<button type="button" data-kind="' + k + '">' + BLOCKS[k].label +
          '<span class="hint">/' + k + '</span></button>';
      }).join('');
      document.body.appendChild(menu);
      var r = anchor.getBoundingClientRect();
      menu.style.left = Math.min(r.left, window.innerWidth - 230) + 'px';
      menu.style.top = (r.bottom + window.scrollY + 6) + 'px';
      menu.addEventListener('mousedown', function (ev) {
        var b = ev.target.closest('[data-kind]');
        if (!b) return;
        ev.preventDefault();
        closeMenu();
        onPick(b.dataset.kind);
      });
      setTimeout(function () {
        document.addEventListener('mousedown', menuOutside);
      }, 0);
      return menu;
    }
    function menuOutside(ev) {
      if (!ev.target.closest('.tk-rich-menu')) closeMenu();
    }
    function closeMenu() {
      document.querySelectorAll('.tk-rich-menu').forEach(function (m) { m.remove(); });
      document.removeEventListener('mousedown', menuOutside);
    }
    function setHTML(html) {
      var tmp = document.createElement('div');
      tmp.innerHTML = html && html.trim() ? html : BLOCKS.p.html;
      blocksEl.innerHTML = '';
      Array.prototype.slice.call(tmp.children).forEach(function (node) {
        blocksEl.appendChild(betweenEl());
        blocksEl.appendChild(wrapBlock(node));
      });
      blocksEl.appendChild(betweenEl());
      if (!blocksEl.children.length) {
        var t2 = document.createElement('div');
        t2.innerHTML = BLOCKS.p.html;
        blocksEl.appendChild(wrapBlock(t2.firstChild));
      }
    }
    function getHTML() {
      return Array.prototype.filter.call(blocksEl.children, function (n) { return n.classList.contains('tk-rich-block'); }).map(function (wrap) {
        var clone = wrap.firstChild.cloneNode(true);
        clone.removeAttribute('contenteditable');
        clone.querySelectorAll('[contenteditable]').forEach(function (n) {
          n.removeAttribute('contenteditable');
        });
        var img = clone.querySelector('img');
        if (img) { img.removeAttribute('title'); img.removeAttribute('style'); }
        return clone.outerHTML;
      }).join('\n');
    }
    el.querySelector('.tk-rich-bar').addEventListener('mousedown', function (ev) {
      var b = ev.target.closest('button');
      if (!b) return;
      ev.preventDefault();
      if (b.dataset.cmd === 'link') {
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
          });
        }
      } else if (b.dataset.cmd) {
        document.execCommand(b.dataset.cmd, false, null);
      } else if (b.dataset.align) {
        document.execCommand('justify' + b.dataset.align.charAt(0).toUpperCase() + b.dataset.align.slice(1), false, null);
      }
    });
    el.querySelector('.tk-rich-add').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-add]');
      if (!b) return;
      insertBlock(b.dataset.add, null);
    });
    blocksEl.addEventListener('click', function (ev) {
      var between = ev.target.closest('.tk-rich-between button');
      if (between) {
        var next = between.parentElement.nextElementSibling;
        blockMenu(between, function (kind) {
          insertBlock(kind, next && next.classList.contains('tk-rich-block') ? next : null);
        });
        return;
      }
      var wrap = ev.target.closest('.tk-rich-block');
      if (!wrap) return;
      if (ev.target.closest('[data-transform]')) {
        blockMenu(ev.target.closest('[data-transform]'), function (kind) {
          var text = wrap.firstChild.textContent;
          var tmp = document.createElement('div');
          tmp.innerHTML = BLOCKS[kind].html;
          var node = tmp.firstChild;
          if (/^(P|H1|H2|H3|BLOCKQUOTE)$/.test(node.tagName)) node.textContent = text;
          var fresh = wrapBlock(node);
          blocksEl.replaceChild(fresh, wrap);
          var editable = fresh.querySelector('[contenteditable]');
          if (editable) editable.focus();
        });
        return;
      }
      if (ev.target.closest('[data-up]') && wrap.previousElementSibling) {
        blocksEl.insertBefore(wrap, wrap.previousElementSibling);
      } else if (ev.target.closest('[data-down]') && wrap.nextElementSibling) {
        blocksEl.insertBefore(wrap.nextElementSibling, wrap);
      } else if (ev.target.closest('[data-remove]')) {
        var prevBetween = wrap.previousElementSibling;
        wrap.remove();
        if (prevBetween && prevBetween.classList.contains('tk-rich-between')) prevBetween.remove();
        if (!blocksEl.querySelector('.tk-rich-block')) setHTML('');
      }
    });
    blocksEl.addEventListener('input', function (ev) {
      var node = ev.target.closest('.tk-rich-block > *');
      if (!node || node.tagName !== 'P') return;
      var text = node.textContent.trim();
      if (text === '/') {
        blockMenu(node, function (kind) {
          var tmp = document.createElement('div');
          tmp.innerHTML = BLOCKS[kind].html;
          var fresh = wrapBlock(tmp.firstChild);
          blocksEl.replaceChild(fresh, node.parentElement);
          var editable = fresh.querySelector('[contenteditable]');
          if (editable) { editable.focus(); document.execCommand('selectAll', false, null); }
        });
      }
    });
    blocksEl.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && !ev.shiftKey) {
        var node = ev.target.closest('.tk-rich-block > *');
        if (node && /^H[123]$/.test(node.tagName)) {
          ev.preventDefault();
          var tmp = document.createElement('div');
          tmp.innerHTML = BLOCKS.p.html;
          var wrap = wrapBlock(tmp.firstChild);
          blocksEl.insertBefore(wrap, node.parentElement.nextSibling);
          var editable = wrap.querySelector('[contenteditable]');
          editable.focus();
          document.execCommand('selectAll', false, null);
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
      '<div class="tk-rich-win" role="dialog" aria-modal="true" aria-label="Editor visual">' +
        '<div class="tk-rich-win-head"><span class="tk-rich-win-title"></span>' +
        '<button class="tk-rich-save" type="button">Guardar</button>' +
        '<button class="tk-rich-close" type="button" aria-label="Cerrar">×</button></div>' +
        '<div class="tk-rich-win-body"><div class="tk-rich-host"></div></div>' +
      '</div>';
    back.querySelector('.tk-rich-win-title').textContent = opts.title || 'Editor visual';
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
