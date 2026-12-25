// Builds the performance lab and its web-page twin, opens them one after the other, and collects what they
// measure. README.md says what each number means.
//
//   node bench.mjs --platform ios     [--simulator <udid>] [--rounds 5] [--out results.json]
//   node bench.mjs --platform android [--serial <id>]
//   node bench.mjs --serve            only serve: open the printed links yourself, on a phone for example
//
// iOS needs a booted simulator, and Android a device adb sees. Both need Lynx Explorer installed.
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { buildWeb } from './web/build.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const { values: args } = parseArgs({
  options: {
    platform: { type: 'string' },
    simulator: { type: 'string', default: 'booted' },
    serial: { type: 'string' },
    rounds: { type: 'string', default: '5' },
    only: { type: 'string' },
    /** `lynx` or `web`: just one of the two. */
    target: { type: 'string' },
    out: { type: 'string' },
    serve: { type: 'boolean', default: false },
  },
});
const PORT = 8795;
const rounds = Number(args.rounds);
const lan = Object.values(networkInterfaces()).flat().find((address) => address?.family === 'IPv4' && !address.internal)?.address;
const origin = `http://${args.serve ? lan : '127.0.0.1'}:${PORT}`;
const dist = path.join(here, 'dist-bench');
const run = (command, argv, options) => execFileSync(command, argv, { encoding: 'utf8', stdio: 'pipe', ...options });

run('pnpm', ['exec', 'rspeedy', 'build', '--environment', 'lynx'], { cwd: here, env: { ...process.env, BENCH_DIST: dist, BENCH_ORIGIN: origin } });
await buildWeb(path.join(dist, 'page'));

const results = [];
let arrived = () => {};
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
createServer((req, res) => {
  const { pathname } = new URL(req.url, origin);
  if (req.method === 'POST' && pathname === '/results') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      res.writeHead(204, { 'Access-Control-Allow-Origin': '*' }).end();
      const result = JSON.parse(body);
      results.push(result);
      console.log(`${result.platform}: round ${results.filter((other) => other.platform === result.platform).length}`);
      arrived();
    });
    return;
  }
  const file = path.join(dist, path.normalize(pathname));
  if (!file.startsWith(dist) || !existsSync(file) || pathname.endsWith('/')) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
}).listen(PORT, args.serve ? '0.0.0.0' : '127.0.0.1');

const query = `auto=${rounds}${args.only ? `&only=${args.only}` : ''}`;
const LINKS = {
  lynx: `lynx://open?url=${origin}/main.lynx.bundle?${args.only ? encodeURIComponent(query) : query}`,
  web: `${origin}/page/index.html?${query}`,
};

if (args.serve) {
  console.log(`ng-lynx:  ${origin}/main.lynx.bundle?auto=${rounds}\nweb page: ${LINKS.web}\nResults arrive here. Ctrl+C ends.`);
} else {
  const adb = process.env.ANDROID_HOME ? path.join(process.env.ANDROID_HOME, 'platform-tools/adb') : 'adb';
  const device = args.serial ? ['-s', args.serial] : [];
  const open = {
    ios: (link) => run('xcrun', ['simctl', 'openurl', args.simulator, link]),
    android: (link) => run(adb, [...device, 'shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', `'${link}'`]),
  }[args.platform];
  if (!open) throw new Error('--platform is ios or android');
  if (args.platform === 'android') run(adb, [...device, 'reverse', `tcp:${PORT}`, `tcp:${PORT}`]);
  for (const target of args.target ? [args.target] : ['lynx', 'web']) {
    const wanted = results.length + rounds;
    open(LINKS[target]);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`${target}: no result in time`)), rounds * 120_000);
      arrived = () => {
        if (results.length < wanted) return;
        clearTimeout(timer);
        resolve();
      };
    });
  }
  summarize();
  if (args.out) writeFileSync(args.out, JSON.stringify({ platform: args.platform, date: new Date().toISOString(), results }));
  process.exit(0);
}

/** The median of every number over the rounds. */
function summarize() {
  const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  for (const platform of new Set(results.map((result) => result.platform))) {
    const mine = results.filter((result) => result.platform === platform);
    const table = (key, columns) =>
      Object.fromEntries(
        mine[0][key].map(({ id }) => {
          const all = mine.map((result) => result[key].find((entry) => entry.id === id));
          return [id, Object.fromEntries(columns.map((column) => [column, median(all.map((entry) => entry[column]))]))];
        }),
      );
    console.log(`\n${platform} (${mine[0].engine}), medians of ${mine.length} rounds`);
    console.table(table('cases', ['work', 'fps', 'longest', 'p95', 'dropped']));
    if (mine[0].mounts.length) console.table(table('mounts', ['script', 'applied', 'longest']));
    const pings = mine.flatMap((result) => result.pings).sort((a, b) => a - b);
    if (pings.length) console.log(`across the threads and back: median ${median(pings)} ms, p95 ${pings[Math.floor(pings.length * 0.95)]} ms`);
  }
}
