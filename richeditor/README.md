# Editor visual (`richeditor`)

Editor por bloques tipo WordPress en un solo archivo autocontenido
(`assets/richeditor.js`): párrafos, títulos H1–H3, imágenes,
citas, listas, separadores, botones y código, con barra de formato
(negrita, cursiva, enlace). Edita y devuelve HTML.

```js
ThowiRich.openWindow({
  title: 'Editar entrada', html: post.body,
  onSave: function (html) { /* guardar */ }
});
// o incrustado: var ed = ThowiRich.mount(el, { html }); ed.html();
```
