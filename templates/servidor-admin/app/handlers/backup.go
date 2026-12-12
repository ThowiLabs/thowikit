package handlers

import (
	"fmt"
	"os"
	"strconv"
	"time"

	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/backup"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/panel"
)

// AdminBackupNow crea un respaldo inmediato desde Admin Sistema.
func AdminBackupNow(r *web.Request) *web.Response {
	info, err := backup.Create(storageDir())
	if err != nil {
		return renderPage(r, "admin-sistema", func(d *panel.PageData) { d.Error = "No se pudo crear el respaldo: " + err.Error() })
	}
	models.AdminAudit(r, nil, "system.backup", info.Name)
	return renderPage(r, "admin-sistema", func(d *panel.PageData) {
		d.Notice = fmt.Sprintf("Respaldo creado: %s (%s). Se conservan 7 días.", info.Name, formatBytes(info.Size))
	})
}

// AdminBackupDownload descarga un respaldo.
func AdminBackupDownload(r *web.Request) *web.Response {
	path, err := backup.Path(storageDir(), r.PathValue("name"))
	if err != nil {
		return web.Abort(404)
	}
	return web.File(path)
}

// AdminRateLimit guarda el máximo de intentos por hora por IP.
func AdminRateLimit(r *web.Request) *web.Response {
	var form struct {
		PerHour string `json:"per_hour"`
	}
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	n, err := strconv.Atoi(form.PerHour)
	if err != nil || n < 1 || n > 60 {
		return renderPage(r, "admin-sistema", func(d *panel.PageData) { d.Error = "El límite debe estar entre 1 y 60 intentos por hora." })
	}
	if err := models.SettingSet(r, "rate_limit_per_hour", strconv.Itoa(n)); err != nil {
		return web.Fail(err)
	}
	rateMu.Lock()
	rateCached = n
	rateMu.Unlock()
	models.AdminAudit(r, nil, "system.ratelimit", strconv.Itoa(n))
	return renderPage(r, "admin-sistema", func(d *panel.PageData) { d.Notice = "Rate limit actualizado." })
}

// AdminBackupRestore restaura un respaldo y reinicia el proceso para
// abrir la base restaurada (systemd lo levanta de nuevo).
func AdminBackupRestore(r *web.Request) *web.Response {
	name := r.PathValue("name")
	if err := backup.Restore(storageDir(), name); err != nil {
		return renderPage(r, "admin-sistema", func(d *panel.PageData) { d.Error = "No se pudo restaurar: " + err.Error() })
	}
	models.AdminAudit(r, nil, "system.restore", name)
	res := renderPage(r, "admin-sistema", func(d *panel.PageData) {
		d.Notice = "Respaldo " + name + " restaurado. El servicio se está reiniciando; recarga en unos segundos."
	})
	if os.Getenv("APP_NO_RESTART") != "1" {
		go func() {
			time.Sleep(800 * time.Millisecond)
			os.Exit(1) // systemd (Restart=on-failure) levanta el proceso con la base restaurada
		}()
	}
	return res
}

// AdminAppName guarda el nombre visible de la instalación (ajuste
// app_name; APP_NAME del .env es el valor por defecto).
func AdminAppName(r *web.Request) *web.Response {
	var form struct {
		Name string `json:"app_name"`
	}
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	name := form.Name
	if len(name) < 2 || len(name) > 60 {
		return renderPage(r, "admin-sistema", func(d *panel.PageData) { d.Error = "El nombre debe tener entre 2 y 60 caracteres." })
	}
	if err := models.SettingSet(r, "app_name", name); err != nil {
		return web.Fail(err)
	}
	models.AdminAudit(r, nil, "system.app_name", name)
	return renderPage(r, "admin-sistema", func(d *panel.PageData) { d.Notice = "Nombre de la instalación guardado." })
}
