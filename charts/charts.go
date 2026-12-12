// Package charts aporta las gráficas interactivas de ThowiKit en SVG
// puro, sin librerías: donut con leyenda conmutable y tooltip, gauge,
// líneas en vivo con crosshair y barras. Todo con el estándar visual
// del paquete design.
//
// Uso: sirve JS() (p. ej. /kit/assets/charts.js), enlaza el CSS de design
// y en la página:
//
//	var donut = ThowiCharts.donut(el, [
//	  {label: 'Usado', value: 62},
//	  {label: 'Libre', value: 38}
//	], {centerLabel: 'disco', format: v => v + ' GB'});
//	donut.update(nuevosDatos); // en vivo, conserva la leyenda
package charts

import _ "embed"

//go:embed assets/charts.js
var js []byte

// JS devuelve el motor de gráficas (global ThowiCharts).
func JS() []byte { return js }

// Palette es la paleta de series del estándar, en orden de uso.
var Palette = []string{
	"#2997ff", "#30d158", "#ff9f0a", "#bf5af2",
	"#64d2ff", "#ff375f", "#ffd60a", "#98989f",
}

// Point es un dato de serie para gráficas de líneas.
type Point struct {
	Label string  `json:"label"`
	Value float64 `json:"value"`
}

// Slice es una porción de donut o una barra.
type Slice struct {
	Label string  `json:"label"`
	Value float64 `json:"value"`
	Color string  `json:"color,omitempty"`
}
