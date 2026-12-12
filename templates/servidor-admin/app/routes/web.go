package routes

import (
	"net/http"

	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/handlers"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", handlers.Home)

	route.Get("/setup", handlers.SetupShow)
	route.Post("/setup", handlers.SetupStore)

	route.Get("/login", handlers.LoginShow).Name("login")
	route.Post("/login", handlers.LoginStore)
	route.Get("/login/2fa", handlers.Login2FAShow)
	route.Post("/login/2fa", handlers.Login2FAStore)
	route.Get("/recuperar/{token}", handlers.RecoverPage)
	route.Post("/recuperar/{token}", handlers.RecoverStore)
	route.Post("/logout", handlers.Logout)

	route.Get("/favicon.ico", handlers.PanelFavicon)
	route.Get("/favicon.png", handlers.PanelFavicon)
	route.Get("/apple-touch-icon.png", handlers.PanelFavicon)
	route.Get("/logo.svg", handlers.PanelFavicon)
	route.Get("/guia", handlers.Page("guia"))
	// Assets embebidos de ThowiKit (diseño, gráficas, terminal).
	route.Get("/kit/assets/thowikit.css", handlers.KitCSS)
	route.Get("/kit/assets/charts.js", handlers.KitChartsJS)
	route.Get("/kit/assets/serveradmin.js", handlers.KitServerAdminJS)
	route.Get("/kit/assets/terminal.js", handlers.KitTerminalJS)
	route.Get("/kit/assets/xterm.js", handlers.KitXtermJS)
	route.Get("/kit/assets/xterm.css", handlers.KitXtermCSS)
	route.Get("/kit/assets/addon-fit.js", handlers.KitFitJS)
	route.Get("/pow/challenge", handlers.PowChallenge)
	route.Post("/pow/verify", handlers.PowVerify)
	route.Get("/pow/solver.js", handlers.PowSolver)
	route.Get("/.well-known/oauth-protected-resource", handlers.OAuthProtectedResource)
	route.Get("/.well-known/oauth-protected-resource/mcp", handlers.OAuthProtectedResource)
	route.Get("/.well-known/oauth-authorization-server", handlers.OAuthAuthServer)
	route.Post("/oauth/register", handlers.OAuthRegister)
	route.Get("/oauth/authorize", handlers.OAuthAuthorize)
	route.Post("/oauth/authorize", handlers.OAuthAuthorizePost)
	route.Post("/oauth/token", handlers.OAuthToken)
	route.Post("/mcp", handlers.McpEndpoint)
	route.Get("/mcp", handlers.McpEndpoint)
	route.Delete("/mcp", handlers.McpEndpoint)
	route.Post("/mcp/{token}", handlers.McpEndpoint)
	route.Get("/mcp/{token}", handlers.McpEndpoint)
	route.Delete("/mcp/{token}", handlers.McpEndpoint)

	route.Middleware(handlers.RequireAuth{}).Group(func(route *routing.Router) {
		route.Get("/dashboard", handlers.Page("dashboard")).Name("dashboard")
		route.Get("/buscar", handlers.GlobalSearch)
		route.Get("/conectar", handlers.Page("conectar"))
		route.Post("/conectar/token", handlers.ConnectToken)
		route.Get("/conectar/estado", handlers.ConnectStatus)
		route.Get("/tokens", handlers.Page("tokens"))
		route.Get("/ajustes", handlers.Page("ajustes"))
		route.Get("/perfil", handlers.Page("perfil"))

		// ThowiKit: servidor, terminal, plantillas y componentes (solo admin).
		route.Get("/servidor", handlers.AdminPage("servidor"))
		route.Get("/servidor/datos", handlers.AdminOnly(handlers.KitServerData))
		route.Get("/servidor/salida", handlers.AdminOnly(handlers.KitServerStream))
		route.Get("/firewall", handlers.AdminPage("firewall"))
		route.Get("/firewall/reglas", handlers.AdminOnly(handlers.KitFirewallStatus))
		route.Post("/firewall/reglas", handlers.AdminOnly(handlers.KitFirewallCreate))
		route.Post("/firewall/reglas/editar", handlers.AdminOnly(handlers.KitFirewallEdit))
		route.Post("/firewall/reglas/eliminar", handlers.AdminOnly(handlers.KitFirewallDelete))
		route.Get("/procesos", handlers.AdminPage("procesos"))
		route.Get("/procesos/lista", handlers.AdminOnly(handlers.KitProcesses))
		route.Post("/procesos/terminar", handlers.AdminOnly(handlers.KitProcessTerminate))
		route.Post("/procesos/prioridad", handlers.AdminOnly(handlers.KitProcessRenice))
		route.Get("/terminal", handlers.AdminPage("terminal"))
		route.Post("/terminal/sesiones", handlers.AdminOnly(handlers.KitTerminalCreate))
		route.Get("/terminal/sesiones/{id}/flujo", handlers.AdminOnly(handlers.KitTerminalStream))
		route.Post("/terminal/sesiones/{id}/entrada", handlers.AdminOnly(handlers.KitTerminalInput))
		route.Post("/terminal/sesiones/{id}/tamano", handlers.AdminOnly(handlers.KitTerminalResize))
		route.Post("/terminal/sesiones/{id}/cerrar", handlers.AdminOnly(handlers.KitTerminalClose))
		route.Get("/plantillas", handlers.AdminPage("plantillas"))
		route.Get("/componentes", handlers.AdminPage("componentes"))

		route.Get("/admin", handlers.AdminPage("admin"))
		route.Get("/admin/cuentas", handlers.AdminPage("admin-cuentas"))
		route.Post("/admin/cuentas", handlers.AdminOnly(handlers.AdminCreateUser))
		route.Post("/admin/cuentas/{id}/suspender", handlers.AdminOnly(handlers.SuspendAccount))
		route.Post("/admin/cuentas/{id}/activar", handlers.AdminOnly(handlers.ActivateAccount))
		route.Post("/admin/cuentas/{id}/password", handlers.AdminOnly(handlers.AdminResetPassword))
		route.Post("/admin/cuentas/{id}/recuperar", handlers.AdminOnly(handlers.AdminRecoveryLink))
		route.Post("/admin/cuentas/{id}/2fa/desactivar", handlers.AdminOnly(handlers.AdminDisable2FA))
		route.Get("/admin/tokens", handlers.AdminPage("admin-tokens"))
		route.Post("/admin/tokens", handlers.AdminOnly(handlers.AdminCreateToken))
		route.Post("/admin/tokens/{id}/revocar", handlers.AdminOnly(handlers.AdminRevokeToken))
		route.Get("/admin/sistema", handlers.AdminPage("admin-sistema"))
		route.Post("/admin/sistema/appname", handlers.AdminOnly(handlers.AdminAppName))
		route.Post("/admin/sistema/backup", handlers.AdminOnly(handlers.AdminBackupNow))
		route.Post("/admin/sistema/ratelimit", handlers.AdminOnly(handlers.AdminRateLimit))
		route.Get("/admin/sistema/backup/{name}", handlers.AdminOnly(handlers.AdminBackupDownload))
		route.Post("/admin/sistema/backup/{name}/restaurar", handlers.AdminOnly(handlers.AdminBackupRestore))

		route.Post("/perfil", handlers.UpdateProfile)
		route.Post("/perfil/password", handlers.ChangePassword)
		route.Post("/perfil/2fa/setup", handlers.TotpSetup)
		route.Post("/perfil/2fa/activar", handlers.TotpEnable)
		route.Post("/perfil/2fa/desactivar", handlers.TotpDisable)
		route.Post("/perfil/notificaciones", handlers.UpdateNotifications)
		route.Post("/ajustes/tokens/revocar-todos", handlers.RevokeAllMyTokens)
		route.Post("/tokens", handlers.CreateToken)
		route.Post("/tokens/{id}/revocar", handlers.RevokeToken)
		route.Post("/tokens/{id}/rotar", handlers.RotateToken)
	})

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}
