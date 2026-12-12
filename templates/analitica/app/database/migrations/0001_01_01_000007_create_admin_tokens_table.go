package migrations

import (
	"context"

	"go.laravel.com/schema"
)

// Tokens de administración: permiten a un agente administrar la
// plataforma por MCP (cuentas y sistema) con su propio catálogo.
func createAdminTokensTable(ctx context.Context) error {
	if err := schema.Create(ctx, "admin_tokens", func(table *schema.Blueprint) {
		table.ID()
		table.String("name")
		table.String("token_hash")
		table.Text("scopes")
		table.DateTime("last_used_at").Nullable()
		table.DateTime("revoked_at").Nullable()
		table.Timestamps()
	}); err != nil {
		return err
	}
	return schema.Create(ctx, "admin_audit", func(table *schema.Blueprint) {
		table.ID()
		table.Integer("admin_token_id").Nullable()
		table.String("action")
		table.Text("detail").Nullable()
		table.Timestamps()
	})
}
