const firingEffects = new Set(['rail', 'sniper']);
const trackedShells = new Set(['grenade', 'mortar', 'machine']);
const impactBeat = 570;
const launchBeat = 285;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createCamera(width, height) {
  const wide = {x: width / 2, y: height / 2, zoom: 1};
  let pose = {...wide};
  let previousFrame, previousSoldier, previousTurn, sequence;
  let lastEffectId = 0;

  function reset() {
    pose = {...wide};
    previousFrame = previousSoldier = previousTurn = sequence = undefined;
    lastEffectId = 0;
  }

  function moveToward(goal, dt) {
    const zoom = pose.zoom + (goal.zoom - pose.zoom) * (1 - Math.exp(-dt / 123));
    const blend = 1 - Math.exp(-dt / 132);
    if (goal === wide && Math.abs(zoom - 1) < .002 &&
        Math.abs(pose.x - wide.x) < 1 && Math.abs(pose.y - wide.y) < 1) {
      pose = {...wide};
      return pose;
    }
    const halfWidth = width / (2 * zoom), halfHeight = height / (2 * zoom);
    const ceiling = -390 * clamp((zoom - 1) * 5, 0, 1);
    pose = {
      zoom,
      x: clamp(pose.x + (goal.x - pose.x) * blend, halfWidth, width - halfWidth),
      y: Math.max(ceiling + halfHeight, Math.min(height - halfHeight, pose.y + (goal.y - pose.y) * blend))
    };
    return pose;
  }

  function focus(soldier, zoom) {
    return {x: soldier.x, y: soldier.y - 24, zoom};
  }

  function frame(game, now, elapsed, reducedMotion = false) {
    if (reducedMotion) {
      reset();
      return pose;
    }
    const dt = previousFrame === undefined ? 16 : clamp(now - previousFrame, 0, 45);
    previousFrame = now;

    const soldier = game.soldiers.find(candidate => candidate.id === game.active);
    const shell = game.projectiles.find(projectile => trackedShells.has(projectile.type));
    const bomb = game.projectiles.find(projectile => projectile.type === 'bomb');
    const aircraft = game.air;
    let impact, ray;
    for (const effect of game.effects) {
      if (effect.id <= lastEffectId) continue;
      lastEffectId = effect.id;
      if (effect.type === 'blast' || effect.type === 'bullet-impact') impact = effect;
      if (firingEffects.has(effect.type)) ray = effect;
    }

    const launch = shell || aircraft || bomb || ray;
    if (game.phase === 'resolve' && (launch || impact) && sequence?.turn !== game.turn) {
      const source = soldier ?? launch ?? impact;
      sequence = {turn: game.turn, launched: now, source: focus(source, 1.64)};
    } else if (impact && previousSoldier && previousTurn !== game.turn && sequence?.turn !== previousTurn) {
      // A fast impact and the next turn can arrive in the same packet.
      sequence = {turn: previousTurn, launched: now - launchBeat, source: focus(previousSoldier, 1.64)};
    }

    if (sequence && impact) {
      const last = sequence.impact;
      const blend = last && now - last.at < 430 ? .46 : 1;
      const span = impact.type === 'blast' ? .57 : .27;
      const at = now - Math.max(0, span - impact.life + elapsed) * 1000;
      sequence.impact = {
        x: last ? last.x + (impact.x - last.x) * blend : impact.x,
        y: last ? last.y + (impact.y - last.y) * blend : impact.y,
        at
      };
    }
    if (sequence && ray) sequence.ray = ray;

    previousTurn = game.turn;
    previousSoldier = soldier;
    if (!sequence) return moveToward(wide, dt);

    const nextTurn = game.turn !== sequence.turn || game.phase === 'finished';
    if (nextTurn && sequence.returnAt === undefined) {
      const impactEnd = sequence.impact ? sequence.impact.at + impactBeat : sequence.launched + 555;
      sequence.returnAt = Math.max(now, impactEnd);
    }

    let goal = wide;
    if (sequence.returnAt !== undefined && now >= sequence.returnAt) {
      if (now - sequence.returnAt < 400 && soldier?.hp && game.phase !== 'finished') {
        goal = focus(soldier, 1.16);
      } else if (now - sequence.returnAt > 1080) {
        sequence = undefined;
      }
    } else if (now - sequence.launched < launchBeat && game.phase !== 'finished') {
      goal = sequence.source;
    } else if (sequence.impact && shell?.type !== 'machine') {
      const {x, y} = sequence.impact;
      goal = {x, y: y - 35, zoom: 1.42};
    } else if (shell || bomb) {
      const subject = shell ?? bomb;
      const prediction = clamp(elapsed, 0, .07);
      goal = {
        x: subject.x + (subject.vx ?? 0) * (.07 + prediction),
        y: subject.y + (subject.vy ?? 0) * (.033 + prediction),
        zoom: subject.type === 'bomb' ? 1.29 : 1.46
      };
      if (!shell && aircraft) goal = {x: aircraft.x + prediction * 315, y: aircraft.y + 85, zoom: 1.31};
    } else if (aircraft) {
      goal = {x: aircraft.x + clamp(elapsed, 0, .07) * 315, y: aircraft.y + 85, zoom: 1.31};
    } else if (sequence.ray) {
      goal = {x: sequence.ray.x2, y: sequence.ray.y2 - 26, zoom: 1.33};
    } else {
      // Out-of-bounds shots still leave a stable frame until the next turn.
      goal = pose;
    }
    return moveToward(goal, dt);
  }

  return {frame, reset};
}
