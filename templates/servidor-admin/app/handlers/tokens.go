package handlers

import (
	"strings"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/panel"
)

func CreateToken(r *web.Request) *web.Response {
	account, fail := accountContext(r)
	if fail != nil {
		return fail
	}
	name := strings.TrimSpace(r.FormValue("name"))
	if name == "" {
		name = time.Now().UTC().Format("2006-01-02 15:04 UTC")
	}
	_ = r.ParseForm()
	scopes := []string{}
	for _, s := range r.Form["scopes"] {
		if models.ValidScope(s) {
			scopes = append(scopes, s)
		}
	}
	if len(scopes) == 0 {
		return renderPage(r, "tokens", func(d *panel.PageData) { d.Error = "Elige al menos un permiso para el token." })
	}
	plain, token, err := models.CreateMcpToken(r, account.ID, name, scopes)
	if err != nil {
		return web.Fail(err)
	}
	models.Audit(r, account.ID, &token.ID, "token.create", name)
	return renderPage(r, "tokens", func(d *panel.PageData) {
		d.NewToken = plain
		d.Notice = "Token «" + name + "» creado. Guárdalo ahora: no se mostrará completo otra vez."
	})
}

func RevokeToken(r *web.Request) *web.Response {
	account, fail := accountContext(r)
	if fail != nil {
		return fail
	}
	token, fail := ownToken(r, account)
	if fail != nil {
		return fail
	}
	now := time.Now()
	if err := model.Update(r, token, db.Values{"revoked_at": now}); err != nil {
		return web.Fail(err)
	}
	models.Audit(r, account.ID, &token.ID, "token.revoke", token.Name)
	return renderPage(r, "tokens", func(d *panel.PageData) {
		d.Notice = "Token «" + token.Name + "» revocado. Tu agente ya no puede usarlo."
	})
}

func RotateToken(r *web.Request) *web.Response {
	account, fail := accountContext(r)
	if fail != nil {
		return fail
	}
	token, fail := ownToken(r, account)
	if fail != nil {
		return fail
	}
	now := time.Now()
	if err := model.Update(r, token, db.Values{"revoked_at": now}); err != nil {
		return web.Fail(err)
	}
	plain, fresh, err := models.CreateMcpToken(r, account.ID, token.Name, token.ScopeList())
	if err != nil {
		return web.Fail(err)
	}
	models.Audit(r, account.ID, &fresh.ID, "token.rotate", token.Name)
	return renderPage(r, "tokens", func(d *panel.PageData) {
		d.NewToken = plain
		d.Notice = "Token rotado: el anterior dejó de funcionar. Guarda el nuevo ahora."
	})
}

// RevokeAllMyTokens es la zona de peligro de Ajustes: revoca todos los
// tokens MCP de la cuenta (y los refresh OAuth ligados a ellos).
func RevokeAllMyTokens(r *web.Request) *web.Response {
	account, fail := accountContext(r)
	if fail != nil {
		return fail
	}
	n := models.RevokeAllAccountTokens(r, account.ID)
	models.Audit(r, account.ID, nil, "token.revoke_all", "")
	return renderPage(r, "ajustes", func(d *panel.PageData) {
		if n == 0 {
			d.Notice = "No había tokens activos que revocar."
		} else {
			d.Notice = "Se revocaron todos tus tokens MCP. Ningún agente puede conectarse hasta que crees uno nuevo."
		}
	})
}

func ownToken(r *web.Request, account *models.Account) (*models.McpToken, *web.Response) {
	id, err := r.PathInt("id")
	if err != nil {
		return nil, web.Fail(err)
	}
	token, err := db.Table("mcp_tokens").Find[models.McpToken](r, id)
	if err != nil || token.AccountID != account.ID {
		return nil, web.Abort(404)
	}
	return &token, nil
}
