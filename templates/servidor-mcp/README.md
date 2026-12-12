# Plantilla Servidor MCP

Servidor MCP modular con panel: base pelona (auth/2FA/recuperación,
OAuth 2.1, «Conecta tu agente», transporte MCP, tokens con scopes,
ALTCHA, backup/deploy) + kit completo de administración de servidor
con datos simulados en JS.

```sh
cp -r templates/servidor-mcp mi-proyecto
cd mi-proyecto/app && cp .env.example .env  # APP_KEY y PIN
go build -o servidor-mcp . && ./servidor-mcp migrate --force
./servidor-mcp  # abre /setup y crea el admin con el PIN
```

Agrega tus herramientas MCP como módulos; el núcleo no los conoce.
Al copiar fuera del monorepo, quita el `replace` del `go.mod`.
Lee `../../design.md` primero.
