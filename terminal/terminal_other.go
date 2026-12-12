//go:build !linux

package terminal

import (
	"errors"
	"os"
	"syscall"
)

// El PTY del kit es de Linux (los servidores de ThowiLabs lo son).
// En otra plataforma el paquete compila y Create devuelve error claro.
func openPTY() (master, slave *os.File, err error) {
	return nil, nil, errors.New("terminal: PTY solo disponible en Linux")
}

func setWinsize(f *os.File, cols, rows int) error {
	return errors.New("terminal: PTY solo disponible en Linux")
}

func sysprocAttr() *syscall.SysProcAttr { return &syscall.SysProcAttr{} }
