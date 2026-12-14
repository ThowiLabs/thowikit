// Package backup crea, lista, poda y restaura respaldos de la base de
// datos SQLite en un tar.gz.
package backup

import (
	"archive/tar"
	"compress/gzip"
	"database/sql"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	_ "modernc.org/sqlite"
)

// Info describe un respaldo disponible.
type Info struct {
	Name string
	Size int64
	Date time.Time
}

func dir(storageDir string) string { return filepath.Join(storageDir, "backups") }

// Create genera un respaldo de la base de datos y poda los mayores de 7 días.
func Create(storageDir string) (*Info, error) {
	backupsDir := dir(storageDir)
	if err := os.MkdirAll(backupsDir, 0o700); err != nil {
		return nil, err
	}
	stamp := time.Now().Format("20060102-150405")
	name := "backup-" + stamp + ".tar.gz"
	final := filepath.Join(backupsDir, name)
	// Dos respaldos en el mismo segundo (crear + respaldo de seguridad al
	// restaurar) no deben pisarse: sufijo incremental si el nombre existe.
	for i := 1; ; i++ {
		if _, err := os.Stat(final); err != nil {
			break
		}
		name = fmt.Sprintf("backup-%s-%d.tar.gz", stamp, i)
		final = filepath.Join(backupsDir, name)
	}

	if _, err := os.Stat(filepath.Join(storageDir, "database.sqlite")); err != nil {
		return nil, fmt.Errorf("no se encontró la base de datos en %s", storageDir)
	}
	// Copia consistente de SQLite con VACUUM INTO.
	dbCopy := filepath.Join(backupsDir, ".database-copy.sqlite")
	os.Remove(dbCopy)
	db, err := sql.Open("sqlite", filepath.Join(storageDir, "database.sqlite"))
	if err != nil {
		return nil, err
	}
	if _, err := db.Exec("VACUUM INTO ?", dbCopy); err != nil {
		db.Close()
		return nil, fmt.Errorf("copia de la base de datos: %w", err)
	}
	db.Close()
	defer os.Remove(dbCopy)

	out, err := os.OpenFile(final, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o600)
	if err != nil {
		return nil, err
	}
	gz := gzip.NewWriter(out)
	tw := tar.NewWriter(gz)
	if err := addFile(tw, dbCopy, "database.sqlite"); err != nil {
		return nil, err
	}
	if err := tw.Close(); err != nil {
		return nil, err
	}
	if err := gz.Close(); err != nil {
		return nil, err
	}
	if err := out.Close(); err != nil {
		return nil, err
	}
	Prune(storageDir, 7*24*time.Hour)
	st, err := os.Stat(final)
	if err != nil {
		return nil, err
	}
	return &Info{Name: name, Size: st.Size(), Date: st.ModTime()}, nil
}

// List devuelve los respaldos disponibles, del más reciente al más viejo.
func List(storageDir string) []Info {
	entries, err := os.ReadDir(dir(storageDir))
	if err != nil {
		return nil
	}
	var out []Info
	for _, e := range entries {
		if e.IsDir() || !strings.HasSuffix(e.Name(), ".tar.gz") {
			continue
		}
		st, err := e.Info()
		if err != nil {
			continue
		}
		out = append(out, Info{Name: e.Name(), Size: st.Size(), Date: st.ModTime()})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Date.After(out[j].Date) })
	return out
}

// Prune borra respaldos más viejos que maxAge.
func Prune(storageDir string, maxAge time.Duration) {
	for _, b := range List(storageDir) {
		if time.Since(b.Date) > maxAge {
			os.Remove(filepath.Join(dir(storageDir), b.Name))
		}
	}
}

// Path devuelve la ruta de un respaldo por nombre (sin salir del directorio).
func Path(storageDir, name string) (string, error) {
	if name != filepath.Base(name) || !strings.HasSuffix(name, ".tar.gz") {
		return "", fmt.Errorf("nombre de respaldo inválido")
	}
	p := filepath.Join(dir(storageDir), name)
	if _, err := os.Stat(p); err != nil {
		return "", err
	}
	return p, nil
}

