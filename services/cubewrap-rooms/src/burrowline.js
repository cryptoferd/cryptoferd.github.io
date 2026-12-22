// apps/server/src/rooms.ts
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";

// packages/shared/src/config.ts
var CELL = 24;
var WORLD = { width: 240, height: 120, chunkSize: 16 };
var STEP = { hz: 20, seconds: 1 / 20, milliseconds: 50 };
var minutes = (value) => value * 60 * STEP.hz;
var MODE_PRESETS = {
  sandbox: {
    label: "Mining sandbox",
    phase: "sandbox",
    truceTicks: 0,
    endgameTick: 0,
    limit: 0,
    stocks: { ore: 0, metal: 160, crystal: 0 }
  },
  standard: {
    label: "Standard",
    phase: "establish",
    truceTicks: minutes(10),
    endgameTick: minutes(25),
    limit: minutes(30),
    stocks: { ore: 80, metal: 220, crystal: 0 }
  },
  blitz: {
    label: "Blitz",
    phase: "setup",
    truceTicks: STEP.hz * 30,
    endgameTick: minutes(13),
    limit: minutes(18),
    stocks: { ore: 220, metal: 450, crystal: 65 }
  }
};
var MATERIALS = {
  [0 /* Empty */]: { name: "Open tunnel", hp: 0, yield: 0, stock: "ore" },
  [1 /* Topsoil */]: { name: "Topsoil", hp: 12, yield: 0, stock: "ore" },
  [2 /* Dirt */]: { name: "Dirt", hp: 24, yield: 0, stock: "ore" },
  [3 /* Stone */]: { name: "Stone", hp: 50, yield: 0, stock: "ore" },
  [4 /* Iron */]: { name: "Iron ore", hp: 42, yield: 8, stock: "ore" },
  [5 /* Crystal */]: { name: "Crystal", hp: 62, yield: 4, stock: "crystal" },
  [6 /* Bedrock */]: { name: "Bedrock", hp: 0, yield: 0, stock: "ore" },
  [7 /* Cobalt */]: { name: "Cobalt", hp: 70, yield: 5, stock: "cobalt" },
  [8 /* Emberglass */]: { name: "Emberglass", hp: 96, yield: 4, stock: "emberglass" },
  [9 /* Aetherite */]: { name: "Aetherite", hp: 132, yield: 3, stock: "aetherite" },
  [10 /* Slate */]: { name: "Slate", hp: 64, yield: 0, stock: "ore" },
  [11 /* Basalt */]: { name: "Basalt", hp: 90, yield: 0, stock: "ore" },
  [12 /* Obsidian */]: { name: "Obsidian", hp: 118, yield: 0, stock: "ore" },
  [13 /* Water */]: { name: "Lake water", hp: 0, yield: 0, stock: "ore" },
  [14 /* Unstable */]: { name: "Fractured ceiling", hp: 80, yield: 0, stock: "ore" },
  [15 /* Rubble */]: { name: "Loose rubble", hp: 28, yield: 0, stock: "ore" },
  [16 /* Sunstone */]: { name: "Sunstone", hp: 95, yield: 2, stock: "sunstone" },
  [18 /* Fungus */]: { name: "Glowcap", hp: 0, yield: 0, stock: "ore" },
  [17 /* StarOpal */]: { name: "Star opal", hp: 137, yield: 1, stock: "starOpal" }
};
var isRock = (material) => material !== 0 /* Empty */ && material !== 13 /* Water */ && material !== 18 /* Fungus */;
var DEEP_STOCKS = { cobalt: 0, emberglass: 0, aetherite: 0, sunstone: 0, starOpal: 0 };
var STRATA = [
  { row: 43, stone: 10 /* Slate */, ore: 7 /* Cobalt */ },
  { row: 55, stone: 11 /* Basalt */, ore: 8 /* Emberglass */ },
  { row: 69, stone: 12 /* Obsidian */, ore: 9 /* Aetherite */ }
];
var GEAR = {
  drill: {
    name: "Drill",
    levels: ["Steel", "Carbide", "Cobalt", "Emberglass", "Star opal"],
    effects: ["Starter drill", "Cuts slate and mines cobalt", "Cuts basalt and mines emberglass", "Cuts obsidian and mines aetherite", "40% faster than the Emberglass drill"],
    recipes: [{ metal: 40 }, { metal: 55, cobalt: 15 }, { metal: 70, emberglass: 12 }, { metal: 80, aetherite: 4, sunstone: 4, starOpal: 2 }]
  },
  blaster: {
    name: "Blaster",
    levels: ["Service", "Cobalt", "Emberglass", "Aetherite", "Star opal"],
    effects: ["12 damage", "15 damage", "18 damage", "22 damage", "26 damage"],
    recipes: [{ metal: 45, cobalt: 10 }, { metal: 55, emberglass: 8 }, { metal: 70, aetherite: 6 }, { metal: 80, sunstone: 4, starOpal: 2 }]
  },
  suit: {
    name: "Suit",
    levels: ["Canvas", "Cobalt", "Emberglass", "Aetherite", "Sunstone"],
    effects: ["Standard protection", "10% damage reduction", "20% damage reduction", "30% damage reduction", "40% damage reduction"],
    recipes: [{ metal: 40, cobalt: 10 }, { metal: 50, emberglass: 8 }, { metal: 65, aetherite: 6 }, { metal: 75, sunstone: 6, starOpal: 1 }]
  }
};
var BLASTER_DAMAGE = [12, 15, 18, 22, 26];
var TUNING = {
  move: CELL * 5.1,
  jump: CELL * 9.4,
  gravity: CELL * 26,
  climb: CELL * 4.1,
  playerWidth: 18,
  playerHeight: 38,
  playerHP: 100,
  drillDamage: [2, 3, 4, 5, 7],
  drillReach: CELL * 1.9,
  buildTime: 0.8,
  buildReach: CELL * 4,
  buildLimit: 100,
  smelt: { ore: 10, metal: 8, ticks: 3 * STEP.hz }
};
var BLUEPRINTS = {
  bridge: { name: "Bridge deck", metal: 8, w: 1, h: 1, power: 0, seconds: 0, hp: 48, info: "Extend from a bank or another bridge. Requires Carbide." },
  rope: { name: "Grappling rope", metal: 10, w: 1, h: 1, power: 0, seconds: 0, hp: 36, info: "Hang a climbing rope from overhead rock. Requires Cobalt." },
  ladder: { name: "Ladder", metal: 4, w: 1, h: 1, power: 0, seconds: 0, hp: 20, info: "Climb shafts and ledges." },
  support: { name: "Support beam", metal: 12, w: 1, h: 2, power: 0, seconds: 2, hp: 80, info: "Build a foundation for higher platforms." },
  generator: { name: "Generator", metal: 90, w: 3, h: 2, power: 24, seconds: 5, hp: 320, info: "Adds 24 power to your outpost." },
  smelter: { name: "Smelter", metal: 70, w: 3, h: 2, power: -6, seconds: 4, hp: 260, info: "Refines 10 ore into 8 metal every 3 seconds." },
  workshop: { name: "Workshop", metal: 100, w: 3, h: 2, power: -8, seconds: 7, hp: 340, info: "Builds worker, scout and guard bots." },
  depot: { name: "Supply depot", metal: 60, w: 2, h: 2, power: -1, seconds: 4, hp: 220, info: "Adds four bot slots." },
  gate: { name: "Gate", metal: 45, w: 1, h: 2, power: -1, seconds: 4, hp: 160, info: "Powered barriers block the other team." },
  turret: { name: "Turret", metal: 100, w: 2, h: 2, power: -5, seconds: 6, hp: 220, info: "Automatically defends its approach." },
  lab: { name: "Lab", metal: 150, w: 3, h: 2, power: -8, seconds: 9, hp: 260, info: "Unlocks in-match technology." }
};
var CORE = { name: "Outpost core", w: 4, h: 3, hp: 2400, power: 8 };

// packages/shared/src/terrain.ts
var CHUNK_COLUMNS = Math.ceil(WORLD.width / WORLD.chunkSize);
var CHUNK_ROWS = Math.ceil(WORLD.height / WORLD.chunkSize);
var indexOf = (x, y) => y * WORLD.width + x;
var inside = (x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < WORLD.width && y < WORLD.height;
var chunkIndex = (x, y) => Math.floor(y / WORLD.chunkSize) * CHUNK_COLUMNS + Math.floor(x / WORLD.chunkSize);
function seedNumber(text) {
  let value = 2166136261;
  for (const ch of text) value = Math.imul(value ^ (ch.codePointAt(0) ?? 0), 16777619);
  return value >>> 0;
}
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = state + 1831565813 >>> 0;
    let next = Math.imul(state ^ state >>> 15, 1 | state);
    next = next + Math.imul(next ^ next >>> 7, 61 | next) ^ next;
    return ((next ^ next >>> 14) >>> 0) / 4294967296;
  };
}
var materialAt = (t, x, y) => y < 0 ? 0 /* Empty */ : inside(x, y) ? t.material[indexOf(x, y)] : 6 /* Bedrock */;
function touchTerrain(t, x, y) {
  for (const id of /* @__PURE__ */ new Set([
    chunkIndex(x, y),
    chunkIndex(Math.max(0, x - 1), y),
    chunkIndex(Math.min(WORLD.width - 1, x + 1), y),
    chunkIndex(x, Math.max(0, y - 1)),
    chunkIndex(x, Math.min(WORLD.height - 1, y + 1))
  ])) t.chunks[id]++;
}
var neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function surveyTerrain(terrain, visible, explored, sources, allowed = (_x, _y) => true, barrier = (_x, _y) => false) {
  visible.fill(0);
  const open2 = [];
  const blocked2 = (x, y) => !allowed(x, y) || barrier(x, y) || isRock(materialAt(terrain, x, y));
  const clear = (x, y, dx, dy) => {
    const tx = x + dx, ty = y + dy;
    const sx = Math.sign(dx), sy = Math.sign(dy);
    const stepx = dx ? 1 / Math.abs(dx) : Infinity, stepy = dy ? 1 / Math.abs(dy) : Infinity;
    let across = stepx / 2, down = stepy / 2;
    while (x !== tx || y !== ty) {
      if (Math.abs(across - down) < 1e-8) {
        if (blocked2(x + sx, y) || blocked2(x, y + sy)) return false;
        x += sx;
        y += sy;
        across += stepx;
        down += stepy;
      } else if (across < down) {
        x += sx;
        across += stepx;
      } else {
        y += sy;
        down += stepy;
      }
      if (blocked2(x, y)) return false;
    }
    return true;
  };
  for (const { x, y, radius } of sources) {
    if (!inside(x, y) || blocked2(x, y)) continue;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const nx = x + dx, ny = y + dy;
        if (!inside(nx, ny) || dx * dx + dy * dy > radius * radius || blocked2(nx, ny)) continue;
        const index = indexOf(nx, ny);
        if (visible[index] || !clear(x, y, dx, dy)) continue;
        visible[index] = explored[index] = 1;
        open2.push(index);
      }
    }
  }
  let edge = open2;
  for (let depth = 1; depth <= 3; depth++) {
    const next = [];
    for (const index of edge) {
      const x = index % WORLD.width, y = Math.floor(index / WORLD.width);
      for (const [dx, dy] of neighbors) {
        const cx = x + dx, cy = y + dy, i = indexOf(cx, cy);
        if (!inside(cx, cy) || visible[i] || !allowed(cx, cy) || !isRock(materialAt(terrain, cx, cy))) continue;
        visible[i] = depth + 1;
        explored[i] = 1;
        next.push(i);
      }
    }
    edge = next;
  }
}
function generateTerrain(seed, rules = "sandbox") {
  const width = rules === "blitz" ? 160 : WORLD.width;
  const height = rules === "blitz" ? 84 : WORLD.height;
  const rng = seededRandom(seedNumber(seed));
  const material = new Uint8Array(WORLD.width * WORLD.height);
  const hp = new Uint16Array(material.length);
  const surface = new Uint8Array(WORLD.width);
  const t = {
    material,
    hp,
    surface,
    chunks: new Uint32Array(CHUNK_COLUMNS * CHUNK_ROWS),
    explored: new Uint8Array(material.length),
    visible: new Uint8Array(material.length),
    explorationRevision: 0
  };
  function write(x, y, kind) {
    if (x <= 0 || x >= WORLD.width - 1 || y < 0 || y >= WORLD.height - 1) return;
    const i = indexOf(x, y);
    material[i] = kind;
    hp[i] = MATERIALS[kind].hp;
  }
  const habitats = [];
  const wave = rng() * 4;
  for (let x = 0; x < WORLD.width; x++) {
    surface[x] = Math.round(7 + Math.sin(x * 0.061 + wave) * 1.8 + Math.cos(x * 0.12) * 0.65);
    for (let y = 0; y < WORLD.height; y++) {
      if (x === 0 || x === WORLD.width - 1 || y === WORLD.height - 1) {
        material[indexOf(x, y)] = 6 /* Bedrock */;
        continue;
      }
      const depth = y - surface[x];
      if (depth < 0) continue;
      const rockLine = 24 + Math.sin(x / 12) * 3;
      write(x, y, depth < 3 ? 1 /* Topsoil */ : depth < rockLine ? 2 /* Dirt */ : 3 /* Stone */);
    }
  }
  function oval(cx, cy, rx, ry, kind, minY = 0, maxY = 42) {
    for (let dx = -rx; dx <= rx; dx++) {
      for (let dy = -ry; dy <= ry; dy++) {
        const shape = dx ** 2 / rx ** 2 + dy ** 2 / ry ** 2;
        if (shape > 0.91 + rng() * 0.16 || cy + dy < minY || cy + dy > maxY) continue;
        if (kind !== 0 /* Empty */ && materialAt(t, cx + dx, cy + dy) === 0 /* Empty */) continue;
        write(cx + dx, cy + dy, kind);
      }
    }
  }
  for (let i = 0; i < 37; i++) {
    oval(
      6 + Math.floor(rng() * 227),
      15 + Math.floor(rng() * 28),
      3 + Math.floor(rng() * 6),
      2 + Math.floor(rng() * 4),
      4 /* Iron */
    );
  }
  for (let i = 0; i < 18; i++) {
    oval(
      35 + Math.floor(rng() * 170),
      30 + Math.floor(rng() * 13),
      3 + Math.floor(rng() * 3),
      2 + Math.floor(rng() * 3),
      5 /* Crystal */
    );
    const cx = 45 + Math.floor(rng() * 153), cy = 27 + Math.floor(rng() * 16);
    oval(cx, cy, 4 + Math.floor(rng() * 8), 2 + Math.floor(rng() * 4), 0 /* Empty */);
    if (i % 3 === 0) habitats.push({ x: cx, y: cy, kind: i % 2 ? "skeleton" : "bat" });
  }
  for (const [tier, stratum] of STRATA.entries()) {
    const end = Math.min(height - 2, (STRATA[tier + 1]?.row ?? height - 1) - 1);
    for (let x = 1; x < width - 1; x++) {
      for (let y = stratum.row; y <= end; y++) write(x, y, stratum.stone);
    }
    for (let i = 0; i < 12; i++) {
      const x = 6 + Math.floor(rng() * (width / 2 - 11));
      const y = stratum.row + Math.floor(rng() * (end - stratum.row + 1));
      const rx = 2 + Math.floor(rng() * 5), ry = 2 + Math.floor(rng() * 3);
      oval(x, y, rx, ry, stratum.ore, stratum.row, end);
      oval(width - 1 - x, y, rx, ry, stratum.ore, stratum.row, end);
    }
    for (let i = 0; i < 3; i++) {
      const cx = Math.round(width / 2 * (0.29 + i * 0.265)) + Math.floor(rng() * 7) - 3;
      const cy = Math.min(end - 4, stratum.row + 4 + Math.floor(rng() * Math.min(12, end - stratum.row - 5)));
      const rx = 6 + Math.floor(rng() * 6), ry = 3 + Math.floor(rng() * 3);
      const phase = rng() * Math.PI * 2;
      const waterline = cy + (i === 1 ? 1 : 0);
      const lake = i === tier % 3 || i === 2;
      const put = (x, y, material2) => {
        write(x, y, material2);
        write(width - 1 - x, y, material2);
      };
      for (let dx = -rx; dx <= rx; dx++) {
        const x = cx + dx;
        const spread = Math.sqrt(1 - (dx / (rx + 0.5)) ** 2);
        const bend = Math.sin(dx * 0.41 + phase) * 0.9;
        const top = Math.max(stratum.row + 1, Math.round(cy - spread * ry + bend));
        const floor = Math.min(end - 1, Math.round(cy + spread * (ry + 1) + bend));
        for (let y = top; y < floor; y++) put(x, y, lake && y >= waterline ? 13 /* Water */ : 0 /* Empty */);
        if ((dx === -rx + 2 || tier > 0 && dx === 3) && floor - top >= 3) {
          const kind = dx === 3 ? "bat" : ["bat", "skeleton", "zombie", "crawler"][(i + tier) % 4];
          const y = kind === "bat" ? top + 2 : floor - 1;
          habitats.push({ x, y, kind }, { x: width - 1 - x, y, kind });
        }
        if (!lake && (dx === -3 || dx === 3) && floor - top >= 3) put(x, floor - 1, 18 /* Fungus */);
        if ((dx === -2 || dx === 1) && floor - top >= 4) put(x, top - 1, 14 /* Unstable */);
        if (Math.abs(dx) <= 1 && tier > 0) {
          put(x, floor, tier === 1 ? 16 /* Sunstone */ : 17 /* StarOpal */);
        }
      }
    }
  }
  const sites = [0, 1].map((team) => {
    const offset = rules === "standard" ? 26 : 0;
    const mirror = (x, w = 1) => team === 0 ? x + offset : width - x - offset - w;
    function rect(x0, y0, x1, y1, kind) {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) write(mirror(x), y, kind);
      }
    }
    rect(14, 12, 49, 42, 2 /* Dirt */);
    rect(14, 14, 36, 21, 0 /* Empty */);
    rect(16, 13, 34, 13, 0 /* Empty */);
    rect(16, 32, 30, 38, 0 /* Empty */);
    rect(19, 31, 29, 31, 0 /* Empty */);
    rect(22, 4, 22, 38, 0 /* Empty */);
    rect(36, 19, 36, 21, 0 /* Empty */);
    for (const [x0, x1, y0, y1] of [[37, 41, 19, 22], [39, 44, 21, 23], [30, 35, 34, 38]]) {
      rect(x0, y0, x1, y1, 4 /* Iron */);
    }
    rect(29, 39, 33, 41, 5 /* Crystal */);
    if (rules === "blitz") {
      rect(13, 14, 74, 21, 0 /* Empty */);
      rect(23, 22, 74, 22, 2 /* Dirt */);
      rect(33, 23, 41, 26, 4 /* Iron */);
    }
    for (const stratum of STRATA) rect(22, stratum.row + 1, 25, stratum.row + 3, stratum.ore);
    const ladders = Array.from({ length: 35 }, (_, i) => ({ x: mirror(22), y: i + 4 }));
    const townX = mirror(26);
    const town = { x: townX, y: surface[townX] };
    return {
      team,
      town,
      spawn: { x: mirror(32), y: 22 },
      core: { x: mirror(24, 4), y: 19 },
      generator: { x: mirror(16, 3), y: 20 },
      ladders
    };
  });
  if (rules !== "sandbox") {
    for (let y = 17; y <= 21; y++) {
      for (let x = width / 2 - 5; x <= width / 2 + 5; x++) {
        write(x, y, x === width / 2 - 1 || x === width / 2 ? 2 /* Dirt */ : 0 /* Empty */);
      }
    }
    for (let y = 0; y < WORLD.height; y++) {
      for (let x = 0; x < WORLD.width; x++) {
        if (x >= width - 1 || y >= height - 1) {
          material[indexOf(x, y)] = 6 /* Bedrock */;
          hp[indexOf(x, y)] = 0;
        }
      }
    }
  }
  return { terrain: t, sites, habitats: habitats.filter((p) => !isRock(materialAt(t, p.x, p.y))), bounds: { width, height } };
}

