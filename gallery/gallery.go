// Package gallery es el componente gallery de ThowiKit: rejilla de imágenes con lightbox y teclado.
package gallery

import _ "embed"

//go:embed assets/gallery.js
var js []byte

// JS devuelve el cliente ThowiGallery.
func JS() []byte { return js }
