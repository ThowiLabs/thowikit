package handlers

import (
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/url"
	"strings"
	"sync"
	"time"

	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/panel"
)

// Servidor de autorización OAuth 2.1 del MCP: los clientes (ChatGPT,
// Muse…) se registran solos, el usuario inicia sesión en el panel y
// autoriza el acceso a su cuenta. Sin pegar tokens.

// oauthIssuer es el origen público de la instalación (APP_URL o el
// origen real de la petición): es a la vez emisor OAuth y base del MCP.
func oauthIssuer(r *web.Request) string {
	return models.PublicOrigin(r)
}

func oauthResource(r *web.Request) string {
	return models.AppURL(r, "/mcp")
}

// OAuthProtectedResource: metadatos del recurso MCP (RFC 9728).
func OAuthProtectedResource(r *web.Request) *web.Response {
	return web.JSON(map[string]any{
		"resource":                 oauthResource(r),
		"authorization_servers":    []string{oauthIssuer(r)},
		"scopes_supported":         models.McpScopes,
		"bearer_methods_supported": []string{"header"},
	})
}

// OAuthAuthServer: metadatos del servidor de autorización (RFC 8414).
func OAuthAuthServer(r *web.Request) *web.Response {
	iss := oauthIssuer(r)
	return web.JSON(map[string]any{
		"issuer":                                iss,
		"authorization_endpoint":                iss + "/oauth/authorize",
		"token_endpoint":                        iss + "/oauth/token",
		"registration_endpoint":                 iss + "/oauth/register",
		"scopes_supported":                      models.McpScopes,
		"response_types_supported":              []string{"code"},
		"grant_types_supported":                 []string{"authorization_code", "refresh_token"},
		"code_challenge_methods_supported":      []string{"S256"},
		"token_endpoint_auth_methods_supported": []string{"none"},
	})
}

var oauthRegRate = struct {
	sync.Mutex
	hits map[string][]time.Time
}{hits: map[string][]time.Time{}}

func oauthRegOK(ip string) bool {
	oauthRegRate.Lock()
	defer oauthRegRate.Unlock()
	now := time.Now()
	recent := oauthRegRate.hits[ip][:0]
	for _, t := range oauthRegRate.hits[ip] {
		if now.Sub(t) < time.Hour {
			recent = append(recent, t)
		}
	}
	oauthRegRate.hits[ip] = append(recent, now)
	return len(recent) < 20
}

// OAuthRegister: registro dinámico de clientes (RFC 7591), clientes
// públicos con PKCE obligatorio.
func OAuthRegister(r *web.Request) *web.Response {
	if !oauthRegOK(r.RemoteAddr) {
		return web.JSON(map[string]any{"error": "too_many_requests"}).WithStatus(429)
	}
	var body struct {
		ClientName   string   `json:"client_name"`
		RedirectURIs []string `json:"redirect_uris"`
	}
	dec := json.NewDecoder(r.Body)
	if err := dec.Decode(&body); err != nil || len(body.RedirectURIs) == 0 {
		return web.JSON(map[string]any{"error": "invalid_client_metadata", "error_description": "Faltan redirect_uris."}).WithStatus(400)
	}
	for _, u := range body.RedirectURIs {
		parsed, err := url.Parse(u)
		if err != nil || parsed.Host == "" {
			return web.JSON(map[string]any{"error": "invalid_redirect_uri"}).WithStatus(400)
		}
		local := parsed.Hostname() == "localhost" || parsed.Hostname() == "127.0.0.1"
		if parsed.Scheme != "https" && !local {
			return web.JSON(map[string]any{"error": "invalid_redirect_uri", "error_description": "La URL de retorno debe ser https (o localhost)."}).WithStatus(400)
		}
	}
	name := strings.TrimSpace(body.ClientName)
	if len(name) > 80 {
		name = name[:80]
	}
	client, err := models.RegisterOAuthClient(r, name, body.RedirectURIs)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{
		"client_id":                  client.ClientID,
		"client_name":                client.ClientName,
		"redirect_uris":              body.RedirectURIs,
		"grant_types":                []string{"authorization_code", "refresh_token"},
		"response_types":             []string{"code"},
		"token_endpoint_auth_method": "none",
	}).WithStatus(201)
}

