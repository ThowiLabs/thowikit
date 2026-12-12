// Package modals es el componente de modales de ThowiKit: confirmación,
// prompt, mensajes y toasts con el estilo del kit, para no usar nunca
// los diálogos del navegador. Sin dependencias.
//
// Uso: sirve JS() en todas las páginas y llama ThowiModal.confirm(...),
// ThowiModal.prompt(...), ThowiModal.message(...) o ThowiModal.toast(...).
// Los formularios con data-tk-confirm se confirman solos con el modal.
package modals

import _ "embed"

//go:embed assets/modals.js
var js []byte

// JS devuelve el cliente ThowiModal.
func JS() []byte { return js }
