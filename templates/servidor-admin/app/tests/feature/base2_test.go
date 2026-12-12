package feature_test

import (
	"crypto/sha256"
	"database/sql"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"net/url"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/backup"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"

	"go.laravel.com/laraveltest"
)

func solvePow(t *testing.T, client *laraveltest.Client, challengeURL string) string {
	t.Helper()
	resp := client.Get(challengeURL)
	resp.AssertOK()
	var ch struct {
		Algorithm string `json:"algorithm"`
		Challenge string `json:"challenge"`
		MaxNumber int64  `json:"maxNumber"`
		Salt      string `json:"salt"`
		Signature string `json:"signature"`
	}
	if err := json.Unmarshal([]byte(resp.Body), &ch); err != nil {
		t.Fatalf("reto inválido: %v (%s)", err, resp.Body)
	}
	for n := int64(0); n <= ch.MaxNumber; n++ {
		sum := sha256.Sum256([]byte(ch.Salt + strconv.FormatInt(n, 10)))
		if hex.EncodeToString(sum[:]) == ch.Challenge {
			payload, _ := json.Marshal(map[string]any{
				"algorithm": ch.Algorithm, "challenge": ch.Challenge, "number": n,
				"salt": ch.Salt, "signature": ch.Signature,
			})
			return base64.StdEncoding.EncodeToString(payload)
		}
	}
	t.Fatalf("no se resolvió el reto")
	return ""
}

// TestAltcha: el reto PoW responde, se resuelve y la verificación pone la
// cookie firmada; una solución falsa se rechaza.
func TestAltcha(t *testing.T) {
	admin := setupAdmin(t)
	judith := createUser(t, admin)
	browser := judith.NewBrowser().WithHeader("Accept", "text/html,application/xhtml+xml")
	payload := solvePow(t, browser, "/pow/challenge?scope=site")
	browser.Post("/pow/verify", url.Values{"scope": {"site"}, "payload": {payload}, "return": {"/dashboard"}}).AssertRedirect("/dashboard")
	// Solución falsa: no otorga paso.
	bad := base64.StdEncoding.EncodeToString([]byte(`{"algorithm":"SHA-256","challenge":"x","number":1,"salt":"y","signature":"z"}`))
	browser.Post("/pow/verify", url.Values{"scope": {"site"}, "payload": {bad}, "return": {"/dashboard"}}).AssertSee("La verificación no se completó")
}

