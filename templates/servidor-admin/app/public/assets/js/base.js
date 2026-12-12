/* Base MCP · Interacciones del panel — botón de contraseña (acepta data-toggle-pass).
   Estados: carga en envíos, aria-pressed en toggles, gráfica neutra. */
document.addEventListener("DOMContentLoaded", () => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* ---------- Toast ---------- */
  const toastEl = $("#appToast");
  const toastBody = $("#appToastBody");
  const toast = toastEl && window.bootstrap ? new bootstrap.Toast(toastEl, { delay: 3400 }) : null;
  function notify(msg) {
    if (toastBody) toastBody.textContent = msg;
    if (toast) toast.show();
  }
  window.notify = notify;
  if (window.bootstrap) $$('[data-bs-toggle="tooltip"]').forEach(el => new bootstrap.Tooltip(el));

  /* ---------- Estado de carga ---------- */
  function setLoading(btn, on) {
    if (!btn) return;
    btn.classList.toggle("is-loading", on);
    btn.disabled = on;
    btn.setAttribute("aria-busy", on ? "true" : "false");
  }
  function submitBtn(form, ev) {
    return (ev && ev.submitter) || form.querySelector('[type="submit"]');
  }

  /* ---------- Copiar al portapapeles ---------- */
  async function copyText(text, btn) {
    try {
      await navigator.clipboard.writeText(text);
      notify("Copiado al portapapeles");
      if (btn) {
        const icon = btn.querySelector("i");
        if (icon) {
          const old = icon.className;
          icon.className = "bi bi-check-lg";
          setTimeout(() => { icon.className = old; }, 1600);
        }
      }
    } catch (e) {
      notify("No se pudo copiar; selecciona el texto manualmente");
    }
  }
  $$("[data-copy]").forEach((btn) => btn.addEventListener("click", () => copyText(btn.dataset.copy, btn)));
  $$("[data-copy-from]").forEach((btn) => btn.addEventListener("click", () => {
    const el = document.getElementById(btn.dataset.copyFrom);
    if (el) copyText(el.value || el.textContent.trim(), btn);
  }));

  /* ---------- Buscador global: tecla / ---------- */
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")) {
      const s = $("#globalSearch");
      if (s) { ev.preventDefault(); s.focus(); }
    }
  });

  // Buscador global: páginas, archivos, dominios y secciones (GET /buscar).
  const searchInput = document.getElementById('globalSearch');
  const searchBox = document.getElementById('searchResults');
  if (searchInput && searchBox) {
    let items = [], active = -1, timer = null, seq = 0;
    const close = () => { searchBox.hidden = true; searchInput.setAttribute('aria-expanded', 'false'); active = -1; };
    const render = () => {
      searchBox.replaceChildren();
      if (!items.length) {
        const empty = document.createElement('div');
        empty.className = 'search-empty';
        empty.textContent = 'Sin resultados para tu búsqueda.';
        searchBox.appendChild(empty);
      }
      let lastGroup = '';
      items.forEach((item, i) => {
        if (item.group !== lastGroup) {
          lastGroup = item.group;
          const g = document.createElement('div');
          g.className = 'search-group';
          g.textContent = item.group;
          searchBox.appendChild(g);
        }
        const a = document.createElement('a');
        a.className = 'search-item' + (i === active ? ' active' : '');
        a.href = item.href;
        a.setAttribute('role', 'option');
        const icon = document.createElement('i');
        icon.className = 'bi ' + (item.icon || 'bi-search');
        const title = document.createElement('span');
        title.textContent = item.title;
        a.append(icon, title);
        if (item.hint) {
          const hint = document.createElement('span');
          hint.className = 'hint';
          hint.textContent = item.hint;
          a.appendChild(hint);
        }
        a.addEventListener('mouseenter', () => { active = i; render(); });
        searchBox.appendChild(a);
      });
      searchBox.hidden = false;
      searchInput.setAttribute('aria-expanded', 'true');
    };
    const run = async () => {
      const q = searchInput.value.trim();
      if (q.length < 2) { close(); return; }
      const mySeq = ++seq;
      searchBox.innerHTML = '<div class="search-skel" aria-hidden="true">' +
        '<span class="tk-skel" style="width:72%"></span>' +
        '<span class="tk-skel" style="width:54%"></span>' +
        '<span class="tk-skel" style="width:63%"></span></div>';
      searchBox.hidden = false;
      searchInput.setAttribute('aria-expanded', 'true');
      try {
        const res = await fetch('/buscar?q=' + encodeURIComponent(q), { headers: { Accept: 'application/json' } });
        if (!res.ok || mySeq !== seq) return;
        const data = await res.json();
        items = data.items || [];
        active = items.length ? 0 : -1;
        render();
      } catch (e) { /* sin conexión: se mantiene cerrado */ }
    };
    searchInput.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 180); });
    searchInput.addEventListener('focus', () => { if (searchInput.value.trim().length >= 2) run(); });
    searchInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (!items.length) return;
        active = ev.key === 'ArrowDown' ? Math.min(active + 1, items.length - 1) : Math.max(active - 1, 0);
        render();
      } else if (ev.key === 'Enter') {
        if (active >= 0 && items[active]) { ev.preventDefault(); location.href = items[active].href; }
      } else if (ev.key === 'Escape') {
        close(); searchInput.blur();
      }
    });
    document.addEventListener('click', (ev) => { if (!searchBox.contains(ev.target) && ev.target !== searchInput) close(); });
    document.addEventListener('keydown', (ev) => {
      const tag = (document.activeElement || {}).tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((ev.key === '/' && !typing) || ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k')) {
        ev.preventDefault(); searchInput.focus(); searchInput.select();
      }
    });
  }

  /* ---------- Auth: mostrar contraseña y fuerza ---------- */
  $$("[data-toggle-password], [data-toggle-pass]").forEach((btn) => btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.togglePassword || btn.dataset.togglePass);
    if (!input) return;
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.setAttribute("aria-label", show ? "Ocultar contraseña" : "Mostrar contraseña");
    btn.setAttribute("aria-pressed", show ? "true" : "false");
    const icon = btn.querySelector("i");
    if (icon) icon.className = show ? "bi bi-eye-slash" : "bi bi-eye";
  }));
  const regPassword = $("#regPassword");
  if (regPassword) {
    const bar = $("#strengthBar");
    const label = $("#strengthLabel");
    regPassword.addEventListener("input", () => {
      const v = regPassword.value;
      let score = 0;
      if (v.length >= 8) score++;
      if (v.length >= 12) score++;
      if (/[A-Z]/.test(v) && /[a-z]/.test(v)) score++;
      if (/\d/.test(v)) score++;
      if (/[^A-Za-z0-9]/.test(v)) score++;
      const pct = [0, 20, 40, 60, 80, 100][score];
      const texts = ["Escribe una contraseña", "Débil", "Aceptable", "Buena", "Fuerte", "Excelente"];
      if (bar) { bar.style.width = pct + "%"; bar.parentElement.setAttribute("aria-valuenow", pct); }
      if (label) label.textContent = "Seguridad: " + texts[score] + " (mínimo 10 caracteres)";
      if (v && v.length < 10) regPassword.setAttribute("aria-invalid", "true");
      else regPassword.removeAttribute("aria-invalid");
    });
  }
});

