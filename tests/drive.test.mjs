import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../drive/assets/drive.js', import.meta.url), 'utf8');

test('drive: componente autocontenido tipo Drive', () => {
  assert.ok(src.includes('thowi-drive-css'));
  assert.ok(src.includes('ThowiDrive'));
  for (const label of ['Carpetas', 'Archivos', 'Descargar', 'Cambiar nombre', 'Crear una copia', 'Información', 'Eliminar'])
    assert.ok(src.includes(label), 'falta ' + label);
  assert.ok(src.includes('Compartir no está disponible'), 'compartir deshabilitado');
});

test('media: compartir deshabilitado por defecto', () => {
  const media = readFileSync(new URL('../media/assets/media.js', import.meta.url), 'utf8');
  assert.ok(media.includes('Compartir no está disponible'));
  assert.ok(media.includes('shareBtn.disabled = true'));
});
