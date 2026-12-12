# terminal

Terminal web real: PTY de Linux + xterm.js autoalojado (MIT), transporte
SSE + POST (sin WebSocket). Sesiones reanudables con replay al recargar,
resize, límite de sesiones y expiración por inactividad.

```go
manager := terminal.New(terminal.Config{
    Shell: "/bin/bash", Cwd: "/workspace",
    MaxSessions: 8, IdleTimeout: 30 * time.Minute,
})
h := terminal.HTTP{Manager: manager, Owner: func(r *http.Request) string {
    return userID(r) // dueño de la sesión
}}
// POST /terminal/sesiones · GET /terminal/sesiones/{id}/flujo (SSE)
// POST /terminal/sesiones/{id}/entrada · /tamano · /cerrar
```

En el navegador: sirve `terminal.JS()`, `VendorJS()`, `VendorCSS()` y
`FitJS()`, y monta con `ThowiTerminal.mount(el, {base, csrf, onStatus})`.

**Seguridad.** Una terminal es acceso total al servidor: expónla solo a
administradores, con sesión y CSRF de tu app. El componente no autentica;
el dueño (`owner`) impide tocar sesiones ajenas y el entorno del shell es
una lista blanca (nunca hereda `APP_KEY`, PIN ni tokens del proceso).