/* ===== Panel v4: interacciones según las decisiones ===== */
(function () {
  'use strict';

  function randKey(len) {
    var chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    var out = '';
    var arr = new Uint32Array(len);
    if (window.crypto && crypto.getRandomValues) { crypto.getRandomValues(arr); }
    for (var i = 0; i < len; i++) { out += chars[(arr[i] || Math.floor(Math.random() * 1e9)) % chars.length]; }
    return out;
  }

  /* Setup y registro: formularios reales (POST al servidor) */



})();
// Barra lateral: colapsable en PC (con memoria) y cajón en tablet/móvil
(() => {
  const btn = document.getElementById('sidebarToggle');
  if (!btn) return;
  const root = document.documentElement;
  const isDesktop = () => window.matchMedia('(min-width: 992px)').matches;
  const sync = () => {
    const collapsed = root.classList.contains('sidebar-collapsed');
    btn.setAttribute('aria-expanded', String(!collapsed));
    btn.setAttribute('aria-label', collapsed ? 'Mostrar barra lateral' : 'Ocultar barra lateral');
    btn.title = (collapsed ? 'Mostrar barra lateral' : 'Ocultar barra lateral') + ' (Ctrl+B)';
    const icon = btn.querySelector('i');
    if (icon) icon.className = collapsed ? 'bi bi-layout-sidebar' : 'bi bi-layout-sidebar-inset';
  };
  const toggle = () => {
    if (isDesktop()) {
      root.classList.toggle('sidebar-collapsed');
      try { localStorage.setItem('app-sidebar', root.classList.contains('sidebar-collapsed') ? 'collapsed' : 'expanded'); } catch (e) { /* sin almacenamiento */ }
      sync();
    } else {
      const el = document.getElementById('sidebarOffcanvas');
      if (el && window.bootstrap) bootstrap.Offcanvas.getOrCreateInstance(el).toggle();
    }
  };
  btn.addEventListener('click', toggle);
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      if (e.target.closest('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      toggle();
    }
  });
  document.querySelectorAll('#sidebarOffcanvas .nav-link').forEach(link => {
    link.addEventListener('click', () => {
      const el = document.getElementById('sidebarOffcanvas');
      if (el && window.bootstrap) bootstrap.Offcanvas.getOrCreateInstance(el).hide();
    });
  });
  sync();
})();

