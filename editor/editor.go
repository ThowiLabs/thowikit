// Package editor es el editor de código ligero de ThowiKit:
// números de línea, Tab que indenta y Ctrl+S para guardar.
package editor

import _ "embed"

//go:embed assets/editor.js
var js []byte

// JS devuelve el cliente ThowiEditor.
func JS() []byte { return js }
