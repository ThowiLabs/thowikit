package models

import (
	"context"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

// Account es el espacio de trabajo de un usuario: agrupa sus tokens MCP
// y su auditoría. Es el modelo mínimo que el panel y OAuth necesitan;
// los módulos que se construyan sobre la base pueden ampliarlo.
// Status es "active" o "suspended": una cuenta suspendida no entra al
// panel ni puede usar el MCP.
type Account struct {
	ID        int64     `json:"id"`
	UserID    int64     `json:"user_id"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// Suspended dice si la cuenta está suspendida.
func (a *Account) Suspended() bool { return a.Status == "suspended" }

// AccountForUser devuelve la cuenta del usuario, o nil si no tiene.
func AccountForUser(ctx context.Context, userID int64) *Account {
	acc, err := db.Table("accounts").WhereEq("user_id", userID).First[Account](ctx)
	if err != nil {
		return nil
	}
	return &acc
}

// EnsureAccount garantiza que el usuario tenga cuenta (la crea activa si
// falta). Todo usuario del panel y de OAuth pasa por aquí.
func EnsureAccount(ctx context.Context, user *User) *Account {
	if acc := AccountForUser(ctx, user.ID); acc != nil {
		return acc
	}
	acc := Account{UserID: user.ID, Status: "active"}
	if err := model.Create(ctx, &acc); err != nil {
		return nil
	}
	return &acc
}

// AllAccounts lista todas las cuentas (panel de administración).
func AllAccounts(ctx context.Context) ([]Account, error) {
	return db.Table("accounts").OrderByDesc("id").Get[Account](ctx)
}
