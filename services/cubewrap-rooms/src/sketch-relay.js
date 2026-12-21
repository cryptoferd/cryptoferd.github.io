import {randomInt, randomUUID} from 'node:crypto';
import {WebSocket, WebSocketServer} from 'ws';
import {matchesGuess, words} from './sketch-words.js';

export const sketchSocketPath = '/sketch-relay/socket';
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const roundDuration = 75_000;
const revealDuration = 5_000;
const maxPlayers = 10;
const origins = new Set(['https://relicforge.io', 'https://www.relicforge.io', 'https://cryptoferd.github.io']);
const colorPattern = /^#[0-9a-f]{6}$/i;
const roomCodePattern = /^[A-HJ-NP-Z2-9]{8}$/;

function clean(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.slice(0, maxLength).replace(/[\p{Cc}\p{Cf}]/gu, '').trim();
}

function point(value) {
  return Array.isArray(value) && value.length === 2 &&
    value.every((n, i) => Number.isInteger(n) && n >= 0 && n < [900, 600][i]);
}

function drawing(message) {
  if (message.tool === 'clear') return {tool: 'clear'};
  if (!point(message.at) || typeof message.color !== 'string' || !colorPattern.test(message.color)) return;
  if (message.tool === 'fill') return {tool: 'fill', at: message.at, color: message.color};
  if (message.tool !== 'brush' && message.tool !== 'eraser') return;
  if (!Number.isInteger(message.size) || message.size < 2 || message.size > 44) return;
  if (!Array.isArray(message.to) || message.to.length < 1 || message.to.length > 48 || !message.to.every(point)) return;
  return {tool: message.tool, size: message.size, color: message.color, at: message.at, to: message.to};
}

