import {joinRoom} from './vendor/trystero.js';

const core = window.cubewrapCore;
const match = window.cubewrapMatch;
const {add, scale, sub, dot, cross, unit, blend, axes, faces, centerOf} = core;
const $ = id => document.getElementById(id);
const appId = 'cryptoferd.github.io/games/cubewrap-deathmatch-v1';
const validCode = /^[A-HJ-NP-Z2-9]{10}$/;
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const directory = joinRoom({appId}, 'public-directory');
const listings = directory.makeAction('listings');
const discovered = new Map();
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = $('match-field');
const ctx = canvas.getContext('2d');
let session = null;
let view = null;
let previous = null;
let stateAt = 0;
let watched = null;
let renderedRound = 0;
let camera = null;
let width = 0;
let height = 0;
let lastFrame = 0;
let directoryChecked = false;
let playerSignature = '';

function issueCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), byte => alphabet[byte % alphabet.length]).join('');
}

function normalizedCode(code) {
  return code.toUpperCase().replace(/[\s-]/g, '');
}

function send(action, data, options) {
  return action.send(data, options).catch(() => {});
}

function setStatus(message = '') {
  $('connection-status').textContent = message;
}

function renderDirectory() {
  const list = $('room-list');
  const now = performance.now();
  for (const [peerId, room] of discovered) if (now - room.seen > 13000) discovered.delete(peerId);
  const visible = [...discovered.values()].slice(0, 20);
  const signature = JSON.stringify(visible.map(({code, count}) => [code, count]));
  if (list.dataset.signature !== signature) {
    list.dataset.signature = signature;
    list.replaceChildren(...visible.map(room => {
      const row = document.createElement('li');
      const label = document.createElement('span');
      const button = document.createElement('button');
      label.textContent = room.code + ' · ' + room.count + '/6';
      button.type = 'button';
      button.className = 'secondary-button';
      button.textContent = 'Join';
      button.setAttribute('aria-label', 'Join game ' + room.code);
      button.addEventListener('click', () => openRoom(room.code, false, false, room.host));
      row.append(label, button);
      return row;
    }));
  }
  $('directory-status').hidden = visible.length > 0;
  $('directory-status').textContent = directoryChecked ? 'No public games available.' : 'Looking for public games…';
}

function advertise(target) {
  if (!session?.hosting || session.private || !session.id) return;
  const open = session.match.phase !== 'active' && session.match.players.length < match.palette.length;
  void send(listings, {code: session.code, host: session.id, count: session.match.players.length, open}, {target});
}

listings.onMessage((listing, {peerId}) => {
  if (!listing || typeof listing.code !== 'string' || !validCode.test(listing.code) ||
      typeof listing.host !== 'string' || !/^[A-Za-z0-9]{20}$/.test(listing.host)) return;
  if (listing.open !== true) discovered.delete(peerId);
  else if (Number.isInteger(listing.count) && listing.count >= 1 && listing.count < match.palette.length) {
    discovered.set(peerId, {code: listing.code, host: listing.host, count: listing.count, seen: performance.now()});
  }
  renderDirectory();
});
directory.onPeerJoin(({peerId}) => advertise(peerId), {replay: true});
directory.onPeerLeave(({peerId}) => {
  discovered.delete(peerId);
  renderDirectory();
});
directory.onError(() => {
  directoryChecked = true;
  renderDirectory();
});
setTimeout(() => { directoryChecked = true; renderDirectory(); }, 6000);
setInterval(() => { advertise(); renderDirectory(); }, 3500);

function closeRoom(message = '') {
  const current = session;
  if (current?.hosting && !current.private && current.id) {
    void send(listings, {code: current.code, host: current.id, open: false});
  }
  if (current) {
    clearInterval(current.clock);
    clearInterval(current.retry);
    clearTimeout(current.timeout);
    session = null;
    void current.room.leave().catch(() => {});
  }
  view = null;
  previous = null;
  watched = null;
  camera = null;
  playerSignature = '';
  setStatus(message);
  updateLobby();
}

