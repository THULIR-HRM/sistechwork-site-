import { createServer } from 'http';
import { readFile, stat } from 'fs/promises';
import { existsSync } from 'fs';
import { join, extname, dirname, sep } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const DIST_DIR = join(__dirname, 'dist');

// Pages that moved to a new address
const MOVED = {
  '/platforms': '/products',
};

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain',
};

const NO_STORE = 'no-cache, no-store, must-revalidate';

function redirect(res, location) {
  res.writeHead(301, { Location: location });
  res.end();
}

// Only files inside dist/ are ever served (blocks paths like /..%2fserver.js)
function insideDist(filePath) {
  return filePath.startsWith(DIST_DIR + sep);
}

async function isFile(filePath) {
  try {
    return (await stat(filePath)).isFile();
  } catch {
    return false;
  }
}

async function notFound(res) {
  const page = join(DIST_DIR, '404.html');
  if (existsSync(page)) {
    res.writeHead(404, { 'Content-Type': mimeTypes['.html'], 'Cache-Control': NO_STORE });
    res.end(await readFile(page));
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('404 Not Found');
  }
}

// The file a clean path is served from: /products -> products.html, / -> index.html
async function resolve(pathname) {
  const base = pathname === '/' ? join(DIST_DIR, 'index.html') : join(DIST_DIR, pathname);
  if (!insideDist(base)) return null;
  if (await isFile(base)) return base;
  if (await isFile(base + '.html')) return base + '.html';
  return null;
}

const server = createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const query = reqUrl.search;
    let pathname;
    try {
      pathname = decodeURIComponent(reqUrl.pathname);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('400 Bad Request');
      return;
    }

    // One clean address per page. Older forms redirect to it permanently:
    //   /index.html -> /    /products.html -> /products    /products/ -> /products
    //   /sistechwork/... -> /...    /platforms -> /products
    let clean = pathname.replace(/^\/sistechwork(?=\/|$)/, '') || '/';
    if (clean.length > 1) clean = clean.replace(/\/+$/, '') || '/';
    if (clean.endsWith('.html')) clean = clean.slice(0, -5) || '/';
    if (clean === '/index') clean = '/';
    if (MOVED[clean]) clean = MOVED[clean];
    if (clean === '/404') return notFound(res);
    if (clean !== pathname) {
      if (await resolve(clean)) return redirect(res, clean + query);
      return notFound(res);
    }

    const filePath = await resolve(pathname);
    if (!filePath) return notFound(res);

    const ext = extname(filePath).toLowerCase();
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    const data = await readFile(filePath);

    const isHtml = ext === '.html';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': isHtml ? NO_STORE : 'public, max-age=3600',
    });
    res.end(data);
  } catch (err) {
    console.error('Server error:', err);
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('500 Internal Server Error');
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Sistechwork server running on port ${PORT}`);
});
