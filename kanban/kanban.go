// Package kanban es el componente kanban de ThowiKit: tablero de columnas con tarjetas arrastrables.
package kanban

import _ "embed"

//go:embed assets/kanban.js
var js []byte

// JS devuelve el cliente ThowiKanban.
func JS() []byte { return js }
