package handlers

import (
	"html"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	altcha "github.com/altcha-org/altcha-lib-go"
	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
)

// Puerta de prueba de trabajo (ALTCHA): el navegador resuelve un reto
// criptográfico invisible antes de acceder. Detiene herramientas automáticas
// (wget, scrapers, espejados) sin puzzles ni servicios externos: todo corre
// en este servidor con la librería oficial de ALTCHA para Go.

func powSecret(r *web.Request) string {
	s := models.SettingGet(r, "pow_secret", "")
	if s == "" {
		b := make([]byte, 32)
		_, _ = rand.Read(b)
		s = hex.EncodeToString(b)
		_ = models.SettingSet(r, "pow_secret", s)
	}
	return s
}

func powDifficulty(scope string) int64 {
	switch {
	case strings.HasPrefix(scope, "preview"):
		return 200000
	case strings.HasPrefix(scope, "form"):
		return 40000
	default:
		return 90000
	}
}

// PowChallenge emite un reto ALTCHA firmado para el alcance pedido.
func PowChallenge(r *web.Request) *web.Response {
	scope := r.URL.Query().Get("scope")
	if scope == "" {
		scope = "site"
	}
	exp := time.Now().Add(5 * time.Minute)
	ch, err := altcha.CreateChallenge(altcha.ChallengeOptions{
		HMACKey:   powSecret(r),
		MaxNumber: powDifficulty(scope),
		Expires:   &exp,
	})
	if err != nil {
		return web.Text("error").WithStatus(500)
	}
	body, _ := json.Marshal(map[string]any{
		"algorithm": ch.Algorithm, "challenge": ch.Challenge,
		"maxNumber": ch.MaxNumber, "salt": ch.Salt, "signature": ch.Signature,
		"scope": scope,
	})
	return web.Text(string(body)).WithHeader("Content-Type", "application/json").WithHeader("Cache-Control", "no-store")
}

func powCookieName(scope string) string {
	if strings.HasPrefix(scope, "preview") {
		return "app_pow_preview"
	}
	return "app_pow_site"
}

func powBind(r *web.Request) string {
	sum := sha256.Sum256([]byte(r.RemoteAddr + "|" + r.Header.Get("User-Agent")))
	return hex.EncodeToString(sum[:])[:16]
}

func powSign(r *web.Request, scope string, exp int64) string {
	mac := hmac.New(sha256.New, []byte(powSecret(r)))
	fmt.Fprintf(mac, "%s|%d|%s", scope, exp, powBind(r))
	return hex.EncodeToString(mac.Sum(nil))
}

func powPassed(r *web.Request, scope string) bool {
	name := powCookieName(scope)
	value := ""
	for _, c := range r.Cookies() {
		if c.Name == name {
			value = c.Value
		}
	}
	if value == "" {
		for _, part := range strings.Split(r.Header.Get("Cookie"), ";") {
			kv := strings.SplitN(strings.TrimSpace(part), "=", 2)
			if len(kv) == 2 && kv[0] == name {
				value = kv[1]
			}
		}
	}
	parts := strings.Split(value, ".")
	if len(parts) != 3 {
		return false
	}
	gotScope, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil || string(gotScope) != scope {
		return false
	}
	exp, err := strconv.ParseInt(parts[1], 10, 64)
	if err != nil || time.Now().Unix() > exp {
		return false
	}
	return hmac.Equal([]byte(parts[2]), []byte(powSign(r, scope, exp)))
}

// PowVerify valida la solución ALTCHA, pone la cookie firmada y regresa.
func PowVerify(r *web.Request) *web.Response {
	scope := r.FormValue("scope")
	payload := r.FormValue("payload")
	ret := r.FormValue("return")
	if ret == "" || !strings.HasPrefix(ret, "/") || strings.HasPrefix(ret, "//") || strings.Contains(ret, "\\") {
		ret = "/"
	}
	ok, err := altcha.VerifySolution(payload, powSecret(r), true)
	if err != nil || !ok {
		return web.HTML(powGatePage(scope, ret, "La verificación no se completó. Inténtalo de nuevo."))
	}
	maxAge := 86400
	if strings.HasPrefix(scope, "preview") {
		maxAge = 3600
	}
	exp := time.Now().Add(time.Duration(maxAge) * time.Second).Unix()
	value := base64.RawURLEncoding.EncodeToString([]byte(scope)) + "." + strconv.FormatInt(exp, 10) + "." + powSign(r, scope, exp)
	cookie := &http.Cookie{Name: powCookieName(scope), Value: value, Path: "/", MaxAge: maxAge, HttpOnly: true, SameSite: http.SameSiteLaxMode}
	return web.Redirect(ret).WithHeader("Set-Cookie", cookie.String())
}

