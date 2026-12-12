// The cartographer's map: the right-hand panel where the atlas page fills
// with ink as the player explores. Explored corridors are drawn in chapter
// ink on parchment, the unexplored page stays dark, and the player, keys,
// Wardens and golden portal appear as the map earns them.

import { PANEL } from './config.js';
import { cellAt, cellKey } from './maze.js';
import { exitIsOpen, mapInkedPercent, objectiveText } from './state.js';
import { wardenRenderPos } from './wardens.js';

const MAP_BOX = { x: PANEL.x + 18, y: PANEL.y + 92, width: PANEL.width - 36, height: 242 };

export function drawCartographerPanel(ctx, state) {
  const { chapter } = state;
  // Panel parchment with an inked double border.
  ctx.save();
  ctx.fillStyle = '#e9d9b4';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 10);
  ctx.fill();
  ctx.strokeStyle = chapter.inkDeep;
  ctx.lineWidth = 3;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 10);
  ctx.stroke();
  ctx.lineWidth = 1;
  roundRect(ctx, PANEL.x + 7, PANEL.y + 7, PANEL.width - 14, PANEL.height - 14, 7);
  ctx.stroke();

  ctx.fillStyle = chapter.inkDeep;
  ctx.textAlign = 'center';
  ctx.font = '700 21px Georgia, "Times New Roman", serif';
  ctx.fillText("CARTOGRAPHER'S MAP", PANEL.x + PANEL.width / 2, PANEL.y + 36);
  ctx.font = '700 30px Georgia, "Times New Roman", serif';
  ctx.fillStyle = chapter.ink;
  ctx.fillText(`Map inked: ${mapInkedPercent(state)}%`, PANEL.x + PANEL.width / 2, PANEL.y + 72);

  drawCartographerMap(ctx, state);
  drawObjectiveAndLegend(ctx, state);
  ctx.restore();
}

