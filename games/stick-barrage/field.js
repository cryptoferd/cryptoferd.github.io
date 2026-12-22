import {createCamera} from './camera.js';
import {colors, drawScenery, figure, loadScenery, sky} from './art.js';
import {createEffects} from './effects.js?v=camera';

const width = 960, height = 552, cell = 4;
const launchSpeed = {grenade: [100, 425], mortar: [155, 455], machine: [175, 460]};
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
  const effects = createEffects(ctx, solidAt, floorBelow);
  const camera = createCamera(width, height);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let projection = {x: 0, y: 0, zoom: 1};
  let previousFrame = 0;

  function solidAt(x, y) {
    return x >= 0 && x < width && y >= 0 && y < height &&
      terrainMask[Math.floor(y / cell) * columns + Math.floor(x / cell)] === 1;
  }

  function map(heights, id = 'mesa') {
    landscape = heights;
    for (let i = 0; i < terrainMask.length; i++) {
      terrainMask[i] = Number(Math.floor(i / columns) >= heights[i % columns]);
    }
    mapId = id;
    displays.clear();
    effects.clear();
    camera.reset();
    projection = {x: 0, y: 0, zoom: 1};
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
    if (launchSpeed[active.type]) {
      const [base, range] = launchSpeed[active.type];
      const speed = base + power * range;
      for (let t = .03; t < .54; t += .03) ctx.lineTo(x + dx * speed * t, y + dy * speed * t + 195 * t * t);
    } else {
      ctx.lineTo(x + dx * 100, y + dy * 100);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function floorBelow(x, y) {
    const col = Math.floor(x / cell);
    if (col < 0 || col >= columns) return height + 96;
    for (let row = Math.max(0, Math.floor(y / cell)); row < height / cell; row++) {
      if (terrainMask[row * columns + col]) return row * cell;
    }
    return height + 96;
  }

  function gunship(x, y, now) {
    ctx.save();
    ctx.translate(x, y + Math.sin(now * .008) * 2.4);
    ctx.globalAlpha = .65;
    for (let i = 0; i < 5; i++) {
      const tail = 33 + i * 10 + now % 50 * .1;
      circle(-tail, -3 + i * .2, 3 + i * 1.4, '#37363e88');
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(-32, -1);
    ctx.lineTo(-17, -1);
    ctx.lineTo(-12, -7);
    ctx.lineTo(8, -8);
    ctx.lineTo(21, -3);
    ctx.lineTo(25, 3);
    ctx.lineTo(14, 7);
    ctx.lineTo(-8, 8);
    ctx.lineTo(-18, 3);
    ctx.lineTo(-32, 3);
    ctx.closePath();
    ctx.fillStyle = '#252b34';
    ctx.strokeStyle = '#d1c6ad88';
    ctx.lineWidth = 1.1;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#95bcc6';
    ctx.fillRect(8, -5, 10, 4);
    ctx.fillStyle = '#4c5153';
    ctx.fillRect(-34, -8, 4, 10);
    ctx.fillRect(-2, -13, 3, 8);
    ctx.fillRect(-14, 8, 3, 4);
    ctx.fillRect(12, 6, 3, 6);
    ctx.fillRect(-16, 11, 34, 2);
    const reach = 10 + 26 * Math.abs(Math.cos(now * .043));
    ctx.strokeStyle = '#efe8db7c';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-reach, -14);
    ctx.lineTo(reach, -14);
    ctx.stroke();
    if (Math.floor(now / 330) % 2) circle(-30, 1, 2.1, '#ff9064');
    ctx.restore();
  }


  function drawBackdrop(y) {
    const shift = Math.round((height / 2 - y) * .40);
    if (shift > 0) ctx.drawImage(back, 0, 0, width, 1, 0, 0, width, shift);
    if (shift < 0) ctx.drawImage(back, 0, height - 1, width, 1, 0, height + shift, width, -shift);
    ctx.drawImage(back, 0, shift);
  }

  function worldPoint(clientX, clientY) {
    const bounds = canvas.getBoundingClientRect();
    const scale = Math.min(bounds.width / width, bounds.height / height);
    if (!scale) return null;
    const x = (clientX - bounds.left - (bounds.width - scale * width) / 2) / scale;
    const y = (clientY - bounds.top - (bounds.height - scale * height) / 2) / scale;
    if (x < 0 || x > width || y < 0 || y > height) return null;
    return {x: (x - projection.x) / projection.zoom, y: (y - projection.y) / projection.zoom};
  }

  function render(game, preview, now, elapsed) {
    effects.collect(game.effects, now, elapsed);
    const shake = effects.shake(now);
    const blend = previousFrame ? 1 - Math.exp(-Math.min(75, now - previousFrame) / 44) : 1;
    previousFrame = now;
    const view = camera.frame(game, now, elapsed, motion.matches);
    projection = {x: width / 2 - view.x * view.zoom + shake.x,
      y: height / 2 - view.y * view.zoom + shake.y, zoom: view.zoom};
    drawBackdrop(view.y);
    ctx.save();
    ctx.setTransform(view.zoom, 0, 0, view.zoom, projection.x, projection.y);
    if (landscape) ctx.drawImage(terrain, 0, 0);
    const active = game.soldiers.find(s => s.id === game.active);
    if (preview && active?.hp) aim(active, preview.angle, preview.power, preview.target);
    for (const soldier of game.soldiers) {
      if (!soldier.hp) continue;
      const color = colors[soldier.team];
      const display = displays.get(soldier.id) ?? {x: soldier.x, y: soldier.y};
      display.x += (soldier.x - display.x) * blend;
      display.y += (soldier.y - display.y) * blend;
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
      const prediction = Math.min(.064, elapsed);
      const x = projectile.x + (projectile.vx ?? 0) * prediction;
      const y = projectile.y + (projectile.vy ?? 0) * prediction;
      const dragX = (projectile.vx ?? 0) * .055;
      const dragY = (projectile.vy ?? 0) * .055;
      const trail = ctx.createLinearGradient(x - dragX, y - dragY, x, y);
      trail.addColorStop(0, '#ffe0a000');
      trail.addColorStop(1, '#ffc87c9c');
      ctx.beginPath();
      ctx.moveTo(x - dragX, y - dragY);
      ctx.lineTo(x, y);
      ctx.strokeStyle = trail;
      const bullet = projectile.type === 'machine';
      ctx.lineWidth = bullet ? 1.8 : 2.5;
      ctx.stroke();
      if (bullet) {
        circle(x, y, 2.15, '#ffe6a4');
        continue;
      }
      circle(x, y, projectile.type === 'bomb' ? 4 : 5, '#131b26');
      circle(x - 1.2, y - 1.3, 2, '#ffdc85');
    }
    if (game.air) gunship(game.air.x + Math.min(.07, elapsed) * 315, game.air.y, now);
    effects.draw();
    ctx.restore();
  }

  return {map, holes, render, worldPoint};
}
