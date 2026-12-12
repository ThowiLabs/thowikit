package feature_test

import (
	"encoding/json"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"testing"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/tests"

	"go.laravel.com/laraveltest"
	"go.laravel.com/webtest"
)

// setupAdmin crea la instalación con el primer administrador por /setup.
func setupAdmin(t *testing.T) *laraveltest.Client {
	t.Helper()
	t.Setenv("PIN", "482913")
	client := tests.New(t)
	client.Post("/setup", url.Values{
		"pin": {"482913"}, "name": {"Siete"}, "email": {"siete@example.com"}, "password": {"contrasena-segura"},
	}).AssertRedirect("/dashboard")
	return client
}

// createUser crea una cuenta desde Admin · Cuentas y entra con ella.
func createUser(t *testing.T, admin *laraveltest.Client) *laraveltest.Client {
	t.Helper()
	admin.Post("/admin/cuentas", url.Values{
		"name": {"Judith"}, "email": {"judith@example.com"}, "password": {"contrasena-segura"}, "role": {"account"},
	}).AssertRedirect("/admin/cuentas")
	judith := admin.NewBrowser()
	judith.Post("/login", url.Values{"email": {"judith@example.com"}, "password": {"contrasena-segura"}}).AssertRedirect("/dashboard")
	return judith
}

// accountIDByEmail resuelve el id de cuenta de un correo desde Admin · Cuentas.
func accountIDByEmail(t *testing.T, admin *laraveltest.Client, email string) string {
	t.Helper()
	body := admin.Get("/admin/cuentas").Body
	idx := strings.Index(body, email)
	if idx < 0 {
		t.Fatalf("cuenta %s no encontrada", email)
	}
	m := regexp.MustCompile(`/admin/cuentas/(\d+)/suspender`).FindStringSubmatch(body[idx:])
	if m == nil {
		t.Fatalf("acciones de %s no encontradas", email)
	}
	return m[1]
}

func crearToken(t *testing.T, judith *laraveltest.Client, scopes ...string) string {
	t.Helper()
	values := url.Values{"name": {"Agente principal"}}
	for _, s := range scopes {
		values.Add("scopes", s)
	}
	resp := judith.Post("/tokens", values).AssertOK()
	m := regexp.MustCompile(`id="tokenValue"[^>]*value="(mst_[^"]+)"`).FindStringSubmatch(resp.Body)
	if m == nil {
		t.Fatalf("no se encontró el token creado")
	}
	return m[1]
}

func mcpCall(t *testing.T, client *laraveltest.Client, token, method string, params any) *webtest.Response {
	t.Helper()
	c := client.NewBrowser()
	if token != "" {
		c = c.WithHeader("Authorization", "Bearer "+token)
	}
	return c.PostJSON("/mcp", map[string]any{
		"jsonrpc": "2.0", "id": 1, "method": method, "params": params,
	})
}

func toolCall(t *testing.T, client *laraveltest.Client, token, name string, args any) map[string]any {
	t.Helper()
	resp := mcpCall(t, client, token, "tools/call", map[string]any{"name": name, "arguments": args})
	resp.AssertOK()
	var envelope struct {
		Result struct {
			StructuredContent map[string]any `json:"structuredContent"`
			IsError           bool           `json:"isError"`
			Content           []struct {
				Text string `json:"text"`
			} `json:"content"`
		} `json:"result"`
	}
	if err := json.Unmarshal([]byte(resp.Body), &envelope); err != nil {
		t.Fatalf("respuesta MCP inválida: %v (%s)", err, resp.Body)
	}
	if envelope.Result.IsError {
		t.Fatalf("la herramienta %s devolvió error: %s", name, envelope.Result.Content[0].Text)
	}
	return envelope.Result.StructuredContent
}

func toolCallErr(t *testing.T, client *laraveltest.Client, token, name string, args any) string {
	t.Helper()
	resp := mcpCall(t, client, token, "tools/call", map[string]any{"name": name, "arguments": args})
	resp.AssertOK()
	var envelope struct {
		Result struct {
			IsError bool `json:"isError"`
			Content []struct {
				Text string `json:"text"`
			} `json:"content"`
		} `json:"result"`
	}
	if err := json.Unmarshal([]byte(resp.Body), &envelope); err != nil {
		t.Fatalf("respuesta MCP inválida: %v (%s)", err, resp.Body)
	}
	if !envelope.Result.IsError {
		t.Fatalf("la herramienta %s debió fallar", name)
	}
	return envelope.Result.Content[0].Text
}

