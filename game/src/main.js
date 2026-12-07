// Starlight Prospector — game loop, state machine, wiring.
import { SHIP, FUEL, SCAN_RANGE, CARGO_CAPACITY, DOCK_RANGE, DOCK_MAX_SPEED, fmtTime } from './config.js';
import { generateWorld, nearestPlanet } from './world.js';
import { Input } from './input.js';
import { render, s2w } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);

function newGame(seed) {
  const world = generateWorld(seed);
  return {
    mode: 'title',
    seed,
    world,
    ship: {
      x: world.station.x,
      y: world.station.y + 40,
      angle: -Math.PI / 2,
      vx: 0,
      vy: 0,
      fuel: FUEL.start,
      thrusting: false,
    },
    camera: { x: world.width / 2, y: world.height / 2, zoom: 0.23 },
    credits: 0,
    cargo: [],
    log: [{ t: 'T+00:00', text: 'Welcome, Prospector. Plot a course.' }],
    systemsVisited: new Set([0]),
    discoveries: 0,
    scannedCount: 0,
    harvestedCount: 0,
    navTarget: null,
    scanTarget: null,
    scanOpen: false,
    elapsed: 0,
    distance: 0,
    docked: false,
    warnedLowFuel: false,
    frozen: false,
    endStats: null,
  };
}

function resetGame(state, seed) {
  const fresh = newGame(seed);
  for (const k of Object.keys(fresh)) state[k] = fresh[k];
}

function computeStats(state) {
  return {
    credits: state.credits,
    systems: state.systemsVisited.size,
    systemsTotal: state.world.systems.length,
    scanned: state.scannedCount,
    harvested: state.harvestedCount,
    discoveries: state.discoveries,
    distance: Math.round(state.distance),
    time: fmtTime(state.elapsed),
  };
}

function addLog(state, text) {
  state.log.push({ t: fmtTime(state.elapsed), text });
  if (state.log.length > 60) state.log.shift();
}

function cargoValue(state) {
  return state.cargo.reduce((sum, c) => sum + c.value, 0);
}

function scanPlanet(state, p) {
  if (p.scanned) {
    state.scanTarget = p;
    state.scanOpen = true;
    addLog(state, `${p.name} already scanned.`);
    return;
  }
  if (state.ship.fuel < FUEL.scanCost) {
    addLog(state, 'Not enough fuel to scan.');
    return;
  }
  state.ship.fuel -= FUEL.scanCost;
  p.scanned = true;
  state.scannedCount += 1;
  state.scanTarget = p;
  state.scanOpen = true;
  if (p.derelict) {
    state.discoveries += 1;
    state.credits += 120;
    addLog(state, `Anomaly: derelict freighter, +120 cr.`);
  } else if (p.anomaly) {
    state.discoveries += 1;
    state.credits += 50;
    addLog(state, 'Anomaly: crystalline signal, +50 cr.');
  } else {
    addLog(state, `Scanned ${p.name}: ${p.resource}, ${p.value} cr.`);
  }
}

function harvestPlanet(state, p) {
  if (!p.scanned) {
    addLog(state, 'Scan it first (Space).');
    return;
  }
  if (p.harvested) {
    addLog(state, `${p.name} already harvested.`);
    return;
  }
  if (state.cargo.length >= CARGO_CAPACITY) {
    addLog(state, 'Cargo hold full — sell at Helios.');
    return;
  }
  if (state.ship.fuel < FUEL.harvestCost) {
    addLog(state, 'Not enough fuel to harvest.');
    return;
  }
  state.ship.fuel -= FUEL.harvestCost;
  p.harvested = true;
  state.harvestedCount += 1;
  state.cargo.push({ name: p.resource, value: p.value });
  addLog(state, `Harvested ${p.resource} (1 unit).`);
}

function launch(state) {
  state.mode = 'playing';
  state.camera.x = state.ship.x;
  state.camera.y = state.ship.y;
  state.camera.zoom = 1;
  addLog(state, 'Launched from Helios Station.');
}

