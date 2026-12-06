// Starlane Surveyor — world constants, palette and the twelve-world biome table.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_SIZE = 3600;
export const CAMERA_SCALE = 0.62;
export const STEP = 1 / 60;
export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

export const PALETTE = {
  void: '#050914',
  panel: 'rgba(4,10,24,0.86)',
  panelEdge: '#2fb9d8',
  cyan: '#57e6ff',
  teal: '#2fd8b8',
  amber: '#ffb454',
  danger: '#ff6b5e',
  ink: '#eaf6ff',
  dim: '#9db8d6',
  shipHull: '#f4f7fb',
  shipAccent: '#ff8c3b',
};

// Each biome: display name, body colours, base yields, one lore line, surface tint.
// Radii are large on purpose: a world must read as a place in one frame.
export const BIOMES = [
  { id: 'jungle', name: 'Verdant Reach', kind: 'Jungle world', radius: 118, colors: ['#3fae6a', '#1d6b45', '#8fe3a8'], surface: ['#2c7a4b', '#1d5535', '#57b877'], yields: { alloys: 14, data: 18, he3: 4 }, lore: 'Canopy oceans of green; the air smells of rain and copper.' },
  { id: 'ice', name: 'Cryon Deep', kind: 'Ice world', radius: 96, colors: ['#bfe9ff', '#6fb6d8', '#ffffff'], surface: ['#a8d8ee', '#6fa8c8', '#e8f6ff'], yields: { alloys: 10, data: 14, he3: 12 }, lore: 'A frozen sea over a warm dark ocean. He-3 vents sing under the ice.' },
  { id: 'desert', name: 'Saffron Expanse', kind: 'Desert world', radius: 104, colors: ['#e8b45e', '#b97f35', '#ffe3a3'], surface: ['#d8a04e', '#a8742f', '#f2cd84'], yields: { alloys: 20, data: 10, he3: 3 }, lore: 'Dune seas and glass plains. Old riverbeds glitter with ore.' },
  { id: 'volcanic', name: 'Ember Maw', kind: 'Volcanic world', radius: 88, colors: ['#5a3a34', '#ff7a3c', '#ffd23c'], surface: ['#4a2f2a', '#2e1d1a', '#ff8c4a'], yields: { alloys: 26, data: 8, he3: 5 }, lore: 'Lava rivers braid a black crust. Rich, hot, and impatient.' },
  { id: 'ocean', name: 'Pelagos', kind: 'Ocean world', radius: 126, colors: ['#2f7fd8', '#1a4f96', '#7fd8ff'], surface: ['#2a6cb8', '#1a4a86', '#8fd8ff'], yields: { alloys: 8, data: 22, he3: 8 }, lore: 'One world-ocean under storm light. Something down there reflects sonar.' },
  { id: 'crystal', name: 'Prism Hollow', kind: 'Crystal world', radius: 92, colors: ['#b48cff', '#6a4fd8', '#e6d8ff'], surface: ['#7a5fd0', '#4a3596', '#d8c8ff'], yields: { alloys: 18, data: 20, he3: 4 }, lore: 'Crystal forests ring like struck glass when the wind turns.' },
  { id: 'gas', name: 'Aurelion', kind: 'Gas giant', radius: 172, colors: ['#e8c88a', '#c89a5e', '#fff0c8'], surface: ['#c8a86a', '#9a7a45', '#ffe8b8'], yields: { alloys: 6, data: 16, he3: 22 }, lore: 'Banded storms wider than continents. The scoop drinks deep here.' },
  { id: 'barren', name: 'Rustfall', kind: 'Barren world', radius: 82, colors: ['#b07a5a', '#7a4a35', '#e0aa84'], surface: ['#9a6a4e', '#6a4230', '#c89878'], yields: { alloys: 22, data: 9, he3: 2 }, lore: 'Iron dust and silent craters. Every rock is a small mine.' },
  { id: 'storm', name: 'Tempest Veil', kind: 'Storm world', radius: 108, colors: ['#7a8fd8', '#4a5aa8', '#c8d8ff'], surface: ['#5a6cb8', '#3a4a86', '#b8ccff'], yields: { alloys: 12, data: 24, he3: 7 }, lore: 'Lightning stitches the cloud deck. Sensors love it here.' },
  { id: 'fungal', name: 'Mycelia', kind: 'Fungal world', radius: 98, colors: ['#d88fb0', '#9a4f78', '#ffd8ea'], surface: ['#b86a8f', '#7a3f5f', '#ffc8e0'], yields: { alloys: 11, data: 21, he3: 6 }, lore: 'Spore towers breathe in slow waves. The soil hums faintly.' },
  { id: 'aurora', name: 'Aurora Crown', kind: 'Aurora world', radius: 106, colors: ['#4fd8b8', '#2a7a96', '#b8ffe8'], surface: ['#3a9a8f', '#256b78', '#a8ffe0'], yields: { alloys: 13, data: 23, he3: 10 }, lore: 'Magnetic curtains ripple pole to pole. Compasses give up politely.' },
  { id: 'relic', name: 'Relic Prime', kind: 'Relic world', radius: 112, colors: ['#d8c8a8', '#9a8a6a', '#fff3d8'], surface: ['#b8a888', '#7a6c4f', '#ffeec8'], yields: { alloys: 24, data: 30, he3: 8 }, lore: 'Ruined arches older than the star charts. Someone charted this first.' },
];

export const SHIP = {
  thrustAccel: 300,
  damping: 0.14,
  maxSpeed: 360,
  boostThrust: 2.0,
  boostBurn: 3.0,
  burnPerSecond: 2.1,
  scanFuelCost: 1.5,
  scanCooldown: 2.5,
  baseScannerRadius: 680,
  baseFuelCap: 100,
  baseHull: 100,
};

export const DERELICT_NAMES = ['Hulk of the Meridian', 'Silent Freighter Voss', 'Wreck of the Cartographer', 'Drift Hulk Ananke'];
