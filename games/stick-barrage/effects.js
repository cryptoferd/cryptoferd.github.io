import {colors, figure} from './art.js';

const TAU = Math.PI * 2;
const originalLife = {blast: .57, death: 1.14, damage: .85, rail: .47, sniper: .47, 'machine-muzzle': .14, 'bullet-impact': .27, shrapnel: .4};

function makeParticles(effect, count, detached) {
  return Array.from({length: count}, (_, i) => {
    const angle = effect.id * 1.43 + i * 2.39996;
    const speed = detached ? 45 + i * 12 : 48 + (i * 37 % 142);
    return {
      x: effect.x + Math.cos(angle) * 4,
      y: effect.y + (detached ? i * 2 - 12 : 0),
      vx: (effect.vx ?? 0) * .55 + Math.cos(angle) * speed,
      vy: (effect.vy ?? -58) * .56 - 28 - Math.abs(Math.sin(angle)) * speed,
      angle, spin: (i % 2 ? 1 : -1) * (4 + i % 7),
      size: detached ? 3 + i % 5 : 1 + (i * 7 % 9) / 3,
      ember: !detached && i % 3 !== 0
    };
  });
}

export function createEffects(ctx, solidAt, floorBelow) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const live = [];
  let lastId = 0;

  function collect(effects, now, elapsed) {
    for (const effect of effects) {
      if (effect.id <= lastId) continue;
      lastId = effect.id;
      const start = now - (Math.max(0, (originalLife[effect.type] ?? .4) - effect.life) + elapsed) * 1000;
      const duration = effect.type === 'blast' ? 1.64 : effect.type === 'death' ? 1.67 : originalLife[effect.type] ?? .4;
      const event = {...effect, start, duration, elapsed: 0};
      if (effect.type === 'bullet-impact') event.pieces = makeParticles(effect, 4, false);
      if (effect.type === 'blast') event.pieces = makeParticles(effect, reduced.matches ? 8 : 24, false);
      if (effect.type === 'death' && effect.cause === 'blast') event.pieces = makeParticles(effect, 8, true);
      if (effect.type === 'death' && effect.cause === 'shot') {
        event.pieces = makeParticles(effect, 1, true);
        event.pieces[0].vx *= .68;
        event.pieces[0].vy *= .44;
      }
      live.push(event);
    }
    for (let i = live.length - 1; i >= 0; i--) {
      const event = live[i];
      event.age = Math.max(0, (now - event.start) * .001);
      if (event.age >= event.duration) live.splice(i, 1);
      else if (event.pieces) advance(event);
    }
  }

  function advance(event) {
    while (event.elapsed < event.age) {
      const dt = Math.min(1 / 100, event.age - event.elapsed);
      for (const piece of event.pieces) {
        if (piece.rest) continue;
        piece.vy += 345 * dt;
        const x = piece.x + piece.vx * dt, y = piece.y + piece.vy * dt;
        if (solidAt(x, piece.y)) piece.vx *= -.46;
        else piece.x = x;
        if (solidAt(piece.x, y) && piece.vy > 0) {
          piece.vy *= -.31;
          piece.vx *= .56;
          piece.spin *= .57;
          if (Math.abs(piece.vy) < 19 && Math.abs(piece.vx) < 14) piece.rest = true;
        } else {
          piece.y = y;
        }
        piece.angle += piece.spin * dt;
      }
      event.elapsed += dt;
    }
  }

  function disk(x, y, radius, fill) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function shake(now) {
    if (reduced.matches) return {x: 0, y: 0};
    const amount = Math.min(3.2, live.reduce((peak, e) => e.type === 'blast'
      ? Math.max(peak, Math.max(0, 1 - e.age * 4.2) * e.radius * .038) : peak, 0));
    return {x: Math.sin(now * .045) * amount, y: Math.cos(now * .057) * amount * .6};
  }

  function smoke(event) {
    const {x, y, age, radius} = event;
    for (let i = 0; i < 7; i++) {
      const phase = Math.max(0, age - i * .026);
      if (phase <= 0) continue;
      const drift = Math.sin(event.id * 2.1 + i * 2.38);
      const size = radius * (.105 + phase * .20) * (1 - i * .052);
      ctx.globalAlpha = Math.min(.51, phase * 3) * (1 - age / event.duration);
      disk(x + drift * phase * radius * .62, y - phase * (23 + i * 9) + radius * .06, size,
        i % 3 ? '#544743' : '#8a7161');
    }
  }

  function explosion(event) {
    const {x, y, radius, age} = event;
    if (age < .56) {
      const p = age / .56;
      const sweep = Math.sqrt(p) * radius * .93 + radius * .17;
      const core = radius * (.16 + Math.sin(Math.PI * p) * .41);
      const light = ctx.createRadialGradient(x, y, 0, x, y, core);
      light.addColorStop(0, '#fff9d7');
      light.addColorStop(.28, '#fff1aa');
      light.addColorStop(.60, '#f4a652c7');
      light.addColorStop(1, '#e2582600');
      ctx.globalAlpha = 1 - p;
      disk(x, y, core, light);
      ctx.beginPath();
      ctx.ellipse(x, y, sweep, sweep * .80, 0, 0, TAU);
      ctx.strokeStyle = '#ffdfa993';
      ctx.lineWidth = 2.2 - p;
      ctx.stroke();
      if (p < .44) {
        for (let i = 0; i < 6; i++) {
          const angle = event.id + i * 1.0472;
          ctx.globalAlpha = (1 - p / .44) * .84;
          disk(x + Math.cos(angle) * sweep * .43, y + Math.sin(angle) * sweep * .32,
            Math.max(1, core * (.41 + i * .037)), i % 2 ? '#ffc36d' : '#fff6bb');
        }
      }
    }
    for (const piece of event.pieces) {
      ctx.globalAlpha = (1 - age / event.duration) * (piece.ember ? .83 : .94);
      if (piece.ember) {
        ctx.strokeStyle = age < .38 ? '#fff1aa' : '#f6a347';
        ctx.lineWidth = piece.size * .63;
        ctx.beginPath();
        ctx.moveTo(piece.x, piece.y);
        ctx.lineTo(piece.x - piece.vx * .032, piece.y - piece.vy * .032);
        ctx.stroke();
      } else {
        ctx.save();
        ctx.translate(piece.x, piece.y);
        ctx.rotate(piece.angle);
        ctx.fillStyle = '#6b4935';
        ctx.fillRect(-piece.size, -piece.size, piece.size * 2, piece.size * 1.4);
        ctx.restore();
      }
    }
  }

  function debris(piece, i, teamColor) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.angle);
    if (i === 0) {
      disk(0, 0, 5.5, '#151b27');
      ctx.fillStyle = teamColor;
      ctx.fillRect(-5, -3, 10, 2.6);
    } else {
      const length = i === 1 ? 11 : 5 + i * 2 % 6;
      const wide = i === 1 ? 5 : 2.5;
      ctx.fillStyle = '#171e28';
      ctx.fillRect(-length / 2, -wide / 2, length, wide);
      ctx.strokeStyle = '#f2dbb164';
      ctx.lineWidth = .65;
      ctx.strokeRect(-length / 2, -wide / 2, length, wide);
      if (i === 1) {
        ctx.fillStyle = teamColor;
        ctx.fillRect(-length / 2, -wide / 2, length / 2, wide);
      }
    }
    ctx.restore();
  }

  function death(event) {
    const {x, y, age, team, soldierType, vx} = event;
    const teamColor = colors[team];
    ctx.globalAlpha = Math.min(1, (event.duration - age) * 2.4);
    if (event.cause === 'blast') {
      event.pieces.forEach((p, i) => debris(p, i, teamColor));
      return;
    }
    const direction = Math.sign(vx) || (team === 0 ? -1 : 1);
    const fall = Math.max(0, Math.min(1, (age - .08) / .29));
    const collapse = (1 - (1 - fall) ** 2) * 1.45;
    const slide = direction * Math.min(23, 39 * age);
    const ground = floorBelow(x + slide, y - 6);
    const drop = Math.min(Math.max(0, ground - y - 13), 200 * age * age);
    ctx.save();
    ctx.translate(x + slide, y + 13 + drop - fall * 5);
    ctx.rotate(direction * (collapse + .15 * Math.max(0, Math.sin(fall * Math.PI))));
    figure(ctx, 0, -13, teamColor, -direction, soldierType);
    ctx.restore();
    if (age > .10) debris(event.pieces[0], 3, teamColor);
  }

  function tracer(event) {
    const {x, y, x2, y2, age, duration, type} = event;
    const rail = type === 'rail';
    const shrapnel = type === 'shrapnel';
    ctx.globalAlpha = Math.max(0, 1 - age / duration);
    ctx.strokeStyle = rail ? '#71eeff85' : '#f9ae597a';
    ctx.lineWidth = rail ? 9 : shrapnel ? 2.5 : 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = rail ? '#e1fbff' : '#fff4cb';
    ctx.lineWidth = rail ? 2.7 : 1.15;
    ctx.stroke();
    if (shrapnel || age > .11) return;
    const angle = Math.atan2(y2 - y, x2 - x);
    const radius = (rail ? 15 : type === 'sniper' ? 19 : 10) * (1 - age / .14);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = rail ? '#d5faff' : '#ffe6a5';
    ctx.beginPath();
    ctx.moveTo(-radius * .21, 0);
    ctx.lineTo(radius * .4, -radius * .37);
    ctx.lineTo(radius * 1.4, 0);
    ctx.lineTo(radius * .4, radius * .37);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function hit({x, y, age, id, amount}) {
    ctx.globalAlpha = Math.min(1, (.85 - age) * 3.4);
    ctx.textAlign = 'center';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.strokeStyle = '#191926';
    ctx.fillStyle = '#ffe3a4';
    ctx.lineWidth = 3;
    const offset = (id % 3 - 1) * 12;
    ctx.strokeText('−' + amount, x + offset, y - age * 29);
    ctx.fillText('−' + amount, x + offset, y - age * 29);
    if (age < .16) {
      ctx.globalAlpha = 1 - age / .16;
      for (let i = 0; i < 4; i++) {
        const angle = id * 1.93 + i * TAU / 4;
        disk(x + Math.sin(angle) * age * 92, y + 22 + Math.cos(angle) * age * 92, 1.4, '#ffd888');
      }
    }
  }

  function draw() {
    for (const event of live) {
      if (event.type === 'blast') smoke(event);
      ctx.globalAlpha = 1;
    }
    for (const event of live) {
      switch (event.type) {
        case 'blast': explosion(event); break;
        case 'death': death(event); break;
        case 'damage': hit(event); break;
        case 'bullet-impact':
          ctx.globalAlpha = 1 - event.age / event.duration;
          for (const piece of event.pieces) disk(piece.x, piece.y, 1.25, '#ffe4a2');
          break;
        default: tracer(event);
      }
      ctx.globalAlpha = 1;
    }
  }

  return {collect, shake, draw, clear() { live.length = 0; lastId = 0; }};
}
