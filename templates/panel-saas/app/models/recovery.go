package models

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

// PasswordReset es un enlace único de recuperación de acceso que genera
// el administrador. Solo se guarda el hash del token; vence en 24 horas
// y se usa una sola vez.
type PasswordReset struct {
	ID        int64
	UserID    int64
	TokenHash string
	ExpiresAt time.Time
	UsedAt    *time.Time
	CreatedBy *int64
	CreatedAt time.Time
	UpdatedAt time.Time
}

func (PasswordReset) TableName() string { return "password_resets" }

func hashResetToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

// CreatePasswordReset crea el enlace y devuelve el token en claro (solo
// se muestra una vez). Invalida los enlaces anteriores sin usar.
func CreatePasswordReset(ctx context.Context, userID int64, createdBy *int64) (string, *PasswordReset, error) {
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return "", nil, err
	}
	token := hex.EncodeToString(raw)
	_, _ = db.Table("password_resets").WhereEq("user_id", userID).WhereNull("used_at").Update(ctx, db.Values{"used_at": time.Now()})
	reset := &PasswordReset{
		UserID:    userID,
		TokenHash: hashResetToken(token),
		ExpiresAt: time.Now().Add(24 * time.Hour),
		CreatedBy: createdBy,
	}
	if err := model.Create(ctx, reset); err != nil {
		return "", nil, err
	}
	return token, reset, nil
}

// FindPasswordReset devuelve el enlace vigente del token, o nil.
func FindPasswordReset(ctx context.Context, token string) *PasswordReset {
	if token == "" {
		return nil
	}
	rows, err := db.Table("password_resets").WhereEq("token_hash", hashResetToken(token)).Get[PasswordReset](ctx)
	if err != nil || len(rows) == 0 {
		return nil
	}
	reset := &rows[0]
	if reset.UsedAt != nil || time.Now().After(reset.ExpiresAt) {
		return nil
	}
	return reset
}

func (p *PasswordReset) MarkUsed(ctx context.Context) error {
	now := time.Now()
	p.UsedAt = &now
	_, err := db.Table("password_resets").WhereEq("id", p.ID).Update(ctx, db.Values{"used_at": now})
	return err
}

// InvalidateUserSessions cierra todas las sesiones del usuario.
func InvalidateUserSessions(ctx context.Context, userID int64) {
	_, _ = db.Table("sessions").WhereEq("user_id", userID).Delete(ctx)
}