// TestOAuthBase: descubrimiento sin marca de hosting, DCR, consentimiento sin
// selector de sitios, canje PKCE, refresh rotativo y token en URL.
func TestOAuthBase(t *testing.T) {
	admin := setupAdmin(t)
	judith := createUser(t, admin)

	meta := judith.Get("/.well-known/oauth-protected-resource").AssertOK()
	meta.AssertSee("authorization_servers").AssertSee("/mcp")
	if strings.Contains(strings.ToLower(meta.Body), "musite") {
		t.Fatal("el descubrimiento no debe mencionar la marca de hosting")
	}
	judith.Get("/.well-known/oauth-authorization-server").AssertOK().AssertSee("registration_endpoint")

	unauth := mcpCall(t, judith, "", "tools/list", map[string]any{})
	unauth.AssertStatus(401)
	wa := unauth.Header.Get("WWW-Authenticate")
	if !strings.Contains(wa, "/.well-known/oauth-protected-resource") {
		t.Fatalf("401 sin resource_metadata: %q", wa)
	}

	reg := judith.NewBrowser().PostJSON("/oauth/register", map[string]any{
		"client_name": "ChatGPT", "redirect_uris": []string{"https://chatgpt.example/callback"},
	})
	reg.AssertStatus(201)
	var regBody struct {
		ClientID string `json:"client_id"`
	}
	if err := json.Unmarshal([]byte(reg.Body), &regBody); err != nil || !strings.HasPrefix(regBody.ClientID, "mcp_") {
		t.Fatalf("registro sin client_id mcp_: %s", reg.Body)
	}

	verifier := "verificador-de-prueba-0123456789-abcdefghijklmnopqrstuvwxyz"
	sum := sha256.Sum256([]byte(verifier))
	challenge := base64.RawURLEncoding.EncodeToString(sum[:])
	authURL := "/oauth/authorize?client_id=" + url.QueryEscape(regBody.ClientID) +
		"&redirect_uri=" + url.QueryEscape("https://chatgpt.example/callback") +
		"&response_type=code&code_challenge=" + challenge + "&code_challenge_method=S256&state=xyz"

	anon := judith.NewBrowser()
	anon.Get(authURL).AssertSee("Inicia sesión")
	login := anon.Post("/login", url.Values{"email": {"judith@example.com"}, "password": {"contrasena-segura"}})
	login.AssertSee("¿Autorizas a ChatGPT?")

	judith.Get(authURL).AssertSee("¿Autorizas a ChatGPT?")
	consent := judith.Post("/oauth/authorize", url.Values{
		"client_id": {regBody.ClientID}, "redirect_uri": {"https://chatgpt.example/callback"},
		"state": {"xyz"}, "code_challenge": {challenge},
		"decision": {"allow"}, "scopes": {"account.read", "account.write"},
	})
	loc := consent.Header.Get("Location")
	if loc == "" && len(consent.Redirects) > 0 {
		loc = consent.Redirects[0].Header.Get("Location")
	}
	code := ""
	if u, err := url.Parse(loc); err == nil {
		code = u.Query().Get("code")
		if u.Query().Get("state") != "xyz" {
			t.Fatalf("state no devuelto: %s", loc)
		}
	}
	if code == "" {
		t.Fatalf("sin código en la redirección: %q (%d)", loc, consent.Status)
	}

	tok := judith.NewBrowser().Post("/oauth/token", url.Values{
		"grant_type": {"authorization_code"}, "code": {code}, "client_id": {regBody.ClientID},
		"redirect_uri": {"https://chatgpt.example/callback"}, "code_verifier": {verifier},
	}).AssertOK()
	var tokBody struct {
		AccessToken  string `json:"access_token"`
		RefreshToken string `json:"refresh_token"`
	}
	if err := json.Unmarshal([]byte(tok.Body), &tokBody); err != nil || !strings.HasPrefix(tokBody.AccessToken, "mst_") {
		t.Fatalf("token inválido: %s", tok.Body)
	}
	toolCall(t, judith, tokBody.AccessToken, "account.info", map[string]any{})

	judith.NewBrowser().Post("/oauth/token", url.Values{
		"grant_type": {"authorization_code"}, "code": {code}, "client_id": {regBody.ClientID},
		"redirect_uri": {"https://chatgpt.example/callback"}, "code_verifier": {verifier},
	}).AssertStatus(400)

	ref := judith.NewBrowser().Post("/oauth/token", url.Values{
		"grant_type": {"refresh_token"}, "refresh_token": {tokBody.RefreshToken}, "client_id": {regBody.ClientID},
	}).AssertOK()
	var refBody struct {
		AccessToken string `json:"access_token"`
	}
	if err := json.Unmarshal([]byte(ref.Body), &refBody); err != nil || refBody.AccessToken == "" || refBody.AccessToken == tokBody.AccessToken {
		t.Fatalf("refresh sin rotación: %s", ref.Body)
	}
	mcpCall(t, judith, tokBody.AccessToken, "tools/list", map[string]any{}).AssertStatus(401)
	toolCall(t, judith, refBody.AccessToken, "account.info", map[string]any{})

	byPath := judith.NewBrowser().PostJSON("/mcp/"+refBody.AccessToken, map[string]any{"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": map[string]any{}})
	byPath.AssertOK().AssertSee("account.info")
	byQuery := judith.NewBrowser().PostJSON("/mcp?token="+refBody.AccessToken, map[string]any{"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": map[string]any{}})
	byQuery.AssertOK().AssertSee("account.info")
}

