import {defaultMap, layout} from './maps.js';

export const WIDTH = 960;
export const HEIGHT = 552;
export const CELL = 4;
const COLS = WIDTH / CELL;
const ROWS = HEIGHT / CELL;
const GRAVITY = 390;
const BODY = 13;
const TURN = 50;
const moveDistance = 145;

export const classes = {
  grenade: 'Grenadier', mortar: 'Mortarman', rail: 'Railgunner',
  machine: 'Machine Gunner', sniper: 'Sniper', radio: 'Radioman'
};
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export const radians = angle => angle * Math.PI / 180;
export const gunDamage = {machine: 13, sniper: 60, rail: 50};

export function terrainAt(field, x, y) {
  if (x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) return false;
  return field.mask[Math.floor(y / CELL) * COLS + Math.floor(x / CELL)] === 1;
}

function surface(field, x) {
  for (let y = 0; y < HEIGHT; y += CELL) if (terrainAt(field, x, y)) return y;
  return HEIGHT + 16;
}

export function makeGame(rosters, first, random = Math.random, map = defaultMap, seed = null) {
  const heights = layout(map, COLS, CELL, seed);
  const mask = new Uint8Array(COLS * ROWS);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) mask[row * COLS + col] = Number(row >= heights[col]);
  }
  const game = {
    random, field: {heights, mask, holes: []}, soldiers: [], projectiles: [], effects: [],
    time: 0, id: 0, soundId: 0, cues: [], team: first, next: [0, 0], turn: 0, winner: null,
    phase: 'aim', status: '', until: 0, grenade: null, salvo: null,
    air: null, move: null, settlingAt: 0
  };
  game.soldiers = rosters.flatMap((roster, team) => roster.map((type, slot) => {
    const offset = (roster.length - 1) * 33;
    const x = (team === 0 ? 157 : 803) - offset + 66 * slot + Math.round(random() * 12 - 6);
    return {id: team + '-' + slot, team, slot, type, x, y: surface(game.field, x) - BODY, vx: 0, vy: 0, hp: 100, ground: true};
  }));
  openTurn(game, first);
  return game;
}

export function activeSoldier(game) {
  return game.soldiers.find(s => s.id === game.active);
}

function openTurn(game, team) {
  const roster = game.soldiers.filter(s => s.team === team);
  for (let i = 0; i < roster.length; i++) {
    const slot = (game.next[team] + i) % roster.length;
    if (!roster[slot].hp) continue;
    game.next[team] = (slot + 1) % roster.length;
    game.active = roster[slot].id;
    game.team = team;
    game.turn++;
    game.phase = 'aim';
    game.until = game.time + TURN;
    game.status = '';
    game.move = null;
    return;
  }
}

function endTurn(game) {
  const alive = [0, 1].map(team => game.soldiers.some(s => s.team === team && s.hp));
  if (!alive[0] || !alive[1]) {
    game.winner = alive[0] === alive[1] ? -1 : alive[0] ? 0 : 1;
    game.status = game.winner === -1 ? 'Both squads were eliminated.' : '';
    game.phase = 'finished';
  } else {
    openTurn(game, 1 - game.team);
  }
}

function resolveTurn(game, status) {
  game.phase = 'resolve';
  game.status = status;
  game.settlingAt = game.time + 0.5;
  game.grenade = null;
}

function startPosition(soldier, angle) {
  return {x: soldier.x + 17 * Math.cos(angle), y: soldier.y - 4 - 17 * Math.sin(angle)};
}

function cue(game, name, x, detail) {
  game.cues.push({id: ++game.soundId, name, x: Math.round(x), detail, until: game.time + .55});
}

function projectile(game, type, origin, vx, vy, fuse = 0) {
  game.projectiles.push({id: ++game.id, type, ...origin, vx, vy, fuse, created: game.time});
}

const throwPower = {grenade: [100, 425], mortar: [155, 455], machine: [175, 460]};

export function throwVector(type, angle, power) {
  const [base, range] = throwPower[type];
  const speed = base + power * range;
  return {vx: Math.cos(angle) * speed, vy: -Math.sin(angle) * speed};
}

