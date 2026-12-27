// A static server for dist/ that remembers what the device asked for: the requests
// show which chunks and assets really loaded.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import path from 'node:path';

/**
 * For lynxEventSource: one unnamed event, two named `tick` ones, then the line
 * stays open. Shared by run.mjs's server and `npm run dev` (lynx.config.ts).
 *
 * The last event ends in `✓`, sent in two writes 300 ms apart that cut the
 * character's three bytes after the second, so the device decodes a chunk
 * that ends mid-character.
 */
export function sendServerEvents(res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Access-Control-Allow-Origin': '*',
  });
  res.write('data: hello\n\n');
  res.write('event: tick\nid: 1\ndata: tick 1\n\n');
  const last = Buffer.from('event: tick\nid: 2\ndata: tick 2 ✓\n\n');
  const cut = last.indexOf(Buffer.from('✓')) + 2;
  res.write(last.subarray(0, cut));
  setTimeout(() => res.destroyed || res.write(last.subarray(cut)), 300);
}

/**
 * The network the lazy route's chunk sees, for the network screen: `normal`, `slow`
 * (3 s before the response: the engine gives up on a script after 5 s) or `dropped`
 * (the connection is cut). The screen sets it with `/__network/<mode>`, and opening the
 * main bundle resets it, so a flow that fails halfway doesn't leave the next one on a
 * dropped network.
 */
const NETWORK_MODES = ['normal', 'slow', 'dropped'];
const LAZY_CHUNK = /^\/static\/js\/async\/lazy-route\./;

/**
 * Serves `root` on `port`. `host` is 127.0.0.1 unless a phone on the network has to
 * reach it (iphone.mjs). `main` is the bundle answered for `/main.lynx.bundle`: a host
 * app that always opens that path can load the `assets` bundle from a second server.
 * `stopApp` stops the app under test when a flow asks with `/__stop-app`
 * (flows/shared/stop-app.js).
 */
export function serve(root, port, { host = '127.0.0.1', main = 'main', stopApp } = {}) {
  const requests = [];
  let network = 'normal';
  const server = createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (pathname === '/sse') {
      requests.push({ pathname, status: 200 });
      sendServerEvents(res);
      return;
    }
    if (pathname === '/__stop-app' && stopApp) {
      stopApp().then(
        () => res.writeHead(200).end(),
        (err) => {
          console.error(`Couldn't stop the app: ${err.stderr || err.message}`);
          res.writeHead(500).end();
        },
      );
      return;
    }
    if (pathname.startsWith('/__headers/')) {
      echoContentType(req, res, requests);
      return;
    }
    const mode = /^\/__network\/(\w+)$/.exec(pathname)?.[1];
    if (mode) {
      const known = NETWORK_MODES.includes(mode);
      if (known) network = mode;
      requests.push({ pathname, status: known ? 200 : 404 });
      res.writeHead(known ? 200 : 404, { 'Access-Control-Allow-Origin': '*' }).end(network);
      return;
    }
    if (pathname === '/main.lynx.bundle') {
      network = 'normal';
      if (main !== 'main') {
        respond(root, `/${main}.lynx.bundle`, requests, res);
        return;
      }
    }
    if (LAZY_CHUNK.test(pathname) && network === 'dropped') {
      requests.push({ pathname, status: 'dropped' });
      req.socket.destroy();
      return;
    }
    if (LAZY_CHUNK.test(pathname) && network === 'slow') {
      setTimeout(() => respond(root, pathname, requests, res), 3000);
      return;
    }
    respond(root, pathname, requests, res);
  });
  server.on('upgrade', (req, socket) => {
    if (new URL(req.url, 'http://x').pathname !== '/ws') return socket.destroy();
    requests.push({ pathname: '/ws', status: 200 });
    echoWebSocket(req, socket);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve({ requests, close: () => server.close() }));
  });
}

/**
 * For the network screen's HttpClient requests: answers with the Content-Type the
 * request arrived with, every copy of it, or `none`. `?expect=` is what the screen
 * should have sent; run.mjs compares the two, so a wrong header fails the run even
 * if the screen shows something else.
 */
function echoContentType(req, res, requests) {
  const url = new URL(req.url, 'http://x');
  const sent = [];
  for (let i = 0; i < req.rawHeaders.length; i += 2) {
    if (req.rawHeaders[i].toLowerCase() === 'content-type') sent.push(req.rawHeaders[i + 1]);
  }
  const contentType = sent.length ? sent.join(' + ') : 'none';
  req.resume();
  req.on('end', () => {
    requests.push({
      pathname: url.pathname,
      status: 200,
      method: req.method,
      contentType,
      expect: url.searchParams.get('expect'),
    });
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' })
      .end(JSON.stringify({ method: req.method, contentType }));
  });
}

function respond(root, pathname, requests, res) {
  const file = path.join(root, pathname);
  const found = file.startsWith(root) && existsSync(file) && statSync(file).isFile();
  requests.push({ pathname, status: found ? 200 : 404 });
  if (!found) {
    res.writeHead(404).end();
    return;
  }
  const headers = { 'Access-Control-Allow-Origin': '*', 'Accept-Ranges': 'bytes' };
  if (pathname.endsWith('.mp4')) headers['Content-Type'] = 'video/mp4';
  const { size } = statSync(file);
  const range = /^bytes=(\d*)-(\d*)$/.exec(res.req.headers.range ?? '');
  if (!range || (!range[1] && !range[2])) {
    res.writeHead(200, { ...headers, 'Content-Length': size });
    createReadStream(file).pipe(res);
    return;
  }
  // iOS's video player only asks for parts of the file.
  const start = range[1] ? Number(range[1]) : size - Number(range[2]);
  const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
  createReadStream(file, { start, end }).pipe(res);
}

/**
 * For the selfcheck screen's WebSocket: the handshake, then every text message
 * answered with `echo: <message>`. Only what one short text frame needs.
 */
function echoWebSocket(req, socket) {
  const accept = createHash('sha1')
    .update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
    .digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  socket.on('error', () => {});
  let buffered = Buffer.alloc(0);
  socket.on('data', (chunk) => {
    buffered = Buffer.concat([buffered, chunk]);
    while (buffered.length >= 6) {
      const opcode = buffered[0] & 0x0f;
      let length = buffered[1] & 0x7f;
      let offset = 2;
      if (length === 126) {
        if (buffered.length < 4) return;
        length = buffered.readUInt16BE(2);
        offset = 4;
      }
      if (buffered.length < offset + 4 + length) return;
      const mask = buffered.subarray(offset, offset + 4);
      const body = Buffer.from(buffered.subarray(offset + 4, offset + 4 + length).map((byte, at) => byte ^ mask[at % 4]));
      buffered = buffered.subarray(offset + 4 + length);
      if (opcode === 0x8) return socket.end(Buffer.from([0x88, 0x00]));
      if (opcode !== 0x1) continue;
      const reply = Buffer.from(`echo: ${body.toString()}`);
      socket.write(Buffer.concat([Buffer.from([0x81, reply.length]), reply]));
    }
  });
}
