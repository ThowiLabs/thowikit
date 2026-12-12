// Package forms es el componente de formularios de ThowiKit: validación
// en vivo con mensajes bajo cada campo y subida de archivos con
// arrastrar y soltar. Sin dependencias.
package forms

import _ "embed"

//go:embed assets/forms.js
var js []byte

// JS devuelve el cliente ThowiForms.
func JS() []byte { return js }
