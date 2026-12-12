// Rendering the page: parchment, hatched ink walls, fog of war, the golden
// Compass Portal, keys, gems, Wardens, the cartographer, particles and the
// HUD. Everything is drawn on one 1280x720 canvas so screenshots are exact.

import { VIEW_WIDTH, VIEW_HEIGHT, HUD_HEIGHT } from './config.js';
import { cellAt, cellKey } from './maze.js';
import { cellCenterPx, exitIsOpen, mapInkedPercent } from './state.js';
import { wardenRenderPos } from './wardens.js';
import { drawCartographerPanel, drawMiniKey, roundRect } from './minimap.js';

export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

/** Full play scene: page, maze, fog, entities, panel, HUD, messages. */
export function drawPlayScene(ctx, state) {
  drawDeskBackground(ctx, state);
  ctx.save();
  if (state.shakeSeconds > 0) {
    const magnitude = state.shakeSeconds * 14;
    ctx.translate(
      Math.sin(state.animTime * 70) * magnitude,
      Math.cos(state.animTime * 63) * magnitude * 0.7,
    );
  }
  drawMazePage(ctx, state);
  drawRouteLine(ctx, state);
  drawItems(ctx, state);
  drawExitPortal(ctx, state);
  drawChalkMarks(ctx, state);
  drawInkTrail(ctx, state);
  drawWardens(ctx, state);
  drawPlayer(ctx, state);
  drawFogOfWar(ctx, state);
  drawPortalBeacon(ctx, state);
  drawPulseArrow(ctx, state);
  drawParticles(ctx, state);
  ctx.restore();
  drawCartographerPanel(ctx, state);
  drawHud(ctx, state);
  drawMessageBanner(ctx, state);
  if (state.flashSeconds > 0) {
    ctx.fillStyle = `rgba(160, 30, 30, ${Math.min(0.4, state.flashSeconds * 0.55)})`;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }
}

/** The wooden desk the atlas lies on, with a soft vignette. */
export function drawDeskBackground(ctx, state) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  gradient.addColorStop(0, '#3d2c1c');
  gradient.addColorStop(0.5, '#54402a');
  gradient.addColorStop(1, '#33251a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Desk planks.
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 2;
  for (let y = 90; y < VIEW_HEIGHT; y += 118) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_WIDTH, y + 6);
    ctx.stroke();
  }
  // A decorative compass rose watermark in the desk corner.
  drawCompassRose(ctx, 70, VIEW_HEIGHT - 46, 30, state.animTime * 0.05, 'rgba(212,175,55,0.20)');
}

function drawMazePage(ctx, state) {
  const { view, maze, chapter } = state;
  // The parchment sheet under the maze.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = chapter.parchment;
  roundRect(ctx, view.x - 12, view.y - 12, view.width + 24, view.height + 24, 8);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = chapter.inkDeep;
  ctx.lineWidth = 2.5;
  roundRect(ctx, view.x - 12, view.y - 12, view.width + 24, view.height + 24, 8);
  ctx.stroke();

  // Faint survey grid + deterministic parchment flecks.
  ctx.strokeStyle = 'rgba(120,90,50,0.13)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= maze.cols; x++) {
    ctx.moveTo(view.x + x * view.cell, view.y);
    ctx.lineTo(view.x + x * view.cell, view.y + view.height);
  }
  for (let y = 0; y <= maze.rows; y++) {
    ctx.moveTo(view.x, view.y + y * view.cell);
    ctx.lineTo(view.x + view.width, view.y + y * view.cell);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(140,105,55,0.16)';
  for (let i = 0; i < 130; i++) {
    const fx = view.x + ((i * 173) % Math.max(1, view.width));
    const fy = view.y + ((i * 269) % Math.max(1, view.height));
    ctx.fillRect(fx, fy, 2.4, 1.4);
  }

  // Explored floors get a warmer wash so the inked region reads at a glance.
  for (const key of state.explored) {
    const [x, y] = key.split(',').map(Number);
    ctx.fillStyle = state.visible.has(key) ? 'rgba(255,242,196,0.9)' : 'rgba(236,210,156,0.92)';
    ctx.fillRect(view.x + x * view.cell, view.y + y * view.cell, view.cell, view.cell);
  }

  drawInkWalls(ctx, state);
}

