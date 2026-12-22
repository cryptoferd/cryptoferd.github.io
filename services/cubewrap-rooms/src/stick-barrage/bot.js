import {WIDTH, HEIGHT, activeSoldier, blasts, clamp, command, radians, simulateProjectile, terrainAt, throwVector, trace} from './engine.js';

function angleTo(from, to) {
  return (Math.atan2(from.y - 4 - to.y, to.x - from.x) * 180 / Math.PI + 360) % 360;
}

function gradeHit(bot, victim, damage) {
  const value = Math.min(victim.hp, damage) + (damage >= victim.hp ? 33 : 0);
  return victim.team === bot.team ? -1.45 * value : value;
}

function gradeBlast(game, bot, type, x, y) {
  const {radius, damage} = blasts[type];
  return game.soldiers.reduce((value, s) => {
    if (!s.hp) return value;
    const distance = Math.hypot(s.x - x, s.y - y);
    if (distance >= radius) return value;
    return value + gradeHit(bot, s, damage * (1 - distance / radius));
  }, 0);
}

function forecast(game, bot, angle, power, life) {
  const a = radians(angle);
  const p = {x: bot.x + 17 * Math.cos(a), y: bot.y - 4 - 17 * Math.sin(a),
    type: bot.type, owner: bot.id, ...throwVector(bot.type, a, power)};
  for (let t = 0; t < life; t += 1 / 120) {
    const result = simulateProjectile(game, p, 1 / 120);
    if (result === 'gone') return -5;
    if (result === 'impact') return gradeBlast(game, bot, bot.type, p.x, p.y);
  }
  return bot.type === 'grenade' ? gradeBlast(game, bot, bot.type, p.x, p.y) : -5;
}

function shootPlan(game, bot, difficulty) {
  const opponents = game.soldiers.filter(s => s.hp && s.team !== bot.team);
  const target = opponents.reduce((a, b) => Math.abs(bot.x - a.x) < Math.abs(bot.x - b.x) ? a : b);
  const rng = game.random;
  const direct = ['sniper', 'rail', 'machine'].includes(bot.type);
  if (difficulty <= 3 && rng() > difficulty * .20 - .13) {
    const miss = (rng() < .5 ? -1 : 1) * (20 + rng() * 75);
    const landing = target.x > WIDTH / 2 ? 55 + rng() * 335 : WIDTH - 55 - rng() * 335;
    return {angle: (angleTo(bot, target) + miss + 360) % 360, power: .2 + rng() * .8,
      target: landing, cook: 0, score: 0};
  }

  let best = {angle: angleTo(bot, target), power: .7, target: target.x, cook: .3, score: -Infinity};
  function consider(angle, power, targetX, cook, score) {
    if (score > best.score) best = {angle, power, target: targetX, cook, score};
  }

  if (direct) {
    for (const opponent of opponents) {
      const angle = angleTo(bot, opponent);
      for (const offset of [0, -1, 1, -2.5, 2.5]) {
        const adjusted = (angle + offset + 360) % 360;
        const spread = bot.type === 'machine' ? [-2, -1, 0, 1, 2] : [0];
        const score = spread.reduce((sum, spreadAngle) => {
          const {hit} = trace(game, bot, radians(adjusted + spreadAngle), bot.type === 'rail');
          return sum + (hit ? gradeHit(bot, hit, bot.type === 'machine' ? 18 : bot.type === 'rail' ? 72 : 83) : 0);
        }, 0);
        consider(adjusted, .5, opponent.x, 0, score);
      }
    }
  } else if (bot.type === 'radio') {
    for (const opponent of opponents) {
      for (const offset of [-91, -57, -21, 0, 21, 57, 91]) {
        const x = clamp(opponent.x + offset, 40, WIDTH - 40);
        const score = [-114, -76, -38, 0, 38, 76, 114].reduce((sum, spread) => {
          for (let y = 80; y < HEIGHT; y += 5) {
            if (terrainAt(game.field, x + spread, y) || game.soldiers.some(s => s.hp && Math.hypot(s.x - x - spread, s.y - y) < 14)) {
              return sum + gradeBlast(game, bot, 'bomb', x + spread, y);
            }
          }
          return sum;
        }, 0);
        consider(0, .5, x, 0, score);
      }
    }
  } else {
    const steps = difficulty > 7 ? 16 : difficulty > 4 ? 10 : 5;
    const spread = bot.type === 'grenade' ? (difficulty > 6 ? [.15, .8, 1.6, 2.4, 3.2] : [.3, 1.2]) : [0];
    for (let i = 0; i < steps; i++) {
      const a = 12 + i * (154 / (steps - 1));
      for (let j = 0; j < steps; j++) {
        const power = .13 + j * .87 / (steps - 1);
        for (const cook of spread) {
          const score = forecast(game, bot, a, power, bot.type === 'grenade' ? 5 - cook : 6);
          consider(a, power, target.x, cook, score);
        }
      }
    }
  }

  const imprecision = (10 - difficulty) / 9;
  best.angle = (best.angle + 360 + (rng() - .5) * imprecision * (direct ? 13 : 22)) % 360;
  best.power = clamp(best.power + (rng() - .5) * imprecision * .36, 0, 1);
  best.target += (rng() - .5) * imprecision * 135;
  return best;
}

