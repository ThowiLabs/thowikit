// Tests de coherencia del kit: assets, versión y reglas de design.md.
// Correr: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const components = ['charts', 'tables', 'modals', 'forms', 'palette', 'editor',
  'datepicker', 'avatar', 'selector', 'wizard', 'kanban', 'gallery', 'mapview', 'signature'];

test('cada componente tiene paquete Go, JS y README', () => {
  for (const name of components) {
    assert.ok(existsSync(root + name + '/' + name + '.go'), name + '.go');
    assert.ok(existsSync(root + name + '/README.md'), name + ' README');
    const js = readdirSync(root + name + '/assets').filter((f) => f.endsWith('.js'));
    assert.ok(js.length >= 1, name + ' assets');
  }
});

test('ningún componente usa diálogos del navegador', () => {
  for (const name of components) {
    for (const file of readdirSync(root + name + '/assets')) {
      if (!file.endsWith('.js')) continue;
      const code = readFileSync(root + name + '/assets/' + file, 'utf8');
      assert.ok(!/(^|[^.\w])(confirm|prompt|alert)\s*\(/.test(code), name + '/' + file);
    }
  }
});

test('la versión de assets coincide en design y plantillas', () => {
  const design = readFileSync(root + 'design/design.go', 'utf8');
  const version = /Version = "([0-9.]+)"/.exec(design)[1];
  const head = readFileSync(root + 'templates/servidor-admin/app/panel/templates/partials/head.html', 'utf8');
  assert.ok(head.includes('?v=' + version), 'head usa v=' + version);
});

test('las plantillas formales existen con README', () => {
  for (const tpl of ['servidor-admin', 'panel-saas', 'servidor-mcp', 'landing', 'blog', 'analitica']) {
    assert.ok(existsSync(root + 'templates/' + tpl + '/README.md'), tpl);
  }
});

test('copy: nunca «tu IA» en plantillas', () => {
  const pages = root + 'templates/servidor-admin/app/panel/templates/pages/';
  for (const file of readdirSync(pages)) {
    const html = readFileSync(pages + file, 'utf8');
    assert.ok(!/tu IA|tu Muse/.test(html), file);
  }
});
