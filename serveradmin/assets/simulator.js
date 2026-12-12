/* ThowiSim: datos SIMULADOS en el navegador para plantillas y demos.
   Ningún dato sale del backend ni toca la máquina real: métricas,
   procesos, firewall y salida en vivo se generan aquí, en JS, con
   evolución realista (random walk) para que la plantilla se vea y se
   comporte como el producto final. Al llevar la plantilla a un
   proyecto real, se cambia ThowiSim por la API de ese proyecto. */
(function () {
  'use strict';
  var GB = 1073741824, MB = 1048576;
  function rnd(min, max) { return min + Math.random() * (max - min); }
  function walk(v, step, min, max) {
    v += rnd(-step, step);
    return Math.max(min, Math.min(max, v));
  }
  function now() {
    var d = new Date();
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map(function (n) {
      return String(n).padStart(2, '0');
    }).join(':');
  }

  var state = {
    cpu: 34, memPct: 57, load: [0.82, 0.64, 0.51],
    rxRate: 2.4 * MB, txRate: 0.9 * MB,
    rxTotal: 18.6 * GB, txTotal: 7.2 * GB,
    uptimeSec: 6 * 86400 + 4 * 3600 + 22 * 60,
    history: [],
    processes: [
      { pid: 1, ppid: 0, name: 'systemd', command: '/sbin/init', user: 'root', state: 'durmiendo', nice: 0, cpu: 0.4, memBytes: 14 * MB },
      { pid: 412, ppid: 1, name: 'caddy', command: 'caddy run --config /etc/caddy/Caddyfile', user: 'caddy', state: 'durmiendo', nice: 0, cpu: 3.1, memBytes: 68 * MB },
      { pid: 518, ppid: 1, name: 'musite', command: './musite serve', user: 'www-data', state: 'ejecutando', nice: 0, cpu: 12.6, memBytes: 142 * MB, self: true },
      { pid: 640, ppid: 1, name: 'postgres', command: 'postgres -D /var/lib/postgresql/data', user: 'postgres', state: 'durmiendo', nice: 0, cpu: 5.8, memBytes: 386 * MB },
      { pid: 733, ppid: 1, name: 'redis-server', command: 'redis-server *:6379', user: 'redis', state: 'durmiendo', nice: 0, cpu: 1.2, memBytes: 54 * MB },
      { pid: 891, ppid: 1, name: 'node', command: 'node server.js --port 3000', user: 'deploy', state: 'ejecutando', nice: 0, cpu: 18.4, memBytes: 512 * MB },
      { pid: 1024, ppid: 1, name: 'sshd', command: 'sshd: /usr/sbin/sshd -D', user: 'root', state: 'durmiendo', nice: 0, cpu: 0.1, memBytes: 9 * MB },
      { pid: 1150, ppid: 1, name: 'cron', command: '/usr/sbin/cron -f', user: 'root', state: 'durmiendo', nice: 0, cpu: 0.0, memBytes: 4 * MB },
      { pid: 1287, ppid: 640, name: 'postgres', command: 'postgres: checkpointer', user: 'postgres', state: 'durmiendo', nice: 0, cpu: 0.7, memBytes: 96 * MB },
      { pid: 1402, ppid: 1, name: 'fail2ban-server', command: '/usr/bin/fail2ban-server -xf start', user: 'root', state: 'durmiendo', nice: 0, cpu: 0.3, memBytes: 38 * MB },
      { pid: 1533, ppid: 1, name: 'docker', command: 'dockerd -H fd://', user: 'root', state: 'durmiendo', nice: 0, cpu: 2.2, memBytes: 210 * MB },
      { pid: 1719, ppid: 891, name: 'node', command: 'node worker.js --queue emails', user: 'deploy', state: 'ejecutando', nice: 5, cpu: 7.9, memBytes: 268 * MB }
    ],
    rules: [
      { id: '1', action: 'allow', proto: 'tcp', port: '22', source: '', comment: 'SSH' },
      { id: '2', action: 'allow', proto: 'tcp', port: '80', source: '', comment: 'HTTP' },
      { id: '3', action: 'allow', proto: 'tcp', port: '443', source: '', comment: 'HTTPS' },
      { id: '4', action: 'allow', proto: 'tcp', port: '8080', source: '10.0.0.0/8', comment: 'Panel interno' },
      { id: '5', action: 'deny', proto: 'tcp', port: '3306', source: '', comment: 'MySQL cerrado al exterior' },
      { id: '6', action: 'allow', proto: 'udp', port: '51820', source: '', comment: 'WireGuard' }
    ],
    nextRule: 7
  };
  for (var i = 0; i < 45; i++) {
    state.history.push({ label: '', cpu: walk(34, 14, 4, 92), mem: walk(57, 3, 30, 88) });
  }

  function evolveProcesses() {
    state.processes.forEach(function (p) {
      p.cpu = Math.round(walk(p.cpu, Math.max(0.6, p.cpu * 0.35), 0, 96) * 10) / 10;
      p.memBytes = Math.max(2 * MB, p.memBytes + rnd(-6, 6) * MB);
    });
    return state.processes.slice().sort(function (a, b) { return b.cpu - a.cpu; });
  }

  function snapshot() {
    state.cpu = walk(state.cpu, 11, 3, 94);
    state.memPct = walk(state.memPct, 2.4, 28, 89);
    state.load = state.load.map(function (v, i) { return walk(v, 0.18 - i * 0.04, 0.05, 3.8); });
    state.rxRate = walk(state.rxRate, 0.9 * MB, 40 * 1024, 14 * MB);
    state.txRate = walk(state.txRate, 0.4 * MB, 20 * 1024, 6 * MB);
    state.rxTotal += state.rxRate * 2;
    state.txTotal += state.txRate * 2;
    state.uptimeSec += 2;
    state.history.push({ label: now(), cpu: Math.round(state.cpu * 10) / 10, mem: Math.round(state.memPct * 10) / 10 });
    if (state.history.length > 90) state.history.shift();
    var memTotal = 8 * GB;
    var memUsed = memTotal * state.memPct / 100;
    var procs = evolveProcesses();
    return {
      hostname: 'servidor-01', os: 'Debian GNU/Linux 13 (trixie)',
      kernel: '6.12.41+deb13-amd64', uptimeSec: state.uptimeSec, cores: 4,
      load: state.load, sampledAt: now(),
      cpuPercent: Math.round(state.cpu * 10) / 10,
      memTotal: memTotal, memUsed: memUsed, memAvail: memTotal - memUsed,
      swapTotal: 2 * GB, swapUsed: 0.18 * GB,
      diskPath: '/', diskTotal: 80 * GB, diskUsed: 37.4 * GB,
      netIface: 'eth0', netRxRate: state.rxRate, netTxRate: state.txRate,
      netRxTotal: state.rxTotal, netTxTotal: state.txTotal,
      history: state.history.slice(),
      processes: procs.slice(0, 8).map(function (p) {
        return { pid: p.pid, name: p.name, cpu: p.cpu, memBytes: p.memBytes };
      })
    };
  }

  var liveCmds = [
    function () { return { cmd: 'date', out: new Date().toString() }; },
    function () { return { cmd: 'uname -a', out: 'Linux servidor-01 6.12.41+deb13-amd64 x86_64 GNU/Linux' }; },
    function () {
      return { cmd: 'cat /proc/loadavg', out: state.load.map(function (v) { return v.toFixed(2); }).join(' ') + ' 2/412 918273' };
    },
    function () {
      var total = 8388608, avail = Math.round(total * (1 - state.memPct / 100));
      return { cmd: 'head -6 /proc/meminfo', out: 'MemTotal:       ' + total + ' kB\nMemFree:        ' + Math.round(avail * 0.4) + ' kB\nMemAvailable:   ' + avail + ' kB\nBuffers:          184320 kB\nCached:          1245184 kB\nSwapCached:            0 kB' };
    },
    function () {
      return { cmd: 'df -h /', out: 'Filesystem      Size  Used Avail Use% Mounted on\n/dev/vda1        80G   38G   40G  49% /' };
    },
    function () {
      return { cmd: 'cat /proc/net/dev', out: 'Inter-|   Receive                                                |  Transmit\n face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed\n  eth0: ' + Math.round(state.rxTotal) + ' 8123456    0    0    0     0          0         0 ' + Math.round(state.txTotal) + ' 5901234    0    0    0     0       0          0' };
    }
  ];
  var liveIdx = 0;
  function liveTick() {
    var item = liveCmds[liveIdx++ % liveCmds.length]();
    item.at = now();
    return item;
  }

  function validateRule(r) {
    if (!/^\d{1,5}([:\-]\d{1,5})?$/.test(r.port || '')) return 'Puerto no válido: 1-65535 o rango 8000:8010';
    var parts = r.port.split(/[:\-]/);
    for (var i = 0; i < parts.length; i++) {
      var n = parseInt(parts[i], 10);
      if (n < 1 || n > 65535) return 'Puerto fuera de rango: ' + parts[i];
    }
    if (r.source && !/^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/.test(r.source)) return 'Origen no válido: IP o CIDR';
    return '';
  }
  function firewallStatus() {
    return {
      backend: 'ufw (simulado)', active: true, policy: 'DROP',
      rules: state.rules.map(function (r) { return Object.assign({}, r); })
    };
  }
  var firewall = {
    status: firewallStatus,
    create: function (r) {
      var err = validateRule(r); if (err) throw new Error(err);
      r.id = String(state.nextRule++);
      state.rules.push(r);
      return firewallStatus();
    },
    edit: function (r) {
      var err = validateRule(r); if (err) throw new Error(err);
      var i = state.rules.findIndex(function (x) { return x.id === r.id; });
      if (i < 0) throw new Error('La regla ya no existe');
      state.rules[i] = r;
      return firewallStatus();
    },
    remove: function (id) {
      state.rules = state.rules.filter(function (x) { return x.id !== id; });
      state.rules.forEach(function (r, i) { r.id = String(i + 1); });
      state.nextRule = state.rules.length + 1;
      return firewallStatus();
    }
  };

  var processes = {
    list: function () {
      return evolveProcesses().map(function (p) { return Object.assign({}, p); });
    },
    terminate: function (pid) {
      var p = state.processes.find(function (x) { return x.pid === pid; });
      if (!p) throw new Error('El proceso ' + pid + ' ya no existe');
      if (p.self || pid <= 1) throw new Error('Ese proceso está protegido en la simulación');
      state.processes = state.processes.filter(function (x) { return x.pid !== pid; });
    },
    renice: function (pid, nice) {
      if (isNaN(nice) || nice < -20 || nice > 19) throw new Error('Prioridad fuera de rango: -20 a 19');
      var p = state.processes.find(function (x) { return x.pid === pid; });
      if (!p) throw new Error('El proceso ' + pid + ' ya no existe');
      p.nice = nice;
    }
  };


  /* Honeypot / SSH falso simulado: puertos señuelo e intentos de bots
     generados en JS. No se abre ningún puerto real. */
  var hpUsers = ['root', 'admin', 'ubuntu', 'pi', 'oracle', 'postgres', 'test', 'user', 'deploy', 'git'];
  var hpPass = ['123456', 'password', 'admin', 'root', '12345678', 'qwerty', 'letmein', 'ubuntu', 'changeme'];
  var hpCountries = ['CN', 'RU', 'US', 'BR', 'IN', 'NL', 'DE', 'VN', 'KR', 'TR'];
  function hpIP() {
    return [rnd(11, 223), rnd(0, 255), rnd(0, 255), rnd(1, 254)].map(function (n) { return Math.floor(n); }).join('.');
  }
  var honeypotState = {
    enabled: true,
    ports: [
      { port: 22, service: 'SSH falso', banner: 'SSH-2.0-OpenSSH_9.6p1 Debian-2', attempts: 1284 },
      { port: 2222, service: 'SSH falso', banner: 'SSH-2.0-OpenSSH_8.9p1 Ubuntu-3', attempts: 437 },
      { port: 3306, service: 'MySQL falso', banner: '5.7.42-log', attempts: 286 },
      { port: 6379, service: 'Redis falso', banner: 'Redis 7.2.4', attempts: 119 },
      { port: 23, service: 'Telnet falso', banner: 'login:', attempts: 512 }
    ],
    feed: [],
    ips: {}
  };
  function hpAttempt(at) {
    var totalWeight = honeypotState.ports.reduce(function (a, p) { return a + p.attempts + 40; }, 0);
    var pick = Math.random() * totalWeight, chosen = honeypotState.ports[0];
    for (var i = 0; i < honeypotState.ports.length; i++) {
      pick -= honeypotState.ports[i].attempts + 40;
      if (pick <= 0) { chosen = honeypotState.ports[i]; break; }
    }
    var ip = hpIP();
    honeypotState.ips[ip] = (honeypotState.ips[ip] || 0) + 1;
    return {
      at: at || now(), ip: ip,
      country: hpCountries[Math.floor(Math.random() * hpCountries.length)],
      port: chosen.port, service: chosen.service,
      user: hpUsers[Math.floor(Math.random() * hpUsers.length)],
      password: hpPass[Math.floor(Math.random() * hpPass.length)]
    };
  }
  for (var h = 0; h < 14; h++) honeypotState.feed.unshift(hpAttempt());
  var honeypot = {
    status: function () {
      var total = honeypotState.ports.reduce(function (a, p) { return a + p.attempts; }, 0);
      return {
        enabled: honeypotState.enabled,
        total: total,
        uniqueIPs: Object.keys(honeypotState.ips).length + 842,
        ports: honeypotState.ports.map(function (p) {
          return Object.assign({}, p, { share: total ? p.attempts / total * 100 : 0 });
        }).sort(function (a, b) { return b.attempts - a.attempts; }),
        feed: honeypotState.feed.slice(0, 30)
      };
    },
    tick: function () {
      if (!honeypotState.enabled || !honeypotState.ports.length) return [];
      var fresh = [];
      var n = 1 + Math.floor(Math.random() * 3);
      for (var i = 0; i < n; i++) {
        var a = hpAttempt();
        var port = honeypotState.ports.find(function (p) { return p.port === a.port; });
        if (port) port.attempts++;
        honeypotState.feed.unshift(a);
        fresh.push(a);
      }
      honeypotState.feed = honeypotState.feed.slice(0, 60);
      return fresh;
    },
    addPort: function (cfg) {
      var port = parseInt(cfg.port, 10);
      if (!port || port < 1 || port > 65535) throw new Error('Puerto no válido: 1-65535');
      if (honeypotState.ports.some(function (p) { return p.port === port; })) {
        throw new Error('Ese puerto ya está expuesto en el honeypot');
      }
      honeypotState.ports.push({
        port: port, service: cfg.service || 'SSH falso',
        banner: cfg.banner || 'SSH-2.0-OpenSSH_9.6p1 Debian-2', attempts: 0
      });
      return honeypot.status();
    },
    removePort: function (port) {
      honeypotState.ports = honeypotState.ports.filter(function (p) { return p.port !== port; });
      return honeypot.status();
    },
    setEnabled: function (enabled) {
      honeypotState.enabled = !!enabled;
      return honeypot.status();
    }
  };


  /* Logs y cron simulados. */
  var logTemplates = [
    ['info', 'app', 'GET / 200 en {ms} ms'],
    ['info', 'app', 'GET /dashboard 200 en {ms} ms'],
    ['info', 'caddy', 'TLS handshake ok para ejemplo.com'],
    ['info', 'systemd', 'Started Daily apt download activities.'],
    ['warn', 'app', 'Respuesta lenta: /api/datos tardó {ms} ms'],
    ['warn', 'sshd', 'Failed password for root from {ip} port 51234'],
    ['error', 'app', 'Error 502 al contactar el upstream, reintentando'],
    ['info', 'cron', 'CMD (copia de seguridad nocturna)'],
    ['info', 'app', 'Sesión creada para un usuario'],
    ['warn', 'caddy', 'Certificado de ejemplo.com renueva en 12 días']
  ];
  function logEntry() {
    var t = logTemplates[Math.floor(Math.random() * logTemplates.length)];
    return {
      at: now(), level: t[0], service: t[1],
      message: t[2].replace('{ms}', Math.floor(rnd(4, 900))).replace('{ip}', hpIP())
    };
  }
  var logState = [];
  for (var li = 0; li < 40; li++) logState.push(logEntry());
  var logs = {
    list: function () { return logState.slice(); },
    tick: function () {
      var fresh = [];
      var n = 1 + Math.floor(Math.random() * 3);
      for (var i = 0; i < n; i++) { var e = logEntry(); logState.push(e); fresh.push(e); }
      logState = logState.slice(-300);
      return fresh;
    }
  };
  var cronState = [
    { id: 1, name: 'Copia de seguridad', expr: '0 3 * * *', human: 'Cada día a las 03:00', command: '/usr/local/bin/backup.sh', enabled: true, last: 'hoy 03:00 · ok' },
    { id: 2, name: 'Renovar certificados', expr: '15 4 * * 1', human: 'Cada lunes a las 04:15', command: 'certbot renew --quiet', enabled: true, last: 'lunes 04:15 · ok' },
    { id: 3, name: 'Limpiar temporales', expr: '0 */6 * * *', human: 'Cada 6 horas', command: 'find /tmp -mtime +2 -delete', enabled: true, last: 'hace 2 h · ok' },
    { id: 4, name: 'Informe semanal', expr: '0 9 * * 1', human: 'Cada lunes a las 09:00', command: '/usr/local/bin/informe.sh', enabled: false, last: '—' }
  ];
  var cronSeq = 5;
  var cron = {
    list: function () { return cronState.map(function (j) { return Object.assign({}, j); }); },
    add: function (job) {
      if (!job.name || !job.command) throw new Error('Nombre y comando son obligatorios');
      var j = Object.assign({ id: cronSeq++, enabled: true, last: '—' }, job);
      cronState.push(j);
      return cron.list();
    },
    toggle: function (id) {
      var j = cronState.find(function (x) { return x.id === id; });
      if (j) j.enabled = !j.enabled;
      return cron.list();
    },
    remove: function (id) {
      cronState = cronState.filter(function (x) { return x.id !== id; });
      return cron.list();
    }
  };


  /* Archivos, copias, uptime y dominios simulados. */
  var fileState = [
    { name: 'app', type: 'carpeta', size: 0, modified: 'hoy 09:12', perms: 'drwxr-xr-x' },
    { name: 'backups', type: 'carpeta', size: 0, modified: 'hoy 03:00', perms: 'drwxr-x---' },
    { name: 'config.yml', type: 'archivo', size: 2841, modified: 'ayer 18:40', perms: '-rw-r--r--', content: 'app:\n  name: Servidor admin\n  port: 8080\n  debug: false\n' },
    { name: 'deploy.sh', type: 'archivo', size: 1190, modified: '12 dic 10:02', perms: '-rwxr-xr-x', content: '#!/bin/sh\nset -eu\ngo build -o app .\nsystemctl restart app\n' },
    { name: 'notas.md', type: 'archivo', size: 640, modified: '11 dic 22:15', perms: '-rw-r--r--', content: '# Notas\n\n- Revisar certificados\n- Subir la cuota de disco\n' },
    { name: 'access.log', type: 'archivo', size: 8421330, modified: 'hoy 14:31', perms: '-rw-r-----' },
    { name: 'database.sqlite', type: 'archivo', size: 1536000, modified: 'hoy 14:29', perms: '-rw-------' }
  ];
  var files = {
    list: function () { return fileState.map(function (f) { return Object.assign({}, f); }); },
    create: function (name, type) {
      if (!name || /[\/]/.test(name)) throw new Error('Nombre no válido');
      if (fileState.some(function (f) { return f.name === name; })) throw new Error('Ya existe ' + name);
      fileState.push({ name: name, type: type || 'archivo', size: 0, modified: 'ahora', perms: type === 'carpeta' ? 'drwxr-xr-x' : '-rw-r--r--', content: '' });
      return files.list();
    },
    rename: function (name, next) {
      var f = fileState.find(function (x) { return x.name === name; });
      if (!f || !next || /[\/]/.test(next)) throw new Error('Nombre no válido');
      f.name = next; f.modified = 'ahora';
      return files.list();
    },
    remove: function (name) {
      fileState = fileState.filter(function (f) { return f.name !== name; });
      return files.list();
    },
    save: function (name, content) {
      var f = fileState.find(function (x) { return x.name === name; });
      if (f) { f.content = content; f.size = content.length; f.modified = 'ahora'; }
      return files.list();
    }
  };
  var backupState = [
    { id: 3, name: 'copia-2026-12-12-0300.tar.gz', size: 482344960, created: 'hoy 03:00', type: 'automática' },
    { id: 2, name: 'copia-2026-12-11-0300.tar.gz', size: 479102976, created: 'ayer 03:00', type: 'automática' },
    { id: 1, name: 'antes-de-actualizar.tar.gz', size: 461373440, created: '10 dic 19:22', type: 'manual' }
  ];
  var backupSeq = 4;
  var backups = {
    list: function () { return backupState.map(function (b) { return Object.assign({}, b); }); },
    create: function () {
      backupState.unshift({ id: backupSeq++, name: 'copia-manual-' + now().replace(':', '') + '.tar.gz', size: Math.floor(rnd(450, 510)) * 1024 * 1024, created: 'ahora', type: 'manual' });
      return backups.list();
    },
    remove: function (id) {
      backupState = backupState.filter(function (b) { return b.id !== id; });
      return backups.list();
    }
  };
  var uptimeState = [
    { name: 'Sitio principal', url: 'https://ejemplo.com', up: true, latency: 142, uptime: 99.98, history: [] },
    { name: 'API', url: 'https://api.ejemplo.com/health', up: true, latency: 86, uptime: 99.95, history: [] },
    { name: 'Panel', url: 'https://panel.ejemplo.com', up: true, latency: 210, uptime: 99.90, history: [] },
    { name: 'Blog', url: 'https://blog.ejemplo.com', up: false, latency: 0, uptime: 98.72, history: [] }
  ];
  uptimeState.forEach(function (m) {
    for (var i = 0; i < 30; i++) m.history.push(m.up ? rnd(60, 320) : (i > 24 ? 0 : rnd(80, 300)));
  });
  var uptime = {
    list: function () {
      uptimeState.forEach(function (m) {
        if (m.up) { m.latency = Math.max(30, Math.round(m.latency + rnd(-25, 25))); m.history.push(m.latency); }
        else m.history.push(0);
        m.history = m.history.slice(-30);
      });
      return uptimeState.map(function (m) { return Object.assign({}, m); });
    }
  };
  var domainState = [
    { name: 'ejemplo.com', ssl: 'activo', expires: 'en 64 días', dns: 'correcto' },
    { name: 'api.ejemplo.com', ssl: 'activo', expires: 'en 64 días', dns: 'correcto' },
    { name: 'tienda.ejemplo.com', ssl: 'renueva pronto', expires: 'en 9 días', dns: 'correcto' }
  ];
  var domains = {
    list: function () { return domainState.map(function (d) { return Object.assign({}, d); }); },
    add: function (name) {
      name = (name || '').trim().toLowerCase();
      if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(name)) throw new Error('Dominio no válido');
      if (domainState.some(function (d) { return d.name === name; })) throw new Error('Ese dominio ya está añadido');
      domainState.push({ name: name, ssl: 'emitiendo', expires: '—', dns: 'pendiente' });
      return domains.list();
    },
    remove: function (name) {
      domainState = domainState.filter(function (d) { return d.name !== name; });
      return domains.list();
    }
  };


  /* Base de datos, cola, claves SSH y usuarios simulados. */
  var dbTables = {
    usuarios: { columns: ['id', 'nombre', 'correo', 'plan'], rows: [
      [1, 'Siete', 'siete@ejemplo.com', 'pro'], [2, 'Ana López', 'ana@ejemplo.com', 'negocio'],
      [3, 'Luis Pérez', 'luis@ejemplo.com', 'inicio'], [4, 'María Ruiz', 'maria@ejemplo.com', 'pro'],
      [5, 'Jorge Díaz', 'jorge@ejemplo.com', 'inicio'], [6, 'Lucía Méndez', 'lucia@ejemplo.com', 'pro']] },
    pedidos: { columns: ['id', 'cliente', 'total', 'estado'], rows: [
      [101, 'Ana López', 1299, 'pagado'], [102, 'Luis Pérez', 499, 'pendiente'],
      [103, 'María Ruiz', 2599, 'pagado'], [104, 'Jorge Díaz', 899, 'enviado']] },
    sesiones: { columns: ['id', 'usuario', 'ip', 'creada'], rows: [
      [1, 'siete', '189.203.10.4', 'hoy 09:12'], [2, 'ana', '201.141.8.22', 'hoy 10:03'],
      [3, 'luis', '187.190.44.9', 'ayer 22:41']] }
  };
  var database = {
    tables: function () {
      return Object.keys(dbTables).map(function (name) {
        return { name: name, rows: dbTables[name].rows.length, columns: dbTables[name].columns.length };
      });
    },
    table: function (name) { return dbTables[name]; },
    query: function (sql) {
      var m = /from\s+(\w+)/i.exec(sql || '');
      if (!m || !dbTables[m[1]]) throw new Error('Tabla no encontrada. Prueba: SELECT * FROM usuarios');
      var t = dbTables[m[1]];
      return { columns: t.columns, rows: t.rows };
    }
  };
  var jobState = [
    { id: 881, name: 'Enviar correo de bienvenida', queue: 'correos', state: 'completado', tries: 1, time: 'hace 2 min' },
    { id: 882, name: 'Generar miniaturas', queue: 'media', state: 'en proceso', tries: 1, time: 'ahora' },
    { id: 883, name: 'Sincronizar inventario', queue: 'default', state: 'en espera', tries: 0, time: '—' },
    { id: 884, name: 'Cobrar suscripción', queue: 'pagos', state: 'fallido', tries: 3, time: 'hace 18 min' },
    { id: 885, name: 'Informe diario', queue: 'default', state: 'en espera', tries: 0, time: '—' }
  ];
  var queue = {
    list: function () { return jobState.map(function (j) { return Object.assign({}, j); }); },
    retry: function (id) {
      var j = jobState.find(function (x) { return x.id === id; });
      if (j) { j.state = 'en espera'; j.tries++; j.time = 'ahora'; }
      return queue.list();
    },
    remove: function (id) {
      jobState = jobState.filter(function (j) { return j.id !== id; });
      return queue.list();
    }
  };
  var sshKeyState = [
    { id: 1, name: 'laptop-siete', type: 'ed25519', fingerprint: 'SHA256:xK9f2mQ7pL4wR8tY1zA3bC5dE6fG7hJ8kL9mN0pQ1rS', added: '12 nov 2026' },
    { id: 2, name: 'ci-deploy', type: 'ed25519', fingerprint: 'SHA256:aB3cD5eF7gH9jK1mN3pQ5rS7tU9vW1xY3zA5bC7dE9f', added: '28 nov 2026' }
  ];
  var sshSeq = 3;
  var sshkeys = {
    list: function () { return sshKeyState.map(function (k) { return Object.assign({}, k); }); },
    add: function (name, key) {
      if (!name || !/^(ssh-ed25519|ssh-rsa|ecdsa-sha2-nistp256)\s+\S+/.test(key || '')) {
        throw new Error('Clave no válida: debe empezar con ssh-ed25519, ssh-rsa o ecdsa-sha2-nistp256');
      }
      sshKeyState.push({ id: sshSeq++, name: name, type: key.split(' ')[0].replace('ssh-', ''),
        fingerprint: 'SHA256:' + Math.random().toString(36).slice(2, 24), added: 'ahora' });
      return sshkeys.list();
    },
    remove: function (id) {
      sshKeyState = sshKeyState.filter(function (k) { return k.id !== id; });
      return sshkeys.list();
    }
  };
  var sysUserState = [
    { name: 'root', uid: 0, shell: '/bin/bash', sudo: true, last: 'hoy 08:02' },
    { name: 'siete', uid: 1000, shell: '/bin/bash', sudo: true, last: 'ahora' },
    { name: 'deploy', uid: 1001, shell: '/bin/sh', sudo: false, last: 'ayer 19:44' },
    { name: 'www-data', uid: 33, shell: '/usr/sbin/nologin', sudo: false, last: '—' }
  ];
  var sysusers = {
    list: function () { return sysUserState.map(function (u) { return Object.assign({}, u); }); },
    add: function (name, sudo) {
      if (!/^[a-z][a-z0-9_-]*$/.test(name || '')) throw new Error('Usuario no válido: minúsculas, números, - y _');
      if (sysUserState.some(function (u) { return u.name === name; })) throw new Error('Ese usuario ya existe');
      var uid = Math.max.apply(null, sysUserState.map(function (u) { return u.uid; }).concat([999])) + 1;
      sysUserState.push({ name: name, uid: uid, shell: '/bin/bash', sudo: !!sudo, last: '—' });
      return sysusers.list();
    },
    remove: function (name) {
      sysUserState = sysUserState.filter(function (u) { return u.name !== name; });
      return sysusers.list();
    }
  };


  /* Red, actualizaciones, webhooks y entorno simulados. */
  var networkState = [
    { name: 'eth0', ip: '10.0.0.12', mac: '52:54:00:12:34:56', rx: 842.5, tx: 391.2, up: true },
    { name: 'wg0', ip: '10.8.0.1', mac: '—', rx: 64.1, tx: 58.7, up: true },
    { name: 'docker0', ip: '172.17.0.1', mac: '02:42:ac:11:00:01', rx: 12.4, tx: 9.8, up: false }
  ];
  var network = {
    list: function () {
      networkState.forEach(function (n) { if (n.up) { n.rx += rnd(0.1, 2); n.tx += rnd(0.1, 1.4); } });
      return networkState.map(function (n) { return Object.assign({}, n); });
    },
    speedTest: function () {
      return { down: Math.round(rnd(380, 940)), up: Math.round(rnd(180, 620)), ping: Math.round(rnd(4, 28)) };
    }
  };
  var updateState = [
    { name: 'openssl', from: '3.0.13', to: '3.0.15', security: true },
    { name: 'curl', from: '8.5.0', to: '8.9.1', security: true },
    { name: 'git', from: '2.43.0', to: '2.45.2', security: false },
    { name: 'htop', from: '3.3.0', to: '3.3.0', security: false },
    { name: 'sqlite3', from: '3.45.1', to: '3.46.0', security: false }
  ];
  var updates = {
    list: function () { return updateState.map(function (u) { return Object.assign({}, u); }); },
    apply: function (name) {
      updateState = updateState.filter(function (u) { return u.name !== name; });
      return updates.list();
    },
    applyAll: function () { updateState = []; return []; }
  };
  var webhookState = [
    { id: 1, url: 'https://api.ejemplo.com/hooks/pagos', events: 'pago.completado', deliveries: 128, failures: 2, enabled: true },
    { id: 2, url: 'https://hooks.ejemplo.com/registro', events: 'usuario.creado', deliveries: 64, failures: 0, enabled: true },
    { id: 3, url: 'https://viejo.ejemplo.com/hook', events: '*', deliveries: 9, failures: 9, enabled: false }
  ];
  var webhookSeq = 4;
  var webhooks = {
    list: function () { return webhookState.map(function (w) { return Object.assign({}, w); }); },
    add: function (url, events) {
      try { new URL(url); } catch (e) { throw new Error('URL no válida'); }
      webhookState.push({ id: webhookSeq++, url: url, events: events || '*', deliveries: 0, failures: 0, enabled: true });
      return webhooks.list();
    },
    toggle: function (id) {
      var w = webhookState.find(function (x) { return x.id === id; });
      if (w) w.enabled = !w.enabled;
      return webhooks.list();
    },
    test: function (id) {
      var w = webhookState.find(function (x) { return x.id === id; });
      if (w) w.deliveries++;
      return webhooks.list();
    },
    remove: function (id) {
      webhookState = webhookState.filter(function (w) { return w.id !== id; });
      return webhooks.list();
    }
  };
  var envState = [
    { key: 'APP_NAME', value: 'Servidor admin', secret: false },
    { key: 'APP_ENV', value: 'production', secret: false },
    { key: 'APP_KEY', value: 'base64:ejemplo-no-real', secret: true },
    { key: 'DB_PATH', value: '/opt/app/storage/database.sqlite', secret: false },
    { key: 'SMTP_PASSWORD', value: 'ejemplo-no-real', secret: true }
  ];
  var env = {
    list: function () { return envState.map(function (e) { return Object.assign({}, e); }); },
    set: function (key, value) {
      if (!/^[A-Z][A-Z0-9_]*$/.test(key || '')) throw new Error('Clave no válida: MAYÚSCULAS, números y _');
      var found = envState.find(function (e) { return e.key === key; });
      if (found) found.value = value;
      else envState.push({ key: key, value: value, secret: /KEY|SECRET|PASSWORD|TOKEN/.test(key) });
      return env.list();
    },
    remove: function (key) {
      envState = envState.filter(function (e) { return e.key !== key; });
      return env.list();
    }
  };

  window.ThowiSim = {
    snapshot: snapshot, liveTick: liveTick,
    firewall: firewall, processes: processes, honeypot: honeypot, logs: logs, cron: cron, files: files, backups: backups, uptime: uptime, domains: domains, database: database, queue: queue, sshkeys: sshkeys, sysusers: sysusers, network: network, updates: updates, webhooks: webhooks, env: env
  };
})();
