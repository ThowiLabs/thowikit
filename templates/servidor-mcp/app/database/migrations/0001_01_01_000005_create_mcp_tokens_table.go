package migrations

import (
	"context"

	"go.laravel.com/schema"
)

// mcp_tokens: tokens MCP a nivel cuenta. expires_at/first_used_at
// sostienen el token temporal de la conexión guiada y el acceso OAuth.
func createMcpTokensTable(ctx context.Context) error {
	return schema.Create(ctx, "mcp_tokens", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("account_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.String("token_hash").Unique()
		table.String("masked")
		table.Text("scopes")
		table.Timestamp("last_used_at").Nullable()
		table.DateTime("expires_at").Nullable()
		table.DateTime("first_used_at").Nullable()
		table.Timestamp("revoked_at").Nullable()
		table.Timestamps()
	})
}
