import core from './core.js';
const {add, scale, cross, dot, faces, axes, cellKey, advance, steering, spawnFood} = core;
const size = 32;
const tickMs = 115;
const palette = ['#dcff8b', '#71e8ff', '#ff82d5', '#ffb36d', '#bf9cff', '#fff275'];
const directions = ['up', 'down', 'left', 'right'];

function createMatch() {
  return {phase: 'lobby', round: 0, food: [], players: [], winner: null, startedWith: 0};
}

function addPlayer(match, id, name, color) {
  if (match.phase === 'active' || match.players.length >= palette.length || match.players.some(player => player.id === id)) return false;
  const slot = palette.findIndex((_, index) => !match.players.some(player => player.slot === index));
  const available = palette.filter(option => !match.players.some(player => player.color === option));
  match.players.push({id, slot, name: name || 'Player ' + (slot + 1), color: available.includes(color) ? color : available[0],
    alive: false, score: 0, body: [], growth: 0, inputs: []});
  return true;
}

function chooseColor(match, id, color) {
  if (match.phase === 'active' || !palette.includes(color) ||
    match.players.some(player => player.id !== id && player.color === color)) return false;
  const player = match.players.find(player => player.id === id);
  if (!player) return false;
  player.color = color;
  return true;
}

function refill(match, random) {
  const occupied = new Set(match.players.filter(player => player.alive).flatMap(player => player.body.map(cellKey)));
  while (match.food.length < 3) {
    const food = spawnFood(size, occupied, random, match.food);
    if (!food) return;
    match.food.push(food);
  }
}

function startMatch(match, random = Math.random) {
  if (match.players.length < 2 || match.phase === 'active') return false;
  match.phase = 'active';
  match.startedWith = match.players.length;
  match.round++;
  match.winner = null;
  match.food = [];
  for (const player of match.players) {
    const n = faces[player.slot];
    const right = axes.find(axis => dot(axis, n) === 0);
    const up = cross(n, right);
    const center = n.map(value => value > 0 ? size - 1 : value < 0 ? 0 : size / 2);
    player.body = Array.from({length: 6}, (_, index) => ({
      p: add(center, scale(right, -index)), n, right, up, direction: right
    }));
    player.alive = true;
    player.score = 0;
    player.growth = 0;
    player.inputs = [];
  }
  refill(match, random);
  return true;
}

function pace(match) {
  if (match.phase === 'lobby') return 1;
  const alive = match.players.filter(player => player.alive).length;
  return 1 + Math.max(0, match.startedWith - Math.max(alive, 2)) * 0.15;
}

function finishIfNeeded(match) {
  if (match.phase !== 'active') return;
  const alive = match.players.filter(player => player.alive);
  if (alive.length > 1) return;
  match.phase = 'finished';
  match.winner = alive[0]?.id ?? null;
}

function removePlayer(match, id) {
  match.players = match.players.filter(player => player.id !== id);
  finishIfNeeded(match);
}

function queueTurn(match, id, input) {
  if (match.phase !== 'active' || !directions.includes(input)) return;
  const player = match.players.find(candidate => candidate.id === id && candidate.alive);
  if (!player || player.inputs.length >= 2 || player.inputs.at(-1) === input) return;
  player.inputs.push(input);
}

function stepMatch(match, random = Math.random) {
  if (match.phase !== 'active') return;
  const food = new Set(match.food.map(cellKey));
  const blocked = new Set();
  const targetCounts = new Map();
  const moves = match.players.filter(player => player.alive).map(player => {
    const head = player.body[0];
    let direction = head.direction;
    while (player.inputs.length) {
      const candidate = steering(head, player.inputs.shift());
      if (dot(candidate, direction) === 0) {
        direction = candidate;
        break;
      }
    }
    const next = advance(head, direction, size);
    const key = cellKey(next);
    const eats = food.has(key);
    const grows = player.growth > 0 || eats;
    const length = player.body.length - (grows ? 0 : 1);
    for (let i = 0; i < length; i++) blocked.add(cellKey(player.body[i]));
    targetCounts.set(key, (targetCounts.get(key) ?? 0) + 1);
    return {player, next, key, eats, grows};
  });
  for (const {player, next, key, eats, grows} of moves) {
    if (blocked.has(key) || targetCounts.get(key) > 1) {
      player.alive = false;
      continue;
    }
    if (!grows) player.body.pop();
    player.body.unshift(next);
    if (eats) {
      food.delete(key);
      player.score++;
      player.growth += 3;
    }
    if (grows) player.growth--;
  }
  match.food = match.food.filter(cell => food.has(cellKey(cell)));
  finishIfNeeded(match);
  if (match.phase === 'active') refill(match, random);
}

function snapshot(match) {
  return {...match, speed: pace(match), players: match.players.map(({id, name, color, alive, score, body}) => ({
    id, name, color, alive, score, body: alive ? body : []
  }))};
}

const api = {size, tickMs, palette, createMatch, addPlayer, chooseColor, removePlayer, startMatch, pace, queueTurn, stepMatch, snapshot};
export default api;
