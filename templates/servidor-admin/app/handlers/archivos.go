package handlers

// Explorador de archivos REAL del usuario. Cada cuenta tiene su
// carpeta persistente dentro de FILES_ROOT (.env; por defecto
// <STORAGE_DIR>/files) en la subcarpeta user-<id>. Todo se confina a
// esa carpeta: rutas con .. o enlaces simbólicos que apunten fuera
// se rechazan. Límites: 25 MB por archivo subido, 200 MB por cuenta,
// edición de texto hasta 1 MB. Nada de lo subido se ejecuta: solo se
// guarda, se lista, se descarga y se edita como texto.

import (
	"archive/zip"
	"crypto/rand"
	"encoding/hex"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
)

const (
	filesMaxUpload = 25 << 20  // 25 MB por archivo
	filesMaxTotal  = 200 << 20 // 200 MB por cuenta
	filesMaxEdit   = 1 << 20   // 1 MB editable como texto
)

// filesRoot es la carpeta base configurable (FILES_ROOT en .env).
func filesRoot() string {
	if v := strings.TrimSpace(os.Getenv("FILES_ROOT")); v != "" {
		return v
	}
	return filepath.Join(storageDir(), "files")
}

// userFilesDir crea (si falta) y devuelve la carpeta del usuario.
// La primera vez deja un archivo de bienvenida para probar.
func userFilesDir(user *models.User) (string, error) {
	dir := filepath.Join(filesRoot(), "user-"+strconv.FormatInt(user.ID, 10))
	if _, err := os.Stat(dir); os.IsNotExist(err) {
		if err := os.MkdirAll(dir, 0o700); err != nil {
			return "", err
		}
		welcome := "# Tu carpeta de archivos\n\n" +
			"Esta carpeta es real y persistente: lo que subas o crees aquí se queda.\n" +
			"Prueba a editar este archivo con el editor de código (Ctrl+S guarda),\n" +
			"subir algo arrastrándolo, renombrar, descargar y eliminar.\n"
		_ = os.WriteFile(filepath.Join(dir, "bienvenida.md"), []byte(welcome), 0o600)
	}
	return dir, nil
}

// resolveFilePath confina rel dentro de root. Devuelve la ruta
// absoluta y la ruta relativa limpia (con / como separador).
func resolveFilePath(root, rel string) (abs, clean string, err error) {
	rel = strings.TrimSpace(strings.ReplaceAll(rel, "\\", "/"))
	rel = strings.TrimPrefix(rel, "/")
	clean = filepath.ToSlash(filepath.Clean("/" + rel))[1:]
	if clean == "." {
		clean = ""
	}
	abs = filepath.Join(root, filepath.FromSlash(clean))
	rootAbs, err := filepath.EvalSymlinks(root)
	if err != nil {
		rootAbs, _ = filepath.Abs(root)
	}
	// Si el destino existe, su ruta real también debe quedar dentro
	// (un enlace simbólico no puede sacar al usuario de su carpeta).
	if real, e := filepath.EvalSymlinks(abs); e == nil {
		if real != rootAbs && !strings.HasPrefix(real, rootAbs+string(os.PathSeparator)) {
			return "", "", fmt.Errorf("ruta fuera de tu carpeta")
		}
		abs = real
	} else if abs != root && !strings.HasPrefix(abs, root+string(os.PathSeparator)) {
		return "", "", fmt.Errorf("ruta fuera de tu carpeta")
	}
	return abs, clean, nil
}

func validFileName(name string) bool {
	name = strings.TrimSpace(name)
	if name == "" || name == "." || name == ".." || len(name) > 120 {
		return false
	}
	return !strings.ContainsAny(name, "/\\\x00")
}

func filesUsed(root string) int64 {
	var total int64
	_ = filepath.WalkDir(root, func(_ string, d os.DirEntry, err error) error {
		if err == nil && !d.IsDir() {
			if info, e := d.Info(); e == nil {
				total += info.Size()
			}
		}
		return nil
	})
	return total
}

