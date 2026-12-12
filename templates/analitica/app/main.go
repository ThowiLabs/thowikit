package main

import (
	laravel "go.laravel.com"

	"github.com/ThowiLabs/thowikit/templates/analitica/app/bootstrap"
)

func main() {
	laravel.Run(bootstrap.Options())
}
