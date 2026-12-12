package handlers

import (
	"log/slog"
	"sync"

	"go.laravel.com/db"
	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/database/migrations"
)

// EnsureMigrations aplica las migraciones pendientes una vez por proceso,
// antes de atender la primera petición. Sin esto, desplegar un binario
// nuevo sin correr `migrate` a mano dejaba el panel en 500 (columnas
// ausentes). El Migrator usa el candado de la base: es seguro aunque
// dos procesos arranquen a la vez.
type EnsureMigrations struct{}

var (
	migrationsOnce sync.Once
	migrationsErr  error
)

func (EnsureMigrations) Handle(r *web.Request, next web.Next) *web.Response {
	migrationsOnce.Do(func() {
		conn := db.From(r)
		if conn == nil || conn.InTransaction() {
			// En pruebas la BD ya viene migrada y envuelta en transacción.
			return
		}
		ran, err := db.Migrator{DB: conn, Migrations: migrations.All}.Migrate(r)
		if err != nil {
			migrationsErr = err
			slog.ErrorContext(r, "migraciones al arrancar", "error", err)
			return
		}
		if ran > 0 {
			slog.InfoContext(r, "migraciones aplicadas al arrancar", "count", ran)
		}
	})
	if migrationsErr != nil {
		return web.Text("La base de datos se está actualizando. Inténtalo en unos minutos.").WithStatus(503)
	}
	return next(r)
}