// packages/shared/src/equipment.ts
var WEAPONS = {
  sword: { name: "Sword", cost: 18, damage: 15, reach: 1.55, delay: 7, durability: 90 },
  shield: { name: "Shield", cost: 20, damage: 0, reach: 0, delay: 0, durability: 70 },
  axe: { name: "Axe", cost: 24, damage: 29, reach: 1.38, delay: 16, durability: 75 },
  spear: { name: "Spear", cost: 22, damage: 20, reach: 2.8, delay: 12, durability: 80 },
  bow: { name: "Bow", cost: 28, damage: 19, reach: 8, delay: 14, durability: 95 },
  blaster: { name: "Pulse blaster", cost: 32, damage: 12, reach: 8, delay: 8, durability: 110 }
};
var twoHanded = (weapon) => weapon === "bow" || weapon === "spear";
var BOW_DRAW_TICKS = 16;
var AXE_WINDUP_TICKS = 5;
var durabilityMax = (weapon, grade) => WEAPONS[weapon].durability + 35 * grade;
function newArmory(legacyGrade) {
  const arms = {
    active: null,
    shieldEquipped: false,
    weapons: {},
    arrows: 0,
    nextAttack: 0,
    blocking: false,
    drawStartedAt: null,
    axeReadyAt: null
  };
  if (legacyGrade !== void 0) {
    arms.active = "blaster";
    arms.weapons.blaster = { grade: legacyGrade, durability: durabilityMax("blaster", legacyGrade) };
  }
  return arms;
}
function clearWeaponInput(arms) {
  arms.drawStartedAt = null;
  arms.axeReadyAt = null;
  arms.blocking = false;
}
function equipWeapon(arms, weapon) {
  if (weapon === "shield") arms.shieldEquipped = true;
  else if (weapon !== arms.active) {
    arms.active = weapon;
    clearWeaponInput(arms);
  }
}
function hasShield(arms) {
  return arms.shieldEquipped && !twoHanded(arms.active) && !!arms.weapons.shield?.durability;
}
var reject = (error) => ({ ok: false, error });
var ok = { ok: true };
function weaponAction(sim, command) {
  const e = sim.engineer, arms = e.armory;
  if (e.hp <= 0) return reject("Wait to respawn.");
  if (command.action === "arrows") {
    if (sim.stocks.metal < 3 || arms.arrows > 74) return reject("Arrows cost 3 metal. The quiver holds 80.");
    sim.stocks.metal -= 3;
    arms.arrows += 6;
    return ok;
  }
  if (command.action === "removeShield") {
    arms.shieldEquipped = false;
    arms.blocking = false;
    return ok;
  }
  if (!("weapon" in command)) return reject("Weapon unavailable.");
  const { weapon, action } = command;
  if (!Object.hasOwn(WEAPONS, weapon)) return reject("Weapon unavailable.");
  const owned = arms.weapons[weapon];
  if (action === "equip") {
    if (!owned) return reject("Craft or buy this weapon first.");
  } else if (action === "craft") {
    const { cost } = WEAPONS[weapon];
    if (owned || sim.stocks.metal < cost) return reject("This craft requires an empty slot and " + cost + " metal.");
    sim.stocks.metal -= cost;
    arms.weapons[weapon] = { grade: 0, durability: durabilityMax(weapon, 0) };
  } else if (action === "upgrade") {
    const recipe = owned && GEAR.blaster.recipes[owned.grade];
    if (!owned || !recipe) return reject("Craft this weapon first or select a lower grade.");
    const cost = Object.entries(recipe);
    if (cost.some(([item, amount]) => sim.stocks[item] < amount)) return reject("Gather the listed upgrade materials.");
    for (const [item, amount] of cost) sim.stocks[item] -= amount;
    owned.grade++;
    owned.durability = durabilityMax(weapon, owned.grade);
    if (weapon === "blaster") e.gear.blaster = owned.grade;
  }
  equipWeapon(arms, weapon);
  return ok;
}
var MARKET = {
  ration: { label: "Buy two rations", price: 8 },
  arrows: { label: "Buy twelve arrows", price: 10 },
  bandage: { label: "Restore health", price: 12 },
  service: { label: "Repair equipped weapon", price: 12 },
  shieldService: { label: "Repair shield", price: 10 },
  sword: { label: "Buy starter sword", price: 26 },
  shield: { label: "Buy starter shield", price: 28 },
  axe: { label: "Buy starter axe", price: 32 },
  spear: { label: "Buy starter spear", price: 30 },
  bow: { label: "Buy starter bow", price: 36 },
  ore: { label: "Sell 10 iron ore", price: 9, units: 10 },
  crystal: { label: "Sell 5 crystal", price: 14, units: 5 },
  cobalt: { label: "Sell 5 cobalt", price: 22, units: 5 },
  emberglass: { label: "Sell 3 emberglass", price: 26, units: 3 },
  aetherite: { label: "Sell 3 aetherite", price: 32, units: 3 },
  sunstone: { label: "Sell 1 sunstone", price: 25, units: 1 },
  starOpal: { label: "Sell 1 star opal", price: 38, units: 1 }
};
function nearTown(sim) {
  return sim.towns.some((town) => Math.abs((town.x + 0.5) * CELL - sim.engineer.x) <= CELL * 4 && Math.abs(town.y * CELL - sim.engineer.y) <= CELL * 2);
}
function trade(sim, item) {
  if (!Object.hasOwn(MARKET, item) || !nearTown(sim) || sim.engineer.hp <= 0) return reject("Visit the surface town to trade.");
  const offer = MARKET[item], e = sim.engineer;
  if ("units" in offer) {
    const stock = item;
    if (sim.stocks[stock] < offer.units) return reject("Bring more of this material.");
    sim.stocks[stock] -= offer.units;
    sim.stocks.metal += offer.price;
    return ok;
  }
  if (sim.stocks.metal < offer.price) return reject("You need more metal.");
  if (item === "ration") {
    if (e.supplies.food > 6) return reject("Your pack holds eight rations.");
    e.supplies.food += 2;
  } else if (item === "arrows") {
    if (e.armory.arrows > 68) return reject("Your quiver holds 80 arrows.");
    e.armory.arrows += 12;
  } else if (item === "bandage") {
    if (e.hp === 100) return reject("Health is already full.");
    e.hp = 100;
  } else if (item === "service" || item === "shieldService") {
    const active = item === "shieldService" ? "shield" : e.armory.active;
    const owned = active && e.armory.weapons[active];
    if (!active || !owned || owned.durability === durabilityMax(active, owned.grade)) return reject("Bring the shield or equip a worn weapon.");
    owned.durability = durabilityMax(active, owned.grade);
  } else {
    const weapon = item;
    if (e.armory.weapons[weapon]) return reject("You already own this weapon.");
    e.armory.weapons[weapon] = { grade: 0, durability: durabilityMax(weapon, 0) };
    equipWeapon(e.armory, weapon);
  }
  sim.stocks.metal -= offer.price;
  return ok;
}
function readyAttack(e, tick, drill, charge = 1) {
  const arms = e.armory;
  if (!e.hp || tick < arms.nextAttack) return null;
  const aim = e.aim.x || e.aim.y ? e.aim : { x: e.facing, y: 0 };
  const from = { x: e.x, y: e.y - CELL * 0.78 };
  if (drill) return { weapon: "drill", from, aim, reach: CELL * 1.3, damage: [6, 8, 11, 14, 18][e.gear.drill] };
  const active = arms.active;
  const owned = active && arms.weapons[active];
  if (!active || !owned?.durability || active === "bow" && !arms.arrows) return null;
  const def = WEAPONS[active];
  const damage = active === "blaster" ? BLASTER_DAMAGE[owned.grade] : def.damage + owned.grade * 4;
  if (active === "bow") {
    return {
      weapon: active,
      from,
      aim,
      reach: CELL * (4 + 6 * charge),
      damage: Math.round(damage * (0.5 + 0.65 * charge)),
      speed: 280 + 240 * charge
    };
  }
  return { weapon: active, from, aim, reach: CELL * def.reach, damage };
}
function spendAttack(sim, attack) {
  const arms = sim.engineer.armory, weapon = attack.weapon;
  arms.nextAttack = sim.tick + (weapon === "drill" ? 10 : WEAPONS[weapon].delay);
  if (weapon !== "drill") {
    arms.weapons[weapon].durability--;
    if (weapon === "bow") arms.arrows--;
  }
  arms.blocking = false;
  const { x, y } = attack.from;
  sim.events.push({ type: "swing", x: Math.floor(x / CELL), y: Math.floor(y / CELL), attack });
}
function guard(sim, e, amount, sourceX) {
  const shield = e.armory.weapons.shield;
  if (e.armory.blocking && hasShield(e.armory) && shield && (sourceX - e.x) * e.facing >= 0) {
    shield.durability--;
    sim.events.push({ type: "shieldBlock", x: Math.floor(e.x / CELL), y: Math.floor((e.y - CELL * 0.7) / CELL) });
    amount *= 0.52 - shield.grade * 0.07;
  }
  return Math.max(1, Math.round(amount * (1 - e.gear.suit * 0.1)));
}
function aimedAt(attack, target) {
  const dx = target.x - attack.from.x, dy = target.y - attack.from.y;
  const distance2 = Math.hypot(dx, dy), length = Math.hypot(attack.aim.x, attack.aim.y);
  if (distance2 > attack.reach || !length) return false;
  const dot = (dx * attack.aim.x + dy * attack.aim.y) / length;
  if (attack.weapon === "bow" || attack.weapon === "blaster") {
    return dot >= 0 && Math.abs(dx * attack.aim.y - dy * attack.aim.x) / length <= CELL * 0.57;
  }
  if (attack.weapon === "spear") return dot >= 0 && Math.abs(dx * attack.aim.y - dy * attack.aim.x) / length <= CELL * 0.46;
  return dot >= distance2 * (attack.weapon === "sword" ? 0.42 : attack.weapon === "axe" ? 0.32 : 0.6);
}
function daylight(tick) {
  const fraction = (tick / (STEP.hz * 240) + 0.23) % 1;
  const sun = Math.max(0, Math.sin((fraction - 0.1) * Math.PI * 2));
  const label = fraction < 0.21 ? "Dawn" : fraction < 0.52 ? "Day" : fraction < 0.64 ? "Dusk" : "Night";
  return { fraction, sun, label };
}

