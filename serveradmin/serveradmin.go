// Package serveradmin es el componente de administración de servidor de
// ThowiKit: métricas reales de Linux leídas de /proc (CPU, RAM, swap,
// disco, carga, red, procesos) con historial en memoria para gráficas
// en vivo. Sin dependencias y sin cifras de ejemplo: si un dato no se
// puede leer, va en cero y la interfaz lo muestra como tal.
//
// Uso:
//
//	collector := serveradmin.New(serveradmin.Config{})
//	collector.Start() // muestreo en segundo plano para el historial
//	snap := collector.Snapshot()
//
// En el navegador, JS() (ThowiServerAdmin) pinta donuts, gauge, línea
// en vivo, barras y tabla de procesos sobre los hooks data-tk-* de la
// página, sondeando el endpoint JSON que la app exponga (solo admin).
package serveradmin

import (
	"bufio"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	_ "embed"
)

//go:embed assets/serveradmin.js
var js []byte

//go:embed assets/simulator.js
var simulatorJS []byte

// JS devuelve el cliente ThowiServerAdmin.
func JS() []byte { return js }

// SimulatorJS devuelve ThowiSim: datos simulados en el navegador
// para plantillas y demos. No toca la máquina ni el backend.
func SimulatorJS() []byte { return simulatorJS }

// Config del colector. Cero = valores sensatos.
type Config struct {
	DiskPath string        // ruta cuyo disco se mide; defecto "/"
	Interval time.Duration // muestreo del historial; defecto 2s
	History  int           // puntos guardados; defecto 90 (3 min a 2s)
}

// Process es un proceso principal del servidor.
type Process struct {
	PID      int     `json:"pid"`
	Name     string  `json:"name"`
	CPU      float64 `json:"cpu"` // % de un núcleo
	MemBytes uint64  `json:"memBytes"`
}

// Point es un punto del historial en vivo.
type Point struct {
	Label string  `json:"label"`
	CPU   float64 `json:"cpu"`
	Mem   float64 `json:"mem"` // % usado
	Rx    float64 `json:"rx"`  // bytes/s
	Tx    float64 `json:"tx"`  // bytes/s
}

// Snapshot es el estado completo del servidor en un instante.
type Snapshot struct {
	Hostname   string     `json:"hostname"`
	OS         string     `json:"os"`
	Kernel     string     `json:"kernel"`
	UptimeSec  float64    `json:"uptimeSec"`
	Cores      int        `json:"cores"`
	CPUPercent float64    `json:"cpuPercent"`
	Load       [3]float64 `json:"load"`
	MemTotal   uint64     `json:"memTotal"`
	MemUsed    uint64     `json:"memUsed"`
	MemAvail   uint64     `json:"memAvail"`
	MemCache   uint64     `json:"memCache"`
	SwapTotal  uint64     `json:"swapTotal"`
	SwapUsed   uint64     `json:"swapUsed"`
	DiskPath   string     `json:"diskPath"`
	DiskTotal  uint64     `json:"diskTotal"`
	DiskUsed   uint64     `json:"diskUsed"`
	NetIface   string     `json:"netIface"`
	NetRxRate  float64    `json:"netRxRate"`
	NetTxRate  float64    `json:"netTxRate"`
	NetRxTotal uint64     `json:"netRxTotal"`
	NetTxTotal uint64     `json:"netTxTotal"`
	Processes  []Process  `json:"processes"`
	History    []Point    `json:"history"`
	SampledAt  string     `json:"sampledAt"`
}

type cpuTimes struct{ total, idle uint64 }
type netTotals struct{ rx, tx uint64 }

// Collector muestrea el servidor. Sin estado global.
type Collector struct {
	cfg Config

	mu       sync.Mutex
	prevCPU  cpuTimes
	prevNet  netTotals
	prevAt   time.Time
	prevProc map[int]uint64 // pid -> utime+stime (ticks)
	history  []Point
	started  bool
}

// New crea el colector (sin arrancar el muestreo).
func New(cfg Config) *Collector {
	if cfg.DiskPath == "" {
		cfg.DiskPath = "/"
	}
	if cfg.Interval <= 0 {
		cfg.Interval = 2 * time.Second
	}
	if cfg.History <= 0 {
		cfg.History = 90
	}
	return &Collector{cfg: cfg, prevProc: map[int]uint64{}}
}

// Start arranca el muestreo en segundo plano (idempotente). Sin Start,
// Snapshot sigue funcionando pero el historial solo crece al sondear.
func (c *Collector) Start() {
	c.mu.Lock()
	if c.started {
		c.mu.Unlock()
		return
	}
	c.started = true
	c.mu.Unlock()
	go func() {
		c.sample()
		t := time.NewTicker(c.cfg.Interval)
		defer t.Stop()
		for range t.C {
			c.sample()
		}
	}()
}

