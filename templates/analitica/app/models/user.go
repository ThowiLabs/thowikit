package models

import (
	"strings"
	"time"
)

// User es la persona que entra al panel. Role es "admin" o "account".
type User struct {
	ID              int64      `json:"id"`
	Name            string     `json:"name"`
	Email           string     `json:"email"`
	EmailVerifiedAt *time.Time `json:"email_verified_at"`
	Password        string     `json:"password"`
	Role            string     `json:"role"`
	Bio             *string    `json:"bio"`
	Timezone        string     `json:"timezone"`
	RememberToken   *string    `json:"remember_token"`
	TotpSecret      *string    `json:"totp_secret"`
	TotpEnabled     bool       `json:"totp_enabled"`
	NotifyTokens    bool       `json:"notify_tokens"`
	CreatedAt       time.Time  `json:"created_at"`
	UpdatedAt       time.Time  `json:"updated_at"`
}

// IsAdmin dice si el usuario es administrador de la plataforma.
func (u *User) IsAdmin() bool { return u.Role == "admin" }

// HasTotpSecret dice si ya existe una clave TOTP (aunque esté desactivada).
func (u *User) HasTotpSecret() bool {
	return u.TotpSecret != nil && *u.TotpSecret != ""
}

// Initials devuelve las iniciales para el avatar del panel.
func (u *User) Initials() string {
	parts := strings.Fields(u.Name)
	if len(parts) == 0 {
		return "?"
	}
	out := string([]rune(parts[0])[0])
	if len(parts) > 1 {
		out += string([]rune(parts[1])[0])
	}
	return strings.ToUpper(out)
}
