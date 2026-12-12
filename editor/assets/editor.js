/* ThowiEditor: editor de código ligero del kit, sin librerías.
   Números de línea, Tab que indenta y guardado con Ctrl+S.

   var ed = ThowiEditor.mount(el, { value: '...', onSave: function (v) {} });
   ed.value() / ed.setValue(v) */
(function () {
  'use strict';
  function mount(el, opts) {
    opts = opts || {};
    el.innerHTML = '<div class="tk-editor"><div class="tk-editor-gutter" aria-hidden="true"></div>' +
      '<textarea class="tk-editor-area" spellcheck="false" aria-label="Editor de código"></textarea></div>';
    var area = el.querySelector('.tk-editor-area');
    var gutter = el.querySelector('.tk-editor-gutter');
    area.value = opts.value || '';
    function paintGutter() {
      var lines = area.value.split('\n').length;
      var html = '';
      for (var i = 1; i <= lines; i++) html += '<span>' + i + '</span>';
      gutter.innerHTML = html;
      gutter.scrollTop = area.scrollTop;
    }
    area.addEventListener('input', paintGutter);
    area.addEventListener('scroll', function () { gutter.scrollTop = area.scrollTop; });
    area.addEventListener('keydown', function (ev) {
      if (ev.key === 'Tab') {
        ev.preventDefault();
        var start = area.selectionStart;
        area.setRangeText('  ', start, area.selectionEnd, 'end');
        paintGutter();
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') {
        ev.preventDefault();
        if (opts.onSave) opts.onSave(area.value);
      }
    });
    paintGutter();
    return {
      value: function () { return area.value; },
      setValue: function (v) { area.value = v || ''; paintGutter(); },
      focus: function () { area.focus(); }
    };
  }
  window.ThowiEditor = { mount: mount };
})();
