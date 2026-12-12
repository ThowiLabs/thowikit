// Package palette es la paleta de comandos de ThowiKit (Ctrl+K):
// buscar secciones y ejecutar acciones desde el teclado.
package palette

import _ "embed"

//go:embed assets/palette.js
var js []byte

// JS devuelve el cliente ThowiPalette.
func JS() []byte { return js }
