import {colors, drawScenery, figure, loadScenery, sky} from './art.js';

const width = 960, height = 552, cell = 4;
const groundPalettes = {
  mesa: ['#b76f55', '#644053', '#302737', '#fab580'],
  frost: ['#afd3e5', '#456484', '#23304b', '#e0faff'],
  iron: ['#92969a', '#455065', '#262b3c', '#c4a899'],
  coast: ['#7d9b74', '#425c61', '#233a49', '#b7d3b0'],
  flat: ['#ac8b58', '#655546', '#3a322b', '#f2dca0']
};

export function createField(canvas) {
  const ctx = canvas.getContext('2d');
  const terrain = document.createElement('canvas');
  terrain.width = width;
  terrain.height = height;
  const ground = terrain.getContext('2d');
  const back = document.createElement('canvas');
  back.width = width;
  back.height = height;
  sky(back.getContext('2d'), width, height);
  let landscape;
  let mapId;
  let palette;
  const displays = new Map();
  const terrainMask = new Uint8Array(width * height / (cell * cell));
  const columns = width / cell;

  function map(heights, id = 'mesa') {
    landscape = heights;
    for (let i = 0; i < terrainMask.length; i++) {
      terrainMask[i] = Number(Math.floor(i / columns) >= heights[i % columns]);
    }
    mapId = id;
    displays.clear();
    palette = groundPalettes[id] ?? groundPalettes.mesa;
    const backdrop = back.getContext('2d');
    sky(backdrop, width, height);
    loadScenery(id).then(image => {
      if (image && id === mapId) drawScenery(backdrop, image, width, height);
    });
    ground.clearRect(0, 0, width, height);
    const soil = ground.createLinearGradient(0, 260, 0, height);
    soil.addColorStop(0, palette[0]);
    soil.addColorStop(.53, palette[1]);
    soil.addColorStop(1, palette[2]);
    for (const [i, y] of heights.entries()) {
      const x = i * cell, top = y * cell;
      ground.fillStyle = soil;
      ground.fillRect(x, top, cell, height);
      ground.fillStyle = palette[0];
      ground.fillRect(x, top + 2, cell, 4 + (i * 71 % 7));
      ground.fillStyle = palette[3];
      ground.fillRect(x, top, cell, 2);
      const stratum = top + 22 + Math.sin(i / 13) * 12 + Math.cos(i / 5) * 3;
      ground.fillStyle = '#13152538';
      ground.fillRect(x, stratum, cell, 4 + i % 3);
      ground.fillStyle = '#fce3c723';
      ground.fillRect(x, stratum + 6, cell, 1);
      ground.fillStyle = '#15172970';
      ground.fillRect(x, top + 70 + Math.sin(i / 9) * 8, cell, 4);
    }
    ground.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 1810; i++) {
      const x = (i * 43) % width;
      const y = (i * 61 + i * i) % height;
      if (y <= landscape[Math.floor(x / cell)] * cell + 4) continue;
      const size = i % 13 === 0 ? 7 : 1 + i % 3;
      ground.fillStyle = i % 6 === 0 ? '#f3cdbb4b' : '#16172950';
      ground.beginPath();
      ground.moveTo(x, y);
      ground.lineTo(x + size, y - size / 3);
      ground.lineTo(x + size * 1.5, y + size / 3);
      ground.lineTo(x - size / 3, y + size / 2);
      ground.fill();
    }
    ground.globalCompositeOperation = 'source-over';
  }

  function holes(cuts) {
    ground.globalCompositeOperation = 'destination-out';
    ground.fillStyle = '#000';
    for (const [x, y, radius] of cuts) {
      for (let row = Math.max(0, Math.floor((y - radius) / cell)); row < Math.min(height / cell, Math.ceil((y + radius) / cell)); row++) {
        for (let col = Math.max(0, Math.floor((x - radius) / cell)); col < Math.min(width / cell, Math.ceil((x + radius) / cell)); col++) {
          if (((col + .5) * cell - x) ** 2 + ((row + .5) * cell - y) ** 2 < radius ** 2) {
            terrainMask[row * columns + col] = 0;
            ground.fillRect(col * cell, row * cell, cell, cell);
          }
        }
      }
    }
    ground.globalCompositeOperation = 'source-atop';
    for (const [x, y, radius] of cuts) {
      ground.beginPath();
      ground.arc(x, y, radius + 2, 0, Math.PI * 2);
      ground.lineWidth = 3.3;
      ground.strokeStyle = palette[3] + '9c';
      ground.stroke();
      ground.beginPath();
      ground.arc(x, y, radius + 5, 0, Math.PI * 2);
      ground.lineWidth = 2;
      ground.strokeStyle = '#15142371';
      ground.stroke();
    }
    ground.globalCompositeOperation = 'source-over';
  }

  function circle(x, y, radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function aim(active, angle, power, target) {
    ctx.strokeStyle = '#ffedb7d4';
    ctx.fillStyle = '#ffedb7';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    if (active.type === 'radio') {
      ctx.moveTo(target, 73);
      ctx.lineTo(target, height);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(target - 114, 73);
      ctx.lineTo(target + 114, 73);
      ctx.stroke();
      return;
    }
    const a = angle * Math.PI / 180;
    const dx = Math.cos(a), dy = -Math.sin(a);
    const x = active.x + dx * 17, y = active.y - 4 + dy * 17;
    ctx.moveTo(x, y);
    if (active.type === 'mortar' || active.type === 'grenade') {
      const speed = (active.type === 'mortar' ? 155 : 100) + power * (active.type === 'mortar' ? 455 : 425);
      for (let t = .03; t < .54; t += .03) ctx.lineTo(x + dx * speed * t, y + dy * speed * t + 195 * t * t);
    } else {
      ctx.lineTo(x + dx * 100, y + dy * 100);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function blast(effect, life) {
    const progress = Math.max(0, 1 - life / .57);
    const radius = effect.radius * (.26 + .68 * progress);
    const {x, y} = effect;
    const hot = ctx.createRadialGradient(x, y, 0, x, y, radius);
    hot.addColorStop(0, '#fff9da');
    hot.addColorStop(.23, '#ffd48fb5');
    hot.addColorStop(.6, '#ff8b537a');
    hot.addColorStop(1, '#c1473210');
    ctx.globalAlpha = 1 - progress;
    circle(x, y, radius, hot);
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.05, 0, Math.PI * 2);
    ctx.strokeStyle = '#fbc97e99';
    ctx.lineWidth = 2 - progress;
    ctx.stroke();
    for (let i = 0; i < 17; i++) {
      const angle = effect.id * .87 + i * 2.3999;
      const speed = radius * (.57 + ((i * 17) % 13) / 14);
      const px = x + Math.cos(angle) * speed * progress;
      const py = y + Math.sin(angle) * speed * progress + progress * progress * 16;
      const size = 1 + (i % 4) * .62;
      circle(px, py, size, i % 3 === 0 ? '#ffae60' : '#fff2b0');
      if (i % 3 === 0 && progress > .21) {
        ctx.globalAlpha = (1 - progress) * .37;
        circle(px, py - 6 * progress, 4 + 10 * progress, '#423237');
        ctx.globalAlpha = 1 - progress;
      }
    }
  }

  function tracer(effect, life) {
    const rail = effect.type === 'rail';
    ctx.globalAlpha = Math.min(1, life * 5);
    ctx.beginPath();
    ctx.moveTo(effect.x, effect.y);
    ctx.lineTo(effect.x2, effect.y2);
    ctx.strokeStyle = rail ? '#61f7f374' : '#f8ae5f6a';
    ctx.lineWidth = rail ? 8 : 3.2;
    ctx.stroke();
    ctx.strokeStyle = rail ? '#dcfffb' : '#fff3c4';
    ctx.lineWidth = rail ? 2.5 : 1.1;
    ctx.stroke();
    if (effect.type !== 'shrapnel') {
      circle(effect.x, effect.y, 2 + life * 7, '#ffe6a8');
    }
  }

  function floorBelow(x, y) {
    const col = Math.floor(x / cell);
    if (col < 0 || col >= columns) return height + 96;
    for (let row = Math.max(0, Math.floor(y / cell)); row < height / cell; row++) {
      if (terrainMask[row * columns + col]) return row * cell;
    }
    return height + 96;
  }

  function death(effect, life) {
    const t = 1.14 - life;
    const teamColor = colors[effect.team];
    ctx.globalAlpha = Math.min(1, life * 3.7);
    if (effect.cause === 'shot') {
      const direction = Math.sign(effect.vx) || (effect.team === 0 ? -1 : 1);
      const lean = 1 - Math.pow(1 - Math.min(1, t * 3.8), 2);
      const x = effect.x + direction * lean * 13;
      const start = effect.y + 13;
      const drop = Math.max(0, floorBelow(x, start - 20) - start);
      ctx.save();
      ctx.translate(x, start - lean * 4 + Math.min(drop, t * t * 190));
      ctx.rotate(direction * (lean * 1.46));
      figure(ctx, 0, -13, teamColor, -direction, effect.soldierType);
      ctx.restore();
      return;
    }
    for (let i = 0; i < 8; i++) {
      const spread = effect.id * 1.17 + i * 2.3999;
      const vx = effect.vx * .56 + Math.cos(spread) * (68 + i * 7);
      const vy = Math.min(-62, effect.vy * .61 - 38) + Math.sin(spread) * 55;
      const x = effect.x + vx * t;
      const start = effect.y - 10 + i * 2.1;
      const y = Math.min(start + vy * t + t * t * 230, floorBelow(x, start - 12) - 2);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spread + (i % 2 ? 1 : -1) * (5 + i * .8) * t);
      ctx.fillStyle = '#151e2d';
      ctx.strokeStyle = '#ebedf18c';
      ctx.lineWidth = .8;
      if (i === 0) {
        ctx.beginPath();
        ctx.arc(0, 0, 5.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = teamColor;
        ctx.fillRect(-5, -3, 10, 2.6);
      } else {
        const length = i === 1 ? 9 : 4 + (i * 13 % 7);
        const wide = i === 1 ? 4.5 : 2.3;
        ctx.fillRect(-length / 2, -wide / 2, length, wide);
        ctx.strokeRect(-length / 2, -wide / 2, length, wide);
        if (i < 3) {
          ctx.fillStyle = teamColor;
          ctx.fillRect(-length / 2, -wide / 2, length / 2, wide);
        }
      }
      ctx.restore();
    }
  }


  function render(game, preview, now, elapsed) {
    ctx.drawImage(back, 0, 0);
    if (landscape) ctx.drawImage(terrain, 0, 0);
    const active = game.soldiers.find(s => s.id === game.active);
    if (preview && active?.hp) aim(active, preview.angle, preview.power, preview.target);
    for (const soldier of game.soldiers) {
      if (!soldier.hp) continue;
      const color = colors[soldier.team];
      const display = displays.get(soldier.id) ?? {x: soldier.x, y: soldier.y};
      display.x += (soldier.x - display.x) * .29;
      display.y += (soldier.y - display.y) * .29;
      displays.set(soldier.id, display);
      const facing = soldier.id === active?.id && preview && active.type !== 'radio'
        ? (Math.cos(preview.angle * Math.PI / 180) >= 0 ? 1 : -1) : soldier.team === 0 ? 1 : -1;
      figure(ctx, display.x, display.y, color, facing, soldier.type,
        soldier.id === game.active && game.phase !== 'finished', Math.abs(soldier.vx) > 10 ? now / 55 : 0);
      ctx.fillStyle = '#17212b';
      ctx.fillRect(display.x - 12, display.y - 23, 22, 3);
      ctx.fillStyle = color;
      ctx.fillRect(display.x - 12, display.y - 23, soldier.hp * .22, 3);
    }
    for (const projectile of game.projectiles) {
      const dragX = (projectile.vx ?? 0) * .044;
      const dragY = (projectile.vy ?? 0) * .044;
      const trail = ctx.createLinearGradient(projectile.x - dragX, projectile.y - dragY, projectile.x, projectile.y);
      trail.addColorStop(0, '#ffe0a000');
      trail.addColorStop(1, '#ffc87c9c');
      ctx.beginPath();
      ctx.moveTo(projectile.x - dragX, projectile.y - dragY);
      ctx.lineTo(projectile.x, projectile.y);
      ctx.strokeStyle = trail;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      circle(projectile.x, projectile.y, projectile.type === 'bomb' ? 4 : 5, '#131b26');
      circle(projectile.x - 1.2, projectile.y - 1.3, 2, '#ffdc85');
    }
    if (game.air) {
      const {x, y} = game.air;
      ctx.fillStyle = '#151d2a';
      ctx.fillRect(x - 21, y - 4, 44, 9);
      ctx.fillRect(x - 12, y + 2, 23, 10);
      ctx.fillRect(x - 31, y - 1, 15, 3);
      ctx.fillRect(x - 29, y - 8, 4, 8);
      ctx.fillStyle = '#9ac8d0';
      ctx.fillRect(x + 4, y - 3, 13, 4);
      ctx.strokeStyle = '#dad6c78f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 33, y - 10);
      ctx.lineTo(x + 31, y - 10);
      ctx.stroke();
    }
    for (const effect of game.effects) {
      const life = Math.max(0, effect.life - elapsed);
      if (!life) continue;
      if (effect.type === 'blast') blast(effect, life);
      else if (effect.type === 'death') death(effect, life);
      else if (effect.type === 'damage') {
        ctx.globalAlpha = Math.min(1, life * 3);
        const x = effect.x + (effect.id % 3 - 1) * 10;
        const y = effect.y - (1 - life / .85) * 24;
        ctx.textAlign = 'center';
        ctx.font = '800 14px system-ui, sans-serif';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#171926';
        ctx.fillStyle = '#ffe1a0';
        ctx.strokeText('−' + effect.amount, x, y);
        ctx.fillText('−' + effect.amount, x, y);
      } else {
        tracer(effect, life);
      }
      ctx.globalAlpha = 1;
    }
  }

  return {map, holes, render};
}
