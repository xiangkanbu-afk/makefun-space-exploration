// Starlight Prospector — canvas drawing: space, ship, planets, HUD, log.
import { CANVAS_W, CANVAS_H, SHIP, FUEL, COLORS, SCAN_RANGE, CARGO_CAPACITY, fmtTime } from './config.js';

export function s2w(state, x, y) {
  return {
    x: (x - CANVAS_W / 2) / state.camera.zoom + state.camera.x,
    y: (y - CANVAS_H / 2) / state.camera.zoom + state.camera.y,
  };
}

function mono(ctx, size) {
  ctx.font = `${size}px "Courier New", monospace`;
}
function sans(ctx, size, bold = true) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px system-ui, sans-serif`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();
}

function drawSystem(ctx, sys, zoom, showLabels) {
  const glow = ctx.createRadialGradient(sys.x, sys.y, 4, sys.x, sys.y, sys.starRadius * 3);
  glow.addColorStop(0, sys.starColor);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sys.x, sys.y, sys.starRadius * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = sys.starColor;
  ctx.beginPath();
  ctx.arc(sys.x, sys.y, sys.starRadius, 0, Math.PI * 2);
  ctx.fill();
  if (showLabels) {
    sans(ctx, Math.round(22 / zoom));
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'center';
    ctx.fillText(sys.name.toUpperCase(), sys.x, sys.y - sys.starRadius - 16);
  }
}

function drawStation(ctx, station, state, zoom, showLabels) {
  ctx.fillStyle = '#1c2b4a';
  ctx.strokeStyle = COLORS.station;
  ctx.lineWidth = 2 / zoom;
  ctx.beginPath();
  ctx.rect(station.x - 26, station.y - 14, 52, 28);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.translate(station.x, station.y);
  ctx.rotate(state.elapsed * 0.5);
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 44, 16, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  if (showLabels) {
    sans(ctx, Math.round(15 / zoom));
    ctx.fillStyle = COLORS.station;
    ctx.textAlign = 'center';
    ctx.fillText('HELIOS STATION', station.x, station.y - 56);
  }
}

function drawPlanet(ctx, state, p, showLabels) {
  const zoom = state.camera.zoom;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 2 / zoom;
  ctx.stroke();
  if (p.ring) {
    ctx.strokeStyle = 'rgba(220, 200, 150, 0.7)';
    ctx.lineWidth = 3 / zoom;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.radius * 1.7, p.radius * 0.45, -0.4, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    let s = p.seed;
    for (let i = 0; i < 4; i += 1) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const a = (s / 0x7fffffff) * Math.PI * 2;
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const d = (s / 0x7fffffff) * p.radius * 0.55;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, p.radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (showLabels && (p.anomaly || p.derelict) && !p.scanned) {
    sans(ctx, Math.round(20 / zoom));
    ctx.fillStyle = COLORS.accent;
    ctx.textAlign = 'center';
    ctx.fillText('?', p.x, p.y - p.radius - 14);
  }
  if (showLabels && p.scanned) {
    ctx.fillStyle = COLORS.accent;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - p.radius - 16);
    ctx.lineTo(p.x + 6, p.y - p.radius - 8);
    ctx.lineTo(p.x, p.y - p.radius);
    ctx.lineTo(p.x - 6, p.y - p.radius - 8);
    ctx.closePath();
    ctx.fill();
    // A dark pill behind the two label lines keeps the name and resource
    // readable where they sit over a bright planet or starfield.
    const fs = Math.round(15 / zoom);
    sans(ctx, fs);
    const resText = p.harvested ? `${p.resource} — mined` : p.resource;
    const labelW = Math.max(ctx.measureText(p.name).width, ctx.measureText(resText).width) + 16;
    // Keep the label clear of the right-hand HUD panels (the ship log and,
    // when open, the scan panel share the left edge CANVAS_W - 376): if the
    // label's screen box would run under one of them, shift it left in
    // world units so its right edge stops short of the panel.
    let labelX = p.x;
    const labelTop = (p.y + p.radius + 24 - fs - 5 - state.camera.y) * zoom + CANVAS_H / 2;
    const labelBottom = labelTop + (fs * 2 + 24) * zoom;
    const hitsRightPanel = (labelTop < 232 && labelBottom > 16)
      || (state.scanOpen && labelTop < 448 && labelBottom > 248);
    if (hitsRightPanel) {
      const rightEdge = (p.x + labelW / 2 - state.camera.x) * zoom + CANVAS_W / 2;
      const panelLeft = CANVAS_W - 376;
      if (rightEdge > panelLeft - 8) labelX = p.x - (rightEdge - (panelLeft - 8)) / zoom;
    }
    ctx.fillStyle = 'rgba(2, 4, 12, 0.68)';
    ctx.fillRect(labelX - labelW / 2, p.y + p.radius + 24 - fs - 5, labelW, fs * 2 + 24);
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'center';
    ctx.fillText(p.name, labelX, p.y + p.radius + 24);
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(resText, labelX, p.y + p.radius + 42);
  }
  if (state.scanTarget === p && state.scanOpen) {
    ctx.strokeStyle = COLORS.accent;
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2 / zoom;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawShip(ctx, ship, elapsed) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 12 + Math.sin(elapsed * 30) * 3;
    ctx.fillStyle = COLORS.flame;
    ctx.beginPath();
    ctx.moveTo(-11, 6);
    ctx.lineTo(-11 - flick, 0);
    ctx.lineTo(-11, -6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = COLORS.ship;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-11, 9);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-11, -9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLORS.station;
  ctx.beginPath();
  ctx.arc(5, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawNavTarget(ctx, state) {
  const t = state.navTarget;
  const zoom = state.camera.zoom;
  ctx.strokeStyle = COLORS.navTarget;
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 1.5 / zoom;
  ctx.beginPath();
  ctx.moveTo(state.ship.x, state.ship.y);
  ctx.lineTo(t.x, t.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(t.x, t.y, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(t.x - 18, t.y);
  ctx.lineTo(t.x + 18, t.y);
  ctx.moveTo(t.x, t.y - 18);
  ctx.lineTo(t.x, t.y + 18);
  ctx.stroke();
}

function drawHUD(ctx, state) {
  const ship = state.ship;
  const cargoVal = state.cargo.reduce((sum, c) => sum + c.value, 0);
  panel(ctx, 16, 16, 300, 140);
  sans(ctx, 15);
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'left';
  ctx.fillText('STARLIGHT PROSPECTOR', 30, 38);
  mono(ctx, 13);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('FUEL', 30, 64);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.fillRect(88, 53, 180, 12);
  ctx.fillStyle = ship.fuel < 25 ? COLORS.fuelLow : COLORS.fuel;
  ctx.fillRect(88, 53, 180 * (ship.fuel / FUEL.max), 12);
  ctx.fillStyle = COLORS.text;
  ctx.fillText(String(Math.ceil(ship.fuel)), 276, 64);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('CREDITS', 30, 88);
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`${state.credits} cr`, 130, 88);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('CARGO', 30, 112);
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`${state.cargo.length}/${CARGO_CAPACITY}  (${cargoVal} cr)`, 130, 112);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('SYSTEMS', 30, 136);
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`${state.systemsVisited.size}/${state.world.systems.length}   ${fmtTime(state.elapsed)}`, 130, 136);

  // Ship log, top right.
  panel(ctx, CANVAS_W - 376, 16, 360, 216);
  sans(ctx, 15);
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'left';
  ctx.fillText('SHIP LOG', CANVAS_W - 362, 38);
  mono(ctx, 11);
  const entries = state.log.slice(-7);
  entries.forEach((e, i) => {
    const line = `${e.t} ${e.text}`;
    ctx.fillStyle = i === entries.length - 1 ? COLORS.text : COLORS.dim;
    ctx.fillText(line.length > 48 ? `${line.slice(0, 47)}…` : line, CANVAS_W - 362, 60 + i * 20);
  });

  if (state.mode === 'playing') {
    if (ship.fuel < 25) {
      sans(ctx, 16);
      ctx.fillStyle = COLORS.fuelLow;
      ctx.textAlign = 'center';
      ctx.fillText('LOW FUEL — RETURN TO HELIOS STATION', CANVAS_W / 2, 100);
    }
    if (state.docked) {
      sans(ctx, 15);
      ctx.fillStyle = COLORS.fuel;
      ctx.textAlign = 'center';
      ctx.fillText('DOCKED — REFUELLING & SELLING CARGO', CANVAS_W / 2, 726);
    }
    panel(ctx, 16, 756, 620, 28);
    mono(ctx, 12);
    ctx.fillStyle = COLORS.dim;
    ctx.textAlign = 'left';
    ctx.fillText('WASD thrust+turn · Click nav/scan · Space scan · H harvest · M end mission', 30, 775);
  }

  if (state.mode === 'playing' && state.scanOpen && state.scanTarget) {
    const p = state.scanTarget;
    panel(ctx, CANVAS_W - 376, 248, 360, 200);
    sans(ctx, 18);
    ctx.fillStyle = COLORS.accent;
    ctx.textAlign = 'left';
    ctx.fillText(p.name, CANVAS_W - 362, 278);
    mono(ctx, 13);
    ctx.fillStyle = COLORS.text;
    ctx.fillText(`Type:     ${p.typeLabel}`, CANVAS_W - 362, 304);
    ctx.fillText(`Resource: ${p.resource}`, CANVAS_W - 362, 328);
    ctx.fillText(`Est value: ${p.value} cr`, CANVAS_W - 362, 352);
    if (p.derelict) {
      ctx.fillStyle = COLORS.accent;
      ctx.fillText('Derelict ship — salvaged +120 cr', CANVAS_W - 362, 376);
    } else if (p.anomaly) {
      ctx.fillStyle = COLORS.accent;
      ctx.fillText('Anomaly — crystalline signal +50 cr', CANVAS_W - 362, 376);
    } else {
      ctx.fillStyle = COLORS.dim;
      ctx.fillText('No anomaly detected.', CANVAS_W - 362, 376);
    }
    ctx.fillStyle = COLORS.text;
    if (p.harvested) {
      ctx.fillText('Status: harvested — hold empty', CANVAS_W - 362, 404);
    } else if (state.cargo.length >= CARGO_CAPACITY) {
      ctx.fillText('Status: hold full — dock at Helios', CANVAS_W - 362, 404);
    } else {
      ctx.fillText('Press H to harvest (2 fuel)', CANVAS_W - 362, 404);
    }
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(`Scan range ${SCAN_RANGE} · fuel ${Math.ceil(ship.fuel)}`, CANVAS_W - 362, 428);
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(2, 4, 12, 0.78)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  sans(ctx, 64);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText('STARLIGHT PROSPECTOR', CANVAS_W / 2, 210);
  sans(ctx, 20, false);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Chart the frontier. Scan strange worlds. Bring home a fortune.', CANVAS_W / 2, 250);
  panel(ctx, 390, 320, 500, 190);
  mono(ctx, 14);
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'left';
  const lines = [
    'WASD / Arrow keys — thrust and turn',
    'Mouse click — set a course, or scan a planet',
    'Space — scan nearby planet (3 fuel)',
    'H — harvest a scanned planet (2 fuel)',
    'Dock at Helios Station to refuel and sell',
    'M — end mission and file your summary',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, 410, 352 + i * 26);
  });
  sans(ctx, 22);
  ctx.fillStyle = COLORS.accent;
  ctx.textAlign = 'center';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', CANVAS_W / 2, 570);
  sans(ctx, 14, false);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Fuel is life — every burn costs. Further systems pay more.', CANVAS_W / 2, 610);
}

function drawSummary(ctx, state, isGameOver) {
  const s = state.endStats || computeStatsFallback(state);
  ctx.fillStyle = 'rgba(2, 4, 12, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, 300, 80, 680, 640);
  sans(ctx, 40);
  ctx.fillStyle = isGameOver ? COLORS.fuelLow : COLORS.accent;
  ctx.textAlign = 'center';
  ctx.fillText(isGameOver ? 'OUT OF FUEL' : 'MISSION SUMMARY', CANVAS_W / 2, 140);
  sans(ctx, 16, false);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(
    isGameOver ? 'Your survey ship drifts silent among the stars.' : 'Your survey is filed with the guild.',
    CANVAS_W / 2,
    172,
  );
  mono(ctx, 16);
  ctx.textAlign = 'left';
  const rows = [
    ['Credits earned', `${s.credits} cr`],
    ['Systems visited', `${s.systems}/${s.systemsTotal}`],
    ['Planets scanned', String(s.scanned)],
    ['Cargo harvested', String(s.harvested)],
    ['Discoveries', String(s.discoveries)],
    ['Distance flown', `${s.distance} px`],
    ['Mission time', s.time],
  ];
  rows.forEach(([label, value], i) => {
    const y = 222 + i * 32;
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(label, 340, y);
    ctx.fillStyle = COLORS.text;
    ctx.fillText(value, 620, y);
  });
  sans(ctx, 16);
  ctx.fillStyle = COLORS.text;
  ctx.fillText('SHIP LOG', 340, 470);
  mono(ctx, 12);
  const entries = state.log.slice(-10);
  entries.forEach((e, i) => {
    const line = `${e.t} ${e.text}`;
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(line.length > 68 ? `${line.slice(0, 67)}…` : line, 340, 496 + i * 19);
  });
  sans(ctx, 16);
  ctx.fillStyle = COLORS.accent;
  ctx.textAlign = 'center';
  ctx.fillText('PRESS ENTER TO FLY AGAIN', CANVAS_W / 2, 700);
}

function computeStatsFallback(state) {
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

export function render(ctx, state) {
  const { world, ship } = state;
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, COLORS.bg1);
  g.addColorStop(1, COLORS.bg0);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const cam = state.camera;
  ctx.save();
  ctx.translate(CANVAS_W / 2, CANVAS_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  for (const s of world.stars) {
    ctx.globalAlpha = s.a;
    ctx.fillStyle = '#cfe0ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // World text labels show only while playing. On the title screen the big
  // title and instruction panel own the centre of the frame, so labels there
  // used to show through the scrim and collide with the title (e.g. HELIOS
  // STATION, TARN); on the summary screens the same labels ghosted through
  // around the summary panel. Labels return in play, where the HUD leaves
  // the map readable.
  const showWorldLabels = state.mode === 'playing';
  for (const sys of world.systems) drawSystem(ctx, sys, cam.zoom, showWorldLabels);
  drawStation(ctx, world.station, state, cam.zoom, showWorldLabels);
  for (const p of world.planets) drawPlanet(ctx, state, p, showWorldLabels);
  if (state.navTarget) drawNavTarget(ctx, state);
  drawShip(ctx, ship, state.elapsed);
  ctx.restore();

  if (state.mode === 'playing' || state.mode === 'summary' || state.mode === 'gameover') {
    drawHUD(ctx, state);
  }
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'summary') drawSummary(ctx, state, false);
  if (state.mode === 'gameover') drawSummary(ctx, state, true);
}
