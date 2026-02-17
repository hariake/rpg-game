// Tile type definitions with sprite paths and fallback colors

const TILE_SIZE = 64;

const TILE_TYPES = {
  0: { name: 'floor',             color: '#4a4a5a', walkable: true,  sprite: '/sprites/floor.png' },
  1: { name: 'wall',              color: '#2a2a3a', walkable: false, sprite: '/sprites/wall.png' },
  2: { name: 'door',              color: '#8B6914', walkable: true,  sprite: '/sprites/door.png' },
  3: { name: 'grass',             color: '#2d5a1e', walkable: true,  sprite: '/sprites/grass.png' },
  4: { name: 'tree',              color: '#1a3a10', walkable: false, sprite: '/sprites/tree.png' },
  5: { name: 'water',             color: '#1a3a6e', walkable: false, sprite: '/sprites/water.png' },
  6: { name: 'path',              color: '#6b5a3e', walkable: true,  sprite: '/sprites/path.png' },
  7: { name: 'stone',             color: '#5a5a6a', walkable: true,  sprite: '/sprites/stone.png' },
  8: { name: 'bars',              color: '#3a3a4a', walkable: false, sprite: '/sprites/bars.png' },
  9: { name: 'path_bottom_left',  color: '#6b5a3e', walkable: true,  sprite: '/sprites/path_bottom_left.png' },
  10: { name: 'path_bottom_right', color: '#6b5a3e', walkable: true,  sprite: '/sprites/path_bottom_right.png' },
  11: { name: 'path_top_left',     color: '#6b5a3e', walkable: true,  sprite: '/sprites/path_top_left.png' },
  12: { name: 'path_top_right',    color: '#6b5a3e', walkable: true,  sprite: '/sprites/path_top_right.png' },
  13: { name: 'path_horizontal',  color: '#6b5a3e', walkable: true,  sprite: '/sprites/path_horizontal.png' },
  14: { name: 'path_vertical',      color: '#6b5a3e', walkable: true,  sprite: '/sprites/path_vertical.png' },
  15: { name: 'oja_horizontal',   color: '#1a3a6e', walkable: false, sprite: '/sprites/oja_horizontal.png' },
  16: { name: 'oja_vertical',     color: '#1a3a6e', walkable: false, sprite: '/sprites/oja_vertical.png' },
  17: { name: 'shore_top',         color: '#c9a667', walkable: false, sprite: '/sprites/shore_top.png' },
  18: { name: 'shore_bottom',      color: '#c9a667', walkable: false, sprite: '/sprites/shore_bottom.png' },
  19: { name: 'shore_left',        color: '#c9a667', walkable: false, sprite: '/sprites/shore_left.png' },
  20: { name: 'shore_right',       color: '#c9a667', walkable: false, sprite: '/sprites/shore_right.png' },
  21: { name: 'bridge_horizontal', color: '#7a6a4a', walkable: true,  sprite: '/sprites/bridge_horizontal.png' },
  22: { name: 'bridge_vertical',    color: '#7a6a4a', walkable: true,  sprite: '/sprites/bridge_vertical.png' },
  23: { name: 'goblin_tent',        color: '#5a4a6a', walkable: false, sprite: '/sprites/goblin_tent.png', isDecoration: true },
  24: { name: 'log_wall',           color: '#5c4033', walkable: false, sprite: '/sprites/log_wall.png' },
  25: { name: 'log_wall_left',      color: '#5c4033', walkable: false, sprite: '/sprites/log_wall_left.png' },
  26: { name: 'log_wall_right',     color: '#5c4033', walkable: false, sprite: '/sprites/log_wall_right.png' },
  27: { name: 'log_wall_roof',      color: '#4a3023', walkable: false, sprite: '/sprites/log_wall_roof.png' },
  28: { name: 'log_wall_left_roof', color: '#4a3023', walkable: false, sprite: '/sprites/log_wall_left_roof.png' },
  29: { name: 'log_wall_right_roof',color: '#4a3023', walkable: false, sprite: '/sprites/log_wall_right_roof.png' },
  30: { name: 'straw_roof',         color: '#c9a66b', walkable: false, sprite: '/sprites/straw_roof.png' },
  31: { name: 'straw_roof_left',   color: '#c9a66b', walkable: false, sprite: '/sprites/straw_roof_left.png' },
  32: { name: 'straw_roof_right',  color: '#c9a66b', walkable: false, sprite: '/sprites/straw_roof_right.png' },
  33: { name: 'straw_roof_top',    color: '#c9a66b', walkable: false, sprite: '/sprites/straw_roof_top.png' },
  34: { name: 'dirt_floor',       color: '#3d3426', walkable: true,  sprite: '/sprites/dirt_floor.png' },
};

// Decoration tiles that render on top of other tiles
const DECORATION_TILES = Object.keys(TILE_TYPES)
  .map(Number)
  .filter(id => TILE_TYPES[id]?.isDecoration);

// Entity sprite paths and fallback colors
const ENTITY_COLORS = {
  player:  '#f0c040',
  npc:     '#4ecca3',
  enemy:   '#e94560',
  item:    '#8be9fd',
  trigger: 'transparent',
};

const ENTITY_SPRITES = {
  player: {
    up:    '/sprites/player_up.png',
    down:  '/sprites/player_down.png',
    left:  '/sprites/player_left.png',
    right: '/sprites/player_right.png',
  },
};

// Preload all sprite images
const spriteCache = {};

function loadSprite(src) {
  if (spriteCache[src]) return spriteCache[src];
  const img = new Image();
  img.src = src;
  spriteCache[src] = img;
  return img;
}

function getSprite(src) {
  const img = loadSprite(src);
  // Only return the image if it's fully loaded
  return img.complete && img.naturalWidth > 0 ? img : null;
}

// Preload all tile sprites on module load
Object.values(TILE_TYPES).forEach(t => { if (t.sprite) loadSprite(t.sprite); });
Object.values(ENTITY_SPRITES.player).forEach(src => loadSprite(src));

export { TILE_SIZE, TILE_TYPES, ENTITY_COLORS, ENTITY_SPRITES, getSprite, DECORATION_TILES };
