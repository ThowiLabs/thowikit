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

  window.ThowiSim = {
    snapshot: snapshot, liveTick: liveTick,
    firewall: firewall, processes: processes, honeypot: honeypot, logs: logs, cron: cron
  };
})();
