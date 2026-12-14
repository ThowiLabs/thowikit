# design.md — Reglas de ThowiKit

Este archivo es la fuente de verdad para cualquier agente (humano o IA)
que importe, extienda o copie este kit a otro proyecto. Si una regla de
aquí choca con una idea nueva, gana este archivo hasta que el dueño del
proyecto lo cambie expresamente.

ThowiKit existe para sacar varios proyectos —unos como productos y
otros como aportaciones al código abierto— importando solo los
componentes necesarios y **sin hacer un diseño nuevo en cada proyecto**.

---

## 1. Estilo visual estándar (obligatorio en todo)

Apple dark minimalista. Nada de neón, nada de diseños genéricos de
plantilla. Aplica a paneles, landings, videos, presentaciones y
cualquier pieza visual nueva.

| Token | Valor |
|---|---|
| Fondo | `#000000` |
| Panel | `#131316` |
| Panel 2 | `#1d1d20` |
| Borde | `#2e2e33` |
| Texto | `#f5f5f7` |
| Texto secundario | `#a1a1a6` |
| Azul de acento | `#2997ff` |
| Azul sólido (botones) | `#0071e3` |
| Verde | `#30d158` |
| Naranja | `#ff9f0a` |
| Rojo | `#ff453a` |
| Rosa | `#ff375f` |
| Tipografía | Roboto |
| Radios | grandes: 18px tarjetas, 12px controles |

Patrones:

- Kicker en mayúsculas con tracking amplio sobre el titular.
- Titular grande con **una frase en azul**.
- Chips en píldora para estados y metadatos.
- Iconos SVG/de trazo (Bootstrap Icons en el panel), nunca emoji como icono.
- Botones de acción de fila: **solo icono con tooltip** y `aria-label`.
- Sidebar colapsable; contenido con ancho máximo salvo pantallas que
  piden todo el ancho (p. ej. la terminal).
- Responsivo de verdad: se prueba en móvil, no solo se encoge.
- Contraste de texto ≥ 4.5:1. Si un color de marca no lo cumple sobre
  negro, se aclara o se usa solo como acento grande.
- Copy honesto: ningún título promete más de lo que la cosa es
  («Conoce X en dos minutos», no «Mira X en acción» si no es una demo).
- El agente del usuario se llama **«tu agente»**, nunca «tu Muse»
  genérico. Solo se nombran productos concretos (ChatGPT, Muse…)
  cuando se habla de compatibilidad.
- Nunca exponer clientes reales en superficies públicas ni en ejemplos.

Los tokens viven en `design/assets/thowikit.css` como `--tk-*`. No
inventes colores nuevos en un componente: usa los tokens (incluidos
`--tk-bg-soft` y `--tk-danger-text`). Excepciones documentadas: la paleta ANSI de la terminal (colores
estándar de xterm) y los dots de ventana estilo macOS.

---

## 2. Arquitectura del kit

Tres capas importables por separado; un proyecto importa solo lo que
necesita:

1. **`design`** — sistema de diseño (CSS + tokens + skeletons +
   paginación + modales/toasts). Remapea los tokens del panel base
   para que nazca ya con el estándar.
2. **Componentes** — piezas reutilizables, cada una en su carpeta:
   `charts`, `tables`, `modals`, `forms`, `palette`, `editor`,
   `datepicker`, `avatar`, `selector`, `wizard`, `kanban`, `gallery`, `media`,
   `mapview`, `signature`, `drive`, `terminal`, `serveradmin`.
3. **`templates`** — catálogo en código y plantillas completas con las
   capas anteriores conectadas: `servidor-admin`, `panel-saas`,
   `servidor-mcp`, `landing` (un solo HTML), `blog` y `analitica`.

Reglas de componentes:

- Cada componente: paquete Go que embebe su JS/CSS con `go:embed`
  (sin CDN para lo propio), `README.md` con uso y ejemplo, y entrada
  en el catálogo de `templates/templates.go`.
- Sin dependencias externas salvo que sea imprescindible y con
  licencia compatible con uso comercial. Lo vendorizado (xterm.js)
  va autoalojado con su LICENSE.
