// The Inkbound Atlas — main loop and rules wiring. Owns the state, applies
// player intent (keyboard walking, click-to-ink routes, sprint, compass
// pulse, chalk marks), runs the clock and the Wardens, and publishes a
// #debug-state JSON snapshot so automated playtests can read the game.

import {
  PLAYER_STEP_SECONDS, PLAYER_SPRINT_SECONDS, INVULNERABLE_SECONDS, SCORE_VALUES,
} from './config.js';
import { createRandom } from './random.js';
import { canStep, findPathBfs, DIRECTIONS, cellKey } from './maze.js';
import {
  createGameState, setupChapter, updateFogOfWar, exitIsOpen, mapInkedPercent,
  currentObjective, showMessage, completeChapter, cellCenterPx,
} from './state.js';
import { updateWardens } from './wardens.js';
import { createInput } from './input.js';
import { drawPlayScene } from './render.js';
import {
  drawTitleScreen, drawIntroScreen, drawPauseScreen, drawLevelWinScreen,
  drawFinalWinScreen, drawLoseScreen, currentButtons,
} from './screens.js';
import { stageScreenshotScene } from './shots.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const debugNode = document.getElementById('debug-state');

const state = createGameState();
const wardenRandom = createRandom('inkbound-wardens-live');
let bumpCooldown = 0;
let lockedCooldown = 0;
let sparkleTimer = 0;

const params = new URLSearchParams(window.location.search);
if (params.get('seed')) state.seedBase = `inkbound-atlas-${params.get('seed')}`;
setupChapter(state, 0);
state.screen = 'title';
if (params.get('shot')) stageScreenshotScene(state, params.get('shot'));

// ---------------------------------------------------------------- actions

function startNewRun() {
  state.score = 0;
  state.steps = 0;
  state.runStats = [];
  setupChapter(state, 0);
  state.screen = 'intro';
}

function restartChapter() {
  state.score = state.scoreAtChapterStart;
  state.steps = state.stepsAtChapterStart;
  setupChapter(state, state.chapterIndex);
  state.screen = 'play';
  showMessage(state, 'The chapter is redrawn. Fresh ink, fresh courage.');
}

function quitToTitle() {
  state.score = 0;
  state.steps = 0;
  state.runStats = [];
  setupChapter(state, 0);
  state.screen = 'title';
}

function loseChapter(reason) {
  state.loseReason = reason;
  state.screen = 'lose';
  audio.playLose();
}

function burstAtCell(cellX, cellY, colour, count = 16, speed = 130) {
  const centre = cellCenterPx(state, cellX, cellY);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x: centre.x,
      y: centre.y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 40,
      age: 0,
      life: 0.55 + Math.random() * 0.5,
      size: 2.4 + Math.random() * 3.4,
      colour,
    });
  }
}

function handleButton(id) {
  audio.ensureAudio();
  audio.playClick();
  switch (id) {
    case 'start':
      startNewRun();
      break;
    case 'begin':
    case 'resume':
      state.screen = 'play';
      break;
    case 'restart':
    case 'retryChapter':
      restartChapter();
      break;
    case 'nextChapter':
      setupChapter(state, state.chapterIndex + 1);
      state.screen = 'intro';
      break;
    case 'playAgain':
      startNewRun();
      break;
    case 'quitToTitle':
      quitToTitle();
      break;
    default:
      break;
  }
}

function fireCompassPulse() {
  if (state.pulseCharges <= 0) {
    showMessage(state, 'The compass is spent for this chapter.');
    audio.playLockedRattle();
    return;
  }
  state.pulseCharges--;
  state.pulseTarget = currentObjective(state);
  state.pulseSecondsLeft = 3;
  audio.playPulse();
  showMessage(
    state,
    state.pulseTarget.kind === 'key'
      ? 'The compass needle swings toward a brass key…'
      : 'The compass needle swings toward the portal…',
    2.2,
  );
}

function toggleChalkMark() {
  const key = cellKey(state.player.cellX, state.player.cellY);
  if (state.chalkMarks.has(key)) {
    state.chalkMarks.delete(key);
    showMessage(state, 'Chalk mark rubbed away.', 1.4);
  } else {
    state.chalkMarks.add(key);
    state.score += SCORE_VALUES.chalkMark;
    showMessage(state, 'Chalk cross marked — it shows on your map.', 1.6);
  }
  audio.playChalk();
}

