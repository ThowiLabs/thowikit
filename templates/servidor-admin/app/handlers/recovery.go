package handlers

import (
	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/panel"
)

// AdminRecoveryLink genera un enlace único de recuperación para la cuenta:
// el administrador se lo pasa al usuario y este define su contraseña nueva.
func AdminRecoveryLink(r *web.Request) *web.Response {
	id, err := r.PathInt("id")
	if err != nil {
		return web.Fail(err)
	}
	account, err := db.Table("accounts").Find[models.Account](r, id)
	if err != nil {
		return web.Fail(err)
	}
	admin := models.CurrentUser(r)
	var adminID *int64
	if admin != nil {
		adminID = &admin.ID
	}
	user, err := db.Table("users").Find[models.User](r, account.UserID)
	if err != nil {
		return web.Fail(err)
	}
	token, _, err := models.CreatePasswordReset(r, account.UserID, adminID)
	if err != nil {
		return web.Fail(err)
	}
	models.AdminAudit(r, nil, "account.recovery_link", user.Email)
	return renderPage(r, "admin-cuentas", func(d *panel.PageData) {
		d.RecoveryLink = models.AppURL(r, "/recuperar/") + token
		d.Notice = "Enlace de recuperación generado para " + user.Email + ". Vence en 24 horas y sirve una sola vez."
	})
}

// AdminDisable2FA desactiva temporalmente la verificación en dos pasos de
// la cuenta (la clave se conserva: el usuario puede reactivarla con la
// misma app autenticadora desde su perfil).
func AdminDisable2FA(r *web.Request) *web.Response {
	id, err := r.PathInt("id")
	if err != nil {
		return web.Fail(err)
	}
	account, err := db.Table("accounts").Find[models.Account](r, id)
	if err != nil {
		return web.Fail(err)
	}
	user, err := db.Table("users").Find[models.User](r, account.UserID)
	if err != nil {
		return web.Fail(err)
	}
	if err := model.Update(r, &user, db.Values{"totp_enabled": false, "totp_secret": nil}); err != nil {
		return web.Fail(err)
	}
	models.AdminAudit(r, nil, "account.2fa_disable", user.Email)
	return renderPage(r, "admin-cuentas", func(d *panel.PageData) {
		d.Notice = "Verificación en dos pasos desactivada para " + user.Email + ". Podrá reactivarla desde su perfil."
	})
}

// RecoverPage muestra el formulario para definir la contraseña nueva.
func RecoverPage(r *web.Request) *web.Response {
	token := r.PathValue("token")
	if models.FindPasswordReset(r, token) == nil {
		return renderPage(r, "recuperar", func(d *panel.PageData) {
			d.Error = "Este enlace ya no es válido. Pide a tu administrador que genere uno nuevo."
		})
	}
	return renderPage(r, "recuperar", func(d *panel.PageData) {
		d.RecoveryLink = token
	})
}

// RecoverStore guarda la contraseña nueva, desactiva el 2FA (temporal) y
// cierra las sesiones anteriores.
func RecoverStore(r *web.Request) *web.Response {
	token := r.PathValue("token")
	reset := models.FindPasswordReset(r, token)
	if reset == nil {
		return renderPage(r, "recuperar", func(d *panel.PageData) {
			d.Error = "Este enlace ya no es válido. Pide a tu administrador que genere uno nuevo."
		})
	}
	if tooManyAttempts(r, "recuperar") {
		return renderPage(r, "recuperar", func(d *panel.PageData) {
			d.RecoveryLink = token
			d.Error = "Demasiados intentos. Espera un poco y vuelve a intentarlo."
		})
	}
	var form struct {
		Password string `json:"password"`
		Confirm  string `json:"password_confirm"`
	}
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	fail := func(msg string) *web.Response {
		return renderPage(r, "recuperar", func(d *panel.PageData) {
			d.RecoveryLink = token
			d.Error = msg
		})
	}
	if len(form.Password) < 10 || len(form.Password) > 72 {
		return fail("La contraseña debe tener entre 10 y 72 caracteres.")
	}
	if form.Password != form.Confirm {
		return fail("Las contraseñas no coinciden.")
	}
	user, err := db.Table("users").Find[models.User](r, reset.UserID)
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
	_ = reset.MarkUsed(r)
	models.InvalidateUserSessions(r, user.ID)
	models.Audit(r, user.ID, nil, "account.recovery_used", user.Email)
	return renderPage(r, "login", func(d *panel.PageData) {
		d.Notice = "Contraseña actualizada. Inicia sesión con tu contraseña nueva."
	})
}
