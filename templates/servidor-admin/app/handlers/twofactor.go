package handlers

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/panel"
)

// Verificación en dos pasos (TOTP) y preferencias de notificación.

func signKey(r *web.Request) string {
	key := models.SettingGet(r, "sign_key", "")
	if key == "" {
		buf := make([]byte, 32)
		if _, err := rand.Read(buf); err == nil {
			key = hex.EncodeToString(buf)
			_ = models.SettingSet(r, "sign_key", key)
		}
	}
	return key
}

func signValue(r *web.Request, value string) string {
	mac := hmac.New(sha256.New, []byte(signKey(r)))
	mac.Write([]byte(value))
	return hex.EncodeToString(mac.Sum(nil))
}

// pending2FA guarda (firmado, 5 min) que la contraseña ya se validó.
func pending2FACookie(r *web.Request, userID int64) string {
	value := strconv.FormatInt(userID, 10) + "." + strconv.FormatInt(time.Now().Add(5*time.Minute).Unix(), 10)
	return "app_2fa=" + value + "." + signValue(r, value) + "; Path=/; Max-Age=300; HttpOnly; SameSite=Lax"
}

func pending2FAUser(r *web.Request) *models.User {
	raw := ""
	for _, part := range strings.Split(r.Header.Get("Cookie"), ";") {
		part = strings.TrimSpace(part)
		if strings.HasPrefix(part, "app_2fa=") {
			raw = strings.TrimPrefix(part, "app_2fa=")
		}
	}
	parts := strings.Split(raw, ".")
	if len(parts) != 3 {
		return nil
	}
	value := parts[0] + "." + parts[1]
	if !hmac.Equal([]byte(signValue(r, value)), []byte(parts[2])) {
		return nil
	}
	exp, err := strconv.ParseInt(parts[1], 10, 64)
	if err != nil || time.Now().Unix() > exp {
		return nil
	}
	id, err := strconv.ParseInt(parts[0], 10, 64)
	if err != nil {
		return nil
	}
	user, err := db.Table("users").Find[models.User](r, id)
	if err != nil || !user.TotpEnabled || user.TotpSecret == nil {
		return nil
	}
	return &user
}

func finishLogin(r *web.Request, user *models.User, remember bool) *web.Response {
	if err := auth.Login(r, user, remember); err != nil {
		return web.Fail(err)
	}
	if next := nextCookie(r); strings.HasPrefix(next, "/oauth/authorize") {
		res := web.Redirect(next)
		res.Header.Set("Set-Cookie", "app_next=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax")
		return res
	}
	return web.Redirect("/dashboard")
}

// Login2FAShow pide el código de la app autenticadora.
func Login2FAShow(r *web.Request) *web.Response {
	if pending2FAUser(r) == nil {
		return web.Redirect("/login")
	}
	return renderPage(r, "login-2fa", nil)
}

// Login2FAStore verifica el código y completa el inicio de sesión.
func Login2FAStore(r *web.Request) *web.Response {
	user := pending2FAUser(r)
	if user == nil {
		return web.Redirect("/login")
	}
	if tooManyAttempts(r, "2fa") {
		return renderPage(r, "login-2fa", func(d *panel.PageData) { d.Error = "Demasiados intentos. Espera unos minutos." })
	}
	var form struct {
		Code string `json:"code"`
	}
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	if !models.VerifyTotp(*user.TotpSecret, form.Code) {
		recordFailure(r, "2fa")
		return renderPage(r, "login-2fa", func(d *panel.PageData) { d.Error = "Código incorrecto. Revisa tu app autenticadora." })
	}
	clearFailures(r, "2fa")
	res := finishLogin(r, user, false)
	res.Header.Add("Set-Cookie", "app_2fa=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax")
	return res
}

// TotpSetup genera una clave nueva (sin activar) y la muestra una vez.
func TotpSetup(r *web.Request) *web.Response {
	user := models.CurrentUser(r)
	if user.TotpEnabled {
		return renderPage(r, "perfil", func(d *panel.PageData) {
			d.Error = "La verificación en dos pasos ya está activa. Desactívala para generar una clave nueva."
		})
	}
	var form struct {
		Nueva string `json:"nueva"`
	}
	_ = r.BindInto(&form)
	// Si ya hay una clave (p. ej. el administrador desactivó el 2FA),
	// se reactiva con la misma para que la app del usuario siga sirviendo.
	if user.TotpSecret != nil && *user.TotpSecret != "" && form.Nueva != "1" {
		secret := *user.TotpSecret
		return renderPage(r, "perfil", func(d *panel.PageData) {
			d.TotpSecret = secret
			d.TotpURL = models.TotpURL(secret, user.Email)
			d.Notice = "Escanea el código QR con tu app autenticadora y confirma con el código generado."
		})
	}
	secret, err := models.NewTotpSecret()
	if err != nil {
		return web.Fail(err)
	}
	if err := model.Update(r, user, db.Values{"totp_secret": secret}); err != nil {
		return web.Fail(err)
	}
	return renderPage(r, "perfil", func(d *panel.PageData) {
		d.TotpSecret = secret
		d.TotpURL = models.TotpURL(secret, user.Email)
		d.Notice = "Escanea el código QR con tu app autenticadora y confirma con el código generado."
	})
}

// TotpEnable activa la verificación tras confirmar un código válido.
func TotpEnable(r *web.Request) *web.Response {
	user := models.CurrentUser(r)
	var form struct {
		Code string `json:"code"`
	}
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	if user.TotpSecret == nil || !models.VerifyTotp(*user.TotpSecret, form.Code) {
		return renderPage(r, "perfil", func(d *panel.PageData) { d.Error = "Código incorrecto: la verificación no se activó." })
	}
	if err := model.Update(r, user, db.Values{"totp_enabled": true}); err != nil {
		return web.Fail(err)
	}
	if account := models.AccountForUser(r, user.ID); account != nil {
		models.Audit(r, account.ID, &user.ID, "account.2fa_enable", "")
	}
	return renderPage(r, "perfil", func(d *panel.PageData) { d.Notice = "Verificación en dos pasos activada." })
}

// TotpDisable desactiva con contraseña y código válidos.
func TotpDisable(r *web.Request) *web.Response {
	user := models.CurrentUser(r)
	var form struct {
		Password string `json:"password"`
		Code     string `json:"code"`
	}
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	if !hash.Check(form.Password, user.Password) || user.TotpSecret == nil || !models.VerifyTotp(*user.TotpSecret, form.Code) {
		return renderPage(r, "perfil", func(d *panel.PageData) { d.Error = "Contraseña o código incorrectos: no se desactivó." })
	}
	if err := model.Update(r, user, db.Values{"totp_enabled": false, "totp_secret": nil}); err != nil {
		return web.Fail(err)
	}
	if account := models.AccountForUser(r, user.ID); account != nil {
		models.Audit(r, account.ID, &user.ID, "account.2fa_disable", "")
	}
	return renderPage(r, "perfil", func(d *panel.PageData) { d.Notice = "Verificación en dos pasos desactivada." })
}

// UpdateNotifications guarda las preferencias de aviso del panel.
func UpdateNotifications(r *web.Request) *web.Response {
	user := models.CurrentUser(r)
	var form struct {
		Tokens string `json:"notify_tokens"`
	}
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	values := db.Values{
		"notify_tokens": form.Tokens != "",
	}
	if err := model.Update(r, user, values); err != nil {
		return web.Fail(err)
	}
	return renderPage(r, "perfil", func(d *panel.PageData) { d.Notice = "Preferencias de notificación guardadas." })
}
