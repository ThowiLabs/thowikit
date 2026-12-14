// Package design es el sistema de diseño de ThowiKit: el estilo estándar
// Apple dark de ThowiLabs (fondo negro, azul #2997ff/#0071e3, Roboto,
// paneles #131316/#1d1d20, bordes #2e2e33, radios grandes, nada de neón).
//
// Uso: sirve CSS() en una ruta propia (p. ej. /kit/assets/thowikit.css) y
// enlázalo DESPUÉS del CSS base de tu panel: remapea los tokens del panel
// al estándar y aporta los estilos de los componentes del kit (tarjetas,
// gráficas, terminal, tablas, chips).
package design

import _ "embed"

//go:embed assets/thowikit.css
var css []byte

// CSS devuelve la hoja de estilos del kit.
func CSS() []byte { return css }

// Version del sistema de diseño; súbela al cambiar tokens o componentes
// para invalidar cachés (úsala como query ?v= al enlazar el CSS).
const Version = "0.3.56"
