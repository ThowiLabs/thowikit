#!/usr/bin/env python3
"""Genera docs/index.html navegable desde los README del kit.

Uso: python3 tools/build-docs.py
La página es un solo HTML Apple dark, sin dependencias salvo Roboto.
"""
import html
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
COMPONENTS = [
    ('design', 'Sistema de diseño'), ('charts', 'Gráficas'), ('tables', 'Tablas'),
    ('modals', 'Modales y toasts'), ('forms', 'Formularios'), ('palette', 'Paleta Ctrl+K'),
    ('editor', 'Editor de código'), ('datepicker', 'Fecha y rango'), ('avatar', 'Avatar'),
    ('selector', 'Selector con búsqueda'), ('wizard', 'Wizard'), ('kanban', 'Kanban'),
    ('gallery', 'Galería'), ('media', 'Imágenes y video'), ('drive', 'Explorador Drive'), ('mapview', 'Mapa'), ('speedtest', 'Prueba de velocidad'), ('richeditor', 'Editor visual'), ('signature', 'Firma digital'),
    ('terminal', 'Terminal web'), ('serveradmin', 'Admin de servidor'),
]
TEMPLATES = [
    ('servidor-admin', 'Servidor admin'), ('panel-saas', 'Panel SaaS'),
    ('servidor-mcp', 'Servidor MCP'), ('landing', 'Landing'),
    ('blog', 'Blog / CMS'), ('analitica', 'Dashboard de analítica'),
]


def first_paragraph(path):
    if not path.exists():
        return ''
    lines = []
    for line in path.read_text().splitlines():
        if line.startswith('#'):
            continue
        if not line.strip():
            if lines:
                break
            continue
        lines.append(line.strip())
    return ' '.join(lines)


def cards(items, base):
    out = []
    for key, name in items:
        desc = first_paragraph(ROOT / base / key / 'README.md')
        out.append(
            f'<article class="card" id="{key}"><p class="kicker">{html.escape(key)}</p>'
            f'<h3>{html.escape(name)}</h3><p>{html.escape(desc)}</p>'
            f'<code>github.com/ThowiLabs/thowikit/{base + "/" if base else ""}{key}</code></article>')
    return '\n'.join(out)


def main():
    nav = ''.join(f'<a href="#{k}">{html.escape(n)}</a>' for k, n in COMPONENTS + TEMPLATES)
    page = f'''<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ThowiKit · Documentación</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Roboto+Mono&display=swap" rel="stylesheet">
<style>
*{{box-sizing:border-box}}body{{margin:0;background:#000;color:#f5f5f7;font-family:Roboto,system-ui,sans-serif}}
header,main{{max-width:1080px;margin:0 auto;padding:32px 24px}}
.kicker{{color:#2997ff;text-transform:uppercase;letter-spacing:.14em;font-size:12px;font-weight:700;margin:0 0 8px}}
h1{{font-size:clamp(36px,6vw,56px);margin:0 0 12px}}h1 span{{color:#2997ff}}
h2{{font-size:30px;margin:44px 0 18px}}.sub{{color:#a1a1a6;font-size:18px;max-width:640px}}
nav{{display:flex;flex-wrap:wrap;gap:8px;margin-top:24px}}
nav a{{color:#f5f5f7;text-decoration:none;border:1px solid #2e2e33;border-radius:999px;padding:7px 14px;font-size:14px}}
nav a:hover{{border-color:#2997ff;color:#2997ff}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}}
.card{{background:#131316;border:1px solid #2e2e33;border-radius:18px;padding:22px}}
.card h3{{margin:0 0 8px;font-size:20px}}.card p{{color:#a1a1a6;line-height:1.55}}
code{{font-family:"Roboto Mono",monospace;font-size:12.5px;color:#64d2ff;word-break:break-all}}
footer{{color:#8a8a92;max-width:1080px;margin:0 auto;padding:0 24px 48px}}
</style></head><body>
<header><p class="kicker">ThowiKit</p><h1>Componentes y plantillas, <span>sin rediseñar.</span></h1>
<p class="sub">Importa solo lo que tu proyecto necesita. Antes de construir, lee <code>design.md</code> en la raíz del repo: es la regla para cualquier agente que use el kit.</p>
<nav>{nav}</nav></header>
<main><h2>Componentes</h2><div class="grid">{cards(COMPONENTS, '')}</div>
<h2>Plantillas</h2><div class="grid">{cards(TEMPLATES, 'templates')}</div></main>
<footer>Generado con <code>python3 tools/build-docs.py</code> desde los README del repo.</footer>
</body></html>'''
    out = ROOT / 'docs' / 'index.html'
    out.parent.mkdir(exist_ok=True)
    out.write_text(page)
    print('docs/index.html generado:', len(page), 'bytes')


if __name__ == '__main__':
    main()
