package handlers

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"html/template"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/skip2/go-qrcode"
	"go.laravel.com/db"
	"go.laravel.com/web"

	kittemplates "github.com/ThowiLabs/thowikit/templates"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/backup"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/deploy"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/panel"
)

// renderPage dibuja una página del panel con datos reales de la BD.
func renderPage(r *web.Request, key string, mutate func(*panel.PageData)) *web.Response {
	p := panel.Pages[key]
	d := panel.SampleData(p)
	d.Year = time.Now().Year()
	d.AppName = models.AppName(r)
	d.MCPURL = models.AppURL(r, "/mcp")
	d.DiscoveryURL = models.AppURL(r, "/.well-known/oauth-protected-resource")
	d.AssetVersion = assetVersion()
	if r.HasSession() {
		d.CSRFToken = r.Session().Token()
	}
	if u := models.CurrentUser(r); u != nil {
		d.IsAdmin = u.IsAdmin()
		d.User = panelUser(r, u)
		if key == "dashboard" {
			d.Heading = "Hola, " + firstName(u.Name)
		}
	}
	enrich(r, key, &d)
	if mutate != nil {
		mutate(&d)
	}
	// Patrón Post/Redirect/Get: tras un POST se redirige a la página para
	// que recargar nunca reenvíe el formulario. Los avisos y valores de un
	// solo uso viajan en una cookie flash.
	if r.Method == http.MethodPost {
		if path, ok := pagePaths[key]; ok {
			return web.Redirect(path).WithHeader("Set-Cookie", flashCookie(r, extractFlash(&d)).String())
		}
	}
	clearFlash := false
	if f, ok := readFlash(r); ok {
		applyFlash(r, &d, f)
		clearFlash = true
	}
	html, err := panel.Render(p, d)
	if err != nil {
		return web.Fail(err)
	}
	resp := web.HTML(html)
	if clearFlash {
		resp = resp.WithHeader("Set-Cookie", (&http.Cookie{Name: flashCookieName, Value: "", Path: "/", MaxAge: -1, HttpOnly: true, SameSite: http.SameSiteLaxMode}).String())
	}
	return resp
}

// totpQRDataURI genera el QR (PNG en base64) del enlace otpauth para
// escanearlo con la app autenticadora.
func totpQRDataURI(otpauth string) template.URL {
	if otpauth == "" {
		return ""
	}
	png, err := qrcode.Encode(otpauth, qrcode.Medium, 240)
	if err != nil {
		return ""
	}
	// template.URL: html/template filtra los data: URI de un string normal.
	return template.URL("data:image/png;base64," + base64.StdEncoding.EncodeToString(png))
}

// pagePaths mapea cada página del panel a su ruta GET para redirigir tras POST.
var pagePaths = map[string]string{
	"dashboard": "/dashboard", "conectar": "/conectar", "tokens": "/tokens",
	"ajustes": "/ajustes", "perfil": "/perfil",
	"admin": "/admin", "admin-cuentas": "/admin/cuentas",
	"admin-tokens": "/admin/tokens", "admin-sistema": "/admin/sistema",
}

const flashCookieName = "app_flash"

type flashData struct {
	Notice        string `json:"n,omitempty"`
	Error         string `json:"e,omitempty"`
	NewToken      string `json:"nt,omitempty"`
	NewAdminToken string `json:"na,omitempty"`
	TotpSecret    string `json:"ts,omitempty"`
	TotpURL       string `json:"tu,omitempty"`
	RecoveryLink  string `json:"rl,omitempty"`
}

func extractFlash(d *panel.PageData) flashData {
	return flashData{
		Notice: d.Notice, Error: d.Error,
		NewToken: d.NewToken, NewAdminToken: d.NewAdminToken,
		TotpSecret: d.TotpSecret, TotpURL: d.TotpURL, RecoveryLink: d.RecoveryLink,
	}
}

func flashCookie(r *web.Request, f flashData) *http.Cookie {
	raw, _ := json.Marshal(f)
	payload := base64.RawURLEncoding.EncodeToString(raw)
	return &http.Cookie{
		Name: flashCookieName, Value: payload + "." + signValue(r, payload), Path: "/",
		MaxAge: 300, HttpOnly: true, SameSite: http.SameSiteLaxMode,
		Secure: r.Header.Get("X-Forwarded-Proto") == "https" || r.TLS != nil,
	}
}