async function openRoom(code, hosting, privateRoom = false, expectedHost = null) {
  if (session) return;
  if (!validCode.test(code)) {
    setStatus('Enter the 10-character game code.');
    return;
  }
  let room;
  try {
    room = joinRoom({appId, password: code}, 'match-' + code);
  } catch {
    setStatus('Couldn’t open a multiplayer connection in this browser.');
    return;
  }
  const current = {
    code, room, hosting, private: privateRoom, host: null, id: null, expectedHost,
    state: room.makeAction('snapshot'), hello: room.makeAction('hello'), input: room.makeAction('turn'),
    reply: room.makeAction('admission'), match: hosting ? match.createMatch() : null, roundAt: 0,
    clock: null, retry: null, timeout: null, inFlight: false, dirty: false
  };
  session = current;
  updateLobby();
  setStatus(hosting ? 'Opening game room…' : 'Looking for the host…');

  function askToJoin(peerId) {
    if (session !== current || current.hosting || current.host || current.expectedHost && current.expectedHost !== peerId) return;
    void send(current.hello, {join: true}, {target: peerId});
  }

  room.onPeerJoin(({peerId}) => askToJoin(peerId), {replay: true});
  room.onPeerLeave(({peerId}) => {
    if (session !== current) return;
    if (current.hosting && current.match.players.some(player => player.id === peerId)) {
      match.removePlayer(current.match, peerId);
      publish(current);
      advertise();
    } else if (peerId === current.host) {
      closeRoom('The host left the game. You can start a new room.');
    }
  });

  current.hello.onMessage((data, {peerId}) => {
    if (session !== current || !current.hosting || !current.id || data?.join !== true) return;
    const existing = current.match.players.some(player => player.id === peerId);
    if (!existing && !match.addPlayer(current.match, peerId)) {
      const reason = current.match.phase === 'active' ? 'The match is in progress. Try again after the round.' : 'That game is full.';
      void send(current.reply, {accept: false, reason}, {target: peerId});
      return;
    }
    void send(current.reply, {accept: true, private: current.private}, {target: peerId}).then(() => {
      if (session !== current) return;
      publish(current);
      advertise();
    });
  });

  current.reply.onMessage((data, {peerId}) => {
    if (session !== current || current.hosting || current.host || current.expectedHost && peerId !== current.expectedHost) return;
    if (data?.accept === false) {
      closeRoom(data.reason === 'That game is full.' ? 'That game is full.' : 'The match is in progress. Try again after the round.');
      return;
    }
    if (data?.accept !== true) return;
    current.host = peerId;
    current.private = data.private === true;
    clearTimeout(current.timeout);
    clearInterval(current.retry);
    setStatus('Connected. The host starts the match.');
    updateLobby();
  });

  current.state.onMessage((data, {peerId}) => {
    if (session !== current || current.hosting || peerId !== current.host ||
        !data || !['lobby', 'active', 'finished'].includes(data.phase) ||
        !Array.isArray(data.players) || data.players.length > match.palette.length || !Array.isArray(data.food)) return;
    receive(data);
  });

  current.input.onMessage((data, {peerId}) => {
    if (session === current && current.hosting && data?.round === current.match.round) {
      match.queueTurn(current.match, peerId, data.direction);
    }
  });

  try {
    const {peerId} = await room.getSelf();
    if (session !== current) return;
    current.id = peerId;
    if (hosting) {
      match.addPlayer(current.match, peerId);
      publish(current);
      advertise();
      setStatus(privateRoom ? 'Share the code with the players you want to invite.' : 'Your room is open for players to join.');
      current.clock = setInterval(() => {
        if (current.match.phase !== 'active') return;
        if (performance.now() >= current.roundAt) match.stepMatch(current.match);
        publish(current);
        if (current.match.phase === 'finished') advertise();
      }, match.tickMs);
    } else {
      for (const id of Object.keys(room.getPeers())) askToJoin(id);
      if (!current.host) {
        current.retry = setInterval(() => {
          for (const id of Object.keys(room.getPeers())) askToJoin(id);
        }, 2500);
        current.timeout = setTimeout(() => {
          if (session === current && !current.host) closeRoom('Couldn’t reach the host. Check the code and that the host still has the room open.');
        }, 22000);
      }
    }
    updateLobby();
  } catch {
    if (session === current) closeRoom('Couldn’t open a multiplayer connection. Try again.');
  }
}

