// Game state and rules: one state object carries the whole atlas — the
// current chapter's maze, the player, keys, gems, Wardens, fog-of-war
// memory, score and clock. Level setup places the exit, keys, gems and
// Wardens by BFS distance so every page is fair and worth exploring.

import {
  CHAPTERS, MAZE_VIEW, STARTING_HEARTS, PULSE_CHARGES_PER_CHAPTER,
  SIGHT_RADIUS, SCORE_VALUES,
} from './config.js';
import { createRandom } from './random.js';
import {
  generateMaze, breadthFirstSearch, findPathBfs, cellKey, deadEnds,
} from './maze.js';
import { createWardens } from './wardens.js';

export function createGameState() {
  return {
    screen: 'title', // title | intro | play | pause | levelWin | finalWin | lose
    chapterIndex: 0,
    chapter: CHAPTERS[0],
    maze: null,
    view: { x: 0, y: 0, cell: 40 }, // pixel geometry of the maze on the page
    startCell: { x: 0, y: 0 },
    exitCell: { x: 0, y: 0 },
    player: null,
    keys: [], // {x, y, taken}
    gems: [], // {x, y, taken, hue}
    wardens: [],
    explored: new Set(), // cellKeys the cartographer has inked in
    visible: new Set(), // cellKeys inside the current sight radius
    chalkMarks: new Set(),
    inkTrail: [], // fading footprints {x, y, age}
    particles: [],
    route: [], // remaining click-to-walk cells, drawn as a dotted ink line
    routeGoal: null,
    hearts: STARTING_HEARTS,
    keysHeld: 0,
    score: 0,
    scoreAtChapterStart: 0,
    steps: 0,
    stepsAtChapterStart: 0,
    timeLeft: 0,
    totalTimePlayed: 0,
    stamina: 100,
    pulseCharges: PULSE_CHARGES_PER_CHAPTER,
    pulseSecondsLeft: 0,
    pulseTarget: null,
    invulnerableSeconds: 0,
    shakeSeconds: 0,
    flashSeconds: 0,
    message: '',
    messageSeconds: 0,
    chapterStats: null, // filled when a chapter is completed
    runStats: [], // one entry per completed chapter
    loseReason: '',
    animTime: 0,
    shotMode: false,
    seedBase: 'inkbound-atlas',
  };
}

export function chapterSeed(state, chapterIndex) {
  return `${state.seedBase}-chapter-${chapterIndex + 1}`;
}

/** Pixel geometry: fit the whole chapter inside the maze view, centred. */
export function computeMazeView(cols, rows) {
  const cell = Math.floor(Math.min(MAZE_VIEW.width / cols, MAZE_VIEW.height / rows));
  const width = cell * cols;
  const height = cell * rows;
  return {
    x: MAZE_VIEW.x + Math.floor((MAZE_VIEW.width - width) / 2),
    y: MAZE_VIEW.y + Math.floor((MAZE_VIEW.height - height) / 2),
    cell,
    width,
    height,
  };
}

export function cellCenterPx(state, cellX, cellY) {
  return {
    x: state.view.x + (cellX + 0.5) * state.view.cell,
    y: state.view.y + (cellY + 0.5) * state.view.cell,
  };
}

/**
 * Build a chapter: generate its maze, then place the exit at the farthest
 * reachable cell, brass keys in distant dead ends spread apart, ink gems in
 * other dead ends, and Wardens far from the start. Resets per-chapter state
 * but keeps the running score.
 */
export function setupChapter(state, chapterIndex) {
  const chapter = CHAPTERS[chapterIndex];
  const random = createRandom(chapterSeed(state, chapterIndex));
  const maze = generateMaze(chapter.cols, chapter.rows, random, chapter.loopRemoval);

  state.chapterIndex = chapterIndex;
  state.chapter = chapter;
  state.maze = maze;
  state.view = computeMazeView(chapter.cols, chapter.rows);
  state.startCell = { x: 0, y: chapter.rows - 1 };

  const fromStart = breadthFirstSearch(maze, state.startCell.x, state.startCell.y);
  const byDistance = [...fromStart.values()].sort((a, b) => b.distance - a.distance);

  // The Compass Portal stands on the farthest cell from the first step.
  const exit = byDistance[0];
  state.exitCell = { x: exit.x, y: exit.y };

  const taken = new Set([cellKey(state.startCell.x, state.startCell.y), cellKey(exit.x, exit.y)]);
  const farDeadEnds = deadEnds(maze)
    .map((cell) => ({ x: cell.x, y: cell.y, distance: fromStart.get(cellKey(cell.x, cell.y))?.distance ?? 0 }))
    .filter((cell) => cell.distance >= Math.floor(exit.distance * 0.35))
    .sort((a, b) => b.distance - a.distance);

  // Brass keys: distant dead ends, kept apart from each other and the exit.
  state.keys = [];
  const keyAnchors = [exit, state.startCell];
  for (const candidate of farDeadEnds) {
    if (state.keys.length >= chapter.keysNeeded) break;
    if (taken.has(cellKey(candidate.x, candidate.y))) continue;
    const spread = keyAnchors.every(
      (anchor) => Math.abs(anchor.x - candidate.x) + Math.abs(anchor.y - candidate.y) >= Math.floor(chapter.cols / 3),
    );
    if (!spread) continue;
    state.keys.push({ x: candidate.x, y: candidate.y, taken: false });
    taken.add(cellKey(candidate.x, candidate.y));
    keyAnchors.push(candidate);
  }
  // Fallback for cramped pages: farthest free cells of any shape.
  for (const candidate of byDistance) {
    if (state.keys.length >= chapter.keysNeeded) break;
    if (taken.has(cellKey(candidate.x, candidate.y))) continue;
    state.keys.push({ x: candidate.x, y: candidate.y, taken: false });
    taken.add(cellKey(candidate.x, candidate.y));
  }

  // Ink gems reward detours into the remaining dead ends.
  const gemSpots = random.shuffle(farDeadEnds.filter((c) => !taken.has(cellKey(c.x, c.y))));
  state.gems = gemSpots.slice(0, chapter.gems).map((spot, i) => {
    taken.add(cellKey(spot.x, spot.y));
    return { x: spot.x, y: spot.y, taken: false, phase: i * 0.7 };
  });

  state.wardens = createWardens(state, chapter.wardens, random, taken);

  state.player = {
    cellX: state.startCell.x,
    cellY: state.startCell.y,
    fromX: state.startCell.x,
    fromY: state.startCell.y,
    toX: state.startCell.x,
    toY: state.startCell.y,
    moveProgress: 1, // 1 = standing still on cellX/cellY
    facing: { dx: 1, dy: 0 },
    walking: false,
  };
  state.explored = new Set();
  state.visible = new Set();
  state.chalkMarks = new Set();
  state.inkTrail = [];
  state.particles = [];
  state.route = [];
  state.routeGoal = null;
  state.keysHeld = 0;
  state.hearts = STARTING_HEARTS;
  state.timeLeft = chapter.timeSeconds;
  state.stamina = 100;
  state.pulseCharges = PULSE_CHARGES_PER_CHAPTER;
  state.pulseSecondsLeft = 0;
  state.pulseTarget = null;
  state.invulnerableSeconds = 0;
  state.shakeSeconds = 0;
  state.flashSeconds = 0;
  state.scoreAtChapterStart = state.score;
  state.stepsAtChapterStart = state.steps;
  updateFogOfWar(state);
  return state;
}

