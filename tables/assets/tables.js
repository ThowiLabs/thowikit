/* ThowiTable: tabla con paginación, búsqueda y orden en el navegador.
   Sin dependencias; usa las clases tk-table del componente design.

   ThowiTable.mount(el, {
     columns: [{ key, label, sortable, className, render(row) }],
     rows: [...], pageSize: 10, pageSizes: [5, 10, 25, 50],
     search: true, searchKeys: ['name'], emptyText: 'Sin resultados'
   }) -> { setRows(rows), refresh() }

   render(row) puede devolver texto o HTML (responsabilidad de quien
   lo usa escapar datos de usuario). Sin render se muestra row[key]. */
(function () {
  'use strict';
  function mount(el, opts) {
    opts = opts || {};
    var columns = opts.columns || [];
    var rows = opts.rows || [];
    var pageSize = opts.pageSize || 10;
    var pageSizes = opts.pageSizes || [5, 10, 25, 50];
    var page = 1;
    var query = '';
    var sortKey = null, sortDir = 1;

    el.innerHTML =
      (opts.search === false ? '' :
        '<div class="tk-table-tools">' +
        '<input class="form-control tk-table-search" type="search" ' +
        'placeholder="' + (opts.searchPlaceholder || 'Buscar…') + '" aria-label="Buscar en la tabla">' +
        '</div>') +
      '<div class="table-responsive"><table class="tk-table">' +
      '<thead><tr></tr></thead><tbody></tbody></table></div>' +
      '<div class="tk-table-foot">' +
      '<span class="tk-table-info" aria-live="polite"></span>' +
      '<label class="tk-table-size">Por página ' +
      '<select class="form-select form-select-sm" aria-label="Filas por página">' +
      pageSizes.map(function (n) {
        return '<option value="' + n + '"' + (n === pageSize ? ' selected' : '') + '>' + n + '</option>';
      }).join('') + '</select></label>' +
      '<nav class="tk-pagination" aria-label="Paginación"></nav>' +
      '</div>';

    var theadRow = el.querySelector('thead tr');
    var tbody = el.querySelector('tbody');
    var info = el.querySelector('.tk-table-info');
    var nav = el.querySelector('.tk-pagination');
    var sizeSel = el.querySelector('.tk-table-size select');
    var searchInput = el.querySelector('.tk-table-search');

    columns.forEach(function (col) {
      var th = document.createElement('th');
      if (col.className) th.className = col.className;
      if (col.sortable) {
        th.classList.add('tk-sortable');
        th.setAttribute('role', 'button');
        th.setAttribute('tabindex', '0');
        th.title = 'Ordenar por ' + col.label;
        var toggle = function () {
          if (sortKey === col.key) sortDir = -sortDir;
          else { sortKey = col.key; sortDir = 1; }
          paint();
        };
        th.addEventListener('click', toggle);
        th.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(); }
        });
      }
      th.dataset.key = col.key;
      th.textContent = col.label;
      theadRow.appendChild(th);
    });

    function filtered() {
      var list = rows.slice();
      if (query) {
        var keys = opts.searchKeys || columns.map(function (c) { return c.key; });
        list = list.filter(function (row) {
          return keys.some(function (k) {
            return String(row[k] == null ? '' : row[k]).toLowerCase().indexOf(query) >= 0;
          });
        });
      }
      if (sortKey) {
        list.sort(function (a, b) {
          var va = a[sortKey], vb = b[sortKey];
          if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * sortDir;
          return String(va == null ? '' : va).localeCompare(String(vb == null ? '' : vb)) * sortDir;
        });
      }
      return list;
    }

    function pageButtons(totalPages) {
      var out = [];
      function btn(label, target, optsBtn) {
        optsBtn = optsBtn || {};
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'tk-page-btn' + (optsBtn.active ? ' active' : '');
        b.innerHTML = label;
        b.disabled = !!optsBtn.disabled;
        if (optsBtn.label) b.setAttribute('aria-label', optsBtn.label);
        if (optsBtn.active) b.setAttribute('aria-current', 'page');
        if (!optsBtn.disabled && !optsBtn.active) {
          b.addEventListener('click', function () { page = target; paint(); });
        }
        out.push(b);
      }
      btn('<i class="bi bi-chevron-left"></i>', page - 1, { disabled: page <= 1, label: 'Página anterior' });
      var pages = [];
      for (var i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) pages.push(i);
        else if (pages[pages.length - 1] !== '…') pages.push('…');
      }
      pages.forEach(function (p) {
        if (p === '…') {
          var span = document.createElement('span');
          span.className = 'tk-page-ellipsis';
          span.textContent = '…';
          out.push(span);
        } else {
          btn(String(p), p, { active: p === page, label: 'Página ' + p });
        }
      });
      btn('<i class="bi bi-chevron-right"></i>', page + 1, { disabled: page >= totalPages, label: 'Página siguiente' });
      return out;
    }

    function paint() {
      var list = filtered();
      var totalPages = Math.max(1, Math.ceil(list.length / pageSize));
      if (page > totalPages) page = totalPages;
      if (page < 1) page = 1;
      var start = (page - 1) * pageSize;
      var slice = list.slice(start, start + pageSize);

      Array.prototype.forEach.call(theadRow.children, function (th) {
        var col = columns.find(function (c) { return c.key === th.dataset.key; });
        th.textContent = col.label + (sortKey === col.key ? (sortDir === 1 ? ' ↑' : ' ↓') : '');
      });

      tbody.innerHTML = '';
      if (!slice.length) {
        var tr = document.createElement('tr');
        var td = document.createElement('td');
        td.colSpan = columns.length;
        td.className = 'tk-muted';
        td.textContent = opts.emptyText || 'Sin resultados.';
        tr.appendChild(td);
        tbody.appendChild(tr);
      }
      slice.forEach(function (row) {
        var tr = document.createElement('tr');
        columns.forEach(function (col) {
          var td = document.createElement('td');
          if (col.className) td.className = col.className;
          if (col.render) td.innerHTML = col.render(row);
          else td.textContent = row[col.key] == null ? '—' : row[col.key];
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });

      info.textContent = list.length
        ? 'Mostrando ' + (start + 1) + '–' + (start + slice.length) + ' de ' + list.length
        : 'Sin resultados';
      nav.innerHTML = '';
      pageButtons(totalPages).forEach(function (b) { nav.appendChild(b); });
    }

    if (searchInput) {
      var timer = null;
      searchInput.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          query = searchInput.value.trim().toLowerCase();
          page = 1;
          paint();
        }, 160);
      });
    }
    sizeSel.addEventListener('change', function () {
      pageSize = parseInt(sizeSel.value, 10);
      page = 1;
      paint();
    });

    paint();
    return {
      setRows: function (next) { rows = next || []; paint(); },
      refresh: paint,
      page: function () { return page; }
    };
  }

  window.ThowiTable = { mount: mount };
})();
