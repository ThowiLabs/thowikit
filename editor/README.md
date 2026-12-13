# editor

Editor de código tipo VS Code, sin librerías y **en un solo archivo**
(`assets/editor.js`, incluye su CSS): resaltado de sintaxis por
lenguaje, números de línea con línea activa resaltada, barra de
estado (lenguaje, Ln/Col, indentación), Tab/Shift+Tab para indentar,
Ctrl+S para guardar, Ctrl+/ para comentar, Enter con autoindentación
y cierre automático de pares `() [] {} "" '' `` `.

## Copiarlo a otro proyecto

Copia `assets/editor.js` tal cual y cárgalo; no necesita el resto del
kit ni CSS aparte:

```html
<script src="editor.js"></script>
<div id="editor"></div>
<script>
  var ed = ThowiEditor.mount(document.getElementById('editor'), {
    value: codigo,
    filename: 'main.go',          // detecta el lenguaje por extensión
    // language: 'go',            // o fuérzalo: go, javascript, typescript,
    //                            // html, css, json, python, php, sql, shell,
    //                            // markdown, yaml, toml, ini, xml, texto
    onSave: function (v) { /* Ctrl+S */ },
    onChange: function (v) {}
  });
  ed.value(); ed.setValue(nuevo); ed.setLanguage('python'); ed.focus();
</script>
```

En ventana flotante tipo VS Code (maximizar, aviso de cambios sin
guardar, Esc cierra):

```js
ThowiEditor.openWindow({ title: 'main.go', filename: 'main.go', value: codigo,
  onSave: function (v) { return guardar(v); } }); // promesa = marca guardado
```

Opciones: `tabSize` (defecto 2; en Go indenta con tabulaciones),
`height`, `readOnly`, `statusBar: false` para ocultar la barra.

Solo colorear (vista de lectura, sin editor):

```js
pre.innerHTML = ThowiEditor.highlight(codigo, 'go');
ThowiEditor.languageFor('app.js'); // 'javascript'
```

En Go, el paquete embebe el mismo archivo:
`editor.JS()` devuelve los bytes para servirlos donde quieras.