const extractionNotice = "Este sitio está protegido contra la descarga o copia automatizada."

func powGatePage(scope, ret, note string) string {
	if note == "" {
		note = "Tu navegador está resolviendo una verificación rápida para confirmar que eres una persona. Toma un segundo."
	}
	return "<!doctype html><html lang=\"es\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><meta name=\"robots\" content=\"noindex\"><title>Verificando</title><style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100dvh;margin:0;background:#fafafa;color:#171717}main{text-align:center;padding:24px;max-width:520px}h1{font-size:26px}p{color:#525252}.spin{width:44px;height:44px;margin:22px auto;border:4px solid #e5e5e5;border-top-color:#0071e3;border-radius:50%;animation:g 1s linear infinite}@keyframes g{to{transform:rotate(360deg)}}small{color:#737373}</style></head><body><main><h1>Verificando que eres humano</h1><div class=\"spin\" role=\"status\" aria-label=\"Verificando\"></div><p id=\"powStatus\">" + html.EscapeString(note) + "</p><p><small>" + extractionNotice + "</small></p><noscript><p>Activa JavaScript para continuar.</p></noscript></main><div id=\"pow\" data-scope=\"" + html.EscapeString(scope) + "\" data-return=\"" + html.EscapeString(ret) + "\"></div><script src=\"/pow/solver.js\"></script></body></html>"
}

func powGateResponse(scope, ret string) *web.Response {
	return web.HTML(powGatePage(scope, ret, "")).WithHeader("X-Robots-Tag", "noindex").WithHeader("Cache-Control", "no-store")
}

const powSolverJS = `// Resuelve el reto ALTCHA (prueba de trabajo) y regresa a la página.
(function () {
  var el = document.getElementById("pow");
  var status = document.getElementById("powStatus");
  if (!el) return;
  var scope = el.dataset.scope || "site";
  var ret = el.dataset.return || "/";

  // SHA-256 síncrono de respaldo cuando WebCrypto no está disponible.
  function sha256hexSync(ascii) {
    function rr(v, a) { return (v >>> a) | (v << (32 - a)); }
    var mathPow = Math.pow, maxWord = mathPow(2, 32);
    var i, j, result = '';
    var words = [], asciiBitLength = ascii.length * 8;
    var hash = sha256hexSync.h = sha256hexSync.h || [], k = sha256hexSync.k = sha256hexSync.k || [];
    var primeCounter = k.length, isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii.length % 64 - 56) ascii += '\x00';
    for (i = 0; i < ascii.length; i++) {
      j = ascii.charCodeAt(i);
      if (j >> 8) return '';
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (j = 0; j < words.length;) {
      var w = words.slice(j, j += 16), oldHash = hash;
      hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15], w2 = w[i - 2];
        var a = hash[0], e = hash[4];
        var temp1 = hash[7]
          + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25))
          + ((e & hash[5]) ^ ((~e) & hash[6]))
          + k[i]
          + (w[i] = (i < 16) ? w[i] : (w[i - 16]
            + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3))
            + w[i - 7]
            + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
        var temp2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22))
          + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  function hex(buf) {
    return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }
  async function solve(ch) {
    if (!(window.crypto && crypto.subtle)) {
      for (var n = 0; n <= ch.maxNumber; n++) {
        if (sha256hexSync(ch.salt + n) === ch.challenge) return n;
      }
      return -1;
    }
    var enc = new TextEncoder();
    var batch = 256;
    for (var start = 0; start <= ch.maxNumber; start += batch) {
      var jobs = [];
      for (var i = 0; i < batch && start + i <= ch.maxNumber; i++) {
        (function (n) {
          jobs.push(crypto.subtle.digest("SHA-256", enc.encode(ch.salt + n)).then(function (h) { return hex(h) === ch.challenge ? n : -1; }));
        })(start + i);
      }
      var results = await Promise.all(jobs);
      for (var j = 0; j < results.length; j++) {
        if (results[j] >= 0) return results[j];
      }
    }
    return -1;
  }
  (async function () {
    try {
      var res = await fetch("/pow/challenge?scope=" + encodeURIComponent(scope), { cache: "no-store" });
      var ch = await res.json();
      var started = Date.now();
      var number = await solve(ch);
      if (number < 0) throw new Error("sin solución");
      var payload = btoa(JSON.stringify({
        algorithm: ch.algorithm, challenge: ch.challenge, number: number,
        salt: ch.salt, signature: ch.signature, took: Date.now() - started
      }));
      var form = document.createElement("form");
      form.method = "post";
      form.action = "/pow/verify";
      [["scope", scope], ["payload", payload], ["return", ret]].forEach(function (pair) {
        var input = document.createElement("input");
        input.type = "hidden";
        input.name = pair[0];
        input.value = pair[1];
        form.appendChild(input);
      });
      document.body.appendChild(form);
      form.submit();
    } catch (e) {
      if (status) status.textContent = "No pudimos completar la verificación. Recarga la página para intentarlo de nuevo.";
    }
  })();
})();
`