const input = createInput(canvas, {
  onDirectionPressed() {
    audio.ensureAudio();
    if (state.screen === 'play') state.route = []; // hands on the pen override the route
  },
  onActionKey(code) {
    audio.ensureAudio();
    if (code === 'KeyM') {
      const muted = audio.toggleMuted();
      if (state.screen === 'play') showMessage(state, muted ? 'Sound muted.' : 'Sound on.', 1.4);
      return;
    }
    switch (state.screen) {
      case 'title':
        if (code === 'Enter' || code === 'Space') handleButton('start');
        break;
      case 'intro':
        if (code === 'Enter' || code === 'Space') handleButton('begin');
        break;
      case 'play':
        if (code === 'Space') fireCompassPulse();
        else if (code === 'KeyC') toggleChalkMark();
        else if (code === 'KeyP' || code === 'Escape') state.screen = 'pause';
        else if (code === 'KeyR') restartChapter();
        break;
      case 'pause':
        if (code === 'KeyP' || code === 'Escape' || code === 'Enter') state.screen = 'play';
        else if (code === 'KeyR') restartChapter();
        break;
      case 'levelWin':
        if (code === 'Enter' || code === 'Space') handleButton('nextChapter');
        break;
      case 'finalWin':
        if (code === 'Enter' || code === 'Space') handleButton('playAgain');
        break;
      case 'lose':
        if (code === 'Enter' || code === 'Space' || code === 'KeyR') restartChapter();
        break;
      default:
        break;
    }
  },
  onCanvasClick(x, y) {
    audio.ensureAudio();
    if (state.screen !== 'play') {
      const button = currentButtons().find(
        (b) => x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height,
      );
      if (button) handleButton(button.id);
      return;
    }
    // Click-to-walk: ink a dotted route to the clicked cell.
    const { view, maze, player } = state;
    const cellX = Math.floor((x - view.x) / view.cell);
    const cellY = Math.floor((y - view.y) / view.cell);
    if (cellX < 0 || cellY < 0 || cellX >= maze.cols || cellY >= maze.rows) return;
    const baseX = player.moveProgress < 1 ? player.toX : player.cellX;
    const baseY = player.moveProgress < 1 ? player.toY : player.cellY;
    if (cellX === baseX && cellY === baseY) return;
    const path = findPathBfs(maze, baseX, baseY, cellX, cellY);
    if (path && path.length > 0) {
      state.route = path;
      state.routeGoal = { x: cellX, y: cellY };
      audio.playClick();
    }
  },
});

// ---------------------------------------------------------------- movement

function beginStep(nextX, nextY) {
  const { player } = state;
  player.fromX = player.cellX;
  player.fromY = player.cellY;
  player.toX = nextX;
  player.toY = nextY;
  player.facing = { dx: nextX - player.cellX, dy: nextY - player.cellY };
  player.moveProgress = 0;
  player.walking = true;
}

function chooseNextStep() {
  const { player, maze } = state;
  const direction = input.currentDirection();
  if (direction) {
    const dir = DIRECTIONS.find((d) => d.dx === direction.dx && d.dy === direction.dy);
    player.facing = { ...direction };
    if (canStep(maze, player.cellX, player.cellY, dir)) {
      beginStep(player.cellX + dir.dx, player.cellY + dir.dy);
      return true;
    }
    if (bumpCooldown <= 0) {
      audio.playBump();
      bumpCooldown = 0.35;
    }
    return false;
  }
  if (state.route.length > 0) {
    const next = state.route.shift();
    // The route was inked from a known cell; if anything moved us, re-ink it.
    if (Math.abs(next.x - player.cellX) + Math.abs(next.y - player.cellY) !== 1) {
      const goal = state.routeGoal;
      state.route = goal ? (findPathBfs(maze, player.cellX, player.cellY, goal.x, goal.y) ?? []) : [];
      return chooseNextStep();
    }
    beginStep(next.x, next.y);
    return true;
  }
  player.walking = false;
  return false;
}

