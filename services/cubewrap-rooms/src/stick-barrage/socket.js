import {randomInt, randomUUID} from 'node:crypto';
import {WebSocket, WebSocketServer} from 'ws';
import {classes, makeGame, tick, command, view} from './engine.js';
import {playBot} from './bot.js';
import {defaultMap, mapIds, mapsForClient, proceduralMap, sceneFor} from './maps.js';

export const barrageSocketPath = '/stick-barrage/socket';
const origins = new Set(['https://relicforge.io', 'https://www.relicforge.io', 'https://cryptoferd.github.io']);
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const roomCode = /^[A-HJ-NP-Z2-9]{8}$/;
const types = Object.keys(classes);

function options() {
  const pool = [...types];
  return Array.from({length: 3}, () => pool.splice(randomInt(pool.length), 1)[0]);
}

export function attachStickBarrage(server, {allowLocal = false} = {}) {
  const wss = new WebSocketServer({noServer: true, maxPayload: 1024});
  const clients = new Map();
  const rooms = new Map();

  function send(client, data) {
    if (client.ws.readyState !== WebSocket.OPEN) return;
    if (client.ws.bufferedAmount > 256 * 1024) return client.ws.terminate();
    client.ws.send(JSON.stringify(data));
  }

  function publish(room) {
    const game = room.game;
    const state = {
      type: 'state', phase: room.phase, code: room.code, mode: room.mode, difficulty: room.difficulty,
      size: room.size, map: room.map, scene: room.scene, seats: room.seats.map(client => client?.name ?? null),
      roll: room.roll, chooser: room.chooser, first: room.first, draft: room.draft, options: room.options,
      rosters: room.rosters, game: game && view(game)
    };
    for (let seat = 0; seat < 2; seat++) {
      const client = room.seats[seat];
      if (!client?.ws) continue;
      let landscape;
      if (game && client.landGame !== game) {
        client.landGame = game;
        client.holes = 0;
        landscape = game.field.heights;
      }
      const holes = game && game.field.holes.slice(client.holes);
      if (holes?.length) client.holes += holes.length;
      send(client, {...state, seat, picked: room.picks[seat] !== null, landscape, holes});
    }
  }

  function rollForOrder(room) {
    if (room.picks.some(pick => pick === null)) return;
    const result = randomInt(1, 11);
    const difference = room.picks.map(pick => Math.abs(pick - result));
    room.roll = {result, picks: [...room.picks]};
    if (difference[0] === difference[1]) {
      room.picks = [null, room.mode === 'bot' ? randomInt(1, 11) : null];
    } else {
      room.chooser = Number(difference[1] < difference[0]);
      room.phase = 'order';
    }
    room.botAt = Date.now() + 1800;
  }

  function startSetup(room) {
    room.phase = room.mapChoice ? 'map' : 'roll';
    if (room.mapChoice) {
      room.map = null;
      room.scene = null;
      room.seed = null;
    } else {
      setMap(room, defaultMap);
    }
    room.roll = null;
    room.picks = [null, room.mode === 'bot' ? randomInt(1, 11) : null];
    room.chooser = null;
    room.first = null;
    room.draft = null;
    room.rosters = [[], []];
    room.options = [];
    room.game = null;
  }

  function setMap(room, map) {
    room.map = map;
    room.seed = randomInt(0x7fffffff);
    room.scene = sceneFor(map, room.seed);
  }

  function startDraft(room, first) {
    room.phase = 'draft';
    room.first = first;
    room.draft = first;
    room.options = options();
    room.botAt = Date.now() + 950;
  }

  function draftPick(room, type) {
    if (!room.options.includes(type)) return;
    room.rosters[room.draft].push(type);
    if (room.rosters.every(roster => roster.length === room.size)) {
      room.phase = 'battle';
      room.game = makeGame(room.rosters, room.first, Math.random, room.map, room.seed);
      room.memory = {};
    } else {
      room.draft = 1 - room.draft;
      room.options = options();
      room.botAt = Date.now() + 950;
    }
  }

  function leave(client) {
    const room = client.room;
    if (!room) return;
    rooms.delete(room.code);
    client.room = null;
    for (const other of room.seats) {
      if (!other?.ws || other === client) continue;
      other.room = null;
      send(other, {type: 'ended', message: client.name + ' left the room.'});
    }
  }

  function newRoom(client, request) {
    if (rooms.size >= 35) return send(client, {type: 'error', message: 'The room server is full. Try again shortly.'});
    if (![3, 4, 5].includes(request.size)) return;
    const mode = request.type === 'solo' ? 'bot' : 'online';
    let code;
    do {
      code = Array.from({length: 8}, () => alphabet[randomInt(alphabet.length)]).join('');
    } while (rooms.has(code));
    const difficulty = Number.isInteger(request.difficulty) ? Math.max(1, Math.min(request.difficulty, 10)) : 5;
    const room = {code, mode, difficulty, size: request.size, mapChoice: request.mapChoice === true,
      seats: [client, mode === 'bot' ? {name: 'CPU ' + difficulty} : null], createdAt: Date.now()};
    startSetup(room);
    if (mode === 'online') room.phase = 'waiting';
    client.room = room;
    client.landGame = null;
    rooms.set(code, room);
    publish(room);
  }

  function receive(client, raw) {
    const now = Date.now();
    if (now - client.window >= 1000) {
      client.window = now;
      client.count = 0;
    }
    if (++client.count > 65) return;
    let request;
    try { request = JSON.parse(raw.toString()); } catch { return; }
    if (!request || typeof request !== 'object') return;
    const room = client.room;
    if (['host', 'solo', 'join'].includes(request.type)) {
      if (room || now < client.entryAt) return;
      client.entryAt = now + 650;
      const name = typeof request.name === 'string' ? request.name.slice(0, 24).replace(/[\p{Cc}\p{Cf}]/gu, '').trim() : '';
      if (!name) return send(client, {type: 'error', message: 'Enter a display name.'});
      client.name = name;
      if (request.type !== 'join') return newRoom(client, request);
      const match = typeof request.code === 'string' && roomCode.test(request.code) ? rooms.get(request.code) : null;
      if (match?.phase !== 'waiting') return send(client, {type: 'error', message: 'No waiting room has that code.'});
      match.seats[1] = client;
      startSetup(match);
      client.room = match;
      client.landGame = null;
      publish(match);
      return;
    }
    if (!room) return;
    const seat = room.seats.indexOf(client);
    switch (request.type) {
      case 'leave':
        leave(client);
        send(client, {type: 'ended'});
        break;
      case 'replay':
        if (seat !== 0 || room.game?.phase !== 'finished') return;
        startSetup(room);
        publish(room);
        break;
      case 'select-map':
        if (seat !== 0 || room.phase !== 'map') return;
        if (request.map !== 'random' && request.map !== proceduralMap && !mapIds.includes(request.map)) return;
        setMap(room, request.map === 'random' ? mapIds[randomInt(mapIds.length)] : request.map);
        room.phase = 'roll';
        publish(room);
        break;
      case 'number':
        if (room.phase !== 'roll' || room.picks[seat] !== null ||
            !Number.isInteger(request.number) || request.number < 1 || request.number > 10) return;
        room.picks[seat] = request.number;
        rollForOrder(room);
        publish(room);
        break;
      case 'order':
        if (room.phase !== 'order' || seat !== room.chooser || ![0, 1].includes(request.first)) return;
        startDraft(room, request.first);
        publish(room);
        break;
      case 'draft':
        if (room.phase !== 'draft' || seat !== room.draft) return;
        draftPick(room, request.soldier);
        publish(room);
        break;
      default:
        if (room.phase === 'battle' && seat === room.game.team) {
          command(room.game, request);
        }
    }
  }

  wss.on('connection', ws => {
    const client = {ws, id: randomUUID(), alive: true, window: 0, count: 0, entryAt: 0};
    clients.set(ws, client);
    ws.on('pong', () => { client.alive = true; });
    ws.on('message', (raw, binary) => { if (!binary) receive(client, raw); });
    ws.on('error', () => ws.terminate());
    ws.on('close', () => { clients.delete(ws); leave(client); });
    send(client, {type: 'ready', maps: mapsForClient, procedural: {id: proceduralMap, name: 'Procedural Battlefield'}});
  });

  function upgrade(request, socket, head) {
    if (request.url?.split('?', 1)[0] !== barrageSocketPath) return;
    const origin = request.headers.origin || '';
    if (!origins.has(origin) && !(allowLocal && /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(origin))) {
      return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    }
    if (clients.size >= 120) return socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
    wss.handleUpgrade(request, socket, head, ws => wss.emit('connection', ws));
  }
  server.on('upgrade', upgrade);

  let sequence = 0;
  const frames = setInterval(() => {
    sequence++;
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.phase === 'waiting' && now - room.createdAt > 45 * 60_000) {
        const host = room.seats[0];
        leave(host);
        send(host, {type: 'ended', message: 'The invite room expired. Create a new room to play.'});
        continue;
      }
      if (room.mode === 'bot' && room.botAt <= now) {
        if (room.phase === 'order' && room.chooser === 1) {
          startDraft(room, room.difficulty >= 6 ? 1 : randomInt(2));
          publish(room);
        } else if (room.phase === 'draft' && room.draft === 1) {
          const pick = room.difficulty >= 7 && room.options.includes('rail') && !room.rosters[1].includes('rail')
            ? 'rail' : room.options[randomInt(room.options.length)];
          draftPick(room, pick);
          publish(room);
        }
      }
      const game = room.game;
      if (!game || game.phase === 'finished') continue;
      if (game.team === 1 && room.mode === 'bot') playBot(game, room.memory, room.difficulty);
      tick(game, 1 / 30);
      if (sequence % 2 === 0 || game.phase === 'finished') publish(room);
    }
  }, 1000 / 30);
  const heartbeat = setInterval(() => {
    for (const client of clients.values()) {
      if (!client.alive) {
        client.ws.terminate();
      } else {
        client.alive = false;
        client.ws.ping();
      }
    }
  }, 25_000);
  frames.unref();
  heartbeat.unref();
  return () => {
    server.off('upgrade', upgrade);
    clearInterval(frames);
    clearInterval(heartbeat);
    for (const client of clients.values()) {
      client.room = null;
      client.ws.terminate();
    }
    rooms.clear();
    wss.close();
  };
}