/** Walls as thick ink strokes with a lighter hatch echo beside them. */
function drawInkWalls(ctx, state) {
  const { view, maze, chapter } = state;
  const segments = [];
  for (const cell of maze.cells) {
    const px = view.x + cell.x * view.cell;
    const py = view.y + cell.y * view.cell;
    const exploredHere = state.explored.has(cellKey(cell.x, cell.y));
    if (cell.walls.n) segments.push([px, py, px + view.cell, py, exploredHere]);
    if (cell.walls.w) segments.push([px, py, px, py + view.cell, exploredHere]);
    if (cell.y === maze.rows - 1 && cell.walls.s) segments.push([px, py + view.cell, px + view.cell, py + view.cell, exploredHere]);
    if (cell.x === maze.cols - 1 && cell.walls.e) segments.push([px + view.cell, py, px + view.cell, py + view.cell, exploredHere]);
  }
  ctx.lineCap = 'round';
  // Hatch shadow pass, offset like a second pen stroke.
  ctx.strokeStyle = 'rgba(70,50,25,0.30)';
  ctx.lineWidth = Math.max(2, view.cell * 0.13);
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of segments) {
    ctx.moveTo(x1 + 2.5, y1 + 2.5);
    ctx.lineTo(x2 + 2.5, y2 + 2.5);
  }
  ctx.stroke();
  // Main ink pass: deep where explored, ghostly where the page is uninked.
  for (const exploredPass of [false, true]) {
    ctx.strokeStyle = exploredPass ? chapter.inkDeep : 'rgba(60,45,30,0.34)';
    ctx.lineWidth = exploredPass ? Math.max(3, view.cell * 0.16) : Math.max(2, view.cell * 0.10);
    ctx.beginPath();
    for (const [x1, y1, x2, y2, explored] of segments) {
      if (explored !== exploredPass) continue;
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
  }
}

/**
 * Fog of war: unexplored cells sink into dark ink, explored-but-unseen
 * cells keep a dim memory wash, and a warm radial light follows the player.
 */
export function drawFogOfWar(ctx, state) {
  const { view, maze, chapter } = state;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const key = cellKey(x, y);
      if (state.visible.has(key)) continue;
      ctx.fillStyle = state.explored.has(key) ? hexToRgba(chapter.fog, 0.15) : hexToRgba(chapter.fog, 0.80);
      ctx.fillRect(view.x + x * view.cell - 0.5, view.y + y * view.cell - 0.5, view.cell + 1, view.cell + 1);
    }
  }
  // Warm light pool around the cartographer.
  const pos = playerRenderPos(state);
  const centre = cellCenterPx(state, pos.x, pos.y);
  const radius = view.cell * 3.9;
  const light = ctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, radius);
  light.addColorStop(0, 'rgba(255, 226, 150, 0.20)');
  light.addColorStop(0.65, 'rgba(255, 226, 150, 0.07)');
  light.addColorStop(1, 'rgba(255, 226, 150, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(centre.x - radius, centre.y - radius, radius * 2, radius * 2);
}

/** The portal's golden glow shines through fog so it can always be found. */
function drawPortalBeacon(ctx, state) {
  const centre = cellCenterPx(state, state.exitCell.x, state.exitCell.y);
  const open = exitIsOpen(state);
  const pulse = 0.8 + 0.2 * Math.sin(state.animTime * 3.2);
  const radius = state.view.cell * (open ? 2.1 : 1.55) * pulse;
  const glow = ctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, radius);
  glow.addColorStop(0, `rgba(255, 205, 70, ${open ? 0.75 : 0.5})`);
  glow.addColorStop(0.55, 'rgba(255, 180, 40, 0.22)');
  glow.addColorStop(1, 'rgba(255, 180, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, radius, 0, Math.PI * 2);
  ctx.fill();
  if (!state.visible.has(cellKey(state.exitCell.x, state.exitCell.y))) {
    drawCompassRose(ctx, centre.x, centre.y, state.view.cell * 0.42, state.animTime * 0.7, open ? '#ffd24d' : '#d9a92c');
  }
}

export function playerRenderPos(state) {
  const p = state.player;
  const t = Math.min(1, p.moveProgress);
  // Slight ease so steps feel like a pen gliding, not a teleport.
  const eased = t * t * (3 - 2 * t);
  return {
    x: p.fromX + (p.toX - p.fromX) * eased,
    y: p.fromY + (p.toY - p.fromY) * eased,
  };
}

