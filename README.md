# ThowiKit

Componentes y recursos reutilizables de ThowiLabs para sacar proyectos —productos
cerrados y aportaciones open source— sin rehacer diseño, panel ni piezas de
servidor en cada uno. Se importa solo lo que cada proyecto necesita.

> **Agentes y personas que importen este kit: lean primero [`design.md`](design.md).** Ahí están las reglas de diseño, arquitectura, simulación, seguridad y forma de trabajar que se siguen en todos los proyectos.

## Las tres capas

| Capa | Qué es | Cómo se consume |
|---|---|---|
| **Sistema de diseño** (`design/`) | Estilo estándar Apple dark: tokens, Roboto, azul `#2997ff`/`#0071e3`, paneles `#131316`/`#1d1d20`, bordes `#2e2e33`, radios grandes. Sin neón, sin diseños genéricos. | Un CSS (`thowikit.css`) que se carga después del CSS base del panel y remapea sus tokens. |
| **Componentes** (`charts/`, `tables/`, `modals/`, `forms/`, `palette/`, `editor/`, `terminal/`, `serveradmin/`, …) | Piezas Go + JS con assets embebidos (`go:embed`), sin dependencias externas salvo vendor con licencia (xterm.js, MIT). Cada componente es un paquete independiente: ignorar uno no rompe los demás. | `import "github.com/ThowiLabs/thowikit/terminal"` y registrar sus rutas/assets en tu app. |
| **Plantillas de proyecto** (`templates/`) | Proyectos completos listos para copiar: ya traen diseño + componentes conectados sobre la base pelona (auth, 2FA, OAuth 2.1, MCP, panel). | Copiar la carpeta, ajustar `.env` (PIN del primer admin), compilar y arrancar. |

## Componentes (v0.1)

- **`design`** — tokens y estilos de los componentes (tarjetas, donuts, terminal,
  tablas de procesos, chips, kicker/titular). `design.CSS()` devuelve el CSS.
- **`charts`** — gráficas interactivas en SVG sin librerías: **donut** (leyenda
  que activa/desactiva porciones, tooltip, centro con total), **gauge**,
  **líneas** en vivo (crosshair + tooltip, series conmutables) y **barras**.
  API JS: `ThowiCharts.donut/gauge/line/bars(el, datos, opciones)`.
- **`terminal`** — terminal web real: PTY de Linux en el servidor + xterm.js
  autoalojado en el navegador. Sesiones con replay al reconectar, resize,
  límite de sesiones y expiración por inactividad. Transporte SSE + POST
  (sin WebSocket: pasa por cualquier proxy). **Solo para administradores**:
  la app decide quién puede abrir sesión; el componente no autentica.
- **`serveradmin`** — métricas reales del servidor Linux (`/proc`): CPU, RAM,
  swap, disco, carga, uptime, red (tasas), procesos principales e historial
  en memoria para gráficas en vivo. `Collector.Snapshot()` + handler JSON.
- **`templates`** — catálogo en código de las plantillas y componentes
  (lo usa el apartado Plantillas del panel; una sola fuente de verdad).

## Plantillas

- **`templates/servidor-admin`** — *lista*: base pelona + diseño + terminal +
  administración de servidor con gráficas + apartados Plantillas/Componentes.
  Es la demo viva del kit y el punto de partida para paneles de servidor.
- `panel-saas`, `servidor-mcp`, `landing` — en el catálogo, pendientes de
  extraer cuando un proyecto real las pida (extraer al segundo uso, no antes).

## Reglas del kit

1. **Módulos chicos, configuración explícita, sin estado global.** Cada
   componente recibe su `Config`; nada se registra solo.
2. **Lo genérico va al kit; la ventaja comercial se queda en el producto.**
   El generador de sitios, el editor visual o la anti-extracción de Musite
   no entran aquí: el open source no regala el producto.
3. **Plantillas con datos simulados en JS.** Las demos simulan en el navegador (`ThowiSim`), nunca en el backend;
   el backend no lee ni toca la máquina para las pantallas de la plantilla.
4. **Seguridad por defecto.** Terminal y métricas son de administrador;
   el componente exige que la app lo envuelva con su auth y CSRF.
5. **Versión fijada por proyecto.** Los productos importan el kit con
   versión; un arreglo de seguridad se propaga subiendo la versión.

## Probar la demo

```bash
cd templates/servidor-admin/app
cp .env.example .env   # ajusta APP_KEY y PIN
GOTOOLCHAIN=go1.27.4 go build -o servidor-admin .
./servidor-admin migrate --force
./servidor-admin       # http://127.0.0.1:8090/setup
```

En `/setup` creas la cuenta de administrador con el PIN del `.env`; al
terminar, `/setup` se deshabilita y entras al panel.
