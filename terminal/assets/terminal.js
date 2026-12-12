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
    term.onData(function (data) {
      inputQueue += data;
      if (!inputTimer) inputTimer = setTimeout(function () { inputTimer = null; flushInput(); }, 8);
    });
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
      enfocar: function () { term.focus(); }
    };
  }

  window.ThowiTerminal = { mount: mount };
})();
