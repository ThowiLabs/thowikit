package routes

import (
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-mcp/app/models"
)

func Channels(channel *routing.Channels) {
	channel.Private("example-channel", func(_ *web.Request, _ *models.User) (bool, error) {
		return true, nil
	})
}
