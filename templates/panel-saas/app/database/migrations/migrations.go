package migrations

import "go.laravel.com/db"

// All es la baseline de la base MCP (P2): solo las tablas del núcleo.
// Las migraciones nuevas de cada proyecto se agregan al final de esta
// lista con su propio archivo; nunca se edita una ya aplicada.
var All = []db.Migration{
	{Name: "0001_01_01_000000_create_users_table", Run: createUsersTable},
	{Name: "0001_01_01_000001_create_cache_table", Run: createCacheTable},
	{Name: "0001_01_01_000002_create_jobs_table", Run: createJobsTable},
	{Name: "0001_01_01_000003_create_settings_table", Run: createSettingsTable},
	{Name: "0001_01_01_000004_create_accounts_table", Run: createAccountsTable},
	{Name: "0001_01_01_000005_create_mcp_tokens_table", Run: createMcpTokensTable},
	{Name: "0001_01_01_000006_create_audit_log_table", Run: createAuditLogTable},
	{Name: "0001_01_01_000007_create_admin_tokens_table", Run: createAdminTokensTable},
	{Name: "0001_01_01_000008_create_oauth_tables", Run: createOAuthTables},
	{Name: "0001_01_01_000009_create_password_resets_table", Run: createPasswordResets},
}
