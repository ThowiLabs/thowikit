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

## Componentes

- **`design`** — tokens y estilos Apple dark de todo el kit. `design.CSS()`.
- **`charts`** — donut, gauge, líneas en vivo y barras en SVG sin librerías.
- **`tables`** — `ThowiTable`: paginación, búsqueda, orden y refresco sin perder estado.
- **`modals`** — `ThowiModal`: confirm/prompt/mensaje/toast. Prohibidos los diálogos del navegador.
- **`forms`** — validación declarativa, switches y dropzone con progreso.
- **`palette`** — buscador global Ctrl+K con grupos e iconos.
- **`editor`** — editor de código ligero con números de línea.
- **`datepicker`** — fecha y rango con calendario propio en español.
- **`avatar`** — subir foto y recortarla en círculo con zoom y arrastre.
- **`selector`** — selector con búsqueda, iconos y pistas (`ThowiSelect`).
- **`wizard`** — flujo guiado por pasos con validación por paso.
- **`kanban`** — tablero de columnas con tarjetas arrastrables.
- **`gallery`** — rejilla de imágenes con lightbox y teclado.
- **`mapview`** — mapa ligero con marcadores, sin librerías (`ThowiMap`).
- **`signature`** — firma digital en lienzo, exporta PNG.
- **`terminal`** — PTY Linux real + xterm.js autoalojado, SSE+POST, replay. Solo admin.
- **`serveradmin`** — métricas/firewall/procesos reales para el proyecto final +
  `ThowiSim`, el simulador JS que alimenta todas las pantallas de plantilla.
- **`templates`** — catálogo en código de plantillas y componentes (fuente única).

## Plantillas

Todas listas y compilando. Lo del servidor se simula en JS; las
páginas de la cuenta son reales (sesiones, contraseña y archivos
persistentes por usuario, ver `design.md` §3):

- **`templates/servidor-admin`** — demo viva: servidor, firewall, procesos,
  honeypot, logs, cron, copias, uptime, dominios, base de datos,
  cola, claves SSH, usuarios, red, actualizaciones, webhooks, entorno y terminal;
  y en Tu cuenta: sesiones reales y explorador de archivos real con editor.
- **`templates/panel-saas`** — uso/cuota, planes, facturas, equipo, checkout,
  tickets, actividad y API keys.
- **`templates/servidor-mcp`** — base MCP modular lista para herramientas.
- **`templates/landing`** — un solo `index.html` Apple dark.
- **`templates/blog`** — entradas con editor, categorías y programación.
- **`templates/analitica`** — KPIs, tráfico, fuentes y embudo.

## Docs y tests

- Documentación navegable: `docs/index.html` (regenerar con
  `python3 tools/build-docs.py` desde los README).
- Tests JS: `node --test tests/` (simulador y coherencia del kit).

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
