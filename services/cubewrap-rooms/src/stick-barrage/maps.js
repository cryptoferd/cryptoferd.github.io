const maps = {
  mesa: {name: 'Red Mesa', description: 'Climb a high center ridge, or lob over it from the foothills.',
    profile: [404, 378, 397, 358, 317, 276, 271]},
  frost: {name: 'Frostline', description: 'Start on opposite shelves above a deep glacial basin.',
    profile: [320, 327, 314, 329, 386, 426, 438]},
  iron: {name: 'Ironworks', description: 'Two high berms flank a low corridor through the foundry.',
    profile: [397, 393, 366, 391, 320, 383, 406]},
  coast: {name: 'Breakwater', description: 'Trade angled shots across rolling ridges and pockets of cover.',
    profile: [365, 333, 357, 415, 392, 314, 340]}
};

export const defaultMap = 'mesa';
export const mapIds = Object.keys(maps);

export function layout(id, columns = 240, cell = 4) {
  const {profile} = maps[id] ?? maps[defaultMap];
  return Array.from({length: columns}, (_, column) => {
    const edge = Math.min(column + .5, columns - column - .5);
    const offset = edge * (profile.length - 1) / (columns / 2);
    const index = Math.floor(offset);
    const blend = (1 - Math.cos((offset - index) * Math.PI)) / 2;
    return Math.round((profile[index] * (1 - blend) + profile[index + 1] * blend) / cell);
  });
}

export const mapsForClient = mapIds.map(id => {
  const {name, description} = maps[id];
  return {id, name, description, profile: layout(id).filter((_, index) => index % 8 === 0)};
});
