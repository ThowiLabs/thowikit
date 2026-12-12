#!/bin/bash
# Prueba de flujo de la plantilla servidor-admin contra una instancia
# fresca en http://127.0.0.1:8090 (sin admin todavía): PIN malo, PIN
# bueno -> admin, /setup 404, páginas del kit, datos reales y terminal.
# OJO: crea el administrador de prueba; reinicia la BD para dejarla fresca.
set -u
B=${BASE:-http://127.0.0.1:8090}
J=/tmp/kit-cookies.txt
rm -f $J
PIN=$(grep '^PIN=' /workspace/thowikit/templates/servidor-admin/app/.env | cut -d= -f2)

echo "== GET /setup"
curl -s -c $J $B/setup -o /tmp/setup.html -w '%{http_code}\n'
TOKEN=$(grep -o 'name="_token" value="[^"]*"' /tmp/setup.html | head -1 | sed 's/.*value="//;s/"//')

echo "== POST /setup (PIN malo)"
curl -s -b $J -c $J -o /tmp/bad.html -w '%{http_code}\n' -X POST $B/setup \
  --data-urlencode "_token=$TOKEN" --data-urlencode "pin=000000" \
  --data-urlencode "name=Prueba" --data-urlencode "email=prueba@example.com" \
  --data-urlencode "password=clave-prueba-123"
grep -o 'PIN[^<]*' /tmp/bad.html | head -2

echo "== POST /setup (PIN bueno)"
curl -s -b $J -c $J -o /tmp/after.html -w '%{http_code} -> %{redirect_url}\n' -X POST $B/setup \
  --data-urlencode "_token=$TOKEN" --data-urlencode "pin=$PIN" \
  --data-urlencode "name=Siete Prueba" --data-urlencode "email=admin@example.com" \
  --data-urlencode "password=clave-prueba-123"

echo "== GET /setup tras admin (esperado 404)"
curl -s -b $J -o /dev/null -w '%{http_code}\n' $B/setup

for p in /dashboard /servidor /terminal /plantillas /componentes; do
  printf '%s ' $p
  curl -s -b $J $B$p -o /tmp/page.html -w '%{http_code} %{size_download}B '
  grep -o 'Plantillas de proyecto\|Componentes reutilizables\|Resumen\|Terminal\|Servidor' /tmp/page.html | head -1
  cp /tmp/page.html /tmp/page-$(basename $p).html
done

echo "== sidebar kit en dashboard"
grep -o 'href="/servidor"\|href="/terminal"\|href="/plantillas"\|href="/componentes"' /tmp/page-dashboard.html | sort | uniq -c

echo "== GET /servidor/datos"
curl -s -b $J $B/servidor/datos -o /tmp/datos.json -w '%{http_code}\n'
python3 - <<'PY'
import json
d=json.load(open('/tmp/datos.json'))
print({k:d[k] for k in ['hostname','os','cores','cpuPercent','memTotal','memUsed','diskTotal','diskUsed','netIface']})
print('history',len(d['history']),'procesos',[(p['name'],p['cpu']) for p in d['processes'][:3]])
PY

echo "== terminal: crear sesion"
CSRF=$(grep -o "csrf: '[^']*'" /tmp/page-terminal.html | head -1 | sed "s/csrf: '//;s/'//")
curl -s -b $J -X POST $B/terminal/sesiones -H 'Content-Type: application/json' -H "X-CSRF-TOKEN: $CSRF" \
  -d '{"cols":100,"rows":30}' -o /tmp/sesion.json -w '%{http_code}\n'
cat /tmp/sesion.json; echo
SID=$(python3 -c "import json;print(json.load(open('/tmp/sesion.json'))['id'])")

echo "== terminal: entrada echo"
DATA=$(printf 'echo hola-desde-la-terminal-$((6*7))\n' | base64 -w0)
curl -s -b $J -X POST $B/terminal/sesiones/$SID/entrada -H 'Content-Type: application/json' -H "X-CSRF-TOKEN: $CSRF" \
  -d "{\"data\":\"$DATA\"}" -w ' %{http_code}\n'
sleep 1

echo "== terminal: flujo SSE (3s)"
timeout 3 curl -sN -b $J $B/terminal/sesiones/$SID/flujo -o /tmp/flujo.txt || true
grep '^data:' /tmp/flujo.txt | sed 's/^data: //' | while read -r l; do echo "$l" | base64 -d 2>/dev/null; done | tr -d '\r' | grep -a 'hola-desde' | head -3

echo "== terminal: cerrar"
curl -s -b $J -X POST $B/terminal/sesiones/$SID/cerrar -H 'Content-Type: application/json' -H "X-CSRF-TOKEN: $CSRF" -d '{}' -w ' %{http_code}\n'

echo "== sin sesion (esperado redirect)"
curl -s -o /dev/null -w 'datos %{http_code}\n' $B/servidor/datos
curl -s -o /dev/null -w 'sesiones %{http_code}\n' -X POST $B/terminal/sesiones -H 'Content-Type: application/json' -d '{}'

echo FIN
