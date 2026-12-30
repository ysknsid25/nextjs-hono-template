import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 3001);

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};

// 本番の Next.js と URL を揃えるため、/stacks/demo は mock/stacks/demo/index.html を返し、末尾スラッシュへのリダイレクトはしない
const resolveFile = (rawPathname) => {
  let pathname;
  try {
    pathname = decodeURIComponent(rawPathname);
  }
  catch {
    return null;
  }
  const relative = extname(pathname) ? pathname : join(pathname, 'index.html');
  const file = normalize(join(root, relative));
  return file.startsWith(root + sep) ? file : null;
};

createServer(async (req, res) => {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost');
  const file = resolveFile(pathname);
  if (!file) {
    res.writeHead(400).end();
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': contentTypes[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  }
  catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not Found');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`mock server: http://localhost:${port}`);
});