// TestSetupYSesion: /setup crea el admin una sola vez; login/logout funcionan;
// sin admin la raíz manda a /setup y con sesión a /dashboard.
func TestSetupYSesion(t *testing.T) {
	t.Setenv("PIN", "482913")
	client := tests.New(t)
	client.Get("/").AssertRedirect("/setup")
	client.Get("/setup").AssertOK().AssertSee("Crea la cuenta de administrador")
	client.Post("/setup", url.Values{"pin": {"000000"}, "name": {"X"}, "email": {"x@example.com"}, "password": {"contrasena-segura"}}).AssertOK().AssertSee("El PIN de instalación no es correcto")
	client.Post("/setup", url.Values{"pin": {"482913"}, "name": {"Siete"}, "email": {"siete@example.com"}, "password": {"contrasena-segura"}}).AssertRedirect("/dashboard")
	client.Get("/setup").AssertNotFound()
	client.Get("/").AssertRedirect("/dashboard")
	client.Get("/dashboard").AssertOK().AssertSee("Conecta tu agente")
	client.Post("/logout", url.Values{}).AssertRedirect("/login")
	client.Get("/").AssertRedirect("/login")
	client.Post("/login", url.Values{"email": {"siete@example.com"}, "password": {"incorrecta-123"}}).AssertOK()
	client.Post("/login", url.Values{"email": {"siete@example.com"}, "password": {"contrasena-segura"}}).AssertRedirect("/dashboard")
}

// TestRutasRetiradas404: todo el producto de hosting salió de la base.
func TestRutasRetiradas404(t *testing.T) {
	admin := setupAdmin(t)
	judith := createUser(t, admin)
	for _, path := range []string{"/dominios", "/dns", "/archivos", "/admin/moderacion", "/admin/planes", "/pricing", "/registro", "/sitios", "/estadisticas", "/plan", "/admin/reportes", "/terminos", "/admin/invitaciones", "/diseno", "/mensajes", "/mi-sitio"} {
		judith.Get(path).AssertNotFound()
	}
	judith.Get("/guia").AssertOK().AssertSee("Conecta tu agente")
	judith.Get("/ajustes").AssertOK().AssertSee("Zona de peligro")
	judith.Get("/perfil").AssertOK().AssertSee("judith@example.com")
	judith.Get("/admin").AssertStatus(403)
	admin.Get("/admin").AssertOK()
	admin.Get("/admin/cuentas").AssertOK().AssertSee("Crear cuenta")
	admin.Get("/admin/sistema").AssertOK().AssertSee("Respaldos")
	admin.Get("/admin/tokens").AssertOK()
}

// TestAdminCreaYSuspende: alta directa por admin, suspensión que cierra
// sesión y revoca tokens, reactivación.
func TestAdminCreaYSuspende(t *testing.T) {
	admin := setupAdmin(t)
	judith := createUser(t, admin)
	token := crearToken(t, judith, "account.read")
	toolCall(t, judith, token, "account.info", map[string]any{})

	accID := accountIDByEmail(t, admin, "judith@example.com")
	admin.Post("/admin/cuentas/"+accID+"/suspender", url.Values{}).AssertRedirect("/admin/cuentas")
	mcpCall(t, judith, token, "tools/list", map[string]any{}).AssertStatus(401)
	judith.Get("/dashboard").AssertRedirect("/login?suspendida=1")

	admin.Post("/admin/cuentas/"+accID+"/activar", url.Values{}).AssertRedirect("/admin/cuentas")
	judith.Post("/login", url.Values{"email": {"judith@example.com"}, "password": {"contrasena-segura"}}).AssertRedirect("/dashboard")
	// El token revocado no revive al reactivar.
	mcpCall(t, judith, token, "tools/list", map[string]any{}).AssertStatus(401)

	// Correo duplicado y contraseña corta se rechazan.
	admin.Post("/admin/cuentas", url.Values{"name": {"Otra"}, "email": {"judith@example.com"}, "password": {"contrasena-segura"}, "role": {"account"}}).AssertOK().AssertSee("Ese correo ya tiene una cuenta")
	admin.Post("/admin/cuentas", url.Values{"name": {"Corta"}, "email": {"corta@example.com"}, "password": {"corta"}, "role": {"account"}}).AssertOK().AssertSee("entre 10 y 72")
}

