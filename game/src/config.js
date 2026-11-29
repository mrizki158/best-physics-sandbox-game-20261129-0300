// Crumbleworks — every tuning number, colour and label in one place.
// The playfield is a fixed 1280x800 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 800, groundY: 700, wallLeft: 8, wallRight: 1272 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** Verlet solver passes per step. More passes = stiffer structures. */
export const SOLVER_PASSES = 5;

export const GRAVITY = 1500;
export const AIR_DRAG = 0.999;
export const MAX_POINTS = 2400;
export const MAX_CONSTRAINTS = 3600;

export const GRID = 20;

/** Colours for the sky, ground and UI chrome. */
export const PALETTE = {
  skyTop: '#7ec8f2',
  skyMid: '#bfe6f7',
  skyBottom: '#fdf3d8',
  sun: '#ffd94d',
  cloud: 'rgba(255,255,255,0.85)',
  hillFar: '#9ccb8e',
  hillNear: '#7fb069',
  groundTop: '#8a6b46',
  groundFill: '#6b4f30',
  groundLine: '#4e3820',
  cliff: '#5d5a6e',
  cliffEdge: '#8d89a3',
  panel: 'rgba(20,28,44,0.88)',
  panelEdge: '#3b4a63',
  ink: '#f4f7fb',
  inkDim: '#aeb9cc',
  accent: '#ffd94d',
  danger: '#ff5a4e',
  good: '#58d68d',
};

/**
 * The 8 build materials. Each entry is the single source of truth for how a
 * material behaves: density (mass per point), how far its links may stretch
 * before they snap, how bouncy it is, and how it is drawn.
 */
export const MATERIALS = {
  wood: {
    label: 'Wood Beam', short: 'WOOD', key: '2',
    color: '#b07a3f', edge: '#7d5527', point: '#8a5a24',
    density: 1.0, breakStrain: 0.22, bounce: 0.15, stiffness: 1.0,
    blurb: 'Light beams. Snap under heavy load.',
  },
  steel: {
    label: 'Steel Beam', short: 'STEEL', key: '3',
    color: '#9aa7b8', edge: '#5f6b7a', point: '#6e7b8c',
    density: 2.4, breakStrain: 0.20, bounce: 0.05, stiffness: 1.0,
    blurb: 'Heavy and strong. Holds bridges up.',
  },
  rope: {
    label: 'Rope', short: 'ROPE', key: '4',
    color: '#e8d9a0', edge: '#b39b58', point: '#c9b478',
    density: 0.35, breakStrain: 0.45, bounce: 0.0, stiffness: 1.0,
    blurb: 'Pulls only — sags, never pushes.',
  },
  stone: {
    label: 'Stone Block', short: 'STONE', key: '5',
    color: '#8d89a3', edge: '#5d5a6e', point: '#6f6b84',
    density: 3.2, breakStrain: 0.18, bounce: 0.05, stiffness: 1.0,
    blurb: 'Very heavy blocks. Crush what is below.',
  },
  glass: {
    label: 'Glass Pane', short: 'GLASS', key: '6',
    color: '#a8dcf0', edge: '#5fa8c9', point: '#7cc0dd',
    density: 0.7, breakStrain: 0.05, bounce: 0.25, stiffness: 1.0,
    blurb: 'Light and pretty. Shatters at a touch.',
  },
  rubber: {
    label: 'Rubber Ball', short: 'BALL', key: '7',
    color: '#ff6b81', edge: '#c93a52', point: '#e14e68',
    density: 0.9, breakStrain: 1.0, bounce: 0.82, stiffness: 0.0,
    blurb: 'Bounces high. Great for wrecking.',
  },
  balloon: {
    label: 'Balloon', short: 'BALLOON', key: '8',
    color: '#ff8fd1', edge: '#d14f9e', point: '#e56fb8',
    density: -0.9, breakStrain: 0.30, bounce: 0.4, stiffness: 0.0,
    blurb: 'Floats up. Tie things to it — or pop it.',
  },
  bomb: {
    label: 'Bomb', short: 'BOMB', key: '9',
    color: '#2e3440', edge: '#11141b', point: '#3d4456',
    density: 1.6, breakStrain: 1.0, bounce: 0.2, stiffness: 0.0,
    blurb: 'Ticks, then blows a hole in anything.',
  },
  sand: {
    label: 'Sand Pour', short: 'SAND', key: '0',
    color: '#e8c96a', edge: '#b89a3e', point: '#d4b45a',
    density: 1.1, breakStrain: 1.0, bounce: 0.0, stiffness: 0.0,
    blurb: 'Loose grains. Piles, flows, buries.',
  },
};

