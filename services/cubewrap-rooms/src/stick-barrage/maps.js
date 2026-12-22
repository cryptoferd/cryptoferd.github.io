const maps = {
  mesa: {name: 'Red Mesa', description: 'Climb a high center ridge, or lob over it from the foothills.',
    profile: [404, 378, 397, 358, 317, 276, 271]},
  frost: {name: 'Frostline', description: 'Start on opposite shelves above a deep glacial basin.',
    profile: [320, 327, 314, 329, 386, 426, 438]},
  iron: {name: 'Ironworks', description: 'Two high berms flank a low corridor through the foundry.',
    profile: [397, 393, 366, 391, 320, 383, 406]},
  coast: {name: 'Breakwater', description: 'Trade angled shots across rolling ridges and pockets of cover.',
    profile: [365, 333, 357, 415, 392, 314, 340]},
  flat: {name: 'Parade Ground', description: 'An open, level field. The only cover comes from the craters.',
    profile: [380, 380]}
};

export const defaultMap = 'mesa';
export const mapIds = Object.keys(maps);
export const proceduralMap = 'generated';

function rng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function generateProfile(random) {
  const count = 9 + Math.floor(random() * 4);
  const points = [350 + random() * 45];
  for (let i = 1; i < count; i++) {
    const prev = points[i - 1];
    const desired = 245 + random() * 198;
    const edgeOffset = Math.min(i, count - 1 - i) * 15;
    const low = Math.max(245, prev - 72, 343 - edgeOffset);
    const high = Math.min(443, prev + 72, 398 + edgeOffset);
    // The outside edges stay within the spawn band. Deeper changes occur further in.
    points.push(Math.max(low, Math.min(high, desired)));
  }
  return points;
}

export function layout(id, columns = 240, cell = 4, seed = null) {
  const random = rng(seed ?? 0);
  const generated = id === proceduralMap;
  const baseline = (maps[id] ?? maps[defaultMap]).profile;
  const profile = generated ? generateProfile(random) :
    seed === null || id === 'flat' ? baseline : baseline.map(y => y + Math.round((random() - .5) * 24));
  return Array.from({length: columns}, (_, column) => {
    const position = generated ? (column + .5) / columns :
      Math.min(column + .5, columns - column - .5) / (columns / 2);
    const offset = position * (profile.length - 1);
    const index = Math.floor(offset);
    const blend = (1 - Math.cos((offset - index) * Math.PI)) / 2;
    return Math.round((profile[index] * (1 - blend) + profile[index + 1] * blend) / cell);
  });
}

export function sceneFor(id, seed) {
  const backdrops = ['mesa', 'frost', 'iron', 'coast'];
  return id === proceduralMap ? backdrops[seed % backdrops.length] : id;
}

export const mapsForClient = mapIds.map(id => {
  const {name, description} = maps[id];
  return {id, name, description, profile: layout(id).filter((_, index) => index % 8 === 0)};
});
