// Package templates es el catálogo de ThowiKit: las plantillas de
// proyecto y los componentes, en código, como única fuente de verdad.
// El apartado Plantillas/Componentes del panel lee de aquí, así que lo
// que se ve en pantalla es lo que el kit realmente trae.
package templates

// Template es una plantilla de proyecto del kit.
type Template struct {
	Key         string // carpeta en templates/<key>
	Name        string
	Tagline     string // una línea: para qué sirve
	Description string
	Status      string // "lista" | "en curso" | "planeada"
	StatusLabel string
	Components  []string // componentes que ya trae conectados
	Use         string   // cómo arrancarla (comandos)
}

// Component es una pieza importable del kit.
type Component struct {
	Key         string // paquete Go
	Name        string
	Description string
	Import      string
	Status      string
	StatusLabel string
}

// All devuelve las plantillas del kit, listas primero.
func All() []Template {
	return []Template{
		{
			Key: "servidor-admin", Name: "Servidor admin",
			Tagline: "Panel de administración de servidor con terminal y gráficas en vivo.",
			Description: "Base pelona (cuentas, 2FA, OAuth 2.1, MCP, panel Apple dark) " +
				"con el diseño del kit y los componentes terminal, serveradmin y charts " +
				"ya conectados. Es la demo viva del kit y el punto de partida para " +
				"paneles de servidor, productos internos y herramientas open source.",
			Status: "lista", StatusLabel: "Lista",
			Components: []string{"design", "charts", "terminal", "serveradmin", "auth + 2FA", "OAuth 2.1 + MCP"},
			Use:        "cp -r templates/servidor-admin mi-proyecto\ncd mi-proyecto/app && cp .env.example .env  # APP_KEY y PIN\ngo build -o servidor-admin . && ./servidor-admin migrate --force\n./servidor-admin  # abre /setup y crea el admin con el PIN",
		},
		{
			Key: "panel-saas", Name: "Panel SaaS",
			Tagline: "Producto con cuentas, planes y panel de cliente + administración.",
			Description: "La forma de Musite sin su dominio: cuentas con invitaciones, " +
				"planes con límites, cuota, checkout con cupones, tickets, auditoría, " +
				"API keys, moderación que avisa sin " +
				"bloquear y paridad web–MCP. Se extrae cuando el segundo producto la pida.",
			Status: "lista", StatusLabel: "Lista",
			Components: []string{"design", "charts", "tables", "modals", "forms", "palette", "auth + 2FA", "OAuth 2.1 + MCP", "planes y cuota"},
			Use:        "cp -r templates/panel-saas mi-proyecto\ncd mi-proyecto/app && cp .env.example .env\ngo build -o panel-saas . && ./panel-saas",
		},
		{
			Key: "servidor-mcp", Name: "Servidor MCP",
			Tagline: "Servidor MCP modular con panel, listo para agregar herramientas.",
			Description: "La base pelona como plantilla: núcleo Laravel Go que no conoce " +
				"módulos, transporte MCP, tokens con scopes, «Conecta tu agente» y ALTCHA. " +
				"Es la base de Open ThowiLabs MCP.",
			Status: "lista", StatusLabel: "Lista",
			Components: []string{"design", "auth + 2FA", "OAuth 2.1 + MCP", "ALTCHA", "backup"},
			Use:        "cp -r templates/servidor-mcp mi-proyecto\ncd mi-proyecto/app && cp .env.example .env\ngo build -o servidor-mcp . && ./servidor-mcp",
		},
		{
			Key: "landing", Name: "Landing",
			Tagline: "Página pública con el estándar visual, sin panel.",
			Description: "Hero con kicker y titular con frase en azul, tarjetas, precios " +
				"con interruptor mensual/anual, FAQ y video. Para productos que aún no " +
				"necesitan cuentas.",
			Status: "lista", StatusLabel: "Lista",
			Components: []string{"design"},
			Use:        "cp -r templates/landing mi-landing  # un solo index.html",
		},
		{
			Key: "blog", Name: "Blog / CMS",
			Tagline: "Entradas con editor, categorías y publicación programada.",
			Description: "Base pelona + kit con la pantalla Entradas: editor Markdown, " +
				"estados publicada/programada/borrador y tabla paginada. Datos simulados en JS.",
			Status: "lista", StatusLabel: "Lista",
			Components: []string{"design", "editor", "tables", "modals"},
			Use:        "cp -r templates/blog mi-blog\ncd mi-blog/app && cp .env.example .env\ngo build -o blog . && ./blog",
		},
		{
			Key: "analitica", Name: "Dashboard de analítica",
			Tagline: "KPIs, tráfico, fuentes y embudo de conversión.",
			Description: "Base pelona + kit con la pantalla Analítica: KPIs, línea de " +
				"30 días, donut de fuentes y embudo con meters. Datos simulados en JS.",
			Status: "lista", StatusLabel: "Lista",
			Components: []string{"design", "charts"},
			Use:        "cp -r templates/analitica mi-analitica\ncd mi-analitica/app && cp .env.example .env\ngo build -o analitica . && ./analitica",
		},
	}
}