// TestDosPasosYRecuperacion: 2FA con QR, login con código, desactivación por
// admin, reactivación con la misma clave y enlace de recuperación.
func TestDosPasosYRecuperacion(t *testing.T) {
	admin := setupAdmin(t)
	judith := createUser(t, admin)

	resp := judith.Post("/perfil/2fa/setup", url.Values{}).AssertOK()
	if !strings.Contains(resp.Body, `id="totpQR"`) || !strings.Contains(resp.Body, "data:image/png;base64,") {
		t.Fatal("el setup 2FA debió mostrar el código QR")
	}
	m := regexp.MustCompile(`id="totpSecret"[^>]*value="([A-Z2-7]+)"`).FindStringSubmatch(resp.Body)
	if m == nil {
		t.Fatal("setup 2FA no mostró la clave")
	}
	secret := m[1]
	code, err := models.TotpCodeAt(secret, time.Now())
	if err != nil {
		t.Fatal(err)
	}
	judith.Post("/perfil/2fa/activar", url.Values{"code": {code}}).AssertOK()
	resp = judith.Get("/perfil").AssertOK()
	if !strings.Contains(resp.Body, "Activa: al iniciar sesión") {
		t.Fatal("2FA debió quedar activo en Perfil")
	}

	judith.Post("/perfil/notificaciones", url.Values{"notify_tokens": {"1"}}).AssertOK()
	resp = judith.Get("/perfil").AssertOK()
	if !strings.Contains(resp.Body, `id="swTok" name="notify_tokens" value="1" checked`) {
		t.Fatal("preferencia de tokens no persistió")
	}

	judith.Post("/logout", url.Values{})
	judith.Post("/login", url.Values{"email": {"judith@example.com"}, "password": {"contrasena-segura"}})
	resp = judith.Get("/login/2fa").AssertOK()
	if !strings.Contains(resp.Body, "Verificación en dos pasos") {
		t.Fatal("login debió pedir el código 2FA")
	}
	code, _ = models.TotpCodeAt(secret, time.Now())
	judith.Post("/login/2fa", url.Values{"code": {code}}).AssertRedirect("/dashboard")

	accID := accountIDByEmail(t, admin, "judith@example.com")
	admin.Post("/admin/cuentas/"+accID+"/2fa/desactivar", url.Values{}).AssertRedirect("/admin/cuentas")
	judith.Post("/logout", url.Values{})
	judith.Post("/login", url.Values{"email": {"judith@example.com"}, "password": {"contrasena-segura"}}).AssertRedirect("/dashboard")

	resp = judith.Post("/perfil/2fa/setup", url.Values{}).AssertOK()
	m2 := regexp.MustCompile(`id="totpSecret"[^>]*value="([A-Z2-7]+)"`).FindStringSubmatch(resp.Body)
	if m2 == nil || m2[1] != secret {
		t.Fatal("la reactivación debió reutilizar la misma clave")
	}
	code, _ = models.TotpCodeAt(secret, time.Now())
	judith.Post("/perfil/2fa/activar", url.Values{"code": {code}}).AssertOK()

	resp = admin.Post("/admin/cuentas/"+accID+"/recuperar", url.Values{}).AssertOK()
	lm := regexp.MustCompile(`/recuperar/([0-9a-f]{64})`).FindStringSubmatch(resp.Body)
	if lm == nil {
		t.Fatalf("admin no mostró el enlace de recuperación: %s", resp.Body)
	}
	link := "/recuperar/" + lm[1]
	judith.Post("/logout", url.Values{})
	resp = judith.Get(link).AssertOK()
	if !strings.Contains(resp.Body, "Define tu contraseña nueva") {
		t.Fatal("el enlace debió mostrar el formulario de contraseña nueva")
	}
	resp = judith.Post(link, url.Values{"password": {"clave-recuperada-1"}, "password_confirm": {"otra-distinta-1"}}).AssertOK()
	if !strings.Contains(resp.Body, "no coinciden") {
		t.Fatal("contraseñas distintas debieron rechazarse")
	}
	judith.Post(link, url.Values{"password": {"clave-recuperada-1"}, "password_confirm": {"clave-recuperada-1"}})
	resp = judith.Get(link).AssertOK()
	if !strings.Contains(resp.Body, "ya no es válido") {
		t.Fatal("el enlace usado debió invalidarse")
	}
	judith.Post("/login", url.Values{"email": {"judith@example.com"}, "password": {"clave-recuperada-1"}}).AssertRedirect("/dashboard")
	resp = judith.Get("/recuperar/" + strings.Repeat("a", 64)).AssertOK()
	if !strings.Contains(resp.Body, "ya no es válido") {
		t.Fatal("token inventado debió rechazarse")
	}
}