function publish(current) {
  const data = {...match.snapshot(current.match), countdown: Math.max(0, Math.ceil((current.roundAt - performance.now()) / 1000))};
  // Render the host from a snapshot too, so rendering never mutates the authoritative round.
  data.players = data.players.map(player => ({...player, body: player.body.slice()}));
  receive(data);
  if (current.inFlight) {
    current.dirty = true;
    return;
  }
  const targets = current.match.players.map(player => player.id).filter(id => id !== current.id);
  if (!targets.length) return;
  current.inFlight = true;
  void send(current.state, data, {target: targets}).finally(() => {
    current.inFlight = false;
    if (session === current && current.dirty) {
      current.dirty = false;
      publish(current);
    }
  });
}

function receive(data) {
  previous = view;
  view = data;
  stateAt = performance.now();
  updateLobby();
}

function updateLobby() {
  const current = session;
  $('entry').hidden = Boolean(current);
  $('directory').hidden = Boolean(current);
  $('session').hidden = !current;
  const phase = view?.phase;
  const self = view?.players.find(player => player.id === current?.id);
  $('match-touch').hidden = !(phase === 'active' && self?.alive);
  $('match-banner').hidden = phase === 'active' && !view.countdown && self?.alive;
  if (!current) {
    $('match-title').textContent = 'Deathmatch';
    $('match-detail').textContent = 'Host or join a game for 2–6 players. Last snake standing wins.';
    $('match-face').textContent = '32 × 32 × 32';
    return;
  }
  const players = view?.players ?? [];
  const signature = JSON.stringify(players.map(({id, alive, score}) => [id, alive, score]));
  if (signature !== playerSignature) {
    playerSignature = signature;
    $('players').replaceChildren(...players.map(player => {
      const row = document.createElement('li');
      const label = document.createElement('span');
      const marker = document.createElement('i');
      const score = document.createElement('span');
      label.className = 'player-label';
      marker.className = 'player-dot';
      if (match.palette.includes(player.color)) marker.style.setProperty('--player-color', player.color);
      label.append(marker, document.createTextNode(player.name + (player.id === current.id ? ' (you)' : '')));
      score.textContent = phase === 'lobby' ? 'Ready' : player.alive ? player.score + ' food' : 'Out';
      row.append(label, score);
      return row;
    }));
  }
  $('room-visibility').textContent = current.private ? 'Private room' : 'Public room';
  $('room-count').textContent = players.length + ' / 6';
  $('room-code').textContent = current.code;
  $('start-match').hidden = !current.hosting || phase === 'active';
  $('start-match').disabled = players.length < 2;
  $('start-match').textContent = phase === 'finished' ? 'Rematch' : 'Start match';
  if (phase === 'active' && view.countdown) {
    $('match-title').textContent = 'Starts in ' + view.countdown;
    $('match-detail').textContent = self ? 'You are ' + self.name + '. Get ready.' : 'Get ready.';
  } else if (phase === 'active') {
    $('match-title').textContent = 'You’re out';
    $('match-detail').textContent = 'Watch the rest of the round.';
  } else if (phase === 'finished') {
    const winner = players.find(player => player.id === view.winner);
    $('match-title').textContent = winner ? winner.id === current.id ? 'You win!' : winner.name + ' wins' : 'Draw';
    $('match-detail').textContent = current.hosting ? 'Start a rematch when everyone is ready.' : 'Waiting for the host to start a rematch.';
  } else {
    $('match-title').textContent = 'Game lobby';
    $('match-detail').textContent = players.length >= 2 ? 'The host can start the match.' : 'Waiting for players to join.';
  }
}

