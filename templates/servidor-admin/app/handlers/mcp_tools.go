package handlers

import (
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/deploy"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
)

// Catálogo MCP de cuenta de la base. Cada herramienta declara el scope
// que exige; los módulos que se construyan sobre la base agregan las
// suyas a mcpTools() y sus scopes a models.McpScopes.

type mcpTool struct {
	Name        string
	Scope       string
	Description string
	Schema      map[string]any
	Run         func(c *mcpCtx, args json.RawMessage) (any, error)
}

type mcpCtx struct {
	r       *web.Request
	token   *models.McpToken
	account *models.Account
	user    *models.User
}

func obj(props map[string]any, required ...string) map[string]any {
	s := map[string]any{"type": "object", "properties": props}
	if len(required) > 0 {
		s["required"] = required
	}
	return s
}

func str(desc string) map[string]any { return map[string]any{"type": "string", "description": desc} }

func num(desc string) map[string]any { return map[string]any{"type": "integer", "description": desc} }

func boolean(desc string) map[string]any {
	return map[string]any{"type": "boolean", "description": desc}
}

func mcpTools() []mcpTool {
	return []mcpTool{
		{Name: "account.info", Scope: "account.read", Description: "Datos de la cuenta: propietario, estado, tokens activos, último acceso MCP y datos de la instalación. Empieza siempre con esta herramienta.", Schema: obj(map[string]any{}), Run: toolAccountInfo},
		{Name: "account.tokens", Scope: "account.read", Description: "Lista los tokens MCP de la cuenta (nombre, permisos, último uso y estado). Nunca devuelve el valor de un token.", Schema: obj(map[string]any{}), Run: toolAccountTokens},
		{Name: "account.update", Scope: "account.write", Description: "Actualiza el nombre visible del propietario de la cuenta (el correo y la contraseña se cambian solo en la web).", Schema: obj(map[string]any{"name": str("Nuevo nombre")}, "name"), Run: toolAccountUpdate},
	}
}

func mcpToolList() []map[string]any {
	tools := mcpTools()
	out := make([]map[string]any, 0, len(tools))
	for _, t := range tools {
		out = append(out, map[string]any{"name": t.Name, "description": t.Description, "inputSchema": t.Schema})
	}
	return out
}

func mcpCallTool(r *web.Request, token *models.McpToken, name string, args json.RawMessage) map[string]any {
	result := func(payload any, isErr bool) map[string]any {
		text, _ := json.Marshal(payload)
		res := map[string]any{
			"content": []map[string]any{{"type": "text", "text": string(text)}},
			"isError": isErr,
		}
		if !isErr {
			res["structuredContent"] = payload
		}
		return res
	}
	var tool *mcpTool
	for _, t := range mcpTools() {
		if t.Name == name {
			tt := t
			tool = &tt
		}
	}
	if tool == nil {
		return result(map[string]any{"error": "Herramienta desconocida: " + name}, true)
	}
	if !token.HasScope(tool.Scope) {
		models.Audit(r, token.AccountID, &token.ID, "mcp."+name, "sin scope "+tool.Scope)
		return result(map[string]any{"error": fmt.Sprintf("Este token no tiene el permiso %q que necesita %s. Pide al propietario un token con ese permiso desde su panel (Tokens MCP).", tool.Scope, name)}, true)
	}
	account, err := db.Table("accounts").Find[models.Account](r, token.AccountID)
	if err != nil {
		return result(map[string]any{"error": "La cuenta del token ya no existe."}, true)
	}
	if account.Suspended() {
		return result(map[string]any{"error": "La cuenta está suspendida; el MCP no puede operar hasta que el administrador la reactive."}, true)
	}
	user, err := db.Table("users").Find[models.User](r, account.UserID)
	if err != nil {
		return result(map[string]any{"error": "No se encontró el propietario de la cuenta."}, true)
	}
	ctx := &mcpCtx{r: r, token: token, account: &account, user: &user}
	if len(args) == 0 {
		args = json.RawMessage("{}")
	}
	out, err := tool.Run(ctx, args)
	if err != nil {
		models.Audit(r, account.ID, &token.ID, "mcp."+name, "error: "+err.Error())
		return result(map[string]any{"error": err.Error()}, true)
	}
	models.Audit(r, account.ID, &token.ID, "mcp."+name, "ok")
	return result(out, false)
}

func toolAccountInfo(c *mcpCtx, args json.RawMessage) (any, error) {
	tokens, _ := models.TokensOfAccount(c.r, c.account.ID)
	var lastUsed any
	for _, t := range tokens {
		if t.LastUsedAt != nil {
			lastUsed = t.LastUsedAt.UTC().Format("2006-01-02T15:04:05Z")
			break
		}
	}
	return map[string]any{
		"account": map[string]any{
			"id": c.account.ID, "status": c.account.Status,
			"owner_name": c.user.Name, "owner_email": c.user.Email,
			"role": c.user.Role, "two_factor": c.user.TotpEnabled,
			"member_since": c.user.CreatedAt.UTC().Format("2006-01-02"),
		},
		"tokens": map[string]any{
			"active": activeTokens(tokens), "total": len(tokens),
			"current_token": c.token.Name, "scopes": c.token.ScopeList(),
			"last_used_at": lastUsed,
		},
		"installation": map[string]any{
			"name": models.AppName(c.r), "version": deploy.Version,
			"mcp_url": models.AppURL(c.r, "/mcp"),
		},
	}, nil
}

func toolAccountTokens(c *mcpCtx, args json.RawMessage) (any, error) {
	tokens, err := models.TokensOfAccount(c.r, c.account.ID)
	if err != nil {
		return nil, err
	}
	out := []map[string]any{}
	for _, t := range tokens {
		status := "active"
		switch {
		case t.RevokedAt != nil:
			status = "revoked"
		case t.ExpiredUnused(time.Now()):
			status = "expired_unused"
		case t.ExpiresAt != nil && t.FirstUsedAt == nil:
			status = "waiting_connection"
		}
		row := map[string]any{
			"id": t.ID, "name": t.Name, "masked": t.Masked, "scopes": t.ScopeList(),
			"status": status, "current": t.ID == c.token.ID,
			"created_at": t.CreatedAt.UTC().Format("2006-01-02"),
		}
		if t.LastUsedAt != nil {
			row["last_used_at"] = t.LastUsedAt.UTC().Format("2006-01-02T15:04:05Z")
		}
		out = append(out, row)
	}
	return map[string]any{"tokens": out}, nil
}

func toolAccountUpdate(c *mcpCtx, args json.RawMessage) (any, error) {
	var in struct {
		Name string `json:"name"`
	}
	if err := json.Unmarshal(args, &in); err != nil {
		return nil, fmt.Errorf("argumentos inválidos: %w", err)
	}
	name := strings.TrimSpace(in.Name)
	if len(name) < 2 || len(name) > 80 {
		return nil, fmt.Errorf("el nombre debe tener entre 2 y 80 caracteres")
	}
	if err := model.Update(c.r, c.user, db.Values{"name": name}); err != nil {
		return nil, err
	}
	return map[string]any{
		"account": map[string]any{"owner_name": name, "owner_email": c.user.Email},
		"note":    "Nombre actualizado. El correo y la contraseña se cambian solo en la web (Perfil).",
	}, nil
}
