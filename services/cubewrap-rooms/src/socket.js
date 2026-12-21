import { randomInt, randomUUID } from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import game from './match.js';

const protocol = 1;
const maxRooms = 50;
const maxConnections = 160;
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const validCode = /^[A-HJ-NP-Z2-9]{10}$/;
const origins = new Set([
  'https://relicforge.io',
  'https://www.relicforge.io',
  'https://cryptoferd.github.io',
  'https://cubewrap-snake-3d.cryptoferd.chatgpt.site'
]);
const socketPath = '/cubewrap/socket';

function displayName(value, limit) {
  if (typeof value !== 'string') return '';
  return Array.from(value.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim()).slice(0, limit).join('');
}

export function attachCubewrap(server, { allowLocal = false } = {}) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const rooms = new Map();
  const clients = new Map();

  function send(ws, message) {
    if (ws.readyState !== WebSocket.OPEN) return;
    if (ws.bufferedAmount > 128 * 1024) {
      ws.terminate();
      return;
    }
    ws.send(JSON.stringify(message));
  }

  function directory() {
    return [...rooms.values()]
      .filter(room => !room.private && room.state.phase !== 'active' && room.clients.size < game.palette.length)
      .map(room => ({ code: room.code, name: room.name, count: room.clients.size }));
  }

  function publishDirectory() {
    const message = { type: 'rooms', rooms: directory() };
    for (const [ws, client] of clients) if (!client.room) send(ws, message);
  }

  function publishRoom(room, now = Date.now()) {
    const message = {
      type: 'state',
      state: {
        ...game.snapshot(room.state),
        countdown: Math.max(0, Math.ceil((room.startAt - now) / 1000))
      }
    };
    room.lastCountdown = message.state.countdown;
    for (const ws of room.clients) send(ws, message);
  }

  function admit(ws, client, room, requestedColor) {
    room.clients.add(ws);
    client.room = room;
    send(ws, {
      type: 'joined', id: client.id, code: room.code, name: room.name,
      private: room.private, hosting: room.host === ws,
      colorTaken: game.palette.includes(requestedColor) &&
        room.state.players.find(player => player.id === client.id)?.color !== requestedColor
    });
    publishRoom(room);
    publishDirectory();
  }

  function leave(ws, client) {
    const room = client.room;
    if (!room) return;
    client.room = null;
    room.clients.delete(ws);
    if (room.host === ws) {
      rooms.delete(room.code);
      for (const guest of room.clients) {
        clients.get(guest).room = null;
        send(guest, { type: 'ended', message: 'The host left the game.' });
      }
      room.clients.clear();
    } else {
      game.removePlayer(room.state, client.id);
      publishRoom(room);
    }
    publishDirectory();
  }

  function onMessage(ws, client, raw, binary) {
    if (binary) return;
    const now = Date.now();
    if (now - client.windowAt >= 1000) {
      client.windowAt = now;
      client.messageCount = 0;
    }
    if (++client.messageCount > 28) return;
    let message;
    try { message = JSON.parse(raw.toString()); } catch { return; }
    if (!message || typeof message !== 'object') return;
    const error = text => send(ws, { type: 'error', message: text });
    const room = client.room;
    switch (message.type) {
      case 'host': {
        if (room) return error('Leave your current room before hosting another.');
        if (rooms.size >= maxRooms) return error('The room server is full. Try again shortly.');
        let code;
        do {
          code = Array.from({ length: 10 }, () => alphabet[randomInt(alphabet.length)]).join('');
        } while (rooms.has(code));
        const playerName = displayName(message.playerName, 18);
        const name = displayName(message.roomName, 32) || (playerName ? playerName + '’s room' : 'Deathmatch');
        const next = { code, name, private: message.private === true, host: ws, clients: new Set(),
          state: game.createMatch(), startAt: 0, nextTickAt: 0, lastCountdown: null };
        game.addPlayer(next.state, client.id, playerName, message.color);
        rooms.set(code, next);
        admit(ws, client, next, message.color);
        break;
      }
      case 'join': {
        if (room) return error('Leave your current room before joining another.');
        if (now - client.lastJoin < 1000) return error('Wait a moment before trying another code.');
        client.lastJoin = now;
        const code = message.code;
        if (typeof code !== 'string' || !validCode.test(code)) return error('Enter the 10-character game code.');
        const next = rooms.get(code);
        if (!next) return error('No open room has that code. Ask the host to check it.');
        if (next.state.phase === 'active') return error('That match is already in progress. Try after the round.');
        if (!game.addPlayer(next.state, client.id, displayName(message.playerName, 18), message.color)) return error('That room is full.');
        admit(ws, client, next, message.color);
        break;
      }
      case 'color':
        if (!room || room.state.phase === 'active') return error('Choose a color between rounds.');
        if (!game.chooseColor(room.state, client.id, message.color)) return error('That color is already taken.');
        publishRoom(room);
        break;
      case 'start':
        if (!room || room.host !== ws) return error('Only the host can start the match.');
        if (!game.startMatch(room.state)) return error('You need at least two players to start.');
        room.startAt = now + 3000;
        room.nextTickAt = room.startAt;
        publishRoom(room, now);
        publishDirectory();
        break;
      case 'turn':
        if (room && message.round === room.state.round) game.queueTurn(room.state, client.id, message.direction);
        break;
      case 'leave':
        leave(ws, client);
        send(ws, { type: 'ended', message: '' });
        break;
      default:
        break;
    }
  }

  wss.on('connection', ws => {
    const client = { id: randomUUID(), room: null, alive: true, lastJoin: 0, windowAt: 0, messageCount: 0 };
    clients.set(ws, client);
    ws.on('pong', () => { client.alive = true; });
    ws.on('message', (raw, binary) => onMessage(ws, client, raw, binary));
    ws.on('error', () => ws.terminate());
    ws.on('close', () => {
      clients.delete(ws);
      leave(ws, client);
    });
    send(ws, { type: 'ready', protocol, rooms: directory() });
  });

  function upgrade(request, socket, head) {
    if (request.url?.split('?', 1)[0] !== socketPath) return;
    const origin = request.headers.origin;
    const localOrigin = allowLocal && typeof origin === 'string' && /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(origin);
    if (!origins.has(origin) && !localOrigin) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    if (clients.size >= maxConnections) {
      socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
      return;
    }
    wss.handleUpgrade(request, socket, head, ws => wss.emit('connection', ws));
  }
  server.on('upgrade', upgrade);

  const frames = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.state.phase !== 'active') continue;
      if (now < room.startAt) {
        if (Math.ceil((room.startAt - now) / 1000) !== room.lastCountdown) publishRoom(room, now);
        continue;
      }
      if (now < room.nextTickAt) continue;
      game.stepMatch(room.state);
      const interval = game.tickMs / game.pace(room.state);
      room.nextTickAt = Math.max(now - interval / 2, room.nextTickAt) + interval;
      publishRoom(room, now);
      if (room.state.phase === 'finished') publishDirectory();
    }
  }, 10);
  const heartbeat = setInterval(() => {
    for (const [ws, client] of clients) {
      if (!client.alive) {
        ws.terminate();
        continue;
      }
      client.alive = false;
      ws.ping();
    }
  }, 24000);
  frames.unref();
  heartbeat.unref();

  return () => {
    server.off('upgrade', upgrade);
    clearInterval(frames);
    clearInterval(heartbeat);
    for (const ws of clients.keys()) ws.terminate();
    wss.close();
  };
}