function drawPlayer(ctx, state) {
  const pos = playerRenderPos(state);
  const centre = cellCenterPx(state, pos.x, pos.y);
  const cell = state.view.cell;
  const radius = cell * 0.39;
  const blink = state.invulnerableSeconds > 0 && Math.floor(state.animTime * 9) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  // A pale ring so the cartographer is never lost in the ink.
  ctx.strokeStyle = 'rgba(255, 246, 221, 0.95)';
  ctx.lineWidth = Math.max(2.4, cell * 0.06);
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, radius * 1.14, 0, Math.PI * 2);
  ctx.stroke();
  // Shadow.
  ctx.fillStyle = 'rgba(40,25,10,0.35)';
  ctx.beginPath();
  ctx.ellipse(centre.x, centre.y + radius * 0.85, radius * 0.85, radius * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak: a teal-ink cartographer with a copper hood rim.
  const bob = state.player.walking ? Math.sin(state.animTime * 16) * cell * 0.03 : 0;
  const body = ctx.createRadialGradient(
    centre.x - radius * 0.3, centre.y - radius * 0.4 + bob, radius * 0.2,
    centre.x, centre.y + bob, radius * 1.15,
  );
  body.addColorStop(0, '#2e7d8c');
  body.addColorStop(1, '#14424f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(centre.x, centre.y + bob, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0d2c35';
  ctx.lineWidth = Math.max(2, cell * 0.05);
  ctx.stroke();
  // Hood + face.
  ctx.fillStyle = '#f2cf9e';
  ctx.beginPath();
  ctx.arc(centre.x, centre.y - radius * 0.18 + bob, radius * 0.52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b87333';
  ctx.lineWidth = Math.max(2.4, cell * 0.07);
  ctx.beginPath();
  ctx.arc(centre.x, centre.y - radius * 0.2 + bob, radius * 0.66, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  // Eyes look toward travel direction.
  const lookX = state.player.facing.dx * radius * 0.16;
  const lookY = state.player.facing.dy * radius * 0.12;
  ctx.fillStyle = '#26303a';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(centre.x + side * radius * 0.2 + lookX, centre.y - radius * 0.16 + lookY + bob, Math.max(1.6, radius * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  // The brass compass in hand.
  const handX = centre.x + radius * 0.78;
  const handY = centre.y + radius * 0.42 + bob;
  ctx.fillStyle = '#e9b949';
  ctx.beginPath();
  ctx.arc(handX, handY, radius * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a1d';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  drawCompassRose(ctx, handX, handY, radius * 0.24, state.animTime * 1.4, '#7a4a12');
  ctx.restore();
}

function drawWardens(ctx, state) {
  const cell = state.view.cell;
  for (const warden of state.wardens) {
    if (!state.explored.has(cellKey(warden.cellX, warden.cellY))) continue;
    const pos = wardenRenderPos(warden);
    const centre = cellCenterPx(state, pos.x, pos.y);
    const radius = cell * 0.36;
    const hover = Math.sin(state.animTime * 2.6 + warden.phase) * cell * 0.045;
    const chasing = warden.mode === 'chase';
    ctx.save();
    if (!state.visible.has(cellKey(warden.cellX, warden.cellY))) ctx.globalAlpha = 0.4;
    // Shadow + trailing ink cloak.
    ctx.fillStyle = 'rgba(30,15,40,0.4)';
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y + radius * 0.95, radius * 0.8, radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    const cloak = ctx.createRadialGradient(
      centre.x, centre.y - radius * 0.5 + hover, radius * 0.2,
      centre.x, centre.y + hover, radius * 1.25,
    );
    cloak.addColorStop(0, chasing ? '#7d2a3a' : '#4a2d63');
    cloak.addColorStop(1, chasing ? '#3d1220' : '#221233');
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(centre.x, centre.y - radius * 1.15 + hover);
    ctx.quadraticCurveTo(centre.x + radius * 1.05, centre.y - radius * 0.2 + hover, centre.x + radius * 0.78, centre.y + radius * 0.95 + hover);
    for (let i = 0; i < 4; i++) {
      const waveX = centre.x + radius * (0.78 - i * 0.52);
      ctx.quadraticCurveTo(waveX - radius * 0.26, centre.y + radius * (0.62 + (i % 2) * 0.3) + hover, waveX - radius * 0.52, centre.y + radius * 0.95 + hover);
    }
    ctx.quadraticCurveTo(centre.x - radius * 1.05, centre.y - radius * 0.2 + hover, centre.x, centre.y - radius * 1.15 + hover);
    ctx.fill();
    // Pale mask face with hollow eyes.
    ctx.fillStyle = '#efe6d4';
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y - radius * 0.42 + hover, radius * 0.46, radius * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = chasing ? '#c0392b' : '#2c1a3a';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(centre.x + side * radius * 0.19, centre.y - radius * 0.48 + hover, radius * 0.1, radius * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = chasing ? '#c0392b' : '#2c1a3a';
    ctx.lineWidth = Math.max(1.4, cell * 0.035);
    ctx.beginPath();
    ctx.arc(centre.x, centre.y - radius * 0.18 + hover, radius * 0.2, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    if (chasing) {
      ctx.fillStyle = '#e74c3c';
      ctx.font = `900 ${Math.max(14, cell * 0.5)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText('!', centre.x, centre.y - radius * 1.45 + hover);
    }
    ctx.restore();
  }
}

function drawItems(ctx, state) {
  const cell = state.view.cell;
  // Ink gems: teal diamonds that sparkle.
  for (const gem of state.gems) {
    if (gem.taken || !state.explored.has(cellKey(gem.x, gem.y))) continue;
    const centre = cellCenterPx(state, gem.x, gem.y);
    const size = cell * (0.26 + 0.035 * Math.sin(state.animTime * 3.4 + gem.phase));
    ctx.save();
    ctx.translate(centre.x, centre.y);
    ctx.rotate(Math.PI / 4);
    const gradient = ctx.createLinearGradient(-size, -size, size, size);
    gradient.addColorStop(0, '#7fe3d4');
    gradient.addColorStop(0.55, '#1d9e8f');
    gradient.addColorStop(1, '#0f5f57');
    ctx.fillStyle = gradient;
    ctx.fillRect(-size / 1.4, -size / 1.4, size * 1.42, size * 1.42);
    ctx.strokeStyle = '#0a3f3a';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-size / 1.4, -size / 1.4, size * 1.42, size * 1.42);
    ctx.restore();
    drawSparkle(ctx, centre.x + size * 0.7, centre.y - size * 0.7, size * 0.42, state.animTime * 2 + gem.phase);
  }
  // Brass keys on a soft golden halo.
  for (const key of state.keys) {
    if (key.taken || !state.explored.has(cellKey(key.x, key.y))) continue;
    const centre = cellCenterPx(state, key.x, key.y);
    const bob = Math.sin(state.animTime * 2.8 + key.x) * cell * 0.05;
    const halo = ctx.createRadialGradient(centre.x, centre.y + bob, 0, centre.x, centre.y + bob, cell * 0.62);
    halo.addColorStop(0, 'rgba(255,205,70,0.55)');
    halo.addColorStop(1, 'rgba(255,205,70,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(centre.x, centre.y + bob, cell * 0.62, 0, Math.PI * 2);
    ctx.fill();
    drawMiniKey(ctx, centre.x, centre.y + bob, cell * 0.78);
  }
}

/** The golden Compass Portal: rotating rose, chains while sealed. */
function drawExitPortal(ctx, state) {
  const centre = cellCenterPx(state, state.exitCell.x, state.exitCell.y);
  const cell = state.view.cell;
  const open = exitIsOpen(state);
  const radius = cell * 0.46;
  ctx.save();
  // Stone ring.
  ctx.strokeStyle = open ? '#d4a017' : '#8a6d2f';
  ctx.lineWidth = Math.max(3, cell * 0.11);
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = open ? 'rgba(255,220,110,0.9)' : 'rgba(90,70,35,0.85)';
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, radius * 0.88, 0, Math.PI * 2);
  ctx.fill();
  drawCompassRose(
    ctx, centre.x, centre.y, radius * 0.82,
    state.animTime * (open ? 1.5 : 0.45),
    open ? '#b8860b' : '#5e4a1c',
  );
  if (!open) {
    // Sealing chains + padlock: unmistakably locked.
    ctx.strokeStyle = '#3d3d46';
    ctx.lineWidth = Math.max(2.4, cell * 0.08);
    ctx.setLineDash([cell * 0.14, cell * 0.09]);
    ctx.beginPath();
    ctx.moveTo(centre.x - radius, centre.y - radius * 0.55);
    ctx.lineTo(centre.x + radius, centre.y + radius * 0.55);
    ctx.moveTo(centre.x + radius, centre.y - radius * 0.55);
    ctx.lineTo(centre.x - radius, centre.y + radius * 0.55);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#4a4a55';
    const lockW = cell * 0.34;
    const lockH = cell * 0.3;
    roundRect(ctx, centre.x - lockW / 2, centre.y - lockH / 2 + cell * 0.05, lockW, lockH, 3);
    ctx.fill();
    ctx.strokeStyle = '#4a4a55';
    ctx.lineWidth = Math.max(2.4, cell * 0.07);
    ctx.beginPath();
    ctx.arc(centre.x, centre.y - lockH / 2 + cell * 0.05, lockW * 0.32, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffd24d';
    ctx.beginPath();
    ctx.arc(centre.x, centre.y + cell * 0.06, Math.max(2, cell * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Eight-point compass rose, the atlas's signature mark. */
export function drawCompassRose(ctx, x, y, radius, rotation, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = colour;
  for (let i = 0; i < 8; i++) {
    const long = i % 2 === 0;
    const length = long ? radius : radius * 0.58;
    const width = radius * (long ? 0.16 : 0.11);
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.beginPath();
    ctx.moveTo(0, -length);
    ctx.lineTo(width, 0);
    ctx.lineTo(0, length * 0.22);
    ctx.lineTo(-width, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSparkle(ctx, x, y, size, phase) {
  const alpha = 0.45 + 0.55 * Math.abs(Math.sin(phase));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x - size, y); ctx.lineTo(x + size, y);
  ctx.moveTo(x, y - size); ctx.lineTo(x, y + size);
  ctx.stroke();
  ctx.restore();
}

function drawRouteLine(ctx, state) {
  if (state.route.length === 0) return;
  const pos = playerRenderPos(state);
  const points = [cellCenterPx(state, pos.x, pos.y)];
  for (const cell of state.route) points.push(cellCenterPx(state, cell.x, cell.y));
  ctx.save();
  ctx.strokeStyle = 'rgba(184, 115, 51, 0.95)';
  ctx.lineWidth = Math.max(3, state.view.cell * 0.09);
  ctx.setLineDash([state.view.cell * 0.22, state.view.cell * 0.16]);
  ctx.lineDashOffset = -state.animTime * 42;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Destination pin: a copper ring with a compass tick.
  const goal = points[points.length - 1];
  ctx.strokeStyle = '#b87333';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(goal.x, goal.y, state.view.cell * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#b87333';
  ctx.beginPath();
  ctx.arc(goal.x, goal.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawChalkMarks(ctx, state) {
  ctx.save();
  ctx.strokeStyle = 'rgba(138, 90, 29, 0.95)';
  ctx.lineWidth = Math.max(2.4, state.view.cell * 0.07);
  ctx.lineCap = 'round';
  for (const key of state.chalkMarks) {
    const [x, y] = key.split(',').map(Number);
    const centre = cellCenterPx(state, x, y);
    const r = state.view.cell * 0.26;
    ctx.beginPath();
    ctx.moveTo(centre.x - r, centre.y - r);
    ctx.lineTo(centre.x + r, centre.y + r);
    ctx.moveTo(centre.x + r, centre.y - r);
    ctx.lineTo(centre.x - r, centre.y + r);
    ctx.stroke();
  }
  ctx.restore();
}

function drawInkTrail(ctx, state) {
  for (const print of state.inkTrail) {
    const centre = cellCenterPx(state, print.x, print.y);
    const alpha = Math.max(0, 0.34 - print.age * 0.045);
    ctx.fillStyle = `rgba(29, 78, 95, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(
      centre.x + print.offsetX, centre.y + print.offsetY,
      state.view.cell * 0.1, state.view.cell * 0.16, print.angle, 0, Math.PI * 2,
    );
    ctx.fill();
  }
}

function drawPulseArrow(ctx, state) {
  if (state.pulseSecondsLeft <= 0 || !state.pulseTarget) return;
  const pos = playerRenderPos(state);
  const from = cellCenterPx(state, pos.x, pos.y);
  const to = cellCenterPx(state, state.pulseTarget.x, state.pulseTarget.y);
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const bob = Math.sin(state.animTime * 6) * 5;
  const distance = state.view.cell * 1.15 + bob;
  const tipX = from.x + Math.cos(angle) * distance;
  const tipY = from.y + Math.sin(angle) * distance;
  ctx.save();
  ctx.globalAlpha = Math.min(1, state.pulseSecondsLeft);
  ctx.translate(tipX, tipY);
  ctx.rotate(angle);
  ctx.fillStyle = '#d4a017';
  ctx.strokeStyle = '#7a4a12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-7, -10);
  ctx.lineTo(-1, 0);
  ctx.lineTo(-7, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Expanding ring from the player.
  const ringRadius = ((3 - state.pulseSecondsLeft) % 1) * state.view.cell * 3.4;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 0.5 - ringRadius / (state.view.cell * 7));
  ctx.strokeStyle = '#d4a017';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(from.x, from.y, ringRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    const alpha = Math.max(0, 1 - particle.age / particle.life);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size * (1 - particle.age / particle.life * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Top HUD: chapter, clock, steps, score, keys, hearts, map percent. */
export function drawHud(ctx, state) {
  ctx.save();
  const gradient = ctx.createLinearGradient(0, 0, 0, HUD_HEIGHT);
  gradient.addColorStop(0, '#2e2013');
  gradient.addColorStop(1, '#453218');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_WIDTH, HUD_HEIGHT);
  ctx.fillStyle = '#d4a017';
  ctx.fillRect(0, HUD_HEIGHT - 3, VIEW_WIDTH, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f7ead0';
  ctx.font = '700 22px Georgia, "Times New Roman", serif';
  ctx.fillText(state.chapter.name, 20, 30);
  ctx.font = 'italic 14.5px Georgia, serif';
  ctx.fillStyle = '#d9c69c';
  ctx.fillText('The Inkbound Atlas — Maze of the Nine Compasses', 20, 53);

  const stats = [
    { label: 'TIME', value: formatClock(state.timeLeft), warn: state.timeLeft <= 30 },
    { label: 'STEPS', value: String(state.steps) },
    { label: 'SCORE', value: state.score.toLocaleString('en-US') },
    { label: 'MAP', value: `${mapInkedPercent(state)}%` },
  ];
  let x = 470;
  for (const stat of stats) {
    ctx.textAlign = 'center';
    ctx.font = '700 12px Georgia, serif';
    ctx.fillStyle = '#c9a86a';
    ctx.fillText(stat.label, x + 44, 22);
    ctx.font = '800 27px Georgia, serif';
    ctx.fillStyle = stat.warn && Math.floor(state.animTime * 2) % 2 === 0 ? '#ff7a5c' : '#fff6dd';
    ctx.fillText(stat.value, x + 44, 53);
    x += 96;
  }

  // Brass keys held / needed.
  ctx.textAlign = 'center';
  ctx.font = '700 12px Georgia, serif';
  ctx.fillStyle = '#c9a86a';
  ctx.fillText('BRASS KEYS', x + 52, 22);
  for (let i = 0; i < state.chapter.keysNeeded; i++) {
    ctx.save();
    if (i >= state.keysHeld) ctx.globalAlpha = 0.28;
    drawMiniKey(ctx, x + 34 + i * 40, 42, 26);
    ctx.restore();
  }
  x += 112;

  // Hearts.
  ctx.font = '700 12px Georgia, serif';
  ctx.fillStyle = '#c9a86a';
  ctx.fillText('HEARTS', x + 52, 22);
  for (let i = 0; i < 3; i++) {
    drawHeart(ctx, x + 28 + i * 36, 42, 13, i < state.hearts);
  }
  ctx.restore();
}

export function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.bezierCurveTo(-16, 0, -11, -13, -4.5, -13);
  ctx.bezierCurveTo(-1, -13, 0, -9.5, 0, -7);
  ctx.bezierCurveTo(0, -9.5, 1, -13, 4.5, -13);
  ctx.bezierCurveTo(11, -13, 16, 0, 0, 12);
  ctx.closePath();
  ctx.fillStyle = filled ? '#d64550' : 'rgba(220,200,170,0.22)';
  ctx.fill();
  ctx.strokeStyle = filled ? '#8e2430' : 'rgba(220,200,170,0.4)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  if (filled) {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-5.5, -6.5, 3.4, 2.2, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMessageBanner(ctx, state) {
  if (state.messageSeconds <= 0 || !state.message) return;
  ctx.save();
  ctx.font = '700 21px Georgia, serif';
  const width = ctx.measureText(state.message).width + 52;
  const x = (VIEW_WIDTH - width) / 2;
  const y = HUD_HEIGHT + 14;
  ctx.globalAlpha = Math.min(1, state.messageSeconds);
  ctx.fillStyle = 'rgba(38, 26, 14, 0.92)';
  roundRect(ctx, x, y, width, 42, 21);
  ctx.fill();
  ctx.strokeStyle = '#d4a017';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, width, 42, 21);
  ctx.stroke();
  ctx.fillStyle = '#fff3c4';
  ctx.textAlign = 'center';
  ctx.fillText(state.message, VIEW_WIDTH / 2, y + 28);
  ctx.restore();
}

export function hexToRgba(hex, alpha) {
  const value = parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
