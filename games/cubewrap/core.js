(() => {
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const scale = (v, s) => v.map(x => x * s);
  const add = (a, b) => a.map((x, i) => x + b[i]);
  const sub = (a, b) => add(a, scale(b, -1));
  const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
  const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a];
  const unit = v => scale(v, 1 / Math.hypot(...v));
  const blend = (a, b, t) => add(a, scale(sub(b, a), t));
  const equal = (a, b) => dot(a, b) === 1;
  const faces = axes.flatMap(axis => [axis, scale(axis, -1)]);
  const faceNames = ['Right face', 'Left face', 'Top face', 'Bottom face', 'Front face', 'Back face'];
  const centerOf = (cell, size) => add(cell.p.map(x => x - (size - 1) / 2), scale(cell.n, .5));
  const cellKey = ({p, n}) => p.join(',') + '/' + n.join(',');

  function advance(head, direction, size) {
    const p = add(head.p, direction);
    if (p.every(value => value >= 0 && value < size)) {
      return {...head, p, direction};
    }
    // Fold the travel direction and the player's steering frame onto the adjoining face.
    const fold = v => sub(v, scale(add(direction, head.n), dot(v, direction)));
    return {p: head.p, n: direction, direction: scale(head.n, -1), right: fold(head.right), up: fold(head.up)};
  }

  function spawnFood(size, occupied, random = Math.random, reserved = []) {
    const options = 6 * size * size;
    const reservedKeys = new Set(reserved.map(cellKey).filter(key => !occupied.has(key)));
    const available = options - occupied.size - reservedKeys.size;
    if (available <= 0) return null;
    let pick = Math.floor(random() * available);
    for (const n of faces) {
      const faceAxis = n.findIndex(Boolean);
      const tangent = [0, 1, 2].filter(axis => axis !== faceAxis);
      for (let index = 0; index < size * size; index++) {
        const p = [0, 0, 0];
        p[faceAxis] = n[faceAxis] > 0 ? size - 1 : 0;
        p[tangent[0]] = index % size;
        p[tangent[1]] = Math.floor(index / size);
        const candidate = {p, n};
        const key = cellKey(candidate);
        if (!occupied.has(key) && !reservedKeys.has(key) && pick-- === 0) return candidate;
      }
    }
    return null;
  }

  function steering(head, input) {
    return {up: head.up, down: scale(head.up, -1), right: head.right, left: scale(head.right, -1)}[input];
  }

  const core = {axes, scale, add, sub, dot, cross, unit, blend, equal, faces, faceNames, centerOf, cellKey, advance, spawnFood, steering};
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  else window.cubewrapCore = core;
})();