// TestMcpBase: catálogo mínimo (3 herramientas), scopes, revocación y
// herramientas retiradas inexistentes.
func TestMcpBase(t *testing.T) {
	admin := setupAdmin(t)
	judith := createUser(t, admin)

	mcpCall(t, judith, "", "tools/list", map[string]any{}).AssertStatus(401)
	mcpCall(t, judith, "mst_invalido", "tools/list", map[string]any{}).AssertStatus(401)

	token := crearToken(t, judith, "account.read", "account.write")
	init := mcpCall(t, judith, token, "initialize", map[string]any{"protocolVersion": "2025-03-26"}).AssertOK()
	init.AssertSee("PROTOCOLO OBLIGATORIO").AssertSee("base")
	list := mcpCall(t, judith, token, "tools/list", map[string]any{}).AssertOK()
	for _, name := range []string{"account.info", "account.tokens", "account.update"} {
		list.AssertSee(name)
	}
	for _, gone := range []string{"site.info", "domains.list", "files.list", "billing.info", "publish.request", "design.guide"} {
		if strings.Contains(list.Body, gone) {
			t.Fatalf("herramienta retirada presente: %s", gone)
		}
	}
	if n := strings.Count(list.Body, `"name":"account.`); n != 3 {
		t.Fatalf("catálogo usuario debió tener 3 herramientas account.*: %d", n)
	}

	info := toolCall(t, judith, token, "account.info", map[string]any{})
	acc, _ := info["account"].(map[string]any)
	if acc["owner_email"] != "judith@example.com" {
		t.Fatalf("account.info incorrecto: %v", info)
	}
	inst, _ := info["installation"].(map[string]any)
	if u, _ := inst["mcp_url"].(string); !strings.HasSuffix(u, "/mcp") {
		t.Fatalf("mcp_url incorrecta: %v", inst)
	}

	upd := toolCall(t, judith, token, "account.update", map[string]any{"name": "Judith Actualizada"})
	if acc2, _ := upd["account"].(map[string]any); acc2["owner_name"] != "Judith Actualizada" {
		t.Fatalf("account.update no aplicó: %v", upd)
	}
	judith.Get("/perfil").AssertSee("Judith Actualizada")

	toks := toolCall(t, judith, token, "account.tokens", map[string]any{})
	items, _ := toks["tokens"].([]any)
	if len(items) != 1 {
		t.Fatalf("account.tokens debió listar 1: %v", toks)
	}

	// Scope de solo lectura no puede escribir.
	ro := crearToken(t, judith, "account.read")
	toolCall(t, judith, ro, "account.info", map[string]any{})
	err := toolCallErr(t, judith, ro, "account.update", map[string]any{"name": "No Debe"})
	if !strings.Contains(err, "account.write") {
		t.Fatalf("error de scope inesperado: %s", err)
	}

	// Prompts de la base.
	prompts := mcpCall(t, judith, token, "prompts/list", map[string]any{}).AssertOK()
	prompts.AssertSee("revisar-cuenta").AssertSee("conectar-cliente")

	// Revocar desde el panel mata el token al instante.
	toks2 := toolCall(t, judith, token, "account.tokens", map[string]any{})
	var mainID int64
	for _, it := range toks2["tokens"].([]any) {
		row := it.(map[string]any)
		if row["current"] == true {
			mainID = int64(row["id"].(float64))
		}
	}
	if mainID == 0 {
		t.Fatal("token principal no identificado")
	}
	judith.Post("/tokens/"+itoa(mainID)+"/revocar", url.Values{}).AssertOK()
	mcpCall(t, judith, token, "tools/list", map[string]any{}).AssertStatus(401)
}

// TestConexionGuiada: token temporal, estado, expiración sin uso y revocación
// de temporales sin usar.
func TestConexionGuiada(t *testing.T) {
	admin := setupAdmin(t)
	judith := createUser(t, admin)
	judith.Get("/conectar").AssertOK().AssertSee("Empezar conexión")

	resp := judith.Post("/conectar/token", url.Values{})
	var data map[string]any
	if err := json.Unmarshal([]byte(resp.Body), &data); err != nil {
		t.Fatalf("respuesta no JSON: %v (%s)", err, resp.Body)
	}
	plain, _ := data["token"].(string)
	if !strings.HasPrefix(plain, "mst_") {
		t.Fatalf("token temporal inválido: %v", data)
	}
	if u, _ := data["url"].(string); !strings.HasSuffix(u, "/mcp") {
		t.Fatalf("URL MCP incorrecta: %v", data["url"])
	}
	id := int64(data["token_id"].(float64))
	st := judith.Get("/conectar/estado?id=" + itoa(id))
	if !strings.Contains(st.Body, `"connected":false`) {
		t.Fatalf("debería estar sin conectar: %s", st.Body)
	}
	judith.Get("/tokens").AssertSee("Temporal · esperando conexión")

	mcpCall(t, judith, plain, "initialize", map[string]any{"protocolVersion": "2025-03-26"})
	st = judith.Get("/conectar/estado?id=" + itoa(id))
	if !strings.Contains(st.Body, `"connected":true`) {
		t.Fatalf("debería estar conectado: %s", st.Body)
	}
	judith.Get("/dashboard").AssertSee("Tu agente está conectado")

	// Un segundo temporal revoca el temporal sin usar anterior.
	resp2 := judith.Post("/conectar/token", url.Values{})
	var data2 map[string]any
	_ = json.Unmarshal([]byte(resp2.Body), &data2)
	plain2, _ := data2["token"].(string)
	judith.Post("/conectar/token", url.Values{})
	mcpCall(t, judith, plain2, "tools/list", map[string]any{}).AssertStatus(401)

	// Revocar todos desde Ajustes.
	judith.Post("/ajustes/tokens/revocar-todos", url.Values{}).AssertRedirect("/ajustes")
	mcpCall(t, judith, plain, "tools/list", map[string]any{}).AssertStatus(401)
}

func itoa(n int64) string { return strconv.FormatInt(n, 10) }