export function attachSketchRelay(server, {allowLocal = false} = {}) {
  const wss = new WebSocketServer({noServer: true, maxPayload: 2048});
  const rooms = new Map();

  function send(ws, data) {
    if (ws.readyState !== WebSocket.OPEN) return;
    if (ws.bufferedAmount > 256 * 1024) return ws.terminate();
    ws.send(JSON.stringify(data));
  }

  function publish(room) {
    const state = {
      type: 'state', code: room.code, host: room.host.id, phase: room.phase,
      round: room.round, total: room.total, drawer: room.drawer?.id ?? null,
      hint: room.answer.replace(/[a-z]/g, '_'), deadline: room.deadline, now: Date.now(),
      players: [...room.players].map(player => ({
        id: player.id, name: player.name, score: player.score, guessed: player.guessed
      })),
      recent: room.recent
    };
    for (const player of room.players) {
      const canSeeAnswer = room.phase !== 'drawing' || player === room.drawer;
      send(player.ws, {...state, answer: canSeeAnswer ? room.answer : ''});
    }
  }

  function turn(room) {
    if (room.timer) clearTimeout(room.timer);
    room.timer = null;
    const drawer = room.queue.shift();
    if (!drawer || room.players.size < 2) {
      room.phase = 'finished';
      room.drawer = null;
      room.deadline = 0;
      publish(room);
      return;
    }
    if (room.available.length === 0) room.available = [...words];
    room.phase = 'drawing';
    room.round++;
    room.drawer = drawer;
    room.answer = room.available.splice(randomInt(room.available.length), 1)[0];
    room.deadline = Date.now() + roundDuration;
    room.drawCount = 0;
    room.fillAt = 0;
    room.recent = [];
    for (const player of room.players) player.guessed = false;
    room.timer = setTimeout(() => reveal(room), roundDuration);
    publish(room);
  }

  function reveal(room) {
    if (room.phase !== 'drawing') return;
    clearTimeout(room.timer);
    room.phase = 'reveal';
    room.deadline = Date.now() + revealDuration;
    room.timer = setTimeout(() => turn(room), revealDuration);
    publish(room);
  }

  function leave(player) {
    const room = player.room;
    if (!room) return;
    player.room = null;
    room.players.delete(player);
    room.queue = room.queue.filter(other => other !== player);
    if (!room.players.size) {
      clearTimeout(room.timer);
      rooms.delete(room.code);
      return;
    }
    if (room.host === player) room.host = room.players.values().next().value;
    if (room.phase === 'drawing' &&
        (room.drawer === player || [...room.players].every(other => other === room.drawer || other.guessed))) {
      reveal(room);
    } else {
      publish(room);
    }
  }

  function receive(player, input) {
    const now = Date.now();
    if (now - player.window >= 1000) {
      player.window = now;
      player.count = 0;
    }
    if (++player.count > 240) return;
    let message;
    try { message = JSON.parse(input.toString()); } catch { return; }
    if (!message || typeof message !== 'object') return;
    const error = text => send(player.ws, {type: 'error', message: text});
    const room = player.room;

    switch (message.type) {
      case 'create':
      case 'join': {
        if (room) return;
        if (now < player.lobbyAt) return error('Wait a moment before trying again.');
        player.lobbyAt = now + 750;
        const name = clean(message.name, 24);
        if (!name) return error('Enter a display name.');
        let next;
        if (message.type === 'join') {
          next = typeof message.code === 'string' && roomCodePattern.test(message.code) && rooms.get(message.code);
          if (!next) return error('Room not found. Check the invite code.');
          if (next.phase !== 'lobby' && next.phase !== 'finished') return error('A match is in progress. Join after it ends.');
          if (next.players.size >= maxPlayers) return error('This room already has 10 players.');
        } else {
          if (rooms.size >= 40) return error('The room server is full. Try again shortly.');
          let code;
          do {
            code = Array.from({length: 8}, () => alphabet[randomInt(alphabet.length)]).join('');
          } while (rooms.has(code));
          next = {code, host: player, players: new Set(), queue: [], available: [...words],
            phase: 'lobby', round: 0, total: 0, drawer: null, answer: '', deadline: 0, recent: []};
          rooms.set(code, next);
        }
        player.name = name;
        player.score = 0;
        player.guessed = false;
        player.room = next;
        next.players.add(player);
        publish(next);
        return;
      }
      case 'leave':
        leave(player);
        send(player.ws, {type: 'left'});
        return;
      case 'start':
        if (!room || room.host !== player || !['lobby', 'finished'].includes(room.phase)) return;
        if (room.players.size < 2) return error('Invite at least one friend to start.');
        room.round = 0;
        room.total = room.players.size;
        room.queue = [...room.players];
        for (const member of room.players) member.score = 0;
        turn(room);
        return;
      case 'draw': {
        if (room?.phase !== 'drawing' || room.drawer !== player || now >= room.deadline || room.drawCount >= 11000) return;
        const op = drawing(message);
        if (!op) return;
        if (op.tool === 'fill' && now < room.fillAt) return send(player.ws, {type: 'fill-dropped'});
        if (op.tool === 'fill') room.fillAt = now + 130;
        room.drawCount++;
        for (const member of room.players) {
          if (member !== player || op.tool === 'fill') send(member.ws, {type: 'draw', round: room.round, op});
        }
        return;
      }
      case 'guess': {
        if (room?.phase !== 'drawing' || room.drawer === player || player.guessed || now >= room.deadline || now < player.guessAt) return;
        const guess = clean(message.guess, 48);
        if (!guess) return;
        player.guessAt = now + 650;
        if (matchesGuess(guess, room.answer)) {
          const points = Math.round(100 + 900 * (room.deadline - now) / roundDuration);
          player.score += points;
          player.guessed = true;
          room.recent.push({name: player.name, points});
          if ([...room.players].every(member => member === room.drawer || member.guessed)) {
            reveal(room);
            return;
          }
        } else {
          room.recent.push({name: player.name, guess});
        }
        room.recent = room.recent.slice(-12);
        publish(room);
      }
    }
  }

  wss.on('connection', ws => {
    const player = {ws, id: randomUUID(), room: null, alive: true, window: 0, count: 0, lobbyAt: 0, guessAt: 0};
    ws.on('pong', () => { player.alive = true; });
    ws.on('message', (input, binary) => { if (!binary) receive(player, input); });
    ws.on('close', () => leave(player));
    ws.on('error', () => ws.terminate());
    ws.sketchPlayer = player;
    send(ws, {type: 'ready', id: player.id});
  });

  function upgrade(request, socket, head) {
    const path = request.url?.split('?', 1)[0];
    if (path === '/cubewrap/socket') return;
    if (path !== sketchSocketPath) return socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    const origin = request.headers.origin || '';
    if (!origins.has(origin) && !(allowLocal && /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(origin))) {
      return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    }
    if (wss.clients.size >= 180) return socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
    wss.handleUpgrade(request, socket, head, ws => wss.emit('connection', ws));
  }
  server.on('upgrade', upgrade);
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.sketchPlayer.alive) {
        ws.terminate();
        continue;
      }
      ws.sketchPlayer.alive = false;
      ws.ping();
    }
  }, 25_000);
  heartbeat.unref();

  return () => {
    server.off('upgrade', upgrade);
    clearInterval(heartbeat);
    for (const room of rooms.values()) clearTimeout(room.timer);
    rooms.clear();
    for (const ws of wss.clients) {
      ws.sketchPlayer.room = null;
      ws.terminate();
    }
    wss.close();
  };
}
