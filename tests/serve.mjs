// Serves one build for the browser tests: node tests/serve.mjs <folder> <port>
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const [folder, port] = process.argv.slice(2);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

createServer(async ({ url }, response) => {
  const { pathname } = new URL(url, 'http://localhost');
  const file = normalize(pathname === '/' ? '/index.html' : pathname);
  try {
    const body = await readFile(join(folder, file));
    response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'text/plain' }).end(body);
  } catch {
    const lost = await readFile(join(folder, '404.html'));
    response.writeHead(404, { 'Content-Type': types['.html'] }).end(lost);
  }
}).listen(Number(port), 'localhost');
