import {createField} from './field.js?v=audio';
import {createAudio} from './audio.js';
import {sceneryUrl} from './art.js';

const $ = id => document.getElementById(id);
const board = $('field');
const field = createField(board);
const audio = createAudio($('volume'), $('mute'));
const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
const endpoint = local ? 'ws://' + location.host + '/stick-barrage/socket' :
  'wss://cubewrap-rooms-production.up.railway.app/stick-barrage/socket';
const classInfo = {
  grenade: ['Grenadier', 'Five-second fuse. Cook the throw for a shorter flight, then deal blast and shrapnel damage.'],
  mortar: ['Mortarman', 'Lob a shell. It explodes on impact and cuts a wide crater.'],
  rail: ['Railgunner', 'Pierces terrain. Damage requires a direct hit.'],
  machine: ['Machine Gunner', 'Fires five shots in a tight spread. Each round can hit a different soldier.'],
  sniper: ['Sniper', 'Deals heavy damage on a direct hit. Terrain blocks the shot.'],
  radio: ['Radioman', 'Mark a spot for a gunship to drop seven small bombs.']
};
const codeFrom = value => value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

let socket, state, lastPacket, noticeTimer, rosterKey, movement = 0;
let online = false, joining = false, size = 3;
const keys = new Set();
let maps = [];
let procedural = null;
$('code').value = codeFrom(new URL(location.href).searchParams.get('room') || '');
try { $('name').value = localStorage.getItem('stick-barrage-name') || ''; } catch {}

function text(node, value) {
  const content = String(value);
  if (node.textContent !== content) node.textContent = content;
}

function item(tag, label, className) {
  const node = document.createElement(tag);
  text(node, label);
  if (className) node.className = className;
  return node;
}

function button(label, callback, className) {
  const node = item('button', label, className);
  node.type = 'button';
  node.addEventListener('click', callback);
  return node;
}

function notice(message = '') {
  clearTimeout(noticeTimer);
  $('notice').hidden = !message;
  text($('notice'), message);
  if (message) noticeTimer = setTimeout(() => { $('notice').hidden = true; }, 5500);
}

function connection(label, ready = false) {
  online = ready;
  text($('connection'), label);
  $('connection').dataset.online = ready;
  for (const entry of $('lobby-form').querySelectorAll('button[type=submit]')) entry.disabled = !ready || joining;
}

function send(data) {
  if (!online || socket.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify(data));
  return true;
}

function home() {
  audio.theme(null);
  audio.reset();
  state = null;
  joining = false;
  rosterKey = null;
  $('session').hidden = true;
  $('entry').hidden = false;
  connection(online ? 'Online' : 'Reconnecting', online);
}

function connect() {
  socket = new WebSocket(endpoint);
  socket.addEventListener('message', event => {
    const next = JSON.parse(event.data);
    if (next.type === 'ready') {
      maps = next.maps ?? [];
      procedural = next.procedural ?? null;
      return connection('Online', true);
    }
    if (next.type === 'ended') {
      home();
      return notice(next.message);
    }
    if (next.type === 'error') {
      joining = false;
      connection('Online', true);
      return notice(next.message);
    }
    if (next.type !== 'state') return;
    const entering = !state;
    if (next.landscape) {
      field.map(next.landscape, next.scene ?? next.map);
      audio.reset();
    }
    audio.theme(next.game && next.game.phase !== 'finished' ? next.map : null);
    audio.observe(next.game);
    if (next.holes?.length) field.holes(next.holes);
    if (next.game && (next.game.turn !== state?.game?.turn || next.landscape)) {
      $('angle').value = next.game.team === 0 ? 32 : 148;
      $('power').value = 70;
      const opponents = next.game.soldiers.filter(s => s.team !== next.game.team && s.hp);
      $('target').value = Math.round(opponents[0]?.x ?? 480);
      showAim();
    }
    if (next.game?.phase !== 'move') {
      movement = 0;
      keys.clear();
    }
    state = next;
    lastPacket = performance.now();
    joining = false;
    if (entering) {
      notice();
      window.scrollTo(0, 0);
    }
    render();
  });
  socket.addEventListener('close', () => {
    if (state) notice('Connection lost. An online match ends if a player disconnects.');
    connection('Reconnecting');
    home();
    setTimeout(connect, 3000);
  });
}
connection('Connecting');
connect();

