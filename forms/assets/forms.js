/* ThowiForms: validación en vivo, switches y subida de archivos del kit.

   <form data-tk-form> se valida solo: required, type=email/url/number,
   min/max, minlength, pattern y data-tk-match="#otroCampo".
   Los errores salen bajo cada campo, sin diálogos del navegador.

   ThowiForms.dropzone(el, { accept: '.zip', maxMB: 50, onChange })
   Zona de arrastrar y soltar con lista de archivos y progreso.
   Sin endpoint simula la subida; con { endpoint, csrf } sube de verdad. */
(function () {
  'use strict';

  function fieldError(input, message) {
    var box = input.parentElement.querySelector('.tk-field-error');
    if (!box) {
      box = document.createElement('p');
      box.className = 'tk-field-error';
      input.parentElement.appendChild(box);
    }
    box.textContent = message || '';
    input.classList.toggle('is-invalid', !!message);
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    return !message;
  }

  function validateField(input) {
    var v = input.value.trim();
    if (input.required && !v) return fieldError(input, 'Este campo es obligatorio.');
    if (!v) return fieldError(input, '');
    if (input.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      return fieldError(input, 'Escribe un correo válido.');
    }
    if (input.type === 'url') {
      try { new URL(v); } catch (e) { return fieldError(input, 'Escribe una URL válida.'); }
    }
    if (input.type === 'number') {
      var n = Number(v);
      if (isNaN(n)) return fieldError(input, 'Escribe un número.');
      if (input.min !== '' && n < Number(input.min)) return fieldError(input, 'Mínimo ' + input.min + '.');
      if (input.max !== '' && n > Number(input.max)) return fieldError(input, 'Máximo ' + input.max + '.');
    }
    if (input.minLength > 0 && v.length < input.minLength) {
      return fieldError(input, 'Mínimo ' + input.minLength + ' caracteres.');
    }
    if (input.pattern && !new RegExp('^(?:' + input.pattern + ')$').test(v)) {
      return fieldError(input, input.dataset.tkPatternMessage || 'El formato no es válido.');
    }
    if (input.dataset.tkMatch) {
      var other = document.querySelector(input.dataset.tkMatch);
      if (other && other.value !== input.value) {
        return fieldError(input, input.dataset.tkMatchMessage || 'No coincide.');
      }
    }
    return fieldError(input, '');
  }

  function enhance(form) {
    if (form.dataset.tkEnhanced) return;
    form.dataset.tkEnhanced = '1';
    form.noValidate = true;
    form.querySelectorAll('input, select, textarea').forEach(function (input) {
      input.addEventListener('blur', function () { validateField(input); });
      input.addEventListener('input', function () {
        if (input.classList.contains('is-invalid')) validateField(input);
      });
    });
    form.addEventListener('submit', function (ev) {
      var firstBad = null;
      form.querySelectorAll('input, select, textarea').forEach(function (input) {
        if (!validateField(input) && !firstBad) firstBad = input;
      });
      if (firstBad) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        firstBad.focus();
        firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, true);
  }

  function fmtSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  }

  function dropzone(el, opts) {
    opts = opts || {};
    var files = [];
    el.innerHTML =
      '<div class="tk-dropzone" tabindex="0" role="button" aria-label="Subir archivos">' +
      '<i class="bi bi-cloud-arrow-up"></i>' +
      '<p><strong>Arrastra tus archivos</strong> o haz clic para elegir</p>' +
      '<span>' + (opts.hint || (opts.maxMB ? 'Máximo ' + opts.maxMB + ' MB por archivo' : '')) + '</span>' +
      '<input type="file" hidden ' + (opts.multiple === false ? '' : 'multiple ') +
      (opts.accept ? 'accept="' + opts.accept + '"' : '') + '></div>' +
      '<div class="tk-upload-list"></div>';
    var zone = el.querySelector('.tk-dropzone');
    var input = el.querySelector('input[type=file]');
    var list = el.querySelector('.tk-upload-list');

    function notify() { if (opts.onChange) opts.onChange(files.map(function (f) { return f.file; })); }
    function add(fileList) {
      Array.prototype.forEach.call(fileList, function (file) {
        if (opts.maxMB && file.size > opts.maxMB * 1024 * 1024) {
          if (window.ThowiModal) ThowiModal.message({ kind: 'error', message: file.name + ' supera los ' + opts.maxMB + ' MB.' });
          return;
        }
        var entry = { file: file, progress: 0 };
        files.push(entry);
        var row = document.createElement('div');
        row.className = 'tk-upload';
        row.innerHTML = '<i class="bi bi-file-earmark"></i><div class="tk-upload-main">' +
          '<span class="tk-upload-name"></span><span class="tk-upload-size">' + fmtSize(file.size) + '</span>' +
          '<span class="tk-upload-bar"><span></span></span></div>' +
          '<button class="tk-icon-btn" type="button" aria-label="Quitar archivo"><i class="bi bi-x-lg"></i></button>';
        row.querySelector('.tk-upload-name').textContent = file.name;
        var bar = row.querySelector('.tk-upload-bar span');
        row.querySelector('button').addEventListener('click', function () {
          files = files.filter(function (f) { return f !== entry; });
          row.remove(); notify();
        });
        list.appendChild(row);
        if (opts.endpoint) {
          var data = new FormData(); data.append(opts.field || 'file', file);
          var xhr = new XMLHttpRequest();
          xhr.open('POST', opts.endpoint);
          if (opts.csrf) xhr.setRequestHeader('X-CSRF-Token', opts.csrf);
          xhr.upload.onprogress = function (ev) {
            if (ev.lengthComputable) bar.style.width = (ev.loaded / ev.total * 100) + '%';
          };
          xhr.onload = function () {
            var ok = xhr.status < 300;
            row.classList.toggle('done', ok);
            if (opts.onDone) opts.onDone(ok, file, xhr);
          };
          xhr.onerror = function () { if (opts.onDone) opts.onDone(false, file, xhr); };
          xhr.send(data);
        } else {
          var timer = setInterval(function () {
            entry.progress = Math.min(100, entry.progress + 4 + Math.random() * 14);
            bar.style.width = entry.progress + '%';
            if (entry.progress >= 100) { clearInterval(timer); row.classList.add('done'); }
          }, 120);
        }
      });
      notify();
    }
    zone.addEventListener('click', function () { input.click(); });
    zone.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); input.click(); }
    });
    input.addEventListener('change', function () { add(input.files); input.value = ''; });
    ['dragenter', 'dragover'].forEach(function (name) {
      zone.addEventListener(name, function (ev) { ev.preventDefault(); zone.classList.add('over'); });
    });
    ['dragleave', 'drop'].forEach(function (name) {
      zone.addEventListener(name, function (ev) { ev.preventDefault(); zone.classList.remove('over'); });
    });
    zone.addEventListener('drop', function (ev) { add(ev.dataTransfer.files); });
    return { files: function () { return files.map(function (f) { return f.file; }); } };
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('form[data-tk-form]').forEach(enhance);
  });

  window.ThowiForms = { enhance: enhance, validateField: validateField, dropzone: dropzone };
})();
