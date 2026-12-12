// Package selector es el componente select de ThowiKit: selector con búsqueda, iconos y pistas.
package selector

import _ "embed"

//go:embed assets/select.js
var js []byte

// JS devuelve el cliente ThowiSelect.
func JS() []byte { return js }
