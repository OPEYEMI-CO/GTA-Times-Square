// The phone controller's server side: a Vite plugin (dev server only).
//
// The connection is OpenWii's (github.com/pattssun/OpenWii, server.js), built into this dev server so one command runs
// both: the phone scans a QR code, opens a web page served from this machine over the local network, and a Socket.IO
// relay passes its input to the game. Nothing is installed on the phone.
//
//   game page  (this computer, http://localhost:<port>)       connects to the relay on Vite's own server
//   phone page (the phone, https://<this computer's address>:<port + 3000>)  a second, HTTPS, server started on first use
//
// Why HTTPS: phone browsers only hand out motion sensors (the tilt steering) on a secure page, and an address on the
// local network is not one over plain HTTP. The certificate is self-signed, made with openssl on first use and kept in
// <main checkout>/.scratch/phone/, so the phone shows a warning once ("Advanced", then "Proceed").
//
// What the local network can reach: only the controller page (four static files) and the relay. The game, the source
// and every other file stay on localhost. A phone must present the pairing code from the QR code before the relay
// accepts it as the controller, and only a page on this computer can register as the game.
//
// Relay events (OpenWii's names where it has the same thing):
//   register (role, { k })   'game' | 'controller'; then 'slot' { slot: 0 } or 'slot-denied' { reason }
//   presence                 { game, controller }  to everyone, on every change
//   pad                      phone -> game   the controller's state (see phone/phone.js)
//   command                  phone -> game   one-off actions ({ type: 'key', code }, { type: 'hello', ... })
//   feedback                 game -> phone   game state for the phone's layout, and rumble
//   ping-probe / pong-probe  game -> phone -> game, to time the round trip
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PAGE_DIR = path.join(HERE, '..', 'phone');
const IO_PATH = '/__phone/io';
const PORT_OFFSET = 3000;   // the phone's port is the dev server's port plus this (5175 -> 8175)
// the only files the phone's server hands out
const FILES = { '': 'index.html', 'index.html': 'index.html', 'phone.css': 'phone.css', 'phone.js': 'phone.js', 'tilt.js': 'tilt.js' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

// Where the certificate and the pairing code live: the main checkout, so every worktree shares them and the phone's
// saved address keeps working. Falls back to this checkout when Git is not there.
function stateDir() {
  let root = path.join(HERE, '..');
  try {
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: HERE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (common) root = path.dirname(common);
  } catch { /* no Git: keep it beside the code */ }
  const dir = path.join(root, '.scratch', 'phone');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// This machine's addresses on the network, home and office ranges first (a VPN's address still works, it is listed
// after them).
export function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const i of list || []) if (i.family === 'IPv4' && !i.internal) out.push(i.address);
  const priv = (a) => (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a) ? 0 : 1);
  return out.sort((a, b) => priv(a) - priv(b));
}

// A self-signed certificate that names every current address (ported from OpenWii's scripts/gen-cert.js). A phone
// rejects a certificate that does not name the address it was asked for, with an error that looks nothing like
// "self-signed", so the names are checked on every start and the certificate is remade when an address is new.
function ensureCert(dir, log) {
  const key = path.join(dir, 'key.pem'), crt = path.join(dir, 'cert.pem'), ips = lanAddresses();
  const covers = () => {
    try { const text = execFileSync('openssl', ['x509', '-in', crt, '-noout', '-ext', 'subjectAltName'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); return ips.every((ip) => text.includes(ip)); } catch { return false; }
  };
  if (!(fs.existsSync(key) && fs.existsSync(crt) && covers())) {
    const alt = ['DNS:localhost', 'IP:127.0.0.1', ...ips.map((ip) => `IP:${ip}`)].join(',');
    try {
      execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', crt, '-days', '825', '-subj', '/CN=runoff-phone.local', '-addext', `subjectAltName=${alt}`], { stdio: 'ignore' });
      log(`[phone] made a self-signed certificate for ${alt}`);
    } catch (e) { log('[phone] openssl failed, serving the phone page over plain HTTP (touch works, tilt steering will not): ' + e.message); return null; }
  }
  return { key: fs.readFileSync(key), cert: fs.readFileSync(crt) };
}

// The pairing code in the QR code's address. Kept between runs so a phone that has the page open reconnects after the
// dev server restarts.
function pairingCode(dir) {
  const file = path.join(dir, 'code');
  try { const c = fs.readFileSync(file, 'utf8').trim(); if (/^[a-z0-9]{8}$/.test(c)) return c; } catch { /* first run */ }
  const c = crypto.randomBytes(6).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, 'x').slice(0, 8);
  fs.writeFileSync(file, c + '\n');
  return c;
}

