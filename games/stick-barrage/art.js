export const colors = ['#65e1e2', '#ff8d87'];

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
  ctx.strokeStyle = '#0c1421';
  ctx.fillStyle = '#0c1421';
  ctx.lineCap = ctx.lineJoin = 'round';
  const stride = Math.sin(motion) * 4;
  path(ctx, [[0, -5], [0, 5], [-4 + stride, 10], [-8 + stride, 13]], '#0c1421', false, 3.2);
  path(ctx, [[0, 5], [6 - stride, 9], [7 - stride, 13]], '#0c1421', false, 3.2);
  path(ctx, [[-4, -4], [4, -.3], [10, -4]], '#0c1421', false, 3);
  ctx.beginPath();
  ctx.arc(0, -11, 5.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillRect(-5.2, -13, 10.5, 2.7);
  ctx.fillRect(-2.7, -5.5, 5.4, 4.8);
  if (klass === 'radio') {
    path(ctx, [[-6, 3], [-6, -6], [-7, -13]], color, false, 1.8);
  } else if (klass === 'grenade') {
    ctx.fillRect(7, -6, 3.7, 4);
  } else {
    const length = klass === 'rail' || klass === 'sniper' ? 17 : 13;
    path(ctx, [[6, -4], [length, klass === 'mortar' ? -11 : -5]], '#0c1421', false, 3.5);
    if (klass === 'rail') path(ctx, [[7, -5], [length, -5]], color, false, 1.3);
  }
  ctx.restore();
  if (active) path(ctx, [[x - 4, y - 25], [x + 4, y - 25], [x, y - 19]], color, true);
}

export function paintPoster(canvas) {
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(canvas.width / 720, canvas.height / 800);
  sky(ctx, 720, 800);
  path(ctx, [[0, 520], [88, 466], [191, 492], [237, 570], [290, 591], [327, 800], [0, 800]], '#131d2e', true);
  path(ctx, [[720, 520], [640, 479], [558, 519], [516, 583], [468, 617], [440, 800], [720, 800]], '#131d2e', true);
  path(ctx, [[0, 520], [88, 466], [191, 492], [237, 570], [290, 591]], '#75a99e', false, 5);
  path(ctx, [[720, 520], [640, 479], [558, 519], [516, 583], [468, 617]], '#b17f80', false, 5);
  path(ctx, [[329, 578], [354, 563], [371, 522], [391, 561], [437, 547], [411, 584],
    [443, 608], [390, 605], [374, 651], [355, 607], [317, 623], [335, 595]], '#e57a62', true);
  path(ctx, [[344, 586], [368, 581], [374, 558], [389, 578], [413, 570], [399, 591], [415, 608], [378, 600],
    [369, 625], [360, 601]], '#ffdc85', true);
  ctx.setLineDash([7, 10]);
  ctx.beginPath();
  ctx.moveTo(164, 389);
  ctx.quadraticCurveTo(333, 35, 536, 385);
  ctx.strokeStyle = '#f6dfadbd';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.setLineDash([]);
  for (const [x, y, scale, team, type] of [[133, 420, 4.6, 0, 'mortar'], [53, 465, 2.9, 0, 'radio'],
    [602, 463, 4.15, 1, 'rail'], [664, 481, 2.6, 1, 'sniper']]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    figure(ctx, 0, 0, colors[team], team ? -1 : 1, type);
    ctx.restore();
  }
  path(ctx, [[548, 447], [300, 405]], '#ff8d879c', false, 4.5);
  ctx.restore();
}

for (const canvas of document.querySelectorAll('canvas[data-barrage-art]')) paintPoster(canvas);
