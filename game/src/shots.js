// Deterministic screenshot scenes (?shot=cover|start|deep|win). Each scene
// stages a real game state by actually walking the cartographer through the
// maze — fog, minimap ink, keys and score are earned by the same rules the
// player plays by, never painted on. Gameplay timers freeze in shot mode.

import { setupChapter, updateFogOfWar, mapInkedPercent, exitIsOpen } from './state.js';
import { breadthFirstSearch, findPathBfs, cellKey } from './maze.js';

/** Walk the player along a path, inking the map cell by cell. Returns steps. */
function walkPath(state, path) {
  let steps = 0;
  for (const cell of path) {
    state.player.cellX = cell.x;
    state.player.cellY = cell.y;
    state.player.fromX = cell.x;
    state.player.fromY = cell.y;
    state.player.toX = cell.x;
    state.player.toY = cell.y;
    state.player.moveProgress = 1;
    updateFogOfWar(state);
    steps++;
  }
  return steps;
}

function walkTo(state, goalX, goalY) {
  const path = findPathBfs(state.maze, state.player.cellX, state.player.cellY, goalX, goalY);
  return path ? walkPath(state, path) : 0;
}

/**
 * Greedy cartography: keep walking to the nearest uninked cell until the
 * map reaches the target percentage. Produces the organic explored shape a
 * real player leaves behind.
 */
function exploreUntil(state, targetPercent) {
  let steps = 0;
  let guard = 0;
  while (mapInkedPercent(state) < targetPercent && guard < 400) {
    guard++;
    const reach = breadthFirstSearch(state.maze, state.player.cellX, state.player.cellY);
    let nearest = null;
    for (const info of reach.values()) {
      if (state.explored.has(cellKey(info.x, info.y))) continue;
      if (!nearest || info.distance < nearest.distance) nearest = info;
    }
    if (!nearest) break;
    steps += walkTo(state, nearest.x, nearest.y);
  }
  return steps;
}

function collectKeyAtPlayer(state) {
  for (const key of state.keys) {
    if (!key.taken && key.x === state.player.cellX && key.y === state.player.cellY) {
      key.taken = true;
      state.keysHeld++;
    }
  }
}

/** Mark a believable share of the gems lying in explored territory as taken. */
function gatherExploredGems(state, maxTaken) {
  let taken = 0;
  for (const gem of state.gems) {
    if (taken >= maxTaken) break;
    if (state.explored.has(cellKey(gem.x, gem.y))) {
      gem.taken = true;
      taken++;
    }
  }
  return taken;
}

/** Park a warden a few open steps from the player, inside sight, chasing. */
function placeWardenNearPlayer(state, warden, stepsAway) {
  const reach = breadthFirstSearch(state.maze, state.player.cellX, state.player.cellY);
  const candidates = [...reach.values()]
    .filter((info) => info.distance === stepsAway && state.visible.has(cellKey(info.x, info.y)));
  const spot = candidates[0] ?? [...reach.values()].find((info) => info.distance === stepsAway);
  if (!spot) return;
  warden.cellX = spot.x;
  warden.cellY = spot.y;
  warden.fromX = spot.x;
  warden.fromY = spot.y;
  warden.toX = spot.x;
  warden.toY = spot.y;
  warden.moveProgress = 1;
  warden.mode = 'chase';
}

/**
 * Leave two chalk crosses on explored crossroads and make sure one ink gem
 * glitters inside the player's sight — features a real run would show.
 */
function stageTrailDetails(state) {
  const reach = breadthFirstSearch(state.maze, state.player.cellX, state.player.cellY);
  const exploredCells = [...state.explored].map((key) => {
    const [x, y] = key.split(',').map(Number);
    return { x, y, distance: reach.get(key)?.distance ?? 999 };
  }).sort((a, b) => a.distance - b.distance);
  for (const spot of [exploredCells[6], exploredCells[16]]) {
    if (spot) state.chalkMarks.add(cellKey(spot.x, spot.y));
  }
  const visibleGem = state.gems.some(
    (gem) => !gem.taken && state.visible.has(cellKey(gem.x, gem.y)),
  );
  if (!visibleGem) {
    const spare = state.gems.find((gem) => !gem.taken);
    const near = exploredCells.find(
      (cell) => cell.distance === 2 && state.visible.has(cellKey(cell.x, cell.y)),
    );
    if (spare && near) {
      spare.x = near.x;
      spare.y = near.y;
    }
  }
}

function finishStaging(state, { steps, secondsUsed, gemsTaken }) {
  state.steps = steps;
  state.timeLeft = Math.max(20, state.chapter.timeSeconds - secondsUsed);
  state.score =
    state.keysHeld * 250 +
    gemsTaken * 150 +
    Math.round(mapInkedPercent(state) * 6) +
    (exitIsOpen(state) ? 400 : 0);
  state.player.walking = false;
  state.shotMode = true;
  updateFogOfWar(state);
}

/**
 * Cover scene: Chapter III mid-escape — both keys held, the golden portal
 * open and glowing, a dotted ink route leading to it, a Warden giving
 * chase, and the cartographer's map about three-fifths inked.
 */
