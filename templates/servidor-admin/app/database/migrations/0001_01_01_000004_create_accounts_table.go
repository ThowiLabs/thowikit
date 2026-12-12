package migrations

import (
	"context"

	"go.laravel.com/schema"
)

// accounts: espacio de trabajo mínimo por usuario (estado activo o
// suspendido). Los módulos pueden ampliar esta tabla con migraciones
// nuevas; la baseline no lleva planes, cuotas ni dominios.
func createAccountsTable(ctx context.Context) error {
	return schema.Create(ctx, "accounts", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.String("status").Default("active")
		table.Timestamps()
	})
}