// Handler JSON listo para net/http; la app lo envuelve con auth de admin.
func (c *Collector) Handler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	_ = json.NewEncoder(w).Encode(c.Snapshot())
}

// Snapshot devuelve el estado actual (muestrea si hace falta).
func (c *Collector) Snapshot() Snapshot {
	c.mu.Lock()
	stale := time.Since(c.prevAt) > c.cfg.Interval
	c.mu.Unlock()
	if stale {
		c.sample()
	}
	return c.build()
}

func (c *Collector) sample() {
	now := time.Now()
	cpu := readCPUTimes()
	net, _ := readNet()
	memTotal, memAvail, _, _, _, _ := readMem()

	c.mu.Lock()
	defer c.mu.Unlock()
	elapsed := now.Sub(c.prevAt).Seconds()
	var cpuPct, rxRate, txRate float64
	if !c.prevAt.IsZero() && elapsed > 0 {
		if dTotal := cpu.total - c.prevCPU.total; dTotal > 0 {
			dIdle := cpu.idle - c.prevCPU.idle
			cpuPct = 100 * (1 - float64(dIdle)/float64(dTotal))
		}
		if net.rx >= c.prevNet.rx {
			rxRate = float64(net.rx-c.prevNet.rx) / elapsed
		}
		if net.tx >= c.prevNet.tx {
			txRate = float64(net.tx-c.prevNet.tx) / elapsed
		}
	}
	memPct := 0.0
	if memTotal > 0 {
		memPct = 100 * float64(memTotal-memAvail) / float64(memTotal)
	}
	c.prevCPU, c.prevNet, c.prevAt = cpu, net, now
	c.history = append(c.history, Point{
		Label: now.Format("15:04:05"), CPU: round1(cpuPct), Mem: round1(memPct),
		Rx: rxRate, Tx: txRate,
	})
	if len(c.history) > c.cfg.History {
		c.history = append([]Point{}, c.history[len(c.history)-c.cfg.History:]...)
	}
}

func (c *Collector) build() Snapshot {
	host, _ := os.Hostname()
	memTotal, memAvail, memCache, swapTotal, swapFree, _ := readMem()
	diskTotal, diskUsed := readDisk(c.cfg.DiskPath)
	net, iface := readNet()

	c.mu.Lock()
	history := append([]Point{}, c.history...)
	var cpuPct, rxRate, txRate float64
	if n := len(history); n > 0 {
		cpuPct = history[n-1].CPU
		rxRate = history[n-1].Rx
		txRate = history[n-1].Tx
	}
	procs := c.readProcessesLocked()
	c.mu.Unlock()

	return Snapshot{
		Hostname: host, OS: readOSName(), Kernel: readKernel(),
		UptimeSec: readUptime(), Cores: runtime.NumCPU(),
		CPUPercent: cpuPct, Load: readLoad(),
		MemTotal: memTotal, MemUsed: memTotal - memAvail, MemAvail: memAvail,
		MemCache: memCache, SwapTotal: swapTotal, SwapUsed: swapTotal - swapFree,
		DiskPath: c.cfg.DiskPath, DiskTotal: diskTotal, DiskUsed: diskUsed,
		NetIface: iface, NetRxRate: rxRate, NetTxRate: txRate,
		NetRxTotal: net.rx, NetTxTotal: net.tx,
		Processes: procs, History: history,
		SampledAt: time.Now().Format("15:04:05"),
	}
}

func round1(v float64) float64 { return float64(int(v*10+0.5)) / 10 }

func readCPUTimes() cpuTimes {
	f, err := os.Open("/proc/stat")
	if err != nil {
		return cpuTimes{}
	}
	defer f.Close()
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		fields := strings.Fields(sc.Text())
		if len(fields) < 9 || fields[0] != "cpu" {
			continue
		}
		var t cpuTimes
		for i, s := range fields[1:9] {
			v, _ := strconv.ParseUint(s, 10, 64)
			t.total += v
			if i == 3 || i == 4 { // idle + iowait
				t.idle += v
			}
		}
		return t
	}
	return cpuTimes{}
}

func readMem() (total, avail, cache, swapTotal, swapFree uint64, ok bool) {
	data, err := os.ReadFile("/proc/meminfo")
	if err != nil {
		return
	}
	vals := map[string]uint64{}
	for _, line := range strings.Split(string(data), "\n") {
		parts := strings.SplitN(line, ":", 2)
		if len(parts) != 2 {
			continue
		}
		fields := strings.Fields(parts[1])
		if len(fields) == 0 {
			continue
		}
		v, _ := strconv.ParseUint(fields[0], 10, 64)
		vals[parts[0]] = v * 1024 // kB -> bytes
	}
	total = vals["MemTotal"]
	avail = vals["MemAvailable"]
	cache = vals["Cached"] + vals["Buffers"]
	swapTotal = vals["SwapTotal"]
	swapFree = vals["SwapFree"]
	ok = total > 0
	return
}

