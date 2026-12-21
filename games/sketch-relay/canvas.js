export function clearCanvas(context) {
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
}

export function applyDrawing(context, op) {
  if (op.tool === 'clear') return clearCanvas(context);
  if (op.tool === 'fill') return fill(context, op.at, op.color);
  const color = op.tool === 'eraser' ? '#ffffff' : op.color;
  context.lineWidth = op.size;
  context.lineJoin = context.lineCap = 'round';
  context.strokeStyle = context.fillStyle = color;
  context.beginPath();
  context.arc(...op.at, op.size / 2, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.moveTo(...op.at);
  for (const at of op.to) context.lineTo(...at);
  context.stroke();
}

function fill(context, [x, y], color) {
  const {width, height} = context.canvas;
  const image = context.getImageData(0, 0, width, height);
  const {data} = image;
  const start = y * width + x;
  const offset = start * 4;
  const source = [...data.subarray(offset, offset + 3)];
  const value = Number.parseInt(color.slice(1), 16);
  const replacement = [value >> 16, value >> 8 & 255, value & 255];
  if (source.every((channel, index) => channel === replacement[index])) return;

  const queue = new Int32Array(width * height);
  const visited = new Uint8Array(queue.length);
  let end = 0;

  function visit(pixel) {
    if (visited[pixel]) return;
    visited[pixel] = 1;
    const i = pixel * 4;
    // Allow small color differences at antialiased edges.
    if (Math.abs(data[i] - source[0]) > 26 ||
        Math.abs(data[i + 1] - source[1]) > 26 ||
        Math.abs(data[i + 2] - source[2]) > 26) return;
    data.set(replacement, i);
    queue[end++] = pixel;
  }

  visit(start);
  for (let i = 0; i < end; i++) {
    const pixel = queue[i];
    const column = pixel % width;
    if (column > 0) visit(pixel - 1);
    if (column < width - 1) visit(pixel + 1);
    if (pixel >= width) visit(pixel - width);
    if (pixel < queue.length - width) visit(pixel + width);
  }
  context.putImageData(image, 0, 0);
}
