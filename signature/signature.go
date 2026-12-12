// Package signature es el componente signature de ThowiKit: firma digital en lienzo con dedo o mouse.
package signature

import _ "embed"

//go:embed assets/signature.js
var js []byte

// JS devuelve el cliente ThowiSignature.
func JS() []byte { return js }
