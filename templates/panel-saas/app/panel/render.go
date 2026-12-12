package panel

import (
	"bytes"
	"embed"
	"html/template"
	"sync"
)

//go:embed templates
var templatesFS embed.FS

var parsed sync.Map // clave de página -> *template.Template

// Render genera el HTML de una página del panel con el mismo motor de
// plantillas del prototipo estático (layouts + parciales + página).
func Render(p PageDef, d PageData) (string, error) {
	t, err := load(p)
	if err != nil {
		return "", err
	}
	layout := "base"
	if p.Auth {
		layout = "auth"
	}
	var buf bytes.Buffer
	if err := t.ExecuteTemplate(&buf, layout, d); err != nil {
		return "", err
	}
	return buf.String(), nil
}

func load(p PageDef) (*template.Template, error) {
	if v, ok := parsed.Load(p.Key); ok {
		return v.(*template.Template), nil
	}
	t, err := template.New("base").
		Funcs(template.FuncMap{"dict": dict}).
		ParseFS(templatesFS,
			"templates/layouts/*.html",
			"templates/partials/*.html",
			"templates/pages/"+p.File)
	if err != nil {
		return nil, err
	}
	parsed.Store(p.Key, t)
	return t, nil
}