function onArriveAtCell() {
  const { player } = state;
  state.steps++;
  state.inkTrail.push({
    x: player.cellX,
    y: player.cellY,
    age: 0,
    offsetX: (state.steps % 2 === 0 ? -1 : 1) * state.view.cell * 0.12,
    offsetY: state.view.cell * 0.14,
    angle: Math.atan2(player.facing.dy, player.facing.dx) + Math.PI / 2,
  });
  if (state.inkTrail.length > 90) state.inkTrail.shift();
  audio.playStep();
  updateFogOfWar(state);

  for (const key of state.keys) {
    if (!key.taken && key.x === player.cellX && key.y === player.cellY) {
      key.taken = true;
      state.keysHeld++;
      state.score += SCORE_VALUES.key;
      burstAtCell(key.x, key.y, '#e9b949', 22, 150);
      if (exitIsOpen(state)) {
        audio.playPortalOpen();
        showMessage(state, 'The last key turns — the Compass Portal is OPEN!', 3.4);
        burstAtCell(state.exitCell.x, state.exitCell.y, '#ffd24d', 34, 190);
      } else {
        audio.playKeyPickup();
        showMessage(state, `Brass key claimed (${state.keysHeld}/${state.chapter.keysNeeded}).`, 2.6);
      }
    }
  }
  for (const gem of state.gems) {
    if (!gem.taken && gem.x === player.cellX && gem.y === player.cellY) {
      gem.taken = true;
      state.score += SCORE_VALUES.gem;
      audio.playGemPickup();
      burstAtCell(gem.x, gem.y, '#2fd4bd', 14, 110);
      showMessage(state, `Ink gem +${SCORE_VALUES.gem}`, 1.5);
    }
  }
  if (player.cellX === state.exitCell.x && player.cellY === state.exitCell.y) {
    if (exitIsOpen(state)) {
      finishChapter();
    } else if (lockedCooldown <= 0) {
      audio.playLockedRattle();
      lockedCooldown = 1.2;
      const left = state.chapter.keysNeeded - state.keysHeld;
      showMessage(state, `Sealed. The portal needs ${left} more brass key${left > 1 ? 's' : ''}.`, 2.6);
    }
  }
}

function finishChapter() {
  const stats = completeChapter(state);
  burstAtCell(state.exitCell.x, state.exitCell.y, '#ffd24d', 46, 230);
  burstAtCell(state.exitCell.x, state.exitCell.y, '#2e7d8c', 30, 170);
  state.route = [];
  if (state.chapterIndex >= 4) {
    state.screen = 'finalWin';
    audio.playChapterWin();
  } else {
    state.screen = 'levelWin';
    audio.playChapterWin();
  }
  return stats;
}

function onCaughtByWarden() {
  state.hearts--;
  state.flashSeconds = 0.7;
  state.shakeSeconds = 0.45;
  audio.playCaught();
  burstAtCell(state.player.cellX, state.player.cellY, '#7d2a3a', 26, 180);
  if (state.hearts <= 0) {
    loseChapter('The Wardens caught you for the last time. The atlas keeps its cartographer… this time.');
    return;
  }
  // Wake at the chapter's first step, briefly untouchable.
  const { player } = state;
  player.cellX = state.startCell.x;
  player.cellY = state.startCell.y;
  player.fromX = player.cellX;
  player.fromY = player.cellY;
  player.toX = player.cellX;
  player.toY = player.cellY;
  player.moveProgress = 1;
  player.walking = false;
  state.route = [];
  state.invulnerableSeconds = INVULNERABLE_SECONDS;
  for (const warden of state.wardens) warden.mode = 'patrol';
  updateFogOfWar(state);
  showMessage(state, `Caught! You wake at the first step. ${state.hearts} heart${state.hearts > 1 ? 's' : ''} left.`, 3.2);
}

// ---------------------------------------------------------------- update

