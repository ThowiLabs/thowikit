# drive

Explorador de archivos tipo Google Drive en el estilo del kit, sin
librerías y en **un solo archivo** (`assets/drive.js`, incluye su
CSS). Pensado para proyectos tipo nube privada: conectas tu API
con callbacks y solo aparecen las acciones que realmente tienes.

```html
<script src="drive.js"></script>
<div id="drive"></div>
<script>
  var drive = ThowiDrive.mount(document.getElementById('drive'), {
    rootLabel: 'Mi unidad',
    list: function (path) {
      return fetch('/api/archivos?path=' + encodeURIComponent(path))
        .then(function (r) { return r.json(); });
      // { items: [{name, path, dir, size, modified, editable}], used, quota }
    },
    thumbUrl: function (f) { return '/api/descargar?path=' + encodeURIComponent(f.path); },
    downloadUrl: function (f) { return '/api/descargar?path=' + encodeURIComponent(f.path); },
    onOpen: function (f, mediaItems) { /* editor o visor media */ },
    onRename: function (f, newName) { return api('renombrar', f, newName); },
    onCopy: function (f) { return api('copiar', f); },
    onDelete: function (files) { return api('eliminar', files); },
    confirm: function (o) { return ThowiModal.confirm(o); },
    promptName: function (title, value) { /* modal con input -> promesa */ }
  });
  drive.refresh();
</script>
```

Vista cuadrícula/lista (se recuerda), carpetas como tarjetas,
tarjetas de archivo con miniatura real de imagen/video, selección
con barra de acciones, menú ⋮ y clic derecho (Abrir, Descargar,
Cambiar nombre, Crear una copia, Compartir deshabilitado si tu
producto no comparte, Información, Eliminar), buscador, migas de
pan y medidor de espacio. Doble clic o Enter abre; Ctrl+clic
selecciona varios. Con `onUpload(files, path)` se puede arrastrar
archivos encima del explorador para subirlos y el clic derecho en
una zona vacía ofrece Subir/Nuevo archivo/Nueva carpeta
(`onCreateFile`/`onCreateFolder`).

En Go: `drive.JS()` devuelve los bytes para servirlos donde quieras.
