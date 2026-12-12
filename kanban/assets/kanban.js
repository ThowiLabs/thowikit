/* ThowiKanban: tablero de columnas con tarjetas arrastrables.
   ThowiKanban.mount(el, { columns: [{id,title,cards:[{id,title,tag}]}], onMove }) */
(function () {
  'use strict';
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>\"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mount(el, opts) {
    opts = opts || {};
    var columns = opts.columns || [];
    function paint() {
      el.innerHTML = '<div class="tk-kanban">' + columns.map(function (col) {
        return '<section class="tk-kanban-col" data-col="' + esc(col.id) + '">' +
          '<header><strong>' + esc(col.title) + '</strong><span class="tk-chip">' + col.cards.length + '</span></header>' +
          '<div class="tk-kanban-cards">' + col.cards.map(function (card) {
            return '<article class="tk-kanban-card" draggable="true" data-card="' + esc(card.id) + '">' +
              (card.tag ? '<span class="tk-chip info">' + esc(card.tag) + '</span>' : '') +
              '<p>' + esc(card.title) + '</p></article>';
          }).join('') + '</div></section>';
      }).join('') + '</div>';
      el.querySelectorAll('.tk-kanban-card').forEach(function (cardEl) {
        cardEl.addEventListener('dragstart', function (ev) {
          ev.dataTransfer.setData('text/plain', cardEl.dataset.card);
          cardEl.classList.add('dragging');
        });
        cardEl.addEventListener('dragend', function () { cardEl.classList.remove('dragging'); });
      });
      el.querySelectorAll('.tk-kanban-col').forEach(function (colEl) {
        colEl.addEventListener('dragover', function (ev) { ev.preventDefault(); colEl.classList.add('over'); });
        colEl.addEventListener('dragleave', function () { colEl.classList.remove('over'); });
        colEl.addEventListener('drop', function (ev) {
          ev.preventDefault(); colEl.classList.remove('over');
          var cardId = ev.dataTransfer.getData('text/plain');
          var from = null, card = null;
          columns.forEach(function (col) {
            var idx = col.cards.findIndex(function (c) { return String(c.id) === cardId; });
            if (idx >= 0) { from = col; card = col.cards.splice(idx, 1)[0]; }
          });
          var to = columns.find(function (col) { return String(col.id) === colEl.dataset.col; });
          if (card && to) {
            to.cards.push(card);
            if (opts.onMove) opts.onMove(card, from, to);
          }
          paint();
        });
      });
    }
    paint();
    return { columns: function () { return columns; } };
  }
  window.ThowiKanban = { mount: mount };
})();