// packages/shared/src/creatures.ts
var traits = {
  bat: { hp: 22, damage: 7, speed: 95, reach: 1.15, delay: 22 },
  skeleton: { hp: 34, damage: 11, speed: 55, reach: 5.1, delay: 38 },
  zombie: { hp: 53, damage: 15, speed: 46, reach: 1.02, delay: 25 },
  crawler: { hp: 47, damage: 17, speed: 102, reach: 1.2, delay: 21 }
};
function makeCreatures(habitats) {
  return habitats.map(({ x, y, kind }, id) => {
    const hp = traits[kind].hp + Math.max(0, y - 43);
    return {
      id,
      kind,
      x: (x + 0.5) * CELL,
      y: (y + 0.85) * CELL,
      homeX: (x + 0.5) * CELL,
      homeY: (y + 0.85) * CELL,
      hp,
      maxHP: hp,
      nextAttack: 0,
      goneUntil: 0,
      facing: 1,
      vy: 0
    };
  });
}
var point = (c) => ({ x: c.x, y: c.y - CELL * 0.45 });
function open(sim, x, y) {
  return !isRock(materialAt(sim.terrain, Math.floor(x / CELL), Math.floor(y / CELL)));
}
function sight(sim, from, to) {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 6);
  for (let i = 1; i <= steps; i++) {
    if (!open(sim, from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps)) return false;
  }
  return true;
}
function strikeCreature(sim, attack) {
  const targets = sim.creatures.filter((c) => c.hp > 0 && aimedAt(attack, point(c)) && sight(sim, attack.from, point(c)));
  targets.sort((a, b) => Math.hypot(a.x - attack.from.x, a.y - attack.from.y) - Math.hypot(b.x - attack.from.x, b.y - attack.from.y));
  for (const [index, target] of targets.slice(0, attack.weapon === "axe" ? 2 : 1).entries()) {
    hitCreature(sim, target, index === 0 ? attack.damage : Math.round(attack.damage * 0.6));
  }
  return targets.length > 0;
}
function hitCreature(sim, target, damage) {
  target.hp = Math.max(0, target.hp - damage);
  const x = Math.floor(target.x / CELL), y = Math.floor((target.y - 0.1) / CELL);
  sim.events.push({ type: "creatureHit", x, y });
  if (!target.hp) {
    target.goneUntil = sim.tick + STEP.hz * 100;
    sim.stocks.metal += 3 + Math.floor(y / 18);
    if (target.kind === "skeleton" || target.id % 4 === 0) {
      sim.engineer.armory.arrows = Math.min(80, sim.engineer.armory.arrows + 2 + Math.floor(y / 28));
    }
    sim.events.push({ type: "creatureDown", x, y });
  }
}
function advanceCreatures(sim, engineers, onHit) {
  const { sun } = daylight(sim.tick);
  const night = sun < 0.2;
  for (const c of sim.creatures) {
    if (!c.hp) {
      if (sim.tick >= c.goneUntil && engineers.every((e) => Math.hypot(e.x - c.homeX, e.y - c.homeY) > CELL * 12) && open(sim, c.homeX, c.homeY)) {
        Object.assign(c, { x: c.homeX, y: c.homeY, hp: c.maxHP, vy: 0 });
      }
      continue;
    }
    const close = engineers.filter((e) => e.hp > 0 && Math.hypot(e.x - c.x, e.y - c.y) <= CELL * (night ? 10 : 8));
    if (!close.length) continue;
    const def = traits[c.kind], center2 = point(c);
    const target = close.filter((e) => sight(sim, center2, { x: e.x, y: e.y - CELL * 0.7 })).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
    const withinLeash = Math.abs(c.x - c.homeX) < CELL * 10 && Math.abs(c.y - c.homeY) < CELL * 6;
    const goal = target && withinLeash ? { x: target.x, y: target.y - CELL * 0.5 } : { x: c.homeX + Math.sin(sim.tick / 21 + c.id) * CELL * 1.8, y: c.homeY };
    const dx = goal.x - c.x, dy = goal.y - c.y, distance2 = Math.hypot(dx, dy);
    if (Math.abs(dx) > 2) c.facing = dx < 0 ? -1 : 1;
    if (target && withinLeash && distance2 <= def.reach * CELL && sim.tick >= c.nextAttack) {
      c.nextAttack = sim.tick + def.delay - (night ? 4 : 0);
      const damage = def.damage + Math.max(0, Math.floor((c.homeY / CELL - 43) * 0.26)) + (night ? 3 : 0);
      onHit(target, guard(sim, target, damage, c.x), c.x);
      sim.events.push({
        type: "creatureAttack",
        x: Math.floor(c.x / CELL),
        y: Math.floor(center2.y / CELL),
        from: center2,
        to: { x: target.x, y: target.y - CELL * 0.6 }
      });
    }
    const stop = target && withinLeash ? Math.min(def.reach, c.kind === "skeleton" ? 3.1 : 0.65) * CELL : 4;
    if (distance2 > stop) {
      const step2 = Math.min(Math.abs(dx), def.speed * STEP.seconds) * c.facing;
      if (Math.abs(dx) > 2 && open(sim, c.x + step2 + c.facing * 7, c.y - 3) && open(sim, c.x + step2 + c.facing * 7, c.y - CELL * 0.75)) c.x += step2;
    }
    if (c.kind === "bat") {
      const step2 = Math.max(-4, Math.min(4, dy * 0.11));
      if (open(sim, c.x, c.y + step2 - 6) && open(sim, c.x, c.y + step2)) c.y += step2;
    } else {
      c.vy = Math.min(270, c.vy + 560 * STEP.seconds);
      const next = c.y + c.vy * STEP.seconds;
      if (open(sim, c.x, next)) c.y = next;
      else {
        c.y = Math.floor(next / CELL) * CELL - 0.1;
        c.vy = 0;
      }
    }
  }
}

