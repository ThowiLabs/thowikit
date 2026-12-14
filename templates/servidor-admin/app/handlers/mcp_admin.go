package handlers

import (
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/deploy"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
)

// MCP de administración: catálogo separado para tokens msa_…
// (admin.read/admin.write). Administra cuentas y sistema; nunca actúa
// como una cuenta ni usa sus tokens.

type adminTool struct {
	Name        string
	Scope       string
	Description string
	Schema      map[string]any
	Run         func(r *web.Request, token *models.AdminToken, args json.RawMessage) (any, error)
}

func mcpAdminTools() []adminTool {
	intArg := func(desc string) map[string]any { return map[string]any{"type": "integer", "description": desc} }
	return []adminTool{
		{Name: "admin.system.info", Scope: "admin.read", Description: "Estado de la instalación: nombre, versión, URL MCP, conteos de cuentas y tokens activos y límite de intentos.", Schema: obj(map[string]any{}), Run: toolAdminSystemInfo},
		{Name: "admin.system.ratelimit", Scope: "admin.write", Description: "Lee o cambia el máximo de intentos fallidos por hora por IP (login, /setup, 2FA y recuperación). Sin per_hour devuelve el valor actual.", Schema: obj(map[string]any{"per_hour": intArg("Nuevo límite 1-60 (opcional)")}), Run: toolAdminRateLimit},
		{Name: "admin.accounts.list", Scope: "admin.read", Description: "Todas las cuentas: propietario, correo, estado, tokens activos y verificación en dos pasos.", Schema: obj(map[string]any{}), Run: toolAdminAccountsList},
		{Name: "admin.accounts.get", Scope: "admin.read", Description: "Detalle de una cuenta por id o correo.", Schema: obj(map[string]any{"id": intArg("ID de la cuenta"), "email": str("Correo del propietario (alternativa al id)")}), Run: toolAdminAccountsGet},
		{Name: "admin.accounts.create", Scope: "admin.write", Description: "Crea una cuenta directamente con contraseña temporal (10-72 caracteres) que debes comunicar a la persona por un canal seguro. role: account (defecto) o admin.", Schema: obj(map[string]any{"name": str("Nombre de la persona"), "email": str("Correo"), "password": str("Contraseña temporal"), "role": str("account o admin (opcional)")}, "name", "email", "password"), Run: toolAdminAccountsCreate},
		{Name: "admin.accounts.suspend", Scope: "admin.write", Description: "Suspende una cuenta: cierra sus sesiones, revoca sus tokens MCP y no puede entrar al panel ni usar el MCP hasta reactivarla.", Schema: obj(map[string]any{"id": intArg("ID de la cuenta")}, "id"), Run: toolAdminAccountStatus("suspended")},
		{Name: "admin.accounts.reactivate", Scope: "admin.write", Description: "Reactiva una cuenta suspendida.", Schema: obj(map[string]any{"id": intArg("ID de la cuenta")}, "id"), Run: toolAdminAccountStatus("active")},
		{Name: "admin.accounts.password_reset", Scope: "admin.write", Description: "Restablece la contraseña de una cuenta (10-72 caracteres), cierra sus sesiones y apaga su verificación en dos pasos. Comunícale la nueva contraseña por un canal seguro.", Schema: obj(map[string]any{"account_id": intArg("ID de la cuenta"), "password": str("Contraseña temporal nueva")}, "account_id", "password"), Run: toolAdminPasswordReset},
		{Name: "admin.accounts.recovery_link", Scope: "admin.write", Description: "Genera un enlace único de recuperación (24 h, un solo uso) para que la persona defina su contraseña nueva. Al usarlo, su verificación en dos pasos queda desactivada hasta reactivarla. Pásale el enlace por un canal seguro.", Schema: obj(map[string]any{"account_id": intArg("ID de la cuenta")}, "account_id"), Run: toolAdminRecoveryLink},
		{Name: "admin.accounts.disable_2fa", Scope: "admin.write", Description: "Desactiva temporalmente la verificación en dos pasos de una cuenta (la clave se conserva; la persona puede reactivarla con la misma app desde su perfil).", Schema: obj(map[string]any{"account_id": intArg("ID de la cuenta")}, "account_id"), Run: toolAdminDisable2FA},
	}
}

