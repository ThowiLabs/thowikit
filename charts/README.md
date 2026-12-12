# charts

Gráficas interactivas en SVG puro, sin librerías: **donut** (leyenda que
activa/desactiva porciones, tooltip, centro con total o porción),
**gauge** con umbrales de color, **líneas en vivo** (crosshair, tooltip
multi-serie, series conmutables) y **barras** animadas.

```js
var donut = ThowiCharts.donut(el, [
  {label: 'Usado', value: 62}, {label: 'Libre', value: 38}
], {centerLabel: 'disco', format: v => v + ' GB'});
donut.update(nuevos); // en vivo, conserva la leyenda

ThowiCharts.gauge(el, 43, {max: 100, label: 'CPU', format: v => v + '%'});
ThowiCharts.line(el, [{label: 'CPU %', points: [{label: '10:00', value: 12}]}], {yMax: 100});
ThowiCharts.bars(el, [{label: 'nginx', value: 8.2}]);
```

Sirve `charts.JS()` y enlaza el CSS de `design` (clases `tk-*`).