// packages/shared/src/simulation.ts
var SUPPLY_ACTIONS = ["eat"];
var starterSupplies = () => ({ hunger: 100, food: 3, pantryAt: 0 });
var neutral = { move: 0, climb: 0, jump: false, tool: false, aim: null };
var atWorld = (value) => Math.floor(value / CELL);
var clamp = (n, low, high) => Math.max(low, Math.min(high, n));
var chest = (e) => ({ x: e.x, y: e.y - CELL * 0.68 });
var protectedPhase = (phase) => phase === "establish" || phase === "setup";
function accessible(sim, column) {
  const middle = sim.bounds.width / 2;
  if (column < 1 || column >= sim.bounds.width - 1) return false;
  return !protectedPhase(sim.phase) || (sim.team === 0 ? column < middle - 1 : column > middle);
}
function createSandbox(seed, ruleset = "sandbox") {
  const { terrain, sites, bounds, habitats } = generateTerrain(seed, ruleset);
  const buildings = [];
  function starter(kind, team, p) {
    const def = kind === "core" ? CORE : BLUEPRINTS[kind];
    buildings.push({
      ...p,
      id: buildings.length + 1,
      kind,
      team,
      w: def.w,
      h: def.h,
      hp: def.hp,
      readyAt: 0,
      powered: true,
      producedAt: 0,
      rotated: false
    });
  }
  for (const site of sites) {
    for (const ladder of site.ladders) starter("ladder", site.team, ladder);
    starter("core", site.team, site.core);
    starter("generator", site.team, site.generator);
  }
  const spawn = sites[0].spawn;
  const sim = {
    version: 1,
    seed,
    ruleset,
    phase: MODE_PRESETS[ruleset].phase,
    team: 0,
    bounds,
    tick: 0,
    terrain,
    buildings,
    engineer: {
      x: (spawn.x + 0.5) * CELL,
      y: spawn.y * CELL,
      vx: 0,
      vy: 0,
      hp: TUNING.playerHP,
      armory: newArmory(),
      supplies: starterSupplies(),
      fallDistance: 0,
      gear: { drill: 0, blaster: 0, suit: 0 },
      facing: 1,
      aim: { x: 1, y: 0 },
      grounded: false,
      climbing: false,
      drilling: false
    },
    stocks: { ...MODE_PRESETS[ruleset].stocks, ...DEEP_STOCKS },
    power: { capacity: 0, demand: 0, used: 0 },
    nextBuildingId: buildings.length + 1,
    stats: { ...DEEP_STOCKS, mined: 0, ore: 0, crystal: 0, buildings: 0, meters: 0, refined: 0 },
    events: [],
    caveIns: [],
    creatures: makeCreatures(habitats),
    towns: sites.map((site) => site.town)
  };
  reveal(sim);
  updatePower(sim);
  return sim;
}
function overlaps(b, x, y, w, h) {
  return x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y;
}
function buildingAt(sim, x, y) {
  return sim.buildings.find((b) => b.hp > 0 && overlaps(b, x, y, 1, 1));
}
function footprint(blueprint, rotated) {
  const { w, h } = BLUEPRINTS[blueprint];
  return blueprint === "support" && rotated ? { w: h, h: w } : { w, h };
}
function checkPlacement(sim, command) {
  const { blueprint, x, y, rotated } = command;
  if (!Object.hasOwn(BLUEPRINTS, blueprint) || blueprint === "rope") return "blueprint";
  if (blueprint === "bridge" && sim.engineer.gear.drill < 1) return "locked";
  const { w, h } = footprint(blueprint, rotated);
  if (x < 1 || x + w >= sim.bounds.width || y + h >= sim.bounds.height || !inside(x, y)) return "bounds";
  if (!accessible(sim, x) || !accessible(sim, x + w - 1)) return "protected";
  if (sim.ruleset !== "sandbox" && x < sim.bounds.width / 2 + 2 && x + w > sim.bounds.width / 2 - 2 && y < 22 && y + h > 18) return "reserved";
  const origin = chest(sim.engineer);
  const dx = origin.x - clamp(origin.x, x * CELL, (x + w) * CELL);
  const dy = origin.y - clamp(origin.y, y * CELL, (y + h) * CELL);
  if (Math.hypot(dx, dy) > TUNING.buildReach) return "range";
  for (let cy = y; cy < y + h; cy++) {
    for (let cx = x; cx < x + w; cx++) {
      const kind = materialAt(sim.terrain, cx, cy);
      if (isRock(kind) || kind === 13 /* Water */ && blueprint !== "ladder" && blueprint !== "bridge") return "solid";
    }
  }
  if (sim.buildings.some((b) => b.hp > 0 && overlaps(b, x, y, w, h))) return "occupied";
  const e = sim.engineer;
  if (blueprint !== "ladder" && x * CELL < e.x + TUNING.playerWidth / 2 && (x + w) * CELL > e.x - TUNING.playerWidth / 2 && y * CELL < e.y && (y + h) * CELL > e.y - TUNING.playerHeight) return "occupied";
  if (blueprint === "bridge") {
    const anchored = (col) => isRock(materialAt(sim.terrain, col, y)) || sim.buildings.some((b) => b.team === sim.team && b.hp > 0 && b.readyAt <= sim.tick && (b.kind === "bridge" || b.kind === "support") && overlaps(b, col, y, 1, 1));
    if (!anchored(x - 1) && !anchored(x + w) && !isRock(materialAt(sim.terrain, x, y + 1))) return "foundation";
  } else if (blueprint !== "ladder") {
    for (let col = x; col < x + w; col++) {
      const below = buildingAt(sim, col, y + h);
      const supported = below?.kind === "support" && below.team === sim.team && below.readyAt <= sim.tick;
      if (!isRock(materialAt(sim.terrain, col, y + h)) && !supported) return "foundation";
    }
  }
  if (sim.stocks.metal < BLUEPRINTS[blueprint].metal || blueprint === "lab" && sim.stocks.crystal < 20) return "resources";
  if (sim.stats.buildings >= TUNING.buildLimit) return "limit";
  return null;
}
function place(sim, command) {
  const error = checkPlacement(sim, command);
  if (error) return { ok: false, error };
  const def = BLUEPRINTS[command.blueprint];
  const b = {
    ...footprint(command.blueprint, command.rotated),
    kind: command.blueprint,
    team: sim.team,
    id: sim.nextBuildingId++,
    x: command.x,
    y: command.y,
    rotated: command.rotated,
    hp: def.hp,
    readyAt: sim.tick + Math.ceil(def.seconds * STEP.hz * TUNING.buildTime),
    powered: false,
    producedAt: 0
  };
  sim.stocks.metal -= def.metal;
  if (command.blueprint === "lab") sim.stocks.crystal -= 20;
  sim.buildings.push(b);
  sim.stats.buildings++;
  sim.events.push({ type: "build", x: b.x, y: b.y, id: b.id });
  updatePower(sim);
  return { ok: true, building: b };
}
function deployGrapple(sim) {
  const reject2 = (error) => ({ ok: false, error });
  const e = sim.engineer, def = BLUEPRINTS.rope;
  if (e.hp <= 0 || e.gear.drill < 2) return reject2("Requires the Cobalt drill.");
  if (sim.stocks.metal < def.metal) return reject2("A grappling rope costs 10 metal.");
  if (sim.stats.buildings >= TUNING.buildLimit) return reject2("Outpost structure limit reached.");
  const x = atWorld(e.x), bottom = atWorld(e.y - 0.1);
  if (!accessible(sim, x)) return reject2("Protected during the truce.");
  for (let y = bottom; y >= Math.max(0, bottom - 9); y--) {
    const kind = materialAt(sim.terrain, x, y);
    if (isRock(kind)) {
      if (bottom - y < 2 || kind === 14 /* Unstable */) break;
      const b = {
        id: sim.nextBuildingId++,
        kind: "rope",
        team: sim.team,
        x,
        y: y + 1,
        w: 1,
        h: bottom - y,
        hp: def.hp,
        readyAt: sim.tick,
        powered: true,
        producedAt: 0,
        rotated: false
      };
      sim.stocks.metal -= def.metal;
      sim.stats.buildings++;
      sim.buildings.push(b);
      sim.events.push({ type: "grapple", x, y: y + 1 });
      return { ok: true };
    }
    if (sim.buildings.some((b) => b.hp > 0 && ["rope", "ladder", "gate", "bridge"].includes(b.kind) && overlaps(b, x, y, 1, 1))) {
      return reject2("This column is obstructed. Try from another spot.");
    }
  }
  return reject2("Stand below firm overhead rock within nine tiles.");
}
function useSupply(sim, action) {
  const reject2 = (error) => ({ ok: false, error });
  const e = sim.engineer, supply = e.supplies;
  if (!e.hp) return reject2("Wait to respawn.");
  if (action === "eat") {
    if (!supply.food) return reject2("Find glowcaps or visit your outpost for a ration.");
    if (supply.hunger === 100) return reject2("Hunger is already full.");
    supply.food--;
    supply.hunger = Math.min(100, supply.hunger + 36);
  } else return reject2("Supply action unavailable.");
  return { ok: true };
}
function resetEngineer(e, spawn) {
  Object.assign(e, spawn, { vx: 0, vy: 0, hp: TUNING.playerHP, fallDistance: 0, climbing: false, drilling: false });
  e.supplies.hunger = Math.max(50, e.supplies.hunger);
  clearWeaponInput(e.armory);
}
function upgradeGear(sim, command) {
  const reject2 = (error) => ({ ok: false, error });
  if (!Object.hasOwn(GEAR, command.slot) || sim.engineer.hp <= 0) return reject2("Upgrade unavailable.");
  const level = sim.engineer.gear[command.slot];
  const recipe = GEAR[command.slot].recipes[level];
  if (command.level !== level + 1 || !recipe) return reject2("Select the next equipment grade.");
  if (command.slot === "blaster") return reject2("Press I to upgrade weapons in the armory.");
  const cost = Object.entries(recipe);
  if (cost.some(([stock, amount]) => sim.stocks[stock] < amount)) return reject2("Gather the materials listed for this upgrade.");
  for (const [stock, amount] of cost) sim.stocks[stock] -= amount;
  sim.engineer.gear[command.slot]++;
  return { ok: true };
}
function drillGrade(material, row = 0) {
  if (material === 16 /* Sunstone */) return 2;
  if (material === 17 /* StarOpal */) return 3;
  if (material === 14 /* Unstable */) return STRATA.filter((band) => row >= band.row).length;
  return STRATA.findIndex((stratum) => stratum.stone === material || stratum.ore === material) + 1;
}
function rayTile(terrain, from, dx, dy, range) {
  const length = Math.hypot(dx, dy);
  if (length === 0 || !Number.isFinite(length)) return null;
  dx /= length;
  dy /= length;
  let x = atWorld(from.x), y = atWorld(from.y);
  const sx = Math.sign(dx), sy = Math.sign(dy);
  const strideX = dx ? CELL / Math.abs(dx) : Infinity;
  const strideY = dy ? CELL / Math.abs(dy) : Infinity;
  let tx = dx ? ((x + Number(sx > 0)) * CELL - from.x) / dx : Infinity;
  let ty = dy ? ((y + Number(sy > 0)) * CELL - from.y) / dy : Infinity;
  while (Math.min(tx, ty) <= range) {
    if (Math.abs(tx - ty) < 1e-8) {
      if (isRock(materialAt(terrain, x + sx, y)) || isRock(materialAt(terrain, x, y + sy))) return null;
      x += sx;
      y += sy;
      tx += strideX;
      ty += strideY;
    } else if (tx < ty) {
      x += sx;
      tx += strideX;
    } else {
      y += sy;
      ty += strideY;
    }
    if (isRock(materialAt(terrain, x, y))) return inside(x, y) ? { x, y } : null;
  }
  return null;
}
function drillTarget(sim, direction = null, picked) {
  const from = chest(sim.engineer);
  if (picked) return visibleDrillFace(sim, from, picked) ? picked : null;
  if (direction?.x || direction?.y) {
    const target = rayTile(sim.terrain, from, direction.x, direction.y, TUNING.drillReach);
    return target && visibleDrillFace(sim, from, target) ? target : null;
  }
  const col = atWorld(from.x), row = atWorld(from.y);
  let best = null, bestDistance = Infinity;
  for (const tile of reachableDrillTiles(sim, from)) {
    const forward = (tile.x - col) * sim.engineer.facing;
    const up = row - tile.y;
    if (forward <= 0 || up < 0 || up > forward) continue;
    const dx = from.x - clamp(from.x, tile.x * CELL, (tile.x + 1) * CELL);
    const dy = from.y - clamp(from.y, tile.y * CELL, (tile.y + 1) * CELL);
    const distance2 = dx * dx + dy * dy;
    if (distance2 < bestDistance || distance2 === bestDistance && tile.y > best.y) {
      bestDistance = distance2;
      best = tile;
    }
  }
  return best;
}
function resolveDrillTarget(sim, picked, aim = null) {
  return (picked && drillTarget(sim, null, picked)) ?? drillTarget(sim, aim);
}
function visibleDrillFace(sim, from, tile) {
  const { x, y } = tile;
  if (!inside(x, y) || !accessible(sim, x)) return false;
  const material = materialAt(sim.terrain, x, y);
  if (!isRock(material) || material === 6 /* Bedrock */) return false;
  for (const [nx, ny] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (isRock(materialAt(sim.terrain, x + nx, y + ny))) continue;
    const fx = (x + 0.5 + nx * 0.5) * CELL, fy = (y + 0.5 + ny * 0.5) * CELL;
    if ((from.x - fx) * nx + (from.y - fy) * ny < 0) continue;
    const along = nx ? from.y - fy : from.x - fx;
    const normal = nx ? fx - from.x : fy - from.y;
    if (Math.abs(normal) > TUNING.drillReach) continue;
    const span = Math.sqrt(TUNING.drillReach ** 2 - normal ** 2);
    const low = Math.max(-CELL / 2 + 1e-3, along - span);
    const high = Math.min(CELL / 2 - 1e-3, along + span);
    if (low > high) continue;
    const hitsFace = (offset) => {
      const dx = fx + offset * ny - from.x, dy = fy + offset * nx - from.y;
      const hit = rayTile(sim.terrain, from, dx, dy, Math.hypot(dx, dy) + 1e-4);
      return hit?.x === x && hit.y === y;
    };
    if (hitsFace(clamp(along, low, high)) || hitsFace((low + high) / 2)) return true;
    if (low === high || normal === 0) continue;
    const edges = [low, high];
    const baseAcross = nx ? from.x : from.y, baseAlong = nx ? from.y : from.x;
    const endAlong = baseAlong - along;
    for (let i = Math.ceil(Math.min(baseAcross, baseAcross + normal) / CELL); i * CELL < Math.max(baseAcross, baseAcross + normal); i++) {
      const factor = (i * CELL - baseAcross) / normal;
      if (factor <= 0 || factor >= 1) continue;
      for (let j = Math.ceil(Math.min(baseAlong, endAlong + low) / CELL); j * CELL <= Math.max(baseAlong, endAlong + high); j++) {
        const offset = along + (j * CELL - baseAlong) / factor;
        if (offset > low && offset < high) edges.push(offset);
      }
    }
    edges.sort((a, b) => a - b);
    if (edges.some((edge, i) => i > 0 && hitsFace((edges[i - 1] + edge) / 2))) return true;
  }
  return false;
}
function reachableDrillTiles(sim, from) {
  const reach = TUNING.drillReach, choices = [];
  for (let y = atWorld(from.y - reach); y <= atWorld(from.y + reach); y++) {
    for (let x = atWorld(from.x - reach); x <= atWorld(from.x + reach); x++) {
      if (visibleDrillFace(sim, from, { x, y })) choices.push({ x, y });
    }
  }
  return choices;
}
function mine(sim, picked) {
  if (!picked || !drillTarget(sim, null, picked)) return false;
  const { x, y } = picked;
  const i = indexOf(x, y);
  const material = materialAt(sim.terrain, x, y);
  if (drillGrade(material, y) > sim.engineer.gear.drill) return false;
  const def = MATERIALS[material];
  sim.terrain.hp[i] = Math.max(0, sim.terrain.hp[i] - TUNING.drillDamage[sim.engineer.gear.drill]);
  if (sim.tick % 3 === 0 || !sim.terrain.hp[i]) touchTerrain(sim.terrain, x, y);
  if (sim.terrain.hp[i] > 0) {
    if (sim.tick % 4 === 0) sim.events.push({ type: "chip", x, y, material });
    return true;
  }
  sim.terrain.material[i] = 0 /* Empty */;
  sim.buildings = sim.buildings.filter((b) => b.kind !== "rope" || b.x !== x || b.y !== y + 1);
  if (material === 14 /* Unstable */) sim.caveIns = sim.caveIns.filter((cave) => cave.x !== x || cave.y !== y || cave.fallY !== null);
  sim.stocks[def.stock] += def.yield;
  sim.stats[def.stock] += def.yield;
  sim.stats.mined++;
  sim.events.push({ type: "cleared", x, y, material, yield: def.yield });
  return true;
}
function collides(sim, x, y) {
  const left = atWorld(x - TUNING.playerWidth / 2 + 0.02);
  const right = atWorld(x + TUNING.playerWidth / 2 - 0.02);
  const top = atWorld(y - TUNING.playerHeight + 0.02);
  const bottom = atWorld(y - 0.02);
  for (let cx = left; cx <= right; cx++) {
    for (let cy = top; cy <= bottom; cy++) {
      if (!accessible(sim, cx) || isRock(materialAt(sim.terrain, cx, cy)) || sim.buildings.some((b) => b.kind === "gate" && b.team !== sim.team && b.powered && b.hp > 0 && overlaps(b, cx, cy, 1, 1))) return true;
    }
  }
  return false;
}
function bridgeBelow(sim, x, fromY, toY) {
  return sim.buildings.find((b) => b.kind === "bridge" && b.hp > 0 && b.readyAt <= sim.tick && b.x * CELL < x + TUNING.playerWidth / 2 && (b.x + b.w) * CELL > x - TUNING.playerWidth / 2 && b.y * CELL >= fromY - 0.02 && b.y * CELL <= toY);
}
function moveAxis(sim, axis, delta, drop = false) {
  const e = sim.engineer;
  const steps = Math.max(1, Math.ceil(Math.abs(delta) / 2));
  const increment = delta / steps;
  for (let i = 0; i < steps; i++) {
    const x = e.x + (axis === "x" ? increment : 0);
    const y = e.y + (axis === "y" ? increment : 0);
    const deck = axis === "y" && increment > 0 && !drop ? bridgeBelow(sim, x, e.y, y) : void 0;
    if (deck && !collides(sim, x, deck.y * CELL)) {
      e.y = deck.y * CELL;
      return false;
    }
    if (collides(sim, x, y)) return false;
    e[axis] += increment;
  }
  return true;
}
function move(sim, input) {
  const e = sim.engineer;
  const wasClimbing = e.climbing;
  const grabbing = !input.move && !input.jump && (input.climb !== 0 || e.climbing);
  const ladder = grabbing ? sim.buildings.filter((b) => (b.kind === "ladder" || b.kind === "rope") && b.hp > 0 && accessible(sim, b.x) && e.y >= b.y * CELL - 2 && e.y - TUNING.playerHeight < (b.y + b.h) * CELL && Math.abs(e.x - (b.x + 0.5) * CELL) <= CELL * 0.82).sort((a, b) => Math.abs(e.x - (a.x + 0.5) * CELL) - Math.abs(e.x - (b.x + 0.5) * CELL))[0] : void 0;
  if (ladder) moveAxis(sim, "x", clamp((ladder.x + 0.5) * CELL - e.x, -7, 7));
  e.climbing = !!ladder && Math.abs(e.x - (ladder.x + 0.5) * CELL) <= 6;
  const swimming = materialAt(sim.terrain, atWorld(e.x), atWorld(e.y - CELL * 0.45)) === 13 /* Water */;
  e.vx += (input.move * TUNING.move * (swimming ? 0.62 : 1) - e.vx) * (input.move ? 0.62 : 0.76);
  if (Math.abs(e.vx) < 0.06) e.vx = 0;
  if (input.aim) e.aim = input.aim;
  else if (input.move) e.aim = { x: input.move, y: 0 };
  else if (input.climb && !ladder) e.aim = { x: 0, y: input.climb };
  if (e.aim.x) e.facing = e.aim.x > 0 ? 1 : -1;
  if (input.jump && (e.grounded || wasClimbing)) e.vy = -TUNING.jump;
  if (e.climbing) e.vy = input.climb * TUNING.climb;
  else if (swimming) {
    const float = input.climb * CELL * 3.1;
    e.vy += ((input.jump ? -CELL * 6 : float || CELL * 0.35) - e.vy) * 0.48;
  } else e.vy = Math.min(CELL * 18, e.vy + TUNING.gravity * STEP.seconds);
  const start = e.x;
  if (!moveAxis(sim, "x", e.vx * STEP.seconds)) e.vx = 0;
  sim.stats.meters += Math.abs(e.x - start) / CELL;
  const fy = e.y, falling = e.vy > 0;
  const dropping = e.climbing && input.climb > 0;
  const stopped = !moveAxis(sim, "y", e.vy * STEP.seconds, dropping);
  const wetFeet = materialAt(sim.terrain, atWorld(e.x), atWorld(e.y - 0.1)) === 13 /* Water */;
  e.grounded = !e.climbing && e.vy >= 0 && (collides(sim, e.x, e.y + 2) || !!bridgeBelow(sim, e.x, e.y, e.y + 2));
  if (falling && !e.climbing && !swimming && !wetFeet) {
    e.fallDistance += Math.max(0, e.y - fy);
    if (stopped) {
      const damage = Math.min(75, Math.max(0, Math.floor((e.fallDistance / CELL - 4) * 7)));
      if (damage) {
        e.hp = Math.max(0, e.hp - damage);
        sim.events.push({ type: "fall", x: atWorld(e.x), y: atWorld(e.y - 0.1) });
      }
    }
  }
  if (!falling || stopped || e.climbing || swimming || wetFeet) e.fallDistance = 0;
  if (stopped) e.vy = 0;
}
function reveal(sim) {
  const location = chest(sim.engineer);
  const { terrain } = sim;
  surveyTerrain(terrain, terrain.visible, terrain.explored, [{ x: atWorld(location.x), y: atWorld(location.y), radius: 12 }]);
  terrain.explorationRevision++;
}
function updatePower(sim) {
  let capacity = 0, demand = 0, used = 0;
  const own = sim.buildings.filter((b) => b.team === sim.team && b.hp > 0);
  for (const b of own) {
    const power = b.kind === "core" ? CORE.power : BLUEPRINTS[b.kind].power;
    b.powered = b.readyAt <= sim.tick;
    if (b.powered && power > 0) capacity += power;
  }
  const priority = ["gate", "turret", "workshop", "smelter", "lab", "depot"];
  for (const type of priority) for (const b of own) {
    if (b.kind === "core" || b.kind !== type || !b.powered) continue;
    const draw = -BLUEPRINTS[b.kind].power;
    demand += draw;
    if (used + draw <= capacity) used += draw;
    else b.powered = false;
  }
  sim.power = { capacity, demand, used };
}
function economy(sim) {
  if (sim.tick % STEP.hz === 0 || sim.buildings.some((b) => b.readyAt === sim.tick)) updatePower(sim);
  const recipe = TUNING.smelt;
  for (const machine of sim.buildings) {
    if (machine.team !== sim.team || machine.kind !== "smelter") continue;
    if (!machine.powered || machine.hp <= 0 || sim.stocks.ore < recipe.ore) {
      machine.producedAt = 0;
      continue;
    }
    machine.producedAt++;
    if (machine.producedAt < recipe.ticks) continue;
    machine.producedAt = 0;
    sim.stocks.ore -= recipe.ore;
    sim.stocks.metal += recipe.metal;
    sim.stats.refined += recipe.metal;
    sim.events.push({ type: "refined", x: machine.x + 1, y: machine.y });
  }
}
function braced(sim, x, y) {
  return sim.buildings.some((b) => b.kind === "support" && b.readyAt <= sim.tick && b.hp > 0 && Math.abs(x - (b.x + (b.w - 1) / 2)) <= 1 && b.y > y && b.y <= y + 3);
}
function advanceCaveIns(sim, engineers, onHit) {
  const { terrain } = sim;
  for (const e of engineers) {
    if (e.hp <= 0 || atWorld(e.y) < STRATA[0].row) continue;
    const x = atWorld(e.x), head = atWorld(e.y - TUNING.playerHeight);
    for (let y = head - 1; y >= Math.max(STRATA[0].row, head - 5); y--) {
      const kind = materialAt(terrain, x, y);
      if (kind === 14 /* Unstable */ && !braced(sim, x, y) && !sim.caveIns.some((cave) => cave.x === x && cave.y === y)) {
        sim.caveIns.push({ x, y, warningUntil: sim.tick + Math.round(1.35 * STEP.hz), fallY: null, speed: 0 });
        sim.events.push({ type: "caveWarning", x, y });
      }
      if (isRock(kind)) break;
    }
  }
  sim.caveIns = sim.caveIns.filter((cave) => {
    const { x, y } = cave;
    if (cave.fallY === null) {
      if (materialAt(terrain, x, y) !== 14 /* Unstable */ || braced(sim, x, y)) return false;
      if (sim.tick < cave.warningUntil) return true;
      const index = indexOf(x, y);
      terrain.material[index] = 0 /* Empty */;
      terrain.hp[index] = 0;
      touchTerrain(terrain, x, y);
      cave.fallY = (y + 0.5) * CELL;
    }
    cave.speed = Math.min(CELL * 25, cave.speed + CELL * 32 * STEP.seconds);
    const start = cave.fallY;
    const end = start + cave.speed * STEP.seconds;
    for (let row = atWorld(start); row <= atWorld(end); row++) {
      const material = materialAt(terrain, x, row);
      if (material === 13 /* Water */) {
        sim.events.push({ type: "caveSplash", x, y: row });
        return false;
      }
      const struck = engineers.filter((e) => e.hp > 0 && Math.abs(e.x - (x + 0.5) * CELL) < CELL * 0.63 && e.y > Math.max(start, row * CELL) && e.y - TUNING.playerHeight < Math.min(end, (row + 1) * CELL));
      if (struck.length || isRock(material) || buildingAt(sim, x, row)?.kind === "gate") {
        for (const e of struck) onHit(e);
        const landing = row - 1;
        if (!struck.length && materialAt(terrain, x, landing) === 0 /* Empty */ && !buildingAt(sim, x, landing) && !engineers.some((e) => e.hp > 0 && Math.abs(e.x - (x + 0.5) * CELL) < CELL * 0.84 && atWorld(e.y - 0.1) >= landing && atWorld(e.y - TUNING.playerHeight) <= landing)) {
          const index = indexOf(x, landing);
          terrain.material[index] = 15 /* Rubble */;
          terrain.hp[index] = MATERIALS[15 /* Rubble */].hp;
          touchTerrain(terrain, x, landing);
        }
        sim.events.push({ type: "caveImpact", x, y: struck.length ? row : landing });
        return false;
      }
    }
    cave.fallY = end;
    return true;
  });
}
function useWeapon(sim, input, otherwise) {
  const e = sim.engineer, arms = e.armory, tick = sim.tick;
  if (input.toolKind !== "blaster" || !e.hp) {
    clearWeaponInput(arms);
    return;
  }
  const active = arms.active;
  const recovery = active !== null && arms.nextAttack - tick > WEAPONS[active].delay - 3;
  arms.blocking = !!input.guard && hasShield(arms) && !recovery && arms.axeReadyAt === null;
  let charge = 1;
  if (active === "bow") {
    if (input.tool) {
      if (arms.drawStartedAt === null && readyAttack(e, tick, false)) arms.drawStartedAt = tick;
      return;
    }
    const start = arms.drawStartedAt;
    arms.drawStartedAt = null;
    if (!input.release || start === null || tick - start < 2) return;
    charge = Math.min(1, (tick - start) / BOW_DRAW_TICKS);
  } else if (active === "axe") {
    if (arms.axeReadyAt === null) {
      if (input.tool && readyAttack(e, tick, false)) {
        arms.axeReadyAt = tick + AXE_WINDUP_TICKS;
        arms.blocking = false;
      }
      return;
    }
    if (tick < arms.axeReadyAt) return;
    arms.axeReadyAt = null;
  } else if (!input.tool) return;
  const attack = readyAttack(e, tick, false, charge);
  if (!attack) return;
  if (!strikeCreature(sim, attack)) otherwise?.(attack);
  spendAttack(sim, attack);
}
function driveEngineer(sim, input, picked) {
  move(sim, input);
  const e = sim.engineer, supply = e.supplies;
  if (sim.tick % (5 * STEP.hz) === 0) {
    supply.hunger = Math.max(0, supply.hunger - 1);
    if (supply.hunger === 0) e.hp = Math.max(0, e.hp - 2);
    const base = sim.buildings.find((b) => b.kind === "core" && b.team === sim.team && b.hp > 0);
    if (base && supply.food < 3 && supply.pantryAt <= sim.tick && Math.hypot((base.x + base.w / 2) * CELL - e.x, (base.y + base.h) * CELL - e.y) <= CELL * 3) {
      supply.food++;
      supply.pantryAt = sim.tick + STEP.hz * 50;
    }
  }
  const column = atWorld(e.x), feet = atWorld(e.y - 0.1);
  if (supply.food < 8 && materialAt(sim.terrain, column, feet) === 18 /* Fungus */) {
    sim.terrain.material[indexOf(column, feet)] = 0 /* Empty */;
    touchTerrain(sim.terrain, column, feet);
    supply.food++;
    sim.events.push({ type: "forage", x: column, y: feet });
  }
  const strike = input.tool ? readyAttack(e, sim.tick, true) : null;
  const struck = strike && strikeCreature(sim, strike);
  if (strike && struck) spendAttack(sim, strike);
  const target = input.tool && e.hp > 0 && !struck ? resolveDrillTarget(sim, picked, input.aim) : null;
  sim.engineer.drilling = mine(sim, target);
  if (sim.ruleset === "sandbox" && sim.tick % 4 === 0) reveal(sim);
}