function update(dt) {
  state.elapsed += dt;
  if (state.mode === 'title') {
    const clicked = input.takeClick();
    if (input.wasPressed('Enter') || clicked) launch(state);
    return;
  }
  if (state.mode === 'summary' || state.mode === 'gameover') {
    const clicked = input.takeClick();
    if (input.wasPressed('Enter') || input.wasPressed('KeyR') || clicked) {
      resetGame(state, state.seed);
      state.mode = 'playing';
      addLog(state, 'Launched from Helios Station.');
    }
    return;
  }

  // Playing.
  const ship = state.ship;
  const turnLeft = input.down('ArrowLeft') || input.down('KeyA');
  const turnRight = input.down('ArrowRight') || input.down('KeyD');
  const thrustKey = input.down('ArrowUp') || input.down('KeyW');
  if (turnLeft || turnRight || thrustKey) state.navTarget = null;
  if (turnLeft) ship.angle -= SHIP.turnRate * dt;
  if (turnRight) ship.angle += SHIP.turnRate * dt;

  let thrusting = thrustKey;
  if (state.navTarget && !thrustKey) {
    const t = state.navTarget;
    const dist = Math.hypot(t.x - ship.x, t.y - ship.y);
    if (dist < 50) {
      if (t.label) addLog(state, `Arrived at ${t.label}.`);
      state.navTarget = null;
    } else {
      const want = Math.atan2(t.y - ship.y, t.x - ship.x);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
      ship.angle += turn;
      if (Math.abs(diff) < 0.6) thrusting = true;
    }
  }
  if (thrusting && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
    ship.fuel = Math.max(0, ship.fuel - FUEL.thrustPerSecond * dt);
  }
  ship.thrusting = thrusting && ship.fuel > 0;

  const damp = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx *= SHIP.maxSpeed / speed;
    ship.vy *= SHIP.maxSpeed / speed;
  }
  const nx = ship.x + ship.vx * dt;
  const ny = ship.y + ship.vy * dt;
  const moved = Math.hypot(nx - ship.x, ny - ship.y);
  ship.x = Math.max(40, Math.min(state.world.width - 40, nx));
  ship.y = Math.max(40, Math.min(state.world.height - 40, ny));
  state.distance += moved;
  if (moved > 0) ship.fuel = Math.max(0, ship.fuel - FUEL.perPixel * moved);

  for (const sys of state.world.systems) {
    if (Math.hypot(sys.x - ship.x, sys.y - ship.y) < 520 && !state.systemsVisited.has(sys.index)) {
      state.systemsVisited.add(sys.index);
      addLog(state, `Entered ${sys.name} system.`);
    }
  }

  const st = state.world.station;
  const dStation = Math.hypot(st.x - ship.x, st.y - ship.y);
  const spd = Math.hypot(ship.vx, ship.vy);
  if (dStation < DOCK_RANGE && spd < DOCK_MAX_SPEED) {
    if (!state.docked) {
      state.docked = true;
      addLog(state, 'Docked at Helios Station.');
    }
    ship.fuel = Math.min(FUEL.max, ship.fuel + FUEL.dockRefillPerSecond * dt);
    if (state.cargo.length > 0) {
      const v = cargoValue(state);
      state.credits += v;
      addLog(state, `Sold cargo for ${v} cr.`);
      state.cargo = [];
    }
  } else {
    state.docked = false;
  }

  if (ship.fuel < 25 && !state.warnedLowFuel) {
    state.warnedLowFuel = true;
    addLog(state, 'Fuel low — return to Helios Station.');
  }
  if (ship.fuel >= 30) state.warnedLowFuel = false;

  if (input.wasPressed('Space')) {
    const p = nearestPlanet(state.world, ship.x, ship.y, SCAN_RANGE);
    if (p) scanPlanet(state, p);
    else addLog(state, 'No planet in scan range.');
  }
  if (input.wasPressed('KeyH')) {
    const p = nearestPlanet(state.world, ship.x, ship.y, 400);
    if (p && Math.hypot(p.x - ship.x, p.y - ship.y) < p.radius + 60) harvestPlanet(state, p);
    else addLog(state, 'No scanned planet in harvest range.');
  }

  const click = input.takeClick();
  if (click) {
    const w = s2w(state, click.x, click.y);
    const p = nearestPlanet(state.world, w.x, w.y, 60);
    if (p) {
      const d = Math.hypot(p.x - ship.x, p.y - ship.y);
      if (d <= SCAN_RANGE) {
        scanPlanet(state, p);
      } else {
        state.navTarget = { x: p.x, y: p.y, label: p.name };
        state.scanOpen = false;
        addLog(state, `Course set for ${p.name}.`);
      }
    } else {
      state.navTarget = { x: w.x, y: w.y, label: null };
      state.scanOpen = false;
    }
  }

  if (input.wasPressed('KeyM')) {
    state.mode = 'summary';
    state.endStats = computeStats(state);
    addLog(state, 'Mission summary filed.');
  }
  if (ship.fuel <= 0) {
    state.mode = 'gameover';
    state.endStats = computeStats(state);
    addLog(state, 'Out of fuel — drifting.');
  }

  state.camera.x = ship.x;
  state.camera.y = ship.y;
  state.camera.zoom = 1;
}

let state = newGame(1);
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') || '1') || 1;
  state = newGame(seed);
  applyShot(state, shot);
  state.frozen = true;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) update(dt);
  render(ctx, state);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
