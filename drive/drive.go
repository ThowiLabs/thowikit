// Package drive es el explorador de archivos tipo Google Drive de
// ThowiKit: un solo archivo JS autocontenido (incluye su CSS),
// pensado para nubes privadas; la app conecta su API con callbacks
// y solo aparecen las acciones que realmente existen.
package drive

import _ "embed"

//go:embed assets/drive.js
var js []byte

// JS devuelve el cliente ThowiDrive.
func JS() []byte { return js }
