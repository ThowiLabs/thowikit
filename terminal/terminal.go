// Package terminal es el componente de terminal web de ThowiKit: una
// sesión real de shell sobre un PTY de Linux, con xterm.js autoalojado
// en el navegador (vendor, licencia MIT). Transporte SSE + POST: pasa
// por cualquier proxy inverso sin configurar WebSocket.
//
// SEGURIDAD: una terminal es acceso total al servidor. Este componente
// NO autentica: la aplicación debe exponerlo solo a administradores,
// con su sesión y su CSRF, y pasar el dueño (owner) en cada operación
// para que nadie toque la sesión de otro. El entorno del shell es una
// lista blanca (PATH, HOME, USER, LANG, TERM): nunca hereda secretos
// del proceso (APP_KEY, PIN, tokens).
package terminal

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"

	_ "embed"
)

// Assets del navegador (embebidos, sin CDN).
//
//go:embed assets/terminal.js
var js []byte

//go:embed assets/vendor/xterm.js
var vendorJS []byte

//go:embed assets/vendor/xterm.css
var vendorCSS []byte

//go:embed assets/vendor/addon-fit.js
var fitJS []byte

// JS es el pegamento ThowiTerminal (crea la sesión, SSE, resize).
func JS() []byte { return js }

// VendorJS es xterm.js 5.5.0 (MIT, ver assets/vendor/LICENSE-xterm).
func VendorJS() []byte { return vendorJS }

// VendorCSS son los estilos de xterm.js.
func VendorCSS() []byte { return vendorCSS }

// FitJS es el addon Fit de xterm.js (MIT).
func FitJS() []byte { return fitJS }

var (
	ErrNotFound = errors.New("terminal: sesión no encontrada")
	ErrFull     = errors.New("terminal: límite de sesiones alcanzado")
	ErrClosed   = errors.New("terminal: sesión cerrada")
)

// Config del componente. Cero = valores sensatos.
type Config struct {
	Shell       string        // defecto: /bin/bash si existe, si no /bin/sh
	Cwd         string        // directorio inicial; defecto: el del proceso
	Env         []string      // variables extra explícitas ("CLAVE=valor")
	MaxSessions int           // defecto 8
	IdleTimeout time.Duration // defecto 30 min sin actividad
	BufferBytes int           // replay al reconectar; defecto 256 KiB
}

func (c *Config) defaults() {
	if c.Shell == "" {
		if _, err := os.Stat("/bin/bash"); err == nil {
			c.Shell = "/bin/bash"
		} else {
			c.Shell = "/bin/sh"
		}
	}
	if c.Cwd == "" {
		c.Cwd, _ = os.Getwd()
	}
	if c.MaxSessions <= 0 {
		c.MaxSessions = 8
	}
	if c.IdleTimeout <= 0 {
		c.IdleTimeout = 30 * time.Minute
	}
	if c.BufferBytes <= 0 {
		c.BufferBytes = 256 << 10
	}
}

type session struct {
	id        string
	owner     string
	cmd       *exec.Cmd
	ptmx      *os.File
	createdAt time.Time

	mu         sync.Mutex
	buffer     []byte
	subs       map[chan []byte]struct{}
	lastActive time.Time
	closed     bool
	done       chan struct{}
}

// Manager lleva las sesiones vivas. Sin estado global: cada app crea el suyo.
type Manager struct {
	cfg Config
	mu  sync.Mutex
	all map[string]*session
}

// New crea el manager y arranca el recolector de sesiones ociosas.
func New(cfg Config) *Manager {
	cfg.defaults()
	m := &Manager{cfg: cfg, all: map[string]*session{}}
	go m.reap()
	return m
}

func (m *Manager) reap() {
	t := time.NewTicker(30 * time.Second)
	defer t.Stop()
	for range t.C {
		m.mu.Lock()
		var idle []*session
		for id, s := range m.all {
			s.mu.Lock()
			if time.Since(s.lastActive) > m.cfg.IdleTimeout {
				idle = append(idle, s)
				delete(m.all, id)
			}
			s.mu.Unlock()
		}
		m.mu.Unlock()
		for _, s := range idle {
			s.kill()
		}
	}
}

// Count devuelve las sesiones vivas.
func (m *Manager) Count() int {
	m.mu.Lock()
	defer m.mu.Unlock()
	return len(m.all)
}

// Create abre una sesión de shell para owner con el tamaño dado.
func (m *Manager) Create(owner string, cols, rows int) (string, error) {
	m.mu.Lock()
	if len(m.all) >= m.cfg.MaxSessions {
		m.mu.Unlock()
		return "", ErrFull
	}
	m.mu.Unlock()

	ptmx, slave, err := openPTY()
	if err != nil {
		return "", err
	}
	if cols <= 0 {
		cols = 100
	}
	if rows <= 0 {
		rows = 30
	}
	_ = setWinsize(ptmx, cols, rows)

	args := []string{}
	base := filepath.Base(m.cfg.Shell)
	if base == "bash" || base == "zsh" || base == "sh" {
		args = append(args, "-l")
	}
	cmd := exec.Command(m.cfg.Shell, args...)
	cmd.Dir = m.cfg.Cwd
	cmd.Env = shellEnv(m.cfg)
	cmd.Stdin, cmd.Stdout, cmd.Stderr = slave, slave, slave
	cmd.SysProcAttr = sysprocAttr()
	if err := cmd.Start(); err != nil {
		ptmx.Close()
		slave.Close()
		return "", fmt.Errorf("terminal: arrancar %s: %w", m.cfg.Shell, err)
	}
	slave.Close()

	raw := make([]byte, 16)
	if _, err := rand.Read(raw); err != nil {
		ptmx.Close()
		_ = cmd.Process.Kill()
		return "", err
	}
	s := &session{
		id: hex.EncodeToString(raw), owner: owner, cmd: cmd, ptmx: ptmx,
		createdAt: time.Now(), lastActive: time.Now(),
		subs: map[chan []byte]struct{}{}, done: make(chan struct{}),
	}
	m.mu.Lock()
	m.all[s.id] = s
	m.mu.Unlock()
	go m.pump(s)
	return s.id, nil
}

