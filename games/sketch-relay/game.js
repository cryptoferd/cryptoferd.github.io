import {applyDrawing, clearCanvas} from './canvas.js';
import './poster.js';

const $ = id => document.getElementById(id);
const board = $('board');
const context = board.getContext('2d', {alpha: false, willReadFrequently: true});
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const endpoint = local
  ? 'ws://' + location.host + '/sketch-relay/socket'
  : 'wss://cubewrap-rooms-production.up.railway.app/sketch-relay/socket';
const roomUrl = new URL(location.href);
const normalizeCode = code => code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
const palette = [
  ['Ink', '#241831'], ['Pink', '#ed4e9a'], ['Red', '#e44044'], ['Orange', '#ef863c'],
  ['Yellow', '#f6d44f'], ['Green', '#4cad68'], ['Blue', '#378dea'], ['Purple', '#8b60de'],
  ['White', '#ffffff']
];

let socket, id, state, clockEnds, stroke, messageTimer;
let pointer = null;
let pendingFill = false;
let color = palette[0][1];
let tool = 'brush';
let lastFill = -Infinity;
let lastGuess = -Infinity;
let ready = false;
let feedKey = '';
let pendingJoin = false;
$('code').value = normalizeCode(roomUrl.searchParams.get('room') || '');
try { $('name').value = localStorage.getItem('sketch-relay-name') || ''; } catch {}
clearCanvas(context);