func PowSolver(r *web.Request) *web.Response {
	return web.Text(powSolverJS).WithHeader("Content-Type", "application/javascript").WithHeader("Cache-Control", "public, max-age=86400")
}

// ---- Detección de tráfico sospechoso en sitios en producción ----

var powTrack = struct {
	mu    sync.Mutex
	paths map[string]map[string]time.Time
	hits  map[string][]time.Time
}{paths: map[string]map[string]time.Time{}, hits: map[string][]time.Time{}}

var crawlerAgents = []string{
	"googlebot", "bingbot", "duckduckbot", "yandexbot", "baiduspider", "applebot",
	"facebookexternalhit", "twitterbot", "linkedinbot", "whatsapp", "telegrambot",
	"petalbot", "semrushbot", "ahrefsbot", "mj12bot", "dotbot", "slurp",
}

func isKnownCrawler(r *web.Request) bool {
	ua := strings.ToLower(r.Header.Get("User-Agent"))
	for _, c := range crawlerAgents {
		if strings.Contains(ua, c) {
			return true
		}
	}
	return false
}

// suspiciousScore: un espejado pide muchas páginas distintas muy rápido y
// sin señales de navegador real; un visitante normal, no.
func suspiciousScore(r *web.Request, sub string) int {
	key := sub + "|" + r.RemoteAddr
	now := time.Now()
	powTrack.mu.Lock()
	if powTrack.paths[key] == nil {
		powTrack.paths[key] = map[string]time.Time{}
	}
	powTrack.paths[key][r.URL.Path] = now
	for p, t := range powTrack.paths[key] {
		if now.Sub(t) > time.Minute {
			delete(powTrack.paths[key], p)
		}
	}
	distinct := len(powTrack.paths[key])
	hits := append(powTrack.hits[key], now)
	kept := hits[:0]
	for _, t := range hits {
		if now.Sub(t) <= time.Minute {
			kept = append(kept, t)
		}
	}
	powTrack.hits[key] = kept
	htmlHits := len(kept)
	powTrack.mu.Unlock()

	score := 0
	if distinct >= 10 {
		score += 3
	}
	if htmlHits >= 30 {
		score += 3
	}
	if r.Header.Get("Sec-Fetch-Mode") == "" {
		score++
	}
	if r.Header.Get("Accept-Language") == "" {
		score++
	}
	return score
}

// verifyAltchaPayload valida un payload ALTCHA (formularios).
func verifyAltchaPayload(r *web.Request, payload string) bool {
	if payload == "" {
		return false
	}
	ok, err := altcha.VerifySolution(payload, powSecret(r), true)
	return err == nil && ok
}