export function exitIsOpen(state) {
  return state.keysHeld >= state.chapter.keysNeeded;
}

/** Percent of the chapter's cells inked into the cartographer's map. */
export function mapInkedPercent(state) {
  if (!state.maze) return 0;
  return Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
}

/**
 * Recompute what the player can see: cells within the sight radius whose
 * shortest open path is short enough that ink walls do not hide them.
 * Everything seen is inked into the explored memory (and the minimap).
 */
export function updateFogOfWar(state) {
  const { player, maze } = state;
  if (!player || !maze) return;
  const px = player.cellX;
  const py = player.cellY;
  const reach = breadthFirstSearch(maze, px, py);
  const visible = new Set();
  const radius = Math.ceil(SIGHT_RADIUS);
  for (let y = Math.max(0, py - radius); y <= Math.min(maze.rows - 1, py + radius); y++) {
    for (let x = Math.max(0, px - radius); x <= Math.min(maze.cols - 1, px + radius); x++) {
      const euclid = Math.hypot(x - px, y - py);
      if (euclid > SIGHT_RADIUS) continue;
      const path = reach.get(cellKey(x, y))?.distance ?? Infinity;
      // Around corners you see a little less far than down a straight hall.
      if (path <= SIGHT_RADIUS + 1.6) visible.add(cellKey(x, y));
    }
  }
  state.visible = visible;
  for (const key of visible) state.explored.add(key);
}

/** The objective the compass should point at: nearest key, else the portal. */
export function currentObjective(state) {
  if (!exitIsOpen(state)) {
    let best = null;
    let bestDistance = Infinity;
    for (const key of state.keys) {
      if (key.taken) continue;
      const path = findPathBfs(state.maze, state.player.cellX, state.player.cellY, key.x, key.y);
      const distance = path ? path.length : Infinity;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { x: key.x, y: key.y, kind: 'key' };
      }
    }
    if (best) return best;
  }
  return { x: state.exitCell.x, y: state.exitCell.y, kind: 'exit' };
}

export function objectiveText(state) {
  if (!exitIsOpen(state)) {
    const left = state.chapter.keysNeeded - state.keysHeld;
    return left === 1
      ? 'Find the brass key to unseal the Compass Portal.'
      : `Find ${left} brass keys to unseal the Compass Portal.`;
  }
  return 'The portal is open — reach the golden compass!';
}

export function showMessage(state, text, seconds = 2.6) {
  state.message = text;
  state.messageSeconds = seconds;
}

/** Score a completed chapter and record its statistics. */
export function completeChapter(state) {
  const timeBonus = Math.round(state.timeLeft) * SCORE_VALUES.timeBonusPerSecond;
  const mapBonus = mapInkedPercent(state) * SCORE_VALUES.mapBonusPerPercent;
  const heartBonus = state.hearts * SCORE_VALUES.heartBonus;
  state.score += timeBonus + mapBonus + heartBonus;
  const stats = {
    chapter: state.chapterIndex + 1,
    name: state.chapter.shortName,
    timeLeft: Math.ceil(state.timeLeft),
    steps: state.steps - state.stepsAtChapterStart,
    mapPct: mapInkedPercent(state),
    hearts: state.hearts,
    gems: state.gems.filter((g) => g.taken).length,
    gemsTotal: state.gems.length,
    timeBonus,
    mapBonus,
    heartBonus,
    score: state.score,
  };
  state.chapterStats = stats;
  state.runStats.push(stats);
  return stats;
}