func mcpAdminToolList() []map[string]any {
	tools := mcpAdminTools()
	out := make([]map[string]any, 0, len(tools))
	for _, t := range tools {
		out = append(out, map[string]any{"name": t.Name, "description": t.Description, "inputSchema": t.Schema})
	}
	return out
}

const mcpAdminInstructions = `Administración de la plataforma. Este token (msa_…) administra cuentas y sistema: crear cuentas, suspenderlas, restablecer contraseñas, enlaces de recuperación y el límite de intentos. No puede actuar como una cuenta ni usar sus tokens: para trabajar sobre una cuenta se usa el token de esa cuenta (mst_…). Empieza con admin.system.info y confirma con el administrador los datos exactos antes de crear, suspender o restablecer cuentas. Nunca expongas contraseñas ni enlaces de recuperación fuera de un canal seguro.`

func mcpCallAdminTool(r *web.Request, token *models.AdminToken, name string, args json.RawMessage) map[string]any {
	result := func(payload any, isErr bool) map[string]any {
		text, _ := json.Marshal(payload)
		res := map[string]any{"content": []map[string]any{{"type": "text", "text": string(text)}}, "isError": isErr}
		if !isErr {
			res["structuredContent"] = payload
		}
		return res
	}
	var tool *adminTool
	for _, t := range mcpAdminTools() {
		if t.Name == name {
			tt := t
			tool = &tt
		}
	}
	if tool == nil {
		if strings.HasPrefix(name, "admin.") {
			return result(map[string]any{"error": "Herramienta de administración desconocida: " + name}, true)
		}
		return result(map[string]any{"error": "Este es un token de administración: solo puede usar herramientas admin.*. Para trabajar sobre una cuenta se usa el token de esa cuenta (mst_…)."}, true)
	}
	if !token.HasScope(tool.Scope) {
		models.AdminAudit(r, &token.ID, "mcp."+name, "sin scope "+tool.Scope)
		return result(map[string]any{"error": fmt.Sprintf("Este token de administración no tiene el permiso %q que necesita %s.", tool.Scope, name)}, true)
	}
	if len(args) == 0 {
		args = json.RawMessage("{}")
	}
	out, err := tool.Run(r, token, args)
	if err != nil {
		models.AdminAudit(r, &token.ID, "mcp."+name, "error: "+err.Error())
		return result(map[string]any{"error": err.Error()}, true)
	}
	models.AdminAudit(r, &token.ID, "mcp."+name, "ok")
	return result(out, false)
}

func adminAccountJSON(r *web.Request, a *models.Account) map[string]any {
	user, _ := db.Table("users").Find[models.User](r, a.UserID)
	tokens, _ := models.TokensOfAccount(r, a.ID)
	return map[string]any{
		"id": a.ID, "status": a.Status,
		"owner_name": user.Name, "owner_email": user.Email, "role": user.Role,
		"two_factor":    user.TotpEnabled,
		"tokens_active": activeTokens(tokens), "tokens_total": len(tokens),
		"member_since": user.CreatedAt.UTC().Format("2006-01-02"),
	}
}

func findAdminAccount(r *web.Request, id int64, email string) (*models.Account, error) {
	if id > 0 {
		a, err := db.Table("accounts").Find[models.Account](r, id)
		if err != nil {
			return nil, fmt.Errorf("cuenta %d no encontrada", id)
		}
		return &a, nil
	}
	if email != "" {
		user, err := db.Table("users").WhereEq("email", strings.ToLower(strings.TrimSpace(email))).First[models.User](r)
		if err != nil {
			return nil, fmt.Errorf("cuenta %q no encontrada", email)
		}
		account := models.AccountForUser(r, user.ID)
		if account == nil {
			return nil, fmt.Errorf("la cuenta de %q no existe", email)
		}
		return account, nil
	}
	return nil, fmt.Errorf("indica id o email")
}

