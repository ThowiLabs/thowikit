// Package deploy detecta el sistema de servicios del servidor y genera
// la configuración de despliegue de la base MCP (servicio systemd u
// OpenRC y temporizador de respaldos). El proxy inverso es genérico:
// cualquier proxy que pase Host y X-Forwarded-Proto sirve (ver
// INSTALACION.md); la base no genera configuración de proxy.
package deploy

import (
	"fmt"
	"os"
	"os/exec"
	"strings"
)

// Version es la versión de la base. Cada proyecto que la use como base
// la sube con sus propias entregas.
const Version = "1.0.0"

// BinaryName es el nombre del binario instalado (APP_BINARY del entorno
// o "mcpbase"). Al renombrar el proyecto se cambia aquí o por entorno.
func BinaryName() string {
	if v := strings.TrimSpace(os.Getenv("APP_BINARY")); v != "" {
		return v
	}
	return "mcpbase"
}

// ServiceName es el nombre del servicio (igual que el binario).
func ServiceName() string { return BinaryName() }

// DetectInit devuelve "systemd", "openrc" o "desconocido".
func DetectInit() string {
	if _, err := os.Stat("/run/systemd/system"); err == nil {
		return "systemd"
	}
	if _, err := exec.LookPath("systemctl"); err == nil {
		return "systemd"
	}
	if _, err := os.Stat("/sbin/openrc"); err == nil {
		return "openrc"
	}
	if _, err := exec.LookPath("rc-service"); err == nil {
		return "openrc"
	}
	return "desconocido"
}

// GenerateSystemdUnit genera el servicio systemd de la instalación.
func GenerateSystemdUnit(installDir, user, binary string, port int) string {
	return fmt.Sprintf(`[Unit]
Description=%s (servidor MCP)
After=network.target

[Service]
Type=simple
User=%s
Group=%s
WorkingDirectory=%s
ExecStart=%s/%s
Environment=SERVER_PORT=%d
Environment=GOMEMLIMIT=384MiB
Environment=GOMAXPROCS=1
Restart=on-failure
RestartSec=5
# Endurecimiento: el proceso solo escribe en storage/; sin privilegios,
# sin capacidades y sin acceso a hogares ajenos.
NoNewPrivileges=true
PrivateTmp=true
ProtectHome=true
ProtectSystem=strict
ReadWritePaths=%s/storage
CapabilityBoundingSet=
LockPersonality=true
ProtectKernelTunables=true
ProtectControlGroups=true
RestrictNamespaces=true
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
SystemCallArchitectures=native
UMask=0027

[Install]
WantedBy=multi-user.target
`, binary, user, user, installDir, installDir, binary, port, installDir)
}

// GenerateBackupUnits genera el servicio y temporizador de respaldos diarios.
func GenerateBackupUnits(installDir, user, binary string) (service, timer string) {
	service = fmt.Sprintf(`[Unit]
Description=Respaldo diario de %s
After=network.target

[Service]
Type=oneshot
User=%s
WorkingDirectory=%s
ExecStart=%s/%s backup
`, binary, user, installDir, installDir, binary)
	timer = fmt.Sprintf(`[Unit]
Description=Respaldo diario de %s (03:30)

[Timer]
OnCalendar=*-*-* 03:30:00
Persistent=true

[Install]
WantedBy=timers.target
`, binary)
	return service, timer
}

// GenerateOpenRC genera el script de servicio OpenRC de la instalación.
func GenerateOpenRC(installDir, user, binary string, port int) string {
	return fmt.Sprintf(`#!/sbin/openrc-run
# %s (servidor MCP)

name="%s"
description="%s (servidor MCP)"
command="%s/%s"
command_user="%s"
command_background=true
pidfile="/run/%s.pid"
directory="%s"
export SERVER_PORT=%d
export GOMEMLIMIT=384MiB
export GOMAXPROCS=1

depend() {
	need net
}
`, binary, binary, binary, installDir, binary, user, binary, installDir, port)
}

// UpdateInstructions describe el procedimiento de actualización y rollback.
func UpdateInstructions(binary string) string {
	return strings.TrimSpace(fmt.Sprintf(`
1. Compila el binario nuevo y verifica su sha256.
2. Conserva el binario anterior: cp %[1]s %[1]s.anterior
3. Instala el nuevo: install -m 755 %[1]s-nuevo %[1]s
4. Migra: ./%[1]s migrate --force
5. Reinicia: systemctl restart %[1]s (u OpenRC: rc-service %[1]s restart)
6. Verifica: curl -s https://<tu-dominio>/up
Rollback: restaura %[1]s.anterior, reinicia y verifica /up.
`, binary))
}
