// PCGuide ローカル配信サーバー（依存ゼロ・PCと同一Wi-FiのiPhoneから即アクセス可能）
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const portIdx = args.indexOf('--port');
const PORT = portIdx >= 0 ? Number(args[portIdx + 1]) || 4173 : Number(process.env.PORT || 4173);
const HOST = args.includes('--local-only') ? '127.0.0.1' : '0.0.0.0';
const AUTO_OPEN = args.includes('--open');

function openBrowser(url) {
  if (process.platform !== 'win32') return;
  try {
    const child = spawn('cmd.exe', ['/c', 'start', '', url], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true
    });
    child.unref();
  } catch {
    // ブラウザ自動起動に失敗してもサーバー自体は継続
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8'
};

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

const server = http.createServer((req, res) => {
  if (!req.url || !['GET', 'HEAD'].includes(req.method || '')) {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let pathname = '/';
  try {
    pathname = decodeURIComponent(new URL(req.url, `http://127.0.0.1:${PORT}`).pathname);
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  if (pathname === '/') pathname = '/index.html';

  const safePath = path.resolve(ROOT, '.' + pathname);
  if (!safePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(safePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(safePath).toLowerCase();
    const contentType = MIME[ext] || 'application/octet-stream';
    const cacheControl = 'no-cache';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff'
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(safePath);
    stream.on('error', () => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
    stream.pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  const localUrl = `http://127.0.0.1:${PORT}/`;
  console.log('====================================================');
  console.log(' PCGuide ローカルサーバーを起動しました');
  console.log('----------------------------------------------------');
  console.log(` PC用URL      : ${localUrl}`);
  if (HOST === '0.0.0.0') {
    const ips = getLanIps();
    if (ips.length > 0) {
      for (const ip of ips) {
        console.log(` iPhone用URL  : http://${ip}:${PORT}/`);
      }
      console.log(' ※ 同じWi-FiのiPhone Safariで上記URLを開けます');
    }
  }
  console.log(' 終了するにはこのウィンドウで Ctrl+C を押してください');
  console.log('====================================================');
  if (AUTO_OPEN) openBrowser(localUrl);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    const localUrl = `http://127.0.0.1:${PORT}/`;
    console.log(`ポート ${PORT} はすでに使用中です（PCGuideが既に起動中です）。`);
    console.log(`ブラウザで ${localUrl} を開きます。`);
    if (AUTO_OPEN) openBrowser(localUrl);
    setTimeout(() => process.exit(0), 600);
    return;
  }
  console.error(err);
  process.exit(1);
});
