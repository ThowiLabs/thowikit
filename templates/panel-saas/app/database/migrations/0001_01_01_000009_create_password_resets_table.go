package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createPasswordResets(ctx context.Context) error {
	return schema.Create(ctx, "password_resets", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Constrained()
		table.String("token_hash").Unique()
		table.Timestamp("expires_at")
		table.Timestamp("used_at").Nullable()
		table.ForeignID("created_by").Nullable()
		table.Timestamps()
	})
}
