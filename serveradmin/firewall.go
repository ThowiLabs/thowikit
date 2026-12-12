package serveradmin

import (
	"context"
	"fmt"
	"net"
	"os/exec"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Firewall gestiona reglas de puertos de entrada con el backend que
// exista en la máquina: ufw, nftables o iptables (en ese orden).
// Sin shell: argumentos fijos y validados; el cliente nunca aporta
// texto que se ejecute. Requiere privilegios (root/CAP_NET_ADMIN);
// sin ellos, las operaciones devuelven el error real del sistema.
type Firewall struct {
	Backend string // ufw | nft | iptables | "" (ninguno instalado)
}

type FirewallRule struct {
	ID      string `json:"id"`
	Action  string `json:"action"` // allow | deny
	Proto   string `json:"proto"`  // tcp | udp | any
	Port    string `json:"port"`   // 8080 o 8000:8010
	Source  string `json:"source"` // IP/CIDR o "" (cualquiera)
	Comment string `json:"comment"`
	Raw     string `json:"raw"`
}

type FirewallStatus struct {
	Backend string         `json:"backend"`
	Active  bool           `json:"active"`
	Policy  string         `json:"policy"`
	Rules   []FirewallRule `json:"rules"`
	Error   string         `json:"error,omitempty"`
}

func NewFirewall() *Firewall {
	for _, b := range []string{"ufw", "nft", "iptables"} {
		if _, err := exec.LookPath(b); err == nil {
			return &Firewall{Backend: b}
		}
	}
	return &Firewall{}
}

func runFW(ctx context.Context, name string, args ...string) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, name, args...)
	cmd.Env = []string{"PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin", "LANG=C.UTF-8"}
	out, err := cmd.CombinedOutput()
	text := strings.TrimSpace(string(out))
	if err != nil {
		if text == "" {
			text = err.Error()
		}
		return text, fmt.Errorf("%s", firstLine(text))
	}
	return text, nil
}

func firstLine(s string) string {
	if i := strings.IndexByte(s, '\n'); i >= 0 {
		return s[:i]
	}
	return s
}

var portRe = regexp.MustCompile(`^\d{1,5}([:\-]\d{1,5})?$`)

// ValidateRule comprueba una regla antes de tocar el sistema.
func ValidateRule(r FirewallRule) error {
	if r.Action != "allow" && r.Action != "deny" {
		return fmt.Errorf("acción no válida: usa permitir o denegar")
	}
	if r.Proto != "tcp" && r.Proto != "udp" && r.Proto != "any" {
		return fmt.Errorf("protocolo no válido: tcp, udp o cualquiera")
	}
	if r.Port == "" || !portRe.MatchString(r.Port) {
		return fmt.Errorf("puerto no válido: 1-65535 o rango 8000:8010")
	}
	for _, part := range strings.FieldsFunc(r.Port, func(c rune) bool { return c == ':' || c == '-' }) {
		n, _ := strconv.Atoi(part)
		if n < 1 || n > 65535 {
			return fmt.Errorf("puerto fuera de rango: %s", part)
		}
	}
	if r.Source != "" && net.ParseIP(r.Source) == nil {
		if _, _, err := net.ParseCIDR(r.Source); err != nil {
			return fmt.Errorf("origen no válido: IP o CIDR, p. ej. 203.0.113.10 o 10.0.0.0/8")
		}
	}
	if len(r.Comment) > 80 || strings.ContainsAny(r.Comment, "\"'`$") {
		return fmt.Errorf("comentario no válido (máx. 80, sin comillas)")
	}
	return nil
}

