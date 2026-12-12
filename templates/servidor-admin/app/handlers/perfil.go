package handlers

import (
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/panel"
)

type perfilForm struct {
	Name     string `json:"name"`
	Bio      string `json:"bio"`
	Timezone string `json:"timezone"`
}

func UpdateProfile(r *web.Request) *web.Response {
	user := models.CurrentUser(r)
	var form perfilForm
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	name := strings.TrimSpace(form.Name)
	if len(name) < 2 {
		return renderPage(r, "perfil", func(d *panel.PageData) { d.Error = "El nombre no puede quedar vacío." })
	}
	values := db.Values{"name": name}
	if form.Bio != "" {
		values["bio"] = strings.TrimSpace(form.Bio)
	}
	if form.Timezone != "" {
		values["timezone"] = form.Timezone
	}
	if err := model.Update(r, user, values); err != nil {
		return web.Fail(err)
	}
	return renderPage(r, "perfil", func(d *panel.PageData) { d.Notice = "Perfil actualizado." })
}

type passwordForm struct {
	Current string `json:"current_password"`
	New     string `json:"password"`
}

func ChangePassword(r *web.Request) *web.Response {
	user := models.CurrentUser(r)
	var form passwordForm
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	if !hash.Check(form.Current, user.Password) {
		return renderPage(r, "perfil", func(d *panel.PageData) { d.Error = "Tu contraseña actual no es correcta." })
	}
	if len(form.New) < 10 || len(form.New) > 72 {
		return renderPage(r, "perfil", func(d *panel.PageData) { d.Error = "La nueva contraseña debe tener entre 10 y 72 caracteres." })
	}
	hashed, err := hash.Make(r, form.New)
	if err != nil {
		return web.Fail(err)
	}
	if err := model.Update(r, user, db.Values{"password": hashed}); err != nil {
		return web.Fail(err)
	}
	return renderPage(r, "perfil", func(d *panel.PageData) { d.Notice = "Contraseña actualizada." })
}