export const MATERIAL_ORDER = ['wood', 'steel', 'rope', 'stone', 'glass', 'rubber', 'balloon', 'bomb', 'sand'];

/**
 * The 12 toolbar tools. A tool is either a placer (drag to build), a ball
 * spawner (click to drop one part) or a pointer (select / grab / erase).
 */
export const TOOLS = [
  { id: 'select', label: 'Select', key: '1', kind: 'pointer', hint: 'Click a part to inspect it. Drag empty space to pan the view.' },
  { id: 'wood', label: 'Wood Beam', key: '2', kind: 'beam', material: 'wood', hint: 'Drag from one joint to another to lay a wooden beam.' },
  { id: 'steel', label: 'Steel Beam', key: '3', kind: 'beam', material: 'steel', hint: 'Drag to lay a heavy steel beam.' },
  { id: 'rope', label: 'Rope', key: '4', kind: 'beam', material: 'rope', hint: 'Drag to hang a rope between two joints.' },
  { id: 'stone', label: 'Stone Block', key: '5', kind: 'block', material: 'stone', hint: 'Click to drop a stone block.' },
  { id: 'glass', label: 'Glass Pane', key: '6', kind: 'beam', material: 'glass', hint: 'Drag to set a fragile glass pane.' },
  { id: 'rubber', label: 'Rubber Ball', key: '7', kind: 'ball', material: 'rubber', hint: 'Click to drop a bouncy ball.' },
  { id: 'balloon', label: 'Balloon', key: '8', kind: 'ball', material: 'balloon', hint: 'Click to release a floating balloon.' },
  { id: 'bomb', label: 'Bomb', key: '9', kind: 'ball', material: 'bomb', hint: 'Click to plant a bomb. It blows in 2 seconds.' },
  { id: 'sand', label: 'Sand Pour', key: '0', kind: 'pour', material: 'sand', hint: 'Hold and drag to pour sand.' },
  { id: 'grab', label: 'Grab', key: 'G', kind: 'grab', hint: 'Drag any part around. Pull hard to tear it off.' },
  { id: 'eraser', label: 'Eraser', key: 'E', kind: 'erase', hint: 'Drag over parts to delete them.' },
];

/**
 * The 3 modes. Each one is a different way to play the same sandbox, with its
 * own goal, scoring and demo scene.
 */
export const MODES = {
  free: {
    id: 'free', label: 'Free Build', short: 'FREE BUILD',
    goal: 'Build anything. No budget, no timer — just physics.',
    scoreLabel: 'Parts built',
  },
  bridge: {
    id: 'bridge', label: 'Bridge Load Test', short: 'BRIDGE TEST',
    goal: 'Span the gap, then hold the anvil. Score = weight held × seconds.',
    scoreLabel: 'Load score',
  },
  demolish: {
    id: 'demolish', label: 'Demolition', short: 'DEMOLITION',
    goal: '5 bombs only. Flatten the tower — score = rubble below the line.',
    scoreLabel: 'Rubble score',
  },
};

export const MODE_ORDER = ['free', 'bridge', 'demolish'];

/** The demo structures the game can drop in with one click. */
export const DEMOS = {
  tower: { label: 'Demo Tower', hint: 'A 5-storey wooden tower — quake it!' },
  bridge: { label: 'Demo Bridge', hint: 'A steel truss bridge across the gap.' },
  house: { label: 'Demo House', hint: 'A little glass-and-wood house.' },
  pyramid: { label: 'Pyramid', hint: 'A stone pyramid. Try to topple it.' },
};

export const BOMB_FUSE = 2.0;
export const BOMB_BLAST_RADIUS = 170;
export const BOMB_BLAST_FORCE = 540;
export const BOMB_LIMIT_DEMOLISH = 5;
export const QUAKE_STRENGTH = 900;
export const ANVIL_MASS = 6;
export const SCORE_LINE_Y = 560;
