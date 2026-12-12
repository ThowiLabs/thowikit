package migrations

import (
	"context"

	"go.laravel.com/schema"
)

// Servidor de autorización OAuth 2.1 para conectar clientes MCP
// (ChatGPT, Muse…) con inicio de sesión y consentimiento, sin pegar
// tokens. Los accesos son tokens MCP de cuenta.
func createOAuthTables(ctx context.Context) error {
	if err := schema.Create(ctx, "oauth_clients", func(table *schema.Blueprint) {
		table.ID()
		table.String("client_id").Unique()
		table.String("client_name").Default("")
		table.Text("redirect_uris")
		table.Timestamps()
	}); err != nil {
		return err
	}
	if err := schema.Create(ctx, "oauth_codes", func(table *schema.Blueprint) {
		table.ID()
		table.String("code_hash").Unique()
		table.String("client_id")
		table.BigInteger("user_id")
		table.Text("scopes")
		table.Text("redirect_uri")
		table.String("code_challenge")
		table.DateTime("expires_at")
		table.DateTime("used_at").Nullable()
		table.Timestamps()
	}); err != nil {
		return err
	}
	return schema.Create(ctx, "oauth_refresh_tokens", func(table *schema.Blueprint) {
		table.ID()
		table.String("token_hash").Unique()
		table.BigInteger("mcp_token_id")
		table.String("client_id")
		table.DateTime("expires_at")
		table.DateTime("revoked_at").Nullable()
		table.Timestamps()
	})
}