function element(tag, value, className) {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

function notice(message) {
  clearTimeout(messageTimer);
  $('message').textContent = message;
  $('message').hidden = !message;
  if (message) messageTimer = setTimeout(() => { $('message').hidden = true; }, 5500);
}

function connection(text, isReady = false) {
  ready = isReady;
  $('connection').textContent = text;
  $('connection').parentElement.dataset.online = isReady;
  $('create').disabled = $('join').disabled = !ready || pendingJoin;
}

function showLobby() {
  state = null;
  pointer = null;
  stroke = null;
  pendingJoin = false;
  $('room').hidden = true;
  $('entrance').hidden = false;
  window.scrollTo(0, 0);
}

function send(message) {
  if (!ready || socket?.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify(message));
  return true;
}

function connect() {
  connection('Connecting');
  socket = new WebSocket(endpoint);
  socket.addEventListener('message', event => {
    const incoming = JSON.parse(event.data);
    switch (incoming.type) {
      case 'ready':
        id = incoming.id;
        connection('Online', true);
        break;
      case 'state': {
        const newRoom = incoming.code !== state?.code;
        if (newRoom || incoming.round !== state?.round) {
          clearCanvas(context);
          pendingFill = false;
          stroke = null;
          pointer = null;
          $('guess').value = '';
        }
        state = incoming;
        pendingJoin = false;
        clockEnds = performance.now() + incoming.deadline - incoming.now;
        render();
        if (newRoom) {
          notice('');
          window.scrollTo(0, 0);
        }
        break;
      }
      case 'fill-dropped':
        pendingFill = false;
        break;
      case 'draw':
        if (incoming.op.tool === 'fill') pendingFill = false;
        if (state?.phase === 'drawing' && incoming.round === state.round) applyDrawing(context, incoming.op);
        break;
      case 'left':
        showLobby();
        connection('Online', true);
        notice('');
        break;
      case 'error':
        pendingJoin = false;
        connection('Online', true);
        notice(incoming.message);
        break;
    }
  });
  socket.addEventListener('close', () => {
    if (state) {
      $('code').value = state.code;
      notice('Connection lost. Rejoin with the same code once the room is open.');
      showLobby();
    }
    pendingJoin = false;
    connection('Reconnecting');
    setTimeout(connect, 3000);
  });
}

$('room-form').addEventListener('submit', event => {
  event.preventDefault();
  if (pendingJoin) return;
  const name = $('name').value.trim();
  if (!name) return notice('Enter a display name.');
  const type = event.submitter?.value || 'join';
  const code = normalizeCode($('code').value);
  if (type === 'join' && code.length !== 8) return notice('Enter the eight-character room code.');
  try { localStorage.setItem('sketch-relay-name', name); } catch {}
  if (!send({type, name, code})) return;
  pendingJoin = true;
  connection('Online', true);
});
$('leave').addEventListener('click', () => {
  if (send({type: 'leave'})) {
    roomUrl.searchParams.delete('room');
    history.replaceState(null, '', roomUrl);
  }
});
$('start').addEventListener('click', () => send({type: 'start'}));
$('invite').addEventListener('click', async () => {
  const url = new URL(location.href);
  url.searchParams.set('room', state.code);
  try {
    await navigator.clipboard.writeText(url.href);
    notice('Invite link copied.');
  } catch {
    notice('Share room code ' + state.code + '.');
  }
});
$('guess-form').addEventListener('submit', event => {
  event.preventDefault();
  const guess = $('guess').value.trim();
  if (!guess || performance.now() - lastGuess < 680) return;
  if (send({type: 'guess', guess})) {
    lastGuess = performance.now();
    $('guess').value = '';
  }
});

function canDraw() {
  return !pendingFill && state?.phase === 'drawing' && state.drawer === id && performance.now() < clockEnds;
}

function render() {
  const {phase, code, host, drawer, players, round, total, answer, hint, recent} = state;
  const player = players.find(member => member.id === id);
  const artist = players.find(member => member.id === drawer);
  const playing = phase === 'drawing';
  const isArtist = id === drawer;
  const lobby = phase === 'lobby';
  const finished = phase === 'finished';
  const canGuess = playing && !isArtist && !player.guessed;

  $('entrance').hidden = true;
  $('room').hidden = false;
  $('room-title').textContent = lobby ? 'Room lobby' : finished ? 'Final scores' : 'Draw & guess';
  $('room-code').textContent = code;
  $('round-label').textContent = round > 0 ? 'Turn ' + round + ' of ' + total : 'Invite your friends';
  $('prompt').textContent = playing ? (isArtist ? 'Draw ' + answer : hint.replace(/ +/g, '   ').replace(/_(?=_)/g, '_ ')) :
    phase === 'reveal' ? 'The word was ' + answer : '';
  $('clock').hidden = !playing && phase !== 'reveal';
  updateClock();

  $('overlay').hidden = !lobby && !finished;
  $('tools').hidden = !(playing && isArtist);
  board.dataset.drawing = playing && isArtist;

  const ranked = [...players].sort((a, b) => b.score - a.score);
  if (lobby || finished) {
    const winners = ranked.filter(member => member.score === ranked[0].score).map(member => member.name);
    $('overlay-title').textContent = lobby ? 'Ready to draw?' : 'Match complete';
    $('overlay-copy').textContent = lobby
      ? (players.length < 2 ? 'Share the invite to play with up to 10 people.' : 'Everyone gets a turn on the canvas.')
      : ranked[0].score > 0
        ? winners.join(', ') + (winners.length === 1 ? ' wins with ' : ' tie with ') + ranked[0].score + ' points.'
        : 'No points this match. Play again for a fresh set of words.';
    $('start').textContent = finished ? 'Play again' : 'Start match';
    $('start').hidden = host !== id;
    $('start').disabled = players.length < 2;
  }

  $('player-count').textContent = players.length + '/10';
  $('players').replaceChildren(...ranked.map(member => {
    const row = element('li', '');
    const name = element('span', member.name + (member.id === id ? ' (you)' : ''), 'player-name');
    const role = playing && member.id === drawer ? 'Drawing' :
      playing && member.guessed ? 'Guessed' : member.id === host ? 'Host' : '';
    if (role) name.append(element('small', role));
    row.append(element('span', Array.from(member.name)[0].toUpperCase(), 'avatar'), name,
      element('span', member.score.toLocaleString(), 'score'));
    return row;
  }));

  const log = $('feed');
  const nextFeedKey = JSON.stringify([round, recent]);
  if (nextFeedKey !== feedKey) {
    feedKey = nextFeedKey;
    log.replaceChildren(...recent.map(item => item.points
      ? element('li', item.name + ' guessed it! +' + item.points, 'correct')
      : element('li', item.name + ' · ' + item.guess)));
    log.scrollTop = log.scrollHeight;
  }
  $('guess-form').hidden = !canGuess;
  $('guess-status').hidden = canGuess;
  $('guess-status').textContent = playing
    ? (isArtist ? 'You’re drawing. The other players are guessing.' : 'Correct! Wait for the next turn.')
    : phase === 'reveal' ? 'Turn over. The next turn starts shortly.'
      : finished ? 'Start another match to keep playing.' : 'Guessing opens when the first drawing starts.';
  board.setAttribute('aria-label', artist && playing ? 'Drawing by ' + artist.name : 'Shared drawing canvas');
}

function updateClock() {
  if ($('clock').hidden || !state) return;
  const seconds = Math.max(0, Math.ceil((clockEnds - performance.now()) / 1000));
  const text = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  if ($('clock').textContent !== text) $('clock').textContent = text;
}

for (const [name, value] of palette) {
  const button = element('button', '', 'swatch');
  button.type = 'button';
  button.title = name;
  button.setAttribute('aria-label', name);
  button.setAttribute('aria-pressed', String(color === value));
  button.style.setProperty('--ink', value);
  button.addEventListener('click', () => chooseColor(value));
  $('palette').append(button);
}
const custom = document.createElement('input');
custom.type = 'color';
custom.value = color;
custom.title = 'Custom color';
custom.setAttribute('aria-label', 'Custom color');
custom.addEventListener('input', () => chooseColor(custom.value));
$('palette').append(custom);

function chooseColor(value) {
  color = value;
  custom.value = color;
  $('palette').querySelectorAll('button').forEach((button, index) => {
    button.setAttribute('aria-pressed', String(color === palette[index][1]));
  });
  if (tool === 'eraser') chooseTool('brush');
}

function chooseTool(value) {
  tool = value;
  for (const button of $('tools').querySelectorAll('[data-tool]')) {
    button.setAttribute('aria-pressed', String(button.dataset.tool === value));
  }
}
for (const button of $('tools').querySelectorAll('[data-tool]')) {
  button.addEventListener('click', () => chooseTool(button.dataset.tool));
}
$('size').addEventListener('input', () => { $('size-value').value = $('size').value; });
$('clear').addEventListener('click', () => {
  if (canDraw()) paint({tool: 'clear'});
});

function position(event) {
  const bounds = board.getBoundingClientRect();
  const x = Math.floor((event.clientX - bounds.left) / bounds.width * board.width);
  const y = Math.floor((event.clientY - bounds.top) / bounds.height * board.height);
  return [Math.max(0, Math.min(board.width - 1, x)), Math.max(0, Math.min(board.height - 1, y))];
}

function paint(op) {
  if (send({type: 'draw', ...op})) applyDrawing(context, op);
}

function flush() {
  if (!stroke || !stroke.to.length) return;
  if (canDraw()) paint(stroke);
  stroke.at = stroke.to.at(-1);
  stroke.to = [];
}

board.addEventListener('pointerdown', event => {
  if (!canDraw() || event.button !== 0 || pointer !== null) return;
  const at = position(event);
  if (tool === 'fill') {
    if (performance.now() - lastFill >= 180) {
      lastFill = performance.now();
      pendingFill = send({type: 'draw', tool, at, color});
    }
    return;
  }
  pointer = event.pointerId;
  board.setPointerCapture(pointer);
  stroke = {tool, at, color, size: Number($('size').value), to: [at]};
  flush();
});
board.addEventListener('pointermove', event => {
  if (!stroke || event.pointerId !== pointer || !canDraw()) return;
  const samples = event.getCoalescedEvents?.();
  for (const sample of samples?.length ? samples : [event]) {
    if (stroke.to.length === 48) flush();
    stroke.to.push(position(sample));
  }
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  board.addEventListener(type, event => {
    if (event.pointerId !== pointer) return;
    if (type === 'pointerup' && stroke) {
      if (stroke.to.length === 48) flush();
      stroke.to.push(position(event));
    }
    flush();
    pointer = null;
    stroke = null;
  });
}
let lastFrame = 0;
function renderFrame(now) {
  if (now - lastFrame >= 14) {
    lastFrame = now;
    flush();
  }
  requestAnimationFrame(renderFrame);
}

setInterval(updateClock, 125);
requestAnimationFrame(renderFrame);
connect();
