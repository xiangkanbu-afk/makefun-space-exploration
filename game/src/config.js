// Starlight Prospector — tuning constants.
export const CANVAS_W = 1280;
export const CANVAS_H = 800;
export const WORLD_W = 5200;
export const WORLD_H = 3400;

export const SHIP = {
  radius: 14,
  accel: 120,
  turnRate: 3.4,
  maxSpeed: 300,
  drag: 0.22,
};

export const FUEL = {
  max: 100,
  start: 100,
  thrustPerSecond: 1.8,
  perPixel: 0.0015,
  scanCost: 3,
  harvestCost: 2,
  dockRefillPerSecond: 25,
};

export const SCAN_RANGE = 260;
export const CARGO_CAPACITY = 6;
export const DOCK_RANGE = 95;
export const DOCK_MAX_SPEED = 80;

export const PLANET_TYPES = {
  rocky: { label: 'Rocky World', color: '#b08968', ring: false, resource: 'Titanium ore', valueMin: 40, valueMax: 110 },
  desert: { label: 'Desert World', color: '#d9a066', ring: false, resource: 'Rare silicates', valueMin: 50, valueMax: 120 },
  ocean: { label: 'Ocean World', color: '#3f8fd2', ring: false, resource: 'Bio-luminescent kelp', valueMin: 70, valueMax: 150 },
  ice: { label: 'Ice World', color: '#a8d8e8', ring: false, resource: 'Frozen volatiles', valueMin: 60, valueMax: 130 },
  volcanic: { label: 'Volcanic World', color: '#c1440e', ring: false, resource: 'Magma crystals', valueMin: 90, valueMax: 180 },
  gas: { label: 'Gas Giant', color: '#d8b36a', ring: true, resource: 'Helium-3', valueMin: 100, valueMax: 220 },
};

export const COLORS = {
  bg0: '#04060f',
  bg1: '#0a1230',
  hudPanel: 'rgba(6, 12, 28, 0.78)',
  hudBorder: 'rgba(120, 170, 255, 0.35)',
  text: '#dfe8ff',
  dim: '#8fa3c8',
  accent: '#ffd166',
  fuel: '#4ade80',
  fuelLow: '#f87171',
  ship: '#e8eefc',
  flame: '#ffb347',
  navTarget: '#ffd166',
  station: '#7dd3fc',
};

export function fmtTime(s) {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  return `T+${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
