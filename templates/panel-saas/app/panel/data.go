package panel

import (
	"fmt"
	"html/template"
	"time"

	kittemplates "github.com/ThowiLabs/thowikit/templates"
)

// Datos del panel de la base MCP. Los valores por defecto son neutros
// (vacíos): los handlers los sustituyen por datos reales de la base de
// datos en cada petición. Nunca se muestran datos de ejemplo.

type User struct {
	Name          string
	Email         string
	Initials      string
	MemberSince   string
	Bio           string
	Timezone      string
	TotpEnabled   bool
	TotpHasSecret bool
	NotifyTokens  bool
	IsAdmin       bool
}

type KPI struct {
	Label      string
	Value      string
	Delta      string
	DeltaClass string
	Icon       string
	Accent     string
}

type Notification struct {
	Icon string
	Text string
	Href string
}

type ScopeOption struct {
	Value   string
	Label   string
	Checked bool
}

type Token struct {
	ID          int64
	Name        string
	Masked      string
	Scopes      []string
	Created     string
	LastUsed    string
	Status      string
	StatusClass string
}

type Activity struct {
	Icon   string
	Text   string
	Time   string
	Accent string
}

// Account es una fila de Admin · Cuentas.
type Account struct {
	ID          int64
	Name        string
	Email       string
	Status      string
	StatusClass string
	Joined      string
	Tokens      int
	TotpEnabled bool
	IsAdmin     bool
}

type BackupView struct {
	Name string
	Size string
	Date string
}

type SystemInfo struct {
	AppName     string
	Version     string
	Init        string
	Service     string
	SetupStatus string
	RateLimit   string
	RateLimitN  int
	Backup      string
	Backups     []BackupView
	Accounts    int
	Tokens      int
}

// ToolView describe una herramienta MCP en la guía y en Ajustes.
type ToolView struct {
	Name        string
	Description string
	Scope       string
}

type PageData struct {
	Title           string
	Active          string
	Breadcrumb      string
	Eyebrow         string
	Heading         string
	Subheading      string
	AppName         string
	User            User
	KPIs            []KPI
	AdminKPIs       []KPI
	Tokens          []Token
	AdminTokens     []Token
	TokenScopes     []ScopeOption
	Activity        []Activity
	AdminActivity   []Activity
	Accounts        []Account
	System          SystemInfo
	Tools           []ToolView
	AdminTools      []ToolView
	Connected       bool
	MCPURL          string
	DiscoveryURL    string
	Year            int
	CSRFToken       string
	Error           string
	Notice          string
	OldName         string
	OldEmail        string
	NewToken        string
	NewAdminToken   string
	TotpSecret      string
	TotpURL         string
	TotpQR          template.URL
	RecoveryLink    string
	AssetVersion    string
	IsAdmin         bool
	IsAdminArea     bool
	Notifications   []Notification
	OAuthClientName string
	OAuthClientID   string
	OAuthRedirect   string
	OAuthState      string
	OAuthChallenge  string
	OAuthScopeOpts  []ScopeOption
	// ThowiKit: catálogo de plantillas y componentes (apartados del kit).
	KitTemplates  []kittemplates.Template
	KitComponents []kittemplates.Component
	NeedsSetup    bool
}

// ---------- Páginas: cada una genera su propio HTML ----------

type PageDef struct {
	Key        string
	File       string
	Title      string
	Active     string
	Breadcrumb string
	Eyebrow    string
	Heading    string
	Subheading string
	Auth       bool
}

