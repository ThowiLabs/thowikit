import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../media/assets/media.js', import.meta.url), 'utf8');
const sandbox = { window: {}, document: { getElementById: () => null, createElement: () => ({}), head: { appendChild() {} } } };
vm.runInNewContext(src, sandbox);
const M = sandbox.window.ThowiMedia;

test('media: detecta imagen y video por extensión', () => {
  assert.strictEqual(M.kindFor('foto.PNG'), 'image');
  assert.strictEqual(M.kindFor('clip.mp4'), 'video');
  assert.strictEqual(M.kindFor('https://cdn.ejemplo.com/a/b.webm?v=2'), 'video');
  assert.strictEqual(M.kindFor('notas.md'), null);
});

test('media: un solo archivo autocontenido con su CSS', () => {
  assert.ok(src.includes('thowi-media-css'));
  assert.ok(src.includes('openImage') && src.includes('openVideo') && src.includes('mountVideo'));
});

test('editor: ventana flotante disponible', () => {
  const ed = readFileSync(new URL('../editor/assets/editor.js', import.meta.url), 'utf8');
  assert.ok(ed.includes('openWindow') && ed.includes('tk-edwin'));
});
