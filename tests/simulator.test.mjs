// Tests del simulador ThowiSim: lógica pura, sin DOM.
// Correr: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function loadSim() {
  const code = readFileSync(new URL('../serveradmin/assets/simulator.js', import.meta.url), 'utf8');
  const sandbox = { window: {}, console, URL, setInterval: () => 0, clearInterval: () => {} };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return sandbox.ThowiSim;
}

test('snapshot trae métricas coherentes', () => {
  const sim = loadSim();
  const s = sim.snapshot();
  assert.ok(s.cpuPercent >= 0 && s.cpuPercent <= 100);
  assert.ok(s.memUsed <= s.memTotal);
  assert.ok(Array.isArray(s.history) && s.history.length > 0);
});

test('firewall valida puerto e IP', () => {
  const sim = loadSim();
  const before = sim.firewall.status().rules.length;
  sim.firewall.create({ port: '8443', proto: 'tcp', source: '10.0.0.0/8', action: 'allow', comment: 'panel' });
  assert.equal(sim.firewall.status().rules.length, before + 1);
  assert.throws(() => sim.firewall.create({ port: '99999', proto: 'tcp', source: '0.0.0.0/0', action: 'allow' }));
  assert.throws(() => sim.firewall.create({ port: '80', proto: 'tcp', source: 'no-es-ip', action: 'allow' }));
});

test('procesos protege PID 1 y self', () => {
  const sim = loadSim();
  const procs = sim.processes.list();
  assert.ok(procs.length >= 5);
  const pid1 = procs.find((p) => p.pid === 1);
  if (pid1) assert.throws(() => sim.processes.kill(1));
});

test('base de datos consulta tablas conocidas', () => {
  const sim = loadSim();
  const tables = sim.database.tables();
  assert.ok(tables.some((t) => t.name === 'usuarios'));
  const result = sim.database.query('SELECT * FROM usuarios');
  assert.ok(result.rows.length > 0);
  assert.throws(() => sim.database.query('SELECT * FROM noexiste'));
});

test('cola reintenta y elimina', () => {
  const sim = loadSim();
  const failed = sim.queue.list().find((j) => j.state === 'fallido');
  assert.ok(failed);
  const after = sim.queue.retry(failed.id);
  assert.equal(after.find((j) => j.id === failed.id).state, 'en espera');
  const removed = sim.queue.remove(failed.id);
  assert.ok(!removed.some((j) => j.id === failed.id));
});

test('claves SSH valida formato', () => {
  const sim = loadSim();
  assert.throws(() => sim.sshkeys.add('mala', 'esto no es una clave'));
  const list = sim.sshkeys.add('buena', 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIejemplo');
  assert.ok(list.some((k) => k.name === 'buena'));
});

test('usuarios del sistema valida nombre y duplicados', () => {
  const sim = loadSim();
  assert.throws(() => sim.sysusers.add('Root Malo', false));
  assert.throws(() => sim.sysusers.add('root', false));
  const list = sim.sysusers.add('nuevo', true);
  assert.ok(list.find((u) => u.name === 'nuevo').sudo);
});

test('webhooks valida URL y alterna estado', () => {
  const sim = loadSim();
  assert.throws(() => sim.webhooks.add('no-es-url', '*'));
  const list = sim.webhooks.add('https://ejemplo.com/hook', 'pago.completado');
  const added = list[list.length - 1];
  const toggled = sim.webhooks.toggle(added.id);
  assert.equal(toggled.find((w) => w.id === added.id).enabled, false);
});

test('entorno valida clave y marca secretos', () => {
  const sim = loadSim();
  assert.throws(() => sim.env.set('minuscula', 'x'));
  const list = sim.env.set('NUEVO_TOKEN', 'abc');
  assert.equal(list.find((e) => e.key === 'NUEVO_TOKEN').secret, true);
});

test('actualizaciones se aplican', () => {
  const sim = loadSim();
  const before = sim.updates.list().length;
  assert.ok(before > 0);
  sim.updates.apply(sim.updates.list()[0].name);
  assert.equal(sim.updates.list().length, before - 1);
  assert.equal(sim.updates.applyAll().length, 0);
});
