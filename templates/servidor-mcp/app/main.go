package main

import (
	laravel "go.laravel.com"

	"github.com/ThowiLabs/thowikit/templates/servidor-mcp/app/bootstrap"
)

func main() {
	laravel.Run(bootstrap.Options())
}
