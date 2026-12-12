package terminal

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

// HTTP expone el Manager como handlers net/http estándar, para apps que
// no usan Laravel Go. La app envuelve estos handlers con su auth de
// administrador y su CSRF, y Owner identifica al dueño de la sesión
// (p. ej. el id del usuario). Rutas sugeridas:
//
//	POST /terminal/sesiones            -> Create
//	GET  /terminal/sesiones/{id}/flujo -> Stream (SSE)
//	POST /terminal/sesiones/{id}/entrada -> Input
//	POST /terminal/sesiones/{id}/tamano  -> Resize
//	POST /terminal/sesiones/{id}/cerrar  -> Close
type HTTP struct {
	Manager *Manager
	Owner   func(r *http.Request) string
}

func (h HTTP) owner(r *http.Request) string {
	if h.Owner == nil {
		return ""
	}
	return h.Owner(r)
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func (h HTTP) fail(w http.ResponseWriter, err error) {
	switch err {
	case ErrNotFound:
		writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
	case ErrFull:
		writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": err.Error()})
	case ErrClosed:
		writeJSON(w, http.StatusGone, map[string]string{"error": err.Error()})
	default:
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
	}
}

type sizeBody struct {
	Cols int `json:"cols"`
	Rows int `json:"rows"`
}

// Create abre una sesión. Cuerpo opcional {"cols":100,"rows":30}.
func (h HTTP) Create(w http.ResponseWriter, r *http.Request) {
	var body sizeBody
	_ = json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&body)
	id, err := h.Manager.Create(h.owner(r), body.Cols, body.Rows)
	if err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

// Stream envía la salida como Server-Sent Events: primero el replay y
// después cada chunk en base64 (evento "data"), y "end" al terminar.
func (h HTTP) Stream(w http.ResponseWriter, r *http.Request) {
	replay, ch, cancel, done, err := h.Manager.Subscribe(r.PathValue("id"), h.owner(r))
	if err != nil {
		h.fail(w, err)
		return
	}
	defer cancel()
	flusher, ok := w.(http.Flusher)
	if !ok {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "terminal: streaming no soportado"})
		return
	}
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("X-Accel-Buffering", "no")
	send := func(chunk []byte) bool {
		if len(chunk) == 0 {
			return true
		}
		_, err := fmt.Fprintf(w, "event: data\ndata: %s\n\n", base64.StdEncoding.EncodeToString(chunk))
		if err != nil {
			return false
		}
		flusher.Flush()
		return true
	}
	if !send(replay) {
		return
	}
	for {
		select {
		case <-r.Context().Done():
			return
		case <-done:
			// Vacía lo que quede en el canal antes de cerrar.
			for {
				select {
				case chunk, ok := <-ch:
					if !ok {
						fmt.Fprint(w, "event: end\ndata: {}\n\n")
						flusher.Flush()
						return
					}
					if !send(chunk) {
						return
					}
				default:
					fmt.Fprint(w, "event: end\ndata: {}\n\n")
					flusher.Flush()
					return
				}
			}
		case chunk, ok := <-ch:
			if !ok {
				return
			}
			if !send(chunk) {
				return
			}
		}
	}
}

// Input recibe teclas: cuerpo {"data": "<base64>"}.
func (h HTTP) Input(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Data string `json:"data"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 64<<10)).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "terminal: cuerpo inválido"})
		return
	}
	raw, err := base64.StdEncoding.DecodeString(body.Data)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "terminal: data no es base64"})
		return
	}
	if err := h.Manager.Write(r.PathValue("id"), h.owner(r), raw); err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// Resize ajusta el PTY. Cuerpo {"cols":100,"rows":30}.
func (h HTTP) Resize(w http.ResponseWriter, r *http.Request) {
	var body sizeBody
	if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "terminal: cuerpo inválido"})
		return
	}
	if err := h.Manager.Resize(r.PathValue("id"), h.owner(r), body.Cols, body.Rows); err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// Close termina la sesión.
func (h HTTP) Close(w http.ResponseWriter, r *http.Request) {
	if err := h.Manager.Close(r.PathValue("id"), h.owner(r)); err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}
