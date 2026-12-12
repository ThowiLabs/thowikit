package models

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"strings"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

// AdminToken autentica el MCP de administración (cuentas y sistema).
// Su catálogo de herramientas es otro: nunca actúa como una cuenta.
type AdminToken struct {
	ID         int64      `json:"id"`
	Name       string     `json:"name"`
	TokenHash  string     `json:"token_hash"`
	Scopes     string     `json:"scopes"`
	LastUsedAt *time.Time `json:"last_used_at"`
	RevokedAt  *time.Time `json:"revoked_at"`
	CreatedAt  time.Time  `json:"created_at"`
	UpdatedAt  time.Time  `json:"updated_at"`
}

func (AdminToken) TableName() string { return "admin_tokens" }

var AdminScopes = []string{"admin.read", "admin.write"}

func (t *AdminToken) HasScope(scope string) bool {
	for _, s := range strings.Fields(t.Scopes) {
		if s == scope {
			return true
		}
	}
	return false
}

func (t *AdminToken) ScopeList() []string { return strings.Fields(t.Scopes) }

func hashAdminToken(plain string) string {
	sum := sha256.Sum256([]byte(plain))
	return hex.EncodeToString(sum[:])
}

// CreateAdminToken genera un token msa_… y guarda solo su hash.
func CreateAdminToken(ctx context.Context, name string, scopes []string) (string, *AdminToken, error) {
	raw := make([]byte, 24)
	if _, err := rand.Read(raw); err != nil {
		return "", nil, err
	}
	plain := "msa_" + hex.EncodeToString(raw)
	if name == "" {
		name = time.Now().UTC().Format("2006-01-02 15:04 UTC")
	}
	tok := AdminToken{Name: name, TokenHash: hashAdminToken(plain), Scopes: strings.Join(scopes, " ")}
	if err := model.Create(ctx, &tok); err != nil {
		return "", nil, err
	}
	return plain, &tok, nil
}

func FindAdminToken(ctx context.Context, plain string) *AdminToken {
	if !strings.HasPrefix(plain, "msa_") {
		return nil
	}
	tok, err := db.Table("admin_tokens").WhereEq("token_hash", hashAdminToken(plain)).First[AdminToken](ctx)
	if err != nil || tok.RevokedAt != nil {
		return nil
	}
	return &tok
}

func AllAdminTokens(ctx context.Context) ([]AdminToken, error) {
	return db.Table("admin_tokens").OrderByDesc("id").Get[AdminToken](ctx)
}

type AdminAuditEntry struct {
	ID           int64     `json:"id"`
	AdminTokenID *int64    `json:"admin_token_id"`
	Action       string    `json:"action"`
	Detail       *string   `json:"detail"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

func (AdminAuditEntry) TableName() string { return "admin_audit" }

func AdminAudit(ctx context.Context, tokenID *int64, action, detail string) {
	entry := AdminAuditEntry{AdminTokenID: tokenID, Action: action}
	if detail != "" {
		entry.Detail = &detail
	}
	_ = model.Create(ctx, &entry)
}

func RecentAdminAudit(ctx context.Context, limit int) []AdminAuditEntry {
	rows, err := db.Table("admin_audit").OrderByDesc("id").Limit(limit).Get[AdminAuditEntry](ctx)
	if err != nil {
		return nil
	}
	return rows
}
