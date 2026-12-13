package handlers

// Wiring de ThowiKit en esta plantilla: diseño, gráficas, terminal y
// administración de servidor. Todo lo de servidor/terminal es solo para
// administradores (AdminOnly en routes/web.go) y la terminal además
// respeta el CSRF del panel. Los datos de Servidor, Firewall y
// Procesos se SIMULAN en el navegador (ThowiSim): es una plantilla,
// el backend no lee ni toca la máquina para esas pantallas. Configuración por .env:
//
//	KIT_TERMINAL_ENABLED=false  apaga la terminal
//	KIT_TERMINAL_SHELL=/bin/bash
//	KIT_TERMINAL_CWD=/workspace directorio inicial del shell
//	KIT_DISK_PATH=/             disco que se mide en Servidor

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"strconv"
	"sync"
	"time"

	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/avatar"
	"github.com/ThowiLabs/thowikit/charts"
	"github.com/ThowiLabs/thowikit/datepicker"
	"github.com/ThowiLabs/thowikit/design"
	"github.com/ThowiLabs/thowikit/drive"
	"github.com/ThowiLabs/thowikit/richeditor"
	"github.com/ThowiLabs/thowikit/speedtest"
	"github.com/ThowiLabs/thowikit/editor"
	"github.com/ThowiLabs/thowikit/forms"
	"github.com/ThowiLabs/thowikit/gallery"
	"github.com/ThowiLabs/thowikit/kanban"
	"github.com/ThowiLabs/thowikit/mapview"
	"github.com/ThowiLabs/thowikit/media"
	"github.com/ThowiLabs/thowikit/modals"
	"github.com/ThowiLabs/thowikit/palette"
	"github.com/ThowiLabs/thowikit/selector"
	"github.com/ThowiLabs/thowikit/serveradmin"
	"github.com/ThowiLabs/thowikit/signature"
	"github.com/ThowiLabs/thowikit/tables"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
	"github.com/ThowiLabs/thowikit/terminal"
	"github.com/ThowiLabs/thowikit/wizard"
)

var (
	kitOnce     sync.Once
	termManager *terminal.Manager
	termEnabled bool
)

// init arranca el colector de métricas desde el inicio del servidor,
// para que el historial en vivo ya tenga puntos al abrir Servidor.
func init() { initKit() }

func initKit() {
	kitOnce.Do(func() {
		termEnabled = os.Getenv("KIT_TERMINAL_ENABLED") != "false"
		cwd := os.Getenv("KIT_TERMINAL_CWD")
		if cwd == "" {
			if _, err := os.Stat("/workspace"); err == nil {
				cwd = "/workspace"
			}
		}
		termManager = terminal.New(terminal.Config{
			Shell: os.Getenv("KIT_TERMINAL_SHELL"),
			Cwd:   cwd,
		})
	})
}

func kitOwner(r *web.Request) string {
	if u := models.CurrentUser(r); u != nil {
		return strconv.FormatInt(u.ID, 10)
	}
	return ""
}

// ---------- Assets del kit (embebidos, sin CDN) ----------

func serveAsset(content []byte, contentType string) func(*web.Request) *web.Response {
	return func(r *web.Request) *web.Response {
		return web.Text(string(content)).
			WithHeader("Content-Type", contentType).
			WithHeader("Cache-Control", "public, max-age=86400")
	}
}

var (
	KitCSS           = serveAsset(design.CSS(), "text/css; charset=utf-8")
	KitChartsJS      = serveAsset(charts.JS(), "text/javascript; charset=utf-8")
	KitServerAdminJS = serveAsset(serveradmin.JS(), "text/javascript; charset=utf-8")
	KitSimulatorJS   = serveAsset(serveradmin.SimulatorJS(), "text/javascript; charset=utf-8")
	KitTablesJS      = serveAsset(tables.JS(), "text/javascript; charset=utf-8")
	KitModalsJS      = serveAsset(modals.JS(), "text/javascript; charset=utf-8")
	KitFormsJS       = serveAsset(forms.JS(), "text/javascript; charset=utf-8")
	KitPaletteJS     = serveAsset(palette.JS(), "text/javascript; charset=utf-8")
	KitEditorJS      = serveAsset(editor.JS(), "text/javascript; charset=utf-8")
	KitMediaJS       = serveAsset(media.JS(), "text/javascript; charset=utf-8")
	KitDriveJS       = serveAsset(drive.JS(), "text/javascript; charset=utf-8")
	KitSpeedJS       = serveAsset(speedtest.JS(), "text/javascript; charset=utf-8")
	KitRichJS        = serveAsset(richeditor.JS(), "text/javascript; charset=utf-8")
	KitSignatureJS   = serveAsset(signature.JS(), "text/javascript; charset=utf-8")
	KitMapviewJS     = serveAsset(mapview.JS(), "text/javascript; charset=utf-8")
	KitGalleryJS     = serveAsset(gallery.JS(), "text/javascript; charset=utf-8")
	KitKanbanJS      = serveAsset(kanban.JS(), "text/javascript; charset=utf-8")
	KitWizardJS      = serveAsset(wizard.JS(), "text/javascript; charset=utf-8")
	KitSelectJS      = serveAsset(selector.JS(), "text/javascript; charset=utf-8")
	KitAvatarJS      = serveAsset(avatar.JS(), "text/javascript; charset=utf-8")
	KitDatepickerJS  = serveAsset(datepicker.JS(), "text/javascript; charset=utf-8")
	KitTerminalJS    = serveAsset(terminal.JS(), "text/javascript; charset=utf-8")
	KitXtermJS       = serveAsset(terminal.VendorJS(), "text/javascript; charset=utf-8")
	KitXtermCSS      = serveAsset(terminal.VendorCSS(), "text/css; charset=utf-8")
	KitFitJS         = serveAsset(terminal.FitJS(), "text/javascript; charset=utf-8")
)

