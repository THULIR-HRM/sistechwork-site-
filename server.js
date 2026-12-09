import { createServer } from 'http';
import { readFile, stat } from 'fs/promises';
import { existsSync } from 'fs';
import { join, extname, dirname, sep } from 'path';
import { fileURLToPath } from 'url';
import { brotliCompressSync, gzipSync, constants as zlib } from 'zlib';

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
  '.xml': 'application/xml; charset=utf-8',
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
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

// Text types are compressed; images and woff2 are compressed already
const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.json', '.xml', '.svg', '.txt', '.ico', '.webmanifest', '.ttf']);

// HTML is checked with the server on every visit (an unchanged page answers 304),
// which still lets the browser keep pages for instant back/forward.
const HTML_CACHE = 'no-cache';
// CSS and JS links carry ?v=, so a new version is a new address: keep them a year
const VERSIONED_CACHE = 'public, max-age=31536000, immutable';
// Images and fonts keep their names when replaced, so a week, then check again
const ASSET_CACHE = 'public, max-age=604800, stale-while-revalidate=86400';

const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

function redirect(res, location) {
  res.writeHead(301, { Location: location, ...SECURITY });
  res.end();
}

// Only files inside dist/ are ever served (blocks paths like /..%2fserver.js)
function insideDist(filePath) {
  return filePath.startsWith(DIST_DIR + sep);
}

async function fileStat(filePath) {
  try {
    const s = await stat(filePath);
    return s.isFile() ? s : null;
  } catch {
    return null;
  }
}

// Each file is read and compressed once per version on disk, then served from memory
const cache = new Map();

async function load(filePath, s) {
  const key = filePath;
  const hit = cache.get(key);
  if (hit && hit.mtime === s.mtimeMs && hit.size === s.size) return hit;
  const raw = await readFile(filePath);
  const ext = extname(filePath).toLowerCase();
  const entry = {
    mtime: s.mtimeMs,
    size: s.size,
    raw,
    etag: `"${s.size.toString(16)}-${Math.floor(s.mtimeMs).toString(16)}"`,
    lastModified: new Date(s.mtimeMs).toUTCString(),
    br: null,
    gz: null,
  };
  if (COMPRESSIBLE.has(ext) && raw.length > 1024) {
    entry.br = brotliCompressSync(raw, {
      params: {
        [zlib.BROTLI_PARAM_QUALITY]: 11,
        [zlib.BROTLI_PARAM_SIZE_HINT]: raw.length,
      },
    });
    entry.gz = gzipSync(raw, { level: 9 });
  }
  cache.set(key, entry);
  return entry;
}

function pickEncoding(req, entry) {
  if (!entry.br) return null;
  const accept = req.headers['accept-encoding'] || '';
  if (/\bbr\b/.test(accept)) return 'br';
  if (/\bgzip\b/.test(accept)) return 'gzip';
  return null;
}

async function send(req, res, filePath, s, status, cacheControl) {
  const entry = await load(filePath, s);
  const ext = extname(filePath).toLowerCase();
  const headers = {
    'Content-Type': mimeTypes[ext] || 'application/octet-stream',
    'Cache-Control': cacheControl,
    ETag: entry.etag,
    'Last-Modified': entry.lastModified,
    ...SECURITY,
  };
  if (entry.br) headers.Vary = 'Accept-Encoding';

  if (status === 200 && req.headers['if-none-match'] === entry.etag) {
    res.writeHead(304, headers);
    res.end();
    return;
  }

  const enc = pickEncoding(req, entry);
  const body = enc === 'br' ? entry.br : enc === 'gzip' ? entry.gz : entry.raw;
  if (enc) headers['Content-Encoding'] = enc;
  headers['Content-Length'] = body.length;
  res.writeHead(status, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}

async function notFound(req, res) {
  const page = join(DIST_DIR, '404.html');
  const s = existsSync(page) ? await fileStat(page) : null;
  if (s) return send(req, res, page, s, 404, HTML_CACHE);
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('404 Not Found');
}

// The file a clean path is served from: /products -> products.html, / -> index.html
async function resolve(pathname) {
  const base = pathname === '/' ? join(DIST_DIR, 'index.html') : join(DIST_DIR, pathname);
  if (!insideDist(base)) return null;
  let s = await fileStat(base);
  if (s) return { filePath: base, s };
  s = await fileStat(base + '.html');
  if (s) return { filePath: base + '.html', s };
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
    if (clean === '/404') return notFound(req, res);
    if (clean !== pathname) {
      if (await resolve(clean)) return redirect(res, clean + query);
      return notFound(req, res);
    }

    const found = await resolve(pathname);
    if (!found) return notFound(req, res);

    const ext = extname(found.filePath).toLowerCase();
    let cacheControl = ASSET_CACHE;
    if (ext === '.html') cacheControl = HTML_CACHE;
    else if ((ext === '.css' || ext === '.js') && reqUrl.searchParams.has('v')) cacheControl = VERSIONED_CACHE;
    else if (ext === '.xml' || ext === '.txt') cacheControl = 'public, max-age=3600';

    await send(req, res, found.filePath, found.s, 200, cacheControl);
  } catch (err) {
    console.error('Server error:', err);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('500 Internal Server Error');
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Sistechwork server running on port ${PORT}`);
});
