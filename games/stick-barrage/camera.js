const firingEffects = new Set(['rail', 'sniper']);
const trackedShells = new Set(['grenade', 'mortar', 'machine']);
const impactBeat = 650;
const launchBeat = 300;
const followBlend = 190;
const maxPanSpeed = 340;
const maxPanAcceleration = 1550;
const maxZoomSpeed = .55;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createCamera(width, height) {
  const wide = {x: width / 2, y: height / 2, zoom: 1};
  let pose = {...wide};
  let velocity = {x: 0, y: 0, zoom: 0};
  let previousFrame, previousSoldier, previousTurn, sequence;
  let lastEffectId = 0;

  function reset() {
    pose = {...wide};
    velocity = {x: 0, y: 0, zoom: 0};
    previousFrame = previousSoldier = previousTurn = sequence = undefined;
    lastEffectId = 0;
  }

  function moveToward(goal, dt) {
    // Carry velocity across handoffs instead of restarting the pan on every target change.
    let remaining = dt / 1000;
    while (remaining > 0) {
      const step = Math.min(1 / 120, remaining);
      remaining -= step;

      const zoomForce = (goal.zoom - pose.zoom) * 49 - velocity.zoom * 14;
      velocity.zoom = clamp(velocity.zoom + clamp(zoomForce, -3.3, 3.3) * step, -maxZoomSpeed, maxZoomSpeed);
      pose.zoom = Math.max(1, pose.zoom + velocity.zoom * step);
      if (pose.zoom === 1 && velocity.zoom < 0) velocity.zoom = 0;

      const halfWidth = width / (2 * pose.zoom), halfHeight = height / (2 * pose.zoom);
      const top = halfHeight - 375, bottom = height - halfHeight;
      const right = width - halfWidth;
      const x = clamp(goal.x, halfWidth, right);
      const y = clamp(goal.y, top, bottom);
      const ax = (x - pose.x) * 64 - velocity.x * 16;
      const ay = (y - pose.y) * 64 - velocity.y * 16;
      const acceleration = Math.min(1, maxPanAcceleration / (Math.hypot(ax, ay) || 1));
      velocity.x += ax * acceleration * step;
      velocity.y += ay * acceleration * step;
      const speed = Math.min(1, maxPanSpeed / (Math.hypot(velocity.x, velocity.y) || 1));
      velocity.x *= speed;
      velocity.y *= speed;

      pose.x = clamp(pose.x + velocity.x * step, halfWidth, right);
      pose.y = clamp(pose.y + velocity.y * step, top, bottom);
      if ((pose.x === halfWidth && velocity.x < 0) || (pose.x === right && velocity.x > 0)) velocity.x = 0;
      if ((pose.y === top && velocity.y < 0) || (pose.y === bottom && velocity.y > 0)) velocity.y = 0;
    }
    if (goal === wide && Math.abs(pose.zoom - 1) < .001 &&
        Math.abs(pose.x - wide.x) < 1 && Math.abs(pose.y - wide.y) < 1) {
      pose = {...wide};
      velocity = {x: 0, y: 0, zoom: 0};
    }
    return {...pose};
  }

  function focus(soldier, zoom, headroom = 24) {
    return {x: soldier.x, y: soldier.y - headroom, zoom};
  }

  function frame(game, now, elapsed, reducedMotion = false) {
    if (reducedMotion) {
      reset();
      return pose;
    }
    const dt = previousFrame === undefined ? 16 : clamp(now - previousFrame, 0, 45);
    previousFrame = now;

    const soldier = game.soldiers.find(candidate => candidate.id === game.active);
    const shells = game.projectiles.filter(projectile => trackedShells.has(projectile.type));
    const shell = shells[0];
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
      sequence = {turn: game.turn, launched: now, source: focus(source, 1.37, shell ? 74 : 24)};
    } else if (impact && previousSoldier && previousTurn !== game.turn && sequence?.turn !== previousTurn) {
      // A fast impact and the next turn can arrive in the same packet.
      sequence = {turn: previousTurn, launched: now - launchBeat, source: focus(previousSoldier, 1.37)};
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
      const impactEnd = sequence.impact ? sequence.impact.at + impactBeat : sequence.launched + 680;
      sequence.returnAt = Math.max(now, impactEnd);
    }

    let goal = wide;
    if (sequence.returnAt !== undefined && now >= sequence.returnAt) {
      if (now - sequence.returnAt < 440 && soldier?.hp && game.phase !== 'finished') {
        goal = focus(soldier, 1.10);
      } else if (now - sequence.returnAt > 1400) {
        sequence = undefined;
      }
    } else if (now - sequence.launched < launchBeat && game.phase !== 'finished') {
      goal = sequence.source;
    } else if (sequence.impact && shell?.type !== 'machine') {
      const {x, y} = sequence.impact;
      goal = {x, y: y - 35, zoom: 1.27};
    } else if (aircraft) {
      goal = {x: aircraft.x + clamp(elapsed, 0, .07) * 315, y: aircraft.y + 92, zoom: 1.16};
    } else if (shell || bomb) {
      // Keep the burst together when its first round lands and disappears.
      const subjects = shell?.type === 'machine' ? shells : [shell ?? bomb];
      const prediction = clamp(elapsed, 0, .07);
      const x = subjects.reduce((sum, p) => sum + p.x + (p.vx ?? 0) * (prediction + .10), 0) / subjects.length;
      const y = subjects.reduce((sum, p) => sum + p.y + (p.vy ?? 0) * (prediction + .06), 0) / subjects.length;
      goal = {x, y, zoom: shell?.type === 'grenade' ? 1.31 : 1.23};
    } else if (sequence.ray) {
      // A wide straight shot stays in one frame instead of making the camera race the tracer.
      const {x, y, x2, y2} = sequence.ray;
      const zoom = clamp(Math.min(width / (Math.abs(x2 - x) + 160), height / (Math.abs(y2 - y) + 145)), 1, 1.24);
      goal = {x: (x + x2) / 2, y: (y + y2) / 2 - 18, zoom};
    } else {
      // Out-of-bounds shots still leave a stable frame until the next turn.
      goal = pose;
    }
    if (goal !== wide && sequence && sequence.returnAt === undefined) {
      const fraction = clamp((now - sequence.launched - launchBeat) / followBlend, 0, 1);
      if (fraction < 1) {
        const blend = fraction * fraction * (3 - 2 * fraction);
        const {source} = sequence;
        goal = {
          x: source.x + (goal.x - source.x) * blend,
          y: source.y + (goal.y - source.y) * blend,
          zoom: source.zoom + (goal.zoom - source.zoom) * blend
        };
      }
    }
    return moveToward(goal, dt);
  }

  return {frame, reset};
}