func filesContext(r *web.Request) (*models.User, string, *web.Response) {
	user := models.CurrentUser(r)
	if user == nil {
		return nil, "", kitJSONError(401, "Inicia sesión.")
	}
	dir, err := userFilesDir(user)
	if err != nil {
		return nil, "", kitJSONError(500, "No se pudo abrir tu carpeta de archivos.")
	}
	return user, dir, nil
}

type fileEntry struct {
	Name     string `json:"name"`
	Path     string `json:"path"`
	Dir      bool   `json:"dir"`
	Size     int64  `json:"size"`
	Modified string `json:"modified"`
	Editable bool   `json:"editable"`
}

func isEditable(name string, size int64) bool {
	if size > filesMaxEdit {
		return false
	}
	switch strings.ToLower(filepath.Ext(name)) {
	case ".txt", ".md", ".json", ".csv", ".html", ".htm", ".css", ".js", ".ts",
		".go", ".py", ".php", ".sh", ".yml", ".yaml", ".toml", ".ini", ".env",
		".xml", ".svg", ".sql", ".log", "":
		return true
	}
	return false
}

// MyFilesList lista una carpeta de la cuenta.
func MyFilesList(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil {
		return fail
	}
	abs, clean, err := resolveFilePath(root, r.URL.Query().Get("path"))
	if err != nil {
		return kitJSONError(400, err.Error())
	}
	entries, err := os.ReadDir(abs)
	if err != nil {
		return kitJSONError(404, "Esa carpeta no existe.")
	}
	items := []fileEntry{}
	for _, e := range entries {
		info, err := e.Info()
		if err != nil {
			continue
		}
		p := e.Name()
		if clean != "" {
			p = clean + "/" + e.Name()
		}
		items = append(items, fileEntry{
			Name: e.Name(), Path: p, Dir: e.IsDir(), Size: info.Size(),
			Modified: info.ModTime().Format(time.RFC3339),
			Editable: !e.IsDir() && isEditable(e.Name(), info.Size()),
		})
	}
	sort.Slice(items, func(i, j int) bool {
		if items[i].Dir != items[j].Dir {
			return items[i].Dir
		}
		return strings.ToLower(items[i].Name) < strings.ToLower(items[j].Name)
	})
	return web.JSON(map[string]any{
		"path": clean, "items": items,
		"used": filesUsed(root), "quota": int64(filesMaxTotal),
	})
}

// MyFileContent devuelve el texto de un archivo editable.
func MyFileContent(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil {
		return fail
	}
	abs, clean, err := resolveFilePath(root, r.URL.Query().Get("path"))
	if err != nil || clean == "" {
		return kitJSONError(400, "Ruta no válida.")
	}
	info, err := os.Stat(abs)
	if err != nil || info.IsDir() {
		return kitJSONError(404, "Ese archivo no existe.")
	}
	if info.Size() > filesMaxEdit {
		return kitJSONError(413, "El archivo supera 1 MB; descárgalo para verlo.")
	}
	data, err := os.ReadFile(abs)
	if err != nil {
		return kitJSONError(500, "No se pudo leer el archivo.")
	}
	if bytes.IndexByte(data, 0) >= 0 || !utf8.Valid(data) {
		return kitJSONError(415, "Es un archivo binario; no se puede editar como texto.")
	}
	return web.JSON(map[string]any{"path": clean, "content": string(data)})
}

// MyFileDownload descarga un archivo de la cuenta.
func MyFileDownload(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil {
		return fail
	}
	abs, clean, err := resolveFilePath(root, r.URL.Query().Get("path"))
	if err != nil || clean == "" {
		return web.Abort(400)
	}
	info, err := os.Stat(abs)
	if err != nil || info.IsDir() {
		return web.Abort(404)
	}
	return web.File(abs)
}

type fileAction struct {
	Path    string `json:"path"`
	Name    string `json:"name"`
	NewName string `json:"newName"`
	Dir     bool   `json:"dir"`
	Content string   `json:"content"`
	Paths   []string `json:"paths"`
	Dest    string   `json:"dest"`
}

func decodeFileAction(r *web.Request) fileAction {
	var a fileAction
	if r.Body != nil {
		_ = json.NewDecoder(io.LimitReader(r.Body, filesMaxEdit+64<<10)).Decode(&a)
	}
	return a
}