$('host-room').addEventListener('click', () => void openRoom(issueCode(), true, $('private-room').checked));
$('join-form').addEventListener('submit', event => {
  event.preventDefault();
  void openRoom(normalizedCode($('join-code').value), false);
});
$('leave-room').addEventListener('click', () => closeRoom());
$('copy-code').addEventListener('click', async () => {
  if (!session) return;
  try {
    await navigator.clipboard.writeText(session.code);
    setStatus('Game code copied.');
  } catch {
    setStatus('Share this game code: ' + session.code);
  }
});
$('start-match').addEventListener('click', () => {
  if (!session?.hosting || !match.startMatch(session.match)) return;
  session.roundAt = performance.now() + 3000;
  setStatus();
  publish(session);
  advertise();
});
const invite = new URL(location.href).searchParams.get('room');
if (invite && validCode.test(normalizedCode(invite))) $('join-code').value = normalizedCode(invite);

function turn(direction) {
  const current = session;
  if (!current || view?.phase !== 'active' || !view.players.some(player => player.id === current.id && player.alive)) return;
  if (current.hosting) match.queueTurn(current.match, current.id, direction);
  else if (current.host) void send(current.input, {direction, round: view.round}, {target: current.host});
}

const keys = {arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right'};
document.addEventListener('keydown', event => {
  if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey) return;
  const direction = keys[event.key.toLowerCase()];
  if (direction && view?.phase === 'active') {
    event.preventDefault();
    if (!event.repeat) turn(direction);
  }
});
document.querySelectorAll('[data-turn]').forEach(button => button.addEventListener('click', () => turn(button.dataset.turn)));

function resize() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  const ratio = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}
new ResizeObserver(resize).observe(canvas);

function path(points, closed = false) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  if (closed) ctx.closePath();
}

function corners(center, u, v, radius) {
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) =>
    add(center, add(scale(u, a * radius), scale(v, b * radius))));
}

function tangent(normal) {
  return axes.filter(axis => dot(axis, normal) === 0);
}

