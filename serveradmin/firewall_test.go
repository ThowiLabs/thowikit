package serveradmin

import "testing"

func TestParseIPTables(t *testing.T) {
	policy, rules := parseIPTables("-P INPUT DROP\n-A INPUT -p tcp --dport 22 -m comment --comment ssh -j ACCEPT\n-A INPUT -s 10.0.0.0/8 -p udp --dport 53 -j DROP\n")
	if policy != "DROP" || len(rules) != 2 {
		t.Fatalf("policy=%s rules=%d", policy, len(rules))
	}
	if rules[0].Port != "22" || rules[0].Action != "allow" || rules[0].Comment != "ssh" {
		t.Fatalf("regla 1: %+v", rules[0])
	}
	if rules[1].Source != "10.0.0.0/8" || rules[1].Action != "deny" || rules[1].ID != "2" {
		t.Fatalf("regla 2: %+v", rules[1])
	}
}

func TestParseUFW(t *testing.T) {
	rules := parseUFW("Status: active\n[ 1] 22/tcp ALLOW IN Anywhere # ssh\n[ 2] 8080 DENY IN 203.0.113.10\n")
	if len(rules) != 2 || rules[0].Proto != "tcp" || rules[0].Comment != "ssh" {
		t.Fatalf("ufw: %+v", rules)
	}
	if rules[1].Action != "deny" || rules[1].Source != "203.0.113.10" || rules[1].Proto != "any" {
		t.Fatalf("ufw 2: %+v", rules[1])
	}
}

func TestParseNFT(t *testing.T) {
	out := "table inet filter {\n chain input {\n  tcp dport 22 accept # handle 5\n  ip saddr 10.0.0.0/8 udp dport 53 drop # handle 6\n }\n}"
	rules := parseNFT(out)
	if len(rules) != 2 || rules[0].ID != "5" || rules[0].Port != "22" || rules[1].Source != "10.0.0.0/8" || rules[1].Action != "deny" {
		t.Fatalf("nft: %+v", rules)
	}
}

func TestValidateRule(t *testing.T) {
	ok := FirewallRule{Action: "allow", Proto: "tcp", Port: "8000:8010", Source: "10.0.0.0/8"}
	if err := ValidateRule(ok); err != nil {
		t.Fatal(err)
	}
	for _, bad := range []FirewallRule{
		{Action: "allow", Proto: "tcp", Port: "70000"},
		{Action: "allow", Proto: "tcp", Port: "80; rm -rf /"},
		{Action: "allow", Proto: "icmp", Port: "80"},
		{Action: "allow", Proto: "tcp", Port: "80", Source: "no-es-ip"},
		{Action: "quizas", Proto: "tcp", Port: "80"},
	} {
		if err := ValidateRule(bad); err == nil {
			t.Fatalf("debió rechazar %+v", bad)
		}
	}
}

func TestListProcesses(t *testing.T) {
	procs := ListProcesses()
	if len(procs) == 0 {
		t.Fatal("sin procesos")
	}
	found := false
	for _, p := range procs {
		if p.Self {
			found = true
		}
	}
	if !found {
		t.Fatal("no se encontró el proceso propio")
	}
	if err := TerminateProcess(1, false); err == nil {
		t.Fatal("pid 1 debe estar protegido")
	}
}
