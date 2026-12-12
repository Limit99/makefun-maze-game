// The Wardens: ink guardians who patrol the page and give chase when the
// cartographer comes within their senses. They navigate with the same BFS
// the player uses, move cell to cell like the player, and cost a heart on
// contact — after which the player wakes at the chapter's first step.

import { WARDEN_PATROL_SECONDS, WARDEN_CHASE_SECONDS, WARDEN_SIGHT_PATH } from './config.js';
import { breadthFirstSearch, findPathBfs, openNeighbours, cellKey, hasLineOfSight } from './maze.js';

/** Place wardens on far cells, spread out and away from keys and the exit. */
export function createWardens(state, count, random, occupied) {
  const { maze, startCell } = state;
  const fromStart = breadthFirstSearch(maze, startCell.x, startCell.y);
  const candidates = [...fromStart.values()]
    .filter((c) => c.distance >= Math.floor(Math.max(maze.cols, maze.rows) * 0.55))
    .filter((c) => !occupied.has(cellKey(c.x, c.y)));
  random.shuffle(candidates);
  const wardens = [];
  for (const candidate of candidates) {
    if (wardens.length >= count) break;
    const spread = wardens.every(
      (w) => Math.abs(w.cellX - candidate.x) + Math.abs(w.cellY - candidate.y) >= 6,
    );
    if (!spread) continue;
    wardens.push({
      cellX: candidate.x,
      cellY: candidate.y,
      fromX: candidate.x,
      fromY: candidate.y,
      toX: candidate.x,
      toY: candidate.y,
      moveProgress: 1,
      mode: 'patrol', // patrol | chase
      patrolTarget: null,
      waitSeconds: random.range(0, 0.6),
      phase: random.range(0, Math.PI * 2),
      facing: { dx: -1, dy: 0 },
    });
  }
  return wardens;
}

/** Interpolated render position of a warden, in cell coordinates. */
export function wardenRenderPos(warden) {
  const t = Math.min(1, warden.moveProgress);
  return {
    x: warden.fromX + (warden.toX - warden.fromX) * t,
    y: warden.fromY + (warden.toY - warden.fromY) * t,
  };
}

/**
 * Can this warden sense the player? Yes when the open-path distance is
 * short, or when they share a clear straight corridor within sight range.
 */
export function wardenSensesPlayer(state, warden) {
  const { player, maze } = state;
  const path = findPathBfs(maze, warden.cellX, warden.cellY, player.cellX, player.cellY);
  const distance = path ? path.length : Infinity;
  if (distance <= 3) return true;
  if (distance <= WARDEN_SIGHT_PATH && hasLineOfSight(maze, warden.cellX, warden.cellY, player.cellX, player.cellY)) {
    return true;
  }
  return distance <= 5 && Math.hypot(player.cellX - warden.cellX, player.cellY - warden.cellY) <= 3.2;
}

function choosePatrolStep(state, warden, random) {
  // Head for a remembered patrol target, else wander without doubling back.
  if (warden.patrolTarget) {
    const path = findPathBfs(state.maze, warden.cellX, warden.cellY, warden.patrolTarget.x, warden.patrolTarget.y);
    if (path && path.length > 0) return path[0];
    warden.patrolTarget = null;
  }
  if (random.next() < 0.35) {
    warden.patrolTarget = {
      x: random.int(0, state.maze.cols - 1),
      y: random.int(0, state.maze.rows - 1),
    };
    const path = findPathBfs(state.maze, warden.cellX, warden.cellY, warden.patrolTarget.x, warden.patrolTarget.y);
    if (path && path.length > 0) return path[0];
  }
  const options = openNeighbours(state.maze, warden.cellX, warden.cellY)
    .filter((n) => !(n.x === warden.fromX && n.y === warden.fromY));
  const pool = options.length > 0 ? options : openNeighbours(state.maze, warden.cellX, warden.cellY);
  return pool.length > 0 ? random.pick(pool) : null;
}

/**
 * Advance every warden by dt seconds. Returns true when a warden has caught
 * the player this frame (same cell, or crossing through each other).
 */
export function updateWardens(state, dt, random) {
  const { player } = state;
  let caught = false;
  for (const warden of state.wardens) {
    if (warden.moveProgress < 1) {
      const speed = warden.mode === 'chase' ? WARDEN_CHASE_SECONDS : WARDEN_PATROL_SECONDS;
      warden.moveProgress = Math.min(1, warden.moveProgress + dt / speed);
      if (warden.moveProgress >= 1) {
        warden.cellX = warden.toX;
        warden.cellY = warden.toY;
      }
    } else if (warden.waitSeconds > 0) {
      warden.waitSeconds -= dt;
    } else {
      warden.mode = wardenSensesPlayer(state, warden) ? 'chase' : 'patrol';
      let step = null;
      if (warden.mode === 'chase') {
        const path = findPathBfs(state.maze, warden.cellX, warden.cellY, player.cellX, player.cellY);
        step = path && path.length > 0 ? path[0] : null;
      } else {
        step = choosePatrolStep(state, warden, random);
      }
      if (step) {
        warden.fromX = warden.cellX;
        warden.fromY = warden.cellY;
        warden.toX = step.x;
        warden.toY = step.y;
        warden.facing = { dx: step.x - warden.cellX, dy: step.y - warden.cellY };
        warden.moveProgress = 0;
      } else {
        warden.waitSeconds = 0.3;
      }
    }

    // Contact: sharing a cell, or passing through each other mid-step.
    const sameCell = warden.cellX === player.cellX && warden.cellY === player.cellY;
    const crossing =
      warden.fromX === player.toX && warden.fromY === player.toY &&
      warden.toX === player.fromX && warden.toY === player.fromY &&
      warden.moveProgress < 1 && player.moveProgress < 1;
    if ((sameCell || crossing) && state.invulnerableSeconds <= 0) caught = true;
  }
  return caught;
}