func readFlash(r *web.Request) (flashData, bool) {
	for _, part := range strings.Split(r.Header.Get("Cookie"), ";") {
		part = strings.TrimSpace(part)
		if strings.HasPrefix(part, flashCookieName+"=") {
			value := strings.TrimPrefix(part, flashCookieName+"=")
			payload, sig, ok := strings.Cut(value, ".")
			if !ok || !hmac.Equal([]byte(signValue(r, payload)), []byte(sig)) {
				return flashData{}, false
			}
			raw, err := base64.RawURLEncoding.DecodeString(payload)
			if err != nil {
				return flashData{}, false
			}
			var f flashData
			if json.Unmarshal(raw, &f) != nil {
				return flashData{}, false
			}
			return f, true
		}
	}
	return flashData{}, false
}

func applyFlash(r *web.Request, d *panel.PageData, f flashData) {
	if f.Notice != "" {
		d.Notice = f.Notice
	}
	if f.Error != "" {
		d.Error = f.Error
	}
	if f.NewToken != "" {
		d.NewToken = f.NewToken
	}
	if f.NewAdminToken != "" {
		d.NewAdminToken = f.NewAdminToken
	}
	if f.TotpSecret != "" {
		d.TotpSecret = f.TotpSecret
		d.TotpURL = f.TotpURL
		d.TotpQR = totpQRDataURI(f.TotpURL)
	}
	if f.RecoveryLink != "" {
		d.RecoveryLink = f.RecoveryLink
	}
}

// enrich rellena la página con los datos reales del núcleo según la clave.
func enrich(r *web.Request, key string, d *panel.PageData) {
	user := models.CurrentUser(r)
	if user == nil {
		if key == "guia" {
			d.Tools = toolViews()
			d.AdminTools = adminToolViews()
		}
		return
	}
	account := models.EnsureAccount(r, user)
	if account == nil {
		return
	}
	if strings.HasPrefix(key, "admin") {
		d.IsAdminArea = true
		enrichAdmin(r, key, d)
		return
	}
	tokens, _ := models.TokensOfAccount(r, account.ID)
	d.Connected = hasConnectedToken(tokens)
	enrichNotifications(account, tokens, d)
	switch key {
	case "dashboard":
		enrichDashboard(r, account, user, tokens, d)
	case "tokens":
		d.Tokens = tokenViews(tokens)
		d.TokenScopes = scopeOptions(models.McpScopes)
	case "conectar":
		// La pantalla guiada solo necesita la URL MCP y si ya hay conexión.
	case "ajustes":
		d.Tokens = tokenViews(tokens)
		d.Tools = toolViews()
	case "guia":
		d.Tools = toolViews()
		d.AdminTools = adminToolViews()
	case "perfil":
		// panelUser ya trae los datos del perfil.
	case "plantillas":
		d.KitTemplates = kittemplates.All()
		d.KitComponents = kittemplates.Components()
	case "componentes":
		d.KitComponents = kittemplates.Components()
		d.KitTemplates = kittemplates.All()
	}
}

func hasConnectedToken(tokens []models.McpToken) bool {
	for _, t := range tokens {
		if t.RevokedAt == nil && t.FirstUsedAt != nil {
			return true
		}
	}
	return false
}

func activeTokens(tokens []models.McpToken) int {
	n := 0
	for _, t := range tokens {
		if t.RevokedAt == nil && !t.ExpiredUnused(time.Now()) {
			n++
		}
	}
	return n
}

func enrichDashboard(r *web.Request, account *models.Account, user *models.User, tokens []models.McpToken, d *panel.PageData) {
	week := time.Now().AddDate(0, 0, -7)
	recent := models.RecentAudit(r, account.ID, 50)
	weekCount := 0
	for _, row := range recent {
		if row.CreatedAt.After(week) {
			weekCount++
		}
	}
	last := "Sin accesos todavía"
	for _, t := range tokens {
		if t.LastUsedAt != nil {
			last = relativeTime(*t.LastUsedAt)
			break
		}
	}
	totp := "Inactiva"
	if user.TotpEnabled {
		totp = "Activa"
	}
	d.KPIs = []panel.KPI{
		{Label: "Tokens MCP activos", Value: strconv.Itoa(activeTokens(tokens)), Icon: "bi-key", Accent: "primary"},
		{Label: "Acciones MCP · 7 días", Value: strconv.Itoa(weekCount), Icon: "bi-activity", Accent: "success"},
		{Label: "Último acceso MCP", Value: last, Icon: "bi-clock-history", Accent: "info"},
		{Label: "Verificación en dos pasos", Value: totp, Icon: "bi-shield-lock", Accent: "warning"},
	}
	d.Activity = activityViews(recent, 8)
}

