export const colors = ['#9bd7ff', '#ff946c'];
const backgrounds = new Map();

export function sceneryUrl(id) {
  return new URL('./assets/' + id + '.webp', import.meta.url).href;
}

export function loadScenery(id) {
  if (!backgrounds.has(id)) {
    const pending = new Promise(resolve => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = sceneryUrl(id);
    });
    backgrounds.set(id, pending);
  }
  return backgrounds.get(id);
}

export function drawScenery(ctx, image, width, height) {
  const scale = Math.max(width / image.width, height / image.height);
  const w = image.width * scale, h = image.height * scale;
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  const haze = ctx.createLinearGradient(0, 0, 0, height);
  haze.addColorStop(0, '#131a2a24');
  haze.addColorStop(.65, '#141b2b08');
  haze.addColorStop(1, '#0d132f8c');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, width, height);
}

function path(ctx, points, color, close = false, width = 2) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  if (close) {
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

export function sky(ctx, width, height) {
  const horizon = ctx.createLinearGradient(0, 0, 0, height);
  horizon.addColorStop(0, '#142639');
  horizon.addColorStop(.67, '#53515c');
  horizon.addColorStop(1, '#302637');
  ctx.fillStyle = horizon;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.scale(width / 960, height / 552);
  ctx.beginPath();
  ctx.arc(700, 162, 89, 0, Math.PI * 2);
  ctx.fillStyle = '#ffc57a';
  ctx.fill();
  for (let i = 0; i < 32; i++) {
    ctx.fillStyle = i % 5 === 0 ? '#e4c694a8' : '#ded0c555';
    ctx.fillRect((i * 177 + 41) % 955, (i * 63 + 15) % 245, i % 5 === 0 ? 3 : 1.5, i % 5 === 0 ? 3 : 1.5);
  }
  path(ctx, [[0, 315], [137, 225], [243, 287], [359, 202], [471, 255], [587, 187],
    [673, 233], [801, 255], [908, 176], [960, 207], [960, 552], [0, 552]], '#394552', true);
  path(ctx, [[0, 354], [133, 303], [256, 337], [392, 283], [505, 311], [624, 261],
    [746, 294], [828, 321], [960, 260], [960, 552], [0, 552]], '#2a3948', true);
  ctx.restore();
}

export function figure(ctx, x, y, color, facing = 1, klass = 'sniper', active = false, motion = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  const stride = Math.sin(motion) * 5;
  const ink = '#111827';
  const edge = '#dbe3e59e';
  const shin = [[0, 3], [5 - stride, 8], [8 - stride, 13]];
  const leg = [[0, 3], [-4 + stride, 9], [-8 + stride, 13]];
  path(ctx, shin, edge, false, 5);
  path(ctx, shin, ink, false, 3.5);
  path(ctx, leg, edge, false, 5);
  path(ctx, leg, ink, false, 3.5);
  path(ctx, [[-4, -5], [5, -6], [4, 1], [0, 5], [-4, 0]], ink, true);
  path(ctx, [[-3, -5], [4, -5], [3, -1], [-3, -1]], color, true);
  ctx.beginPath();
  ctx.arc(0, -11.5, 6.7, 0, Math.PI * 2);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.fill();
  path(ctx, [[-6, -12.5], [-4.5, -16], [1, -17.2], [6.3, -13.2], [6.9, -11], [2, -11], [-1, -12.6]], color, true);
  path(ctx, [[2, -10.5], [6.5, -10.5]], '#ecfff5', false, 1.15);
  path(ctx, [[-3, -4], [0, -.5], [8, -5]], edge, false, 3.4);
  path(ctx, [[-3, -4], [0, -.5], [8, -5]], ink, false, 2.1);
  if (klass === 'radio') {
    path(ctx, [[-7, 3], [-7, -7], [-5, -14]], ink, false, 3.4);
    path(ctx, [[-7, -3], [-7, -8], [-5, -14]], color, false, 1.15);
  } else if (klass === 'grenade') {
    ctx.fillStyle = '#ffd278';
    ctx.fillRect(7, -7, 3.7, 4.2);
  } else {
    const length = klass === 'rail' || klass === 'sniper' ? 19 : 14;
    const tip = klass === 'mortar' ? -13 : -5;
    path(ctx, [[5, -4], [length, tip]], edge, false, 4);
    path(ctx, [[5, -4], [length, tip]], ink, false, 2.8);
    if (klass === 'rail') path(ctx, [[8, -5], [length, -5]], color, false, 1.4);
    if (klass === 'machine') path(ctx, [[7, -3], [8, .5], [11, 1]], ink, false, 2.5);
  }
  ctx.restore();
  if (active) path(ctx, [[x - 4, y - 33], [x + 4, y - 33], [x, y - 27]], color, true);
}