// packages/shared/src/battle.ts
var units = {
  worker: { cost: 45, hp: 65, damage: 0, cooldown: 0, time: 7, speed: 70 },
  scout: { cost: 65, hp: 80, damage: 8, cooldown: 10, time: 8, speed: 116 },
  guard: { cost: 90, hp: 140, damage: 15, cooldown: 12, time: 10, speed: 86 },
  breaker: { cost: 150, hp: 220, damage: 25, cooldown: 20, time: 13, speed: 60 }
};
var upgrades = {
  industrial: { metal: 80, crystal: 12, time: 18 },
  defense: { metal: 75, crystal: 10, time: 20 },
  recon: { metal: 60, crystal: 12, time: 15 },
  siege: { metal: 110, crystal: 25, time: 28 }
};
var teams = [0, 1];
var center = (tile) => ({ x: (tile.x + 0.5) * CELL, y: (tile.y + 0.5) * CELL });
var pointTile = (p) => ({ x: Math.floor(p.x / CELL), y: Math.floor(p.y / CELL) });
var natural = (item, list) => list.includes(item);
var ambient = new Uint8Array(WORLD.width * WORLD.height);
var combatTuning = {
  velocity: 620,
  shotRange: CELL * 8,
  respawn: 12 * STEP.hz,
  shield: 2 * STEP.hz,
  turretHit: 10,
  turretCooldown: 7,
  unitHardCap: 16,
  pulseCap: 160,
  relayRadius: CELL * 6
};
function syncSide(match, team) {
  const s = match.sides[team], w = match.world;
  w.team = team;
  w.engineer = s.engineer;
  w.stocks = s.stocks;
  w.stats = s.stats;
  w.power = s.power;
}
function addBuilding(match, kind, team, x, y) {
  const w = match.world;
  const def = kind === "core" ? CORE : BLUEPRINTS[kind];
  const b = {
    id: w.nextBuildingId++,
    kind,
    team,
    x,
    y,
    w: def.w,
    h: def.h,
    hp: def.hp,
    readyAt: 0,
    powered: true,
    producedAt: 0,
    rotated: false
  };
  w.buildings.push(b);
  return b;
}
function spawnUnit(match, team, kind, x, y) {
  match.bots.push({
    id: match.nextId++,
    team,
    kind,
    x,
    y,
    vy: 0,
    hp: units[kind].hp,
    cooldown: 0,
    order: kind === "worker" ? "hold" : "defend",
    target: { x, y }
  });
}
function createBattle(seed, mode, difficulty = 5, cpu = [false, true]) {
  const world = createSandbox(seed, mode), preset = MODE_PRESETS[mode];
  const getSide = (team) => {
    const core2 = world.buildings.find((b) => b.kind === "core" && b.team === team);
    const x = team === 0 ? world.engineer.x : world.bounds.width * CELL - world.engineer.x;
    const spawn = { x, y: world.engineer.y };
    return {
      core: core2.id,
      spawn,
      engineer: {
        ...world.engineer,
        ...spawn,
        team,
        facing: team ? -1 : 1,
        gear: { ...world.engineer.gear },
        armory: newArmory(),
        supplies: { ...world.engineer.supplies },
        aim: { x: team ? -1 : 1, y: 0 },
        respawnAt: 0,
        shieldUntil: 0,
        repairDebt: 0
      },
      stocks: { ...preset.stocks, ...DEEP_STOCKS },
      stats: { ...world.stats },
      power: { ...world.power },
      seen: ambient.slice(),
      visible: ambient.slice(),
      tech: [],
      repairs: 0,
      damage: 0,
      produced: 0
    };
  };
  const match = {
    world,
    preset,
    sides: [getSide(0), getSide(1)],
    bots: [],
    pulses: [],
    jobs: [],
    nextId: 1,
    relay: { x: world.bounds.width * CELL / 2, y: CELL * 20.5 },
    scores: [0, 0],
    controller: null,
    result: null,
    difficulty: Math.max(1, Math.min(10, difficulty)),
    cpu,
    turretReady: /* @__PURE__ */ new Map(),
    gates: [/* @__PURE__ */ new Set(), /* @__PURE__ */ new Set()]
  };
  for (const team of teams) {
    const side = match.sides[team];
    const sign = team === 0 ? 1 : -1;
    if (mode === "blitz") {
      for (const [kind, x] of [["smelter", 34], ["workshop", 40], ["depot", 45], ["gate", 54], ["turret", 60], ["turret", 67]]) {
        addBuilding(match, kind, team, team === 0 ? x : world.bounds.width - x - BLUEPRINTS[kind].w, 20);
      }
      for (const tile of [32, 40, 46]) spawnUnit(match, team, "worker", (team ? 160 - tile : tile) * CELL, side.spawn.y);
      for (const tile of [57, 64]) spawnUnit(match, team, "guard", (team ? 160 - tile : tile) * CELL, side.spawn.y);
    } else {
      spawnUnit(match, team, "worker", side.spawn.x + sign * CELL, side.spawn.y);
    }
    syncSide(match, team);
    updatePower(world);
    side.power = world.power;
  }
  rebuildGates(match);
  updateVision(match);
  prepareView(match, 0);
  return match;
}
function advanceTraining(match) {
  const exercise = match.training;
  if (!exercise) return;
  const side = match.sides[0], w = match.world;
  const machine = w.buildings.find((b) => b.id === exercise.smelter);
  switch (exercise.lesson) {
    case "move":
      if (side.stats.meters >= 3) exercise.lesson = "mine";
      break;
    case "mine":
      if (side.stats.ore >= 16) exercise.lesson = "refine";
      break;
    case "refine":
      if (side.stats.refined > 0) exercise.lesson = "upgrade";
      break;
    case "upgrade":
      if (side.engineer.gear.drill >= 1) exercise.lesson = "cobalt";
      break;
    case "cobalt":
      if (side.stats.cobalt > 0) exercise.lesson = "build";
      break;
    case "build":
      if (w.buildings.some((b) => b.team === 0 && b.kind === "workshop" && b.powered)) exercise.lesson = "automate";
      break;
    case "automate":
      if (side.produced > 0) {
        machine.hp -= 30;
        exercise.lesson = "repair";
      }
      break;
    case "repair":
      if (machine.hp >= BLUEPRINTS.smelter.hp) {
        w.phase = "warfare";
        exercise.lesson = "fight";
      }
      break;
    case "fight":
      if (!match.bots.some((b) => b.id === exercise.dummy && b.hp > 0)) exercise.lesson = "complete";
      break;
  }
}
function core(match, side) {
  return match.world.buildings.find((b) => b.id === match.sides[side].core);
}
function buildingCenter(b) {
  return { x: (b.x + b.w / 2) * CELL, y: (b.y + b.h / 2) * CELL };
}
function actorCenter(a) {
  return { x: a.x, y: a.y - CELL * 0.7 };
}
function botCenter(b) {
  return { x: b.x, y: b.y - CELL * 0.48 };
}
var distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
var validTile = (p) => inside(p.x, p.y);
var knows = (match, team, p) => {
  const tile = pointTile(p);
  return validTile(tile) && Boolean(match.sides[team].visible[indexOf(tile.x, tile.y)]);
};
function rebuildGates(match) {
  match.gates[0].clear();
  match.gates[1].clear();
  for (const b of match.world.buildings) {
    if (b.kind !== "gate" || b.hp <= 0 || !b.powered) continue;
    for (let y = b.y; y < b.y + b.h; y++) {
      for (let x = b.x; x < b.x + b.w; x++) match.gates[1 - b.team].add(indexOf(x, y));
    }
  }
}
function blocked(match, team, p) {
  const tile = pointTile(p);
  const mid = match.world.bounds.width / 2;
  if (protectedPhase(match.world.phase) && (team === 0 ? tile.x >= mid - 1 : tile.x <= mid)) return true;
  return isRock(materialAt(match.world.terrain, tile.x, tile.y)) || match.gates[team].has(indexOf(tile.x, tile.y));
}
function line(match, team, from, to, skipEnd = false) {
  const count = Math.ceil(distance(from, to) / (CELL * 0.33));
  const until = skipEnd ? count - 1 : count;
  for (let i = 1; i <= until; i++) {
    const factor = i / count;
    if (blocked(match, team, { x: from.x + (to.x - from.x) * factor, y: from.y + (to.y - from.y) * factor })) return false;
  }
  return true;
}
function updateVision(match) {
  for (const team of teams) {
    const side = match.sides[team];
    const w = match.world;
    const scouts = match.bots.filter((b) => b.team === team && b.hp > 0 && b.kind === "scout");
    const centers = [
      { ...pointTile(buildingCenter(core(match, team))), radius: 8 },
      ...scouts.map((b) => ({ ...pointTile(botCenter(b)), radius: 12 }))
    ];
    if (side.engineer.hp > 0) centers.push({ ...pointTile(actorCenter(side.engineer)), radius: side.tech.includes("recon") ? 14 : 12 });
    const middle = w.bounds.width / 2;
    surveyTerrain(w.terrain, side.visible, side.seen, centers, (x) => !protectedPhase(w.phase) || (team === 0 ? x < middle - 1 : x > middle), (x, y) => match.gates[team].has(indexOf(x, y)));
  }
}
var unitCap = (match, team) => Math.min(combatTuning.unitHardCap, 4 + match.world.buildings.filter((b) => b.team === team && b.kind === "depot" && b.hp > 0 && b.readyAt <= match.world.tick).length * 4);
var deny = (error) => ({ ok: false, error });
var good = { ok: true };
function dispatchBattle(match, team, command) {
  if (match.result) return deny("Match is over.");
  const w = match.world, side = match.sides[team];
  syncSide(match, team);
  if (side.engineer.hp <= 0) return deny("Wait to respawn.");
  if (command.type === "upgrade") return upgradeGear(w, command);
  if (command.type === "supply") return useSupply(w, command.action);
  if (command.type === "grapple") return deployGrapple(w);
  if (command.type === "armory") return weaponAction(w, command);
  if (command.type === "trade") return trade(w, command.item);
  if (command.type === "place") return place(w, command);
  if (command.type === "order") {
    if (!natural(command.order, ["mine", "repair", "rally", "defend", "assault", "hold"]) || !validTile(command.target)) return deny("Invalid order.");
    if (!accessible(w, command.target.x)) return deny("Protected during truce.");
    const point3 = center(command.target);
    if (command.order !== "hold" && !knows(match, team, point3) && !side.seen[indexOf(command.target.x, command.target.y)]) return deny("Survey the target first.");
    const workersOnly = command.order === "mine" || command.order === "repair";
    for (const bot of match.bots) {
      if (bot.team === team && (command.order === "hold" || bot.kind === "worker" === workersOnly)) {
        bot.target = point3;
        bot.order = command.order;
      }
    }
    return good;
  }
  const building = w.buildings.find((b) => b.id === command.building && b.team === team && b.hp > 0);
  if (!building || distance(actorCenter(side.engineer), buildingCenter(building)) > CELL * 5) return deny("Use a nearby friendly facility.");
  if (command.type === "cancel") {
    if (building.readyAt <= w.tick || building.kind === "core") return deny("Only unfinished structures can be cancelled.");
    building.hp = 0;
    side.stocks.metal += Math.floor(BLUEPRINTS[building.kind].metal * 0.75);
    return good;
  }
  if (!building.powered || building.readyAt > w.tick) return deny("Facility needs construction and power.");
  if (match.jobs.some((job) => job.building === building.id)) return deny("Facility is busy.");
  if (command.type === "queue") {
    if (building.kind !== "workshop" || !Object.hasOwn(units, command.unit)) return deny("Choose a workshop and legal unit.");
    const def = units[command.unit];
    const reserved = match.jobs.filter((job) => job.team === team && job.type === "unit").length;
    if (match.bots.filter((b) => b.team === team && b.hp > 0).length + reserved >= unitCap(match, team)) return deny("Unit cap reached.");
    if (command.unit === "breaker" && (!side.tech.includes("siege") || side.stocks.crystal < 15)) return deny("Siege research and 15 crystal required.");
    if (side.stocks.metal < def.cost) return deny("Not enough metal.");
    side.stocks.metal -= def.cost;
    if (command.unit === "breaker") side.stocks.crystal -= 15;
    match.jobs.push({ team, building: building.id, type: "unit", item: command.unit, left: def.time * STEP.hz });
    return good;
  }
  if (command.type === "research") {
    if (building.kind !== "lab" || !Object.hasOwn(upgrades, command.tech) || side.tech.includes(command.tech)) return deny("Research unavailable.");
    const expense = upgrades[command.tech];
    if (side.stocks.metal < expense.metal || side.stocks.crystal < expense.crystal) return deny("Not enough metal or crystal.");
    side.stocks.metal -= expense.metal;
    side.stocks.crystal -= expense.crystal;
    match.jobs.push({ team, building: building.id, type: "research", item: command.tech, left: expense.time * STEP.hz });
    return good;
  }
  return deny("Unsupported order.");
}
function produce(match) {
  match.jobs = match.jobs.filter((job) => {
    const facility = match.world.buildings.find((b) => b.id === job.building && b.hp > 0);
    if (!facility) return false;
    if (!facility.powered) return true;
    if (job.left > 0) job.left--;
    if (job.left > 0) return true;
    if (job.type === "research") {
      match.sides[job.team].tech.push(job.item);
      return false;
    }
    const spawn = { x: (facility.x + facility.w / 2) * CELL, y: (facility.y + facility.h) * CELL };
    if (blocked(match, job.team, { x: spawn.x, y: spawn.y - CELL / 2 }) || match.bots.filter((b) => b.team === job.team && b.hp > 0).length >= unitCap(match, job.team)) return true;
    spawnUnit(match, job.team, job.item, spawn.x, spawn.y);
    match.sides[job.team].produced++;
    return false;
  });
}
function fire(match, team, source, direction, damage, reach = combatTuning.shotRange, speed = combatTuning.velocity) {
  const norm = Math.hypot(direction.x, direction.y);
  if (!norm || match.pulses.length >= combatTuning.pulseCap || protectedPhase(match.world.phase)) return;
  match.pulses.push({
    id: match.nextId++,
    team,
    x: source.x,
    y: source.y,
    vx: direction.x / norm * speed,
    vy: direction.y / norm * speed,
    damage,
    life: reach / speed
  });
}
function takeHit(match, pulse, target, amount = pulse.damage) {
  const damage = Math.min(target.hp, amount);
  target.hp -= damage;
  match.sides[pulse.team].damage += damage;
}
function advancePulses(match) {
  const w = match.world;
  match.pulses = match.pulses.filter((p) => {
    p.life -= STEP.seconds;
    if (p.life <= 0) return false;
    const enemy = 1 - p.team, rival = match.sides[enemy].engineer;
    for (let i = 0; i < 7; i++) {
      p.x += p.vx * STEP.seconds / 7;
      p.y += p.vy * STEP.seconds / 7;
      const tile = pointTile(p);
      if (isRock(materialAt(w.terrain, tile.x, tile.y))) return false;
      const b = w.buildings.find((s) => s.team === enemy && s.kind !== "ladder" && s.kind !== "rope" && s.hp > 0 && tile.x >= s.x && tile.x < s.x + s.w && tile.y >= s.y && tile.y < s.y + s.h);
      if (b) {
        takeHit(match, p, b);
        return false;
      }
      if (rival.hp && w.tick >= rival.shieldUntil && distance(p, actorCenter(rival)) < 16) {
        takeHit(match, p, rival, guard(w, rival, p.damage, p.x - p.vx * STEP.seconds));
        if (!rival.hp) rival.respawnAt = w.tick + combatTuning.respawn;
        return false;
      }
      const bot = match.bots.find((b2) => b2.team === enemy && b2.hp > 0 && distance(p, botCenter(b2)) < 13);
      if (bot) {
        takeHit(match, p, bot);
        return false;
      }
    }
    return true;
  });
}
function meleeBattle(match, team, attack) {
  const rival = match.sides[1 - team].engineer;
  const canStrike = (target) => aimedAt(attack, target) && line(match, team, attack.from, target, true);
  if (rival.hp > 0 && match.world.tick >= rival.shieldUntil && canStrike(actorCenter(rival))) {
    const damage2 = Math.min(rival.hp, guard(match.world, rival, attack.damage, attack.from.x));
    rival.hp -= damage2;
    match.sides[team].damage += damage2;
    if (!rival.hp) rival.respawnAt = match.world.tick + combatTuning.respawn;
    return true;
  }
  const bot = match.bots.find((b) => b.team !== team && b.hp > 0 && canStrike(botCenter(b)));
  if (bot) {
    const damage2 = Math.min(bot.hp, attack.damage);
    bot.hp -= damage2;
    match.sides[team].damage += damage2;
    return true;
  }
  const building = match.world.buildings.find((b) => b.team !== team && b.hp > 0 && b.kind !== "ladder" && b.kind !== "rope" && canStrike(buildingCenter(b)));
  if (!building) return false;
  const damage = Math.min(building.hp, attack.damage);
  building.hp -= damage;
  match.sides[team].damage += damage;
  return true;
}
function enemyTarget(match, team, from) {
  const enemy = 1 - team;
  const side = match.sides[enemy], candidates = [];
  if (side.engineer.hp) candidates.push(actorCenter(side.engineer));
  for (const bot of match.bots) if (bot.team === enemy && bot.hp) candidates.push(botCenter(bot));
  for (const b of match.world.buildings) if (b.team === enemy && b.hp && b.kind !== "ladder") candidates.push(buildingCenter(b));
  return candidates.filter((p) => distance(p, from) <= combatTuning.shotRange && line(match, team, from, p, true)).sort((a, b) => distance(a, from) - distance(b, from))[0];
}
function repair(match, team, origin, picked, credit, amount) {
  const side = match.sides[team];
  const target = match.world.buildings.find((b) => {
    const at = buildingCenter(b);
    const max2 = b.kind === "core" ? CORE.hp : BLUEPRINTS[b.kind].hp;
    return b.team === team && b.hp > 0 && b.hp < max2 && (!picked || picked.x >= b.x && picked.x < b.x + b.w && picked.y >= b.y && picked.y < b.y + b.h) && distance(origin, at) < CELL * 2.7 && line(match, team, origin, at, true);
  });
  if (!target) return;
  const max = target.kind === "core" ? CORE.hp : BLUEPRINTS[target.kind].hp;
  const healed = Math.min(amount, max - target.hp, side.stocks.metal * 10 - credit.repairDebt);
  if (healed <= 0) return;
  credit.repairDebt += healed;
  const spent = Math.floor(credit.repairDebt / 10);
  credit.repairDebt -= spent * 10;
  side.stocks.metal -= spent;
  side.repairs += healed;
  target.hp += healed;
}
function advanceBots(match) {
  const w = match.world;
  for (const bot of match.bots) {
    if (bot.hp <= 0) continue;
    syncSide(match, bot.team);
    const origin = botCenter(bot);
    if (!bot.inert && bot.kind !== "worker" && !protectedPhase(w.phase)) {
      const target = enemyTarget(match, bot.team, origin);
      if (target) {
        if (w.tick >= bot.cooldown) {
          fire(match, bot.team, origin, { x: target.x - origin.x, y: target.y - origin.y }, units[bot.kind].damage);
          bot.cooldown = w.tick + units[bot.kind].cooldown;
        }
        continue;
      }
    }
    if (bot.kind === "worker" && bot.order === "repair") repair(match, bot.team, origin, pointTile(bot.target), match.sides[bot.team].engineer, 0.58);
    if (bot.kind === "worker" && bot.order === "mine" && distance(origin, bot.target) < CELL * 2) {
      const saved = w.engineer;
      w.engineer = { ...saved, x: bot.x, y: bot.y };
      mine(w, drillTarget(w, saved.aim, pointTile(bot.target)));
      w.engineer = saved;
    }
    const canWalk = !["hold", "defend"].includes(bot.order) && Math.abs(bot.target.x - bot.x) > 9;
    const dx = canWalk ? Math.sign(bot.target.x - bot.x) * units[bot.kind].speed * STEP.seconds : 0;
    if (dx && !blocked(match, bot.team, { x: bot.x + dx + Math.sign(dx) * 6, y: bot.y - 6 }) && !blocked(match, bot.team, { x: bot.x + dx + Math.sign(dx) * 6, y: bot.y - 23 })) bot.x += dx;
    const ground = blocked(match, bot.team, { x: bot.x, y: bot.y + 2 });
    const ladder = w.buildings.some((b) => b.kind === "ladder" && b.x === pointTile(bot).x && Math.abs(b.y * CELL - bot.y) < CELL);
    if (ladder && Math.abs(bot.target.x - bot.x) < 12 && Math.abs(bot.target.y - bot.y) > CELL / 2 && canWalk) {
      bot.y += Math.sign(bot.target.y - bot.y) * 2.3;
    } else if (!ground) {
      bot.vy = Math.min(300, bot.vy + 620 * STEP.seconds);
      const delta = bot.vy * STEP.seconds;
      for (let i = 0; i < 4; i++) {
        if (!blocked(match, bot.team, { x: bot.x, y: bot.y + delta / 4 })) bot.y += delta / 4;
        else {
          bot.vy = 0;
          break;
        }
      }
    } else bot.vy = 0;
  }
  match.bots = match.bots.filter((b) => b.hp > 0);
}
function cpuInput(match, team) {
  const w = match.world, side = match.sides[team], e = side.engineer;
  const forward = team === 0 ? 1 : -1;
  const commandAt = (kind, x) => dispatchBattle(match, team, { type: "place", blueprint: kind, x, y: 20, rotated: false });
  if (w.tick % (STEP.hz * (match.difficulty > 6 ? 2 : 4)) === 0 && e.hp > 0) {
    const spawn = Math.floor(side.spawn.x / CELL);
    if (!w.buildings.some((b) => b.team === team && b.hp > 0 && b.kind === "smelter")) commandAt("smelter", spawn + (team === 0 ? -4 : 2));
    if (!w.buildings.some((b) => b.team === team && b.hp > 0 && b.kind === "workshop")) commandAt("workshop", spawn + (team === 0 ? 2 : -4));
    const factory = w.buildings.find((b) => b.kind === "workshop" && b.team === team && b.powered);
    if (factory) dispatchBattle(match, team, { type: "queue", building: factory.id, unit: "guard" });
  }
  if (protectedPhase(w.phase) || e.hp <= 0) return neutral;
  const from = actorCenter(e);
  const target = enemyTarget(match, team, from);
  if (target && !e.armory.weapons.blaster) weaponAction(w, { type: "armory", action: "craft", weapon: "blaster" });
  if (e.supplies.hunger < 67 && e.supplies.food) useSupply(w, "eat");
  if (target) return {
    ...neutral,
    tool: true,
    toolKind: e.armory.weapons.blaster?.durability ? "blaster" : "drill",
    aim: { x: target.x - from.x, y: target.y - from.y }
  };
  const objective = w.phase === "relay" ? match.relay : buildingCenter(core(match, 1 - team));
  if (Math.abs(e.x - objective.x) < CELL * 3) return neutral;
  const nearX = e.x + forward * 14;
  const lower = blocked(match, team, { x: nearX, y: e.y - 12 });
  const upper = blocked(match, team, { x: nearX, y: e.y - 35 });
  if (lower || upper) return { ...neutral, tool: true, aim: { x: forward, y: upper && !lower ? -0.8 : 0 } };
  for (const b of match.bots) if (b.team === team && b.kind !== "worker" && w.tick % 20 === 0) {
    b.order = "assault";
    b.target = objective;
  }
  return { ...neutral, move: forward };
}
function finish(match) {
  const w = match.world, scores = match.scores;
  const cores = [Math.max(0, core(match, 0).hp), Math.max(0, core(match, 1).hp)];
  let reason, winner;
  if (cores.includes(0)) {
    winner = cores[0] === cores[1] ? null : cores[0] > cores[1] ? 0 : 1;
    reason = winner === null ? "draw" : "core";
  } else if (w.tick < match.preset.limit) return;
  else if (scores[0] !== scores[1]) {
    reason = "relay";
    winner = scores[0] > scores[1] ? 0 : 1;
  } else if (cores[0] !== cores[1]) {
    reason = "integrity";
    winner = cores[0] > cores[1] ? 0 : 1;
  } else {
    reason = "draw";
    winner = null;
  }
  match.result = { winner, reason, ticks: w.tick, scores: [...scores], cores };
  w.phase = "finished";
}
function checkRelay(match) {
  if (match.world.phase !== "relay") return;
  const valid = (team, point3) => distance(match.relay, point3) <= combatTuning.relayRadius && line(match, team, point3, match.relay, true);
  const counts = teams.map((team) => {
    const actor = match.sides[team].engineer;
    return actor.hp > 0 && valid(team, actorCenter(actor)) || match.bots.some((bot) => bot.team === team && bot.kind !== "worker" && bot.hp && valid(team, botCenter(bot)));
  });
  match.controller = counts[0] ? counts[1] ? "contested" : 0 : counts[1] ? 1 : null;
  if (typeof match.controller === "number" && match.world.tick % STEP.hz === 0) match.scores[match.controller]++;
}
function stepBattle(match, frames) {
  if (match.result) return;
  const w = match.world;
  w.tick++;
  if (!match.training && w.tick === match.preset.truceTicks) w.phase = "warfare";
  if (!match.training && w.tick === match.preset.endgameTick) w.phase = "relay";
  for (const team of teams) {
    syncSide(match, team);
    const side = match.sides[team], e = side.engineer;
    if (e.hp <= 0 && e.respawnAt > 0 && w.tick >= e.respawnAt && core(match, team).hp > 0) {
      resetEngineer(e, side.spawn);
      Object.assign(e, { respawnAt: 0, shieldUntil: w.tick + combatTuning.shield });
    }
    if (e.hp > 0) {
      const { picked } = frames[team];
      const input = match.cpu[team] ? cpuInput(match, team) : frames[team].input;
      const tool = input.toolKind ?? "drill";
      driveEngineer(w, { ...input, tool: input.tool && tool === "drill" }, picked);
      if (!e.hp && !e.respawnAt) e.respawnAt = w.tick + combatTuning.respawn;
      useWeapon(w, input, (attack) => {
        if (protectedPhase(w.phase)) return;
        if (attack.weapon === "blaster" || attack.weapon === "bow") {
          fire(match, team, attack.from, attack.aim, attack.damage, attack.reach, attack.speed ?? 620);
        } else meleeBattle(match, team, attack);
      });
      if (input.tool && tool === "drill" && !e.drilling && !protectedPhase(w.phase)) {
        const drill = readyAttack(e, w.tick, true);
        if (drill && meleeBattle(match, team, drill)) spendAttack(w, drill);
      }
      if (e.hp && input.tool && tool === "repair") repair(match, team, actorCenter(e), picked, e, 0.9);
      if (e.hp && input.tool && tool === "drill" && side.tech.includes("industrial") && w.tick % 2 === 0) {
        mine(w, resolveDrillTarget(w, picked, input.aim));
      }
    }
    economy(w);
    side.power = w.power;
  }
  const engineers = match.sides.map((side) => side.engineer);
  advanceCreatures(w, engineers, (e, power) => {
    if (e.shieldUntil > w.tick) return;
    e.hp = Math.max(0, e.hp - power);
    if (!e.hp) e.respawnAt = w.tick + combatTuning.respawn;
  });
  advanceCaveIns(w, engineers, (e) => {
    if (e.shieldUntil > w.tick) return;
    e.hp = Math.max(0, e.hp - Math.round(32 * (1 - e.gear.suit * 0.1)));
    if (!e.hp) e.respawnAt = w.tick + combatTuning.respawn;
  });
  rebuildGates(match);
  advanceBots(match);
  if (!protectedPhase(w.phase)) {
    for (const turret of w.buildings) {
      if (turret.kind !== "turret" || !turret.powered || !turret.hp || w.tick < (match.turretReady.get(turret.id) ?? 0)) continue;
      const source = buildingCenter(turret), target = enemyTarget(match, turret.team, source);
      if (target) {
        fire(match, turret.team, source, { x: target.x - source.x, y: target.y - source.y }, combatTuning.turretHit);
        match.turretReady.set(turret.id, w.tick + combatTuning.turretCooldown);
      }
    }
    advancePulses(match);
  }
  produce(match);
  if (w.tick % 4 === 0) updateVision(match);
  if (match.training) advanceTraining(match);
  else {
    checkRelay(match);
    finish(match);
  }
}
function prepareView(match, team) {
  syncSide(match, team);
  const w = match.world, side = match.sides[team], other = 1 - team;
  w.terrain.explored = side.seen;
  if (w.tick % 4 === 0) w.terrain.explorationRevision = w.tick / 4 + 1;
  const visibleEnemy = w.phase === "relay" || !!match.result || knows(match, team, buildingCenter(core(match, other)));
  const cores = [0, 0];
  cores[team] = core(match, team).hp;
  cores[other] = visibleEnemy ? core(match, other).hp : null;
  w.battle = {
    actors: match.sides.map((a) => a.engineer).filter((e) => e.team !== team && e.hp > 0 && knows(match, team, actorCenter(e))),
    bots: match.bots.filter((b) => b.team === team || knows(match, team, botCenter(b))),
    pulses: match.pulses.filter((p) => p.team === team || knows(match, team, p)),
    remaining: Math.max(0, (protectedPhase(w.phase) ? match.preset.truceTicks : match.preset.limit) - w.tick),
    scores: match.scores,
    controller: match.controller,
    relay: match.relay,
    cores,
    result: match.result,
    vision: side.visible,
    unitCount: match.bots.filter((b) => b.team === team).length,
    unitCap: unitCap(match, team),
    research: side.tech,
    lesson: match.training?.lesson
  };
  return w;
}

