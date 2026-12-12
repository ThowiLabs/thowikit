package serveradmin

import "testing"

func TestSnapshotReal(t *testing.T) {
	c := New(Config{DiskPath: "/"})
	s := c.Snapshot()
	if s.MemTotal == 0 {
		t.Fatal("MemTotal en cero: no se leyó /proc/meminfo")
	}
	if s.MemUsed > s.MemTotal {
		t.Fatalf("MemUsed %d > MemTotal %d", s.MemUsed, s.MemTotal)
	}
	if s.DiskTotal == 0 || s.DiskUsed > s.DiskTotal {
		t.Fatalf("disco inválido: usado %d total %d", s.DiskUsed, s.DiskTotal)
	}
	if s.Cores < 1 {
		t.Fatalf("Cores inválido: %d", s.Cores)
	}
	if len(s.History) == 0 {
		t.Fatal("historial vacío tras Snapshot")
	}
	if len(s.Processes) == 0 {
		t.Fatal("sin procesos: no se leyó /proc")
	}
}