// Components devuelve los componentes importables del kit.
func Components() []Component {
	return []Component{
		{
			Key: "design", Name: "Sistema de diseño",
			Description: "Estilo estándar Apple dark: tokens, Roboto, azul #2997ff, paneles y radios grandes. Un CSS que remapea el panel base y aporta los estilos tk-*.",
			Import:      "github.com/ThowiLabs/thowikit/design", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "charts", Name: "Gráficas interactivas",
			Description: "Donut con leyenda conmutable, gauge, líneas en vivo con crosshair y barras. SVG puro, sin librerías, con tooltip y actualización en vivo.",
			Import:      "github.com/ThowiLabs/thowikit/charts", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "terminal", Name: "Terminal web",
			Description: "Shell real sobre PTY de Linux con xterm.js autoalojado. Sesiones reanudables con replay, resize, límite e inactividad. Solo administradores.",
			Import:      "github.com/ThowiLabs/thowikit/terminal", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "serveradmin", Name: "Administración de servidor",
			Description: "Monitor, firewall, procesos, honeypot/SSH falso, logs, cron, archivos, copias, uptime y dominios/SSL con datos simulados en JS para plantillas (ThowiSim); el backend real queda para el proyecto final.",
			Import:      "github.com/ThowiLabs/thowikit/serveradmin", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "tables", Name: "Tablas con paginación",
			Description: "Tabla con paginación, búsqueda, orden por columna y tamaño de página, todo en el navegador y sin dependencias.",
			Import:      "github.com/ThowiLabs/thowikit/tables", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "modals", Name: "Modales y mensajes",
			Description: "Confirmación, prompt, mensajes y toasts con el estilo del kit. Nunca los diálogos del navegador; formularios con data-tk-confirm se confirman solos.",
			Import:      "github.com/ThowiLabs/thowikit/modals", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "forms", Name: "Formularios",
			Description: "Validación en vivo con mensajes bajo cada campo, switches y subida de archivos con arrastrar y soltar y progreso.",
			Import:      "github.com/ThowiLabs/thowikit/forms", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "palette", Name: "Paleta de comandos",
			Description: "Ctrl+K para ir a cualquier sección o ejecutar acciones desde el teclado, con grupos, iconos y búsqueda.",
			Import:      "github.com/ThowiLabs/thowikit/palette", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "editor", Name: "Editor de código",
			Description: "Editor tipo VS Code en un solo archivo copiable: resaltado por lenguaje, línea activa, barra de estado, Ctrl+/ comenta y Ctrl+S guarda.",
			Import:      "github.com/ThowiLabs/thowikit/editor", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "datepicker", Name: "Datepicker",
			Description: "Selector de fecha y rango con calendario propio en español.",
			Import:      "github.com/ThowiLabs/thowikit/datepicker", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "avatar", Name: "Avatar con recorte",
			Description: "Subir foto, encuadrar arrastrando, zoom y recorte circular.",
			Import:      "github.com/ThowiLabs/thowikit/avatar", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "selector", Name: "Selector con búsqueda",
			Description: "Dropdown buscable con iconos y pistas, mejor que el select nativo.",
			Import:      "github.com/ThowiLabs/thowikit/selector", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "wizard", Name: "Wizard por pasos",
			Description: "Flujo guiado con progreso y validación por paso, para onboarding.",
			Import:      "github.com/ThowiLabs/thowikit/wizard", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "kanban", Name: "Kanban",
			Description: "Tablero de columnas con tarjetas arrastrables entre estados.",
			Import:      "github.com/ThowiLabs/thowikit/kanban", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "gallery", Name: "Galería y lightbox",
			Description: "Rejilla de imágenes con visor a pantalla completa y flechas.",
			Import:      "github.com/ThowiLabs/thowikit/gallery", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "mapview", Name: "Mapa",
			Description: "Mapa ligero con marcadores seleccionables, sin librerías.",
			Import:      "github.com/ThowiLabs/thowikit/mapview", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "drive", Name: "Explorador Drive",
			Description: "Explorador de archivos tipo Google Drive para nubes privadas: cuadrícula/lista, miniaturas, selección, menú contextual y solo las acciones que tu API conecte.",
			Import:      "github.com/ThowiLabs/thowikit/drive", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "media", Name: "Imágenes y video",
			Description: "Visualizador de imágenes con zoom y reproductor de video con controles propios, en un solo archivo copiable; sirve con URL propia o de CDN.",
			Import:      "github.com/ThowiLabs/thowikit/media", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "signature", Name: "Firma digital",
			Description: "Lienzo para firmar con dedo o mouse y exportar PNG.",
			Import:      "github.com/ThowiLabs/thowikit/signature", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "speedtest", Name: "Prueba de velocidad",
			Description: "Ventana tipo Speedtest en un solo archivo: ping, velocímetro animado de bajada y subida, resultados con IP y proveedor; simulada o con endpoints reales.",
			Import:      "github.com/ThowiLabs/thowikit/speedtest", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "richeditor", Name: "Editor visual",
			Description: "Editor por bloques tipo WordPress en un solo archivo: títulos de varios tamaños, imágenes, citas, listas, botones y código; edita y devuelve HTML.",
			Import:      "github.com/ThowiLabs/thowikit/richeditor", Status: "lista", StatusLabel: "Listo",
		},
		{
			Key: "templates", Name: "Catálogo de plantillas",
			Description: "Plantillas y componentes en código como única fuente de verdad para el apartado Plantillas del panel.",
			Import:      "github.com/ThowiLabs/thowikit/templates", Status: "lista", StatusLabel: "Listo",
		},
	}
}