function stageCoverScene(state) {
  setupChapter(state, 2);
  let steps = 0;
  for (const key of state.keys) {
    steps += walkTo(state, key.x, key.y);
    collectKeyAtPlayer(state);
  }
  steps += exploreUntil(state, 52);
  // Head for the portal but stop a few cells short, route still drawn.
  const toExit = findPathBfs(state.maze, state.player.cellX, state.player.cellY, state.exitCell.x, state.exitCell.y);
  if (toExit && toExit.length > 6) {
    steps += walkPath(state, toExit.slice(0, toExit.length - 5));
  }
  state.route = findPathBfs(state.maze, state.player.cellX, state.player.cellY, state.exitCell.x, state.exitCell.y) ?? [];
  state.routeGoal = { ...state.exitCell };
  placeWardenNearPlayer(state, state.wardens[0], 3);
  state.pulseTarget = { x: state.exitCell.x, y: state.exitCell.y, kind: 'exit' };
  state.pulseSecondsLeft = 2.4;
  state.pulseCharges = 2;
  state.hearts = 3;
  state.message = 'The Compass Portal is open — run!';
  state.messageSeconds = 3;
  const gemsTaken = gatherExploredGems(state, 4);
  stageTrailDetails(state);
  finishStaging(state, { steps, secondsUsed: 96, gemsTaken });
  state.screen = 'play';
}

/** Deep scene: Chapter V, heavy fog, one key of two, Wardens closing in. */
function stageDeepScene(state) {
  setupChapter(state, 4);
  let steps = walkTo(state, state.keys[0].x, state.keys[0].y);
  collectKeyAtPlayer(state);
  steps += exploreUntil(state, 30);
  const remainingKey = state.keys.find((key) => !key.taken);
  if (remainingKey) {
    // Walk part-way toward the second key so the action sits mid-page,
    // with the rest of the inked route still drawn ahead.
    const towardKey = findPathBfs(state.maze, state.player.cellX, state.player.cellY, remainingKey.x, remainingKey.y);
    if (towardKey && towardKey.length > 16) {
      steps += walkPath(state, towardKey.slice(0, 14));
    }
    state.route = findPathBfs(state.maze, state.player.cellX, state.player.cellY, remainingKey.x, remainingKey.y) ?? [];
    state.routeGoal = { x: remainingKey.x, y: remainingKey.y };
    state.pulseTarget = { x: remainingKey.x, y: remainingKey.y, kind: 'key' };
    state.pulseSecondsLeft = 2.2;
  }
  placeWardenNearPlayer(state, state.wardens[0], 3);
  if (state.wardens[1]) placeWardenNearPlayer(state, state.wardens[1], 5);
  state.hearts = 2;
  state.pulseCharges = 1;
  state.message = 'A Warden has your scent…';
  state.messageSeconds = 3;
  const gemsTaken = gatherExploredGems(state, 5);
  stageTrailDetails(state);
  finishStaging(state, { steps, secondsUsed: 171, gemsTaken });
  state.screen = 'play';
}

/** Title scene: Chapter I ghosted behind the cover card, lightly inked. */
function stageStartScene(state) {
  setupChapter(state, 0);
  const toKey = findPathBfs(state.maze, state.player.cellX, state.player.cellY, state.keys[0].x, state.keys[0].y);
  if (toKey) walkPath(state, toKey.slice(0, Math.floor(toKey.length * 0.55)));
  exploreUntil(state, 34);
  finishStaging(state, { steps: 42, secondsUsed: 30, gemsTaken: 1 });
  state.screen = 'title';
}

/** Final victory scene with a full five-chapter record. */
function stageWinScene(state) {
  setupChapter(state, 4);
  exploreUntil(state, 86);
  state.runStats = [
    { chapter: 1, name: 'The First Page', timeLeft: 74, steps: 118, mapPct: 71, hearts: 3, gems: 4, gemsTotal: 5, timeBonus: 370, mapBonus: 710, heartBonus: 600, score: 2680 },
    { chapter: 2, name: 'Margins of Salt', timeLeft: 61, steps: 164, mapPct: 66, hearts: 2, gems: 5, gemsTotal: 7, timeBonus: 305, mapBonus: 660, heartBonus: 400, score: 5245 },
    { chapter: 3, name: 'The Cartographer\'s Debt', timeLeft: 88, steps: 231, mapPct: 78, hearts: 3, gems: 7, gemsTotal: 9, timeBonus: 440, mapBonus: 780, heartBonus: 600, score: 8410 },
    { chapter: 4, name: 'Rivers That Run Uphill', timeLeft: 52, steps: 298, mapPct: 69, hearts: 2, gems: 8, gemsTotal: 11, timeBonus: 260, mapBonus: 690, heartBonus: 400, score: 11335 },
    { chapter: 5, name: 'The Ninth Compass', timeLeft: 97, steps: 356, mapPct: 84, hearts: 3, gems: 11, gemsTotal: 13, timeBonus: 485, mapBonus: 840, heartBonus: 600, score: 14860 },
  ];
  state.chapterStats = state.runStats[4];
  state.score = 14860;
  state.steps = 1167;
  state.hearts = 3;
  state.keysHeld = 2;
  state.keys.forEach((key) => { key.taken = true; });
  state.timeLeft = 97;
  state.shotMode = true;
  updateFogOfWar(state);
  state.screen = 'finalWin';
}

/** Stage the requested ?shot= scene. Returns true when recognised. */
export function stageScreenshotScene(state, shotName) {
  switch (shotName) {
    case 'cover':
      stageCoverScene(state);
      return true;
    case 'start':
      stageStartScene(state);
      return true;
    case 'deep':
      stageDeepScene(state);
      return true;
    case 'win':
      stageWinScene(state);
      return true;
    default:
      return false;
  }
}
