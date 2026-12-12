# serveradmin

Métricas reales del servidor Linux (`/proc`): CPU, RAM, swap, disco,
carga, uptime, red (tasas y totales), procesos principales e historial
en memoria para gráficas en vivo. Sin dependencias; datos reales siempre.

```go
collector := serveradmin.New(serveradmin.Config{DiskPath: "/"})
collector.Start()
// GET /admin/servidor/datos -> collector.Handler (envuelto en auth admin)
```

En el navegador, `ThowiServerAdmin.mount(root, {url})` pinta gauge de CPU,
donuts de RAM y disco, línea en vivo CPU/RAM, barras y tabla de procesos
sobre los hooks `data-tk-*` de tu página (ver la plantilla servidor-admin
como ejemplo completo). Requiere `charts` y el CSS de `design`.
