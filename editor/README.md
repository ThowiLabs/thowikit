# editor

Editor de código ligero sin librerías: números de línea sincronizados,
Tab que indenta y Ctrl+S para guardar.

```js
var ed = ThowiEditor.mount(el, {
  value: contenido,
  onSave: function (v) { /* guardar */ }
});
```
