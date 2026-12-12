package migrations

import (
	"context"

	"go.laravel.com/schema"
	"go.laravel.com/session"
)

// Baseline de la base MCP: usuarios con rol, perfil, verificación en dos
// pasos (TOTP) y preferencia de avisos de tokens. Incluye la tabla de
// sesiones del framework.
func createUsersTable(ctx context.Context) error {
	err := schema.Create(ctx, "users", func(table *schema.Blueprint) {
		table.ID()
		table.String("name")
		table.String("email").Unique()
		table.Timestamp("email_verified_at").Nullable()
		table.String("password")
		table.String("role").Default("account")
		table.Text("bio").Nullable()
		table.String("timezone").Default("America/Mexico_City")
		table.RememberToken()
		table.String("totp_secret").Nullable()
		table.Boolean("totp_enabled").Default(false)
		table.Boolean("notify_tokens").Default(false)
		table.Timestamps()
	})
	if err != nil {
		return err
	}
	return session.CreateTable(ctx)
}