// shellEnv es la lista blanca del entorno: nada de secretos del proceso.
func shellEnv(cfg Config) []string {
	env := []string{
		"TERM=xterm-256color",
		"COLORTERM=truecolor",
		"SHELL=" + cfg.Shell,
	}
	for _, key := range []string{"PATH", "HOME", "USER", "LOGNAME", "LANG", "LC_ALL", "TZ"} {
		if v := os.Getenv(key); v != "" {
			env = append(env, key+"="+v)
		}
	}
	if os.Getenv("PATH") == "" {
		env = append(env, "PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin")
	}
	return append(env, cfg.Env...)
}

func (m *Manager) pump(s *session) {
	buf := make([]byte, 8192)
	for {
		n, err := s.ptmx.Read(buf)
		if n > 0 {
			chunk := make([]byte, n)
			copy(chunk, buf[:n])
			s.mu.Lock()
			s.buffer = append(s.buffer, chunk...)
			if len(s.buffer) > m.cfg.BufferBytes {
				s.buffer = append([]byte{}, s.buffer[len(s.buffer)-m.cfg.BufferBytes:]...)
			}
			s.lastActive = time.Now()
			for ch := range s.subs {
				select {
				case ch <- chunk:
				default: // suscriptor lento: se desconecta, puede reconectar con replay
					delete(s.subs, ch)
					close(ch)
				}
			}
			s.mu.Unlock()
		}
		if err != nil {
			break
		}
	}
	_ = s.cmd.Wait()
	s.mu.Lock()
	s.closed = true
	for ch := range s.subs {
		delete(s.subs, ch)
		close(ch)
	}
	s.mu.Unlock()
	close(s.done)
	m.mu.Lock()
	delete(m.all, s.id)
	m.mu.Unlock()
}

func (m *Manager) get(id, owner string) (*session, error) {
	m.mu.Lock()
	s := m.all[id]
	m.mu.Unlock()
	if s == nil || (owner != "" && s.owner != owner) {
		return nil, ErrNotFound
	}
	return s, nil
}

// Write envía entrada (teclas) a la sesión.
func (m *Manager) Write(id, owner string, data []byte) error {
	s, err := m.get(id, owner)
	if err != nil {
		return err
	}
	s.mu.Lock()
	s.lastActive = time.Now()
	closed := s.closed
	s.mu.Unlock()
	if closed {
		return ErrClosed
	}
	_, err = s.ptmx.Write(data)
	return err
}

// Resize ajusta el tamaño del PTY (cols × rows).
func (m *Manager) Resize(id, owner string, cols, rows int) error {
	s, err := m.get(id, owner)
	if err != nil {
		return err
	}
	if cols < 10 || cols > 500 || rows < 3 || rows > 300 {
		return fmt.Errorf("terminal: tamaño fuera de rango %dx%d", cols, rows)
	}
	return setWinsize(s.ptmx, cols, rows)
}

// Subscribe devuelve el replay (salida reciente) y un canal con la salida
// en vivo. cancel desuscribe sin cerrar la sesión; done se cierra cuando
// el shell termina.
func (m *Manager) Subscribe(id, owner string) (replay []byte, ch <-chan []byte, cancel func(), done <-chan struct{}, err error) {
	s, err := m.get(id, owner)
	if err != nil {
		return nil, nil, nil, nil, err
	}
	c := make(chan []byte, 64)
	s.mu.Lock()
	if s.closed {
		replay = append([]byte{}, s.buffer...)
		s.mu.Unlock()
		close(c)
		return replay, c, func() {}, s.done, nil
	}
	replay = append([]byte{}, s.buffer...)
	s.subs[c] = struct{}{}
	s.lastActive = time.Now()
	s.mu.Unlock()
	cancel = func() {
		s.mu.Lock()
		if _, ok := s.subs[c]; ok {
			delete(s.subs, c)
			close(c)
		}
		s.mu.Unlock()
	}
	return replay, c, cancel, s.done, nil
}

// Close termina la sesión y su shell.
func (m *Manager) Close(id, owner string) error {
	s, err := m.get(id, owner)
	if err != nil {
		return err
	}
	m.mu.Lock()
	delete(m.all, id)
	m.mu.Unlock()
	s.kill()
	return nil
}

func (s *session) kill() {
	if s.cmd.Process != nil {
		_ = s.cmd.Process.Kill()
	}
	_ = s.ptmx.Close()
}

// ShellName es el nombre visible del shell configurado (para la barra).
func (m *Manager) ShellName() string { return filepath.Base(m.cfg.Shell) }

// Cwd es el directorio inicial configurado.
func (m *Manager) Cwd() string { return strings.TrimSpace(m.cfg.Cwd) }
