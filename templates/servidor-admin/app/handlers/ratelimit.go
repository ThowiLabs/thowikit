package handlers

import (
	"strconv"
	"sync"
	"time"

	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
)

// Límite de intentos por IP para setup, login y 2FA. El máximo por hora
// lo configura el administrador (Admin · Sistema); defecto 5.
const attemptWindow = time.Hour

var (
	rateMu     sync.Mutex
	rateCached int
	rateAt     time.Time
)

func maxAttempts(r *web.Request) int {
	rateMu.Lock()
	defer rateMu.Unlock()
	if rateCached > 0 && time.Since(rateAt) < 30*time.Second {
		return rateCached
	}
	n := 5
	if v, err := strconv.Atoi(models.SettingGet(r, "rate_limit_per_hour", "5")); err == nil && v >= 1 && v <= 60 {
		n = v
	}
	rateCached = n
	rateAt = time.Now()
	return n
}

var (
	attemptsMu sync.Mutex
	attempts   = map[string][]time.Time{}
)

func attemptKey(r *web.Request, action string) string {
	return action + "|" + r.IP()
}

// tooManyAttempts dice si la IP agotó sus intentos en la ventana.
func tooManyAttempts(r *web.Request, action string) bool {
	attemptsMu.Lock()
	defer attemptsMu.Unlock()
	return len(recent(attemptKey(r, action))) >= maxAttempts(r)
}

func recordFailure(r *web.Request, action string) {
	attemptsMu.Lock()
	defer attemptsMu.Unlock()
	k := attemptKey(r, action)
	attempts[k] = append(recent(k), time.Now())
}

func clearFailures(r *web.Request, action string) {
	attemptsMu.Lock()
	defer attemptsMu.Unlock()
	delete(attempts, attemptKey(r, action))
}

func recent(key string) []time.Time {
	cutoff := time.Now().Add(-attemptWindow)
	kept := attempts[key][:0]
	for _, t := range attempts[key] {
		if t.After(cutoff) {
			kept = append(kept, t)
		}
	}
	attempts[key] = kept
	return kept
}