type oauthParams struct {
	ClientID, RedirectURI, State, Challenge, Scope string
}

func oauthRedirectError(redirectURI, state, code, desc string) *web.Response {
	sep := "?"
	if strings.Contains(redirectURI, "?") {
		sep = "&"
	}
	u := redirectURI + sep + "error=" + url.QueryEscape(code) + "&error_description=" + url.QueryEscape(desc)
	if state != "" {
		u += "&state=" + url.QueryEscape(state)
	}
	return web.Redirect(u)
}

func oauthErrorPage(msg string) *web.Response {
	return web.Text("OAuth: " + msg).WithStatus(400)
}

// OAuthAuthorize: pantalla de consentimiento. Sin sesión, manda a iniciar
// sesión y vuelve aquí al terminar.
func OAuthAuthorize(r *web.Request) *web.Response {
	q := r.URL.Query()
	p := oauthParams{
		ClientID: q.Get("client_id"), RedirectURI: q.Get("redirect_uri"),
		State: q.Get("state"), Challenge: q.Get("code_challenge"), Scope: q.Get("scope"),
	}
	client := models.FindOAuthClient(r, p.ClientID)
	if client == nil {
		return oauthErrorPage("cliente desconocido.")
	}
	if !client.AllowsRedirect(p.RedirectURI) {
		return oauthErrorPage("URL de retorno no registrada para este cliente.")
	}
	if q.Get("response_type") != "code" {
		return oauthRedirectError(p.RedirectURI, p.State, "unsupported_response_type", "Solo se admite response_type=code.")
	}
	if p.Challenge == "" || (q.Get("code_challenge_method") != "" && q.Get("code_challenge_method") != "S256") {
		return oauthRedirectError(p.RedirectURI, p.State, "invalid_request", "Se requiere PKCE con método S256.")
	}
	user := models.CurrentUser(r)
	if user == nil {
		next := "/oauth/authorize?" + r.URL.RawQuery
		res := web.Redirect("/login")
		res.Header.Set("Set-Cookie", "app_next="+url.QueryEscape(next)+"; Path=/; Max-Age=600; HttpOnly; SameSite=Lax")
		return res
	}
	return oauthConsent(r, user, client, p, "")
}

func oauthScopeOptions(requested string) []panel.ScopeOption {
	want := map[string]bool{}
	for _, s := range strings.Fields(requested) {
		if models.ValidScope(s) {
			want[s] = true
		}
	}
	out := []panel.ScopeOption{}
	for _, s := range models.McpScopes {
		checked := len(want) == 0 || want[s]
		label := models.ScopeLabels[s]
		if label == "" {
			label = s
		}
		out = append(out, panel.ScopeOption{Value: s, Label: label, Checked: checked})
	}
	return out
}

func oauthConsent(r *web.Request, user *models.User, client *models.OAuthClient, p oauthParams, errMsg string) *web.Response {
	return renderPage(r, "autorizar", func(d *panel.PageData) {
		d.OAuthClientName = client.ClientName
		if d.OAuthClientName == "" {
			d.OAuthClientName = "Un cliente MCP"
		}
		d.OAuthClientID = p.ClientID
		d.OAuthRedirect = p.RedirectURI
		d.OAuthState = p.State
		d.OAuthChallenge = p.Challenge
		d.OAuthScopeOpts = oauthScopeOptions(p.Scope)
		d.Error = errMsg
	})
}

