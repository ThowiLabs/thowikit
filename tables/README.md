# tables

Tabla con **paginación**, búsqueda, orden por columna y tamaño de
página, todo en el navegador y sin dependencias. Estilos del
componente `design` (`tk-table`, `tk-pagination`).

```html
<div id="miTabla"></div>
<script src="/kit/assets/tables.js"></script>
<script>
  var tabla = ThowiTable.mount(document.getElementById('miTabla'), {
    columns: [
      { key: 'pid', label: 'PID', sortable: true, className: 'tk-mono' },
      { key: 'name', label: 'Proceso', sortable: true },
      { key: 'cpu', label: 'CPU', sortable: true,
        render: function (r) { return r.cpu.toFixed(1) + '%'; } }
    ],
    rows: procesos, pageSize: 10, pageSizes: [5, 10, 25, 50],
    searchKeys: ['name', 'pid'], emptyText: 'Sin resultados.'
  });
  tabla.setRows(nuevosProcesos); // conserva página, búsqueda y orden
</script>
```

- Paginación con anterior/siguiente, números con elipsis y
  «Mostrando 1–10 de 42».
- `render(row)` devuelve HTML: escapa datos de usuario antes.
- Sin `render` se muestra `row[key]` como texto.
- `search: false` quita el buscador.
