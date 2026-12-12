// Package avatar es el componente avatar de ThowiKit: subir foto y recortarla en círculo con zoom y arrastre.
package avatar

import _ "embed"

//go:embed assets/avatar.js
var js []byte

// JS devuelve el cliente ThowiAvatar.
func JS() []byte { return js }
