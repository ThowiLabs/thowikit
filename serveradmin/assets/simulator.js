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

  window.ThowiSim = {
    snapshot: snapshot, liveTick: liveTick,
    firewall: firewall, processes: processes
  };
})();
