/* ThowiKit · Terminal web (xterm.js + SSE/POST)
   Uso: var t = ThowiTerminal.mount(el, {base: '/admin/terminal', csrf: '…',
          onStatus: function (estado, detalle) {}});
   t.nueva() abre otro shell · t.cerrar() termina la sesión · t.limpiar()
   La sesión se reanuda sola tras recargar (sessionStorage + replay). */
(function () {
  'use strict';
  var THEME = {
    background: '#0a0a0c', foreground: '#f5f5f7', cursor: '#2997ff',
    cursorAccent: '#0a0a0c', selectionBackground: 'rgba(41,151,255,.35)',
    black: '#1d1d20', red: '#ff453a', green: '#30d158', yellow: '#ffd60a',
    blue: '#2997ff', magenta: '#bf5af2', cyan: '#64d2ff', white: '#f5f5f7',
    brightBlack: '#6e6e73', brightRed: '#ff6961', brightGreen: '#32d74b',
    brightYellow: '#ffe066', brightBlue: '#53a8ff', brightMagenta: '#da8fff',
    brightCyan: '#7dd7ff', brightWhite: '#ffffff'
  };

  function b64encode(str) {
    var bytes = new TextEncoder().encode(str), bin = '';
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin);
  }
  function b64decode(b64) {
    var bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function mount(el, opts) {
    opts = opts || {};
    var base = (opts.base || '/terminal').replace(/\/$/, '');
    var csrf = opts.csrf || '';
    var onStatus = opts.onStatus || function () {};
    var storeKey = 'tk-term-id:' + base;

    var term = new Terminal({
      theme: THEME, cursorBlink: true, fontSize: 14, lineHeight: 1.25,
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      scrollback: 5000, allowProposedApi: true
    });
    var fit = null;
    if (window.FitAddon && window.FitAddon.FitAddon) {
      fit = new window.FitAddon.FitAddon();
      term.loadAddon(fit);
    }
    term.open(el);
    function doFit() { if (fit) { try { fit.fit(); } catch (e) {} } }
    doFit();

    var sessionId = null, source = null, closed = false;
    var inputQueue = '', inputTimer = null, resizeTimer = null;

    function post(path, body) {
      return fetch(base + path, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf },
        body: JSON.stringify(body || {})
      });
    }
    function flushInput() {
      if (!sessionId || !inputQueue) return;
      var data = inputQueue; inputQueue = '';
      post('/sesiones/' + sessionId + '/entrada', { data: b64encode(data) })
        .then(function (r) { if (r.status === 404 || r.status === 410) ended(); })
        .catch(function () {});
    }
    var mods = { ctrl: false, alt: false };
    var modButtons = {};
    function setMod(name, on) {
      mods[name] = on;
      if (modButtons[name]) modButtons[name].classList.toggle('active', on);
    }
    function applyMods(data) {
      if (!mods.ctrl && !mods.alt) return data;
      var out = data;
      if (mods.ctrl && data.length === 1) {
        var code = data.toUpperCase().charCodeAt(0);
        if (code >= 64 && code <= 95) out = String.fromCharCode(code & 31);
        else if (data === ' ') out = '\x00';
      }
      if (mods.alt) out = '\x1b' + out;
      setMod('ctrl', false); setMod('alt', false);
      return out;
    }
    function queueInput(data) {
      inputQueue += data;
      if (!inputTimer) inputTimer = setTimeout(function () { inputTimer = null; flushInput(); }, 8);
    }
    term.onData(function (data) { queueInput(applyMods(data)); });
    function sendResize() {
      if (!sessionId) return;
      post('/sesiones/' + sessionId + '/tamano', { cols: term.cols, rows: term.rows }).catch(function () {});
    }
    term.onResize(function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(sendResize, 120);
    });
    if (window.ResizeObserver) new ResizeObserver(function () { doFit(); }).observe(el);
    window.addEventListener('resize', doFit);

    function ended() {
      if (closed) return;
      closed = true;
      if (source) source.close();
      try { sessionStorage.removeItem(storeKey); } catch (e) {}
      term.writeln('\r\n\x1b[38;5;244m— sesión terminada —\x1b[0m');
      onStatus('cerrada', sessionId);
    }
    function connect(id) {
      sessionId = id; closed = false;
      try { sessionStorage.setItem(storeKey, id); } catch (e) {}
      source = new EventSource(base + '/sesiones/' + id + '/flujo');
      source.addEventListener('data', function (ev) {
        term.write(b64decode(ev.data));
      });
      source.addEventListener('end', ended);
      source.onerror = function () {
        if (!closed) onStatus('reconectando', id);
      };
      source.onopen = function () { onStatus('conectada', id); };
      sendResize();
      term.focus();
    }
    function start(fresh) {
      onStatus('conectando', null);
      var stored = '';
      if (!fresh) { try { stored = sessionStorage.getItem(storeKey) || ''; } catch (e) {} }
      doFit();
      post('/sesiones', { id: stored, cols: term.cols, rows: term.rows })
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then(function (d) {
          if (!d.resumed) term.clear();
          connect(d.id);
        })
        .catch(function (err) {
          term.writeln('\x1b[31mNo se pudo abrir la terminal (' + err.message + ').\x1b[0m');
          term.writeln('Revisa que tengas sesión de administrador y recarga la página.');
          onStatus('error', String(err.message || err));
        });
    }
    /* Teclas extra estilo Termux: barra sobre el teclado en móvil,
       con páginas que se deslizan (scroll-snap) y CTRL/ALT pegajosos. */
    function buildExtraKeys() {
      var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      if (opts.extraKeys === false || !touch || !el.parentElement) return null;
      var ESC = '\x1b';
      var pages = [
        [['ESC', ESC], ['TAB', '\t'], ['CTRL', null, 'ctrl'], ['ALT', null, 'alt'],
         ['-', '-'], ['↓', ESC + '[B', null, true], ['↑', ESC + '[A', null, true]],
        [['/', '/'], ['HOME', ESC + '[H'], ['←', ESC + '[D', null, true],
         ['→', ESC + '[C', null, true], ['END', ESC + '[F'], ['PGUP', ESC + '[5~'], ['PGDN', ESC + '[6~']],
        [['|', '|'], ['~', '~'], ['`', '`'], ['$', '$'], ['&', '&'], [';', ';'], [':', ':'],
         ['*', '*'], ['?', '?'], ['(', '('], [')', ')'], ['[', '['], [']', ']'], ['{', '{']],
        [['}', '}'], ['<', '<'], ['>', '>'], ['\\', '\\'], ['"', '"'], ["'", "'"],
         ['F1', ESC + 'OP'], ['F2', ESC + 'OQ'], ['F3', ESC + 'OR'], ['F4', ESC + 'OS'],
         ['F5', ESC + '[15~'], ['F6', ESC + '[17~'], ['F7', ESC + '[18~'], ['F8', ESC + '[19~']],
        [['F9', ESC + '[20~'], ['F10', ESC + '[21~'], ['F11', ESC + '[23~'], ['F12', ESC + '[24~'],
         ['INS', ESC + '[2~'], ['DEL', ESC + '[3~']]
      ];
      var bar = document.createElement('div');
      bar.className = 'tk-keys';
      bar.setAttribute('aria-label', 'Teclas extra de terminal');
      var track = document.createElement('div');
      track.className = 'tk-keys-track';
      pages.forEach(function (keys) {
        var page = document.createElement('div');
        page.className = 'tk-keys-page';
        keys.forEach(function (k) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'tk-key' + (k[2] ? ' mod' : '');
          btn.textContent = k[0];
          btn.setAttribute('aria-label', 'Tecla ' + k[0]);
          if (k[2]) modButtons[k[2]] = btn;
          var repeat = null, delay = null;
          function press() {
            if (k[2]) { setMod(k[2], !mods[k[2]]); return; }
            queueInput(applyMods(k[1]));
          }
          btn.addEventListener('pointerdown', function (e) {
            e.preventDefault();
            press();
            if (k[3]) {
              delay = setTimeout(function () { repeat = setInterval(press, 60); }, 420);
            }
          });
          ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) {
            btn.addEventListener(ev, function () { clearTimeout(delay); clearInterval(repeat); });
          });
          page.appendChild(btn);
        });
        track.appendChild(page);
      });
      var dots = document.createElement('div');
      dots.className = 'tk-keys-dots';
      pages.forEach(function (_, i) {
        var d = document.createElement('span');
        if (i === 0) d.className = 'on';
        dots.appendChild(d);
      });
      /* Altura inteligente: la barra mide lo que mide la página visible,
         sin caja vacía cuando una página tiene menos filas que otra. */
      function syncHeight() {
        var i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        var page = track.children[i];
        if (page) track.style.height = page.offsetHeight + 'px';
        Array.prototype.forEach.call(dots.children, function (d, j) {
          d.classList.toggle('on', j === i);
        });
        return i;
      }
      track.addEventListener('scroll', syncHeight, { passive: true });
      window.addEventListener('resize', syncHeight);
      bar.appendChild(track);
      bar.appendChild(dots);
      el.parentElement.appendChild(bar);

      /* Sobre el teclado: visualViewport dice cuánto tapa el teclado;
         la barra se pega encima y el shell se encoge para no tapar el cursor. */
      var vv = window.visualViewport;
      function place() {
        var kb = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
        var open = kb > 80;
        bar.classList.toggle('show', open);
        bar.style.bottom = kb + 'px';
        if (open) syncHeight();
        document.documentElement.style.setProperty('--tk-kb',
          open ? (kb + bar.offsetHeight) + 'px' : '0px');
      }
      if (vv) { vv.addEventListener('resize', place); vv.addEventListener('scroll', place); }
      window.addEventListener('resize', place);
      place();
      return bar;
    }
    buildExtraKeys();

    start(false);

    return {
      term: term,
      nueva: function () {
        var old = sessionId;
        if (source) source.close();
        if (old) post('/sesiones/' + old + '/cerrar', {}).catch(function () {});
        try { sessionStorage.removeItem(storeKey); } catch (e) {}
        term.clear();
        start(true);
      },
      cerrar: function () {
        var old = sessionId;
        if (old) post('/sesiones/' + old + '/cerrar', {}).then(ended).catch(ended);
        else ended();
      },
      limpiar: function () { term.clear(); term.focus(); },
      enfocar: function () { term.focus(); },
      enviar: function (data) { queueInput(applyMods(String(data))); }
    };
  }

  window.ThowiTerminal = { mount: mount };
})();