// MyFileCreate crea un archivo vacío o una carpeta.
func MyFileCreate(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil {
		return fail
	}
	a := decodeFileAction(r)
	if !validFileName(a.Name) {
		return kitJSONError(400, "Nombre no válido.")
	}
	dirAbs, clean, err := resolveFilePath(root, a.Path)
	if err != nil {
		return kitJSONError(400, err.Error())
	}
	target := filepath.Join(dirAbs, strings.TrimSpace(a.Name))
	if _, err := os.Stat(target); err == nil {
		return kitJSONError(409, "Ya existe algo con ese nombre.")
	}
	if a.Dir {
		err = os.Mkdir(target, 0o700)
	} else {
		var f *os.File
		f, err = os.OpenFile(target, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
		if err == nil {
			_ = f.Close()
		}
	}
	if err != nil {
		return kitJSONError(500, "No se pudo crear.")
	}
	p := strings.TrimSpace(a.Name)
	if clean != "" {
		p = clean + "/" + p
	}
	return web.JSON(map[string]any{"ok": true, "path": p})
}

// MyFileSave guarda el contenido editado de un archivo de texto.
func MyFileSave(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil {
		return fail
	}
	a := decodeFileAction(r)
	if len(a.Content) > filesMaxEdit {
		return kitJSONError(413, "El contenido supera 1 MB.")
	}
	abs, clean, err := resolveFilePath(root, a.Path)
	if err != nil || clean == "" {
		return kitJSONError(400, "Ruta no válida.")
	}
	info, err := os.Stat(abs)
	if err != nil || info.IsDir() {
		return kitJSONError(404, "Ese archivo no existe.")
	}
	if err := os.WriteFile(abs, []byte(a.Content), 0o600); err != nil {
		return kitJSONError(500, "No se pudo guardar.")
	}
	return web.JSON(map[string]bool{"ok": true})
}

// MyFileRename renombra dentro de la misma carpeta.
func MyFileRename(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil {
		return fail
	}
	a := decodeFileAction(r)
	if !validFileName(a.NewName) {
		return kitJSONError(400, "Nombre no válido.")
	}
	abs, clean, err := resolveFilePath(root, a.Path)
	if err != nil || clean == "" {
		return kitJSONError(400, "Ruta no válida.")
	}
	if _, err := os.Stat(abs); err != nil {
		return kitJSONError(404, "Eso ya no existe.")
	}
	target := filepath.Join(filepath.Dir(abs), strings.TrimSpace(a.NewName))
	if _, err := os.Stat(target); err == nil {
		return kitJSONError(409, "Ya existe algo con ese nombre.")
	}
	if err := os.Rename(abs, target); err != nil {
		return kitJSONError(500, "No se pudo renombrar.")
	}
	return web.JSON(map[string]bool{"ok": true})
}

// MyFileCopy crea una copia del archivo o carpeta en la misma
// carpeta: "nombre (copia).ext", "nombre (copia 2).ext"...
func MyFileCopy(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil {
		return fail
	}
	a := decodeFileAction(r)
	abs, clean, err := resolveFilePath(root, a.Path)
	if err != nil || clean == "" {
		return kitJSONError(400, "Ruta no válida.")
	}
	info, err := os.Stat(abs)
	if err != nil {
		return kitJSONError(404, "Eso ya no existe.")
	}
	// La copia cuenta en la cuota como todo lo demás.
	size := filesUsed(abs)
	if !info.IsDir() {
		size = info.Size()
	}
	if filesUsed(root)+size > filesMaxTotal {
		return kitJSONError(413, "No cabe en tu espacio: la copia supera tu cuota.")
	}
	base := filepath.Base(abs)
	ext := filepath.Ext(base)
	stem := strings.TrimSuffix(base, ext)
	if info.IsDir() {
		stem, ext = base, ""
	}
	var target string
	for i := 1; ; i++ {
		suffix := " (copia)"
		if i > 1 {
			suffix = fmt.Sprintf(" (copia %d)", i)
		}
		target = filepath.Join(filepath.Dir(abs), stem+suffix+ext)
		if _, err := os.Stat(target); os.IsNotExist(err) {
			break
		}
	}
	if err := copyFileTree(abs, target); err != nil {
		_ = os.RemoveAll(target)
		return kitJSONError(500, "No se pudo crear la copia.")
	}
	rel, _ := filepath.Rel(root, target)
	return web.JSON(map[string]any{"ok": true, "path": filepath.ToSlash(rel)})
}

func copyFileTree(src, dst string) error {
	info, err := os.Lstat(src)
	if err != nil {
		return err
	}
	if info.Mode()&os.ModeSymlink != 0 {
		return fmt.Errorf("no se copian enlaces simbólicos")
	}
	if info.IsDir() {
		if err := os.MkdirAll(dst, 0o700); err != nil {
			return err
		}
		entries, err := os.ReadDir(src)
		if err != nil {
			return err
		}
		for _, e := range entries {
			if err := copyFileTree(filepath.Join(src, e.Name()), filepath.Join(dst, e.Name())); err != nil {
				return err
			}
		}
		return nil
	}
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		out.Close()
		return err
	}
	return out.Close()
}

