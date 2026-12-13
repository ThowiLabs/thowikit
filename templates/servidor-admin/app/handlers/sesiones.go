package handlers

// Sesiones reales del usuario: se leen de la tabla `sessions` que ya
// mantiene el framework (id, user_id, ip_address, user_agent,
// last_activity). Cerrar una sesión borra su fila: ese navegador
// queda fuera en su siguiente petición. La sesión actual se marca y
// no se puede cerrar desde aquí (para eso está Salir).

import (
	"strings"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
)

type sessionRow struct {
	ID           string     `json:"id"`
	UserID       *int64     `json:"user_id"`
	IPAddress    *string    `json:"ip_address"`
	UserAgent    *string    `json:"user_agent"`
	LastActivity *time.Time `json:"last_activity"`
}

// deviceLabel traduce el User-Agent a algo legible: «Chrome · Windows».
func deviceLabel(ua string) (device, icon string) {
	browser := "Navegador"
	switch {
	case strings.Contains(ua, "Edg/"):
		browser = "Edge"
	case strings.Contains(ua, "OPR/") || strings.Contains(ua, "Opera"):
		browser = "Opera"
	case strings.Contains(ua, "Firefox/"):
		browser = "Firefox"
	case strings.Contains(ua, "Chrome/") || strings.Contains(ua, "CriOS"):
		browser = "Chrome"
	case strings.Contains(ua, "Safari/"):
		browser = "Safari"
	case strings.Contains(ua, "curl"):
		browser = "curl"
	}
	osName, icon := "", "bi-display"
	switch {
	case strings.Contains(ua, "iPhone"):
		osName, icon = "iPhone", "bi-phone"
	case strings.Contains(ua, "iPad"):
		osName, icon = "iPad", "bi-tablet"
	case strings.Contains(ua, "Android"):
		osName, icon = "Android", "bi-phone"
	case strings.Contains(ua, "Windows"):
		osName = "Windows"
	case strings.Contains(ua, "Mac OS") || strings.Contains(ua, "Macintosh"):
		osName = "macOS"
	case strings.Contains(ua, "Linux"):
		osName = "Linux"
	}
	if osName == "" {
		return browser, icon
	}
	return browser + " · " + osName, icon
}

func currentSessionID(r *web.Request) string {
	if r.HasSession() {
		return r.Session().ID()
	}
	return ""
}

// MySessions lista las sesiones abiertas del usuario actual.
func MySessions(r *web.Request) *web.Response {
	user := models.CurrentUser(r)
	if user == nil {
		return kitJSONError(401, "Inicia sesión para ver tus sesiones.")
	}
	rows, err := db.Table("sessions").WhereEq("user_id", user.ID).
		OrderByDesc("last_activity").Get[sessionRow](r)
	if err != nil {
		return kitJSONError(500, "No se pudieron leer tus sesiones.")
	}
	current := currentSessionID(r)
	items := []map[string]any{}
	for _, s := range rows {
		ua, ip := "", ""
		if s.UserAgent != nil {
			ua = *s.UserAgent
		}
		if s.IPAddress != nil {
			ip = *s.IPAddress
		}
		device, icon := deviceLabel(ua)
		last := ""
		if s.LastActivity != nil {
			last = s.LastActivity.Format(time.RFC3339)
		}
		items = append(items, map[string]any{
			"id": s.ID, "device": device, "icon": icon, "ip": ip,
			"userAgent": ua, "lastActivity": last, "current": s.ID == current,
		})
	}
	return web.JSON(map[string]any{"sessions": items})
}

// CloseMySession cierra una sesión propia (no la actual).
func CloseMySession(r *web.Request) *web.Response {
	user := models.CurrentUser(r)
	if user == nil {
		return kitJSONError(401, "Inicia sesión.")
	}
	id := r.PathValue("id")
	if id == currentSessionID(r) {
		return kitJSONError(400, "Esta es tu sesión actual; usa Salir para cerrarla.")
	}
	n, err := db.Table("sessions").WhereEq("id", id).WhereEq("user_id", user.ID).Delete(r)
	if err != nil {
		return kitJSONError(500, "No se pudo cerrar la sesión.")
	}
	if n == 0 {
		return kitJSONError(404, "Esa sesión ya no existe.")
	}
	return web.JSON(map[string]bool{"ok": true})
}

// CloseOtherSessions cierra todas las sesiones menos la actual.
func CloseOtherSessions(r *web.Request) *web.Response {
	user := models.CurrentUser(r)
	if user == nil {
		return kitJSONError(401, "Inicia sesión.")
	}
	n, err := db.Table("sessions").WhereEq("user_id", user.ID).
		WhereNe("id", currentSessionID(r)).Delete(r)
	if err != nil {
		return kitJSONError(500, "No se pudieron cerrar las sesiones.")
	}
	return web.JSON(map[string]any{"ok": true, "closed": n})
}