- JS sin librerías cuando sea viable (gráficas SVG propias, tablas y
  modales propios). El **editor** (`ThowiEditor`) es el ejemplo de
  componente copiable: un solo `editor.js` autocontenido con su CSS,
  resaltado de sintaxis por lenguaje tipo VS Code (Go, JS/TS, HTML,
  CSS, JSON, Python, PHP, SQL, shell, Markdown, YAML/TOML/INI, XML),
  línea activa, barra de estado Ln/Col, Tab/Shift+Tab, Ctrl+/
  comenta, Ctrl+S guarda y pares que se cierran solos; se puede
  copiar a otro proyecto sin el resto del kit. Al abrir un archivo,
  pasa `filename` para que detecte el lenguaje por extensión.
  Editar abre **ventana flotante** (`ThowiEditor.openWindow`), no una
  tarjeta pegada a la página. `media` (`ThowiMedia`) sigue el mismo
  patrón copiable: visor único imagen/video estilo Google Photos a pantalla
  completa (barras overlay, navegación entre elementos, zoom con
  gestos, controles de video overlay) desde cualquier URL o CDN; en
  Archivos, imagen/video se abren con vista previa (ojo o nombre). Global único por componente: `ThowiCharts`,
  `ThowiTable`, `ThowiModal`, `ThowiTerminal`, `ThowiServerAdmin`, `ThowiForms`, `ThowiPalette`,
  `ThowiEditor`, `ThowiDate`, `ThowiAvatar`, `ThowiSelect`, `ThowiWizard`,
  `ThowiKanban`, `ThowiGallery`, `ThowiMap`, `ThowiSignature`, `ThowiSim`.
  Ojo: `select` es palabra reservada de Go; el paquete se llama `selector`
  aunque el asset sea `select.js` y el global `ThowiSelect`.
- Lo genérico va al kit; la ventaja comercial de un producto se queda
  en el producto. El open source no regala el producto.
- Extraer un componente al kit al **segundo uso real**, no antes.
- Cada proyecto fija la versión del kit que importa; los assets se
  sirven con `?v=<versión>` y la versión se sube en cada entrega que
  toque CSS/JS (si no, el navegador sirve la copia vieja).

---

## 3. Plantillas: datos simulados en JS, nunca en el backend

Regla expresa del dueño (2026-12-12): **una plantilla simula sus datos
en el navegador**. El backend de una plantilla no lee `/proc`, no
llama a `iptables`, no mata procesos ni abre puertos para pintar
pantallas de demo.

- La simulación vive en `serveradmin/assets/simulator.js` (`ThowiSim`):
  métricas que evolucionan, salida en vivo, procesos, reglas de
  firewall, honeypot/SSH falso con intentos de bots, logs y tareas
  programadas (cron), archivos, copias de seguridad, uptime y
  dominios/SSL. En panel-saas también uso/cuota, planes, facturas y
  equipo.
- Las pantallas se etiquetan como simuladas («simulado en JS»).
- Las acciones (crear/editar/eliminar regla, terminar proceso,
  exponer puerto señuelo) actúan sobre el estado JS y se comportan
  como el producto final: validación, confirmación modal, toast.
- Al llevar la plantilla a un proyecto real se sustituye `ThowiSim`
  por la API de ese proyecto; la interfaz no cambia.
- Excepción: la **terminal** es el componente interactivo en sí (PTY
  real), no datos de pantalla; sigue siendo real en la plantilla.
- Excepción (2026-12-12): las **páginas reales del usuario** son
  reales también en la plantilla, porque la base ya trae los datos:
  **Sesiones** (tabla `sessions`: ver dispositivo/IP/actividad y
  cerrar una o todas las demás), **cambiar contraseña** en Perfil
  (verifica la actual, pide confirmación y cierra las demás
  sesiones) y **Archivos** (carpeta persistente por cuenta dentro de
  `FILES_ROOT`, por defecto `<STORAGE_DIR>/files/user-<id>`: subir,
  crear, editar con el editor de código, renombrar, descargar y
  eliminar, confinado a esa carpeta, 25 MB por archivo y 200 MB por
  cuenta). Se etiquetan «datos reales» / «real y persistente», nunca
  «simulado». Lo que se simula es lo del servidor (métricas,
  firewall, procesos…), no la cuenta del usuario.
- En un producto real, lo contrario: panel 100% funcional con datos
  reales; nada de cifras falsas para simular funcionalidad.

---

## 4. Skeletons en todo lo que no carga al instante

