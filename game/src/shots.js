// Starlight Prospector — deterministic screenshot states.
// Reads the ?shot= query (start | play | end) and poses the game so each
// screenshot shows a real, readable slice of play.
import { FUEL, fmtTime } from './config.js';

function logAt(min, sec, text) {
  return { t: fmtTime(min * 60 + sec), text };
}

export function applyShot(state, shot) {
  const world = state.world;
  if (shot === 'start') {
    state.mode = 'title';
    state.camera = { x: world.width / 2, y: world.height / 2, zoom: 0.23 };
    state.ship.x = world.station.x;
    state.ship.y = world.station.y + 40;
    state.ship.angle = -Math.PI / 2;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.fuel = FUEL.start;
    state.ship.thrusting = false;
    state.credits = 0;
    state.cargo = [];
    state.elapsed = 0;
    state.log = [{ t: 'T+00:00', text: 'Welcome, Prospector. Plot a course.' }];
    return;
  }
  if (shot === 'play') {
    const p = world.planets[5];
    state.mode = 'playing';
    state.ship.x = p.x - 210;
    state.ship.y = p.y + 95;
    state.ship.angle = Math.atan2(p.y - state.ship.y, p.x - state.ship.x);
    state.ship.vx = 12;
    state.ship.vy = -6;
    state.ship.fuel = 62;
    state.ship.thrusting = true;
    p.scanned = true;
    state.scanTarget = p;
    state.scanOpen = true;
    state.credits = 340;
    state.cargo = [
      { name: 'Titanium ore', value: 180 },
      { name: 'Rare silicates', value: 95 },
    ];
    state.systemsVisited = new Set([0, 1, 2]);
    state.discoveries = 2;
    state.scannedCount = 3;
    state.harvestedCount = 2;
    state.elapsed = 91;
    state.distance = 12400;
    state.camera = { x: state.ship.x, y: state.ship.y, zoom: 1 };
    state.navTarget = null;
    state.log = [
      logAt(0, 4, 'Launched from Helios Station.'),
      logAt(0, 41, 'Entered Vireo system.'),
      logAt(1, 5, `Scanned ${p.name}: ${p.resource}, ${p.value} cr.`),
      logAt(1, 20, 'Anomaly: derelict freighter, +120 cr.'),
      logAt(1, 31, 'Harvested titanium ore (1 unit).'),
    ];
    return;
  }
  if (shot === 'end') {
    state.mode = 'summary';
    state.ship.x = world.station.x;
    state.ship.y = world.station.y + 40;
    state.ship.angle = -Math.PI / 2;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.fuel = 18;
    state.ship.thrusting = false;
    state.credits = 1280;
    state.cargo = [];
    state.systemsVisited = new Set([0, 1, 2, 3]);
    state.discoveries = 5;
    state.scannedCount = 9;
    state.harvestedCount = 7;
    state.elapsed = 754;
    state.distance = 18400;
    state.camera = { x: state.ship.x, y: state.ship.y, zoom: 1 };
    state.scanTarget = null;
    state.scanOpen = false;
    state.endStats = {
      credits: 1280,
      systems: 4,
      systemsTotal: 6,
      scanned: 9,
      harvested: 7,
      discoveries: 5,
      distance: 18400,
      time: 'T+12:34',
    };
    state.log = [
      logAt(0, 4, 'Launched from Helios Station.'),
      logAt(0, 41, 'Entered Vireo system.'),
      logAt(1, 5, 'Scanned Vireo-II: titanium ore, 96 cr.'),
      logAt(1, 20, 'Anomaly: derelict freighter, +120 cr.'),
      logAt(2, 2, 'Harvested titanium ore (1 unit).'),
      logAt(3, 44, 'Entered Kess system.'),
      logAt(4, 10, 'Scanned Kess-III: helium-3, 214 cr.'),
      logAt(5, 37, 'Anomaly: crystalline signal, +50 cr.'),
      logAt(7, 58, 'Entered Tarn system.'),
      logAt(9, 12, 'Docked at Helios Station.'),
      logAt(9, 13, 'Sold cargo for 486 cr.'),
      logAt(12, 34, 'Mission summary filed.'),
    ];
  }
}
