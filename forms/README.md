# forms

Validación en vivo y subida de archivos con el estilo del kit.

```html
<form data-tk-form method="post">
  <label class="form-label">Correo</label>
  <input class="form-control" type="email" required>
  <input class="form-control" type="password" id="pass" minlength="8" required>
  <input class="form-control" type="password" data-tk-match="#pass"
         data-tk-match-message="Las contraseñas no coinciden." required>
</form>
```

Valida `required`, email, URL, número con min/max, `minlength`,
`pattern` y `data-tk-match`. Errores bajo cada campo, foco al primero.

Switch: `<label class="tk-switch"><input type="checkbox"><span></span> Texto</label>`

Subida: `ThowiForms.dropzone(el, { maxMB: 50, accept: '.zip' })`;
con `{ endpoint, csrf }` sube de verdad con progreso real, sin
endpoint simula la subida (plantillas). `field` cambia el nombre del
campo multipart (defecto `file`) y `onDone(ok, file, xhr)` avisa al
terminar cada subida real.