- Todo dato asíncrono nace con skeleton (`.tk-skel`, shimmer en los
  tonos del kit, respeta `prefers-reduced-motion`) que **conserva el
  tamaño exacto** del contenido final: sin saltos al llegar los datos.
- Variantes: texto, gráfica, donut en anillo, líneas, filas de tabla,
  input. Las gráficas nacen con el primer dato, no vacías.
- Aplica a valores, gráficas, tablas, salida en vivo, terminal al
  conectar, buscador global y generación de tokens.
- Lo renderizado en servidor con datos ya puestos no necesita skeleton.

---

## 5. Modales y mensajes: nunca diálogos del navegador

Prohibidos `confirm()`, `prompt()` y `alert()`. Se usa `modals`:

- `ThowiModal.confirm({title, message, confirmText, danger})` para
  confirmaciones; peligro en rojo para acciones destructivas.
- `ThowiModal.prompt({...})` para pedir un valor (con rango e hint).
- `ThowiModal.message({kind: 'error'|'ok'|'info'})` para mensajes del
  servidor que el usuario debe leer.
- `ThowiModal.toast('…')` para éxitos breves.
- Formularios del panel: `data-tk-confirm` (+ title/text/danger) y el
  modal confirma solo antes de enviar. Suspender cuentas, desactivar
  2FA, rotar/revocar tokens ya lo usan; toda acción destructiva nueva
  debe usarlo.
- Esc y clic fuera cancelan; foco atrapado en el modal y restaurado
  al cerrar.
- **Crear/editar junto a una tabla va en modal, nunca pegado a la
  página.** La página muestra la tabla y un botón «Nuevo…» en la
  cabecera de la tarjeta; el formulario vive en
  `ThowiModal.form({title, bodyHTML, confirmText, onOpen, validate,
  value})`, que valida con `forms` y devuelve los datos o `null`.
  Nada de tarjetas con el formulario de creación encima de la tabla
  (usuarios, claves, webhooks, cron, firewall… todos siguen esto).
  Excepciones: la página *es* el formulario (login, checkout, perfil,
  ajustes) o es una consola (consulta SQL) o una demo de componentes.

---

## 6. Tablas

Toda tabla de datos usa `tables` (`ThowiTable`): paginación con
anterior/siguiente y elipsis, «Mostrando 1–8 de 12», tamaño de página
configurable, búsqueda y orden por columna. `setRows()` conserva
página, búsqueda y orden al refrescar datos en vivo. Acciones de fila:
botones solo icono con tooltip. `render(row)` devuelve HTML: escapa
siempre los datos de usuario.

---

## 7. Terminal

- PTY Linux real sin dependencias Go; xterm.js autoalojado y embebido.
- Transporte SSE + POST (pasa proxies y túneles), sesiones reanudables
  con replay, resize, límite de sesiones y expiración por inactividad.
- El componente no autentica: la app lo envuelve **solo-admin + CSRF**.
- Entorno del shell con lista blanca; nunca hereda secretos de la app
  (`APP_KEY`, PIN, tokens).
- Página de terminal minimalista: solo la terminal a todo el ancho y
  alto, sin textos ni tarjetas; barra con estado, pantalla completa y
  menú de tres puntos (limpiar, nueva sesión, cerrar sesión).
- **Móvil estilo Termux:** barra de teclas extra sobre el teclado, solo
  en dispositivos táctiles y solo con el teclado abierto
  (`visualViewport`), páginas deslizables con scroll-snap
  (`ESC TAB CTRL ALT - ↓ ↑`, navegación, símbolos, Fn), CTRL/ALT
  pegajosos, flechas con repetición al mantener, y **altura inteligente**:
  la barra mide lo que mide la página visible, sin caja vacía.

---

## 8. Seguridad por defecto

- Todo lo de servidor (terminal, firewall, procesos, honeypot real en
  un proyecto final) es **solo administradores**, con CSRF en POST y
  auditoría de cada acción.
- Sin shell para comandos del sistema: argumentos fijos y validados
  (puerto 1-65535, protocolo, IP/CIDR). El cliente nunca aporta texto
  que se ejecute.
- Nada de lo que suba un cliente se ejecuta en el servidor; el JS de
  un sitio solo corre en el navegador del visitante, en su origen.
- Secretos fuera del repo y de la memoria: `.env`, PIN y claves viven
  solo en el servidor/sandbox, con permisos mínimos. Nunca se repiten
  en respuestas ni se commitean.
