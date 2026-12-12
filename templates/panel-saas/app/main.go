package main

import (
	laravel "go.laravel.com"

	"github.com/ThowiLabs/thowikit/templates/panel-saas/app/bootstrap"
)

func main() {
	laravel.Run(bootstrap.Options())
}