func toolAdminSystemInfo(r *web.Request, token *models.AdminToken, args json.RawMessage) (any, error) {
	accounts, _ := models.AllAccounts(r)
	totalTokens := 0
	for _, a := range accounts {
		tokens, _ := models.TokensOfAccount(r, a.ID)
		totalTokens += activeTokens(tokens)
	}
	return map[string]any{
		"name": models.AppName(r), "version": deploy.Version,
		"mcp_url":  models.AppURL(r, "/mcp"),
		"accounts": len(accounts), "tokens_active": totalTokens,
		"rate_limit_per_hour": maxAttempts(r),
		"setup_done":          adminExists(r),
	}, nil
}

func toolAdminAccountsList(r *web.Request, token *models.AdminToken, args json.RawMessage) (any, error) {
	accounts, err := models.AllAccounts(r)
	if err != nil {
		return nil, err
	}
	out := []map[string]any{}
	for i := range accounts {
		out = append(out, adminAccountJSON(r, &accounts[i]))
	}
	return map[string]any{"accounts": out, "total": len(out)}, nil
}

func toolAdminAccountsGet(r *web.Request, token *models.AdminToken, args json.RawMessage) (any, error) {
	var in struct {
		ID    int64  `json:"id"`
		Email string `json:"email"`
	}
	_ = json.Unmarshal(args, &in)
	account, err := findAdminAccount(r, in.ID, in.Email)
	if err != nil {
		return nil, err
	}
	out := adminAccountJSON(r, account)
	recent := models.RecentAudit(r, account.ID, 5)
	activity := []map[string]any{}
	for _, row := range recent {
		activity = append(activity, map[string]any{"action": row.Action, "at": row.CreatedAt.UTC().Format("2006-01-02T15:04:05Z")})
	}
	out["recent_activity"] = activity
	return out, nil
}

func toolAdminAccountsCreate(r *web.Request, token *models.AdminToken, args json.RawMessage) (any, error) {
	var in struct {
		Name     string `json:"name"`
		Email    string `json:"email"`
		Password string `json:"password"`
		Role     string `json:"role"`
	}
	if err := json.Unmarshal(args, &in); err != nil {
		return nil, err
	}
	in.Name = strings.TrimSpace(in.Name)
	in.Email = strings.ToLower(strings.TrimSpace(in.Email))
	if len(in.Name) < 2 {
		return nil, fmt.Errorf("escribe el nombre de la persona")
	}
	if !validEmail(in.Email) {
		return nil, fmt.Errorf("escribe un correo válido")
	}
	if len(in.Password) < 10 || len(in.Password) > 72 {
		return nil, fmt.Errorf("la contraseña temporal debe tener entre 10 y 72 caracteres")
	}
	if taken, _ := db.Table("users").WhereEq("email", in.Email).Exists(r); taken {
		return nil, fmt.Errorf("ese correo ya tiene una cuenta")
	}
	role := "account"
	if in.Role == "admin" {
		role = "admin"
	}
	hashed, err := hash.Make(r, in.Password)
	if err != nil {
		return nil, err
	}
	user := models.User{Name: in.Name, Email: in.Email, Password: hashed, Role: role}
	if err := model.Create(r, &user); err != nil {
		return nil, err
	}
	account := models.EnsureAccount(r, &user)
	if account == nil {
		return nil, fmt.Errorf("no se pudo crear la cuenta")
	}
	models.AdminAudit(r, &token.ID, "admin.accounts.create", user.Email)
	return adminAccountJSON(r, account), nil
}

func toolAdminAccountStatus(status string) func(r *web.Request, token *models.AdminToken, args json.RawMessage) (any, error) {
	return func(r *web.Request, token *models.AdminToken, args json.RawMessage) (any, error) {
		var in struct {
			ID    int64  `json:"id"`
			Email string `json:"email"`
		}
		if err := json.Unmarshal(args, &in); err != nil {
			return nil, err
		}
		account, err := findAdminAccount(r, in.ID, in.Email)
		if err != nil {
			return nil, err
		}
		if err := model.Update(r, account, db.Values{"status": status}); err != nil {
			return nil, err
		}
		account.Status = status
		if status == "suspended" {
			models.InvalidateUserSessions(r, account.UserID)
			models.RevokeAllAccountTokens(r, account.ID)
		}
		models.Audit(r, account.ID, nil, "account.status", status)
		return adminAccountJSON(r, account), nil
	}
}

