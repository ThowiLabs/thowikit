/* ThowiEditor: editor de código tipo VS Code, sin librerías y en UN
   solo archivo (incluye su CSS): cópialo a cualquier proyecto y úsalo.

   <script src="editor.js"></script>
   var ed = ThowiEditor.mount(el, {
     value: codigo, filename: 'main.go',   // o language: 'go'
     onSave: function (v) {}, onChange: function (v) {}
   });
   ed.value() · ed.setValue(v) · ed.setLanguage('python') · ed.focus()
   ThowiEditor.languageFor('app.js') -> 'javascript'
   ThowiEditor.highlight(codigo, 'go') -> HTML coloreado (solo lectura)

   Lenguajes: go, javascript, typescript, html, css, json, python,
   php, sql, shell, markdown, yaml, toml, ini, xml, texto.
   Atajos: Tab/Shift+Tab indenta, Ctrl+S guarda, Ctrl+/ comenta,
   Enter autoindenta y los pares () [] {} "" '' `` se cierran solos. */
(function () {
  'use strict';

  var CSS = [
    '.tk-editor{display:flex;flex-direction:column;background:#0b0b0d;border:1px solid #2e2e33;border-radius:14px;overflow:hidden;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;font-size:13.5px;line-height:1.6;color:#d4d4d4}',
    '.tk-editor-main{display:flex;position:relative;min-height:0}',
    '.tk-editor-gutter{flex:none;width:52px;padding:14px 12px 14px 0;overflow:hidden;text-align:right;color:#6e7681;user-select:none;border-right:1px solid #232328;background:#0e0e10}',
    '.tk-editor-gutter span{display:block;height:1.6em}',
    '.tk-editor-gutter span.on{color:#f5f5f7;font-weight:700}',
    '.tk-editor-body{position:relative;flex:1;min-width:0}',
    '.tk-editor-pre,.tk-editor-area{margin:0;padding:14px 16px;font:inherit;white-space:pre;tab-size:2}',
    '.tk-editor-pre{position:absolute;inset:0;overflow:hidden;pointer-events:none;color:#d4d4d4}',
    '.tk-editor-pre code{font:inherit}',
    '.tk-editor-line-on{position:absolute;left:0;right:0;background:rgba(255,255,255,.045);border-top:1px solid rgba(255,255,255,.05);border-bottom:1px solid rgba(255,255,255,.05);pointer-events:none}',
    '.tk-editor-area{position:relative;display:block;width:100%;height:100%;min-height:320px;resize:vertical;background:transparent;border:0;outline:none;color:transparent;caret-color:#f5f5f7;overflow:auto}',
    '.tk-editor-area::selection{background:rgba(41,151,255,.32)}',
    '.tk-editor-status{display:flex;gap:16px;align-items:center;padding:6px 14px;background:#131316;border-top:1px solid #232328;color:#a1a1a6;font-size:12px;font-family:inherit;user-select:none}',
    '.tk-editor-status .tk-ed-lang{color:#2997ff;font-weight:700}',
    '.tk-editor-status .tk-ed-right{margin-left:auto;display:flex;gap:16px}',
    '.tk-tok-kw{color:#569cd6}.tk-tok-ctl{color:#c586c0}.tk-tok-str{color:#ce9178}',
    '.tk-tok-num{color:#b5cea8}.tk-tok-com{color:#6a9955;font-style:italic}',
    '.tk-tok-fn{color:#dcdcaa}.tk-tok-type{color:#4ec9b0}.tk-tok-var{color:#9cdcfe}',
    '.tk-tok-prop{color:#9cdcfe}.tk-tok-tag{color:#569cd6}.tk-tok-attr{color:#9cdcfe}',
    '.tk-tok-op{color:#d4d4d4}.tk-tok-pun{color:#8b949e}.tk-tok-const{color:#569cd6}',
    '.tk-tok-head{color:#2997ff;font-weight:700}.tk-tok-link{color:#64d2ff;text-decoration:underline}',
    '.tk-tok-code{color:#ce9178}.tk-tok-key{color:#9cdcfe}.tk-tok-sel{color:#d7ba7d}',
    '.tk-tok-dec{color:#dcdcaa}.tk-tok-err{color:#ff7b72}'
  ].join('\n');

  function injectCSS() {
    if (document.getElementById('thowi-editor-css')) return;
    var s = document.createElement('style');
    s.id = 'thowi-editor-css'; s.textContent = CSS;
    document.head.appendChild(s);
  }

  function esc(t) {
    return String(t).replace(/[&<>]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c];
    });
  }
  function tok(cls, text) { return '<span class="tk-tok-' + cls + '">' + esc(text) + '</span>'; }

  var EXT = {
    go: 'go', js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript',
    ts: 'typescript', tsx: 'typescript', html: 'html', htm: 'html', css: 'css',
    json: 'json', py: 'python', php: 'php', sql: 'sql', sh: 'shell', bash: 'shell',
    zsh: 'shell', md: 'markdown', markdown: 'markdown', yml: 'yaml', yaml: 'yaml',
    toml: 'toml', ini: 'ini', env: 'ini', xml: 'xml', svg: 'xml', txt: 'texto', log: 'texto'
  };
  var NAMES = { go: 'Go', javascript: 'JavaScript', typescript: 'TypeScript', html: 'HTML',
    css: 'CSS', json: 'JSON', python: 'Python', php: 'PHP', sql: 'SQL', shell: 'Shell',
    markdown: 'Markdown', yaml: 'YAML', toml: 'TOML', ini: 'INI / .env', xml: 'XML', texto: 'Texto' };
  var ALIAS = { js: 'javascript', ts: 'typescript', py: 'python', sh: 'shell', md: 'markdown', yml: 'yaml' };

  function languageFor(filename) {
    var name = String(filename || '').split('/').pop().toLowerCase();
    if (name === 'dockerfile' || name === 'makefile') return 'shell';
    if (name === '.env' || name.indexOf('.env.') === 0) return 'ini';
    var ext = name.indexOf('.') >= 0 ? name.split('.').pop() : '';
    return EXT[ext] || 'texto';
  }
  function normLang(lang, filename) {
    var l = String(lang || '').toLowerCase();
    if (ALIAS[l]) l = ALIAS[l];
    if (NAMES[l]) return l;
    return filename ? languageFor(filename) : 'texto';
  }

  var KW = {
    go: 'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var',
    javascript: 'break case catch class const continue debugger default delete do else export extends finally for from function if import in instanceof let new return super switch this throw try typeof var void while with yield async await of static get set',
    python: 'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield',
    php: 'abstract as break case catch class const continue declare default do echo else elseif enddeclare endfor endforeach endif endswitch endwhile extends final finally fn for foreach function global goto if implements include include_once instanceof insteadof interface match namespace new or private protected public require require_once return static switch throw trait try use var while xor yield print',
    sql: 'select from where insert into values update set delete create table alter drop index view join left right inner outer on group by order limit offset having distinct as and or not null primary key foreign references default check unique union all case when then else end between like in is exists count'
  };
  KW.shell = 'echo printf read cd pwd ls cp mv rm mkdir rmdir cat grep sed awk curl wget tar chmod chown export source alias set unset shift exit return local declare test if then else elif fi for while until do done case esac in function';
  KW.typescript = KW.javascript + ' interface type enum implements readonly private protected public abstract declare namespace keyof infer is';
  var CTL = 'if else for while return switch case break continue defer go select try catch finally throw raise yield await async match';
  var CONSTS = 'true false null nil None True False undefined NaN this self super';
  var TYPES = {
    go: 'string int int8 int16 int32 int64 uint uint8 uint16 uint32 uint64 float32 float64 bool byte rune error any complex64 complex128 uintptr',
    javascript: 'string number boolean object symbol bigint Promise Array Object String Number Boolean Date Map Set RegExp Error JSON Math console',
    python: 'str int float bool list dict set tuple bytes object type print len range open super isinstance'
  };
  TYPES.typescript = TYPES.javascript + ' void unknown never any';

  function wordSet(s) { var o = {}; (s || '').split(' ').forEach(function (w) { if (w) o[w] = 1; }); return o; }

  // Tokenizador genérico tipo C (Go/JS/TS/PHP) y Python/SQL por opciones.
  function highlightCode(code, lang) {
    var kw = wordSet(KW[lang] || KW.javascript);
    var ctl = wordSet(CTL), consts = wordSet(CONSTS), types = wordSet(TYPES[lang]);
    var hashComment = lang === 'python' || lang === 'shell';
    var dollarVar = lang === 'php' || lang === 'shell';
    var parts = [
      /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)/,
      hashComment ? /(#[^\n]*)/ : /(--[^\n]*)/,
      /(`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/,
      /(\b\d[\w.]*(?:[eE][+-]?\d+)?\b|\b0[xX][0-9a-fA-F]+\b)/,
      dollarVar ? /(\$[A-Za-z_]\w*)/ : /(@[A-Za-z_]\w*)/,
      /([A-Za-z_$][\w$]*)/,
      /([{}()[\];,.])/,
      /([+\-*/%=<>!&|^~?:]+)/
    ];
    var re = new RegExp(parts.map(function (r) { return r.source; }).join('|'), 'g');
    var out = '', last = 0, m;
    while ((m = re.exec(code)) !== null) {
      out += esc(code.slice(last, m.index));
      last = m.index + m[0].length;
      if (m[1] || m[2]) out += tok('com', m[0]);
      else if (m[3]) out += tok('str', m[0]);
      else if (m[4]) out += tok('num', m[0]);
      else if (m[5]) out += tok(dollarVar ? 'var' : 'dec', m[0]);
      else if (m[6]) {
        var w = m[6];
        var after = code.slice(last).match(/^\s*\(/);
        var before = code.slice(0, m.index).match(/\.\s*$/);
        if (lang === 'sql' && kw[w.toLowerCase()]) out += tok('kw', w);
        else if (consts[w]) out += tok('const', w);
        else if (ctl[w] && kw[w]) out += tok('ctl', w);
        else if (kw[w]) out += tok('kw', w);
        else if (types[w] || /^[A-Z]/.test(w)) out += tok('type', w);
        else if (after) out += tok('fn', w);
        else if (before) out += tok('prop', w);
        else out += esc(w);
      }
      else if (m[7]) out += tok('pun', m[0]);
      else out += tok('op', m[0]);
      if (m[0] === '') re.lastIndex++;
    }
    return out + esc(code.slice(last));
  }

  function highlightHTML(code) {
    var re = /(<!--[\s\S]*?-->)|(<\/?[A-Za-z][^>\s\/]*)|(\/?>)|([A-Za-z-]+)(=)("[^"\n]*"|'[^'\n]*')/g;
    var out = '', last = 0, m;
    while ((m = re.exec(code)) !== null) {
      out += esc(code.slice(last, m.index)); last = m.index + m[0].length;
      if (m[1]) out += tok('com', m[0]);
      else if (m[2]) out += tok('tag', m[0]);
      else if (m[3]) out += tok('tag', m[0]);
      else out += tok('attr', m[4]) + tok('pun', m[5]) + tok('str', m[6]);
    }
    return out + esc(code.slice(last));
  }

  function highlightCSS(code) {
    var re = /(\/\*[\s\S]*?\*\/)|(@[\w-]+)|([.#][A-Za-z_-][\w-]*)|([A-Za-z-]+)(\s*:)|("[^"]*"|'[^']*')|(#[0-9a-fA-F]{3,8}\b)|(\b\d[\w.%]*)/g;
    var out = '', last = 0, m;
    while ((m = re.exec(code)) !== null) {
      out += esc(code.slice(last, m.index)); last = m.index + m[0].length;
      if (m[1]) out += tok('com', m[0]);
      else if (m[2]) out += tok('ctl', m[0]);
      else if (m[3]) out += tok('sel', m[0]);
      else if (m[4]) out += tok('prop', m[4]) + tok('pun', m[5]);
      else if (m[6]) out += tok('str', m[0]);
      else if (m[7]) out += tok('num', m[0]);
      else out += tok('num', m[0]);
    }
    return out + esc(code.slice(last));
  }

  function highlightJSON(code) {
    var re = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\b\d[\w.+-]*)|\b(true|false|null)\b/g;
    var out = '', last = 0, m;
    while ((m = re.exec(code)) !== null) {
      out += esc(code.slice(last, m.index)); last = m.index + m[0].length;
      if (m[1]) out += tok(m[2] ? 'key' : 'str', m[1]) + (m[2] ? tok('pun', m[2]) : '');
      else if (m[3]) out += tok('num', m[0]);
      else out += tok('const', m[0]);
    }
    return out + esc(code.slice(last));
  }

  function highlightConfig(code, lang) {
    return code.split('\n').map(function (line) {
      var cm = line.match(/^(\s*)(#.*|;.*)$/);
      if (cm) return esc(cm[1]) + tok('com', cm[2]);
      var sec = line.match(/^(\s*)(\[[^\]]+\])(.*)$/);
      if (sec) return esc(sec[1]) + tok('sel', sec[2]) + esc(sec[3]);
      var kv = line.match(/^(\s*-?\s*)([A-Za-z0-9_.-]+)(\s*[:=]\s*)(.*)$/);
      if (kv) {
        var v = kv[4];
        var cls = /^("[^"]*"|'[^']*')/.test(v) ? 'str'
          : /^(true|false|null|yes|no|on|off)$/i.test(v.trim()) ? 'const'
          : /^-?\d[\w.]*$/.test(v.trim()) ? 'num' : null;
        return esc(kv[1]) + tok('key', kv[2]) + tok('pun', kv[3]) + (cls ? tok(cls, v) : esc(v));
      }
      return esc(line);
    }).join('\n');
  }

  function highlightMarkdown(code) {
    var inFence = false;
    return code.split('\n').map(function (line) {
      if (/^```/.test(line)) { inFence = !inFence; return tok('code', line); }
      if (inFence) return tok('code', line);
      if (/^#{1,6}\s/.test(line)) return tok('head', line);
      if (/^>/.test(line)) return tok('com', line);
      var out = esc(line)
        .replace(/`([^`]+)`/g, '<span class="tk-tok-code">`$1`</span>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>**$1**</strong>')
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<span class="tk-tok-link">[$1]($2)</span>');
      out = out.replace(/^(\s*)([-*+]|\d+\.)(\s)/, '$1<span class="tk-tok-kw">$2</span>$3');
      return out;
    }).join('\n');
  }

  function highlight(code, lang) {
    code = String(code == null ? '' : code);
    lang = normLang(lang);
    switch (lang) {
      case 'html': case 'xml': return highlightHTML(code);
      case 'css': return highlightCSS(code);
      case 'json': return highlightJSON(code);
      case 'yaml': case 'toml': case 'ini': return highlightConfig(code, lang);
      case 'markdown': return highlightMarkdown(code);
      case 'texto': return esc(code);
      default: return highlightCode(code, lang);
    }
  }

  var COMMENT = { go: '//', javascript: '//', typescript: '//', php: '//', css: '//',
    python: '#', shell: '#', yaml: '#', toml: '#', ini: '#', sql: '--' };

  function mount(el, opts) {
    opts = opts || {};
    injectCSS();
    var lang = normLang(opts.language, opts.filename);
    var tabSize = opts.tabSize || 2;
    var indentUnit = lang === 'go' ? '\t' : new Array(tabSize + 1).join(' ');
    el.innerHTML =
      '<div class="tk-editor">' +
        '<div class="tk-editor-main">' +
          '<div class="tk-editor-gutter" aria-hidden="true"></div>' +
          '<div class="tk-editor-body">' +
            '<div class="tk-editor-line-on" aria-hidden="true"></div>' +
            '<pre class="tk-editor-pre" aria-hidden="true"><code></code></pre>' +
            '<textarea class="tk-editor-area" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Editor de código"></textarea>' +
          '</div>' +
        '</div>' +
        (opts.statusBar === false ? '' :
          '<div class="tk-editor-status"><span class="tk-ed-lang"></span>' +
          '<span class="tk-ed-right"><span class="tk-ed-pos"></span><span class="tk-ed-indent"></span><span>UTF-8</span></span></div>') +
      '</div>';
    var area = el.querySelector('.tk-editor-area');
    var pre = el.querySelector('.tk-editor-pre');
    var codeEl = pre.querySelector('code');
    var gutter = el.querySelector('.tk-editor-gutter');
    var lineOn = el.querySelector('.tk-editor-line-on');
    var langEl = el.querySelector('.tk-ed-lang');
    var posEl = el.querySelector('.tk-ed-pos');
    var indEl = el.querySelector('.tk-ed-indent');
    if (opts.height) area.style.height = opts.height;
    if (opts.readOnly) area.readOnly = true;
    area.value = opts.value || '';

    function lineHeight() { return parseFloat(getComputedStyle(area).lineHeight) || 21.6; }
    function cursor() {
      var upto = area.value.slice(0, area.selectionStart);
      var lines = upto.split('\n');
      return { line: lines.length, col: lines[lines.length - 1].length + 1 };
    }
    function paint() {
      var v = area.value;
      codeEl.innerHTML = highlight(v, lang) + '\n';
      var total = v.split('\n').length;
      var cur = cursor().line;
      var html = '';
      for (var i = 1; i <= total; i++) html += '<span' + (i === cur ? ' class="on"' : '') + '>' + i + '</span>';
      gutter.innerHTML = html;
      sync();
      if (langEl) langEl.textContent = NAMES[lang];
      if (indEl) indEl.textContent = lang === 'go' ? 'Tabulaciones' : 'Espacios: ' + tabSize;
      paintCursor();
    }
    function paintCursor() {
      var c = cursor();
      if (posEl) posEl.textContent = 'Ln ' + c.line + ', Col ' + c.col;
      var lh = lineHeight();
      lineOn.style.height = lh + 'px';
      lineOn.style.top = (14 + (c.line - 1) * lh - area.scrollTop) + 'px';
      var spans = gutter.children;
      for (var i = 0; i < spans.length; i++) spans[i].className = i === c.line - 1 ? 'on' : '';
    }
    function sync() {
      pre.scrollTop = area.scrollTop; pre.scrollLeft = area.scrollLeft;
      gutter.scrollTop = area.scrollTop;
      paintCursor();
    }
    var raf = 0;
    function schedule() {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; paint(); });
    }
    area.addEventListener('input', function () {
      schedule();
      if (opts.onChange) opts.onChange(area.value);
    });
    area.addEventListener('scroll', sync);
    area.addEventListener('keyup', paintCursor);
    area.addEventListener('click', paintCursor);

    function insert(text, selStart, selEnd) {
      area.setRangeText(text, area.selectionStart, area.selectionEnd, 'end');
      if (selStart != null) area.setSelectionRange(selStart, selEnd);
      paint();
      if (opts.onChange) opts.onChange(area.value);
    }
    var PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' };
    area.addEventListener('keydown', function (ev) {
      var start = area.selectionStart, end = area.selectionEnd, v = area.value;
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') {
        ev.preventDefault();
        if (opts.onSave) opts.onSave(area.value);
        return;
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key === '/') {
        ev.preventDefault();
        var mark = COMMENT[lang]; if (!mark) return;
        var ls = v.lastIndexOf('\n', start - 1) + 1;
        var le = v.indexOf('\n', end); if (le < 0) le = v.length;
        var block = v.slice(ls, le);
        var lines = block.split('\n');
        var all = lines.every(function (l) { return !l.trim() || l.trim().indexOf(mark) === 0; });
        var next = lines.map(function (l) {
          if (!l.trim()) return l;
          return all ? l.replace(new RegExp('^(\\s*)' + mark.replace('/', '\\/') + ' ?'), '$1')
                     : l.replace(/^(\s*)/, '$1' + mark + ' ');
        }).join('\n');
        area.setRangeText(next, ls, le, 'select');
        paint(); if (opts.onChange) opts.onChange(area.value);
        return;
      }
      if (ev.key === 'Tab') {
        ev.preventDefault();
        if (start !== end || ev.shiftKey) {
          var ls2 = v.lastIndexOf('\n', start - 1) + 1;
          var block2 = v.slice(ls2, end);
          var next2 = block2.split('\n').map(function (l) {
            return ev.shiftKey ? l.replace(/^(\t| {1,4})/, '') : indentUnit + l;
          }).join('\n');
          area.setRangeText(next2, ls2, end, 'select');
          paint(); if (opts.onChange) opts.onChange(area.value);
        } else insert(indentUnit);
        return;
      }
      if (ev.key === 'Enter') {
        ev.preventDefault();
        var ls3 = v.lastIndexOf('\n', start - 1) + 1;
        var indent = (v.slice(ls3, start).match(/^[ \t]*/) || [''])[0];
        var before = v[start - 1] || '', after = v[start] || '';
        var extra = '{[('.indexOf(before) >= 0 ? indentUnit : '';
        if (extra && PAIRS[before] === after) {
          insert('\n' + indent + extra + '\n' + indent, start + 1 + indent.length + extra.length, start + 1 + indent.length + extra.length);
        } else insert('\n' + indent + extra);
        return;
      }
      if (PAIRS[ev.key] && !ev.ctrlKey && !ev.metaKey) {
        var close = PAIRS[ev.key];
        if (start !== end) {
          ev.preventDefault();
          var sel = v.slice(start, end);
          area.setRangeText(ev.key + sel + close, start, end, 'select');
          area.setSelectionRange(start + 1, end + 1);
          paint(); if (opts.onChange) opts.onChange(area.value);
        } else if ('"\'`'.indexOf(ev.key) >= 0 && /[\w]/.test(v[start - 1] || '')) {
          // apóstrofo dentro de palabra: no cerrar solo
        } else {
          ev.preventDefault();
          insert(ev.key + close, start + 1, start + 1);
        }
        return;
      }
      if (')]}'.indexOf(ev.key) >= 0 && start === end && v[start] === ev.key) {
        ev.preventDefault();
        area.setSelectionRange(start + 1, start + 1);
        paintCursor();
      }
    });

    paint();
    return {
      value: function () { return area.value; },
      setValue: function (val) { area.value = val || ''; paint(); },
      setLanguage: function (l, filename) {
        lang = normLang(l, filename);
        indentUnit = lang === 'go' ? '\t' : new Array(tabSize + 1).join(' ');
        paint();
      },
      language: function () { return lang; },
      focus: function () { area.focus(); }
    };
  }

  var WIN_CSS = [
    '.tk-edwin-back{position:fixed;inset:0;background:rgba(0,0,0,.62);backdrop-filter:blur(3px);z-index:1200;display:flex;align-items:center;justify-content:center;padding:18px}',
    '.tk-edwin{width:min(1060px,100%);height:min(86vh,820px);display:flex;flex-direction:column;background:#0b0b0d;border:1px solid #34343b;border-radius:16px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.65)}',
    '.tk-edwin.max{width:100%;height:100%}',
    '.tk-edwin-head{display:flex;align-items:center;gap:10px;padding:10px 14px;background:#131316;border-bottom:1px solid #232328;color:#f5f5f7;font-size:14px}',
    '.tk-edwin-dot{width:12px;height:12px;border-radius:50%;flex:none}',
    '.tk-edwin-title{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.tk-edwin-dirty{color:#ff9f0a;font-size:12.5px;white-space:nowrap}',
    '.tk-edwin-btn{margin-left:auto;background:#1d1d20;color:#f5f5f7;border:1px solid #34343b;border-radius:9px;padding:6px 12px;cursor:pointer;font-size:13px}',
    '.tk-edwin-btn:hover{border-color:#2997ff}',
    '.tk-edwin-btn.save{background:#0071e3;border-color:#0071e3;font-weight:700}',
    '.tk-edwin-btn.icon{margin-left:0;padding:7px 9px;display:inline-flex;align-items:center}',
    '.tk-edwin-body{flex:1;min-height:0;display:flex}',
    '.tk-edwin-code>.tk-editor{flex:1;min-width:0;border:0;border-radius:0}',
    '.tk-edwin-body .tk-editor-area{resize:none;min-height:0}',
    '.tk-edwin-tabs{display:flex;border:1px solid #34343b;border-radius:9px;overflow:hidden;margin-left:6px}',
    '.tk-edwin-tabs button{background:#1d1d20;color:#a1a1a6;border:0;padding:6px 14px;cursor:pointer;font-size:13px}',
    '.tk-edwin-tabs button.on{background:rgba(41,151,255,.22);color:#2997ff;font-weight:700}',
    '.tk-edwin-code{flex:1;min-width:0;display:flex}',
    '.tk-edwin-preview{flex:1;min-width:0;display:none;background:#fff}',
    '.tk-edwin-preview.open{display:flex}',
    '.tk-edwin-preview iframe{flex:1;width:100%;border:0;background:#fff}'
  ].join('\n');

  // Ventana flotante con el editor dentro, tipo VS Code:
  // ThowiEditor.openWindow({ title, filename, value, onSave, onClose })
  // onSave puede devolver una promesa; al resolverse se marca guardado.
  function openWindow(opts) {
    opts = opts || {};
    injectCSS();
    if (!document.getElementById('thowi-editor-win-css')) {
      var st = document.createElement('style');
      st.id = 'thowi-editor-win-css'; st.textContent = WIN_CSS;
      document.head.appendChild(st);
    }
    var back = document.createElement('div');
    back.className = 'tk-edwin-back';
    back.innerHTML =
      '<div class="tk-edwin" role="dialog" aria-modal="true">' +
        '<div class="tk-edwin-head">' +
          '<span class="tk-edwin-dot" style="background:#ff5f57"></span>' +
          '<span class="tk-edwin-dot" style="background:#febc2e"></span>' +
          '<span class="tk-edwin-dot" style="background:#28c840"></span>' +
          '<span class="tk-edwin-title"></span>' +
          '<span class="tk-edwin-tabs" hidden>' +
            '<button type="button" class="tab-code on">Código</button>' +
            '<button type="button" class="tab-preview">Vista previa</button></span>' +
          '<span class="tk-edwin-dirty" hidden>● sin guardar</span>' +
          '<button type="button" class="tk-edwin-btn save">Guardar</button>' +
          '<button type="button" class="tk-edwin-btn icon max" aria-label="Maximizar"></button>' +
          '<button type="button" class="tk-edwin-btn icon close" aria-label="Cerrar"></button>' +
        '</div>' +
        '<div class="tk-edwin-body"><div class="tk-edwin-code"></div>' +
        '<div class="tk-edwin-preview"><iframe title="Vista previa" sandbox="allow-scripts allow-modals"></iframe></div></div>' +
      '</div>';
    document.body.appendChild(back);
    var win = back.querySelector('.tk-edwin');
    var titleEl = back.querySelector('.tk-edwin-title');
    var dirtyEl = back.querySelector('.tk-edwin-dirty');
    titleEl.textContent = opts.title || opts.filename || 'Editor';
    var saved = opts.value || '';
    var confirmClose = false;
    function setDirty() {
      var dirty = ed.value() !== saved;
      dirtyEl.hidden = !dirty;
      if (!dirty) confirmClose = false;
      return dirty;
    }
    function doSave() {
      var v = ed.value();
      var done = function () { saved = v; setDirty(); };
      if (opts.onSave) {
        var r = opts.onSave(v);
        if (r && r.then) r.then(done); else done();
      } else done();
    }
    var ed = mount(back.querySelector('.tk-edwin-code'), {
      value: opts.value, filename: opts.filename, language: opts.language,
      onSave: doSave, onChange: setDirty
    });
    // Pestañas Código | Vista previa (solo HTML, como el Preview de
    // GitHub): opcional, la vista previa ocupa toda el área.
    var isHTML = (opts.language || languageFor(opts.filename || '')) === 'html';
    if (isHTML) {
      var tabs = back.querySelector('.tk-edwin-tabs');
      var codePane = back.querySelector('.tk-edwin-code');
      var previewPane = back.querySelector('.tk-edwin-preview');
      var frame = previewPane.querySelector('iframe');
      tabs.hidden = false;
      tabs.querySelector('.tab-code').addEventListener('click', function () {
        tabs.querySelector('.tab-code').classList.add('on');
        tabs.querySelector('.tab-preview').classList.remove('on');
        previewPane.classList.remove('open');
        codePane.style.display = 'flex';
        ed.focus();
      });
      tabs.querySelector('.tab-preview').addEventListener('click', function () {
        tabs.querySelector('.tab-preview').classList.add('on');
        tabs.querySelector('.tab-code').classList.remove('on');
        frame.srcdoc = ed.value();
        codePane.style.display = 'none';
        previewPane.classList.add('open');
      });
    }
    function close() {
      if (setDirty() && !confirmClose) {
        confirmClose = true;
        dirtyEl.hidden = false;
        dirtyEl.textContent = '● cambios sin guardar: pulsa cerrar otra vez';
        return;
      }
      document.removeEventListener('keydown', onKey);
      back.remove();
      if (opts.onClose) opts.onClose();
    }
    function onKey(ev) { if (ev.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    var svgI = function (paths) {
      return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
    };
    back.querySelector('.max').innerHTML = svgI('<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M16 3h3a2 2 0 0 1 2 2v3"/><path d="M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>');
    back.querySelector('.close').innerHTML = svgI('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>');
    back.querySelector('.save').addEventListener('click', doSave);
    back.querySelector('.close').addEventListener('click', close);
    back.querySelector('.max').addEventListener('click', function () {
      win.classList.toggle('max'); ed.focus();
    });
    back.addEventListener('mousedown', function (ev) { if (ev.target === back) close(); });
    ed.focus();
    return { editor: ed, close: close, save: doSave };
  }

  window.ThowiEditor = { mount: mount, openWindow: openWindow, highlight: highlight, languageFor: languageFor, languages: NAMES };
})();