var pageList = []PageDef{
	{Key: "dashboard", File: "dashboard.html", Title: "Resumen", Active: "dashboard", Breadcrumb: "Resumen", Eyebrow: "Tu cuenta", Heading: "Resumen", Subheading: "Tu cuenta, tus tokens MCP y la actividad reciente de un vistazo."},
	{Key: "conectar", File: "conectar.html", Title: "Conectar tu agente", Active: "conectar", Breadcrumb: "Conectar tu agente", Eyebrow: "Conexión guiada", Heading: "Conecta tu agente", Subheading: "En menos de un minuto, sin crear tokens a mano."},
	{Key: "tokens", File: "tokens.html", Title: "Tokens MCP", Active: "tokens", Breadcrumb: "Tokens MCP", Eyebrow: "Conexión", Heading: "Tokens y conexión MCP", Subheading: "Conecta tu agente y controla qué puede hacer con tu cuenta."},
	{Key: "ajustes", File: "ajustes.html", Title: "Ajustes", Active: "ajustes", Breadcrumb: "Ajustes", Eyebrow: "Tu cuenta", Heading: "Ajustes", Subheading: "Datos de conexión de tu cuenta y zona de peligro."},
	{Key: "perfil", File: "perfil.html", Title: "Perfil", Active: "perfil", Breadcrumb: "Perfil", Eyebrow: "Tu cuenta", Heading: "Tu perfil", Subheading: "Datos personales, seguridad y notificaciones."},
	{Key: "sesiones", File: "sesiones.html", Title: "Sesiones", Active: "sesiones", Breadcrumb: "Sesiones", Eyebrow: "Tu cuenta", Heading: "Tus sesiones", Subheading: "Navegadores con tu cuenta abierta, con datos reales: ciérralos cuando quieras."},
	{Key: "guia", File: "guia.html", Title: "Guía de conexión", Active: "guia", Auth: true},
	{Key: "admin", File: "admin.html", Title: "Administración", Active: "admin", Breadcrumb: "Administración", Eyebrow: "Admin", Heading: "Administración", Subheading: "Cuentas, tokens y estado del sistema."},
	{Key: "admin-cuentas", File: "admin-cuentas.html", Title: "Cuentas", Active: "admin-cuentas", Breadcrumb: "Admin · Cuentas", Eyebrow: "Admin", Heading: "Cuentas", Subheading: "Crea cuentas directamente y controla su acceso."},
	{Key: "admin-tokens", File: "admin-tokens.html", Title: "Tokens de administración", Active: "admin-tokens", Breadcrumb: "Admin · Tokens", Eyebrow: "Admin", Heading: "Tokens de administración", Subheading: "Conecta tu agente como administrador: cuentas y sistema por MCP."},
	{Key: "admin-sistema", File: "admin-sistema.html", Title: "Sistema", Active: "admin-sistema", Breadcrumb: "Admin · Sistema", Eyebrow: "Admin", Heading: "Sistema", Subheading: "Nombre de la instalación, servicio, límite de intentos y respaldos."},
	{Key: "inicio", File: "inicio.html", Title: "Inicio", Active: "inicio", Auth: true},
	{Key: "login", File: "login.html", Title: "Iniciar sesión", Active: "login", Auth: true},
	{Key: "login-2fa", File: "login-2fa.html", Title: "Verificación en dos pasos", Active: "login", Auth: true},
	{Key: "recuperar", File: "recuperar.html", Title: "Recuperar acceso", Active: "login", Auth: true},
	{Key: "autorizar", File: "autorizar.html", Title: "Autorizar acceso", Active: "autorizar", Auth: true},
	{Key: "setup", File: "setup.html", Title: "Configuración inicial", Active: "setup", Auth: true},
	{Key: "servidor", File: "servidor.html", Title: "Servidor", Active: "servidor", Breadcrumb: "Servidor", Eyebrow: "Administración del servidor", Heading: "Servidor", Subheading: "CPU, memoria, disco, red y procesos con datos simulados en el navegador (plantilla)."},
	{Key: "firewall", File: "firewall.html", Title: "Firewall", Active: "firewall", Breadcrumb: "Firewall", Eyebrow: "Administración del servidor", Heading: "Firewall", Subheading: "Reglas de puertos simuladas en el navegador: ver, crear, editar y eliminar."},
	{Key: "procesos", File: "procesos.html", Title: "Procesos", Active: "procesos", Breadcrumb: "Procesos", Eyebrow: "Administración del servidor", Heading: "Procesos", Subheading: "Procesos simulados en el navegador: terminar, forzar y cambiar prioridad."},
	{Key: "honeypot", File: "honeypot.html", Title: "Honeypot", Active: "honeypot", Breadcrumb: "Honeypot", Eyebrow: "Administración del servidor", Heading: "Honeypot", Subheading: "Servidor falso (SSH señuelo) simulado en el navegador: puertos expuestos e intentos de bots."},
	{Key: "logs", File: "logs.html", Title: "Logs", Active: "logs", Breadcrumb: "Logs", Eyebrow: "Administración del servidor", Heading: "Logs", Subheading: "Visor de logs simulado en el navegador: niveles, servicios, búsqueda y descarga."},
	{Key: "cron", File: "cron.html", Title: "Tareas programadas", Active: "cron", Breadcrumb: "Tareas programadas", Eyebrow: "Administración del servidor", Heading: "Tareas programadas", Subheading: "Cron en lenguaje humano, simulado en el navegador."},
	{Key: "archivos", File: "archivos.html", Title: "Archivos", Active: "archivos", Breadcrumb: "Archivos", Eyebrow: "Tu cuenta", Heading: "Tus archivos", Subheading: "Tu carpeta real y persistente: subir, editar con el editor de código, renombrar, descargar y eliminar."},
	{Key: "fotos", File: "fotos.html", Title: "Fotos", Active: "fotos", Breadcrumb: "Fotos", Eyebrow: "Tu cuenta", Heading: "Fotos", Subheading: ""},
	{Key: "agente-actividad", File: "agente-actividad.html", Title: "Actividad del agente", Active: "agente-actividad", Breadcrumb: "Agente", Eyebrow: "Agente", Heading: "Actividad del agente", Subheading: "Qué comandos ejecuta tu agente y por qué."},
	{Key: "agente-permisos", File: "agente-permisos.html", Title: "Permisos del agente", Active: "agente-permisos", Breadcrumb: "Agente", Eyebrow: "Agente", Heading: "Permisos del agente", Subheading: "Autonomía, políticas y aprobaciones de tu agente."},
	{Key: "agente-contenedores", File: "agente-contenedores.html", Title: "Contenedores", Active: "agente-contenedores", Breadcrumb: "Agente", Eyebrow: "Agente", Heading: "Contenedores", Subheading: "Contenedores e imágenes que administra tu agente."},
	{Key: "agente-sesiones", File: "agente-sesiones.html", Title: "Sesiones del agente", Active: "agente-sesiones", Breadcrumb: "Agente", Eyebrow: "Agente", Heading: "Sesiones del agente", Subheading: "Sesiones activas y tokens con alcances."},
		{Key: "modal-dashboard", File: "modal-dashboard.html", Title: "Dashboard", Active: "modal-dashboard", Breadcrumb: "modal-app", Eyebrow: "modal-app", Heading: "Dashboard", Subheading: "Frontend simulado en JS."},
	{Key: "modal-cuentas", File: "modal-cuentas.html", Title: "Cuentas", Active: "modal-cuentas", Breadcrumb: "modal-app", Eyebrow: "modal-app", Heading: "Cuentas", Subheading: "Frontend simulado en JS."},
	{Key: "modal-apps", File: "modal-apps.html", Title: "Apps", Active: "modal-apps", Breadcrumb: "modal-app", Eyebrow: "modal-app", Heading: "Apps", Subheading: "Frontend simulado en JS."},
	{Key: "modal-app", File: "modal-app.html", Title: "modal-app", Active: "modal-app", Breadcrumb: "modal-app", Eyebrow: "modal-app", Heading: "modal-app", Subheading: "Frontend simulado en JS."},
	{Key: "modal-desplegar", File: "modal-desplegar.html", Title: "Desplegar", Active: "modal-desplegar", Breadcrumb: "modal-app", Eyebrow: "modal-app", Heading: "Desplegar", Subheading: "Frontend simulado en JS."},
	{Key: "modal-tienda", File: "modal-tienda.html", Title: "Tienda", Active: "modal-tienda", Breadcrumb: "modal-app", Eyebrow: "modal-app", Heading: "Tienda", Subheading: "Frontend simulado en JS."},
	{Key: "modal-tienda-detalle", File: "modal-tienda-detalle.html", Title: "modal-tienda-detalle", Active: "modal-tienda-detalle", Breadcrumb: "modal-app", Eyebrow: "modal-app", Heading: "modal-tienda-detalle", Subheading: "Frontend simulado en JS."},
	{Key: "modal-volumenes", File: "modal-volumenes.html", Title: "Volúmenes", Active: "modal-volumenes", Breadcrumb: "modal-app", Eyebrow: "modal-app", Heading: "Volúmenes", Subheading: "Frontend simulado en JS."},
	{Key: "modal-credito", File: "modal-credito.html", Title: "Crédito", Active: "modal-credito", Breadcrumb: "modal-app", Eyebrow: "modal-app", Heading: "Crédito", Subheading: "Frontend simulado en JS."},
	{Key: "modal-logs", File: "modal-logs.html", Title: "Logs", Active: "modal-logs", Breadcrumb: "modal-app", Eyebrow: "modal-app", Heading: "Logs", Subheading: "Frontend simulado en JS."},
	{Key: "modal-doctor", File: "modal-doctor.html", Title: "Doctor", Active: "modal-doctor", Breadcrumb: "modal-app", Eyebrow: "modal-app", Heading: "Doctor", Subheading: "Frontend simulado en JS."},
	{Key: "modal-ajustes", File: "modal-ajustes.html", Title: "Ajustes", Active: "modal-ajustes", Breadcrumb: "modal-app", Eyebrow: "modal-app", Heading: "Ajustes", Subheading: "Frontend simulado en JS."},
	{Key: "perfiles", File: "perfiles.html", Title: "Perfiles", Active: "perfiles", Breadcrumb: "Perfiles", Eyebrow: "Equipo", Heading: "Perfiles", Subheading: "Usuarios del equipo."},
	{Key: "tienda", File: "tienda.html", Title: "Tienda", Active: "tienda", Breadcrumb: "Tienda", Eyebrow: "Extensiones", Heading: "Tienda", Subheading: "Skills, plugins, módulos e integraciones."},
	{Key: "git", File: "git.html", Title: "Git", Active: "git", Breadcrumb: "Git", Eyebrow: "Desarrollo", Heading: "Cliente Git", Subheading: "Cambios, commits y ramas del proyecto."},
	{Key: "cms-entradas", File: "cms-entradas.html", Title: "Entradas", Active: "cms-entradas", Breadcrumb: "CMS", Eyebrow: "CMS", Heading: "Entradas", Subheading: "Artículos del blog: borrador o publicado."},
	{Key: "cms-paginas", File: "cms-paginas.html", Title: "Páginas", Active: "cms-paginas", Breadcrumb: "CMS", Eyebrow: "CMS", Heading: "Páginas", Subheading: "Páginas fijas del sitio."},
	{Key: "cms-categorias", File: "cms-categorias.html", Title: "Categorías", Active: "cms-categorias", Breadcrumb: "CMS", Eyebrow: "CMS", Heading: "Categorías", Subheading: "Categorías de las entradas."},
	{Key: "cms-etiquetas", File: "cms-etiquetas.html", Title: "Etiquetas", Active: "cms-etiquetas", Breadcrumb: "CMS", Eyebrow: "CMS", Heading: "Etiquetas", Subheading: ""},
	{Key: "cms-medios", File: "cms-medios.html", Title: "Medios", Active: "cms-medios", Breadcrumb: "CMS", Eyebrow: "CMS", Heading: "Medios", Subheading: ""},
	{Key: "cms-comentarios", File: "cms-comentarios.html", Title: "Comentarios", Active: "cms-comentarios", Breadcrumb: "CMS", Eyebrow: "CMS", Heading: "Comentarios", Subheading: ""},
	{Key: "cms-autores", File: "cms-autores.html", Title: "Autores", Active: "cms-autores", Breadcrumb: "CMS", Eyebrow: "CMS", Heading: "Autores", Subheading: ""},
	{Key: "cms-ajustes", File: "cms-ajustes.html", Title: "Ajustes", Active: "cms-ajustes", Breadcrumb: "CMS", Eyebrow: "CMS", Heading: "Ajustes", Subheading: ""},
	{Key: "cms-menus", File: "cms-menus.html", Title: "Menús", Active: "cms-menus", Breadcrumb: "CMS", Eyebrow: "CMS", Heading: "Menús", Subheading: "Navegación principal del sitio."},
	{Key: "cms-editor", File: "cms-editor.html", Title: "Editor", Active: "cms-entradas", Breadcrumb: "CMS", Eyebrow: "CMS", Heading: "Editor", Subheading: ""},
	{Key: "copias", File: "copias.html", Title: "Copias de seguridad", Active: "copias", Breadcrumb: "Copias de seguridad", Eyebrow: "Administración del servidor", Heading: "Copias de seguridad", Subheading: "Copias automáticas y manuales simuladas en el navegador."},
	{Key: "uptime", File: "uptime.html", Title: "Uptime", Active: "uptime", Breadcrumb: "Uptime", Eyebrow: "Administración del servidor", Heading: "Uptime", Subheading: "Monitores de disponibilidad simulados en el navegador."},
	{Key: "dominios", File: "dominios.html", Title: "Dominios y SSL", Active: "dominios", Breadcrumb: "Dominios y SSL", Eyebrow: "Administración del servidor", Heading: "Dominios y SSL", Subheading: "Dominios, DNS y certificados simulados en el navegador."},
	{Key: "uso", File: "uso.html", Title: "Uso y cuota", Active: "uso", Breadcrumb: "Uso y cuota", Eyebrow: "Tu cuenta", Heading: "Uso y cuota", Subheading: "Tu consumo del mes, simulado en el navegador."},
	{Key: "planes", File: "planes.html", Title: "Planes", Active: "planes", Breadcrumb: "Planes", Eyebrow: "Tu cuenta", Heading: "Planes", Subheading: "Elige el plan que le queda a tu proyecto."},
	{Key: "facturas", File: "facturas.html", Title: "Facturas", Active: "facturas", Breadcrumb: "Facturas", Eyebrow: "Tu cuenta", Heading: "Facturas", Subheading: "Tu historial de pagos, simulado en el navegador."},
	{Key: "equipo", File: "equipo.html", Title: "Equipo", Active: "equipo", Breadcrumb: "Equipo", Eyebrow: "Tu cuenta", Heading: "Equipo", Subheading: "Personas con acceso a tu cuenta."},
	{Key: "checkout", File: "checkout.html", Title: "Pagar", Active: "checkout", Breadcrumb: "Pagar", Eyebrow: "Tu cuenta", Heading: "Pagar", Subheading: "Completa tu pago, simulado en el navegador."},
	{Key: "tickets", File: "tickets.html", Title: "Soporte", Active: "tickets", Breadcrumb: "Soporte", Eyebrow: "Tu cuenta", Heading: "Soporte", Subheading: "Tickets de soporte simulados en el navegador."},
	{Key: "auditoria", File: "auditoria.html", Title: "Actividad", Active: "auditoria", Breadcrumb: "Actividad", Eyebrow: "Tu cuenta", Heading: "Actividad", Subheading: "Quién hizo qué en tu cuenta, simulado en el navegador."},
	{Key: "apikeys", File: "apikeys.html", Title: "API keys", Active: "apikeys", Breadcrumb: "API keys", Eyebrow: "Tu cuenta", Heading: "API keys", Subheading: "Claves por proyecto simuladas en el navegador."},
	{Key: "basedatos", File: "basedatos.html", Title: "Base de datos", Active: "basedatos", Breadcrumb: "Base de datos", Eyebrow: "Administración del servidor", Heading: "Base de datos", Subheading: "Explorador de tablas y consultas simulado en el navegador."},
	{Key: "cola", File: "cola.html", Title: "Cola de trabajos", Active: "cola", Breadcrumb: "Cola de trabajos", Eyebrow: "Administración del servidor", Heading: "Cola de trabajos", Subheading: "Trabajos en segundo plano simulados en el navegador."},
	{Key: "claves-ssh", File: "claves-ssh.html", Title: "Claves SSH", Active: "claves-ssh", Breadcrumb: "Claves SSH", Eyebrow: "Administración del servidor", Heading: "Claves SSH", Subheading: "Claves autorizadas simuladas en el navegador."},
	{Key: "usuarios-sistema", File: "usuarios-sistema.html", Title: "Usuarios del sistema", Active: "usuarios-sistema", Breadcrumb: "Usuarios del sistema", Eyebrow: "Administración del servidor", Heading: "Usuarios del sistema", Subheading: "Cuentas del servidor simuladas en el navegador."},
	{Key: "servidores-ssh", File: "servidores-ssh.html", Title: "Servidores SSH", Active: "servidores-ssh", Breadcrumb: "Servidores SSH", Eyebrow: "Administración del servidor", Heading: "Servidores SSH", Subheading: "Conexiones SSH simuladas en el navegador."},
	{Key: "mapa", File: "mapa.html", Title: "Mapa", Active: "mapa", Breadcrumb: "Mapa", Eyebrow: "Administración del servidor", Heading: "Mapa de servidores", Subheading: "Ubicación y estado simulados en el navegador."},
	{Key: "red", File: "red.html", Title: "Red", Active: "red", Breadcrumb: "Red", Eyebrow: "Administración del servidor", Heading: "Red", Subheading: "Interfaces y velocidad simuladas en el navegador."},
	{Key: "actualizaciones", File: "actualizaciones.html", Title: "Actualizaciones", Active: "actualizaciones", Breadcrumb: "Actualizaciones", Eyebrow: "Administración del servidor", Heading: "Actualizaciones", Subheading: "Paquetes pendientes simulados en el navegador."},
	{Key: "webhooks", File: "webhooks.html", Title: "Webhooks", Active: "webhooks", Breadcrumb: "Webhooks", Eyebrow: "Administración del servidor", Heading: "Webhooks", Subheading: "Endpoints y entregas simulados en el navegador."},
	{Key: "entorno", File: "entorno.html", Title: "Variables de entorno", Active: "entorno", Breadcrumb: "Variables de entorno", Eyebrow: "Administración del servidor", Heading: "Variables de entorno", Subheading: "Editor .env simulado en el navegador."},
	{Key: "terminal", File: "terminal.html", Title: "Terminal", Active: "terminal", Breadcrumb: "Terminal", Eyebrow: "Administración del servidor", Heading: "Terminal", Subheading: "Shell real en el servidor. Solo administradores; la sesión se reanuda si recargas."},
	{Key: "plantillas", File: "plantillas.html", Title: "Plantillas", Active: "plantillas", Breadcrumb: "Kit · Plantillas", Eyebrow: "ThowiKit", Heading: "Plantillas de proyecto", Subheading: "Proyectos completos listos para copiar: diseño y componentes ya conectados, sin rehacer nada."},
	{Key: "componentes", File: "componentes.html", Title: "Componentes", Active: "componentes", Breadcrumb: "Kit · Componentes", Eyebrow: "ThowiKit", Heading: "Componentes reutilizables", Subheading: "Piezas importables por separado: importa solo lo que tu proyecto necesita."},
}

func SampleData(p PageDef) PageData {
	return PageData{
		Title:      p.Title,
		Active:     p.Active,
		Breadcrumb: p.Breadcrumb,
		Eyebrow:    p.Eyebrow,
		Heading:    p.Heading,
		Subheading: p.Subheading,
		User: User{
			Initials: "?",
			Timezone: "America/Mexico_City (GMT-6)",
		},
		Year: time.Now().Year(),
	}
}

// ---------- Motor: layout + partials + página ----------

func dict(values ...any) (map[string]any, error) {
	if len(values)%2 != 0 {
		return nil, fmt.Errorf("dict: número impar de argumentos")
	}
	m := make(map[string]any, len(values)/2)
	for i := 0; i < len(values); i += 2 {
		key, ok := values[i].(string)
		if !ok {
			return nil, fmt.Errorf("dict: la clave debe ser texto")
		}
		m[key] = values[i+1]
	}
	return m, nil
}

// Pages indexa las páginas del panel por su clave.
var Pages = func() map[string]PageDef {
	m := make(map[string]PageDef, len(pageList))
	for _, p := range pageList {
		m[p.Key] = p
	}
	return m
}()