// MyFileDelete elimina un archivo o una carpeta con su contenido.
func MyFileDelete(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil {
		return fail
	}
	a := decodeFileAction(r)
	abs, clean, err := resolveFilePath(root, a.Path)
	if err != nil || clean == "" {
		return kitJSONError(400, "No puedes eliminar tu carpeta raíz.")
	}
	if err := os.RemoveAll(abs); err != nil {
		return kitJSONError(500, "No se pudo eliminar.")
	}
	return web.JSON(map[string]bool{"ok": true})
}

// MyFileUpload sube uno o varios archivos a la carpeta indicada
// (?path=carpeta). Campo multipart: file o files.
func MyFileUpload(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil {
		return fail
	}
	var form struct {
		File  *web.Upload   `json:"file"`
		Files []*web.Upload `json:"files"`
	}
	if err := r.BindInto(&form); err != nil {
		return kitJSONError(400, "Subida no válida.")
	}
	uploads := form.Files
	if form.File != nil {
		uploads = append(uploads, form.File)
	}
	if len(uploads) == 0 {
		return kitJSONError(400, "No llegó ningún archivo.")
	}
	dirAbs, _, err := resolveFilePath(root, r.URL.Query().Get("path"))
	if err != nil {
		return kitJSONError(400, err.Error())
	}
	used := filesUsed(root)
	saved := []string{}
	for _, up := range uploads {
		name := filepath.Base(strings.TrimSpace(up.Name))
		if !validFileName(name) {
			return kitJSONError(400, "Nombre de archivo no válido: "+name)
		}
		if up.Size > filesMaxUpload {
			return kitJSONError(413, name+" supera los 25 MB.")
		}
		if used+up.Size > filesMaxTotal {
			return kitJSONError(413, "Tu carpeta llegó al límite de 200 MB.")
		}
		target := filepath.Join(dirAbs, name)
		// No sobrescribir: «foto.png» -> «foto (1).png».
		for i := 1; ; i++ {
			if _, err := os.Stat(target); os.IsNotExist(err) {
				break
			}
			ext := filepath.Ext(name)
			target = filepath.Join(dirAbs, fmt.Sprintf("%s (%d)%s",
				strings.TrimSuffix(name, ext), i, ext))
		}
		src, err := up.Open()
		if err != nil {
			return kitJSONError(500, "No se pudo leer la subida.")
		}
		dst, err := os.OpenFile(target, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
		if err == nil {
			_, err = io.Copy(dst, io.LimitReader(src, filesMaxUpload+1))
			_ = dst.Close()
		}
		_ = src.Close()
		if err != nil {
			_ = os.Remove(target)
			return kitJSONError(500, "No se pudo guardar "+name+".")
		}
		used += up.Size
		saved = append(saved, filepath.Base(target))
	}
	return web.JSON(map[string]any{"ok": true, "saved": saved})
}
// MyFoldersList devuelve todas las carpetas del usuario (para Mover a).
func MyFoldersList(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil {
		return fail
	}
	folders := []string{}
	_ = filepath.WalkDir(root, func(p string, d os.DirEntry, err error) error {
		if err != nil || !d.IsDir() || p == root {
			return nil
		}
		rel, _ := filepath.Rel(root, p)
		folders = append(folders, filepath.ToSlash(rel))
		return nil
	})
	sort.Strings(folders)
	return web.JSON(map[string]any{"folders": folders})
}

// MyFilesMove mueve archivos/carpetas a otra carpeta ("" = raíz).
// Conflictos de nombre se resuelven con sufijo " (1)".
func MyFilesMove(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil {
		return fail
	}
	a := decodeFileAction(r)
	destAbs, destClean, err := resolveFilePath(root, a.Dest)
	if err != nil {
		return kitJSONError(400, "Carpeta destino no válida.")
	}
	if info, err := os.Stat(destAbs); err != nil || !info.IsDir() {
		return kitJSONError(404, "La carpeta destino ya no existe.")
	}
	moved := 0
	for _, p := range a.Paths {
		abs, clean, err := resolveFilePath(root, p)
		if err != nil || clean == "" {
			continue
		}
		if destClean == clean || strings.HasPrefix(destClean, clean+"/") {
			continue // no mover una carpeta dentro de sí misma
		}
		if filepath.Dir(clean) == destClean || (filepath.Dir(clean) == "." && destClean == "") {
			continue // ya está ahí
		}
		target := filepath.Join(destAbs, filepath.Base(abs))
		if _, err := os.Stat(target); err == nil {
			ext := filepath.Ext(target)
			stem := strings.TrimSuffix(target, ext)
			for i := 1; ; i++ {
				candidate := fmt.Sprintf("%s (%d)%s", stem, i, ext)
				if _, err := os.Stat(candidate); os.IsNotExist(err) {
					target = candidate
					break
				}
			}
		}
		if err := os.Rename(abs, target); err == nil {
			moved++
		}
	}
	return web.JSON(map[string]any{"ok": true, "moved": moved})
}

// Trabajos de compresión ZIP con progreso real: se crea en segundo
// plano a un temporal y el cliente consulta el avance.
type zipJob struct {
	owner int64
	total int64
	done  int64
	file  string
	err   string
	ready bool
}

var zipJobs = struct {
	sync.Mutex
	m map[string]*zipJob
}{m: map[string]*zipJob{}}

// MyFilesZipStart arranca la compresión y devuelve el id del trabajo.
func MyFilesZipStart(r *web.Request) *web.Response {
	user, root, fail := filesContext(r)
	if fail != nil {
		return fail
	}
	a := decodeFileAction(r)
	if len(a.Paths) == 0 {
		return kitJSONError(400, "Nada seleccionado.")
	}
	type entry struct{ abs, name string }
	var entries []entry
	var total int64
	for _, p := range a.Paths {
		abs, clean, err := resolveFilePath(root, p)
		if err != nil || clean == "" {
			continue
		}
		base := filepath.Base(abs)
		_ = filepath.WalkDir(abs, func(path string, d os.DirEntry, err error) error {
			if err != nil || d.IsDir() {
				return nil
			}
			rel, _ := filepath.Rel(abs, path)
			name := base
			if rel != "." {
				name = filepath.Join(base, rel)
			}
			if info, err := d.Info(); err == nil {
				total += info.Size()
			}
			entries = append(entries, entry{abs: path, name: filepath.ToSlash(name)})
			return nil
		})
	}
	if len(entries) == 0 {
		return kitJSONError(400, "Nada que comprimir.")
	}
	raw := make([]byte, 16)
	_, _ = rand.Read(raw)
	id := hex.EncodeToString(raw)
	job := &zipJob{owner: user.ID, total: total}
	zipJobs.Lock()
	zipJobs.m[id] = job
	zipJobs.Unlock()
	go func() {
		tmp, err := os.CreateTemp("", "thowikit-zip-*.zip")
		if err != nil {
			zipJobs.Lock(); job.err = "No se pudo crear el ZIP."; zipJobs.Unlock()
			return
		}
		zw := zip.NewWriter(tmp)
		for _, e := range entries {
			w, err := zw.Create(e.name)
			if err != nil {
				continue
			}
			f, err := os.Open(e.abs)
			if err != nil {
				continue
			}
			n, _ := io.Copy(w, f)
			f.Close()
			zipJobs.Lock(); job.done += n; zipJobs.Unlock()
		}
		_ = zw.Close()
		_ = tmp.Close()
		zipJobs.Lock()
		job.file = tmp.Name()
		job.done = job.total
		job.ready = true
		zipJobs.Unlock()
		time.AfterFunc(10*time.Minute, func() {
			zipJobs.Lock()
			if j, ok := zipJobs.m[id]; ok {
				_ = os.Remove(j.file)
				delete(zipJobs.m, id)
			}
			zipJobs.Unlock()
		})
	}()
	return web.JSON(map[string]any{"id": id, "total": total})
}

func zipJobFor(r *web.Request) (*zipJob, string, *web.Response) {
	user, _, fail := filesContext(r)
	if fail != nil {
		return nil, "", fail
	}
	id := r.URL.Query().Get("id")
	zipJobs.Lock()
	job, ok := zipJobs.m[id]
	zipJobs.Unlock()
	if !ok || job.owner != user.ID {
		return nil, "", kitJSONError(404, "Esa compresión ya no existe.")
	}
	return job, id, nil
}

// MyFilesZipStatus devuelve el avance de la compresión.
func MyFilesZipStatus(r *web.Request) *web.Response {
	job, _, fail := zipJobFor(r)
	if fail != nil {
		return fail
	}
	zipJobs.Lock()
	defer zipJobs.Unlock()
	percent := 100
	if job.total > 0 {
		percent = int(job.done * 100 / job.total)
	}
	return web.JSON(map[string]any{"percent": percent, "ready": job.ready, "error": job.err})
}

// MyFilesZipDownload entrega el ZIP ya comprimido y lo borra.
func MyFilesZipDownload(r *web.Request) *web.Response {
	job, id, fail := zipJobFor(r)
	if fail != nil {
		return fail
	}
	zipJobs.Lock()
	ready, file := job.ready, job.file
	if ready {
		delete(zipJobs.m, id)
	}
	zipJobs.Unlock()
	if !ready {
		return kitJSONError(409, "Todavía se está comprimiendo.")
	}
	data, err := os.ReadFile(file)
	_ = os.Remove(file)
	if err != nil {
		return kitJSONError(500, "No se pudo leer el ZIP.")
	}
	return web.Attachment("archivos.zip", bytes.NewReader(data))
}
// MyPhotosList lista fotos y videos de toda la cuenta (recursivo),
// para la página Fotos tipo Google Photos.
func MyPhotosList(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil {
		return fail
	}
	items := []fileEntry{}
	_ = filepath.WalkDir(root, func(p string, d os.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return nil
		}
		switch strings.ToLower(filepath.Ext(d.Name())) {
		case ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".avif", ".bmp", ".ico",
			".mp4", ".webm", ".mov", ".m4v", ".ogv":
		default:
			return nil
		}
		info, err := d.Info()
		if err != nil {
			return nil
		}
		rel, _ := filepath.Rel(root, p)
		items = append(items, fileEntry{
			Name: d.Name(), Path: filepath.ToSlash(rel), Size: info.Size(),
			Modified: info.ModTime().Format(time.RFC3339),
		})
		return nil
	})
	sort.Slice(items, func(i, j int) bool { return items[i].Modified > items[j].Modified })
	return web.JSON(map[string]any{"items": items})
}