// Facturación admin: modales de pago y cambio de plan
(() => {
  const wire = (selector, modalId, formId, nameId, action) => {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    document.querySelectorAll(selector).forEach(btn => {
      btn.addEventListener('click', () => {
        document.getElementById(formId).action = action(btn.dataset.accountId);
        document.getElementById(nameId).textContent = btn.dataset.accountName;
        bootstrap.Modal.getOrCreateInstance(modal).show();
      });
    });
  };
  wire('[data-passreset]', 'passModal', 'passForm', 'passAccountName', id => `/admin/cuentas/${id}/password`);
  document.querySelectorAll('[data-restore-backup]').forEach(btn => btn.addEventListener('click', () => { document.getElementById('restoreForm').action = '/admin/sistema/backup/' + btn.dataset.restoreBackup + '/restaurar'; document.getElementById('restoreName').textContent = btn.dataset.restoreBackup; bootstrap.Modal.getOrCreateInstance(document.getElementById('restoreModal')).show(); }));
})();


/* Conexión guiada: pasos, token temporal, espera y éxito */
(function () {
  var shell = document.getElementById('connectShell');
  if (!shell) return;
  var csrf = shell.dataset.csrf || '';
  var steps = Array.prototype.slice.call(shell.querySelectorAll('.connect-step'));
  var dots = Array.prototype.slice.call(shell.querySelectorAll('.connect-progress li'));
  var tokenId = null, pollTimer = null, countdownTimer = null, secondsLeft = 0;
  function showStep(n) {
    steps.forEach(function (s) { s.classList.toggle('is-active', +s.dataset.step === n); });
    dots.forEach(function (d, i) {
      d.classList.toggle('is-active', i === n - 1);
      d.classList.toggle('is-done', i < n - 1 || n === 4);
    });
  }
  function startCountdown() {
    var el = document.getElementById('connectCountdown');
    clearInterval(countdownTimer);
    countdownTimer = setInterval(function () {
      secondsLeft = Math.max(0, secondsLeft - 1);
      var m = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
      var s = String(secondsLeft % 60).padStart(2, '0');
      if (el) el.textContent = m + ':' + s;
      if (secondsLeft <= 0) clearInterval(countdownTimer);
    }, 1000);
  }
  function generateToken() {
    ['connectUrl', 'connectToken', 'connectUrlToken'].forEach(function (id) {
      var el = document.getElementById(id); if (el) el.classList.add('tk-skel-input');
    });
    var body = new URLSearchParams(); body.set('_token', csrf);
    return fetch('/conectar/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        tokenId = d.token_id;
        document.getElementById('connectUrl').value = d.url;
        document.getElementById('connectToken').value = d.token;
        var ut = document.getElementById('connectUrlToken'); if (ut) ut.value = d.url_token || '';
        secondsLeft = d.expires_in || 1800;
        startCountdown();
        showStep(2);
      })
      .finally(function () {
        ['connectUrl', 'connectToken', 'connectUrlToken'].forEach(function (id) {
          var el = document.getElementById(id); if (el) el.classList.remove('tk-skel-input');
        });
      });
  }
  function poll() {
    if (!tokenId) return;
    fetch('/conectar/estado?id=' + tokenId).then(function (r) { return r.json(); }).then(function (d) {
      if (d.connected) {
        clearInterval(pollTimer); clearInterval(countdownTimer);
        showStep(4);
      } else if (d.expired || d.revoked) {
        clearInterval(pollTimer);
        document.getElementById('connectExpired').hidden = false;
        document.getElementById('connectWaitingText').textContent = 'Este token ya no sirve porque expiró sin usarse.';
      }
    }).catch(function () {});
  }
  var start = document.getElementById('btnStartConnect');
  if (start) start.addEventListener('click', function () { start.disabled = true; generateToken().finally(function () { start.disabled = false; }); });
  var waiting = document.getElementById('btnWaiting');
  if (waiting) waiting.addEventListener('click', function () {
    showStep(3);
    poll();
    clearInterval(pollTimer);
    pollTimer = setInterval(poll, 3000);
  });
  var regen = document.getElementById('btnRegenerate');
  if (regen) regen.addEventListener('click', function () {
    document.getElementById('connectExpired').hidden = true;
    generateToken();
  });
  shell.querySelectorAll('[data-suggestion]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      var done = function () { document.getElementById('suggestionCopied').hidden = false; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(chip.dataset.suggestion).then(done, done);
      else done();
    });
  });

})();
