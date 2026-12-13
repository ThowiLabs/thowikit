package handlers

import (
	"strings"

	"go.laravel.com/auth"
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
	Confirm string `json:"password_confirmation"`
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
	if form.Confirm != "" && form.Confirm != form.New {
		return renderPage(r, "perfil", func(d *panel.PageData) { d.Error = "La confirmación no coincide con la nueva contraseña." })
	}
	if form.New == form.Current {
		return renderPage(r, "perfil", func(d *panel.PageData) { d.Error = "La nueva contraseña debe ser distinta de la actual." })
	}
	// auth.UpdatePassword guarda el hash, mantiene viva ESTA sesión
	// y cierra todas las demás: si alguien más estaba dentro, queda
	// fuera. (Actualizar el hash a mano cerraría también esta.)
	if err := auth.UpdatePassword(r, form.New); err != nil {
		return web.Fail(err)
	}
	return renderPage(r, "perfil", func(d *panel.PageData) { d.Notice = "Contraseña actualizada. Se cerraron tus demás sesiones." })
}