function servePage(req, res, name) {
  const file = FILES[name];
  if (!file) { res.statusCode = 404; return res.end('not found'); }
  fs.readFile(path.join(PAGE_DIR, file), (err, buf) => {
    if (err) { res.statusCode = 404; return res.end('not found'); }
    res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-cache');   // (revalidate on every load: a reload after an edit always runs the new page)
    res.end(buf);
  });
}

export function phonePlugin() {
  return {
    name: 'runoff-phone',
    // The game only looks for the relay on the dev server. A build has no relay, so the phone code stays asleep there.
    config: (_c, env) => ({ define: { __RUNOFF_PHONE__: JSON.stringify(env.command === 'serve' && !env.isPreview) } }),
    async configureServer(server) {
      if (!server.httpServer) return;
      const [{ Server }, QRCode] = await Promise.all([import('socket.io'), import('qrcode')]);
      const log = (m) => server.config.logger.info(m, { timestamp: true });
      const ioOpts = { path: IO_PATH, serveClient: true, transports: ['websocket', 'polling'], pingInterval: 10000, pingTimeout: 5000, destroyUpgrade: false };
      let dir = null, code = null, lan = null;   // lan: { server, port, scheme } once the phone's server is up

      // ---- the relay ------------------------------------------------------------------------------------------------
      const games = new Set(); let controller = null, everyone = [];
      const presence = () => { const p = { game: games.size, controller: controller ? 1 : 0 }; for (const s of everyone) s.emit('presence', p); };
      function attach(io, local) {
        io.on('connection', (socket) => {
          everyone.push(socket);
          const fromHere = local && LOOPBACK.has(socket.handshake.address);
          socket.on('register', (role, info) => {
            if (role === 'game') {
              if (!fromHere) return;   // (only a page on this machine is the game)
              games.add(socket); socket.data.role = 'game';
            } else if (role === 'controller') {
              if (!fromHere && (!code || !info || info.k !== code)) { socket.emit('slot-denied', { reason: 'code' }); return; }
              // one player: the newest phone has the controls, and the one it replaced is told
              if (controller && controller !== socket) { controller.data.role = null; controller.emit('slot-denied', { reason: 'replaced' }); }
              controller = socket; socket.data.role = 'controller'; socket.emit('slot', { slot: 0 });
              log(`[phone] controller connected (${socket.handshake.address})`);
            } else return;
            presence();
          });
          const toGames = (ev) => socket.on(ev, (data) => { if (socket === controller) for (const g of games) g.emit(ev, data); });
          const toPhone = (ev) => socket.on(ev, (data) => { if (socket.data.role === 'game' && controller) controller.emit(ev, data); });
          toGames('pad'); toGames('command'); toGames('pong-probe');
          toPhone('feedback'); toPhone('ping-probe');
          socket.on('disconnect', () => {
            everyone = everyone.filter((s) => s !== socket); games.delete(socket);
            if (controller === socket) { controller = null; log('[phone] controller disconnected'); }
            presence();
          });
        });
      }
      // The local relay trusts loopback connections (the game, a phone page tried on this computer), so it refuses
      // connections opened by pages from other sites: a browser sends their Origin, and WebSockets skip CORS.
      const sameMachine = (req, cb) => {
        const origin = req.headers.origin;
        let ok = !origin;
        if (origin) { try { ok = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname); } catch { ok = false; } }
        cb(null, ok);
      };
      const ioLocal = new Server(server.httpServer, { ...ioOpts, allowRequest: sameMachine }); attach(ioLocal, true);
      let ioLan = null;

      // ---- the phone's own server, started the first time the game asks for the QR code --------------------------------
      let starting = null, madeFor = '';
      function startLan() {
        // This computer's address changed since the phone's server started (another Wi-Fi, a new lease): its certificate does
        // not name the new address, so it is started again with one that does.
        if (lan && madeFor !== lanAddresses().join()) { try { ioLan?.close(); } catch { /* closed */ } try { lan.server.closeAllConnections?.(); lan.server.close(); } catch { /* closed */ } lan = null; ioLan = null; log('[phone] network address changed, restarting the phone\'s server'); }
        if (lan) return Promise.resolve(lan);
        if (starting) return starting;   // (two pages asking at once share one start)
        return (starting = startLanOnce().finally(() => { starting = null; }));
      }
      function startLanOnce() {
        madeFor = lanAddresses().join();
        dir = dir || stateDir(); code = code || pairingCode(dir);
        const tls = ensureCert(dir, log);
        const handler = (req, res) => {
          const url = new URL(req.url, 'http://x');
          if (req.method !== 'GET' && req.method !== 'HEAD') { res.statusCode = 405; return res.end(); }
          servePage(req, res, url.pathname.replace(/^\/+/, ''));
        };
        const srv = tls ? https.createServer(tls, handler) : http.createServer(handler);
        ioLan = new Server(srv, ioOpts); attach(ioLan, false);
        const base = (server.httpServer.address()?.port || server.config.server.port || 5173) + PORT_OFFSET;
        return new Promise((resolve, reject) => {
          let port = base;
          const tryListen = () => srv.listen(port, '0.0.0.0');
          srv.on('error', (e) => { if (e.code === 'EADDRINUSE' && port < base + 20) { port++; tryListen(); } else reject(e); });
          srv.on('listening', () => {
            lan = { server: srv, port, scheme: tls ? 'https' : 'http' };
            const a = lanAddresses()[0] || 'localhost';
            log(`[phone] controller page: ${lan.scheme}://${a}:${port}/?k=${code}`);
            resolve(lan);
          });
          tryListen();
        });
      }
      // When the dev server stops or restarts itself (an edit to its config), the phone's server goes with it at once,
      // connections included, so the port is free for the next start and a phone is not left talking to a relay with
      // no game behind it. The phone's page reconnects by itself.
      const shutdown = () => { try { ioLan?.close(); } catch { /* already closed */ } try { lan?.server.closeAllConnections?.(); lan?.server.close(); } catch { /* already closed */ } try { ioLocal.disconnectSockets(true); } catch { /* none */ } lan = null; ioLan = null; };
      const close = server.close.bind(server);
      server.close = async () => { shutdown(); return close(); };

      // ---- on localhost: the QR code for the game, and the controller page itself (for trying it in a desktop browser) --
      server.middlewares.use('/__phone/pairing', async (req, res) => {
        // (the custom header keeps other sites' pages from starting the phone's server: they cannot send it without CORS)
        if (!LOOPBACK.has(req.socket.remoteAddress) || req.headers['x-runoff-phone'] !== '1') { res.statusCode = 403; return res.end(); }
        res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store');
        try {
          const l = await startLan(), urls = [];
          for (const host of lanAddresses()) {
            const url = `${l.scheme}://${host}:${l.port}/?k=${code}`;
            urls.push({ host, url, qr: await QRCode.toDataURL(url, { margin: 1, width: 640, errorCorrectionLevel: 'M', color: { dark: '#0b0e14', light: '#ffffff' } }) });
          }
          res.end(JSON.stringify({ ok: true, secure: l.scheme === 'https', port: l.port, urls, connected: !!controller, local: `/phone/` }));
        } catch (e) { res.end(JSON.stringify({ ok: false, error: String(e && e.message || e) })); }
      });
      server.middlewares.use('/phone', (req, res, next) => {
        // (/phone without the slash: the page's own files are addressed from /phone/)
        if (/^\/phone(\?|$)/.test(req.originalUrl || '')) { res.statusCode = 302; res.setHeader('Location', '/phone/' + (req.originalUrl.split('?')[1] ? '?' + req.originalUrl.split('?')[1] : '')); return res.end(); }
        const name = new URL(req.url, 'http://x').pathname.replace(/^\/+/, '');
        if (!(name in FILES)) return next();
        servePage(req, res, name);
      });
    },
  };
}