function updatePlay(dt) {
  state.timeLeft -= dt;
  state.totalTimePlayed += dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    loseChapter('The clock ran dry and the page turned without you. The ink remembers the way, though.');
    return;
  }
  bumpCooldown = Math.max(0, bumpCooldown - dt);
  lockedCooldown = Math.max(0, lockedCooldown - dt);
  state.invulnerableSeconds = Math.max(0, state.invulnerableSeconds - dt);
  state.pulseSecondsLeft = Math.max(0, state.pulseSecondsLeft - dt);
  if (state.pulseSecondsLeft === 0) state.pulseTarget = null;

  const { player } = state;
  const sprinting = input.sprintHeld && state.stamina > 1 && (player.walking || input.currentDirection() || state.route.length > 0);
  if (sprinting) state.stamina = Math.max(0, state.stamina - dt * 34);
  else state.stamina = Math.min(100, state.stamina + dt * 20);

  if (player.moveProgress < 1) {
    const stepSeconds = sprinting ? PLAYER_SPRINT_SECONDS : PLAYER_STEP_SECONDS;
    player.moveProgress = Math.min(1, player.moveProgress + dt / stepSeconds);
    if (player.moveProgress >= 1) {
      player.cellX = player.toX;
      player.cellY = player.toY;
      onArriveAtCell();
      if (state.screen === 'play') chooseNextStep();
    }
  } else {
    chooseNextStep();
  }

  if (state.screen === 'play' && updateWardens(state, dt, wardenRandom)) {
    onCaughtByWarden();
  }
}

function updateAmbient(dt) {
  state.animTime += dt;
  state.shakeSeconds = Math.max(0, state.shakeSeconds - dt);
  state.flashSeconds = Math.max(0, state.flashSeconds - dt);
  if (!state.shotMode) state.messageSeconds = Math.max(0, state.messageSeconds - dt);
  for (const print of state.inkTrail) print.age += dt;
  state.inkTrail = state.inkTrail.filter((print) => print.age < 8);
  for (const particle of state.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 260 * dt;
    particle.vx *= 0.985;
  }
  state.particles = state.particles.filter((particle) => particle.age < particle.life);

  // The portal sheds golden motes, open or sealed.
  sparkleTimer -= dt;
  if (sparkleTimer <= 0 && state.maze) {
    sparkleTimer = 0.14;
    const centre = cellCenterPx(state, state.exitCell.x, state.exitCell.y);
    state.particles.push({
      x: centre.x + (Math.random() - 0.5) * state.view.cell * 0.9,
      y: centre.y + (Math.random() - 0.5) * state.view.cell * 0.9,
      vx: (Math.random() - 0.5) * 22,
      vy: -26 - Math.random() * 30,
      age: 0,
      life: 0.9 + Math.random() * 0.7,
      size: 1.8 + Math.random() * 2.4,
      colour: '#ffd24d',
    });
  }
}

// ---------------------------------------------------------------- debug

function publishDebugState() {
  if (!debugNode) return;
  debugNode.textContent = JSON.stringify({
    screen: state.screen,
    level: state.chapterIndex + 1,
    chapter: state.chapter.shortName,
    player: { x: state.player.cellX, y: state.player.cellY },
    keys: state.keysHeld,
    keysNeeded: state.chapter.keysNeeded,
    keyCells: state.keys.filter((k) => !k.taken).map((k) => ({ x: k.x, y: k.y })),
    hearts: state.hearts,
    timeLeft: Math.round(state.timeLeft * 10) / 10,
    steps: state.steps,
    score: state.score,
    mapPct: mapInkedPercent(state),
    exitOpen: exitIsOpen(state),
    exit: { ...state.exitCell },
    gemsTaken: state.gems.filter((g) => g.taken).length,
    pulseCharges: state.pulseCharges,
    routeLength: state.route.length,
    wardens: state.wardens.map((w) => ({ x: w.cellX, y: w.cellY, mode: w.mode })),
    muted: audio.isMuted(),
    view: { x: state.view.x, y: state.view.y, cell: state.view.cell, cols: state.maze.cols, rows: state.maze.rows },
  });
}

// ---------------------------------------------------------------- loop

function draw() {
  switch (state.screen) {
    case 'title':
      drawTitleScreen(ctx, state);
      break;
    case 'intro':
      drawIntroScreen(ctx, state);
      break;
    case 'pause':
      drawPauseScreen(ctx, state);
      break;
    case 'levelWin':
      drawLevelWinScreen(ctx, state);
      break;
    case 'finalWin':
      drawFinalWinScreen(ctx, state);
      break;
    case 'lose':
      drawLoseScreen(ctx, state);
      break;
    default:
      drawPlayScene(ctx, state);
      break;
  }
}

let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  updateAmbient(dt);
  if (state.screen === 'play' && !state.shotMode) updatePlay(dt);
  draw();
  publishDebugState();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
