package terminal

import (
	"encoding/json"
	"io"
	"net/http"
)

// Exists dice si la sesión sigue viva y es de owner (para reanudar tras
// recargar la página sin perder el shell ni su salida: el replay la pinta).
func (m *Manager) Exists(id, owner string) bool {
	_, err := m.get(id, owner)
	return err == nil
}

// CreateOrResume reanuda la sesión indicada si sigue viva; si no, crea una.
// Cuerpo {"id":"…","cols":100,"rows":30} -> {"id":"…","resumed":bool}.
func (h HTTP) CreateOrResume(w http.ResponseWriter, r *http.Request) {
	var body struct {
		ID   string `json:"id"`
		Cols int    `json:"cols"`
		Rows int    `json:"rows"`
	}
	_ = json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&body)
	owner := h.owner(r)
	if body.ID != "" && h.Manager.Exists(body.ID, owner) {
		_ = h.Manager.Resize(body.ID, owner, body.Cols, body.Rows)
		writeJSON(w, http.StatusOK, map[string]any{"id": body.ID, "resumed": true})
		return
	}
	id, err := h.Manager.Create(owner, body.Cols, body.Rows)
	if err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"id": id, "resumed": false})
}
