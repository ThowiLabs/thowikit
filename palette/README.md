# palette

Paleta de comandos con Ctrl+K / Cmd+K, flechas y Enter.

```js
ThowiPalette.register([
  { group: 'Ir a', title: 'Servidor', hint: 'Métricas en vivo',
    icon: 'bi-hdd-stack', href: '/servidor' },
  { group: 'Acciones', title: 'Crear token', icon: 'bi-key',
    run: function () { /* … */ } }
]);
```
