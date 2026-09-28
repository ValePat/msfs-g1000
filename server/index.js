const path = require('path');
const os = require('os');
const express = require('express');
const { WebSocketServer } = require('ws');
const { SimConnectClient } = require('./simconnectClient');

const PORT = Number(process.env.PORT) || 8080;
const BROADCAST_HZ = 30;

const app = express();
const noCache = { setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache') };
app.use('/vendor/leaflet', express.static(path.dirname(require.resolve('leaflet/dist/leaflet.js')), noCache));
app.use(express.static(path.join(__dirname, '..', 'public'), noCache));

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`\nG1000 web app running on port ${PORT}. Open on your iPad (same Wi-Fi):`);
  const ifaces = os.networkInterfaces();
  for (const [name, addrs] of Object.entries(ifaces)) {
    for (const a of addrs || []) {
      if (a.family !== 'IPv4' || a.internal) continue;
      if (a.address.startsWith('169.254.') || a.address.startsWith('100.')) continue; // link-local / VPN
      console.log(`   http://${a.address}:${PORT}    (${name})`);
    }
  }
  console.log('');
});

const wss = new WebSocketServer({ server, path: '/ws' });
const sim = new SimConnectClient();
sim.start();

const state = {};
let delta = {};
let airports = [];

function send(ws, msg) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}
function broadcast(msg) {
  const s = JSON.stringify(msg);
  for (const ws of wss.clients) if (ws.readyState === ws.OPEN) ws.send(s);
}
const status = () => ({ type: 'status', sim: sim.connected, bridge: sim.mobiflight });

sim.on('data', (d) => {
  Object.assign(state, d);
  Object.assign(delta, d);
});
setInterval(() => {
  if (Object.keys(delta).length === 0) return;
  broadcast({ type: 'delta', data: delta });
  delta = {};
}, 1000 / BROADCAST_HZ);

sim.on('connected', () => broadcast(status()));
sim.on('disconnected', () => broadcast(status()));
sim.on('bridge', () => broadcast(status()));

function distNm(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r, dLon = (lon2 - lon1) * r;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2;
  return 3440.065 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
sim.on('airports', (list) => {
  if (state.lat == null) return;
  airports = list
    .map((a) => ({ ...a, dist: distNm(state.lat, state.lon, a.lat, a.lon) }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 60);
  broadcast({ type: 'airports', list: airports });
});

wss.on('connection', (ws) => {
  send(ws, status());
  send(ws, { type: 'state', data: state });
  if (airports.length) send(ws, { type: 'airports', list: airports });

  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw.toString()); } catch { return; }
    switch (m.type) {
      case 'k':
        if (typeof m.name === 'string') sim.sendK(m.name, Number(m.value) || 0);
        break;
      case 'ctl': {
        // Prefer the real in-sim G1000 H event; fall back to equivalent K events.
        const viaH = typeof m.id === 'string' && sim.sendH(m.id, m.unit);
        if (!viaH && Array.isArray(m.k)) {
          for (const [name, value] of m.k) sim.sendK(name, Number(value) || 0);
        }
        break;
      }
    }
  });
});