// --- Papelera (opcional), búsqueda en contenido y descomprimir ZIP ---

func MyFileTrash(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil { return fail }
	a := decodeFileAction(r)
	abs, clean, err := resolveFilePath(root, a.Path)
	if err != nil || clean == "" { return kitJSONError(400, "Ruta no válida.") }
	trash := filepath.Join(root, ".papelera")
	if err := os.MkdirAll(trash, 0o700); err != nil { return kitJSONError(500, "No se pudo crear la papelera.") }
	dest := filepath.Join(trash, filepath.Base(clean))
	for i := 1; ; i++ {
		if _, err := os.Lstat(dest); os.IsNotExist(err) { break }
		ext := filepath.Ext(clean)
		dest = filepath.Join(trash, strings.TrimSuffix(filepath.Base(clean), ext)+" ("+strconv.Itoa(i)+")"+ext)
	}
	if err := os.Rename(abs, dest); err != nil { return kitJSONError(500, "No se pudo mover a la papelera.") }
	return web.JSON(map[string]bool{"ok": true})
}

func MyTrashList(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil { return fail }
	entries, _ := os.ReadDir(filepath.Join(root, ".papelera"))
	items := []map[string]any{}
	for _, e := range entries {
		info, _ := e.Info()
		size := int64(0)
		if info != nil { size = info.Size() }
		items = append(items, map[string]any{"name": e.Name(), "dir": e.IsDir(), "size": size})
	}
	return web.JSON(map[string]any{"items": items})
}

