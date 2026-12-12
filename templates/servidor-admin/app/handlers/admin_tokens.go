package handlers

import (
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/panel"
)

// AdminCreateToken genera un token de administración (msa_…) para el MCP admin.
func AdminCreateToken(r *web.Request) *web.Response {
	r.ParseForm()
	scopes := []string{}
	for _, s := range r.Form["scopes"] {
		if s == "admin.read" || s == "admin.write" {
			scopes = append(scopes, s)
		}
	}
	if len(scopes) == 0 {
		scopes = []string{"admin.read"}
	}
	plain, _, err := models.CreateAdminToken(r, r.FormValue("name"), scopes)
	if err != nil {
		return web.Fail(err)
	}
	models.AdminAudit(r, nil, "admin.token.create", "desde el panel")
	return renderPage(r, "admin-tokens", func(d *panel.PageData) {
		d.NewAdminToken = plain
		d.Notice = "Token de administración creado. Se muestra una sola vez."
	})
}

func AdminRevokeToken(r *web.Request) *web.Response {
	id, err := r.PathInt("id")
	if err != nil {
		return web.Fail(err)
	}
	tok, err := db.Table("admin_tokens").Find[models.AdminToken](r, id)
	if err != nil {
		return web.Fail(err)
	}
	now := time.Now()
	if err := model.Update(r, &tok, db.Values{"revoked_at": now}); err != nil {
		return web.Fail(err)
	}
	models.AdminAudit(r, nil, "admin.token.revoke", tok.Name)
	return web.Redirect("/admin/tokens")
}
