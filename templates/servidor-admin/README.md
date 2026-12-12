# Plantilla · Servidor admin

Panel de administración de servidor listo para copiar: base pelona
(cuentas, sesión con 2FA, OAuth 2.1, MCP, «Conecta tu agente», ALTCHA,
backup) + sistema de diseño de ThowiKit + componentes conectados:

- **Servidor** (`/servidor`) — CPU (gauge), RAM y disco (donuts), CPU/RAM
  en vivo (línea), red, procesos (barras + tabla). Datos simulados en JS (`ThowiSim`), sin backend.
- **Terminal** (`/terminal`) — shell real sobre PTY con xterm.js
  autoalojado, sesión reanudable con replay. Solo administradores.
- **Plantillas** (`/plantillas`) y **Componentes** (`/componentes`) — el
  catálogo del kit dentro del panel, desde `thowikit/templates`.

## Arrancar

```bash
cp -r templates/servidor-admin mi-proyecto   # desde la raíz del kit
cd mi-proyecto/app
cp .env.example .env
```

Edita `.env`: `APP_KEY` (32 caracteres aleatorios), `PIN` (PIN del primer
administrador), `APP_NAME`, `SERVER_PORT` y, si quieres,
`KIT_TERMINAL_CWD` / `KIT_DISK_PATH`. Fuera del monorepo del kit, quita el
`replace` de `go.mod` y fija la versión publicada de `thowikit`.

```bash
GOTOOLCHAIN=go1.27.4 go build -o servidor-admin .
./servidor-admin migrate --force
./servidor-admin
```

Abre `http://127.0.0.1:8090/setup`, crea la cuenta de administrador con
el PIN y entras al panel. Al crear el admin, `/setup` se deshabilita
(404). Después: **Servidor** y **Terminal** en el sidebar (solo admin),
cuentas en Admin · Cuentas y tu agente desde «Conecta tu agente».

## Seguridad

- Terminal y métricas exigen rol administrador; la terminal además pasa
  por el CSRF del panel y cada apertura queda en la actividad.
- El shell no hereda secretos del proceso (lista blanca de entorno).
- Apaga la terminal con `KIT_TERMINAL_ENABLED=false` si no la necesitas.
- En producción: proxy inverso con TLS delante de `127.0.0.1:8090` y
  `APP_URL` con tu dominio, como en la base pelona.