export function command(game, action) {
  if (game.phase === 'finished' || game.phase === 'resolve') return;
  const soldier = activeSoldier(game);
  if (!soldier?.hp) return;
  if (game.phase === 'move') {
    if (action.type === 'move-direction' && [-1, 0, 1].includes(action.direction)) {
      game.move.direction = action.direction;
    }
    if (action.type === 'jump' && soldier.ground) {
      soldier.vy = -182;
      soldier.ground = false;
    }
    if (action.type === 'end-move') resolveTurn(game, 'Movement complete');
    return;
  }
  if (action.type === 'move' && game.phase === 'aim') {
    game.phase = 'move';
    game.move = {left: moveDistance, direction: 0};
    game.until = game.time + 8;
    return;
  }
  if (action.type === 'pass' && game.phase === 'aim') return resolveTurn(game, 'Turn passed');
  if (action.type === 'cook' && soldier.type === 'grenade' && game.phase === 'aim') {
    cue(game, 'pin', soldier.x);
    game.phase = 'cook';
    game.grenade = game.time + 5;
    game.until = game.grenade;
    return;
  }
  if (action.type !== 'fire' || !Number.isFinite(action.angle) || !Number.isFinite(action.power)) return;
  if (soldier.type === 'grenade' && game.phase !== 'cook') return;
  const angle = radians(clamp(action.angle, 0, 360));
  const power = clamp(action.power, 0, 1);
  const origin = startPosition(soldier, angle);
  switch (soldier.type) {
    case 'grenade':
    case 'mortar': {
      const {vx, vy} = throwVector(soldier.type, angle, power);
      projectile(game, soldier.type, origin, vx, vy, game.grenade ?? 0);
      cue(game, soldier.type, soldier.x);
      break;
    }
    case 'rail':
    case 'sniper':
      fireRay(game, soldier, angle, soldier.type);
      break;
    case 'machine':
      game.salvo = {angle, power, remaining: 5, next: game.time, soldier};
      break;
    case 'radio': {
      const target = clamp(Number.isFinite(action.target) ? action.target : soldier.x, 40, WIDTH - 40);
      game.air = {target, x: -65, next: 0, y: 69};
      cue(game, 'radio', soldier.x);
      break;
    }
  }
  resolveTurn(game, classes[soldier.type] + ' attack');
}

function raycast(game, x, y, dx, dy, range, through, skip) {
  for (let length = 0; length <= range; length += 3) {
    const px = x + dx * length;
    const py = y + dy * length;
    if (px < 0 || px > WIDTH || py > HEIGHT || py < -15) return {x: px, y: py};
    if (!through && terrainAt(game.field, px, py)) return {x: px, y: py};
    const hit = game.soldiers.find(s => s.hp && s.id !== skip &&
      (s.x - px) ** 2 + (s.y - py) ** 2 <= BODY ** 2);
    if (hit) return {x: px, y: py, hit};
  }
  return {x: x + dx * range, y: y + dy * range};
}

export function trace(game, soldier, angle, through) {
  const origin = startPosition(soldier, angle);
  return raycast(game, origin.x, origin.y, Math.cos(angle), -Math.sin(angle), 1150, through, soldier.id);
}

function hurt(game, soldier, damage, vx, vy, cause) {
  const before = soldier.hp;
  soldier.hp = clamp(soldier.hp - Math.round(damage), 0, 100);
  if (before > soldier.hp) {
    cue(game, 'hit', soldier.x, cause);
    game.effects.push({id: ++game.id, type: 'damage', x: soldier.x, y: soldier.y - 25,
      amount: before - soldier.hp, expires: game.time + .85});
  }
  if (before > 0 && soldier.hp === 0) {
    game.effects.push({id: ++game.id, type: 'death', cause, x: soldier.x, y: soldier.y,
      vx, vy, team: soldier.team, soldierType: soldier.type, expires: game.time + 1.14});
  }
  soldier.vx += vx;
  soldier.vy += vy;
  if (vy < 0) soldier.ground = false;
}

function fireRay(game, soldier, angle, type) {
  const origin = startPosition(soldier, angle);
  const result = trace(game, soldier, angle, type === 'rail');
  cue(game, type, soldier.x);
  if (result.hit) hurt(game, result.hit, gunDamage[type], Math.cos(angle) * 54, Math.min(-20, -Math.sin(angle) * 51), 'shot');
  game.effects.push({id: ++game.id, type, x: origin.x, y: origin.y, x2: result.x, y2: result.y,
    expires: game.time + .47});
}

function carve(field, x, y, radius) {
  x = Math.round(x);
  y = Math.round(y);
  field.holes.push([x, y, radius]);
  const left = clamp(Math.floor((x - radius) / CELL), 0, COLS - 1);
  const right = clamp(Math.ceil((x + radius) / CELL), 0, COLS - 1);
  const top = clamp(Math.floor((y - radius) / CELL), 0, ROWS - 1);
  const bottom = clamp(Math.ceil((y + radius) / CELL), 0, ROWS - 1);
  for (let row = top; row <= bottom; row++) {
    for (let col = left; col <= right; col++) {
      if (((col + .5) * CELL - x) ** 2 + ((row + .5) * CELL - y) ** 2 < radius ** 2) {
        field.mask[row * COLS + col] = 0;
      }
    }
  }
}