func MyTrashRestore(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil { return fail }
	a := decodeFileAction(r)
	name := filepath.Base(a.Path)
	src := filepath.Join(root, ".papelera", name)
	dest := filepath.Join(root, name)
	if _, err := os.Lstat(dest); err == nil { return kitJSONError(409, "Ya existe un elemento con ese nombre.") }
	if err := os.Rename(src, dest); err != nil { return kitJSONError(500, "No se pudo restaurar.") }
	return web.JSON(map[string]bool{"ok": true})
}

func MyTrashEmpty(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil { return fail }
	_ = os.RemoveAll(filepath.Join(root, ".papelera"))
	return web.JSON(map[string]bool{"ok": true})
}

func MyFilesSearch(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil { return fail }
	q := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("q")))
	if q == "" { return web.JSON(map[string]any{"items": []any{}}) }
	items := []map[string]any{}
	_ = filepath.WalkDir(root, func(path string, d os.DirEntry, err error) error {
		if err != nil || len(items) >= 50 { return nil }
		rel, _ := filepath.Rel(root, path)
		if strings.HasPrefix(rel, ".papelera") { if d.IsDir() { return filepath.SkipDir }; return nil }
		if d.IsDir() { return nil }
		info, _ := d.Info()
		if info == nil || info.Size() > 1<<20 { return nil }
		data, err := os.ReadFile(path)
		if err != nil { return nil }
		if strings.Contains(strings.ToLower(string(data)), q) {
			items = append(items, map[string]any{"path": filepath.ToSlash(rel), "name": d.Name(), "size": info.Size()})
		}
		return nil
	})
	return web.JSON(map[string]any{"items": items})
}

