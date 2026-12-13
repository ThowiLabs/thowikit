package handlers

import (
	"strings"

	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
)

// Buscador global del panel: secciones del panel, tokens de la cuenta y
// (para el administrador) cuentas. Todo acotado a la sesión; resultados
// limitados y sin consultas pesadas.

type searchItem struct {
	Group string `json:"group"`
	Title string `json:"title"`
	Hint  string `json:"hint"`
	Href  string `json:"href"`
	Icon  string `json:"icon"`
}

func searchNorm(s string) string {
	s = strings.ToLower(s)
	replacer := strings.NewReplacer("á", "a", "é", "e", "í", "i", "ó", "o", "ú", "u", "ü", "u", "ñ", "n")
	return replacer.Replace(s)
}

func searchMatch(q, text string) bool {
	return strings.Contains(searchNorm(text), q)
}

var panelSections = []searchItem{
	{Group: "Secciones", Title: "Resumen", Href: "/dashboard", Icon: "bi-speedometer2"},
	{Group: "Secciones", Title: "Conecta tu agente", Href: "/conectar", Icon: "bi-plug"},
	{Group: "Secciones", Title: "Tokens MCP", Href: "/tokens", Icon: "bi-key"},
	{Group: "Secciones", Title: "Ajustes", Href: "/ajustes", Icon: "bi-gear"},
	{Group: "Secciones", Title: "Perfil", Href: "/perfil", Icon: "bi-person"},
	{Group: "Secciones", Title: "Sesiones", Hint: "Ver y cerrar tus sesiones abiertas", Href: "/sesiones", Icon: "bi-display"},
	{Group: "Secciones", Title: "Archivos", Hint: "Tu carpeta real: subir, editar, renombrar, eliminar", Href: "/archivos", Icon: "bi-folder"},
	{Group: "Secciones", Title: "Fotos", Hint: "Tus fotos y videos", Href: "/fotos", Icon: "bi-images"},
	{Group: "Agente", Title: "Actividad del agente", Hint: "Comandos que ejecuta tu agente", Href: "/agente/actividad", Icon: "bi-activity"},
	{Group: "Agente", Title: "Permisos del agente", Hint: "Autonomía y aprobaciones", Href: "/agente/permisos", Icon: "bi-shield-check"},
	{Group: "Agente", Title: "Contenedores", Hint: "Contenedores e imágenes", Href: "/agente/contenedores", Icon: "bi-box"},
	{Group: "Agente", Title: "Sesiones del agente", Hint: "Sesiones y tokens con alcances", Href: "/agente/sesiones", Icon: "bi-broadcast"},
	{Group: "CMS", Title: "Entradas", Hint: "Artículos del blog", Href: "/cms/entradas", Icon: "bi-file-text"},
	{Group: "CMS", Title: "Páginas", Hint: "Páginas fijas del sitio", Href: "/cms/paginas", Icon: "bi-file-earmark"},
	{Group: "CMS", Title: "Categorías", Hint: "Categorías de entradas", Href: "/cms/categorias", Icon: "bi-tags"},
	{Group: "CMS", Title: "Menús", Hint: "Navegación del sitio", Href: "/cms/menus", Icon: "bi-list"},
	{Group: "Secciones", Title: "Guía de conexión", Href: "/guia", Icon: "bi-book"},
}