$('size').addEventListener('click', event => {
  const choice = event.target.closest('[data-size]');
  if (!choice) return;
  size = Number(choice.dataset.size);
  for (const option of $('size').children) option.setAttribute('aria-pressed', option === choice);
});
$('difficulty').addEventListener('input', () => { $('difficulty-label').value = $('difficulty').value; });

$('lobby-form').addEventListener('submit', event => {
  event.preventDefault();
  if (joining) return;
  const type = event.submitter?.value ?? 'join';
  const name = $('name').value.trim();
  const code = codeFrom($('code').value);
  if (!name) return notice('Enter a display name.');
  if (type === 'join' && code.length !== 8) return notice('Enter the eight-character invite code.');
  if (!send({type, name, code, size, difficulty: Number($('difficulty').value), mapChoice: true})) return;
  try { localStorage.setItem('stick-barrage-name', name); } catch {}
  joining = true;
  connection('Online', true);
});

$('invite').addEventListener('click', async () => {
  const {code} = state;
  const link = new URL(location.href);
  link.searchParams.set('room', code);
  try {
    await navigator.clipboard.writeText(link.href);
    notice('Invite link copied.');
  } catch {
    notice('Share room code ' + code + '.');
  }
});
$('leave').addEventListener('click', () => {
  if (state?.phase === 'battle' && state.game.phase !== 'finished' &&
      !confirm('Leave this match?')) return;
  send({type: 'leave'});
});

function mapCard(map, enabled) {
  const choose = () => send({type: 'select-map', map: map.id});
  const card = enabled ? button('', choose, 'map-card') : item('div', '', 'map-card');
  const image = item('img', '', 'map-art');
  image.src = sceneryUrl(map.id);
  image.alt = '';
  image.width = 768;
  image.height = 512;
  const preview = item('span', '', 'map-preview');
  const stops = map.profile.map((height, i) => (i * 100 / (map.profile.length - 1)).toFixed(2) +
    '% ' + Math.round((height * 4 - 220) / 3) + '%');
  preview.style.clipPath = 'polygon(' + [...stops, '100% 100%', '0 100%'].join(',') + ')';
  const copy = item('span', '', 'map-copy');
  copy.append(item('strong', map.name), item('small', map.description));
  card.append(image, preview, copy);
  return card;
}

function renderSetup() {
  const {phase, roll, seats, seat, picked, chooser, draft, options, rosters, size: count} = state;
  const choices = $('choices');
  choices.replaceChildren();
  choices.classList.toggle('map-choices', phase === 'map');
  $('roll').hidden = !roll || phase === 'draft';
  if (roll) text($('roll'), 'Drawn number ' + roll.result + ' · ' + seats[0] + ' picked ' + roll.picks[0] + ' · ' + seats[1] + ' picked ' + roll.picks[1]);
  if (phase === 'waiting') {
    text($('stage-title'), 'Waiting for an opponent');
    text($('stage-copy'), 'Copy your invite link and share it with a friend. Both squads will draft ' + count + ' soldiers.');
  } else if (phase === 'map') {
    const host = seat === 0;
    text($('stage-title'), host ? 'Choose the battlefield' : 'Waiting for the host to choose a map');
    text($('stage-copy'), host ? 'Choose a layout. The hills and valleys on named maps can shift slightly each match.' :
      'The number draw starts once the battlefield is set.');
    choices.append(...maps.map(map => mapCard(map, host)));
    if (host) {
      const actions = item('div', '', 'map-actions');
      actions.append(button('Random preset', () => send({type: 'select-map', map: 'random'})));
      if (procedural) actions.append(button('Procedural map', () => send({type: 'select-map', map: procedural.id}), 'accent'));
      if (procedural) actions.append(item('p', 'Procedural maps generate a new layout from scratch each match.'));
      choices.append(actions);
    }
  } else if (phase === 'roll') {
    text($('stage-title'), roll ? 'Tie. Pick again.' : 'Pick a number from 1 to 10');
    text($('stage-copy'), picked ? 'Waiting for ' + seats[1 - seat] + ' to pick.' :
      'Closest to the drawn number chooses whether to go first or second.');
    if (!picked) {
      for (let number = 1; number <= 10; number++) {
        choices.append(button(number, () => send({type: 'number', number}), 'number'));
      }
    }
  } else if (phase === 'order') {
    const yours = chooser === seat;
    text($('stage-title'), yours ? 'You won the draw' : seats[chooser] + ' won the draw');
    text($('stage-copy'), yours ? 'Choose who drafts and takes the first battle turn.' :
      'Waiting for ' + seats[chooser] + ' to choose draft and battle order.');
    if (yours) {
      choices.append(button('Go first', () => send({type: 'order', first: seat}), 'accent'),
        button('Go second', () => send({type: 'order', first: 1 - seat})));
    }
  } else {
    const yours = draft === seat;
    text($('stage-title'), yours ? 'Draft a soldier' : seats[draft] + ' is drafting');
    text($('stage-copy'), (yours ? 'Choose one of three randomly offered classes. Draft order is turn order. ' : '') +
      rosters[draft].length + ' of ' + count + ' soldiers picked.');
    for (const type of options) {
      const [name, description] = classInfo[type];
      const option = button('', () => send({type: 'draft', soldier: type}), 'class-card');
      option.disabled = !yours;
      option.append(item('strong', name), item('span', description));
      choices.append(option);
    }
  }
  renderRosters($('draft-rosters'));
}

