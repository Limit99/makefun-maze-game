// The Inkbound Atlas — shared constants: canvas geometry, the five chapters,
// and the parchment-and-ink palette every renderer draws from.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// The maze itself fills the left of the page; the cartographer's panel
// (minimap, objective, legend) lives on the right.
export const MAZE_VIEW = { x: 18, y: 84, width: 900, height: 618 };
export const PANEL = { x: 936, y: 84, width: 326, height: 618 };
export const HUD_HEIGHT = 68;

// Player / warden pacing, in seconds per cell travelled.
export const PLAYER_STEP_SECONDS = 0.155;
export const PLAYER_SPRINT_SECONDS = 0.088;
export const WARDEN_PATROL_SECONDS = 0.42;
export const WARDEN_CHASE_SECONDS = 0.27;

export const SIGHT_RADIUS = 3.6; // cells of clear vision around the player
export const WARDEN_SIGHT_PATH = 7; // BFS distance at which a warden gives chase
export const STARTING_HEARTS = 3;
export const PULSE_CHARGES_PER_CHAPTER = 3;
export const INVULNERABLE_SECONDS = 2.5;

// Five chapters of the living atlas. Each is larger, darker and better
// guarded than the last; the ink colour of the page changes with the chapter.
export const CHAPTERS = [
  {
    name: 'Chapter I — The First Page',
    shortName: 'The First Page',
    cols: 15, rows: 11, keysNeeded: 1, wardens: 1, gems: 5,
    timeSeconds: 150, loopRemoval: 0.10,
    ink: '#1d4e5f', inkDeep: '#12333f', accent: '#b87333',
    parchment: '#f3e5c3', parchmentDim: '#d9c69c', fog: '#2a2118',
    blurb: 'The atlas opens itself. One brass key, one sleepy Warden,\nand a golden compass turning somewhere in the ink.',
  },
  {
    name: 'Chapter II — Margins of Salt',
    shortName: 'Margins of Salt',
    cols: 19, rows: 13, keysNeeded: 1, wardens: 2, gems: 7,
    timeSeconds: 180, loopRemoval: 0.09,
    ink: '#274b73', inkDeep: '#16293f', accent: '#c08a3e',
    parchment: '#f0e2c0', parchmentDim: '#d3bd93', fog: '#1d2430',
    blurb: 'Salt-white margins, tide-blue ink. The Wardens here\npatrol in pairs and the page is already turning.',
  },
  {
    name: 'Chapter III — The Cartographer\'s Debt',
    shortName: 'The Cartographer\'s Debt',
    cols: 23, rows: 15, keysNeeded: 2, wardens: 2, gems: 9,
    timeSeconds: 220, loopRemoval: 0.08,
    ink: '#4a2d5e', inkDeep: '#2c1a3a', accent: '#c9973f',
    parchment: '#f2dfbc', parchmentDim: '#d6bd90', fog: '#241a2e',
    blurb: 'Two brass keys owed to the atlas. Violet ink,\nlong corridors, and Wardens who have learned your step.',
  },
  {
    name: 'Chapter IV — Rivers That Run Uphill',
    shortName: 'Rivers That Run Uphill',
    cols: 27, rows: 17, keysNeeded: 2, wardens: 3, gems: 11,
    timeSeconds: 260, loopRemoval: 0.07,
    ink: '#1f5c46', inkDeep: '#123829', accent: '#b87333',
    parchment: '#efe0ba', parchmentDim: '#cfb98d', fog: '#16241d',
    blurb: 'Green rivers climb the page against reason.\nThree Wardens walk these banks. Keep your map close.',
  },
  {
    name: 'Chapter V — The Ninth Compass',
    shortName: 'The Ninth Compass',
    cols: 31, rows: 21, keysNeeded: 2, wardens: 3, gems: 13,
    timeSeconds: 320, loopRemoval: 0.06,
    ink: '#6e2b2b', inkDeep: '#421818', accent: '#d4a017',
    parchment: '#f4e3ba', parchmentDim: '#dabf8f', fog: '#2b1714',
    blurb: 'The last page. Crimson ink, the Ninth Compass,\nand every Warden the atlas can spare. Draw your way out.',
  },
];

export const SCORE_VALUES = {
  gem: 150,
  key: 250,
  chalkMark: 5,
  timeBonusPerSecond: 5,
  mapBonusPerPercent: 10,
  heartBonus: 200,
};

export const GAME_TITLE = 'The Inkbound Atlas';
export const GAME_SUBTITLE = 'Maze of the Nine Compasses';
