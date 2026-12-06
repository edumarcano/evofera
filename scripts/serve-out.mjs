import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve(import.meta.dirname, '..', 'out');
const OUT_PREFIX = `${OUT_DIR}${path.sep}`;
const PORT = Number(process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((req, res) => {
  let urlPath;
  try {
    urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  // Remove leading slashes so path.resolve joins strictly beneath OUT_DIR
  const rel = urlPath.replace(/^[/\\]+/, '');
  let filePath = path.resolve(OUT_DIR, rel || 'index.html');

  if (filePath !== OUT_DIR && !filePath.startsWith(OUT_PREFIX)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    const indexCandidate = path.join(filePath, 'index.html');
    if (fs.existsSync(indexCandidate)) {
      filePath = indexCandidate;
    } else if (fs.existsSync(`${filePath}.html`)) {
      filePath = `${filePath}.html`;
    }
  } else if (!fs.existsSync(filePath) && fs.existsSync(`${filePath}.html`)) {
    filePath = `${filePath}.html`;
  } else if (!fs.existsSync(filePath) && path.basename(filePath).startsWith('__next.') && filePath.endsWith('.txt')) {
    const dir = path.dirname(filePath);
    const nested = path.basename(filePath).replace(/\.(\$[^.]+|__[^.]+)/g, `${path.sep}$1`);
    const candidate = path.resolve(dir, nested);
    if (candidate.startsWith(OUT_PREFIX) && fs.existsSync(candidate)) {
      filePath = candidate;
    }
  }

  if (!filePath.startsWith(OUT_PREFIX) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const isImmutableAsset = ext === '.webp' || ext === '.png' || ext === '.woff2' || urlPath.startsWith('/_next/static/');
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': isImmutableAsset ? 'public, max-age=300' : 'no-cache',
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', 511, () => {
  console.log(`Serving ${OUT_DIR} at http://127.0.0.1:${PORT}`);
});
