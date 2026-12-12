package handlers

import (
	"net/http"
	"net/url"
	"os"
	"strings"

	"go.laravel.com/config"
	"go.laravel.com/web"
)

// PanelFavicon sirve los iconos de la instalación desde public/.
func PanelFavicon(r *web.Request) *web.Response {
	switch r.URL.Path {
	case "/favicon.ico", "/favicon.png", "/apple-touch-icon.png", "/logo.svg":
		return web.File("public" + r.URL.Path)
	}
	return web.Text("").WithStatus(404)
}

// TrustAppHosts sustituye al TrustHosts del framework: confía en el host
// de APP_URL (si está definida) y en los hosts locales de desarrollo y
// health checks. En local/testing confía en todo. Hosts ajenos: 400.
type TrustAppHosts struct{}

func (TrustAppHosts) Handle(r *web.Request, next web.Next) *web.Response {
	if cfg := config.From(r); cfg.App.Env == config.Local || cfg.App.Env == config.Testing {
		return next(r)
	}
	host := strings.ToLower(r.Hostname())
	if host == "localhost" || host == "127.0.0.1" || host == "::1" {
		return next(r)
	}
	if appURL := strings.TrimSpace(os.Getenv("APP_URL")); appURL != "" {
		if u, err := url.Parse(appURL); err == nil && strings.EqualFold(u.Hostname(), host) {
			return next(r)
		}
		return web.Abortf(http.StatusBadRequest, "El host `%s` no es de confianza.", host)
	}
	// Sin APP_URL no hay host canónico que exigir: se acepta el de la
	// petición (el descubrimiento OAuth anuncia ese mismo origen).
	return next(r)
}
