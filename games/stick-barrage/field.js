import {colors, figure, sky} from './art.js';

const width = 960, height = 552, cell = 4;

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

  function map(heights) {
    landscape = heights;
    ground.clearRect(0, 0, width, height);
    const soil = ground.createLinearGradient(0, 210, 0, height);
    soil.addColorStop(0, '#514c47');
    soil.addColorStop(.62, '#363746');
    soil.addColorStop(1, '#242634');
    for (const [i, y] of heights.entries()) {
      ground.fillStyle = soil;
      ground.fillRect(i * cell, y * cell, cell, height);
      ground.fillStyle = '#a5a595';
      ground.fillRect(i * cell, y * cell, cell, 3);
    }
    for (let i = 0; i < 770; i++) {
      const x = (i * 43) % width;
      const y = (i * 61 + i * i) % height;
      if (y <= landscape[Math.floor(x / cell)] * cell + 8) continue;
      ground.fillStyle = i % 6 === 0 ? '#c6bc972b' : '#0c142448';
      ground.fillRect(x, y, i % 11 === 0 ? 12 : 3, i % 7 === 0 ? 2.5 : 1.5);
    }
  }

  function holes(cuts) {
    ground.globalCompositeOperation = 'destination-out';
    ground.fillStyle = '#000';
    for (const [x, y, radius] of cuts) {
      for (let row = Math.max(0, Math.floor((y - radius) / cell)); row < Math.min(height / cell, Math.ceil((y + radius) / cell)); row++) {
        for (let col = Math.max(0, Math.floor((x - radius) / cell)); col < Math.min(width / cell, Math.ceil((x + radius) / cell)); col++) {
          if (((col + .5) * cell - x) ** 2 + ((row + .5) * cell - y) ** 2 < radius ** 2) {
            ground.fillRect(col * cell, row * cell, cell, cell);
          }
        }
      }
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

  function render(game, preview, now, elapsed) {
    ctx.drawImage(back, 0, 0);
    if (landscape) ctx.drawImage(terrain, 0, 0);
    const active = game.soldiers.find(s => s.id === game.active);
    if (preview && active?.hp) aim(active, preview.angle, preview.power, preview.target);
    for (const soldier of game.soldiers) {
      if (!soldier.hp) continue;
      const color = colors[soldier.team];
      const facing = soldier.id === active?.id && preview && active.type !== 'radio'
        ? (Math.cos(preview.angle * Math.PI / 180) >= 0 ? 1 : -1) : soldier.team === 0 ? 1 : -1;
      figure(ctx, soldier.x, soldier.y, color, facing, soldier.type,
        soldier.id === game.active && game.phase !== 'finished', Math.abs(soldier.vx) > 10 ? now / 55 : 0);
      ctx.fillStyle = '#17212b';
      ctx.fillRect(soldier.x - 11, soldier.y - 19, 22, 3);
      ctx.fillStyle = color;
      ctx.fillRect(soldier.x - 11, soldier.y - 19, soldier.hp * .22, 3);
    }
    for (const projectile of game.projectiles) {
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
      if (effect.type === 'blast') {
        const progress = Math.max(0, 1 - life / .57);
        ctx.globalAlpha = 1 - progress;
        circle(effect.x, effect.y, effect.radius * (.23 + .65 * progress), '#ffb061');
        circle(effect.x, effect.y, effect.radius * (.14 + .33 * progress), '#fff0b4');
      } else {
        ctx.globalAlpha = Math.min(1, life * 5);
        ctx.strokeStyle = effect.type === 'rail' ? '#9af8f7' : '#ffe4a5';
        ctx.lineWidth = effect.type === 'rail' ? 4 : 1.6;
        ctx.beginPath();
        ctx.moveTo(effect.x, effect.y);
        ctx.lineTo(effect.x2, effect.y2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  return {map, holes, render};
}
