// Every tuning number, colour and label for Starlight Expedition lives here, so the
// rest of the game never hard-codes a value. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule depends on screen size.

/** Logical playfield, in pixels. */
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** How long one expedition lasts before the mission clock runs out. */
export const MISSION_SECONDS = 180;

/** The star system is a disc of this radius around the sun at (0, 0). */
export const SYSTEM_RADIUS = 2100;

export const SHIP = {
  radius: 15,
  /** Acceleration while the main thruster burns, px/s^2. */
  thrust: 300,
  /** Turning speed, radians per second. */
  turnSpeed: 3.6,
  /** Fraction of velocity lost per second to drag, so drift always settles. */
  drag: 0.10,
  /** Fuel burned per second of thrust. */
  fuelBurn: 1.05,
  /** Fuel a scan costs. */
  scanCost: 1.5,
  /** How far from a planet's edge a landing may start. */
  landRange: 40,
  /** Fastest approach speed that still allows a landing. */
  landMaxSpeed: 52,
  /** Seconds a landing harvest takes. */
  harvestSeconds: 3,
  /** Fuel the tank holds at launch. */
  startFuel: 100,
};

export const SCANNER = {
  /** Base scan reach, in pixels, before scanner upgrades. */
  range: 240,
  /** Extra reach per scanner level. */
  rangePerLevel: 95,
  /** Base seconds a scan takes. */
  seconds: 1.6,
  /** Each scanner level multiplies scan time by this. */
  timePerLevel: 0.72,
};

export const CARGO = {
  /** Ore + data the hold carries at launch. */
  base: 60,
  /** Extra hold per cargo level. */
  perLevel: 40,
};

/** The three upgrade tracks: what each level costs and what it gives. */
export const UPGRADES = {
  cargo: { name: '货舱', key: '1', baseOre: 30, baseData: 0, max: 3 },
  engine: { name: '引擎', key: '2', baseOre: 20, baseData: 15, max: 3 },
  scanner: { name: '扫描仪', key: '3', baseOre: 0, baseData: 25, max: 3 },
};

export function costFor(kind, level) {
  const def = UPGRADES[kind];
  return { ore: def.baseOre * (level + 1), data: def.baseData * (level + 1) };
}

/** Score weights, shown on the debrief screen. */
export const SCORE = { ore: 1, data: 2, discovery: 20, upgradeLevel: 15, fuelLeft: 1 };

/** Planet kinds: what they yield, how dangerous they are, how they look. */
export const PLANET_TYPES = {
  rocky: { label: '岩质', ore: [40, 70], data: [5, 15], fuel: [0, 0], hazard: 1, base: '#b0704f', dark: '#6e4028', glow: '#d99a6c' },
  gas: { label: '气态', ore: [0, 0], data: [5, 12], fuel: [50, 80], hazard: 1, base: '#c9a35a', dark: '#7a5c2e', glow: '#ecd28a', bands: true },
  ice: { label: '冰原', ore: [5, 15], data: [10, 20], fuel: [20, 35], hazard: 1, base: '#a8c8e0', dark: '#5d7f9c', glow: '#d8ecfa' },
  lava: { label: '熔岩', ore: [60, 90], data: [5, 10], fuel: [0, 0], hazard: 3, base: '#c23c1e', dark: '#5f1508', glow: '#ff7a3c' },
  relic: { label: '遗迹', ore: [10, 20], data: [40, 60], fuel: [0, 0], hazard: 2, base: '#8f7fc9', dark: '#4a3a7a', glow: '#c0aef5' },
  ocean: { label: '海洋', ore: [15, 25], data: [20, 35], fuel: [0, 0], hazard: 1, base: '#2f7fb8', dark: '#123f63', glow: '#6fc0ea' },
  desert: { label: '荒漠', ore: [30, 50], data: [5, 12], fuel: [0, 0], hazard: 1, base: '#cfa96a', dark: '#7d5f31', glow: '#ecd09a' },
  crystal: { label: '晶簇', ore: [20, 30], data: [30, 50], fuel: [0, 0], hazard: 2, base: '#5fc9b8', dark: '#23665c', glow: '#9df0e2' },
  anomaly: { label: '异象', ore: [10, 20], data: [50, 80], fuel: [0, 0], hazard: 3, base: '#d45fd0', dark: '#5e1f66', glow: '#f09aee' },
};

/** Exploration rings: inner worlds are charted at launch, the middle ring opens after
 * 2 discoveries and the outer ring after 5, so pushing further pays. */
export const RING_UNLOCK = [0, 2, 5];
export const RING_ORBITS = [
  [380, 640],
  [780, 1160],
  [1320, 1780],
];

/** Syllables for procedural planet names; combinations are checked for uniqueness. */
export const NAME_HEAD = ['烛', '霜', '赤', '青', '玄', '白', '金', '幽', '沧', '炎', '寒', '星', '云', '雾', '砂', '铁'];
export const NAME_TAIL = ['龙', '月', '渊', '墟', '海', '原', '峰', '环', '核', '镜', '尘', '岩', '汐', '曜', '泽', '窟'];

export const PALETTE = {
  spaceTop: '#04060f',
  spaceBottom: '#0d1233',
  nebulaA: 'rgba(88, 60, 180, 0.20)',
  nebulaB: 'rgba(24, 120, 140, 0.16)',
  sunCore: '#fff3c4',
  sunMid: '#ffb347',
  sunEdge: '#ff6a2a',
  shipHull: '#dfe7f2',
  shipTrim: '#ff9f43',
  shipGlass: '#7fd4ff',
  flame: '#ffb347',
  flameCore: '#fff3c4',
  panel: 'rgba(10, 16, 34, 0.82)',
  panelEdge: 'rgba(127, 212, 255, 0.35)',
  text: '#eef3fa',
  muted: '#9fb0c8',
  ore: '#f2a35e',
  data: '#7fd4ff',
  fuel: '#7be495',
  warn: '#ff6a5e',
  gold: '#f2c94c',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';

/** Where the best expedition score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-expedition.best';

/** How many log lines the HUD keeps on screen. */
export const LOG_LINES = 6;
