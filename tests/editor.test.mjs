import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../editor/assets/editor.js', import.meta.url), 'utf8');
const sandbox = { window: {}, document: { getElementById: () => null, createElement: () => ({}), head: { appendChild() {} } } };
vm.runInNewContext(src, sandbox);
const E = sandbox.window.ThowiEditor;

const samples = {
  go: 'package main\n// hola\nfunc main() { x := "hi"; if x != nil { println(len(x), 42) } }',
  javascript: "const f = async (a) => { return 'x' + a; }; // nota",
  html: '<div class="card">Hola</div><!-- c -->',
  css: '.card { color: #2997ff; margin: 10px; } /* x */',
  json: '{"nombre": "Siete", "n": 3, "ok": true}',
  python: 'def suma(a, b=1): # c\n    return a + b',
  sql: 'SELECT id FROM usuarios WHERE edad > 18;',
  markdown: '# Título\n- **negrita** y `codigo`',
  yaml: 'nombre: Musite\npuerto: 8090\nactivo: true # nota',
  shell: 'echo "hola $USER" # saludo'
};

test('editor: resalta cada lenguaje sin alterar el texto', () => {
  for (const [lang, code] of Object.entries(samples)) {
    const html = E.highlight(code, lang);
    assert.ok((html.match(/tk-tok-/g) || []).length >= 3, lang + ' sin tokens');
    const plain = html.replace(/<[^>]+>/g, '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    assert.strictEqual(plain, code, lang + ' altera el texto (rompe la alineación)');
  }
});

test('editor: detecta lenguaje por nombre de archivo', () => {
  assert.strictEqual(E.languageFor('main.go'), 'go');
  assert.strictEqual(E.languageFor('src/app.ts'), 'typescript');
  assert.strictEqual(E.languageFor('.env'), 'ini');
  assert.strictEqual(E.languageFor('foto.png'), 'texto');
});

test('editor: un solo archivo autocontenido con su CSS', () => {
  assert.ok(src.includes('thowi-editor-css'), 'inyecta su CSS');
  assert.ok(src.includes('.tk-tok-kw'), 'trae la paleta de sintaxis');
  assert.ok(!/require\(|from\s+'/.test(src), 'sin dependencias');
});
