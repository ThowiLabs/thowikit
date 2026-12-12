package handlers

import (
	"encoding/json"
	"fmt"
)

// Prompts MCP: guías de trabajo reutilizables para el agente del
// propietario (protocolo MCP prompts/list y prompts/get). Los módulos
// que se construyan sobre la base agregan los suyos a estas listas.

type mcpPrompt struct {
	Name        string
	Title       string
	Description string
	Text        string
}

var mcpPrompts = []mcpPrompt{
	{
		Name:        "revisar-cuenta",
		Title:       "Revisar la cuenta",
		Description: "Estado general de la cuenta y sus tokens MCP.",
		Text: `Para revisar la cuenta:
1. Lista las herramientas disponibles (tools/list) y los prompts (prompts/list).
2. Ejecuta account.info para ver el propietario, el estado de la cuenta y los tokens activos.
3. Revisa account.tokens: detecta tokens sin uso, vencidos o con más permisos de los necesarios.
4. Resume el estado con datos concretos; no inventes cifras. Si algo requiere un permiso que tu token no tiene, dilo claramente.`,
	},
	{
		Name:        "conectar-cliente",
		Title:       "Conectar un cliente MCP",
		Description: "Flujo para conectar un cliente nuevo (ChatGPT, Muse…) a esta cuenta.",
		Text: `Para conectar un cliente MCP nuevo:
1. Obtén la URL MCP con account.info (installation.mcp_url).
2. La vía recomendada es OAuth: el cliente descubre el servidor en /.well-known/oauth-protected-resource, se registra solo y el propietario aprueba el acceso con su sesión del panel. No hace falta pegar tokens.
3. Si el cliente solo acepta token manual, pide al propietario que cree uno en su panel (Tokens MCP) con los permisos mínimos y que te lo pase por un canal seguro; nunca crees tokens por él.
4. Tras conectar, verifica con account.info que el acceso quedó activo y reporta los permisos concedidos.`,
	},
}

var mcpAdminPrompts = []mcpPrompt{
	{
		Name:        "administrar-base",
		Title:       "Administrar la base",
		Description: "Flujo seguro para administrar cuentas y sistema.",
		Text: `Para administrar la plataforma:
1. Lista las herramientas (tools/list) y empieza con admin.system.info para conocer el estado.
2. Antes de crear, suspender o restablecer cuentas, confirma con el administrador los datos exactos (persona, correo, cuenta).
3. Las contraseñas temporales y los enlaces de recuperación se entregan solo por un canal seguro y nunca se repiten en registros.
4. Revisa admin.accounts.list en cada sesión: cuentas suspendidas o sin tokens activos pueden necesitar atención.`,
	},
}

func mcpPromptList(admin bool) []map[string]any {
	list := mcpPrompts
	if admin {
		list = mcpAdminPrompts
	}
	out := []map[string]any{}
	for _, p := range list {
		out = append(out, map[string]any{"name": p.Name, "title": p.Title, "description": p.Description, "arguments": []any{}})
	}
	return out
}

func mcpPromptGet(admin bool, params json.RawMessage) (any, error) {
	var in struct {
		Name string `json:"name"`
	}
	if err := json.Unmarshal(params, &in); err != nil || in.Name == "" {
		return nil, fmt.Errorf("prompts/get necesita name")
	}
	list := mcpPrompts
	if admin {
		list = mcpAdminPrompts
	}
	for _, p := range list {
		if p.Name == in.Name {
			return map[string]any{
				"description": p.Description,
				"messages": []map[string]any{
					{"role": "user", "content": map[string]any{"type": "text", "text": p.Text}},
				},
			}, nil
		}
	}
	return nil, fmt.Errorf("prompt desconocido: %s", in.Name)
}