var adminSections = []searchItem{
	{Group: "Servidor", Title: "Servidor", Hint: "CPU, RAM, disco, red y procesos en vivo", Href: "/servidor", Icon: "bi-hdd-network"},
	{Group: "Servidor", Title: "Firewall", Hint: "Reglas de puertos: crear, editar, eliminar", Href: "/firewall", Icon: "bi-shield-lock"},
	{Group: "Servidor", Title: "Procesos", Hint: "Terminar, forzar y prioridad de procesos", Href: "/procesos", Icon: "bi-list-task"},
	{Group: "Servidor", Title: "Honeypot", Hint: "SSH falso: puertos señuelo e intentos de bots", Href: "/honeypot", Icon: "bi-bug"},
	{Group: "Servidor", Title: "Logs", Hint: "Visor de logs con niveles y búsqueda", Href: "/logs", Icon: "bi-journal-text"},
	{Group: "Servidor", Title: "Tareas programadas", Hint: "Cron en lenguaje humano", Href: "/cron", Icon: "bi-clock-history"},
	{Group: "Servidor", Title: "Copias de seguridad", Hint: "Copias automáticas y manuales simuladas en el navegador.", Href: "/copias", Icon: "bi-archive"},
	{Group: "Servidor", Title: "Uptime", Hint: "Monitores de disponibilidad simulados en el navegador.", Href: "/uptime", Icon: "bi-activity"},
	{Group: "Servidor", Title: "Dominios y SSL", Hint: "Dominios, DNS y certificados simulados en el navegador.", Href: "/dominios", Icon: "bi-globe"},
	{Group: "Servidor", Title: "Base de datos", Hint: "Explorador de tablas y consultas simulado en el navegador.", Href: "/basedatos", Icon: "bi-database"},
	{Group: "Servidor", Title: "Cola de trabajos", Hint: "Trabajos en segundo plano simulados en el navegador.", Href: "/cola", Icon: "bi-list-task"},
	{Group: "Servidor", Title: "Claves SSH", Hint: "Claves autorizadas simuladas en el navegador.", Href: "/claves-ssh", Icon: "bi-key"},
	{Group: "Servidor", Title: "Usuarios del sistema", Hint: "Cuentas del servidor simuladas en el navegador.", Href: "/usuarios-sistema", Icon: "bi-people"},
	{Group: "Servidor", Title: "Red", Hint: "Interfaces y velocidad simuladas en el navegador.", Href: "/red", Icon: "bi-ethernet"},
	{Group: "Servidor", Title: "Actualizaciones", Hint: "Paquetes pendientes simulados en el navegador.", Href: "/actualizaciones", Icon: "bi-arrow-up-circle"},
	{Group: "Servidor", Title: "Webhooks", Hint: "Endpoints y entregas simulados en el navegador.", Href: "/webhooks", Icon: "bi-send"},
	{Group: "Servidor", Title: "Variables de entorno", Hint: "Editor .env simulado en el navegador.", Href: "/entorno", Icon: "bi-sliders"},
	{Group: "Servidor", Title: "Terminal", Hint: "Shell real en el servidor", Href: "/terminal", Icon: "bi-terminal"},
	{Group: "ThowiKit", Title: "Plantillas", Hint: "Plantillas de proyecto del kit", Href: "/plantillas", Icon: "bi-layout-text-window-reverse"},
	{Group: "ThowiKit", Title: "Componentes", Hint: "Componentes reutilizables del kit", Href: "/componentes", Icon: "bi-boxes"},
	{Group: "Administración", Title: "Panel de administración", Href: "/admin", Icon: "bi-shield-lock"},
	{Group: "Administración", Title: "Cuentas", Href: "/admin/cuentas", Icon: "bi-people"},
	{Group: "Administración", Title: "Tokens de administración", Href: "/admin/tokens", Icon: "bi-key"},
	{Group: "Administración", Title: "Sistema", Href: "/admin/sistema", Icon: "bi-hdd-stack"},
}

// GlobalSearch responde JSON para el buscador del topbar.
func GlobalSearch(r *web.Request) *web.Response {
	user := models.CurrentUser(r)
	if user == nil {
		return web.JSON(map[string]any{"items": []searchItem{}}).WithStatus(401)
	}
	q := searchNorm(strings.TrimSpace(r.URL.Query().Get("q")))
	items := []searchItem{}
	if len([]rune(q)) < 2 {
		return web.JSON(map[string]any{"items": items})
	}
	if len(q) > 80 {
		q = q[:80]
	}
	if account := models.AccountForUser(r, user.ID); account != nil {
		if tokens, err := models.TokensOfAccount(r, account.ID); err == nil {
			n := 0
			for _, t := range tokens {
				if searchMatch(q, t.Name) && n < 6 {
					items = append(items, searchItem{Group: "Tokens", Title: t.Name, Hint: t.Masked, Href: "/tokens", Icon: "bi-key"})
					n++
				}
			}
		}
	}
	for _, s := range panelSections {
		if searchMatch(q, s.Title) {
			items = append(items, s)
		}
	}
	if user.IsAdmin() {
		for _, s := range adminSections {
			if searchMatch(q, s.Title) {
				items = append(items, s)
			}
		}
		if accounts, err := models.AllAccounts(r); err == nil {
			n := 0
			for _, a := range accounts {
				owner, err := models.UserByID(r, a.UserID)
				if err != nil {
					continue
				}
				if searchMatch(q, owner.Name+" "+owner.Email) && n < 6 {
					items = append(items, searchItem{Group: "Cuentas", Title: owner.Name, Hint: owner.Email, Href: "/admin/cuentas", Icon: "bi-person"})
					n++
				}
			}
		}
	}
	if len(items) > 24 {
		items = items[:24]
	}
	return web.JSON(map[string]any{"items": items})
}
