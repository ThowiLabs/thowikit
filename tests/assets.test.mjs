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

test('cada página carga los JS de los Thowi* que usa', () => {
  const globalToAsset = {
    ThowiCharts: 'charts.js', ThowiTable: 'tables.js', ThowiModal: 'modals.js',
    ThowiForms: 'forms.js', ThowiPalette: 'palette.js', ThowiEditor: 'editor.js',
    ThowiDate: 'datepicker.js', ThowiAvatar: 'avatar.js', ThowiSelect: 'select.js',
    ThowiWizard: 'wizard.js', ThowiKanban: 'kanban.js', ThowiGallery: 'gallery.js',
    ThowiMap: 'mapview.js', ThowiSignature: 'signature.js', ThowiSim: 'simulator.js',
    ThowiTerminal: 'terminal.js', ThowiSpeed: 'speedtest.js', ThowiRich: 'richeditor.js',
    ThowiDrive: 'drive.js', ThowiMedia: 'media.js'
  };
  for (const tpl of ['servidor-admin', 'panel-saas', 'servidor-mcp', 'blog', 'analitica']) {
    const base = root + 'templates/' + tpl + '/app/panel/templates/';
    const head = readFileSync(base + 'partials/head.html', 'utf8');
    const scripts = readFileSync(base + 'partials/scripts.html', 'utf8');
    for (const file of readdirSync(base + 'pages')) {
      const html = readFileSync(base + 'pages/' + file, 'utf8');
      const loaded = head + scripts + html;
      for (const [global, asset] of Object.entries(globalToAsset)) {
        if (new RegExp(global + '\\.').test(html)) {
          assert.ok(loaded.includes(asset), tpl + '/' + file + ' usa ' + global + ' sin cargar ' + asset);
        }
      }
    }
  }
});

test('copy: nunca «tu IA» en README, docs ni catálogo', () => {
  const files = ['README.md', 'docs/index.html', 'templates/templates.go',
    ...readdirSync(root + 'templates').map((t) => 'templates/' + t + '/README.md')];
  for (const file of files) {
    if (!existsSync(root + file)) continue;
    assert.ok(!/tu IA|tu Muse/.test(readFileSync(root + file, 'utf8')), file);
  }
});

test('crear/editar junto a tabla va en modal, no pegado a la página', () => {
  // Páginas lista+crear: sin <form> en el HTML; el form vive en ThowiModal.form.
  const modalPages = ['usuarios-sistema', 'claves-ssh', 'webhooks', 'entorno',
    'dominios', 'honeypot', 'cron', 'firewall'];
  for (const tpl of ['servidor-admin', 'panel-saas', 'servidor-mcp', 'blog', 'analitica']) {
    for (const page of modalPages) {
      const html = readFileSync(root + 'templates/' + tpl +
        '/app/panel/templates/pages/' + page + '.html', 'utf8');
      assert.ok(!html.includes('<form'), tpl + '/' + page + ' tiene form pegado');
      assert.ok(html.includes('ThowiModal.form'), tpl + '/' + page + ' sin ThowiModal.form');
    }
  }
  for (const page of ['equipo', 'tickets', 'apikeys']) {
    const html = readFileSync(root + 'templates/panel-saas/app/panel/templates/pages/' + page + '.html', 'utf8');
    assert.ok(!html.includes('<form') && html.includes('ThowiModal.form'), 'panel-saas/' + page);
  }
  const entradas = readFileSync(root + 'templates/blog/app/panel/templates/pages/entradas.html', 'utf8');
  assert.ok(!entradas.includes('<form') && entradas.includes('ThowiModal.form'), 'blog/entradas');
});

test('páginas reales del usuario: sesiones, contraseña y archivos', () => {
  for (const tpl of ['servidor-admin', 'panel-saas', 'servidor-mcp', 'blog', 'analitica']) {
    const app = root + 'templates/' + tpl + '/app/';
    const sesiones = readFileSync(app + 'panel/templates/pages/sesiones.html', 'utf8');
    assert.ok(sesiones.includes('/sesiones/datos') && sesiones.includes('datos reales'), tpl + '/sesiones');
    const archivos = readFileSync(app + 'panel/templates/pages/archivos.html', 'utf8');
    assert.ok(!archivos.includes('ThowiSim'), tpl + '/archivos sigue simulado');
    assert.ok(archivos.includes('/archivos/subir') && archivos.includes('ThowiEditor'), tpl + '/archivos');
    const routes = readFileSync(app + 'routes/web.go', 'utf8');
    for (const r of ['/sesiones/datos', '/archivos/subir', '/archivos/renombrar', '/archivos/eliminar']) {
      assert.ok(routes.includes(r), tpl + ' sin ruta ' + r);
    }
    const perfil = readFileSync(app + 'panel/templates/pages/perfil.html', 'utf8');
    assert.ok(perfil.includes('password_confirmation') && perfil.includes('/sesiones'), tpl + '/perfil');
  }
});
