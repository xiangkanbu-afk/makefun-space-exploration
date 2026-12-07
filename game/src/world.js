// Starlight Prospector — star map generation (seeded, deterministic).
import { WORLD_W, WORLD_H, PLANET_TYPES } from './config.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SYSTEM_NAMES = ['Helios', 'Vireo', 'Kess', 'Tarn', 'Aludra', 'Mira'];
const SYSTEM_SPOTS = [
  { x: 700, y: 1700 },
  { x: 1700, y: 900 },
  { x: 1900, y: 2500 },
  { x: 3000, y: 1500 },
  { x: 3900, y: 800 },
  { x: 4300, y: 2600 },
];
const SYSTEM_STAR_COLORS = ['#ffd166', '#ff9d5c', '#7dd3fc', '#f0abfc', '#a5b4fc', '#fda4af'];
const PLANET_SUFFIXES = ['I', 'II', 'III', 'IV'];
const TYPE_KEYS = Object.keys(PLANET_TYPES);

export function generateWorld(seed) {
  const rand = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: rand() * WORLD_W,
      y: rand() * WORLD_H,
      r: 0.5 + rand() * 1.4,
      a: 0.3 + rand() * 0.7,
    });
  }
  const systems = [];
  const planets = [];
  for (let s = 0; s < SYSTEM_NAMES.length; s += 1) {
    const spot = SYSTEM_SPOTS[s];
    const system = {
      index: s,
      name: SYSTEM_NAMES[s],
      x: spot.x,
      y: spot.y,
      starRadius: 34 + rand() * 14,
      starColor: SYSTEM_STAR_COLORS[s],
    };
    systems.push(system);
    const count = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i += 1) {
      const typeKey = TYPE_KEYS[Math.floor(rand() * TYPE_KEYS.length)];
      const type = PLANET_TYPES[typeKey];
      const orbit = 150 + rand() * 300;
      const angle = rand() * Math.PI * 2;
      const tierBonus = 1 + s * 0.35;
      const value = Math.round((type.valueMin + rand() * (type.valueMax - type.valueMin)) * tierBonus);
      const anomalyRoll = rand();
      planets.push({
        id: `p${s}-${i}`,
        systemIndex: s,
        systemName: system.name,
        suffix: PLANET_SUFFIXES[i],
        name: `${system.name}-${PLANET_SUFFIXES[i]}`,
        x: system.x + Math.cos(angle) * orbit,
        y: system.y + Math.sin(angle) * orbit,
        radius: typeKey === 'gas' ? 34 + rand() * 12 : 16 + rand() * 14,
        type: typeKey,
        typeLabel: type.label,
        color: type.color,
        ring: type.ring,
        resource: type.resource,
        value,
        seed: Math.floor(rand() * 100000),
        anomaly: anomalyRoll < 0.16,
        derelict: anomalyRoll >= 0.16 && anomalyRoll < 0.26,
        scanned: false,
        harvested: false,
      });
    }
  }
  const station = { x: SYSTEM_SPOTS[0].x + 190, y: SYSTEM_SPOTS[0].y, name: 'Helios Station' };
  return { seed, width: WORLD_W, height: WORLD_H, stars, systems, planets, station };
}

export function nearestPlanet(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const p of world.planets) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}