function draw(now) {
  const active = view?.players.filter(player => player.alive && player.body.length) ?? [];
  const tracked = active.find(player => player.id === session?.id) ?? active[0];
  const heading = tracked?.body[0];
  const dt = Math.min(50, now - lastFrame);
  lastFrame = now;
  const frameNormal = heading?.n ?? axes[2];
  const frameRight = heading?.right ?? axes[0];
  const focus = heading ? scale(centerOf(heading, match.size), .24) : [0, 0, 0];
  if (!camera || watched !== tracked?.id || renderedRound !== view?.round) {
    camera = {n: frameNormal, r: frameRight, focus};
    watched = tracked?.id;
    renderedRound = view?.round;
  }
  const fraction = reduceMotion.matches ? 1 : 1 - Math.exp(-dt / 155);
  camera.n = blend(camera.n, frameNormal, fraction);
  camera.r = blend(camera.r, frameRight, fraction);
  camera.focus = blend(camera.focus, focus, fraction);
  const normal = unit(camera.n);
  const right = unit(sub(camera.r, scale(normal, dot(camera.r, normal))));
  const up = cross(normal, right);
  const eye = add(camera.focus, scale(add(scale(normal, 2.84), add(scale(right, -.78), scale(up, .69))), match.size));
  const look = unit(sub(camera.focus, eye));
  const horizon = unit(cross(look, up));
  const vertical = cross(horizon, look);
  const focal = Math.min(width, height * .96) * 1.57;
  const centerX = width / 2;
  const centerY = height * .46;
  function project(point) {
    const delta = sub(point, eye);
    const z = Math.max(1, dot(delta, look));
    return [centerX + dot(delta, horizon) * focal / z, centerY - dot(delta, vertical) * focal / z, z];
  }

  const background = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, Math.max(width, height) * .63);
  background.addColorStop(0, '#301a45');
  background.addColorStop(.65, '#131123');
  background.addColorStop(1, '#080813');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  const half = match.size / 2;
  const geometry = faces.map(n => {
    const center = scale(n, half);
    return {n, center, near: dot(sub(eye, center), n) > 0, depth: project(center)[2]};
  }).sort((a, b) => b.depth - a.depth);
  for (const face of geometry) {
    const [u, v] = tangent(face.n);
    const outline = corners(face.center, u, v, half).map(project);
    path(outline, true);
    const cyan = Math.abs(dot(face.n, right)) > .55;
    ctx.fillStyle = face.near ? cyan ? '#55e8ff24' : '#b980ff2c' : '#8457c40f';
    ctx.fill();
    ctx.beginPath();
    for (let i = face.near ? 1 : 4; i < match.size; i += face.near ? 1 : 4) {
      for (const [a, b] of [[u, v], [v, u]]) {
        const middle = add(face.center, scale(a, i - half));
        const [x1, y1] = project(add(middle, scale(b, -half)));
        const [x2, y2] = project(add(middle, scale(b, half)));
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
    }
    ctx.strokeStyle = face.near ? '#bfa1ff35' : '#a58cce20';
    ctx.lineWidth = .65;
    ctx.stroke();
    path(outline, true);
    ctx.strokeStyle = face.near ? cyan ? '#7bfbffaf' : '#d097ffa9' : '#a88cdd44';
    ctx.lineWidth = face.near ? 1.3 : .7;
    ctx.stroke();
  }

  const elapsed = Math.min(1, Math.max(0, (now - stateAt) / match.tickMs));
  const objects = [];
  for (const player of active) {
    const lastBody = previous?.round === view.round ? previous.players.find(old => old.id === player.id)?.body : null;
    player.body.forEach((cell, index) => {
      const point = centerOf(cell, match.size);
      const old = lastBody?.[index];
      const position = old ? blend(centerOf(old, match.size), point, elapsed) : point;
      objects.push({cell, position, color: match.palette.includes(player.color) ? player.color : '#e5e1ff', head: index === 0});
    });
  }
  for (const cell of view?.food ?? []) objects.push({cell, position: centerOf(cell, match.size), color: '#ffc570', food: true});
  for (const item of objects) {
    item.near = dot(sub(eye, item.position), item.cell.n) >= 0;
    item.depth = project(item.position)[2];
  }
  objects.sort((a, b) => Number(a.near) - Number(b.near) || b.depth - a.depth);
  for (const item of objects) {
    const center = add(item.position, scale(item.cell.n, item.food ? .72 : .48));
    const radius = item.food ? .52 : item.head ? .59 : .46;
    const vertices = faces.flatMap(n => {
      const position = add(center, scale(n, radius));
      return dot(sub(eye, position), n) > 0 ? [{n, position, depth: project(position)[2]}] : [];
    }).sort((a, b) => b.depth - a.depth);
    for (const {n, position} of vertices) {
      const [u, v] = tangent(n);
      path(corners(position, u, v, radius).map(project), true);
      ctx.fillStyle = item.color;
      const light = dot(n, item.cell.n) === 1;
      ctx.globalAlpha = (item.near ? 1 : .52) * (light ? 1 : .64);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (item.food || item.head) {
      const [x, y, z] = project(center);
      ctx.beginPath();
      ctx.arc(x, y, Math.max(5, focal / z * (item.food ? 1.12 : .85)), 0, Math.PI * 2);
      ctx.strokeStyle = item.color;
      if (!item.near) ctx.setLineDash([2, 3]);
      ctx.globalAlpha = .62;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }
}

function frame(now) {
  if (width && height) draw(now);
  requestAnimationFrame(frame);
}
resize();
updateLobby();
requestAnimationFrame(frame);