- Si una operación necesita privilegios que no hay (p. ej.
  CAP_NET_ADMIN), se muestra el error real; nunca se simula éxito en
  un producto real.

---

## 9. Git y entregas

- Repo privado hasta que el dueño diga expresamente hacerlo público;
  la licencia/open source se decide por módulo antes de publicar.
- Autor de commits: la identidad del proyecto, siempre la misma.
- Nunca commitear `node_modules`, binarios, `.env`, bases de datos,
  tarballs ni **capturas de pruebas**; las únicas imágenes del repo
  son assets del producto y las del README.
- Commits en `main` con mensaje que describe el qué y el porqué;
  correcciones sobre el commit anterior solo con amend si el dueño lo
  pide, y push con `--force-with-lease` en ese caso.
- Cada entrega: compilar, `go vet`, tests en verde, `node --check` del
  JS tocado, reiniciar la demo y **verificar en la URL pública**
  (raíz 200, assets nuevos servidos, rutas protegidas redirigiendo a
  login). No declarar algo corregido sin probarlo en el flujo real,
  con sesión cuando el fallo solo aparece autenticado.
- Inspección visual antes de entregar: centrado, tamaños y detalle al
  píxel los revisa quien construye, no el dueño con capturas.
- Cambios visuales importantes: primero propuesta o demo navegable con
  capturas completas; a producción solo tras el visto bueno.

---

## 10. Forma de trabajar con el dueño

- Español, breve y directo, con evidencia: conteos exactos de pruebas,
  URL verificada, hash de commit y estado del push.
- En una idea nueva, primero dejar que termine de explicarla, dar
  opinión y confirmar alcance; construir solo cuando diga que procede.
  Un ejemplo que menciona no es un encargo.
- Si pide solo explicación, análisis o planificación («no toques
  código»), se entrega eso sin ejecutar nada.
- Decisiones como preguntas numeradas con recomendación clara y el
  espacio completo de opciones con sus costos; no descartar una vía
  viable por límites supuestos del cliente.
- Ante «espera» o «detén todo»: parar de inmediato, verificar que nada
  siga corriendo y reanudar solo en los términos reautorizados.
- Sin trabajo proactivo ni mensajes no solicitados: actuar solo sobre
  lo encargado.
- Todo el trabajo dentro de su MCP se hace exclusivamente con
  herramientas del MCP directamente en el sandbox/host; el sandbox es
  la única fuente de verdad, sin copias locales del código.
- Paridad web–MCP en productos con MCP: todo lo que el usuario puede
  hacer por web debe poder hacerlo su agente, excepto los tokens de
  conexión del propio cliente MCP.

---

## 11. Al importar este kit a otro proyecto

1. Lee este `design.md` completo antes de tocar código.
2. Importa solo los componentes que el proyecto necesita; fija versión.
3. La plantilla nace con datos simulados en JS (`ThowiSim`); conecta
   la API real del proyecto sustituyendo el simulador, sin cambiar la
   interfaz ni el diseño.
4. Mantén skeletons, modales, tablas paginadas y el estilo estándar
   desde el primer día; no los dejes «para después».
5. Si aprendes una regla nueva trabajando, añádela a este archivo en
   el mismo commit que la aplica.

## 12. Espaciados y revisión visual (2026-12-14)

- **Ninguna clase sin CSS**: toda clase usada en una página debe estar
  definida en el CSS del kit o en la propia página. Una clase huérfana
  se ve cruda y pega elementos (pasó con `tk-page-head`, `avatar-xl`,
  `tk-skel-rows`). Al crear una página, verificar sus clases contra
  `design/assets/thowikit.css`.
- **Encabezado de página**: `tk-page-head` (título izquierda, acción
  derecha, 20px abajo). Nada de cabeceras improvisadas por página.
- **Tarjetas apiladas**: llevan separación siempre
  (`.tk-card + .tk-card`); dentro de grid manda el gap.
- **Botón junto a input/buscador**: separación mínima de 12px;
  cabecera de tarjeta `tk-card-head` con aire antes de la tabla.
- **Antes de entregar una página nueva**: revisar visualmente el
  espaciado completo (botones, inputs, tarjetas) y, en cambios de
  layout compartido, revisar página por página, no solo la tocada.