function movePlan(game, bot) {
  let best = {x: bot.x, score: -Infinity};
  const enemies = game.soldiers.filter(s => s.hp && s.team !== bot.team);
  const allies = game.soldiers.filter(s => s.hp && s.id !== bot.id && s.team === bot.team);
  for (const offset of [-126, -90, -52, 0, 52, 90, 126]) {
    const x = clamp(bot.x + offset, 15, WIDTH - 15);
    let y = Math.max(12, bot.y - 56);
    while (y < HEIGHT && !terrainAt(game.field, x, y)) y += 4;
    if (y > HEIGHT - 64 || Math.abs(y - bot.y) > 112 || terrainAt(game.field, x, y - 19)) continue;
    const nearest = Math.min(...enemies.map(s => Math.abs(s.x - x)));
    const allyDistance = Math.min(110, ...allies.map(s => Math.abs(s.x - x)));
    const future = {...bot, x, y: y - 13};
    const visible = enemies.some(s => trace(game, future, radians(angleTo(future, s)), false).hit === s);
    const mobility = offset === 0 ? 5 : 0;
    const score = -Math.abs(nearest - 220) * .13 + allyDistance * .25 + (bot.y - y) * .36 + Number(visible) * 28 + mobility;
    if (score > best.score) best = {x, score};
  }
  return best.x;
}

export function playBot(game, memory, difficulty) {
  if (!['aim', 'cook', 'move'].includes(game.phase)) return;
  const soldier = activeSoldier(game);
  if (memory.turn !== game.turn) {
    memory.turn = game.turn;
    memory.after = game.time + .9;
    memory.plan = null;
  }
  if (game.time < memory.after) return;
  if (game.phase === 'move') {
    const distance = memory.destination - soldier.x;
    if (Math.abs(distance) < 7 || game.until - game.time < 2) {
      command(game, {type: 'end-move'});
    } else {
      const direction = Math.sign(distance);
      command(game, {type: 'move-direction', direction});
      const ahead = soldier.x + direction * 12;
      if (soldier.ground && (terrainAt(game.field, ahead, soldier.y + 1) ||
          !terrainAt(game.field, ahead, soldier.y + 28))) command(game, {type: 'jump'});
    }
    return;
  }
  if (game.phase === 'cook') {
    command(game, {...memory.plan, type: 'fire'});
    return;
  }
  const plan = shootPlan(game, soldier, difficulty);
  if (difficulty >= 6 && plan.score < 16) {
    const destination = movePlan(game, soldier);
    if (Math.abs(destination - soldier.x) > 20) {
      memory.destination = destination;
      command(game, {type: 'move'});
      return;
    }
  }
  if (soldier.type === 'grenade') {
    memory.plan = plan;
    memory.after = game.time + plan.cook + .06;
    command(game, {type: 'cook'});
  } else {
    command(game, {...plan, type: 'fire'});
  }
}
