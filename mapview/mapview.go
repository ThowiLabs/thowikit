// Package mapview es el componente mapview de ThowiKit: mapa ligero con marcadores sin librerías.
package mapview

import _ "embed"

//go:embed assets/mapview.js
var js []byte

// JS devuelve el cliente ThowiMap.
func JS() []byte { return js }
