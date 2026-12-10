// Runs GTA Times Square online with the phone controller (for Render or any Node host).
//   node online.js build   builds the website
//   node online.js         serves it
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

if (process.argv[2] === 'build') {
  const { build } = await import('vite');
  // the normal build switches the phone controller off; switch it back on
  await build({ root: ROOT, plugins: [{ name: 'phone-online', enforce: 'post', config: () => ({ define: { __RUNOFF_PHONE__: 'true' } }) }] });
} else {
  await serve();
}

async function serve() {
  const { Server } = await import('socket.io');
  const QRCode = (await import('qrcode')).default;
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wasm': 'application/wasm' };
  const PHONE = ['index.html', 'phone.css', 'phone.js', 'tilt.js'];
  // each browser gets its own private room, so strangers cannot control your game
  const roomOf = (req) => /(?:^|;\s*)rk=([a-z0-9]{10})/.exec(req.headers.cookie || '')?.[1];

  function sendFile(req, res, file) {
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
      const ext = path.extname(file).toLowerCase();
      const etag = `"${st.size}-${Math.round(st.mtimeMs)}"`;
      const head = { 'Content-Type': TYPES[ext] || 'application/octet-stream', ETag: etag,
        'Cache-Control': file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=604800' : 'no-cache' };
      if (!roomOf(req) && ext === '.html' && file.startsWith(path.join(ROOT, 'dist'))) {
        const k = [...crypto.randomBytes(10)].map((b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
        head['Set-Cookie'] = `rk=${k}; Path=/; Max-Age=31536000; SameSite=Lax`;
      }
      if (req.headers['if-none-match'] === etag && !head['Set-Cookie']) { res.writeHead(304, head); return res.end(); }
      const zip = ['.html', '.js', '.css', '.json', '.svg'].includes(ext) && /gzip/.test(req.headers['accept-encoding'] || '');
      if (zip) head['Content-Encoding'] = 'gzip';
      res.writeHead(200, head);
      const stream = fs.createReadStream(file);
      (zip ? stream.pipe(zlib.createGzip()) : stream).pipe(res);
    });
  }

  const server = http.createServer(async (req, res) => {
    let url;
    try { url = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
    if (url === '/__phone/pairing') {
      const k = roomOf(req);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      if (!k) return res.end(JSON.stringify({ ok: false, error: 'reload the page' }));
      const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0];
      const link = `${proto}://${req.headers.host}/phone/?k=${k}`;
      const qr = await QRCode.toDataURL(link, { margin: 1, width: 640 });
      return res.end(JSON.stringify({ ok: true, secure: false, urls: [{ host: req.headers.host, url: link, qr }] }));
    }
    if (url === '/phone') { res.writeHead(302, { Location: '/phone/' + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '') }); return res.end(); }
    if (url.startsWith('/phone/')) {
      const name = url.slice(7) || 'index.html';
      if (!PHONE.includes(name)) { res.writeHead(404); return res.end('not found'); }
      return sendFile(req, res, path.join(ROOT, 'phone', name));
    }
    const dist = path.join(ROOT, 'dist');
    const file = path.join(dist, url === '/' ? 'index.html' : url);
    if (!file.startsWith(dist + path.sep)) { res.writeHead(403); return res.end(); }
    sendFile(req, res, file);
  });

  const io = new Server(server, { path: '/__phone/io', serveClient: true, transports: ['websocket', 'polling'] });
  const games = (k) => `game:${k}`, pads = new Map();
  const presence = (k) => io.to(`all:${k}`).emit('presence', { game: io.sockets.adapter.rooms.get(games(k))?.size || 0, controller: pads.has(k) ? 1 : 0 });
  io.on('connection', (socket) => {
    socket.on('register', (role, info) => {
      const k = role === 'game' ? roomOf(socket.request) : String(info?.k || '');
      if (!/^[a-z0-9]{10}$/.test(k || '')) return socket.emit('slot-denied', { reason: 'code' });
      socket.data = { role, k };
      socket.join(`all:${k}`);
      if (role === 'game') socket.join(games(k));
      else if (role === 'controller') {
        const old = pads.get(k);
        if (old && old !== socket) { old.data.role = null; old.emit('slot-denied', { reason: 'replaced' }); }
        pads.set(k, socket); socket.emit('slot', { slot: 0 });
      }
      presence(k);
    });
    for (const ev of ['pad', 'command', 'pong-probe']) socket.on(ev, (d) => { const { k } = socket.data; if (k && pads.get(k) === socket) io.to(games(k)).emit(ev, d); });
    for (const ev of ['feedback', 'ping-probe']) socket.on(ev, (d) => { const { role, k } = socket.data; if (role === 'game') pads.get(k)?.emit(ev, d); });
    socket.on('disconnect', () => { const { k } = socket.data; if (!k) return; if (pads.get(k) === socket) pads.delete(k); presence(k); });
  });
  server.listen(process.env.PORT || 3000, '0.0.0.0', () => console.log('GTA Times Square is online'));
}
