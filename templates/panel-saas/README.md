# Plantilla Panel SaaS

Producto con cuentas y suscripción: base pelona + kit completo
(servidor, firewall, procesos, honeypot, logs, cron, archivos, copias,
uptime, dominios, terminal) más la capa SaaS simulada en JS:

- **Uso y cuota** (`/uso`): donuts de almacenamiento, peticiones y
  asientos + línea de 30 días.
- **Planes** (`/planes`): Inicio/Pro/Negocio con interruptor
  mensual/anual (anual = 10 meses) y cambio con confirmación modal.
- **Facturas** (`/facturas`): tabla paginada con estados y descarga.
- **Equipo** (`/equipo`): invitar por correo con rol, quitar miembros.

```sh
cp -r templates/panel-saas mi-proyecto
cd mi-proyecto/app && cp .env.example .env  # APP_KEY y PIN
go build -o panel-saas . && ./panel-saas migrate --force
./panel-saas  # abre /setup y crea el admin con el PIN
```

Al copiar fuera del monorepo, quita el `replace` del `go.mod` y fija
una versión publicada del kit. Lee `../../design.md` primero.
