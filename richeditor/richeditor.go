// Package richeditor es el editor visual por bloques tipo
// WordPress de ThowiKit: un solo archivo JS autocontenido
// (incluye su CSS e iconos) que edita y devuelve HTML.
package richeditor

import _ "embed"

//go:embed assets/richeditor.js
var js []byte

// JS devuelve el cliente ThowiRich.
func JS() []byte { return js }
