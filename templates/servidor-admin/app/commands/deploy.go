package commands

import (
	"context"
	"fmt"
	"os"
	"strconv"
	"strings"

	laravel "go.laravel.com"
	"go.laravel.com/console"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/backup"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/deploy"
)

func storageDir() string {
	if d := os.Getenv("STORAGE_DIR"); d != "" {
		return d
	}
	return "storage"
}

// Backup crea un respaldo de la base de datos y poda los viejos.
type Backup struct{}

func (*Backup) Name() string        { return "backup" }
func (*Backup) Description() string { return "Crea un respaldo de la base de datos" }

func (*Backup) Run(ctx context.Context, c *console.Console) error {
	info, err := backup.Create(storageDir())
	if err != nil {
		return err
	}
	c.Line(fmt.Sprintf("Respaldo creado: %s (%d bytes)", info.Name, info.Size))
	return nil
}

// Restore restaura un respaldo (el servicio debe reiniciarse después).
type Restore struct{}

func (*Restore) Name() string        { return "restore" }
func (*Restore) Description() string { return "Restaura un respaldo: " + deploy.BinaryName() + " restore <archivo.tar.gz>" }
func (*Restore) Arguments() []laravel.Argument {
	return []laravel.Argument{{Name: "ARCHIVO", Description: "Respaldo .tar.gz a restaurar", Required: true}}
}

func (*Restore) Run(ctx context.Context, c *console.Console) error {
	args := c.Args
	if len(args) == 0 {
		return fmt.Errorf("uso: %s restore <archivo.tar.gz>", deploy.BinaryName())
	}
	if err := backup.Restore(storageDir(), args[0]); err != nil {
		return err
	}
	c.Line("Respaldo restaurado. Reinicia el servicio.")
	return nil
}

// DeployUnit imprime el servicio (systemd u OpenRC) y el temporizador de
// respaldos. La instalación se ajusta con INSTALL_DIR, APP_USER,
// APP_BINARY y SERVER_PORT del entorno.
type DeployUnit struct{}

func (*DeployUnit) Name() string { return "deploy:unit" }
func (*DeployUnit) Description() string {
	return "Imprime el servicio systemd/OpenRC y el temporizador de respaldos"
}

func (*DeployUnit) Run(ctx context.Context, c *console.Console) error {
	dir := envOr("INSTALL_DIR", "/opt/mcpbase")
	user := envOr("APP_USER", "mcpbase")
	binary := deploy.BinaryName()
	port := 8090
	if v, err := strconv.Atoi(os.Getenv("SERVER_PORT")); err == nil && v > 0 {
		port = v
	}
	if deploy.DetectInit() == "openrc" {
		c.Line("# /etc/init.d/" + binary)
		c.Line(deploy.GenerateOpenRC(dir, user, binary, port))
		return nil
	}
	c.Line("# /etc/systemd/system/" + binary + ".service")
	c.Line(deploy.GenerateSystemdUnit(dir, user, binary, port))
	service, timer := deploy.GenerateBackupUnits(dir, user, binary)
	c.Line("# /etc/systemd/system/" + binary + "-backup.service")
	c.Line(service)
	c.Line("# /etc/systemd/system/" + binary + "-backup.timer")
	c.Line(timer)
	return nil
}

func envOr(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}