function renderRosters(root) {
  const {seats, seat, rosters, game, size: count} = state;
  const key = JSON.stringify([seats, seat, rosters, game?.active, game?.soldiers.map(s => s.hp)]);
  if (root.childNodes.length && key === rosterKey) return;
  rosterKey = key;
  root.replaceChildren(...rosters.map((roster, owner) => {
    const section = item('section', '', 'roster team-' + owner);
    section.append(item('h3', (seats[owner] ?? 'Open slot') + (owner === seat ? ' (you)' : '')));
    const list = item('ol', '');
    for (let slot = 0; slot < count; slot++) {
      const soldier = game?.soldiers.find(s => s.team === owner && s.slot === slot);
      const name = roster[slot] ? classInfo[roster[slot]][0] : 'Open';
      const row = item('li', (slot + 1) + ' · ' + name, game && soldier?.id === game.active ? 'active' : '');
      if (soldier) {
        if (!soldier.hp) row.classList.add('eliminated');
        const hp = item('div', '', 'hp');
        hp.style.setProperty('--hp', soldier.hp + '%');
        hp.append(item('i', ''), item('span', soldier.hp + ' HP'));
        row.append(hp);
      }
      list.append(row);
    }
    section.append(list);
    return section;
  }));
}

function yourTurn() {
  return state?.game?.team === state?.seat && Boolean(state?.game);
}

function active() {
  return state.game.soldiers.find(s => s.id === state.game.active);
}

function renderBattle() {
  const {game, seats, seat} = state;
  const soldier = active();
  const klass = classInfo[soldier.type];
  const yours = yourTurn();
  const aiming = ['aim', 'cook'].includes(game.phase);
  const moving = game.phase === 'move';
  const done = game.phase === 'finished';
  const thrown = ['grenade', 'mortar'].includes(soldier.type);
  const radio = soldier.type === 'radio';
  text($('phase-label'), done ? 'Match complete' : 'Turn ' + game.turn + ' · ' + seats[game.team]);
  text($('turn-label'), done ? 'Final squads' : game.phase === 'resolve' ? game.status :
    (yours ? 'Your ' + klass[0] : seats[game.team] + '’s ' + klass[0]) + (moving ? ' is moving' : ''));
  $('timer').hidden = !aiming && !moving;
  $('timer').value = game.phase === 'cook' ? game.remaining.toFixed(1) + 's' : Math.ceil(game.remaining) + 's';
  $('controls').hidden = !yours || (!aiming && !moving);
  $('aim-controls').hidden = !aiming;
  $('move-controls').hidden = !moving;
  $('angle-control').hidden = radio;
  $('power-control').hidden = !thrown;
  $('target-control').hidden = !radio;
  $('move').hidden = $('pass').hidden = game.phase === 'cook';
  text($('fire'), soldier.type === 'grenade' ? (game.phase === 'cook' ? 'Throw grenade' : 'Start fuse') :
    radio ? 'Call gunship' : 'Fire');
  text($('move-left'), 'Movement remaining ' + game.moveLeft);
  text($('control-help'), moving ? 'Hold ← or → to move, or use A and D. Use Jump to clear ledges. Moving spends this turn.' : klass[1] + ' Friendly fire is on.');
  board.dataset.aim = yours && aiming;
  $('result').hidden = !done;
  if (done) {
    text($('result-title'), game.winner === -1 ? 'Draw' : seats[game.winner] + ' wins');
    text($('result-copy'), game.winner === -1 ? 'Both squads were eliminated.' : 'The opposing squad was eliminated.');
    $('replay').hidden = seat !== 0;
  }
  renderRosters($('battle-rosters'));
}

