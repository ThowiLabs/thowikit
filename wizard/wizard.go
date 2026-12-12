// Package wizard es el componente wizard de ThowiKit: flujo guiado por pasos con validación por paso.
package wizard

import _ "embed"

//go:embed assets/wizard.js
var js []byte

// JS devuelve el cliente ThowiWizard.
func JS() []byte { return js }
