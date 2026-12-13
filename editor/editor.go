// Package editor es el editor de código tipo VS Code de ThowiKit:
// resaltado de sintaxis por lenguaje en un solo archivo JS autocontenido
// (incluye su CSS), copiable a cualquier proyecto sin el resto del kit.
package editor

import _ "embed"

//go:embed assets/editor.js
var js []byte

// JS devuelve el cliente ThowiEditor.
func JS() []byte { return js }