function render() {
  const battle = state.phase === 'battle';
  $('entry').hidden = true;
  $('session').hidden = false;
  $('setup').hidden = battle;
  $('battle').hidden = $('battle-rosters').hidden = !battle;
  $('invite').hidden = state.mode === 'bot' || state.phase !== 'waiting';
  text($('room-code'), state.code);
  const map = [...maps, procedural].find(candidate => candidate?.id === state.map);
  text($('heading'), battle ? (map?.name ?? 'Battlefield') : state.phase === 'draft' ? 'Squad draft' :
    state.phase === 'map' ? 'Map selection' : state.phase === 'waiting' ? 'Invite room' : 'Pick order');
  $('map-label').hidden = !map || battle;
  text($('map-label'), map?.name ?? '');
  if (battle) renderBattle();
  else renderSetup();
}

function showAim() {
  $('angle-value').value = $('angle').value + '°';
  $('power-value').value = $('power').value + '%';
}
$('angle').addEventListener('input', showAim);
$('power').addEventListener('input', showAim);
$('fire').addEventListener('click', () => {
  if (!yourTurn()) return;
  if (active().type === 'grenade' && state.game.phase === 'aim') return send({type: 'cook'});
  send({type: 'fire', angle: Number($('angle').value), power: Number($('power').value) / 100, target: Number($('target').value)});
});
for (const [id, type] of [['move', 'move'], ['done', 'end-move'], ['jump', 'jump'], ['pass', 'pass'], ['replay', 'replay']]) {
  $(id).addEventListener('click', () => send({type}));
}

function aimAt(event) {
  if (!yourTurn() || !['aim', 'cook'].includes(state.game.phase)) return;
  const bounds = board.getBoundingClientRect();
  const scale = Math.min(bounds.width / board.width, bounds.height / board.height);
  const x = (event.clientX - bounds.left - (bounds.width - scale * board.width) / 2) / scale;
  const y = (event.clientY - bounds.top - (bounds.height - scale * board.height) / 2) / scale;
  const soldier = active();
  if (soldier.type === 'radio') $('target').value = Math.round(x);
  else $('angle').value = Math.round((Math.atan2(soldier.y - 4 - y, x - soldier.x) * 180 / Math.PI + 360) % 360);
  showAim();
}
board.addEventListener('pointerdown', aimAt);
board.addEventListener('pointermove', event => { if (event.buttons === 1 && event.pointerType === 'mouse') aimAt(event); });

function drive(direction) {
  if (!yourTurn() || state.game.phase !== 'move' || movement === direction) return;
  movement = direction;
  send({type: 'move-direction', direction});
}

for (const [id, direction] of [['left', -1], ['right', 1]]) {
  const control = $(id);
  control.addEventListener('pointerdown', event => {
    control.setPointerCapture(event.pointerId);
    drive(direction);
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) control.addEventListener(event, () => drive(0));
}

const left = ['a', 'ArrowLeft'], right = ['d', 'ArrowRight'];
function keyboardDrive() {
  drive(Number(right.some(key => keys.has(key))) - Number(left.some(key => keys.has(key))));
}
window.addEventListener('keydown', event => {
  if (!yourTurn() || state.game.phase !== 'move' || event.target.matches('input')) return;
  if ([...left, ...right].includes(event.key)) {
    event.preventDefault();
    keys.add(event.key);
    keyboardDrive();
  } else if (event.code === 'Space' && !event.repeat && !event.target.matches('button')) {
    event.preventDefault();
    send({type: 'jump'});
  }
});
window.addEventListener('keyup', event => {
  if (keys.delete(event.key)) keyboardDrive();
});
window.addEventListener('blur', () => { keys.clear(); drive(0); });
$('move').addEventListener('click', () => $('move').blur());

function frame(now) {
  const game = state?.game;
  if (game) {
    const aiming = yourTurn() && ['aim', 'cook'].includes(game.phase);
    const preview = aiming ? {angle: Number($('angle').value), power: Number($('power').value) / 100,
      target: Number($('target').value)} : null;
    field.render(game, preview, now, (now - lastPacket) / 1000);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
