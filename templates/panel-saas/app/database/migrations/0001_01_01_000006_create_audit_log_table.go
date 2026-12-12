package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createAuditLogTable(ctx context.Context) error {
	return schema.Create(ctx, "audit_log", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("account_id").Constrained().CascadeOnDelete()
		table.Integer("token_id").Nullable()
		table.String("action")
		table.Text("detail").Nullable()
		table.Timestamps()
	})
}
