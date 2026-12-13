// Package speedtest es la ventana de prueba de velocidad tipo
// Speedtest de ThowiKit: un solo archivo JS autocontenido
// (incluye su CSS e iconos). Sin endpoints simula la medición;
// con endpoints reales mide ping, bajada y subida de verdad.
package speedtest

import _ "embed"

//go:embed assets/speedtest.js
var js []byte

// JS devuelve el cliente ThowiSpeed.
func JS() []byte { return js }
