package handlers

import (
	"encoding/json"
	"io"
	"strings"
	"sync"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/deploy"
	"github.com/ThowiLabs/thowikit/templates/servidor-admin/app/models"
)

// Servidor MCP de la base (Streamable HTTP, modo sin estado).
// Autenticación: Authorization: Bearer mst_... por cuenta.

type rpcRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params"`
}

type rpcResponse struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcError       `json:"error,omitempty"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

var mcpRate = struct {
	sync.Mutex
	hits map[string][]time.Time
}{hits: map[string][]time.Time{}}

// mcpRateOK limita por token (clave = hash del token, única por token).
func mcpRateOK(key string) bool {
	mcpRate.Lock()
	defer mcpRate.Unlock()
	now := time.Now()
	recent := mcpRate.hits[key][:0]
	for _, t := range mcpRate.hits[key] {
		if now.Sub(t) < time.Minute {
			recent = append(recent, t)
		}
	}
	mcpRate.hits[key] = append(recent, now)
	return len(recent) < 120
}

func McpEndpoint(r *web.Request) *web.Response {
	if r.Method == "GET" || r.Method == "DELETE" {
		res := web.Text("Servidor MCP: usa POST con JSON-RPC (Streamable HTTP sin estado).").WithStatus(405)
		res.Header.Set("Allow", "POST")
		return res
	}
	token, adminToken := mcpAuth(r)
	if token == nil && adminToken == nil {
		res := web.JSON(rpcResponse{JSONRPC: "2.0", Error: &rpcError{Code: -32001, Message: "Token MCP inválido o ausente. Crea uno en tu panel (Tokens MCP) y envíalo como Authorization: Bearer <token>."}}).WithStatus(401)
		res.Header.Set("WWW-Authenticate", `Bearer resource_metadata="`+models.AppURL(r, "/.well-known/oauth-protected-resource")+`"`)
		return res
	}
	rateKey := ""
	if token != nil {
		rateKey = "u:" + token.TokenHash
	} else {
		rateKey = "a:" + adminToken.TokenHash
	}
	if !mcpRateOK(rateKey) {
		return web.JSON(rpcResponse{JSONRPC: "2.0", Error: &rpcError{Code: -32002, Message: "Demasiadas llamadas: el límite es 120 por minuto por token."}}).WithStatus(429)
	}
	now := time.Now()
	if token != nil {
		_ = model.Update(r, token, db.Values{"last_used_at": now})
	} else {
		_ = model.Update(r, adminToken, db.Values{"last_used_at": now})
	}

	body, err := io.ReadAll(io.LimitReader(r.Body, 40<<20))
	if err != nil {
		return web.Fail(err)
	}
	trimmed := strings.TrimSpace(string(body))
	if strings.HasPrefix(trimmed, "[") {
		var batch []rpcRequest
		if err := json.Unmarshal(body, &batch); err != nil {
			return rpcParseError()
		}
		if len(batch) > 20 {
			return web.JSON(rpcResponse{JSONRPC: "2.0", Error: &rpcError{Code: -32002, Message: "Batch demasiado grande: máximo 20 llamadas."}}).WithStatus(429)
		}
		responses := []rpcResponse{}
		for _, req := range batch {
			if !mcpRateOK(rateKey) {
				return web.JSON(rpcResponse{JSONRPC: "2.0", Error: &rpcError{Code: -32002, Message: "Demasiadas llamadas: el límite es 120 por minuto por token."}}).WithStatus(429)
			}
			if resp, ok := mcpDispatch(r, token, adminToken, req); ok {
				responses = append(responses, resp)
			}
		}
		if len(responses) == 0 {
			return web.NoContent().WithStatus(202)
		}
		return web.JSON(responses)
	}
	var req rpcRequest
	if err := json.Unmarshal(body, &req); err != nil {
		return rpcParseError()
	}
	resp, ok := mcpDispatch(r, token, adminToken, req)
	if !ok {
		return web.NoContent().WithStatus(202)
	}
	return web.JSON(resp)
}

func rpcParseError() *web.Response {
	return web.JSON(rpcResponse{JSONRPC: "2.0", Error: &rpcError{Code: -32700, Message: "JSON inválido."}}).WithStatus(400)
}

func mcpAuth(r *web.Request) (*models.McpToken, *models.AdminToken) {
	header := r.Header.Get("Authorization")
	plain := strings.TrimSpace(strings.TrimPrefix(header, "Bearer "))
	if plain == "" || plain == header {
		// Clientes que no pueden enviar encabezados (p. ej. ChatGPT) pueden
		// llevar el token en la URL: /mcp/<token> o /mcp?token=<token>.
		plain = strings.TrimSpace(r.PathValue("token"))
		if plain == "" {
			plain = strings.TrimSpace(r.URL.Query().Get("token"))
		}
	}
	if plain == "" {
		return nil, nil
	}
	if admin := models.FindAdminToken(r, plain); admin != nil {
		return nil, admin
	}
	token := models.FindMcpToken(r, plain)
	if token == nil {
		return nil, nil
	}
	// Una cuenta suspendida no puede usar el MCP.
	if account, err := db.Table("accounts").Find[models.Account](r, token.AccountID); err != nil || account.Suspended() {
		return nil, nil
	}
	return token, nil
}

// mcpDispatch devuelve (respuesta, responder). Las notificaciones no responden.
func mcpDispatch(r *web.Request, token *models.McpToken, adminToken *models.AdminToken, req rpcRequest) (rpcResponse, bool) {
	respond := func(result any) (rpcResponse, bool) {
		return rpcResponse{JSONRPC: "2.0", ID: req.ID, Result: result}, true
	}
	fail := func(code int, msg string) (rpcResponse, bool) {
		return rpcResponse{JSONRPC: "2.0", ID: req.ID, Error: &rpcError{Code: code, Message: msg}}, true
	}
	if req.JSONRPC != "2.0" || req.Method == "" {
		return fail(-32600, "Petición JSON-RPC inválida.")
	}
	isNotification := len(req.ID) == 0 || string(req.ID) == "null"

	instructions := mcpInstructions
	if adminToken != nil {
		instructions = mcpAdminInstructions
	}
	switch req.Method {
	case "initialize":
		var params struct {
			ProtocolVersion string `json:"protocolVersion"`
		}
		_ = json.Unmarshal(req.Params, &params)
		version := params.ProtocolVersion
		if version != "2025-03-26" && version != "2025-06-18" && version != "2024-11-05" {
			version = "2025-03-26"
		}
		return respond(map[string]any{
			"protocolVersion": version,
			"capabilities":    map[string]any{"tools": map[string]any{"listChanged": false}, "prompts": map[string]any{"listChanged": false}},
			"serverInfo":      map[string]any{"name": "servidor-admin", "title": models.AppName(r), "version": deploy.Version},
			"instructions":    instructions,
		})
	case "notifications/initialized", "notifications/cancelled":
		return rpcResponse{}, false
	case "ping":
		return respond(map[string]any{})
	case "tools/list":
		if adminToken != nil {
			return respond(map[string]any{"tools": mcpAdminToolList()})
		}
		return respond(map[string]any{"tools": mcpToolList()})
	case "prompts/list":
		return respond(map[string]any{"prompts": mcpPromptList(adminToken != nil)})
	case "prompts/get":
		result, err := mcpPromptGet(adminToken != nil, req.Params)
		if err != nil {
			return fail(-32602, err.Error())
		}
		return respond(result)
	case "tools/call":
		var params struct {
			Name      string          `json:"name"`
			Arguments json.RawMessage `json:"arguments"`
		}
		if err := json.Unmarshal(req.Params, &params); err != nil || params.Name == "" {
			return fail(-32602, "tools/call necesita name y arguments.")
		}
		if adminToken != nil {
			return respond(mcpCallAdminTool(r, adminToken, params.Name, params.Arguments))
		}
		result := mcpCallTool(r, token, params.Name, params.Arguments)
		return respond(result)
	default:
		if isNotification {
			return rpcResponse{}, false
		}
		return fail(-32601, "Método no soportado: "+req.Method)
	}
}

const mcpInstructions = `PROTOCOLO OBLIGATORIO DE TRABAJO:
1. Lista TODAS las herramientas disponibles (tools/list) antes de actuar; no asumas que una capacidad no existe sin revisar el catálogo completo. Revisa también los prompts disponibles (prompts/list).
2. Empieza con account.info para conocer la cuenta, su estado y sus tokens activos.
3. Respeta los permisos (scopes) de tu token: si una herramienta no está en tu catálogo o devuelve error de permiso, explica al propietario qué permiso falta en vez de insistir.
4. Antes de cambiar datos con account.update, confirma con el propietario el valor nuevo.

Esta instalación es una base MCP: trae el núcleo de cuentas, tokens, OAuth y auditoría. Los módulos del proyecto pueden agregar más herramientas al catálogo; trabaja solo con las que tools/list anuncie. Nunca inventes datos de la cuenta: usa account.info y account.tokens.`
