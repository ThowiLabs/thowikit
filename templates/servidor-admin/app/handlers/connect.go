package handlers

import (
	"strconv"
	"time"

	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
)

// accountContext resuelve la cuenta del usuario con sesión (la crea si
// falta). Una cuenta suspendida no opera el panel ni el MCP.
func accountContext(r *web.Request) (*models.Account, *web.Response) {
	u := models.CurrentUser(r)
	if u == nil {
		return nil, web.Redirect("/login")
	}
	account := models.EnsureAccount(r, u)
	if account == nil {
		return nil, web.Abort(500)
	}
	if account.Suspended() {
		return nil, web.Abort(403)
	}
	return account, nil
}

// ConnectToken genera el token temporal de la conexión guiada: todos los
// permisos, expira en 30 minutos si no se usa; al primer uso se vuelve
// permanente. Generar uno nuevo revoca los temporales sin usar.
func ConnectToken(r *web.Request) *web.Response {
	account, fail := accountContext(r)
	if fail != nil {
		return fail
	}
	models.RevokeUnusedTempTokens(r, account.ID)
	plain, token, err := models.CreateTempMcpToken(r, account.ID, "Conexión guiada", models.McpScopes, 30*time.Minute)
	if err != nil {
		return web.Fail(err)
	}
	models.Audit(r, account.ID, &token.ID, "token.temp_create", "Conexión guiada")
	mcpURL := models.AppURL(r, "/mcp")
	return web.JSON(map[string]any{
		"token":      plain,
		"token_id":   token.ID,
		"url":        mcpURL,
		"url_token":  mcpURL + "/" + plain,
		"expires_in": 1800,
	})
}

// ConnectStatus indica si el token temporal ya se conectó (primer uso MCP).
func ConnectStatus(r *web.Request) *web.Response {
	account, fail := accountContext(r)
	if fail != nil {
		return fail
	}
	id, _ := strconv.ParseInt(r.URL.Query().Get("id"), 10, 64)
	tokens, err := models.TokensOfAccount(r, account.ID)
	if err != nil {
		return web.Fail(err)
	}
	for _, t := range tokens {
		if t.ID == id {
			connected := t.FirstUsedAt != nil || t.LastUsedAt != nil
			return web.JSON(map[string]any{
				"connected": connected,
				"expired":   t.ExpiredUnused(time.Now()),
				"revoked":   t.RevokedAt != nil,
			})
		}
	}
	return web.JSON(map[string]any{"connected": false, "expired": true, "revoked": true})
}