func enrichNotifications(account *models.Account, tokens []models.McpToken, d *panel.PageData) {
	user := d.User
	if user.NotifyTokens && activeTokens(tokens) > 0 {
		d.Notifications = append(d.Notifications, panel.Notification{
			Icon: "bi-key", Text: "Tienes tokens MCP activos: revísalos de vez en cuando.", Href: "/tokens",
		})
	}
	if account.Suspended() {
		d.Notifications = append(d.Notifications, panel.Notification{
			Icon: "bi-pause-circle", Text: "Tu cuenta está suspendida.", Href: "/perfil",
		})
	}
}

func tokenViews(tokens []models.McpToken) []panel.Token {
	out := make([]panel.Token, 0, len(tokens))
	now := time.Now()
	for _, t := range tokens {
		status, class := "Activo", "success"
		switch {
		case t.RevokedAt != nil:
			status, class = "Revocado", "secondary"
		case t.ExpiredUnused(now):
			status, class = "Expirado sin uso", "danger"
		case t.ExpiresAt != nil && t.FirstUsedAt == nil:
			status, class = "Temporal · esperando conexión", "warning"
		case t.ExpiresAt != nil && now.After(*t.ExpiresAt):
			status, class = "Acceso vencido", "secondary"
		}
		last := "Nunca"
		if t.LastUsedAt != nil {
			last = relativeTime(*t.LastUsedAt)
		}
		out = append(out, panel.Token{
			ID: t.ID, Name: t.Name, Masked: t.Masked, Scopes: t.ScopeList(),
			Created: t.CreatedAt.Format("02 Jan 2006"), LastUsed: last,
			Status: status, StatusClass: class,
		})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].ID > out[j].ID })
	return out
}

func scopeOptions(scopes []string) []panel.ScopeOption {
	out := make([]panel.ScopeOption, 0, len(scopes))
	for _, s := range scopes {
		label := models.ScopeLabels[s]
		if label == "" {
			label = s
		}
		out = append(out, panel.ScopeOption{Value: s, Label: label, Checked: true})
	}
	return out
}

func toolViews() []panel.ToolView {
	out := []panel.ToolView{}
	for _, t := range mcpTools() {
		out = append(out, panel.ToolView{Name: t.Name, Description: t.Description, Scope: t.Scope})
	}
	return out
}

func adminToolViews() []panel.ToolView {
	out := []panel.ToolView{}
	for _, t := range mcpAdminTools() {
		out = append(out, panel.ToolView{Name: t.Name, Description: t.Description, Scope: t.Scope})
	}
	return out
}

// ---------- Administración ----------

func enrichAdmin(r *web.Request, key string, d *panel.PageData) {
	switch key {
	case "admin":
		enrichAdminDashboard(r, d)
	case "admin-cuentas":
		d.Accounts = accountViews(r)
	case "admin-sistema":
		enrichSystem(r, d)
	case "admin-tokens":
		enrichAdminTokens(r, d)
	}
}

func accountViews(r *web.Request) []panel.Account {
	accounts, err := models.AllAccounts(r)
	if err != nil {
		return nil
	}
	out := make([]panel.Account, 0, len(accounts))
	for _, a := range accounts {
		u, err := models.UserByID(r, a.UserID)
		if err != nil {
			continue
		}
		tokens, _ := models.TokensOfAccount(r, a.ID)
		status, class := "Activa", "success"
		if a.Suspended() {
			status, class = "Suspendida", "danger"
		}
		out = append(out, panel.Account{
			ID: a.ID, Name: u.Name, Email: u.Email, Status: status, StatusClass: class,
			Joined: u.CreatedAt.Format("02 Jan 2006"), Tokens: activeTokens(tokens),
			TotpEnabled: u.TotpEnabled, IsAdmin: u.IsAdmin(),
		})
	}
	return out
}

