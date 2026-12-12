package models

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"strings"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

// OAuthClient: cliente MCP registrado dinámicamente (ChatGPT, Muse…).
type OAuthClient struct {
	ID           int64     `json:"id"`
	ClientID     string    `json:"client_id"`
	ClientName   string    `json:"client_name"`
	RedirectUris string    `json:"redirect_uris"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

func (OAuthClient) TableName() string { return "oauth_clients" }

func (c *OAuthClient) RedirectList() []string {
	var out []string
	_ = json.Unmarshal([]byte(c.RedirectUris), &out)
	return out
}

func (c *OAuthClient) AllowsRedirect(uri string) bool {
	for _, u := range c.RedirectList() {
		if u == uri {
			return true
		}
	}
	return false
}

// OAuthCode: código de autorización de un solo uso (10 minutos).
type OAuthCode struct {
	ID            int64      `json:"id"`
	CodeHash      string     `json:"-"`
	ClientID      string     `json:"client_id"`
	UserID        int64      `json:"user_id"`
	Scopes        string     `json:"scopes"`
	RedirectURI   string     `json:"redirect_uri"`
	CodeChallenge string     `json:"code_challenge"`
	ExpiresAt     time.Time  `json:"expires_at"`
	UsedAt        *time.Time `json:"used_at"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`
}

func (OAuthCode) TableName() string { return "oauth_codes" }

// OAuthRefreshToken: renovación de un acceso OAuth (90 días, rotativo).
type OAuthRefreshToken struct {
	ID         int64      `json:"id"`
	TokenHash  string     `json:"-"`
	McpTokenID int64      `json:"mcp_token_id"`
	ClientID   string     `json:"client_id"`
	ExpiresAt  time.Time  `json:"expires_at"`
	RevokedAt  *time.Time `json:"revoked_at"`
	CreatedAt  time.Time  `json:"created_at"`
	UpdatedAt  time.Time  `json:"updated_at"`
}

func (OAuthRefreshToken) TableName() string { return "oauth_refresh_tokens" }

func oauthRandom(prefix string) string {
	var raw [32]byte
	_, _ = rand.Read(raw[:])
	return prefix + base64.RawURLEncoding.EncodeToString(raw[:])
}

func oauthHash(v string) string {
	sum := sha256.Sum256([]byte(v))
	return hex.EncodeToString(sum[:])
}

func RegisterOAuthClient(ctx context.Context, name string, redirectURIs []string) (*OAuthClient, error) {
	raw, _ := json.Marshal(redirectURIs)
	c := OAuthClient{ClientID: oauthRandom("mcp_"), ClientName: name, RedirectUris: string(raw)}
	if err := model.Create(ctx, &c); err != nil {
		return nil, err
	}
	return &c, nil
}

func FindOAuthClient(ctx context.Context, clientID string) *OAuthClient {
	c, err := db.Table("oauth_clients").WhereEq("client_id", clientID).First[OAuthClient](ctx)
	if err != nil {
		return nil
	}
	return &c
}

func CreateOAuthCode(ctx context.Context, clientID string, userID int64, scopes []string, redirectURI, challenge string) (string, error) {
	plain := oauthRandom("")
	code := OAuthCode{
		CodeHash: oauthHash(plain), ClientID: clientID, UserID: userID,
		Scopes: strings.Join(scopes, ","), RedirectURI: redirectURI, CodeChallenge: challenge,
		ExpiresAt: time.Now().Add(10 * time.Minute),
	}
	if err := model.Create(ctx, &code); err != nil {
		return "", err
	}
	return plain, nil
}

// ConsumeOAuthCode valida y quema un código de autorización.
func ConsumeOAuthCode(ctx context.Context, plain string) *OAuthCode {
	code, err := db.Table("oauth_codes").WhereEq("code_hash", oauthHash(plain)).First[OAuthCode](ctx)
	if err != nil || code.UsedAt != nil || time.Now().After(code.ExpiresAt) {
		return nil
	}
	now := time.Now()
	if err := model.Update(ctx, &code, db.Values{"used_at": now}); err != nil {
		return nil
	}
	code.UsedAt = &now
	return &code
}

// IssueOAuthAccess crea el token de acceso (1 hora) y su refresh (90 días)
// para una cuenta y permisos dados. El acceso es un token MCP normal:
// aparece en Tokens y se revoca igual que los manuales.
func IssueOAuthAccess(ctx context.Context, account *Account, client *OAuthClient, scopes []string) (access, refresh string, err error) {
	name := client.ClientName
	if name == "" {
		name = "Cliente MCP"
	}
	plain, token, err := CreateMcpToken(ctx, account.ID, name+" (OAuth)", scopes)
	if err != nil {
		return "", "", err
	}
	now := time.Now()
	exp := now.Add(time.Hour)
	if err := model.Update(ctx, token, db.Values{"expires_at": exp, "first_used_at": now}); err != nil {
		return "", "", err
	}
	refresh = oauthRandom("msr_")
	rt := OAuthRefreshToken{TokenHash: oauthHash(refresh), McpTokenID: token.ID, ClientID: client.ClientID, ExpiresAt: now.Add(90 * 24 * time.Hour)}
	if err := model.Create(ctx, &rt); err != nil {
		return "", "", err
	}
	return plain, refresh, nil
}

// RotateOAuthRefresh valida un refresh token, lo revoca y emite un acceso
// nuevo con los mismos permisos.
func RotateOAuthRefresh(ctx context.Context, plain, clientID string) (access, refresh string, token *McpToken, err error) {
	rt, err := db.Table("oauth_refresh_tokens").WhereEq("token_hash", oauthHash(plain)).First[OAuthRefreshToken](ctx)
	if err != nil || rt.RevokedAt != nil || time.Now().After(rt.ExpiresAt) || rt.ClientID != clientID {
		return "", "", nil, errInvalidRefresh
	}
	old, err := db.Table("mcp_tokens").Find[McpToken](ctx, rt.McpTokenID)
	if err != nil || old.RevokedAt != nil {
		return "", "", nil, errInvalidRefresh
	}
	account, err := db.Table("accounts").Find[Account](ctx, old.AccountID)
	if err != nil || account.Suspended() {
		return "", "", nil, errInvalidRefresh
	}
	client := FindOAuthClient(ctx, clientID)
	if client == nil {
		return "", "", nil, errInvalidRefresh
	}
	now := time.Now()
	_ = model.Update(ctx, &rt, db.Values{"revoked_at": now})
	_ = model.Update(ctx, &old, db.Values{"revoked_at": now})
	access, refresh, err = IssueOAuthAccess(ctx, &account, client, old.ScopeList())
	if err != nil {
		return "", "", nil, err
	}
	fresh := FindMcpToken(ctx, access)
	return access, refresh, fresh, nil
}

var errInvalidRefresh = &oauthError{"refresh token inválido"}

type oauthError struct{ msg string }

func (e *oauthError) Error() string { return e.msg }

// UserByID busca un usuario por id.
func UserByID(ctx context.Context, id int64) (*User, error) {
	u, err := db.Table("users").Find[User](ctx, id)
	if err != nil {
		return nil, err
	}
	return &u, nil
}