func readLoad() [3]float64 {
	var load [3]float64
	data, err := os.ReadFile("/proc/loadavg")
	if err != nil {
		return load
	}
	fields := strings.Fields(string(data))
	for i := 0; i < 3 && i < len(fields); i++ {
		load[i], _ = strconv.ParseFloat(fields[i], 64)
	}
	return load
}

func readUptime() float64 {
	data, err := os.ReadFile("/proc/uptime")
	if err != nil {
		return 0
	}
	fields := strings.Fields(string(data))
	if len(fields) == 0 {
		return 0
	}
	v, _ := strconv.ParseFloat(fields[0], 64)
	return v
}

func readKernel() string {
	data, err := os.ReadFile("/proc/sys/kernel/osrelease")
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(data))
}

func readOSName() string {
	data, err := os.ReadFile("/etc/os-release")
	if err != nil {
		return runtime.GOOS
	}
	for _, line := range strings.Split(string(data), "\n") {
		if strings.HasPrefix(line, "PRETTY_NAME=") {
			return strings.Trim(strings.TrimPrefix(line, "PRETTY_NAME="), "\"")
		}
	}
	return runtime.GOOS
}

func readDisk(path string) (total, used uint64) {
	var st syscall.Statfs_t
	if err := syscall.Statfs(path, &st); err != nil {
		return 0, 0
	}
	bs := uint64(st.Bsize)
	total = st.Blocks * bs
	free := st.Bavail * bs
	if total > free {
		used = total - free
	}
	return total, used
}

func readNet() (netTotals, string) {
	data, err := os.ReadFile("/proc/net/dev")
	if err != nil {
		return netTotals{}, ""
	}
	var best netTotals
	bestIface := ""
	for _, line := range strings.Split(string(data), "\n") {
		parts := strings.SplitN(line, ":", 2)
		if len(parts) != 2 {
			continue
		}
		iface := strings.TrimSpace(parts[0])
		if iface == "lo" {
			continue
		}
		fields := strings.Fields(parts[1])
		if len(fields) < 9 {
			continue
		}
		rx, _ := strconv.ParseUint(fields[0], 10, 64)
		tx, _ := strconv.ParseUint(fields[8], 10, 64)
		if rx+tx >= best.rx+best.tx {
			best = netTotals{rx: rx, tx: tx}
			bestIface = iface
		}
	}
	return best, bestIface
}

const clockTicks = 100 // USER_HZ habitual en Linux

func (c *Collector) readProcessesLocked() []Process {
	entries, err := os.ReadDir("/proc")
	if err != nil {
		return nil
	}
	pageSize := uint64(os.Getpagesize())
	elapsed := c.cfg.Interval.Seconds()
	seen := map[int]bool{}
	var procs []Process
	for _, e := range entries {
		pid, err := strconv.Atoi(e.Name())
		if err != nil {
			continue
		}
		data, err := os.ReadFile(filepath.Join("/proc", e.Name(), "stat"))
		if err != nil {
			continue
		}
		text := string(data)
		open := strings.Index(text, "(")
		close := strings.LastIndex(text, ")")
		if open < 0 || close < 0 || close <= open {
			continue
		}
		name := text[open+1 : close]
		fields := strings.Fields(text[close+1:])
		// fields[0]=state(3) … utime(14)=fields[11], stime(15)=fields[12], rss(24)=fields[21]
		if len(fields) < 22 {
			continue
		}
		utime, _ := strconv.ParseUint(fields[11], 10, 64)
		stime, _ := strconv.ParseUint(fields[12], 10, 64)
		rss, _ := strconv.ParseUint(fields[21], 10, 64)
		ticks := utime + stime
		cpu := 0.0
		if prev, ok := c.prevProc[pid]; ok && ticks >= prev && elapsed > 0 {
			cpu = 100 * float64(ticks-prev) / clockTicks / elapsed
		}
		c.prevProc[pid] = ticks
		seen[pid] = true
		procs = append(procs, Process{
			PID: pid, Name: name, CPU: round1(cpu), MemBytes: rss * pageSize,
		})
	}
	for pid := range c.prevProc {
		if !seen[pid] {
			delete(c.prevProc, pid)
		}
	}
	sort.Slice(procs, func(i, j int) bool {
		if procs[i].CPU != procs[j].CPU {
			return procs[i].CPU > procs[j].CPU
		}
		return procs[i].MemBytes > procs[j].MemBytes
	})
	if len(procs) > 8 {
		procs = procs[:8]
	}
	return procs
}
