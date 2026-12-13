// Package media es el visualizador de imágenes y reproductor de
// video de ThowiKit: un solo archivo JS autocontenido (incluye su
// CSS), copiable a cualquier proyecto; solo necesita la URL del
// archivo, propio o de un CDN.
package media

import _ "embed"

//go:embed assets/media.js
var js []byte

// JS devuelve el cliente ThowiMedia.
func JS() []byte { return js }
