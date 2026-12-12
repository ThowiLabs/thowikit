// Package datepicker es el componente datepicker de ThowiKit: selector de fecha y rango con calendario propio.
package datepicker

import _ "embed"

//go:embed assets/datepicker.js
var js []byte

// JS devuelve el cliente ThowiDate.
func JS() []byte { return js }