func enrichAdminDashboard(r *web.Request, d *panel.PageData) {
	accounts, _ := models.AllAccounts(r)
	totalTokens := 0
	for _, a := range accounts {
		tokens, _ := models.TokensOfAccount(r, a.ID)
		totalTokens += activeTokens(tokens)
	}
	recent := models.RecentAuditAll(r, 50)
	week := time.Now().AddDate(0, 0, -7)
	weekCount := 0
	for _, row := range recent {
		if row.CreatedAt.After(week) {
			weekCount++
		}
	}
	d.AdminKPIs = []panel.KPI{
		{Label: "Cuentas", Value: strconv.Itoa(len(accounts)), Icon: "bi-people", Accent: "primary"},
		{Label: "Tokens MCP activos", Value: strconv.Itoa(totalTokens), Icon: "bi-key", Accent: "success"},
		{Label: "Acciones MCP · 7 días", Value: strconv.Itoa(weekCount), Icon: "bi-activity", Accent: "info"},
		{Label: "Versión", Value: deploy.Version, Icon: "bi-box", Accent: "warning"},
	}
	d.Activity = activityViews(recent, 8)
	d.AdminActivity = adminActivityViews(models.RecentAdminAudit(r, 8))
}

func enrichSystem(r *web.Request, d *panel.PageData) {
	accounts, _ := models.AllAccounts(r)
	totalTokens := 0
	for _, a := range accounts {
		tokens, _ := models.TokensOfAccount(r, a.ID)
		totalTokens += activeTokens(tokens)
	}
	backups := backup.List(storageDir())
	views := make([]panel.BackupView, 0, len(backups))
	for _, b := range backups {
		views = append(views, panel.BackupView{Name: b.Name, Size: formatBytes(b.Size), Date: b.Date.Format("02 Jan 2006 15:04")})
	}
	backupLabel := "Sin respaldos todavía"
	if len(backups) > 0 {
		backupLabel = fmt.Sprintf("%d respaldo(s) · último %s", len(backups), relativeTime(backups[0].Date))
	}
	setup := "Admin creado · /setup deshabilitado"
	if !adminExists(r) {
		setup = "Pendiente: crea el administrador en /setup"
	}
	d.System = panel.SystemInfo{
		AppName: models.AppName(r), Version: deploy.Version,
		Init: deploy.DetectInit(), Service: deploy.ServiceName(),
		SetupStatus: setup, RateLimitN: maxAttempts(r),
		RateLimit: fmt.Sprintf("%d intentos/hora por IP", maxAttempts(r)),
		Backup:    backupLabel, Backups: views,
		Accounts: len(accounts), Tokens: totalTokens,
	}
}

func enrichAdminTokens(r *web.Request, d *panel.PageData) {
	tokens, err := models.AllAdminTokens(r)
	if err == nil {
		now := time.Now()
		_ = now
		for _, t := range tokens {
			status, class := "Activo", "success"
			if t.RevokedAt != nil {
				status, class = "Revocado", "secondary"
			}
			last := "Nunca"
			if t.LastUsedAt != nil {
				last = relativeTime(*t.LastUsedAt)
			}
			d.AdminTokens = append(d.AdminTokens, panel.Token{
				ID: t.ID, Name: t.Name, Masked: "msa_…", Scopes: t.ScopeList(),
				Created: t.CreatedAt.Format("02 Jan 2006"), LastUsed: last,
				Status: status, StatusClass: class,
			})
		}
	}
	for _, s := range models.AdminScopes {
		label := "Solo lectura"
		if s == "admin.write" {
			label = "Lectura y escritura"
		}
		d.TokenScopes = append(d.TokenScopes, panel.ScopeOption{Value: s, Label: label, Checked: true})
	}
	d.AdminActivity = adminActivityViews(models.RecentAdminAudit(r, 10))
}

func adminActivityViews(rows []models.AdminAuditEntry) []panel.Activity {
	out := make([]panel.Activity, 0, len(rows))
	for _, row := range rows {
		text := row.Action
		if row.Detail != nil && *row.Detail != "" {
			text += " · " + *row.Detail
		}
		out = append(out, panel.Activity{Icon: "bi-shield-lock", Text: text, Time: relativeTime(row.CreatedAt), Accent: "primary"})
	}
	return out
}

// ---------- Utilidades de presentación ----------

func activityViews(rows []models.AuditLog, limit int) []panel.Activity {
	out := []panel.Activity{}
	for _, row := range rows {
		if len(out) >= limit {
			break
		}
		out = append(out, activityView(row))
	}
	return out
}