// packages/shared/src/protocol.ts
var PROTOCOL = 4;
var BATTLE_PATH = "/burrowline/socket";
var ROOM_CODE = /^[A-HJ-NP-Z2-9]{7}$/;
function record(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}
function point2(value) {
  const p = record(value);
  return p && typeof p.x === "number" && typeof p.y === "number" && inside(p.x, p.y) ? { x: p.x, y: p.y } : null;
}
function controls(value) {
  const input = record(value);
  if (!input || ![-1, 0, 1].includes(input.move) || ![-1, 0, 1].includes(input.climb) || typeof input.jump !== "boolean" || typeof input.tool !== "boolean") return null;
  const aim = record(input.aim);
  if (input.aim !== null && (!aim || ![-1, 0, 1].includes(aim.x) || ![-1, 0, 1].includes(aim.y))) return null;
  const toolKind = ["drill", "blaster", "repair"].includes(input.toolKind) ? input.toolKind : "drill";
  return {
    ...neutral,
    move: input.move,
    climb: input.climb,
    jump: input.jump,
    tool: input.tool,
    release: input.release === true,
    guard: input.guard === true,
    aim: aim ? { x: aim.x, y: aim.y } : null,
    toolKind
  };
}
function readBattleCommand(value) {
  const data = record(value);
  if (!data) return null;
  if (data.type === "upgrade") {
    const { slot, level } = data;
    if (typeof slot !== "string" || !Object.hasOwn(GEAR, slot) || typeof level !== "number" || ![1, 2, 3, 4].includes(level)) return null;
    return { type: "upgrade", slot, level };
  }
  if (data.type === "trade") {
    return typeof data.item === "string" && Object.hasOwn(MARKET, data.item) ? { type: "trade", item: data.item } : null;
  }
  if (data.type === "armory") {
    if (data.action === "arrows" || data.action === "removeShield") return { type: "armory", action: data.action };
    const action = data.action;
    return (action === "craft" || action === "equip" || action === "upgrade") && typeof data.weapon === "string" && Object.hasOwn(WEAPONS, data.weapon) ? { type: "armory", action, weapon: data.weapon } : null;
  }
  if (data.type === "grapple") return { type: "grapple" };
  if (data.type === "supply") {
    return SUPPLY_ACTIONS.includes(data.action) ? { type: "supply", action: data.action } : null;
  }
  if (data.type === "place") {
    const tile = point2(data);
    if (!tile || typeof data.blueprint !== "string" || typeof data.rotated !== "boolean") return null;
    return { type: "place", ...tile, blueprint: data.blueprint, rotated: data.rotated };
  }
  if (data.type === "order") {
    const tile = point2(data.target);
    if (!tile || !["mine", "repair", "rally", "defend", "assault", "hold"].includes(data.order)) return null;
    return { type: "order", target: tile, order: data.order };
  }
  const id = data.building;
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 1) return null;
  if (data.type === "cancel") return { type: "cancel", building: id };
  if (data.type === "queue" && ["worker", "scout", "guard", "breaker"].includes(data.unit)) {
    return { type: "queue", building: id, unit: data.unit };
  }
  if (data.type === "research" && ["industrial", "defense", "recon", "siege"].includes(data.tech)) {
    return { type: "research", building: id, tech: data.tech };
  }
  return null;
}

