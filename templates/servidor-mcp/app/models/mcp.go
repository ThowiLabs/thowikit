package models

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"strings"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

// Scopes de los tokens MCP de cuenta. La base trae dos; cada módulo que
// se construya sobre ella puede declarar los suyos y sumarlos aquí.
var McpScopes = []string{
	"account.read", "account.write",
}

// ScopeLabels describe cada scope en lenguaje claro (panel y OAuth).
var ScopeLabels = map[string]string{
	"account.read":  "Ver los datos de tu cuenta",
	"account.write": "Cambiar los datos de tu cuenta",
}

func ValidScope(scope string) bool {
	for _, s := range McpScopes {
		if s == scope {
			return true
		}
	}
	return false
}

// McpToken autentica un cliente MCP contra una cuenta. Solo se guarda el
// hash; el texto plano se muestra una sola vez al crearlo.
type McpToken struct {
	ID          int64      `json:"id"`
	AccountID   int64      `json:"account_id"`
	Name        string     `json:"name"`
	TokenHash   string     `json:"-"`
	Masked      string     `json:"masked"`
	Scopes      string     `json:"scopes"`
	LastUsedAt  *time.Time `json:"last_used_at"`
	ExpiresAt   *time.Time `json:"expires_at"`
	FirstUsedAt *time.Time `json:"first_used_at"`
	RevokedAt   *time.Time `json:"revoked_at"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`
}

func (t *McpToken) ScopeList() []string {
	if strings.TrimSpace(t.Scopes) == "" {
		return nil
	}
	return strings.Split(t.Scopes, ",")
}

func (t *McpToken) HasScope(scope string) bool {
	for _, s := range t.ScopeList() {
		if s == scope {
			return true
		}
	}
	return false
}

func HashMcpToken(plain string) string {
	sum := sha256.Sum256([]byte(plain))
	return hex.EncodeToString(sum[:])
}

// CreateMcpToken genera un token nuevo; el texto plano se devuelve una sola vez.
func CreateMcpToken(ctx context.Context, accountID int64, name string, scopes []string) (string, *McpToken, error) {
	var raw [32]byte
	if _, err := rand.Read(raw[:]); err != nil {
		return "", nil, err
	}
	plain := "mst_" + base64.RawURLEncoding.EncodeToString(raw[:])
	token := McpToken{
		AccountID: accountID, Name: name, TokenHash: HashMcpToken(plain),
		Masked: "mst_…" + plain[len(plain)-4:], Scopes: strings.Join(scopes, ","),
	}
	if err := model.Create(ctx, &token); err != nil {
		return "", nil, err
	}
	return plain, &token, nil
}

// ExpiredUnused indica si un token temporal venció sin haberse usado.
func (t *McpToken) ExpiredUnused(now time.Time) bool {
	return t.ExpiresAt != nil && t.FirstUsedAt == nil && now.After(*t.ExpiresAt)
}

func FindMcpToken(ctx context.Context, plain string) *McpToken {
	if !strings.HasPrefix(plain, "mst_") {
		return nil
	}
	token, err := db.Table("mcp_tokens").WhereEq("token_hash", HashMcpToken(plain)).First[McpToken](ctx)
	if err != nil || token.RevokedAt != nil {
		return nil
	}
	now := time.Now()
	if token.ExpiredUnused(now) {
		return nil
	}
	if token.ExpiresAt != nil && token.FirstUsedAt != nil && now.After(*token.ExpiresAt) {
		// Token OAuth vencido: el cliente debe renovarlo con su refresh token.
		return nil
	}
	if token.ExpiresAt != nil && token.FirstUsedAt == nil {
		// Primer uso: el token temporal se vuelve permanente.
		_ = model.Update(ctx, &token, db.Values{"first_used_at": now, "expires_at": nil})
		token.FirstUsedAt = &now
		token.ExpiresAt = nil
	}
	return &token
}

// CreateTempMcpToken crea un token de conexión que expira si no se usa
// dentro del plazo; al primer uso se vuelve permanente.
func CreateTempMcpToken(ctx context.Context, accountID int64, name string, scopes []string, ttl time.Duration) (string, *McpToken, error) {
	plain, token, err := CreateMcpToken(ctx, accountID, name, scopes)
	if err != nil {
		return "", nil, err
	}
	exp := time.Now().Add(ttl)
	if err := model.Update(ctx, token, db.Values{"expires_at": exp}); err != nil {
		return "", nil, err
	}
	token.ExpiresAt = &exp
	return plain, token, nil
}

// RevokeUnusedTempTokens revoca los tokens temporales sin usar de la
// cuenta (al generar uno nuevo en la conexión guiada).
func RevokeUnusedTempTokens(ctx context.Context, accountID int64) {
	tokens, err := TokensOfAccount(ctx, accountID)
	if err != nil {
		return
	}
	now := time.Now()
	for _, t := range tokens {
		if t.ExpiresAt != nil && t.FirstUsedAt == nil && t.RevokedAt == nil {
			row := t
			_ = model.Update(ctx, &row, db.Values{"revoked_at": now})
		}
	}
}

func TokensOfAccount(ctx context.Context, accountID int64) ([]McpToken, error) {
	return db.Table("mcp_tokens").WhereEq("account_id", accountID).Get[McpToken](ctx)
}

// RevokeAllAccountTokens revoca todos los tokens MCP de la cuenta y los
// refresh OAuth ligados a ellos (zona de peligro de Ajustes y suspensión).
func RevokeAllAccountTokens(ctx context.Context, accountID int64) int {
	tokens, err := TokensOfAccount(ctx, accountID)
	if err != nil {
		return 0
	}
	now := time.Now()
	n := 0
	for _, t := range tokens {
		if t.RevokedAt != nil {
			continue
		}
		row := t
		if model.Update(ctx, &row, db.Values{"revoked_at": now}) == nil {
			n++
		}
		_, _ = db.Table("oauth_refresh_tokens").WhereEq("mcp_token_id", t.ID).Update(ctx, db.Values{"revoked_at": now})
	}
	return n
}

// AuditLog registra las acciones MCP y del panel por cuenta.
type AuditLog struct {
	ID        int64     `json:"id"`
	AccountID int64     `json:"account_id"`
	TokenID   *int64    `json:"token_id"`
	Action    string    `json:"action"`
	Detail    *string   `json:"detail"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (AuditLog) TableName() string { return "audit_log" }

// Audit registra una acción sobre la cuenta (MCP o panel).
func Audit(ctx context.Context, accountID int64, tokenID *int64, action, detail string) {
	entry := AuditLog{AccountID: accountID, TokenID: tokenID, Action: action}
	if detail != "" {
		entry.Detail = &detail
	}
	_ = model.Create(ctx, &entry)
}

// RecentAudit devuelve las acciones más recientes de la cuenta.
func RecentAudit(ctx context.Context, accountID int64, limit int) []AuditLog {
	rows, err := db.Table("audit_log").WhereEq("account_id", accountID).OrderByDesc("id").Limit(limit).Get[AuditLog](ctx)
	if err != nil {
		return nil
	}
	return rows
}

// RecentAuditAll devuelve las acciones MCP más recientes de toda la
// instalación (Resumen del administrador).
func RecentAuditAll(ctx context.Context, limit int) []AuditLog {
	rows, err := db.Table("audit_log").OrderByDesc("id").Limit(limit).Get[AuditLog](ctx)
	if err != nil {
		return nil
	}
	return rows
}