func (f *Firewall) Status(ctx context.Context) FirewallStatus {
	st := FirewallStatus{Backend: f.Backend, Rules: []FirewallRule{}}
	if f.Backend == "" {
		st.Error = "No hay ufw, nftables ni iptables instalados en esta máquina."
		return st
	}
	switch f.Backend {
	case "ufw":
		out, err := runFW(ctx, "ufw", "status", "numbered")
		if err != nil {
			st.Error = err.Error()
			return st
		}
		st.Active = strings.Contains(out, "Status: active")
		st.Rules = parseUFW(out)
	case "nft":
		out, err := runFW(ctx, "nft", "-a", "list", "ruleset")
		if err != nil {
			st.Error = err.Error()
			return st
		}
		st.Active = true
		st.Rules = parseNFT(out)
	case "iptables":
		out, err := runFW(ctx, "iptables", "-S", "INPUT")
		if err != nil {
			st.Error = err.Error()
			return st
		}
		st.Active = true
		st.Policy, st.Rules = parseIPTables(out)
	}
	return st
}

var ufwRe = regexp.MustCompile(`^\[\s*(\d+)\]\s+(\S+)(?:\s+\(v6\))?\s+(ALLOW|DENY|REJECT)\s+IN\s+(\S+)(?:\s+#\s*(.*))?$`)

func parseUFW(out string) []FirewallRule {
	rules := []FirewallRule{}
	for _, line := range strings.Split(out, "\n") {
		m := ufwRe.FindStringSubmatch(strings.TrimSpace(line))
		if m == nil {
			continue
		}
		r := FirewallRule{ID: m[1], Raw: strings.TrimSpace(line), Comment: strings.TrimSpace(m[5])}
		if m[3] == "ALLOW" {
			r.Action = "allow"
		} else {
			r.Action = "deny"
		}
		to := m[2]
		if i := strings.LastIndex(to, "/"); i >= 0 {
			r.Port, r.Proto = to[:i], strings.ToLower(to[i+1:])
		} else {
			r.Port, r.Proto = to, "any"
		}
		if m[4] != "Anywhere" {
			r.Source = m[4]
		}
		rules = append(rules, r)
	}
	return rules
}

func parseIPTables(out string) (string, []FirewallRule) {
	policy := ""
	rules := []FirewallRule{}
	num := 0
	for _, line := range strings.Split(out, "\n") {
		line = strings.TrimSpace(line)
		if strings.HasPrefix(line, "-P INPUT ") {
			policy = strings.TrimPrefix(line, "-P INPUT ")
			continue
		}
		if !strings.HasPrefix(line, "-A INPUT") {
			continue
		}
		num++
		r := FirewallRule{ID: strconv.Itoa(num), Proto: "any", Raw: line}
		fields := strings.Fields(line)
		for i := 0; i < len(fields)-1; i++ {
			switch fields[i] {
			case "-p":
				r.Proto = fields[i+1]
			case "--dport":
				r.Port = fields[i+1]
			case "-s":
				r.Source = strings.TrimSuffix(fields[i+1], "/32")
			case "-j":
				if fields[i+1] == "ACCEPT" {
					r.Action = "allow"
				} else if fields[i+1] == "DROP" || fields[i+1] == "REJECT" {
					r.Action = "deny"
				}
			case "--comment":
				r.Comment = strings.Trim(fields[i+1], "\"")
			}
		}
		if r.Action == "" {
			r.Action = "allow"
		}
		rules = append(rules, r)
	}
	return policy, rules
}

var nftRe = regexp.MustCompile(`^(?:ip saddr (\S+) )?(?:(tcp|udp) dport (\S+) )?(?:ip saddr (\S+) )?(accept|drop|reject)(?: comment "([^"]*)")? # handle (\d+)$`)

func parseNFT(out string) []FirewallRule {
	rules := []FirewallRule{}
	inInput := false
	for _, line := range strings.Split(out, "\n") {
		t := strings.TrimSpace(line)
		if strings.Contains(t, "chain input") {
			inInput = true
			continue
		}
		if inInput && t == "}" {
			inInput = false
			continue
		}
		if !inInput {
			continue
		}
		m := nftRe.FindStringSubmatch(t)
		if m == nil {
			continue
		}
		src := m[1]
		if src == "" {
			src = m[4]
		}
		r := FirewallRule{ID: m[7], Proto: "any", Raw: t, Comment: m[6], Source: src, Port: m[3]}
		if m[2] != "" {
			r.Proto = m[2]
		}
		if m[5] == "accept" {
			r.Action = "allow"
		} else {
			r.Action = "deny"
		}
		rules = append(rules, r)
	}
	return rules
}