// apps/server/src/rooms.ts
function attachBurrowline(server, { origins = [], allowLocal = false } = {}) {
  const rooms = /* @__PURE__ */ new Map();
  const peers = /* @__PURE__ */ new Set();
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const teamIds = [0, 1];
  const allowed = new Set(origins);
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false });
  const upgrade = (request, socket, head) => {
    const origin = request.headers.origin ?? "";
    if (request.url?.split("?")[0] !== BATTLE_PATH) return;
    if (!allowed.has(origin) && !(allowLocal && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))) {
      return socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    }
    if (peers.size >= 100) return socket.end("HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n");
    sockets.handleUpgrade(request, socket, head, (ws) => sockets.emit("connection", ws));
  };
  server.on("upgrade", upgrade);
  function send(peer, data) {
    if (!peer || peer.ws.readyState !== WebSocket.OPEN) return;
    if (peer.ws.bufferedAmount > 256e3) return peer.ws.terminate();
    peer.ws.send(JSON.stringify(data));
  }
  const problem = (peer, message) => send(peer, { type: "problem", message });
  function lobby(room) {
    const lobby2 = {
      code: room.code,
      mode: room.mode,
      host: room.host,
      stage: room.stage,
      slots: room.slots.map((s) => s && { name: s.name, ready: s.ready, connected: Boolean(s.peer) }),
      fill: room.fill
    };
    room.slots.forEach((seat) => send(seat?.peer, { type: "lobby", lobby: lobby2 }));
  }
  function admit(peer, room, seat) {
    if (seat.peer && seat.peer !== peer) {
      seat.peer.room = void 0;
      seat.peer.seat = void 0;
      seat.peer.ws.close(4001, "Seat resumed elsewhere");
    }
    peer.room = room;
    peer.seat = seat;
    seat.peer = peer;
    seat.lostAt = 0;
    seat.reset = true;
    seat.frame = { input: neutral, picked: null };
    seat.seq = -1;
    send(peer, { type: "welcome", token: seat.token, team: seat.team });
    lobby(room);
  }
  function newSeat(team, name) {
    return {
      team,
      name,
      token: randomBytes(24).toString("base64url"),
      ready: false,
      lostAt: 0,
      frame: { input: neutral, picked: null },
      seq: -1,
      lastInput: 0,
      reset: true,
      known: /* @__PURE__ */ new Map(),
      changed: /* @__PURE__ */ new Map()
    };
  }
  function code() {
    let value;
    do
      value = Array.from({ length: 7 }, () => alphabet[randomInt(alphabet.length)]).join("");
    while (rooms.has(value));
    return value;
  }
  function disconnect(peer, deliberate) {
    const room = peer.room, seat = peer.seat;
    peer.room = void 0;
    peer.seat = void 0;
    if (!room || !seat || seat.peer !== peer) return;
    seat.peer = void 0;
    seat.lostAt = Date.now();
    seat.frame = { input: neutral, picked: null };
    if (room.stage === "lobby") {
      room.slots[seat.team] = null;
      if (!room.slots.some(Boolean)) rooms.delete(room.code);
      else if (room.host === seat.team) room.host = 1 - seat.team;
    } else if (deliberate) {
      seat.lostAt -= 91e3;
    }
    if (deliberate) send(peer, { type: "left" });
    lobby(room);
  }
  function observe(room, seat) {
    const battle = room.game;
    if (!battle) return;
    const world = prepareView(battle, seat.team);
    const terrain = world.terrain;
    const { vision, ...side } = world.battle;
    const permitted = [];
    for (let i = 0; i < vision.length; i++) {
      if (!vision[i]) continue;
      permitted.push([i, vision[i]]);
      const material = terrain.material[i], hp = terrain.hp[i];
      const prior = seat.known.get(i);
      if (!prior || prior[0] !== material || prior[1] !== hp) {
        const value = [material, hp];
        seat.known.set(i, value);
        seat.changed.set(i, value);
      }
    }
    if (!seat.peer) return;
    const reset = seat.reset;
    const publicBuildings = world.buildings.filter((b) => b.team === seat.team || b.hp > 0 && vision[indexOf(b.x + Math.floor(b.w / 2), b.y + Math.floor(b.h / 2))]);
    const packet = {
      type: "snapshot",
      id: room.id,
      reset,
      ack: seat.seq,
      terrain: reset ? { surface: Array.from(terrain.surface) } : void 0,
      patches: [...reset ? seat.known : seat.changed].map(([i, [kind, hp]]) => [i, kind, hp]),
      vision: permitted,
      events: room.events.filter((e) => e.x >= 0 && e.y >= 0 && vision[indexOf(e.x, e.y)] > 0),
      state: {
        version: 1,
        ruleset: world.ruleset,
        phase: world.phase,
        team: seat.team,
        tick: world.tick,
        bounds: world.bounds,
        engineer: world.engineer,
        buildings: publicBuildings,
        stocks: world.stocks,
        power: world.power,
        stats: world.stats,
        nextBuildingId: 0,
        battle: side,
        towns: world.towns,
        creatures: world.creatures.filter((c) => c.hp > 0 && vision[indexOf(Math.floor(c.x / CELL), Math.floor((c.y - 0.4 * CELL) / CELL))] === 1),
        caveIns: world.caveIns.filter((c) => vision[indexOf(c.x, c.fallY === null ? c.y : Math.floor(c.fallY / CELL))] > 0)
      }
    };
    seat.reset = false;
    seat.changed.clear();
    send(seat.peer, packet);
  }
  function receive(peer, raw, binary) {
    const time = Date.now();
    if (time - peer.rateAt >= 1e3) {
      peer.rateAt = time;
      peer.rate = 0;
    }
    if (++peer.rate > 88 || binary) return;
    let value;
    try {
      value = JSON.parse(raw.toString());
    } catch {
      return;
    }
    const data = record(value);
    if (!data) return;
    if (data.type === "leave") return disconnect(peer, true);
    if (["host", "join", "resume"].includes(String(data.type))) {
      if (peer.room || time - peer.lastJoin < 700) return;
      peer.lastJoin = time;
      if (data.type === "resume") {
        const room2 = typeof data.code === "string" && ROOM_CODE.test(data.code) ? rooms.get(data.code) : void 0;
        const seat2 = room2?.slots.find((s) => s && typeof data.token === "string" && data.token.length === 32 && s.token === data.token && (!s.lostAt || time - s.lostAt < 9e4));
        if (!seat2 || !room2) return problem(peer, "Reconnect window expired. Create or join a new room.");
        admit(peer, room2, seat2);
        return;
      }
      const name = typeof data.name === "string" ? data.name.replace(/[\p{Cc}\p{Cf}]/gu, "").slice(0, 24).trim() : "";
      if (!name) return problem(peer, "Enter a display name.");
      if (data.type === "host") {
        if (rooms.size >= 24) return problem(peer, "The room service is full. Try again soon.");
        if (data.mode !== "standard" && data.mode !== "blitz") return problem(peer, "Choose Standard or Blitz.");
        const seat2 = newSeat(0, name);
        const room2 = {
          code: code(),
          id: randomUUID(),
          mode: data.mode,
          stage: "lobby",
          host: 0,
          slots: [seat2, null],
          fill: false,
          created: time,
          ended: 0,
          events: []
        };
        rooms.set(room2.code, room2);
        admit(peer, room2, seat2);
      } else {
        const room2 = typeof data.code === "string" && ROOM_CODE.test(data.code) ? rooms.get(data.code) : void 0;
        if (!room2 || room2.stage !== "lobby" || room2.slots.every(Boolean)) return problem(peer, "No open room has that code.");
        const team = room2.slots[0] ? 1 : 0, seat2 = newSeat(team, name);
        room2.slots[team] = seat2;
        admit(peer, room2, seat2);
      }
      return;
    }
    const room = peer.room, seat = peer.seat;
    if (!room || !seat || seat.peer !== peer) return;
    if (room.stage === "lobby") {
      if (data.type === "ready") {
        seat.ready = data.ready === true;
        lobby(room);
      }
      if (data.type === "fill" && room.host === seat.team) {
        room.fill = data.fill === true;
        room.slots.forEach((member) => {
          if (member) member.ready = false;
        });
        lobby(room);
      }
      if (data.type === "start" && room.host === seat.team) {
        if (!room.slots.every((member) => member ? member.ready && member.peer : room.fill)) return problem(peer, "All guests must be ready. Fill any open slot with a CPU or invite a friend.");
        room.stage = "battle";
        room.game = createBattle(randomUUID(), room.mode, 5, [!room.slots[0], !room.slots[1]]);
        lobby(room);
      }
      return;
    }
    if (data.type === "rematch" && room.host === seat.team && room.game?.result) {
      room.id = randomUUID();
      room.game = void 0;
      room.stage = "lobby";
      room.created = time;
      room.ended = 0;
      room.events = [];
      for (const slot of room.slots) {
        if (!slot) continue;
        if (!slot.peer) {
          room.slots[slot.team] = null;
          continue;
        }
        slot.ready = false;
        slot.known.clear();
        slot.changed.clear();
        slot.reset = true;
        slot.frame = { input: neutral, picked: null };
      }
      lobby(room);
      return;
    }
    if (!room.game || room.game.result) return;
    if (data.type === "input" && typeof data.seq === "number" && Number.isSafeInteger(data.seq) && data.seq > seat.seq) {
      const input = controls(data.input);
      if (!input) return;
      seat.seq = data.seq;
      seat.lastInput = time;
      const release = input.release || input.toolKind === "blaster" && seat.frame.input.release;
      seat.frame = { input: { ...input, jump: input.jump || seat.frame.input.jump, release }, picked: point2(data.picked) };
    } else if (data.type === "command") {
      const command = readBattleCommand(data.command);
      if (!command) return problem(peer, "That command is invalid.");
      const result = dispatchBattle(room.game, seat.team, command);
      if (!result.ok) problem(peer, {
        range: "Stand within four tiles.",
        protected: "Protected during truce.",
        foundation: "Needs a solid floor.",
        solid: "Blocked by rock.",
        resources: "Not enough resources.",
        occupied: "That space is occupied."
      }[result.error] ?? result.error);
    }
  }
  sockets.on("connection", (ws) => {
    const peer = { ws, alive: true, rate: 0, rateAt: 0, lastJoin: 0 };
    peers.add(peer);
    ws.on("message", (data, binary) => receive(peer, data, binary));
    ws.on("pong", () => {
      peer.alive = true;
    });
    ws.on("error", () => ws.terminate());
    ws.on("close", () => {
      peers.delete(peer);
      disconnect(peer, false);
    });
    send(peer, { type: "hello", version: PROTOCOL });
  });
  const ticks = setInterval(() => {
    const time = Date.now();
    for (const room of rooms.values()) {
      const m = room.game;
      if (!m) {
        if (time - room.created > 45 * 6e4) {
          room.slots.forEach((s) => {
            if (s?.peer) {
              s.peer.room = void 0;
              s.peer.seat = void 0;
              send(s.peer, { type: "left" });
            }
          });
          rooms.delete(room.code);
        }
        continue;
      }
      if (!room.slots.some((s) => s?.peer || s?.lostAt && time - s.lostAt < 9e4) || room.ended && time - room.ended > 9e4) {
        room.slots.forEach((s) => {
          if (s?.peer) {
            s.peer.room = void 0;
            s.peer.seat = void 0;
            send(s.peer, { type: "left" });
          }
        });
        rooms.delete(room.code);
        continue;
      }
      if (!m.result) {
        const frames = teamIds.map((team) => {
          const seat = room.slots[team];
          m.cpu[team] = !seat || !seat.peer && time - seat.lostAt > 3e4;
          if (!seat || !seat.peer || time - seat.lastInput > 650) return { input: neutral, picked: null };
          const frame = { ...seat.frame, input: { ...seat.frame.input } };
          seat.frame.input.jump = false;
          seat.frame.input.release = false;
          return frame;
        });
        stepBattle(m, frames);
        room.events.push(...m.world.events.splice(0));
        if (m.result) room.ended = time;
      }
      if (!m.result && m.world.tick % 2 === 0 || m.result && time === room.ended || room.slots.some((s) => s?.reset && s.peer)) {
        room.slots.forEach((s) => {
          if (s) observe(room, s);
        });
        room.events = [];
      }
    }
  }, STEP.milliseconds);
  const heartbeat = setInterval(() => {
    for (const peer of peers) {
      if (!peer.alive) peer.ws.terminate();
      else {
        peer.alive = false;
        peer.ws.ping();
      }
    }
  }, 24e3);
  function shutdown() {
    clearInterval(ticks);
    clearInterval(heartbeat);
    for (const peer of peers) peer.ws.terminate();
    sockets.close();
    server.off("upgrade", upgrade);
  }
  return shutdown;
}
export {
  attachBurrowline,
  PROTOCOL as burrowlineProtocol,
  BATTLE_PATH as burrowlineSocketPath
};