// TestBackupYRestauracion: respaldo autocontenido con STORAGE_DIR temporal.
func TestBackupYRestauracion(t *testing.T) {
	dir := t.TempDir()
	sqlitePath := filepath.Join(dir, "database.sqlite")
	db, err := sql.Open("sqlite", sqlitePath)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec("CREATE TABLE prueba (id INTEGER)"); err != nil {
		t.Fatal(err)
	}
	if err := db.Close(); err != nil {
		t.Fatal(err)
	}
	t.Setenv("STORAGE_DIR", dir)
	t.Setenv("APP_NO_RESTART", "1")
	admin := setupAdmin(t)

	admin.Post("/admin/sistema/ratelimit", url.Values{"per_hour": {"9"}}).AssertOK()
	resp := admin.Get("/admin/sistema").AssertOK()
	if !strings.Contains(resp.Body, `value="9"`) {
		t.Fatal("rate limit no persistió en Sistema")
	}

	admin.Post("/admin/sistema/appname", url.Values{"app_name": {"Mi Base MCP"}}).AssertOK()
	admin.Get("/admin/sistema").AssertSee("Mi Base MCP")

	admin.Post("/admin/sistema/backup", url.Values{}).AssertOK()
	list := backup.List(dir)
	if len(list) == 0 {
		t.Fatal("no se creó respaldo")
	}
	if !strings.HasPrefix(list[0].Name, "backup-") {
		t.Fatalf("prefijo de respaldo inesperado: %s", list[0].Name)
	}
	admin.Post("/admin/sistema/backup/"+list[0].Name+"/restaurar", url.Values{}).AssertOK()
	if len(backup.List(dir)) < 2 {
		t.Fatal("restaurar debió crear respaldo de seguridad previo")
	}
}

func crearTokenAdmin(t *testing.T, admin *laraveltest.Client) string {
	t.Helper()
	resp := admin.Post("/admin/tokens", url.Values{"name": {"Prueba"}, "scopes": {"admin.read", "admin.write"}})
	resp.AssertOK()
	m := regexp.MustCompile(`id="adminTokenValue"[^>]*value="(msa_[a-f0-9]+)"`).FindStringSubmatch(resp.Body)
	if m == nil {
		t.Fatalf("no se encontró el token de administración en la respuesta")
	}
	return m[1]
}

