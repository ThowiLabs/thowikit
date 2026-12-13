# media

Visor único de imágenes y video estilo Google Photos (pantalla
completa, barras overlay que se ocultan, navegación ‹ › entre
elementos), sin librerías, en
**un solo archivo** (`assets/media.js`, incluye su CSS). Solo
necesita la URL: archivo propio, subido por el usuario o servido
desde un CDN.

```html
<script src="media.js"></script>
<script>
  ThowiMedia.openImage({ src: 'https://cdn.ejemplo.com/foto.png', title: 'foto.png' });
  ThowiMedia.openVideo({ src: 'https://cdn.ejemplo.com/clip.mp4', title: 'clip.mp4' });
  ThowiMedia.open({ items: [{src, filename, title}], index: 0, onDelete: fn });
  ThowiMedia.mountVideo(el, { src: url });         // reproductor incrustado
  ThowiMedia.kindFor('foto.PNG'); // 'image' · 'video' · null
</script>
```

Imagen: zoom con rueda del mouse, pellizco de touchpad (ctrl+rueda)
y gesto de dos dedos en Android, arrastrar para mover, doble clic
para acercar, girar y descargar. Imagen y video tienen botón ⛶
para extender la ventana a toda la pantalla, como el editor.
Video: controles propios (play/pausa, barra de posición, tiempos,
volumen, velocidad 0.5–2×, miniatura flotante PiP, pantalla
completa), espacio pausa y flechas ±5 s. Esc o clic fuera cierra.

Formatos: imagen png/jpg/gif/webp/svg/avif/bmp/ico; video
mp4/webm/mov/m4v/ogv (según soporte del navegador).

En Go: `media.JS()` devuelve los bytes para servirlos donde quieras.
