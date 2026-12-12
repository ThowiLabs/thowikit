package terminal

import (
	"strings"
	"testing"
	"time"
)

func TestSesionReal(t *testing.T) {
	m := New(Config{Shell: "/bin/sh", Cwd: "/tmp", MaxSessions: 2})
	id, err := m.Create("admin-1", 80, 24)
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	defer m.Close(id, "admin-1")

	// Otro dueño no puede tocar la sesión.
	if err := m.Write(id, "otro", []byte("echo no\n")); err != ErrNotFound {
		t.Fatalf("Write de otro dueño: %v", err)
	}
	if !m.Exists(id, "admin-1") || m.Exists(id, "otro") {
		t.Fatal("Exists no respeta al dueño")
	}

	_, ch, cancel, _, err := m.Subscribe(id, "admin-1")
	if err != nil {
		t.Fatalf("Subscribe: %v", err)
	}
	defer cancel()
	if err := m.Write(id, "admin-1", []byte("echo hola-thowikit-$((40+2))\n")); err != nil {
		t.Fatalf("Write: %v", err)
	}
	var out strings.Builder
	deadline := time.After(10 * time.Second)
	for !strings.Contains(out.String(), "hola-thowikit-42") {
		select {
		case chunk, ok := <-ch:
			if !ok {
				t.Fatalf("canal cerrado antes de la salida: %q", out.String())
			}
			out.Write(chunk)
		case <-deadline:
			t.Fatalf("sin salida en 10s: %q", out.String())
		}
	}
	// El replay para reconectar contiene la salida reciente.
	replay, _, cancel2, _, err := m.Subscribe(id, "admin-1")
	if err != nil {
		t.Fatalf("Subscribe replay: %v", err)
	}
	cancel2()
	if !strings.Contains(string(replay), "hola-thowikit-42") {
		t.Fatalf("replay sin la salida: %q", replay)
	}
	if err := m.Resize(id, "admin-1", 120, 40); err != nil {
		t.Fatalf("Resize: %v", err)
	}
}
