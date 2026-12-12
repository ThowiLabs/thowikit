package handlers

import (
	"net/url"
	"strings"

	"go.laravel.com/auth"
	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/panel"
)

// nextCookie lee la cookie app_next (destino tras iniciar sesión, p. ej.
// la pantalla de autorización OAuth).
func nextCookie(r *web.Request) string {
	for _, part := range strings.Split(r.Header.Get("Cookie"), ";") {
		part = strings.TrimSpace(part)
		if strings.HasPrefix(part, "app_next=") {
			v, err := url.QueryUnescape(strings.TrimPrefix(part, "app_next="))
			if err == nil {
				return v
			}
		}
	}
	return ""
}

type loginForm struct {
	Email    string `json:"email" transform:"lowercase"`
	Password string `json:"password"`
	Remember bool   `json:"remember"`
}

// Home es la portada de la instalación: responde 200 (sin redirección,
// para que túneles y proxies la verifiquen bien) y manda a setup o a
// login según el estado; con sesión va directo al panel.
func Home(r *web.Request) *web.Response {
	if models.CurrentUser(r) != nil {
		return web.Redirect("/dashboard")
	}
	needsSetup := !adminExists(r)
	return renderPage(r, "inicio", func(d *panel.PageData) {
		d.NeedsSetup = needsSetup
	})
}

func LoginShow(r *web.Request) *web.Response {
	if !adminExists(r) {
		return web.Redirect("/setup")
	}
	if models.CurrentUser(r) != nil {
		return web.Redirect("/dashboard")
	}
	return renderPage(r, "login", func(d *panel.PageData) {
		var q struct {
			Suspendida string `json:"suspendida"`
		}
		_ = r.QueryInto(&q)
		if q.Suspendida != "" {
			d.Error = "Tu cuenta está suspendida. Contacta al administrador."
		}
	})
}

func LoginStore(r *web.Request) *web.Response {
	if tooManyAttempts(r, "login") {
		return loginError(r, "", "Demasiados intentos desde tu IP. Espera unos minutos e inténtalo de nuevo.")
	}
	var form loginForm
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	user, err := auth.Validate[models.User](r, form.Email, form.Password)
	if err != nil {
		return web.Fail(err)
	}
	if user == nil {
		recordFailure(r, "login")
		return loginError(r, form.Email, "Correo o contraseña incorrectos.")
	}
	if account := models.AccountForUser(r, user.ID); account != nil && account.Suspended() {
		recordFailure(r, "login")
		return loginError(r, form.Email, "Tu cuenta está suspendida. Contacta al administrador.")
	}
	clearFailures(r, "login")
	if user.TotpEnabled && user.TotpSecret != nil {
		res := web.Redirect("/login/2fa")
		res.Header.Set("Set-Cookie", pending2FACookie(r, user.ID))
		return res
	}
	return finishLogin(r, user, form.Remember)
}

func loginError(r *web.Request, email, msg string) *web.Response {
	return renderPage(r, "login", func(d *panel.PageData) {
		d.Error = msg
		d.OldEmail = email
	})
}

func Logout(r *web.Request) *web.Response {
	if err := auth.Logout(r); err != nil {
		return web.Fail(err)
	}
	return web.Redirect("/login")
}