// ---------- Servidor: métricas reales ----------

// ---------- Terminal (solo admin) ----------

func kitJSONError(status int, msg string) *web.Response {
	resp := web.JSON(map[string]string{"error": msg})
	resp.Status = status
	return resp
}

func kitTerminalError(err error) *web.Response {
	switch err {
	case terminal.ErrNotFound:
		return kitJSONError(404, err.Error())
	case terminal.ErrFull:
		return kitJSONError(429, err.Error())
	case terminal.ErrClosed:
		return kitJSONError(410, err.Error())
	default:
		return kitJSONError(500, err.Error())
	}
}

func decodeKitBody(r *web.Request, v any) {
	if r.Body == nil {
		return
	}
	_ = json.NewDecoder(io.LimitReader(r.Body, 64<<10)).Decode(v)
}

// KitTerminalCreate abre o reanuda una sesión de terminal.
func KitTerminalCreate(r *web.Request) *web.Response {
	initKit()
	if !termEnabled {
		return kitJSONError(403, "La terminal está apagada (KIT_TERMINAL_ENABLED=false).")
	}
	var body struct {
		ID   string `json:"id"`
		Cols int    `json:"cols"`
		Rows int    `json:"rows"`
	}
	decodeKitBody(r, &body)
	owner := kitOwner(r)
	if body.ID != "" && termManager.Exists(body.ID, owner) {
		_ = termManager.Resize(body.ID, owner, body.Cols, body.Rows)
		return web.JSON(map[string]any{"id": body.ID, "resumed": true})
	}
	id, err := termManager.Create(owner, body.Cols, body.Rows)
	if err != nil {
		return kitTerminalError(err)
	}
	if u := models.CurrentUser(r); u != nil {
		if account := models.AccountForUser(r, u.ID); account != nil {
			models.Audit(r, account.ID, nil, "terminal.open",
				fmt.Sprintf("%s abrió una terminal (%s en %s)", u.Email, termManager.ShellName(), termManager.Cwd()))
		}
	}
	resp := web.JSON(map[string]any{"id": id, "resumed": false})
	resp.Status = 201
	return resp
}

// KitTerminalStream envía la salida por SSE: replay + chunks en base64.
func KitTerminalStream(r *web.Request) *web.Response {
	initKit()
	replay, ch, cancel, done, err := termManager.Subscribe(r.PathValue("id"), kitOwner(r))
	if err != nil {
		return kitTerminalError(err)
	}
	resp := web.Stream(func(w io.Writer) error {
		defer cancel()
		send := func(chunk []byte) error {
			if len(chunk) == 0 {
				return nil
			}
			_, err := fmt.Fprintf(w, "event: data\ndata: %s\n\n", base64.StdEncoding.EncodeToString(chunk))
			return err
		}
		if err := send(replay); err != nil {
			return nil // cliente desconectado
		}
		ping := time.NewTicker(25 * time.Second)
		defer ping.Stop()
		for {
			select {
			case <-done:
				for {
					select {
					case chunk, ok := <-ch:
						if !ok {
							_, _ = fmt.Fprint(w, "event: end\ndata: {}\n\n")
							return nil
						}
						if err := send(chunk); err != nil {
							return nil
						}
					default:
						_, _ = fmt.Fprint(w, "event: end\ndata: {}\n\n")
						return nil
					}
				}
			case chunk, ok := <-ch:
				if !ok {
					return nil
				}
				if err := send(chunk); err != nil {
					return nil
				}
			case <-ping.C:
				if _, err := fmt.Fprint(w, ": ping\n\n"); err != nil {
					return nil
				}
			}
		}
	})
	resp.Header.Set("Content-Type", "text/event-stream")
	resp.Header.Set("Cache-Control", "no-cache")
	return resp
}

// KitTerminalInput recibe teclas en base64.
func KitTerminalInput(r *web.Request) *web.Response {
	initKit()
	var body struct {
		Data string `json:"data"`
	}
	decodeKitBody(r, &body)
	raw, err := base64.StdEncoding.DecodeString(body.Data)
	if err != nil {
		return kitJSONError(400, "data no es base64")
	}
	if err := termManager.Write(r.PathValue("id"), kitOwner(r), raw); err != nil {
		return kitTerminalError(err)
	}
	return web.JSON(map[string]bool{"ok": true})
}

// KitTerminalResize ajusta el tamaño del PTY.
func KitTerminalResize(r *web.Request) *web.Response {
	initKit()
	var body struct {
		Cols int `json:"cols"`
		Rows int `json:"rows"`
	}
	decodeKitBody(r, &body)
	if err := termManager.Resize(r.PathValue("id"), kitOwner(r), body.Cols, body.Rows); err != nil {
		return kitTerminalError(err)
	}
	return web.JSON(map[string]bool{"ok": true})
}

// KitTerminalClose termina la sesión.
func KitTerminalClose(r *web.Request) *web.Response {
	initKit()
	if err := termManager.Close(r.PathValue("id"), kitOwner(r)); err != nil {
		return kitTerminalError(err)
	}
	return web.JSON(map[string]bool{"ok": true})
}
