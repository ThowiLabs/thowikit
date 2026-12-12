package serveradmin

import (
	"context"
	"os/exec"
	"strings"
	"time"
)

// LiveCommand es un comando fijo de diagnóstico para la salida en vivo.
// La lista es cerrada a propósito: nada de lo que pida el cliente se
// ejecuta; solo estos comandos, sin shell, con timeout.
type LiveCommand struct {
	Label string
	Name  string
	Args  []string
	Lines int // máximo de líneas de salida (0 = todas)
}

// LiveCommands devuelve la rotación de diagnóstico del monitor.
func LiveCommands(diskPath string) []LiveCommand {
	if diskPath == "" {
		diskPath = "/"
	}
	// Solo coreutils + /proc: funciona igual en un servidor mínimo
	// sin procps/iproute (uptime, free, ps, ss pueden no existir).
	return []LiveCommand{
		{Label: "date", Name: "date"},
		{Label: "uname -a", Name: "uname", Args: []string{"-a"}},
		{Label: "cat /proc/loadavg", Name: "cat", Args: []string{"/proc/loadavg"}},
		{Label: "head -6 /proc/meminfo", Name: "head", Args: []string{"-6", "/proc/meminfo"}},
		{Label: "df -h " + diskPath, Name: "df", Args: []string{"-h", diskPath}},
		{Label: "cat /proc/net/dev", Name: "cat", Args: []string{"/proc/net/dev"}, Lines: 12},
	}
}

// Run ejecuta el comando con timeout y entorno mínimo, y devuelve su
// salida real (stdout+stderr recortada). Nunca pasa por un shell.
func (c LiveCommand) Run(ctx context.Context) string {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, c.Name, c.Args...)
	cmd.Env = []string{"PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin", "LANG=C.UTF-8"}
	out, err := cmd.CombinedOutput()
	text := strings.TrimRight(string(out), "\n")
	if err != nil && text == "" {
		text = "(" + c.Name + ": " + err.Error() + ")"
	}
	if c.Lines > 0 {
		lines := strings.Split(text, "\n")
		if len(lines) > c.Lines {
			lines = lines[:c.Lines]
			text = strings.Join(lines, "\n")
		}
	}
	if len(text) > 8192 {
		text = text[:8192]
	}
	return text
}
