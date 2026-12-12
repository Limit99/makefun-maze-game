// Maze generation and navigation: a seeded recursive-backtracker carves the
// labyrinth, a few walls are then knocked through so the page has loops and
// alternate routes, and breadth-first search answers every "how do I get
// there" question for the player, the Wardens and the click-to-walk route.

export const DIRECTIONS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function cellKey(x, y) {
  return `${x},${y}`;
}

export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

export function cellAt(maze, x, y) {
  return maze.cells[y * maze.cols + x];
}

/**
 * Generate a maze of cols x rows cells. Each cell records which of its four
 * walls stand. loopRemoval is the fraction of remaining interior walls to
 * knock through, turning a perfect maze into one with escape loops.
 */
export function generateMaze(cols, rows, random, loopRemoval = 0.08) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const maze = { cols, rows, cells };

  // Recursive backtracker (iterative, so big pages cannot overflow the stack).
  const stack = [cellAt(maze, 0, rows - 1)];
  stack[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const neighbours = [];
    for (const dir of DIRECTIONS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (inBounds(maze, nx, ny) && !cellAt(maze, nx, ny).visited) {
        neighbours.push({ dir, cell: cellAt(maze, nx, ny) });
      }
    }
    if (neighbours.length === 0) {
      stack.pop();
      continue;
    }
    const { dir, cell: next } = random.pick(neighbours);
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Knock through a share of the surviving interior walls: loops give the
  // player a way around a Warden and make the map worth inking in full.
  const interiorWalls = [];
  for (const cell of cells) {
    if (cell.x < cols - 1 && cell.walls.e) interiorWalls.push({ cell, dir: DIRECTIONS[1] });
    if (cell.y < rows - 1 && cell.walls.s) interiorWalls.push({ cell, dir: DIRECTIONS[2] });
  }
  random.shuffle(interiorWalls);
  const toRemove = Math.floor(interiorWalls.length * loopRemoval);
  for (let i = 0; i < toRemove; i++) {
    const { cell, dir } = interiorWalls[i];
    const neighbour = cellAt(maze, cell.x + dir.dx, cell.y + dir.dy);
    cell.walls[dir.wall] = false;
    neighbour.walls[dir.opposite] = false;
  }

  return maze;
}

/** Open neighbours of a cell (no wall between), as {x, y, dir} entries. */
export function openNeighbours(maze, x, y) {
  const cell = cellAt(maze, x, y);
  const result = [];
  for (const dir of DIRECTIONS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (inBounds(maze, nx, ny)) result.push({ x: nx, y: ny, dir });
  }
  return result;
}

export function canStep(maze, x, y, dir) {
  if (cellAt(maze, x, y).walls[dir.wall]) return false;
  return inBounds(maze, x + dir.dx, y + dir.dy);
}

/**
 * Breadth-first search from (startX, startY). Returns a Map from cellKey to
 * {x, y, distance, parentKey} covering every reachable cell.
 */
export function breadthFirstSearch(maze, startX, startY) {
  const seen = new Map();
  const queue = [{ x: startX, y: startY }];
  seen.set(cellKey(startX, startY), { x: startX, y: startY, distance: 0, parentKey: null });
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    const currentInfo = seen.get(cellKey(current.x, current.y));
    for (const next of openNeighbours(maze, current.x, current.y)) {
      const key = cellKey(next.x, next.y);
      if (seen.has(key)) continue;
      seen.set(key, { x: next.x, y: next.y, distance: currentInfo.distance + 1, parentKey: cellKey(current.x, current.y) });
      queue.push(next);
    }
  }
  return seen;
}

/** Shortest open path from start to goal as a list of cells (goal last), or null. */
export function findPathBfs(maze, startX, startY, goalX, goalY) {
  if (startX === goalX && startY === goalY) return [];
  const seen = breadthFirstSearch(maze, startX, startY);
  let node = seen.get(cellKey(goalX, goalY));
  if (!node) return null;
  const path = [];
  while (node && node.parentKey) {
    path.push({ x: node.x, y: node.y });
    node = seen.get(node.parentKey);
  }
  path.reverse();
  return path;
}

/** True when the two cells share an unobstructed straight row or column. */
export function hasLineOfSight(maze, x1, y1, x2, y2) {
  if (x1 !== x2 && y1 !== y2) return false;
  const dx = Math.sign(x2 - x1);
  const dy = Math.sign(y2 - y1);
  let x = x1;
  let y = y1;
  while (x !== x2 || y !== y2) {
    const dir = DIRECTIONS.find((d) => d.dx === dx && d.dy === dy);
    if (!canStep(maze, x, y, dir)) return false;
    x += dx;
    y += dy;
  }
  return true;
}

/** Dead-end cells (three walls standing) — good hiding places for keys and gems. */
export function deadEnds(maze) {
  return maze.cells.filter((cell) => {
    const standing = ['n', 'e', 's', 'w'].filter((w) => cell.walls[w]).length;
    return standing === 3;
  });
}
