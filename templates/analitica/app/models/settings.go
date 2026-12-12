package models

import (
	"context"
	"os"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"
)

// Setting es un ajuste clave/valor persistente (nombre de la app, límite
// de intentos…). Los módulos pueden guardar los suyos con claves propias.
type Setting struct {
	ID    int64  `json:"id"`
	Key   string `json:"key"`
	Value string `json:"value"`
}

func SettingGet(ctx context.Context, key, fallback string) string {
	v, err := db.Table("settings").WhereEq("key", key).Value[string](ctx, "value")
	if err != nil || v == "" {
		return fallback
	}
	return v
}

func SettingSet(ctx context.Context, key, value string) error {
	existing, err := db.Table("settings").WhereEq("key", key).First[Setting](ctx)
	if err != nil {
		return model.Create(ctx, &Setting{Key: key, Value: value})
	}
	return model.Update(ctx, &existing, db.Values{"value": value})
}

func envOr(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

// AppName es el nombre visible de la instalación: el ajuste app_name si
// el administrador lo cambió, si no APP_NAME del .env, si no el nombre
// por defecto de la base.
func AppName(ctx context.Context) string {
	return SettingGet(ctx, "app_name", envOr("APP_NAME", "Servidor admin"))
}

// PublicOrigin es el origen público de la instalación (esquema + host,
// sin barra final): APP_URL del .env si está definida; si no, el origen
// real de la petición (proxy con CF-Visitor o X-Forwarded-Proto, o TLS
// directo). Es la base de las URLs de OAuth y del MCP.
func PublicOrigin(r *web.Request) string {
	if u := strings.TrimRight(envOr("APP_URL", ""), "/"); u != "" {
		return u
	}
	scheme := "http"
	if r.TLS != nil {
		scheme = "https"
	}
	if cf := r.Header.Get("CF-Visitor"); strings.Contains(cf, `"scheme":"https"`) {
		scheme = "https"
	} else if proto := r.Header.Get("X-Forwarded-Proto"); proto != "" {
		scheme = strings.TrimSpace(strings.Split(proto, ",")[0])
	}
	host := r.Host
	if host == "" {
		host = "localhost"
	}
	return scheme + "://" + host
}

// AppURL construye una URL pública absoluta a partir de una ruta.
func AppURL(r *web.Request, path string) string {
	if !strings.HasPrefix(path, "/") {
		path = "/" + path
	}
	return PublicOrigin(r) + path
}