func toolAdminPasswordReset(r *web.Request, token *models.AdminToken, args json.RawMessage) (any, error) {
	var a struct {
		AccountID int64  `json:"account_id"`
		ID        int64  `json:"id"`
		Email     string `json:"email"`
		Password  string `json:"password"`
	}
	if err := json.Unmarshal(args, &a); err != nil {
		return nil, err
	}
	if len(a.Password) < 10 || len(a.Password) > 72 {
		return nil, fmt.Errorf("la contraseña debe tener entre 10 y 72 caracteres")
	}
	account, err := db.Table("accounts").Find[models.Account](r, a.AccountID)
	if err != nil {
		return nil, fmt.Errorf("cuenta no encontrada")
	}
	user, err := db.Table("users").Find[models.User](r, account.UserID)
	if err != nil {
		return nil, err
	}
	hashed, err := hash.Make(r, a.Password)
	if err != nil {
		return nil, err
	}
	if err := model.Update(r, &user, db.Values{"password": hashed, "totp_enabled": false, "totp_secret": nil}); err != nil {
		return nil, err
	}
	models.InvalidateUserSessions(r, user.ID)
	models.AdminAudit(r, &token.ID, "admin.accounts.password_reset", user.Email)
	return map[string]any{"ok": true, "email": user.Email}, nil
}

func toolAdminRecoveryLink(r *web.Request, token *models.AdminToken, args json.RawMessage) (any, error) {
	var a struct {
		AccountID int64  `json:"account_id"`
		ID        int64  `json:"id"`
		Email     string `json:"email"`
	}
	if err := json.Unmarshal(args, &a); err != nil {
		return nil, err
	}
	id := a.AccountID
	if id == 0 {
		id = a.ID
	}
	account, err := findAdminAccount(r, id, a.Email)
	if err != nil {
		return nil, err
	}
	tok, reset, err := models.CreatePasswordReset(r, account.UserID, nil)
	if err != nil {
		return nil, err
	}
	user, _ := db.Table("users").Find[models.User](r, account.UserID)
	models.AdminAudit(r, &token.ID, "account.recovery_link", user.Email)
	return map[string]any{"recovery_link": models.AppURL(r, "/recuperar/") + tok, "expires_at": reset.ExpiresAt.Format("2006-01-02 15:04:05")}, nil
}

func toolAdminDisable2FA(r *web.Request, token *models.AdminToken, args json.RawMessage) (any, error) {
	var a struct {
		AccountID int64  `json:"account_id"`
		ID        int64  `json:"id"`
		Email     string `json:"email"`
	}
	if err := json.Unmarshal(args, &a); err != nil {
		return nil, err
	}
	id := a.AccountID
	if id == 0 {
		id = a.ID
	}
	account, err := findAdminAccount(r, id, a.Email)
	if err != nil {
		return nil, err
	}
	user, err := db.Table("users").Find[models.User](r, account.UserID)
	if err != nil {
		return nil, err
	}
	if err := model.Update(r, &user, db.Values{"totp_enabled": false, "totp_secret": nil}); err != nil {
		return nil, err
	}
	models.AdminAudit(r, &token.ID, "account.2fa_disable", user.Email)
	return map[string]any{"ok": true, "email": user.Email}, nil
}

func toolAdminRateLimit(r *web.Request, token *models.AdminToken, args json.RawMessage) (any, error) {
	var a struct {
		PerHour *int `json:"per_hour"`
	}
	if err := json.Unmarshal(args, &a); err != nil {
		return nil, err
	}
	if a.PerHour != nil {
		if *a.PerHour < 1 || *a.PerHour > 60 {
			return nil, fmt.Errorf("per_hour debe estar entre 1 y 60")
		}
		if err := models.SettingSet(r, "rate_limit_per_hour", strconv.Itoa(*a.PerHour)); err != nil {
			return nil, err
		}
		rateMu.Lock()
		rateCached = *a.PerHour
		rateAt = time.Now()
		rateMu.Unlock()
		models.AdminAudit(r, &token.ID, "admin.system.ratelimit", strconv.Itoa(*a.PerHour))
	}
	return map[string]any{"per_hour": maxAttempts(r)}, nil
}