/** The minimap itself: dark page, inked corridors, markers. */
export function drawCartographerMap(ctx, state) {
  const { maze, chapter } = state;
  if (!maze) return;
  const cell = Math.min(MAP_BOX.width / maze.cols, MAP_BOX.height / maze.rows);
  const mapWidth = cell * maze.cols;
  const mapHeight = cell * maze.rows;
  const originX = MAP_BOX.x + (MAP_BOX.width - mapWidth) / 2;
  const originY = MAP_BOX.y + (MAP_BOX.height - mapHeight) / 2;

  ctx.save();
  // The uninked page.
  ctx.fillStyle = chapter.fog;
  ctx.fillRect(originX - 4, originY - 4, mapWidth + 8, mapHeight + 8);
  ctx.strokeStyle = chapter.inkDeep;
  ctx.lineWidth = 2;
  ctx.strokeRect(originX - 4, originY - 4, mapWidth + 8, mapHeight + 8);

  // Explored cells: parchment floor, then ink walls along their edges.
  for (const key of state.explored) {
    const [x, y] = key.split(',').map(Number);
    const isVisible = state.visible.has(key);
    ctx.fillStyle = isVisible ? chapter.parchment : chapter.parchmentDim;
    ctx.fillRect(originX + x * cell, originY + y * cell, cell + 0.5, cell + 0.5);
  }
  ctx.strokeStyle = chapter.ink;
  ctx.lineWidth = Math.max(1.4, cell * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const key of state.explored) {
    const [x, y] = key.split(',').map(Number);
    const walls = cellAt(maze, x, y).walls;
    const px = originX + x * cell;
    const py = originY + y * cell;
    if (walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (walls.s) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    if (walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (walls.e) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
  }
  ctx.stroke();

  const centre = (cx, cy) => ({ x: originX + (cx + 0.5) * cell, y: originY + (cy + 0.5) * cell });

  // Chalk marks the player left at crossroads.
  ctx.strokeStyle = '#8a5a1d';
  ctx.lineWidth = 1.6;
  for (const key of state.chalkMarks) {
    const [x, y] = key.split(',').map(Number);
    const p = centre(x, y);
    const r = cell * 0.3;
    ctx.beginPath();
    ctx.moveTo(p.x - r, p.y - r); ctx.lineTo(p.x + r, p.y + r);
    ctx.moveTo(p.x + r, p.y - r); ctx.lineTo(p.x - r, p.y + r);
    ctx.stroke();
  }

  // Brass keys appear once their cell is inked (or while a pulse rings).
  for (const key of state.keys) {
    if (key.taken) continue;
    if (!state.explored.has(cellKey(key.x, key.y)) && state.pulseSecondsLeft <= 0) continue;
    const p = centre(key.x, key.y);
    drawMiniKey(ctx, p.x, p.y, Math.max(5, cell * 0.55));
  }

  // The golden portal always glows through the page — it can be found.
  const exit = centre(state.exitCell.x, state.exitCell.y);
  const pulse = 0.75 + 0.25 * Math.sin(state.animTime * 3);
  const glow = ctx.createRadialGradient(exit.x, exit.y, 0, exit.x, exit.y, cell * 1.7);
  glow.addColorStop(0, `rgba(255, 196, 64, ${0.85 * pulse})`);
  glow.addColorStop(1, 'rgba(255, 196, 64, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(exit.x, exit.y, cell * 1.7, 0, Math.PI * 2);
  ctx.fill();
  drawMiniCompass(ctx, exit.x, exit.y, Math.max(6, cell * 0.62), state.animTime * 0.6, exitIsOpen(state));

  // Wardens show on the map only where the player can currently see them.
  for (const warden of state.wardens) {
    if (!state.visible.has(cellKey(warden.cellX, warden.cellY))) continue;
    const pos = wardenRenderPos(warden);
    const p = centre(pos.x, pos.y);
    ctx.fillStyle = warden.mode === 'chase' ? '#c0392b' : '#5b2a6e';
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(3, cell * 0.3), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f7ead0';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // The cartographer: a copper dot with a white ring, impossible to lose.
  if (state.player) {
    const t = Math.min(1, state.player.moveProgress);
    const px = state.player.fromX + (state.player.toX - state.player.fromX) * t;
    const py = state.player.fromY + (state.player.toY - state.player.fromY) * t;
    const p = centre(px, py);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(4.5, cell * 0.42), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b87333';
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(3.2, cell * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawObjectiveAndLegend(ctx, state) {
  const { chapter } = state;
  const centreX = PANEL.x + PANEL.width / 2;
  let y = MAP_BOX.y + MAP_BOX.height + 34;

  ctx.textAlign = 'center';
  ctx.fillStyle = chapter.inkDeep;
  ctx.font = 'italic 600 16.5px Georgia, "Times New Roman", serif';
  wrapText(ctx, objectiveText(state), centreX, y, PANEL.width - 44, 21);
  y += 50;

  // Legend: what the marks on the page mean.
  ctx.font = '600 13.5px Georgia, serif';
  ctx.fillStyle = '#4a3820';
  ctx.textAlign = 'left';
  const legendY = y;
  drawMiniKey(ctx, PANEL.x + 30, legendY - 4, 17);
  ctx.fillText('key', PANEL.x + 48, legendY);
  drawMiniCompass(ctx, PANEL.x + 96, legendY - 4, 9, 0.4, true);
  ctx.fillText('portal', PANEL.x + 110, legendY);
  ctx.fillStyle = '#5b2a6e';
  ctx.beginPath();
  ctx.arc(PANEL.x + 172, legendY - 4, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3820';
  ctx.fillText('Warden', PANEL.x + 183, legendY);
  ctx.save();
  ctx.translate(PANEL.x + 252, legendY - 4);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#1d9e8f';
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();
  ctx.fillText('gem', PANEL.x + 264, legendY);
  y += 38;

  // Stamina and compass-pulse charges as little ink gauges.
  drawGauge(ctx, PANEL.x + 24, y, PANEL.width - 48, 'Sprint stamina', state.stamina / 100, chapter.accent);
  y += 34;
  ctx.textAlign = 'left';
  ctx.font = '600 15px Georgia, serif';
  ctx.fillStyle = chapter.inkDeep;
  ctx.fillText('Compass pulse (Space)', PANEL.x + 24, y + 5);
  for (let i = 0; i < 3; i++) {
    const cx = PANEL.x + PANEL.width - 92 + i * 30;
    ctx.beginPath();
    ctx.arc(cx, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < state.pulseCharges ? '#d4a017' : 'rgba(90,70,40,0.25)';
    ctx.fill();
    ctx.strokeStyle = chapter.inkDeep;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  y += 30;

  ctx.font = '14.5px Georgia, serif';
  ctx.fillStyle = '#4a3820';
  const lines = [
    'WASD / arrows — walk      Shift — sprint',
    'Click a cell — ink a route to it',
    'Space — compass pulse    C — chalk mark',
    'P — pause    M — mute    R — restart chapter',
  ];
  for (const line of lines) {
    ctx.fillText(line, PANEL.x + 24, y);
    y += 21;
  }
}

function drawGauge(ctx, x, y, width, label, fraction, colour) {
  ctx.textAlign = 'left';
  ctx.font = '600 15px Georgia, serif';
  ctx.fillStyle = '#3a2a14';
  ctx.fillText(label, x, y + 5);
  const barX = x + 118;
  const barWidth = width - 118;
  ctx.fillStyle = 'rgba(90,70,40,0.22)';
  roundRect(ctx, barX, y - 7, barWidth, 13, 6);
  ctx.fill();
  ctx.fillStyle = colour;
  if (fraction > 0.01) {
    roundRect(ctx, barX, y - 7, Math.max(10, barWidth * Math.min(1, fraction)), 13, 6);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(58,42,20,0.7)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, barX, y - 7, barWidth, 13, 6);
  ctx.stroke();
}

export function drawMiniKey(ctx, x, y, size) {
  ctx.save();
  ctx.strokeStyle = '#b8860b';
  ctx.fillStyle = '#e9b949';
  ctx.lineWidth = Math.max(1.6, size * 0.22);
  ctx.beginPath();
  ctx.arc(x - size * 0.28, y, size * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + size * 0.02, y);
  ctx.lineTo(x + size * 0.62, y);
  ctx.moveTo(x + size * 0.42, y);
  ctx.lineTo(x + size * 0.42, y + size * 0.3);
  ctx.moveTo(x + size * 0.62, y);
  ctx.lineTo(x + size * 0.62, y + size * 0.36);
  ctx.stroke();
  ctx.restore();
}

export function drawMiniCompass(ctx, x, y, radius, rotation, open) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = open ? '#ffd24d' : '#c9a227';
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -radius);
    ctx.lineTo(radius * 0.22, 0);
    ctx.lineTo(-radius * 0.22, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

export function wrapText(ctx, text, centreX, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  lines.forEach((entry, i) => ctx.fillText(entry, centreX, y + i * lineHeight));
  return lines.length;
}
