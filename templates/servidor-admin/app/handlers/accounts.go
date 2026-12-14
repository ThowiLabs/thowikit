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

type createUserForm struct {
	Name     string `json:"name"`
	Email    string `json:"email" transform:"lowercase"`
	Password string `json:"password"`
	Role     string `json:"role"`
}

// AdminCreateUser crea una cuenta directamente (la base no tiene registro
// público ni invitaciones): nombre, correo y contraseña temporal que el
// administrador comunica a la persona. Como alternativa, después puede
// generarle un enlace de recuperación desde la misma pantalla.
func AdminCreateUser(r *web.Request) *web.Response {
	var form createUserForm
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	form.Name = strings.TrimSpace(form.Name)
	form.Email = strings.ToLower(strings.TrimSpace(form.Email))
	if len(form.Name) < 2 {
		return adminCuentasError(r, "Escribe el nombre de la persona.")
	}
	if !validEmail(form.Email) {
		return adminCuentasError(r, "Escribe un correo válido.")
	}
	if len(form.Password) < 10 || len(form.Password) > 72 {
		return adminCuentasError(r, "La contraseña temporal debe tener entre 10 y 72 caracteres.")
	}
	if taken, _ := db.Table("users").WhereEq("email", form.Email).Exists(r); taken {
		return adminCuentasError(r, "Ese correo ya tiene una cuenta.")
	}
	role := "account"
	if form.Role == "admin" {
		role = "admin"
	}
	hashed, err := hash.Make(r, form.Password)
	if err != nil {
		return web.Fail(err)
	}
	user := models.User{Name: form.Name, Email: form.Email, Password: hashed, Role: role}
	if err := model.Create(r, &user); err != nil {
		return web.Fail(err)
	}
	account := models.EnsureAccount(r, &user)
	if account != nil {
		models.Audit(r, account.ID, nil, "account.created", user.Email)
	}
	return renderPage(r, "admin-cuentas", func(d *panel.PageData) {
		d.Notice = "Cuenta creada para " + user.Email + ". Comunícale su contraseña temporal por un canal seguro."
	})
}

func SuspendAccount(r *web.Request) *web.Response {
	return setAccountStatus(r, "suspended")
}

func ActivateAccount(r *web.Request) *web.Response {
	return setAccountStatus(r, "active")
}

func setAccountStatus(r *web.Request, status string) *web.Response {
	id, err := r.PathInt("id")
	if err != nil {
		return web.Fail(err)
	}
	account, err := db.Table("accounts").Find[models.Account](r, id)
	if err != nil {
		return web.Fail(err)
	}
	// No se puede suspender la propia cuenta del administrador en sesión.
	if status == "suspended" {
		if u := models.CurrentUser(r); u != nil && u.ID == account.UserID {
			return adminCuentasError(r, "No puedes suspender tu propia cuenta.")
		}
	}
	if err := model.Update(r, &account, db.Values{"status": status}); err != nil {
		return web.Fail(err)
	}
	if status == "suspended" {
		models.InvalidateUserSessions(r, account.UserID)
		models.RevokeAllAccountTokens(r, account.ID)
	}
	models.Audit(r, account.ID, nil, "account.status", status)
	return web.Redirect("/admin/cuentas")
}

func adminCuentasError(r *web.Request, msg string) *web.Response {
	return renderPage(r, "admin-cuentas", func(d *panel.PageData) { d.Error = msg })
}

// AdminResetPassword restablece la contraseña de una cuenta. La nueva
// contraseña la escribe el administrador y se la comunica a la persona.
// También apaga el 2FA (temporal): la clave se conserva para reactivarlo
// con la misma app desde su perfil.
func AdminResetPassword(r *web.Request) *web.Response {
	id, err := r.PathInt("id")
	if err != nil {
		return web.Fail(err)
	}
	account, err := db.Table("accounts").Find[models.Account](r, id)
	if err != nil {
		return web.Fail(err)
	}
	var form struct {
		Password string `json:"password"`
	}
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	if len(form.Password) < 10 || len(form.Password) > 72 {
		return renderPage(r, "admin-cuentas", func(d *panel.PageData) { d.Error = "La contraseña temporal debe tener entre 10 y 72 caracteres." })
	}
	user, err := db.Table("users").Find[models.User](r, account.UserID)
	if err != nil {
		return web.Fail(err)
	}
	hashed, err := hash.Make(r, form.Password)
	if err != nil {
		return web.Fail(err)
	}
	if err := model.Update(r, &user, db.Values{"password": hashed, "totp_enabled": false, "totp_secret": nil}); err != nil {
		return web.Fail(err)
	}
	models.InvalidateUserSessions(r, user.ID)
	models.Audit(r, account.ID, nil, "account.password_reset", user.Email)
	return renderPage(r, "admin-cuentas", func(d *panel.PageData) {
		d.Notice = "Contraseña restablecida para " + user.Email + ". Comunícasela por un canal seguro."
	})
}
