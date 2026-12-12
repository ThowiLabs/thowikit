package serveradmin

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
)

// ProcessInfo es un proceso completo para el apartado Procesos.
type ProcessInfo struct {
	PID      int     `json:"pid"`
	PPID     int     `json:"ppid"`
	Name     string  `json:"name"`
	Command  string  `json:"command"`
	User     string  `json:"user"`
	State    string  `json:"state"`
	Nice     int     `json:"nice"`
	CPU      float64 `json:"cpu"`
	MemBytes uint64  `json:"memBytes"`
	Self     bool    `json:"self"`
}

var (
	procMu     sync.Mutex
	procPrev   = map[int]uint64{}
	procPrevAt time.Time
	passwdOnce sync.Once
	passwdByID = map[int]string{}
)

func userName(uid int) string {
	passwdOnce.Do(func() {
		data, err := os.ReadFile("/etc/passwd")
		if err != nil {
			return
		}
		for _, line := range strings.Split(string(data), "\n") {
			parts := strings.Split(line, ":")
			if len(parts) >= 3 {
				if id, err := strconv.Atoi(parts[2]); err == nil {
					passwdByID[id] = parts[0]
				}
			}
		}
	})
	if name, ok := passwdByID[uid]; ok {
		return name
	}
	return strconv.Itoa(uid)
}

var stateNames = map[string]string{
	"R": "ejecutando", "S": "durmiendo", "D": "espera E/S", "Z": "zombi",
	"T": "detenido", "t": "detenido", "I": "inactivo", "X": "muerto",
}

// ListProcesses devuelve todos los procesos con CPU por delta entre
// llamadas (la primera llamada da CPU 0 y siembra la muestra).
func ListProcesses() []ProcessInfo {
	procMu.Lock()
	defer procMu.Unlock()
	now := time.Now()
	elapsed := now.Sub(procPrevAt).Seconds()
	entries, err := os.ReadDir("/proc")
	if err != nil {
		return nil
	}
	pageSize := uint64(os.Getpagesize())
	self := os.Getpid()
	seen := map[int]bool{}
	procs := []ProcessInfo{}
	for _, e := range entries {
		pid, err := strconv.Atoi(e.Name())
		if err != nil {
			continue
		}
		base := filepath.Join("/proc", e.Name())
		data, err := os.ReadFile(filepath.Join(base, "stat"))
		if err != nil {
			continue
		}
		text := string(data)
		open := strings.Index(text, "(")
		close := strings.LastIndex(text, ")")
		if open < 0 || close <= open {
			continue
		}
		fields := strings.Fields(text[close+1:])
		// fields[0]=state(3) ppid(4)=[1] utime(14)=[11] stime(15)=[12]
		// priority(18)=[15] nice(19)=[16] rss(24)=[21]
		if len(fields) < 22 {
			continue
		}
		utime, _ := strconv.ParseUint(fields[11], 10, 64)
		stime, _ := strconv.ParseUint(fields[12], 10, 64)
		rss, _ := strconv.ParseUint(fields[21], 10, 64)
		nice, _ := strconv.Atoi(fields[16])
		ppid, _ := strconv.Atoi(fields[1])
		ticks := utime + stime
		cpu := 0.0
		if prev, ok := procPrev[pid]; ok && ticks >= prev && elapsed > 0.2 {
			cpu = 100 * float64(ticks-prev) / clockTicks / elapsed
		}
		procPrev[pid] = ticks
		seen[pid] = true
		cmd := ""
		if raw, err := os.ReadFile(filepath.Join(base, "cmdline")); err == nil {
			cmd = strings.TrimSpace(strings.ReplaceAll(string(raw), "\x00", " "))
		}
		uid := -1
		if st, err := os.Stat(base); err == nil {
			if sys, ok := st.Sys().(*syscall.Stat_t); ok {
				uid = int(sys.Uid)
			}
		}
		state := fields[0]
		if label, ok := stateNames[state]; ok {
			state = label
		}
		procs = append(procs, ProcessInfo{
			PID: pid, PPID: ppid, Name: text[open+1 : close], Command: cmd,
			User: userName(uid), State: state, Nice: nice,
			CPU: round1(cpu), MemBytes: rss * pageSize, Self: pid == self,
		})
	}
	for pid := range procPrev {
		if !seen[pid] {
			delete(procPrev, pid)
		}
	}
	procPrevAt = now
	sort.Slice(procs, func(i, j int) bool {
		if procs[i].CPU != procs[j].CPU {
			return procs[i].CPU > procs[j].CPU
		}
		return procs[i].MemBytes > procs[j].MemBytes
	})
	return procs
}

func guardPID(pid int) error {
	if pid <= 1 {
		return fmt.Errorf("ese proceso no se puede tocar")
	}
	if pid == os.Getpid() {
		return fmt.Errorf("es el propio panel: no se puede terminar a sí mismo")
	}
	if _, err := os.Stat(fmt.Sprintf("/proc/%d", pid)); err != nil {
		return fmt.Errorf("el proceso %d ya no existe", pid)
	}
	return nil
}

// TerminateProcess envía SIGTERM (o SIGKILL si force).
func TerminateProcess(pid int, force bool) error {
	if err := guardPID(pid); err != nil {
		return err
	}
	proc, err := os.FindProcess(pid)
	if err != nil {
		return err
	}
	sig := syscall.SIGTERM
	if force {
		sig = syscall.SIGKILL
	}
	if err := proc.Signal(sig); err != nil {
		return fmt.Errorf("no se pudo enviar la señal: %s", err)
	}
	return nil
}

// ReniceProcess cambia la prioridad (nice -20..19) con renice(1).
func ReniceProcess(ctx context.Context, pid, nice int) error {
	if err := guardPID(pid); err != nil {
		return err
	}
	if nice < -20 || nice > 19 {
		return fmt.Errorf("prioridad fuera de rango: -20 a 19")
	}
	_, err := runFW(ctx, "renice", "-n", strconv.Itoa(nice), "-p", strconv.Itoa(pid))
	return err
}
