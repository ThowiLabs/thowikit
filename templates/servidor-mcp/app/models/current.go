package models

import (
	"context"

	"go.laravel.com/auth"
)

// CurrentUser devuelve el usuario con sesión iniciada, o nil.
func CurrentUser(ctx context.Context) *User {
	return auth.User[User](ctx)
}