export const blasts = {
  grenade: {radius: 87, damage: 60, cut: 61}, mortar: {radius: 104, damage: 68, cut: 74},
  bomb: {radius: 41, damage: 33, cut: 33}
};

function explode(game, type, x, y) {
  const {radius, damage, cut} = blasts[type];
  carve(game.field, x, y, cut);
  cue(game, 'explosion', x, type);
  for (const soldier of game.soldiers) {
    if (!soldier.hp) continue;
    const dx = soldier.x - x, dy = soldier.y - y;
    const distance = Math.hypot(dx, dy);
    if (distance >= radius) continue;
    const force = 1 - distance / radius;
    hurt(game, soldier, damage * force, dx / Math.max(distance, 1) * (60 + 200 * force),
      -30 - (74 + 120 * force) * Math.max(.35, Math.abs(dy) / Math.max(distance, 1)), 'blast');
  }
  game.effects.push({id: ++game.id, type: 'blast', x, y, radius, expires: game.time + .57});
  if (type !== 'grenade') return;
  const rotation = game.random() * Math.PI;
  const hits = new Map();
  for (let i = 0; i < 9; i++) {
    const angle = rotation + i * 2 * Math.PI / 9;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const result = raycast(game, x, y, dx, dy, 114, false);
    if (result.hit && (hits.get(result.hit) ?? 0) < 2) {
      hits.set(result.hit, (hits.get(result.hit) ?? 0) + 1);
      hurt(game, result.hit, 8, 52 * dx, -22 - 22 * Math.abs(dy), 'blast');
    }
    game.effects.push({id: ++game.id, type: 'shrapnel', x, y, x2: result.x, y2: result.y, expires: game.time + .4});
  }
}

export function simulateProjectile(game, p, dt) {
  p.vy += GRAVITY * dt;
  const x = p.x + p.vx * dt;
  const y = p.y + p.vy * dt;
  if (p.type === 'grenade') {
    if (x < 3 || x > WIDTH - 3 || terrainAt(game.field, x, p.y)) {
      p.vx *= -.53;
    } else {
      p.x = x;
    }
    if (terrainAt(game.field, p.x, y + Math.sign(p.vy) * 2)) {
      p.vy *= -.45;
      p.vx *= .79;
      if (Math.abs(p.vy) < 15) p.vy = 0;
    } else {
      p.y = y;
    }
    return p.y > HEIGHT + 20 ? 'gone' : null;
  }
  if (x < -30 || x > WIDTH + 30 || y > HEIGHT + 20) return 'gone';
  const machine = p.type === 'machine';
  if (machine) {
    p.flight = (p.flight ?? 0) + dt;
    const midX = (p.x + x) / 2, midY = (p.y + y) / 2;
    if (projectileContact(game, p, midX, midY, p.flight >= .15)) {
      p.x = midX;
      p.y = midY;
      return 'impact';
    }
  }
  p.x = x;
  p.y = y;
  return projectileContact(game, p, x, y, machine && p.flight >= .15) ? 'impact' : null;
}

function projectileContact(game, p, x, y, canHitShooter) {
  if (terrainAt(game.field, x, y)) return true;
  p.hit = game.soldiers.find(s => s.hp && (canHitShooter || s.id !== (p.owner ?? game.active)) &&
    (s.x - x) ** 2 + (s.y - y) ** 2 < (BODY + 1) ** 2);
  return Boolean(p.hit);
}

function bulletImpact(game, p) {
  if (p.hit) {
    const impulse = clamp(p.vx * .077, -47, 47);
    hurt(game, p.hit, gunDamage.machine, impulse, -22, 'shot');
  }
  game.effects.push({id: ++game.id, type: 'bullet-impact', x: p.x, y: p.y, expires: game.time + .27});
}

function soldierMotion(game, soldier, dt) {
  if (!soldier.hp) return;
  const controlled = game.phase === 'move' && soldier.id === game.active;
  const drive = controlled ? game.move.direction * 105 : 0;
  const speed = drive + soldier.vx;
  const newX = clamp(soldier.x + speed * dt, 13, WIDTH - 13);
  const field = game.field;
  if (!terrainAt(field, newX, soldier.y + BODY - 3)) {
    if (controlled && drive) game.move.left -= Math.abs(newX - soldier.x);
    soldier.x = newX;
  } else if (soldier.ground && !terrainAt(field, newX, soldier.y + BODY - 10)) {
    soldier.y -= 8;
    if (controlled && drive) game.move.left -= Math.abs(newX - soldier.x);
    soldier.x = newX;
  } else {
    soldier.vx *= -.2;
  }
  soldier.vx *= soldier.ground ? .84 : .997;
  if (Math.abs(soldier.vx) < .8) soldier.vx = 0;
  soldier.vy += GRAVITY * dt;
  const newY = soldier.y + soldier.vy * dt;
  if (soldier.vy >= 0 && terrainAt(field, soldier.x, newY + BODY)) {
    soldier.ground = true;
    soldier.vy = 0;
  } else if (soldier.vy < 0 && terrainAt(field, soldier.x, newY - BODY)) {
    soldier.vy *= -.15;
    soldier.ground = false;
  } else {
    soldier.y = newY;
    soldier.ground = false;
  }
  if (soldier.y > HEIGHT + 20) soldier.hp = 0;
}

