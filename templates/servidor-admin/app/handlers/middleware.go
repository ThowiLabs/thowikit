package handlers

import (
	"net/http"

	"go.laravel.com/auth"

	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
)

// RequireAuth protege las rutas del panel. Equivale a auth.Authenticate,
// pero redirige con web.Redirect para respetar el esquema https que
// anuncia el proxy inverso en las URLs generadas.
type RequireAuth struct{}

func (RequireAuth) Handle(r *web.Request, next web.Next) *web.Response {
	if u := models.CurrentUser(r); u != nil {
		if account := models.AccountForUser(r, u.ID); account != nil && account.Suspended() {
			_ = auth.Logout(r)
			return web.Redirect("/login?suspendida=1")
		}
		return next(r)
	}
	if r.Method == http.MethodGet && r.HasSession() {
		r.Session().Put("url.intended", r.FullURL())
	}
	return web.Redirect("/login")
}
