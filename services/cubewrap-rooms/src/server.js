import { createServer } from 'node:http';
import { attachCubewrap } from './socket.js';

const port = Number(process.env.PORT || 8080);
const server = createServer((request, response) => {
  if (request.url === '/health' && (request.method === 'GET' || request.method === 'HEAD')) {
    response.writeHead(200, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'});
    response.end(JSON.stringify({ok: true, service: 'cubewrap', protocol: 1}));
    return;
  }
  response.writeHead(404).end();
});
const stop = attachCubewrap(server);
server.listen(port, '0.0.0.0', () => console.log('Cubewrap room service listening on port ' + port));

function shutdown() {
  stop();
  server.close();
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