func addFile(tw *tar.Writer, path, name string) error {
	st, err := os.Stat(path)
	if err != nil {
		return err
	}
	hdr, err := tar.FileInfoHeader(st, "")
	if err != nil {
		return err
	}
	hdr.Name = name
	if err := tw.WriteHeader(hdr); err != nil {
		return err
	}
	f, err := os.Open(path)
	if err != nil {
		return err
	}
	defer f.Close()
	_, err = io.Copy(tw, f)
	return err
}

// Restore reemplaza la base de datos con el contenido de un
// respaldo. Antes crea un respaldo de seguridad del estado actual y
// valida el archivo (SQLite legible con tabla de migraciones). El
// proceso debe reiniciarse después para abrir la base restaurada.
func Restore(storageDir, name string) error {
	path, err := Path(storageDir, name)
	if err != nil {
		if _, serr := os.Stat(name); serr == nil {
			path = name
		} else {
			return err
		}
	}
	f, err := os.Open(path)
	if err != nil {
		return err
	}
	defer f.Close()
	gz, err := gzip.NewReader(f)
	if err != nil {
		return fmt.Errorf("respaldo ilegible: %w", err)
	}
	if err := os.MkdirAll(dir(storageDir), 0o700); err != nil {
		return err
	}
	tmp, err := os.MkdirTemp(dir(storageDir), ".restore-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(tmp)
	tr := tar.NewReader(gz)
	var total int64
	for {
		hdr, err := tr.Next()
		if err == io.EOF {
			break
		}
		if err != nil {
			return fmt.Errorf("respaldo dañado: %w", err)
		}
		clean := filepath.Clean(hdr.Name)
		if strings.HasPrefix(clean, "..") || filepath.IsAbs(clean) {
			return fmt.Errorf("ruta insegura en el respaldo: %s", hdr.Name)
		}
		total += hdr.Size
		if total > 4<<30 {
			return fmt.Errorf("respaldo demasiado grande")
		}
		target := filepath.Join(tmp, clean)
		switch hdr.Typeflag {
		case tar.TypeDir:
			if err := os.MkdirAll(target, 0o700); err != nil {
				return err
			}
		case tar.TypeReg:
			if err := os.MkdirAll(filepath.Dir(target), 0o700); err != nil {
				return err
			}
			out, err := os.OpenFile(target, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o600)
			if err != nil {
				return err
			}
			if _, err := io.Copy(out, io.LimitReader(tr, hdr.Size)); err != nil {
				out.Close()
				return err
			}
			out.Close()
		}
	}
	restoredDB := filepath.Join(tmp, "database.sqlite")
	if _, err := os.Stat(restoredDB); err != nil {
		return fmt.Errorf("el respaldo no contiene database.sqlite")
	}
	db, err := sql.Open("sqlite", restoredDB)
	if err != nil {
		return err
	}
	var n int
	qerr := db.QueryRow("SELECT COUNT(*) FROM sqlite_master WHERE type='table'").Scan(&n)
	db.Close()
	if qerr != nil || n == 0 {
		st, _ := os.Stat(restoredDB)
		var size int64
		if st != nil {
			size = st.Size()
		}
		return fmt.Errorf("la base de datos del respaldo no es válida (tablas=%d, bytes=%d, err=%v)", n, size, qerr)
	}
	// Respaldo de seguridad del estado actual antes de reemplazar
	// (solo si hay una base actual que respaldar).
	if _, err := os.Stat(filepath.Join(storageDir, "database.sqlite")); err == nil {
		if _, err := Create(storageDir); err != nil {
			return fmt.Errorf("respaldo previo a restaurar: %w", err)
		}
	}
	if err := os.Rename(restoredDB, filepath.Join(storageDir, "database.sqlite")); err != nil {
		return err
	}
	os.Remove(filepath.Join(storageDir, "database.sqlite-wal"))
	os.Remove(filepath.Join(storageDir, "database.sqlite-shm"))
	return nil
}
