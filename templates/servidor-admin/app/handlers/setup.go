package handlers

import (
	"crypto/subtle"
	"os"
	"strings"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/panel"
)

type setupForm struct {
	PIN       string `json:"pin"`
	Name      string `json:"name"`
	Email     string `json:"email" transform:"lowercase"`
	Password  string `json:"password"`
}

// adminExists dice si ya se creó el administrador inicial.
func adminExists(r *web.Request) bool {
	ok, err := db.Table("users").WhereEq("role", "admin").Exists(r)
	return err == nil && ok
}

func SetupShow(r *web.Request) *web.Response {
	if adminExists(r) {
		return web.Abort(404)
	}
	return renderPage(r, "setup", nil)
}

func SetupStore(r *web.Request) *web.Response {
	if adminExists(r) {
		return web.Abort(404)
	}
	if tooManyAttempts(r, "setup") {
		return setupError(r, setupForm{}, "Demasiados intentos desde tu IP. Espera unos minutos e inténtalo de nuevo.")
	}
	var form setupForm
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	form.Email = strings.ToLower(strings.TrimSpace(form.Email))
	form.Name = strings.TrimSpace(form.Name)

	if !pinMatches(form.PIN) {
		recordFailure(r, "setup")
		return setupError(r, form, "El PIN de instalación no es correcto.")
	}
	if len(form.Name) < 2 {
		return setupError(r, form, "Escribe el nombre del administrador.")
	}
	if !validEmail(form.Email) {
		return setupError(r, form, "Escribe un correo válido.")
	}
	if len(form.Password) < 10 || len(form.Password) > 72 {
		return setupError(r, form, "La contraseña debe tener entre 10 y 72 caracteres.")
	}
	if taken, _ := db.Table("users").WhereEq("email", form.Email).Exists(r); taken {
		return setupError(r, form, "Ese correo ya tiene una cuenta.")
	}

	hashed, err := hash.Make(r, form.Password)
	if err != nil {
		return web.Fail(err)
	}
	user := models.User{Name: form.Name, Email: form.Email, Password: hashed, Role: "admin"}
	if err := model.Create(r, &user); err != nil {
		return web.Fail(err)
	}
	_ = models.EnsureAccount(r, &user)
	clearFailures(r, "setup")
	if err := auth.Login(r, &user, false); err != nil {
		return web.Fail(err)
	}
	return web.Redirect("/dashboard")
}

func setupError(r *web.Request, form setupForm, msg string) *web.Response {
	return renderPage(r, "setup", func(d *panel.PageData) {
		d.Error = msg
		d.OldName = form.Name
		d.OldEmail = form.Email
	})
}

// pinMatches compara el PIN enviado con el de la variable PIN del .env.
func pinMatches(given string) bool {
	want := os.Getenv("PIN")
	if want == "" {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(given), []byte(want)) == 1
}

func validEmail(email string) bool {
	at := strings.Index(email, "@")
	return at > 0 && strings.Contains(email[at:], ".") && !strings.Contains(email, " ")
}
