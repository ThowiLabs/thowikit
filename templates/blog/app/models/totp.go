package models

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha1"
	"encoding/base32"
	"encoding/binary"
	"fmt"
	"strings"
	"time"
)

// TOTP (RFC 6238): códigos de 6 dígitos cada 30 s, compatibles con
// Google Authenticator, 1Password, etc. Sin dependencias externas.

var totpEncoding = base32.StdEncoding.WithPadding(base32.NoPadding)

// NewTotpSecret genera una clave secreta de 160 bits en base32.
func NewTotpSecret() (string, error) {
	buf := make([]byte, 20)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	return totpEncoding.EncodeToString(buf), nil
}

// TotpURL construye la URL otpauth:// para apps autenticadoras.
func TotpURL(secret, account string) string {
	return "otpauth://totp/MCPBase:" + account + "?secret=" + secret + "&issuer=MCPBase&digits=6&period=30"
}

func totpCode(secret string, counter int64) (string, error) {
	key, err := totpEncoding.DecodeString(strings.ToUpper(strings.ReplaceAll(secret, " ", "")))
	if err != nil {
		return "", err
	}
	var msg [8]byte
	binary.BigEndian.PutUint64(msg[:], uint64(counter))
	mac := hmac.New(sha1.New, key)
	mac.Write(msg[:])
	sum := mac.Sum(nil)
	off := sum[len(sum)-1] & 0x0f
	code := (uint32(sum[off])&0x7f)<<24 | uint32(sum[off+1])<<16 | uint32(sum[off+2])<<8 | uint32(sum[off+3])
	return fmt.Sprintf("%06d", code%1000000), nil
}

// VerifyTotp acepta el código del periodo actual y los vecinos (±30 s).
func VerifyTotp(secret, code string) bool {
	code = strings.TrimSpace(code)
	if len(code) != 6 {
		return false
	}
	counter := time.Now().Unix() / 30
	for _, delta := range []int64{-1, 0, 1} {
		expected, err := totpCode(secret, counter+delta)
		if err == nil && hmac.Equal([]byte(expected), []byte(code)) {
			return true
		}
	}
	return false
}

// TotpCodeAt expone el código de un instante (pruebas y diagnóstico).
func TotpCodeAt(secret string, t time.Time) (string, error) {
	return totpCode(secret, t.Unix()/30)
}