export function tick(game, dt) {
  if (game.phase === 'finished') return;
  game.time += dt;
  if (game.phase === 'aim' && game.time >= game.until) resolveTurn(game, 'Time expired');
  if (game.phase === 'cook' && game.time >= game.grenade) {
    const soldier = activeSoldier(game);
    explode(game, 'grenade', soldier.x, soldier.y);
    resolveTurn(game, 'The grenade cooked off');
  }
  if (game.phase === 'move' && (game.time >= game.until || game.move.left <= 0)) resolveTurn(game, 'Movement complete');

  if (game.salvo && game.time >= game.salvo.next) {
    const salvo = game.salvo;
    const error = (game.random() - .5) * radians(5);
    const angle = salvo.angle + error;
    const origin = startPosition(salvo.soldier, angle);
    const {vx, vy} = throwVector('machine', angle, salvo.power);
    projectile(game, 'machine', origin, vx, vy);
    cue(game, 'machine', salvo.soldier.x);
    game.effects.push({id: ++game.id, type: 'machine-muzzle', ...origin,
      x2: origin.x + Math.cos(angle) * 12, y2: origin.y - Math.sin(angle) * 12, expires: game.time + .14});
    salvo.next += .116;
    if (--salvo.remaining === 0) game.salvo = null;
  }
  if (game.air) {
    const air = game.air;
    air.x += 315 * dt;
    if (air.next < 7 && air.x >= air.target + (air.next - 3) * 38) {
      projectile(game, 'bomb', {x: air.x, y: air.y + 14}, 0, 54);
      cue(game, 'drop', air.x);
      air.next++;
    }
    if (air.x > WIDTH + 65) game.air = null;
  }

  // Small physics steps keep projectile and soldier collision consistent with the terrain grid.
  for (let i = 0; i < 5; i++) {
    for (const soldier of game.soldiers) soldierMotion(game, soldier, dt / 5);
    game.projectiles = game.projectiles.filter(p => {
      const incoming = p.vy;
      const result = simulateProjectile(game, p, dt / 5);
      if (p.type === 'grenade' && incoming > 95 && p.vy < 0 && game.time >= (p.lastBounce ?? 0) + .12) {
        p.lastBounce = game.time;
        cue(game, 'bounce', p.x);
      }
      if (result === 'gone') return false;
      if (result === 'impact' || (p.type === 'grenade' && game.time >= p.fuse)) {
        if (p.type === 'machine') bulletImpact(game, p);
        else explode(game, p.type, p.x, p.y);
        return false;
      }
      return game.time - p.created < 9;
    });
  }
  game.effects = game.effects.filter(effect => effect.expires > game.time);
  game.cues = game.cues.filter(event => event.until > game.time);
  if (game.phase === 'resolve' && !game.projectiles.length && !game.salvo && !game.air &&
      game.time >= game.settlingAt && !game.effects.some(effect => effect.type === 'death') &&
      !game.soldiers.some(s => s.hp && (!s.ground || Math.abs(s.vx) > 6))) {
    endTurn(game);
  }
}

export function view(game) {
  return {
    phase: game.phase, turn: game.turn, active: game.active, team: game.team, winner: game.winner, status: game.status,
    remaining: game.phase === 'resolve' || game.phase === 'finished' ? 0 : Math.max(0, game.until - game.time),
    moveLeft: game.move ? Math.max(0, Math.ceil(game.move.left)) : 0,
    soldiers: game.soldiers.map(s => ({id: s.id, x: Math.round(s.x * 10) / 10, y: Math.round(s.y * 10) / 10,
      hp: s.hp, team: s.team, slot: s.slot, type: s.type, vx: Math.round(s.vx + (game.phase === 'move' && game.active === s.id ? game.move.direction * 105 : 0)), vy: Math.round(s.vy)})),
    projectiles: game.projectiles.map(p => ({id: p.id, type: p.type, x: Math.round(p.x), y: Math.round(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy)})),
    effects: game.effects.map(effect => ({...effect, life: effect.expires - game.time})),
    cues: game.cues,
    air: game.air && {x: Math.round(game.air.x), y: game.air.y}
  };
}