func (f *Firewall) Add(ctx context.Context, r FirewallRule) error {
	if err := ValidateRule(r); err != nil {
		return err
	}
	switch f.Backend {
	case "ufw":
		args := []string{"allow"}
		if r.Action == "deny" {
			args[0] = "deny"
		}
		if r.Source != "" {
			args = append(args, "from", r.Source)
		}
		args = append(args, "to", "any", "port", r.Port)
		if r.Proto != "any" {
			args = append(args, "proto", r.Proto)
		}
		if r.Comment != "" {
			args = append(args, "comment", r.Comment)
		}
		_, err := runFW(ctx, "ufw", args...)
		return err
	case "iptables":
		_, err := runFW(ctx, "iptables", iptablesArgs("-A", "", r)...)
		return err
	case "nft":
		_, err := runFW(ctx, "nft", nftArgs(r)...)
		return err
	}
	return fmt.Errorf("sin backend de firewall instalado")
}

func iptablesArgs(op, num string, r FirewallRule) []string {
	args := []string{op, "INPUT"}
	if num != "" {
		args = append(args, num)
	}
	if r.Source != "" {
		args = append(args, "-s", r.Source)
	}
	proto := r.Proto
	if proto == "any" {
		proto = "tcp"
	}
	args = append(args, "-p", proto, "--dport", r.Port)
	if r.Comment != "" {
		args = append(args, "-m", "comment", "--comment", r.Comment)
	}
	if r.Action == "allow" {
		args = append(args, "-j", "ACCEPT")
	} else {
		args = append(args, "-j", "DROP")
	}
	return args
}

func nftArgs(r FirewallRule) []string {
	args := []string{"add", "rule", "inet", "filter", "input"}
	if r.Source != "" {
		args = append(args, "ip", "saddr", r.Source)
	}
	proto := r.Proto
	if proto == "any" {
		proto = "tcp"
	}
	args = append(args, proto, "dport", strings.ReplaceAll(r.Port, ":", "-"))
	if r.Action == "allow" {
		args = append(args, "accept")
	} else {
		args = append(args, "drop")
	}
	if r.Comment != "" {
		args = append(args, "comment", "\x22"+r.Comment+"\x22")
	}
	return args
}

func (f *Firewall) Delete(ctx context.Context, id string) error {
	if _, err := strconv.Atoi(id); err != nil {
		return fmt.Errorf("regla no válida")
	}
	switch f.Backend {
	case "ufw":
		_, err := runFW(ctx, "ufw", "--force", "delete", id)
		return err
	case "iptables":
		_, err := runFW(ctx, "iptables", "-D", "INPUT", id)
		return err
	case "nft":
		_, err := runFW(ctx, "nft", "delete", "rule", "inet", "filter", "input", "handle", id)
		return err
	}
	return fmt.Errorf("sin backend de firewall instalado")
}

// Edit reemplaza una regla. En iptables es en su sitio (-R); en ufw y
// nft es eliminar + crear (la regla pasa al final de la lista).
func (f *Firewall) Edit(ctx context.Context, id string, r FirewallRule) error {
	if err := ValidateRule(r); err != nil {
		return err
	}
	if _, err := strconv.Atoi(id); err != nil {
		return fmt.Errorf("regla no válida")
	}
	if f.Backend == "iptables" {
		_, err := runFW(ctx, "iptables", iptablesArgs("-R", id, r)...)
		return err
	}
	if err := f.Delete(ctx, id); err != nil {
		return err
	}
	return f.Add(ctx, r)
}