func activityView(row models.AuditLog) panel.Activity {
	icon, accent := "bi-activity", "primary"
	switch {
	case strings.HasPrefix(row.Action, "mcp."):
		icon, accent = "bi-plug", "success"
	case strings.HasPrefix(row.Action, "token."):
		icon, accent = "bi-key", "warning"
	case strings.HasPrefix(row.Action, "account."):
		icon, accent = "bi-person", "info"
	case strings.HasPrefix(row.Action, "oauth."):
		icon, accent = "bi-link-45deg", "info"
	}
	text := row.Action
	if row.Detail != nil && *row.Detail != "" {
		text += " · " + *row.Detail
	}
	return panel.Activity{Icon: icon, Text: text, Time: relativeTime(row.CreatedAt), Accent: accent}
}

func relativeTime(t time.Time) string {
	d := time.Since(t)
	switch {
	case d < time.Minute:
		return "ahora mismo"
	case d < time.Hour:
		return fmt.Sprintf("hace %d min", int(d.Minutes()))
	case d < 24*time.Hour:
		return fmt.Sprintf("hace %d h", int(d.Hours()))
	case d < 30*24*time.Hour:
		return fmt.Sprintf("hace %d días", int(d.Hours()/24))
	default:
		return t.Format("02 Jan 2006")
	}
}

func panelUser(r *web.Request, u *models.User) panel.User {
	bio := ""
	if u.Bio != nil {
		bio = *u.Bio
	}
	tz := u.Timezone
	if tz == "" {
		tz = "America/Mexico_City"
	}
	return panel.User{
		Name: u.Name, Email: u.Email, Initials: u.Initials(),
		MemberSince: u.CreatedAt.Format("Jan 2006"), Bio: bio, Timezone: tz,
		TotpEnabled: u.TotpEnabled, TotpHasSecret: u.HasTotpSecret(),
		NotifyTokens: u.NotifyTokens, IsAdmin: u.IsAdmin(),
	}
}

func firstName(name string) string {
	parts := strings.Fields(name)
	if len(parts) == 0 {
		return name
	}
	return parts[0]
}

func formatBytes(n int64) string {
	switch {
	case n < 1024:
		return fmt.Sprintf("%d B", n)
	case n < 1024*1024:
		return fmt.Sprintf("%.1f KB", float64(n)/1024)
	case n < 1024*1024*1024:
		return fmt.Sprintf("%.1f MB", float64(n)/(1024*1024))
	default:
		return fmt.Sprintf("%.2f GB", float64(n)/(1024*1024*1024))
	}
}

// storageDir es la carpeta de datos (SQLite y respaldos): STORAGE_DIR
// del .env o "storage" junto al binario.
func storageDir() string {
	if v := strings.TrimSpace(os.Getenv("STORAGE_DIR")); v != "" {
		return v
	}
	return "storage"
}

func serverPort() int {
	if v, err := strconv.Atoi(os.Getenv("SERVER_PORT")); err == nil && v > 0 {
		return v
	}
	return 8090
}

// assetVersion firma los assets del panel con un hash de su contenido
// para que ningún proxy sirva una copia vieja tras desplegar.
func assetVersion() string {
	h := sha256.New()
	for _, path := range []string{"public/assets/css/base.css", "public/assets/js/base.js"} {
		if raw, err := os.ReadFile(path); err == nil {
			h.Write(raw)
		}
	}
	return hex.EncodeToString(h.Sum(nil))[:10]
}

// Page devuelve el handler que dibuja una página del panel.
func Page(key string) func(*web.Request) *web.Response {
	return func(r *web.Request) *web.Response {
		return renderPage(r, key, nil)
	}
}

// AdminPage dibuja una página de administración (solo administradores).
func AdminPage(key string) func(*web.Request) *web.Response {
	return AdminOnly(Page(key))
}

// AdminOnly envuelve un handler para exigir rol administrador.
func AdminOnly(h func(*web.Request) *web.Response) func(*web.Request) *web.Response {
	return func(r *web.Request) *web.Response {
		u := models.CurrentUser(r)
		if u == nil {
			return web.Redirect("/login")
		}
		if !u.IsAdmin() {
			return web.Abort(403)
		}
		return h(r)
	}
}

// countAccounts cuenta las cuentas registradas.
func countAccounts(r *web.Request) int {
	n, err := db.Table("accounts").Count(r)
	if err != nil {
		return 0
	}
	return int(n)
}
