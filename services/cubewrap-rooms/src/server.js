import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {createServer} from 'node:http';
import {dirname, extname, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {attachCubewrap} from './socket.js';
import {attachSketchRelay} from './sketch-relay.js';

const port = Number(process.env.PORT || 8080);
const local = process.argv.includes('--local');
const games = resolve(dirname(fileURLToPath(import.meta.url)), '../../../games');
const contentTypes = new Map([
  ['.html', 'text/html; charset=utf-8'], ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'], ['.jpg', 'image/jpeg'], ['.png', 'image/png']
]);

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') return response.writeHead(405).end();
  if (request.url === '/health' || request.url === '/sketch-relay/health') {
    const service = request.url === '/health' ? 'cubewrap' : 'sketch-relay';
    response.writeHead(200, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'});
    response.end(JSON.stringify({ok: true, service, protocol: 1}));
    return;
  }

  if (local) {
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      if (pathname === '/' || pathname === '/games') {
        return response.writeHead(302, {Location: '/games/'}).end();
      }
      if (!pathname.startsWith('/games/')) return response.writeHead(404).end();
      const suffix = pathname.slice('/games/'.length);
      const file = resolve(games, suffix + (pathname.endsWith('/') ? 'index.html' : ''));
      const contentType = contentTypes.get(extname(file));
      if (file.startsWith(games + sep) && contentType && (await stat(file)).isFile()) {
        response.writeHead(200, {'Content-Type': contentType, 'Cache-Control': 'no-store'});
        if (request.method === 'HEAD') return response.end();
        const stream = createReadStream(file);
        stream.on('error', () => response.destroy());
        return stream.pipe(response);
      }
    } catch {
      // Invalid and missing preview paths are handled below.
    }
  }
  response.writeHead(404).end();
});
const stopCubewrap = attachCubewrap(server, {allowLocal: local});
const stopSketch = attachSketchRelay(server, {allowLocal: local});
const host = local ? '127.0.0.1' : '0.0.0.0';
server.listen(port, host, () => console.log('Room service listening on ' + host + ':' + port));

function shutdown() {
  stopCubewrap();
  stopSketch();
  server.close();
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