// OAuthAuthorizePost: el usuario autoriza (o cancela) el acceso.
func OAuthAuthorizePost(r *web.Request) *web.Response {
	user := models.CurrentUser(r)
	if user == nil {
		return web.Redirect("/login")
	}
	p := oauthParams{
		ClientID: r.FormValue("client_id"), RedirectURI: r.FormValue("redirect_uri"),
		State: r.FormValue("state"), Challenge: r.FormValue("code_challenge"),
	}
	client := models.FindOAuthClient(r, p.ClientID)
	if client == nil || !client.AllowsRedirect(p.RedirectURI) || p.Challenge == "" {
		return oauthErrorPage("petición inválida.")
	}
	if r.FormValue("decision") == "cancel" {
		return oauthRedirectError(p.RedirectURI, p.State, "access_denied", "El usuario canceló la autorización.")
	}
	account := models.AccountForUser(r, user.ID)
	if account == nil || account.Suspended() {
		return oauthConsent(r, user, client, p, "Tu cuenta no puede autorizar accesos ahora.")
	}
	_ = r.ParseForm()
	scopes := []string{}
	for _, s := range r.Form["scopes"] {
		if models.ValidScope(s) {
			scopes = append(scopes, s)
		}
	}
	if len(scopes) == 0 {
		return oauthConsent(r, user, client, p, "Elige al menos un permiso.")
	}
	code, err := models.CreateOAuthCode(r, p.ClientID, user.ID, scopes, p.RedirectURI, p.Challenge)
	if err != nil {
		return web.Fail(err)
	}
	models.Audit(r, account.ID, nil, "oauth.authorize", client.ClientName)
	sep := "?"
	if strings.Contains(p.RedirectURI, "?") {
		sep = "&"
	}
	u := p.RedirectURI + sep + "code=" + url.QueryEscape(code)
	if p.State != "" {
		u += "&state=" + url.QueryEscape(p.State)
	}
	return web.Redirect(u)
}

func oauthTokenError(code, desc string) *web.Response {
	return web.JSON(map[string]any{"error": code, "error_description": desc}).WithStatus(400)
}

// OAuthToken: canje de código (con PKCE) y renovación con refresh token.
func OAuthToken(r *web.Request) *web.Response {
	grant := r.FormValue("grant_type")
	clientID := r.FormValue("client_id")
	switch grant {
	case "authorization_code":
		code := models.ConsumeOAuthCode(r, r.FormValue("code"))
		if code == nil {
			return oauthTokenError("invalid_grant", "Código inválido, vencido o ya usado.")
		}
		if code.ClientID != clientID || code.RedirectURI != r.FormValue("redirect_uri") {
			return oauthTokenError("invalid_grant", "El código no coincide con el cliente o la URL de retorno.")
		}
		verifier := r.FormValue("code_verifier")
		sum := sha256.Sum256([]byte(verifier))
		if verifier == "" || base64.RawURLEncoding.EncodeToString(sum[:]) != code.CodeChallenge {
			return oauthTokenError("invalid_grant", "PKCE no coincide.")
		}
		user, err := models.UserByID(r, code.UserID)
		if err != nil || user == nil {
			return oauthTokenError("invalid_grant", "El usuario ya no existe.")
		}
		account := models.AccountForUser(r, user.ID)
		client := models.FindOAuthClient(r, clientID)
		if account == nil || client == nil {
			return oauthTokenError("invalid_grant", "La cuenta ya no existe.")
		}
		scopes := []string{}
		for _, s := range strings.Split(code.Scopes, ",") {
			if models.ValidScope(s) {
				scopes = append(scopes, s)
			}
		}
		access, refresh, err := models.IssueOAuthAccess(r, account, client, scopes)
		if err != nil {
			return web.Fail(err)
		}
		models.Audit(r, account.ID, nil, "oauth.token", client.ClientName)
		return web.JSON(map[string]any{
			"access_token": access, "token_type": "Bearer", "expires_in": 3600,
			"refresh_token": refresh, "scope": strings.Join(scopes, " "),
		})
	case "refresh_token":
		access, refresh, token, err := models.RotateOAuthRefresh(r, r.FormValue("refresh_token"), clientID)
		if err != nil || token == nil {
			return oauthTokenError("invalid_grant", "Refresh token inválido o vencido.")
		}
		return web.JSON(map[string]any{
			"access_token": access, "token_type": "Bearer", "expires_in": 3600,
			"refresh_token": refresh, "scope": strings.Join(token.ScopeList(), " "),
		})
	}
	return oauthTokenError("unsupported_grant_type", fmt.Sprintf("grant_type %q no admitido.", grant))
}
