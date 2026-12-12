/* ThowiModal: modales y mensajes del kit, para no usar nunca los
   diálogos horribles del navegador (confirm/prompt/alert).

   await ThowiModal.confirm({ title, message, confirmText, danger })
   await ThowiModal.prompt({ title, message, label, value, type })
   await ThowiModal.form({ title, bodyHTML, confirmText, validate, value })
   await ThowiModal.message({ title, message, kind }) // info|ok|error
   ThowiModal.toast('Guardado', 'ok')

   Además intercepta formularios con data-tk-confirm="¿Seguro?"
   (y data-tk-confirm-title / data-tk-confirm-danger) para pedir
   confirmación con el modal antes de enviar. */
(function () {
  'use strict';
  var openCount = 0;

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>\"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function open(opts) {
    return new Promise(function (resolve) {
      var overlay = document.createElement('div');
      overlay.className = 'tk-modal-overlay';
      var icon = opts.icon || (opts.danger ? 'bi-exclamation-triangle' :
        opts.kind === 'error' ? 'bi-x-octagon' :
        opts.kind === 'ok' ? 'bi-check-circle' : 'bi-info-circle');
      overlay.innerHTML =
        '<div class="tk-modal" role="dialog" aria-modal="true" aria-label="' + esc(opts.title || 'Mensaje') + '">' +
        '<div class="tk-modal-head">' +
        '<span class="tk-modal-icon' + (opts.danger || opts.kind === 'error' ? ' danger' : opts.kind === 'ok' ? ' ok' : '') + '">' +
        '<i class="bi ' + icon + '"></i></span>' +
        '<h2 class="tk-modal-title">' + esc(opts.title || 'Mensaje') + '</h2>' +
        '<button class="tk-icon-btn ms-auto" type="button" data-close aria-label="Cerrar"><i class="bi bi-x-lg"></i></button>' +
        '</div>' +
        (opts.message ? '<p class="tk-modal-msg">' + esc(opts.message) + '</p>' : '') +
        (opts.bodyHTML || '') +
        '<div class="tk-modal-foot"></div></div>';
      var foot = overlay.querySelector('.tk-modal-foot');
      var previousFocus = document.activeElement;
      openCount++;
      document.body.classList.add('tk-modal-open');
      document.body.appendChild(overlay);
      requestAnimationFrame(function () { overlay.classList.add('show'); });

      function close(result) {
        overlay.classList.remove('show');
        setTimeout(function () {
          overlay.remove();
          if (--openCount <= 0) document.body.classList.remove('tk-modal-open');
          if (previousFocus && previousFocus.focus) previousFocus.focus();
        }, 160);
        document.removeEventListener('keydown', onKey, true);
        resolve(result);
      }
      function onKey(ev) {
        if (ev.key === 'Escape') { ev.preventDefault(); close(opts.dismissValue); }
        if (ev.key === 'Tab') {
          var focusables = overlay.querySelectorAll('button, input, select, textarea, [tabindex]');
          if (!focusables.length) return;
          var first = focusables[0], last = focusables[focusables.length - 1];
          if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
          else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
        }
      }
      document.addEventListener('keydown', onKey, true);
      overlay.addEventListener('mousedown', function (ev) {
        if (ev.target === overlay) close(opts.dismissValue);
      });
      overlay.querySelector('[data-close]').addEventListener('click', function () {
        close(opts.dismissValue);
      });

      (opts.actions || [{ label: 'Entendido', value: true, primary: true }]).forEach(function (action) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn ' + (action.danger ? 'btn-danger' : action.primary ? 'btn-solid' : 'btn-ghost');
        b.textContent = action.label;
        b.addEventListener('click', async function () {
          if (action.validate && !(await action.validate(overlay))) return;
          close(typeof action.value === 'function' ? action.value(overlay) : action.value);
        });
        foot.appendChild(b);
      });

      var focusTarget = overlay.querySelector('[data-autofocus]') ||
        overlay.querySelector('.tk-modal-foot .btn-solid, .tk-modal-foot .btn-danger') ||
        overlay.querySelector('button');
      if (focusTarget) focusTarget.focus();
      if (opts.onOpen) opts.onOpen(overlay, close);
    });
  }

  function confirmDialog(opts) {
    opts = typeof opts === 'string' ? { message: opts } : (opts || {});
    return open({
      title: opts.title || '¿Seguro?',
      message: opts.message || '',
      danger: opts.danger,
      icon: opts.icon,
      dismissValue: false,
      actions: [
        { label: opts.cancelText || 'Cancelar', value: false },
        { label: opts.confirmText || 'Confirmar', value: true, primary: !opts.danger, danger: opts.danger }
      ]
    });
  }

  function promptDialog(opts) {
    opts = opts || {};
    return open({
      title: opts.title || 'Escribe un valor',
      message: opts.message || '',
      icon: opts.icon || 'bi-pencil-square',
      dismissValue: null,
      bodyHTML: '<label class="form-label" for="tkModalInput">' + esc(opts.label || 'Valor') + '</label>' +
        '<input class="form-control" id="tkModalInput" data-autofocus type="' + esc(opts.type || 'text') + '"' +
        (opts.min != null ? ' min="' + esc(opts.min) + '"' : '') +
        (opts.max != null ? ' max="' + esc(opts.max) + '"' : '') +
        ' value="' + esc(opts.value == null ? '' : opts.value) + '">' +
        (opts.hint ? '<p class="form-text">' + esc(opts.hint) + '</p>' : ''),
      actions: [
        { label: opts.cancelText || 'Cancelar', value: null },
        { label: opts.confirmText || 'Guardar', primary: true, value: function (overlay) {
            return overlay.querySelector('#tkModalInput').value;
          } }
      ],
      onOpen: function (overlay, close) {
        var input = overlay.querySelector('#tkModalInput');
        input.select();
        input.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') { ev.preventDefault(); close(input.value); }
        });
      }
    });
  }


  /* Formulario en modal: la forma estándar de crear/editar junto a una
     tabla. La página muestra solo un botón; el form vive aquí.
     await ThowiModal.form({ title, bodyHTML, confirmText, onOpen,
       validate(overlay) -> bool, value(overlay) -> datos })
     Devuelve value(overlay) o null si se cancela. Sin value, devuelve
     un objeto con los campos por name/id. */
  function formDialog(opts) {
    opts = opts || {};
    return open({
      title: opts.title || 'Formulario',
      message: opts.message || '',
      icon: opts.icon || 'bi-plus-lg',
      dismissValue: null,
      bodyHTML: '<form data-tk-form novalidate>' + (opts.bodyHTML || '') + '</form>',
      actions: [
        { label: opts.cancelText || 'Cancelar', value: null },
        { label: opts.confirmText || 'Guardar', primary: true,
          validate: function (overlay) {
            var form = overlay.querySelector('form');
            var firstBad = null;
            form.querySelectorAll('input, select, textarea').forEach(function (input) {
              if (window.ThowiForms && !ThowiForms.validateField(input) && !firstBad) firstBad = input;
            });
            if (firstBad) { firstBad.focus(); return false; }
            return opts.validate ? opts.validate(overlay) : true;
          },
          value: function (overlay) {
            if (opts.value) return opts.value(overlay);
            var data = {};
            overlay.querySelectorAll('input, select, textarea').forEach(function (input) {
              var key = input.name || input.id;
              if (key) data[key] = input.type === 'checkbox' ? input.checked : input.value;
            });
            return data;
          } }
      ],
      onOpen: function (overlay, close) {
        var form = overlay.querySelector('form');
        if (window.ThowiForms) ThowiForms.enhance(form);
        form.addEventListener('submit', function (ev) { ev.preventDefault(); });
        var first = form.querySelector('input, select, textarea');
        if (first) first.focus();
        if (opts.onOpen) opts.onOpen(overlay, close);
      }
    });
  }

  function message(opts) {
    opts = typeof opts === 'string' ? { message: opts } : (opts || {});
    return open({
      title: opts.title || (opts.kind === 'error' ? 'Algo salió mal' : 'Mensaje'),
      message: opts.message || '',
      kind: opts.kind || 'info',
      dismissValue: true,
      actions: [{ label: opts.confirmText || 'Entendido', value: true, primary: true }]
    });
  }

  var toastBox = null;
  function toast(text, kind) {
    if (!toastBox) {
      toastBox = document.createElement('div');
      toastBox.className = 'tk-toasts';
      toastBox.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastBox);
    }
    var t = document.createElement('div');
    t.className = 'tk-toast ' + (kind || 'ok');
    t.innerHTML = '<i class="bi ' + (kind === 'error' ? 'bi-x-octagon' : 'bi-check-circle') + '"></i><span></span>';
    t.querySelector('span').textContent = text;
    toastBox.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('show'); });
    setTimeout(function () {
      t.classList.remove('show');
      setTimeout(function () { t.remove(); }, 220);
    }, 3600);
  }

  /* Confirmación declarativa para formularios del panel. */
  document.addEventListener('submit', function (ev) {
    var form = ev.target;
    if (!form.dataset || !form.dataset.tkConfirm || form.dataset.tkConfirmed) return;
    ev.preventDefault();
    confirmDialog({
      title: form.dataset.tkConfirmTitle || '¿Seguro?',
      message: form.dataset.tkConfirm,
      confirmText: form.dataset.tkConfirmText || 'Confirmar',
      danger: form.hasAttribute('data-tk-confirm-danger')
    }).then(function (ok) {
      if (ok) { form.dataset.tkConfirmed = '1'; form.requestSubmit(); }
    });
  }, true);

  window.ThowiModal = {
    open: open, confirm: confirmDialog, prompt: promptDialog, form: formDialog,
    message: message, toast: toast
  };
})();