// TestAdminMcpBase: catálogo admin de la base (10 herramientas), crear y
// suspender cuentas por MCP, sin herramientas de planes/moderación.
func TestAdminMcpBase(t *testing.T) {
	admin := setupAdmin(t)
	token := crearTokenAdmin(t, admin)

	init := mcpCall(t, admin, token, "initialize", map[string]any{"protocolVersion": "2025-03-26"}).AssertOK()
	init.AssertSee("Administración de la plataforma")
	list := mcpCall(t, admin, token, "tools/list", map[string]any{}).AssertOK()
	want := []string{"admin.system.info", "admin.system.ratelimit", "admin.accounts.list", "admin.accounts.get", "admin.accounts.create", "admin.accounts.suspend", "admin.accounts.reactivate", "admin.accounts.password_reset", "admin.accounts.recovery_link", "admin.accounts.disable_2fa"}
	for _, name := range want {
		list.AssertSee(name)
	}
	if n := strings.Count(list.Body, `"name":"admin.`); n != len(want) {
		t.Fatalf("catálogo admin debió tener %d herramientas: %d", len(want), n)
	}
	for _, gone := range []string{"admin.plans", "admin.moderation", "admin.reports", "admin.invitations"} {
		if strings.Contains(list.Body, gone) {
			t.Fatalf("herramienta admin retirada presente: %s", gone)
		}
	}

	created := toolCall(t, admin, token, "admin.accounts.create", map[string]any{"name": "Nuevo", "email": "nuevo@example.com", "password": "clave-temporal-1"})
	if created["owner_email"] != "nuevo@example.com" {
		t.Fatalf("admin.accounts.create incorrecto: %v", created)
	}
	accounts := toolCall(t, admin, token, "admin.accounts.list", map[string]any{})
	items, _ := accounts["accounts"].([]any)
	if len(items) != 2 {
		t.Fatalf("debieron ser 2 cuentas: %v", accounts)
	}
	susp := toolCall(t, admin, token, "admin.accounts.suspend", map[string]any{"email": "nuevo@example.com"})
	if susp["status"] != "suspended" {
		t.Fatalf("suspensión no aplicó: %v", susp)
	}
	reac := toolCall(t, admin, token, "admin.accounts.reactivate", map[string]any{"email": "nuevo@example.com"})
	if reac["status"] != "active" {
		t.Fatalf("reactivación no aplicó: %v", reac)
	}
	link := toolCall(t, admin, token, "admin.accounts.recovery_link", map[string]any{"email": "nuevo@example.com"})
	if u, _ := link["recovery_link"].(string); !strings.Contains(u, "/recuperar/") {
		t.Fatalf("enlace de recuperación incorrecto: %v", link)
	}

	prompts := mcpCall(t, admin, token, "prompts/list", map[string]any{}).AssertOK()
	prompts.AssertSee("administrar-base")
}

// TestBuscadorYDashboard: búsqueda global de la base y Resumen con datos
// reales (sin cifras inventadas).
func TestBuscadorYDashboard(t *testing.T) {
	admin := setupAdmin(t)
	judith := createUser(t, admin)

	resp := judith.Get("/buscar?q=tokens").AssertOK()
	if !strings.Contains(resp.Body, "Tokens MCP") || strings.Contains(resp.Body, "Dominios") {
		t.Fatalf("buscador incorrecto: %s", resp.Body)
	}
	resp = admin.Get("/buscar?q=cuentas").AssertOK()
	if !strings.Contains(resp.Body, "Cuentas") {
		t.Fatalf("buscador admin sin Cuentas: %s", resp.Body)
	}

	dash := judith.Get("/dashboard").AssertOK()
dash.AssertSee("Tokens MCP activos")
	for _, fake := range []string{"Visitas", "Archivos", "cuota", "Dominios"} {
		if strings.Contains(dash.Body, fake) {
			t.Fatalf("dashboard con resto de hosting: %s", fake)
		}
	}
	if !strings.Contains(dash.Body, "account.created") {
		t.Fatal("dashboard debió mostrar la actividad real de la cuenta")
	}
	token := crearToken(t, judith, "account.read")
	toolCall(t, judith, token, "account.info", map[string]any{})
	dash = judith.Get("/dashboard").AssertOK()
	if !strings.Contains(dash.Body, "mcp.account.info") {
		t.Fatal("dashboard debió reflejar la actividad MCP real")
	}
}
