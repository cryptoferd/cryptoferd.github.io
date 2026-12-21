const core = window.cubewrapCore;
const match = window.cubewrapMatch;
const {add, scale, sub, dot, cross, unit, blend, axes, faces, centerOf} = core;
const $ = id => document.getElementById(id);
const validCode = /^[A-HJ-NP-Z2-9]{10}$/;
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const endpoint = local
  ? 'ws://' + location.host + '/cubewrap/socket'
  : 'wss://cubewrap-rooms-production.up.railway.app/cubewrap/socket';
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
let playerSignature = '';
let socket = null;
let connected = false;
let pending = false;
let retryTimer = null;
let retryDelay = 1500;

function normalizedCode(value) {
  const trimmed = value.trim();
  let code = trimmed;
  try { code = new URL(trimmed).searchParams.get('room') ?? trimmed; } catch {}
  return code.toUpperCase().replace(/[\s-]/g, '');
}

function setStatus(message = '') {
  $('connection-status').textContent = message;
}

function setConnectionControls() {
  $('host-room').disabled = !connected || pending;
  $('join-submit').disabled = !connected || pending;
  $('retry-connection').hidden = connected;
}

function renderDirectory(rooms) {
  $('room-list').replaceChildren(...rooms.map(room => {
    const row = document.createElement('li');
    const label = document.createElement('span');
    const button = document.createElement('button');
    label.textContent = room.code + ' · ' + room.count + '/6';
    button.type = 'button';
    button.className = 'secondary-button';
    button.textContent = 'Join';
    button.setAttribute('aria-label', 'Join game ' + room.code);
    button.addEventListener('click', () => requestRoom({ type: 'join', code: room.code }));
    row.append(label, button);
    return row;
  }));
  $('directory-status').hidden = rooms.length > 0;
  $('directory-status').textContent = connected
    ? 'No public rooms are open. Host a game or enter an invite code.'
    : 'Waiting for the multiplayer server.';
}

function resetRoom() {
  session = null;
  view = null;
  previous = null;
  watched = null;
  camera = null;
  playerSignature = '';
  updateLobby();
}

function receiveMessage(message) {
  switch (message.type) {
    case 'ready':
      if (message.protocol !== 1) {
        setStatus('This page needs an update. Reload it and try again.');
        return;
      }
      connected = true;
      retryDelay = 1500;
      setConnectionControls();
      setStatus();
      renderDirectory(message.rooms);
      break;
    case 'rooms':
      renderDirectory(message.rooms);
      break;
    case 'joined':
      pending = false;
      session = { id: message.id, code: message.code, private: message.private, hosting: message.hosting };
      setConnectionControls();
      updateLobby();
      setStatus(message.hosting
        ? message.private ? 'Share the code with the players you want to invite.' : 'Your room is listed in Available Games.'
        : 'Connected. The host starts the match.');
      break;
    case 'state':
      if (session) receive(message.state);
      break;
    case 'ended':
      resetRoom();
      setStatus(message.message);
      break;
    case 'error':
      pending = false;
      setConnectionControls();
      setStatus(message.message);
      break;
  }
}

function connect() {
  if (socket) return;
  clearTimeout(retryTimer);
  setStatus('Connecting to multiplayer…');
  const connection = new WebSocket(endpoint);
  socket = connection;
  const deadline = setTimeout(() => {
    if (!connected && socket === connection) connection.close();
  }, 9000);
  connection.addEventListener('message', event => {
    if (socket !== connection) return;
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    if (message.type === 'ready') clearTimeout(deadline);
    receiveMessage(message);
  });
  connection.addEventListener('close', () => {
    if (socket !== connection) return;
    clearTimeout(deadline);
    socket = null;
    connected = false;
    pending = false;
    const wasInRoom = Boolean(session);
    resetRoom();
    renderDirectory([]);
    setConnectionControls();
    setStatus(wasInRoom ? 'The server connection dropped. Rejoin with your code once it reconnects.' :
      'Couldn’t reach the multiplayer server. Reconnecting…');
    retryTimer = setTimeout(connect, retryDelay);
    retryDelay = Math.min(15000, retryDelay * 2);
  });
}

function send(message) {
  if (!connected || socket?.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify(message));
  return true;
}

function requestRoom(message) {
  if (pending) return;
  if (!send(message)) {
    setStatus('Still connecting to the multiplayer server.');
    return;
  }
  pending = true;
  setConnectionControls();
  setStatus(message.type === 'join' ? 'Checking game code…' : 'Opening game room…');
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

$('host-room').addEventListener('click', () => requestRoom({ type: 'host', private: $('private-room').checked }));
$('join-form').addEventListener('submit', event => {
  event.preventDefault();
  const code = normalizedCode($('join-code').value);
  if (!validCode.test(code)) {
    setStatus('Enter the 10-character game code.');
    return;
  }
  requestRoom({ type: 'join', code });
});
$('retry-connection').addEventListener('click', connect);
$('leave-room').addEventListener('click', () => send({ type: 'leave' }));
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
  if (send({ type: 'start' })) setStatus();
});
const invite = new URL(location.href).searchParams.get('room');
if (invite && validCode.test(normalizedCode(invite))) $('join-code').value = normalizedCode(invite);

function turn(direction) {
  if (view?.phase === 'active' && view.players.some(player => player.id === session?.id && player.alive)) {
    send({ type: 'turn', direction, round: view.round });
  }
}

setConnectionControls();
connect();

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
