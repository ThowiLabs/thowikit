# modals

Modales y mensajes con el estilo del kit. **Nunca** `confirm()`,
`prompt()` ni `alert()` del navegador.

```js
if (await ThowiModal.confirm({
  title: 'Eliminar regla', message: '¿Eliminar la regla 3 (8080/tcp)?',
  confirmText: 'Eliminar', danger: true
})) { /* … */ }

var nice = await ThowiModal.prompt({
  title: 'Cambiar prioridad', label: 'Prioridad (nice)',
  type: 'number', min: -20, max: 19, value: 0,
  hint: '-20 máxima, 19 mínima'
}); // null si cancela

await ThowiModal.message({ kind: 'error', message: 'No se pudo guardar.' });
ThowiModal.toast('Regla creada.'); // mensaje breve de éxito

// Crear/editar junto a una tabla: botón en la página + formulario en modal.
// Nunca pegues el formulario de creación encima de la tabla.
var data = await ThowiModal.form({
  title: 'Crear usuario', confirmText: 'Crear usuario',
  bodyHTML:
    '<div class="mb-3"><label class="form-label" for="userName">Usuario</label>' +
    '<input class="form-control" id="userName" required></div>' +
    '<label class="tk-switch"><input type="checkbox" id="userSudo"><span></span> Con sudo</label>'
}); // { userName, userSudo } o null si cancela; valida con forms
```

Formularios del panel, sin JS propio:

```html
<form method="post" action="/tokens/3/revocar"
      data-tk-confirm="El agente con este token dejará de conectar."
      data-tk-confirm-title="Revocar token"
      data-tk-confirm-text="Revocar" data-tk-confirm-danger>
```

Esc y clic fuera cancelan; el foco queda atrapado en el modal y
vuelve a donde estaba al cerrar. Estilos en `design` (`tk-modal-*`,
`tk-toast`).
