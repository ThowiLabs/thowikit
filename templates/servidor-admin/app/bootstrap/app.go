package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/db/sqlite"
	"go.laravel.com/middleware"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/commands"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/database/migrations"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/database/schema"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/database/seeders"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/handlers"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/jobs"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/listeners"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/resources"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/routes"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/services"
)

func Options() laravel.Options {
	return laravel.Options{
		Routes: laravel.Routes{
			Web:      routes.Web,
			API:      routes.API,
			Channels: routes.Channels,
			Health:   "/up",
		},
		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Proxies = []string{"127.0.0.1/32", "::1/128"}
			m.Web.Append(handlers.EnsureMigrations{})
			m.Web.Append(auth.Session[models.User]{})
			m.Replace(middleware.ValidateCSRFToken{Except: []string{"mcp", "pow/verify", "oauth/register", "oauth/token"}})
			m.Replace(middleware.TrustHosts{Hosts: []string{"*"}})
			m.Web.Append(handlers.TrustAppHosts{})

		},
		Views: resources.Views,

		Drivers:    []db.Driver{sqlite.Driver},
		Migrations: migrations.All,
		Schema:     schema.Dumps,
		Seeders:    seeders.All,

		Commands:  commands.All,
		Schedule:  commands.Schedule,
		Listeners: listeners.All,
		Jobs:      jobs.All,

		Services: laravel.BuildServices(services.New),
	}
}
