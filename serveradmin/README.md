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

## Firewall y procesos

```go
fw := serveradmin.NewFirewall() // detecta ufw, nft o iptables
status := fw.Status(ctx)        // backend, política y reglas de puertos
fw.Add(ctx, serveradmin.FirewallRule{Action: "allow", Proto: "tcp", Port: "8080", Comment: "panel"})
fw.Edit(ctx, "2", rule)         // iptables en su sitio; ufw/nft: borrar + crear
fw.Delete(ctx, "2")

procs := serveradmin.ListProcesses()          // todos, con CPU por delta
serveradmin.TerminateProcess(pid, false)      // SIGTERM (true = SIGKILL)
serveradmin.ReniceProcess(ctx, pid, 10)       // prioridad nice -20..19
```

Sin shell y con validación estricta (puerto, protocolo, IP/CIDR): el
cliente nunca aporta texto que se ejecute. El firewall necesita
privilegios de red (root o CAP_NET_ADMIN); sin ellos las operaciones
devuelven el error real del sistema. El PID 1 y el propio proceso del
panel están protegidos contra terminación.