func MyFileUnzip(r *web.Request) *web.Response {
	_, root, fail := filesContext(r)
	if fail != nil { return fail }
	a := decodeFileAction(r)
	abs, clean, err := resolveFilePath(root, a.Path)
	if err != nil || !strings.HasSuffix(strings.ToLower(clean), ".zip") { return kitJSONError(400, "Elige un archivo .zip.") }
	zr, err := zip.OpenReader(abs)
	if err != nil { return kitJSONError(400, "ZIP no válido.") }
	defer zr.Close()
	destDir := filepath.Join(filepath.Dir(abs), strings.TrimSuffix(filepath.Base(clean), filepath.Ext(clean)))
	if err := os.MkdirAll(destDir, 0o700); err != nil { return kitJSONError(500, "No se pudo crear la carpeta.") }
	count := 0
	for _, f := range zr.File {
		if count >= 500 { break }
		target := filepath.Join(destDir, f.Name)
		if !strings.HasPrefix(target, destDir+string(os.PathSeparator)) { continue }
		if f.FileInfo().IsDir() { _ = os.MkdirAll(target, 0o700); continue }
		if f.UncompressedSize64 > 25<<20 { continue }
		_ = os.MkdirAll(filepath.Dir(target), 0o700)
		rc, err := f.Open(); if err != nil { continue }
		out, err := os.OpenFile(target, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o600)
		if err == nil { _, _ = io.Copy(out, io.LimitReader(rc, 25<<20)); out.Close(); count++ }
		rc.Close()
	}
	return web.JSON(map[string]any{"ok": true, "extracted": count})
}
