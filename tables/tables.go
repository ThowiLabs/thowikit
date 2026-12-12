// Package tables es el componente de tablas de ThowiKit: tabla con
// paginación, búsqueda, orden por columna y tamaño de página, todo en
// el navegador y sin dependencias. Usa las clases tk-table de design.
//
// Uso: sirve JS() como asset y en la página:
//
//	ThowiTable.mount(el, { columns, rows, pageSize: 10 })
package tables

import _ "embed"

//go:embed assets/tables.js
var js []byte

// JS devuelve el cliente ThowiTable.
func JS() []byte { return js }
