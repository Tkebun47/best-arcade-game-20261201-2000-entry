// EMBERLIGHT — Keeper of the Last Flame
// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const KEEPER = {
  radius: 20,
  speed: 330,
  /** How far the lantern light reaches at full flame, in pixels. */
  lightRadius: 240,
  /** Light radius when the flame is spent (a spark only). */
  sparkRadius: 55,
  invulnerableSeconds: 1.6,
  flareCost: 16,
  flareRadius: 190,
  flarePush: 420,
};

export const FLAME = {
  max: 100,
  /** Flame drained per second just by keeping the light alive. */
  drainPerSecond: 1.1,
  /** Flame refilled by one collected ember. */
  emberRefill: 9,
  /** Flame spent each time the light burns an enemy: the light eats itself. */
  burnCost: 2,
  /** Flame below this is "low": the light flickers and the HUD warns. */
  lowThreshold: 25,
};

export const LIVES = 3;

/** One enemy kind: how fast it drifts, how tough, what it is worth. */
export const ENEMY_KINDS = {
  moth: { radius: 16, speed: 62, hp: 1, points: 50, eye: '#7fe7ff', body: '#3a2b4d' },
  bat: { radius: 14, speed: 118, hp: 1, points: 90, eye: '#ff5d8f', body: '#2b2138' },
  eater: { radius: 24, speed: 46, hp: 3, points: 200, eye: '#b78cff', body: '#241a33' },
};

export const WAVE = {
  /** Seconds of calm before the first wave's enemies arrive. */
  firstDelay: 2.2,
  /** Seconds between waves once the field is clear. */
  betweenWaves: 3.0,
  /** Enemies in wave n: base + per-wave growth, capped. */
  baseCount: 6,
  perWave: 3,
  maxCount: 34,
  spawnInterval: 0.85,
  spawnIntervalMin: 0.28,
  speedPerWave: 6,
  /** Wave from which shade-bats join the spawn table. */
  batsFromWave: 2,
  /** Wave from which ember-eaters join the spawn table. */
  eatersFromWave: 3,
  /** Points for clearing a whole wave, scaled by wave. */
  clearBonusBase: 150,
  clearBonusPerWave: 50,
};

export const COMBO = {
  /** Seconds between burns before the chain resets. */
  windowSeconds: 2.0,
  maxMultiplier: 8,
};

export const EMBER = {
  radius: 8,
  /** How long a dropped ember stays on the field, in seconds. */
  lifetime: 9,
  magnetRadius: 80,
  collectRadius: 30,
};

/** Points for a near miss: an enemy that slips past within this distance without touching. */
export const NEAR_MISS = { radius: 78, points: 25 };

export const PALETTE = {
  backdrop: '#07060d',
  vignette: '#030207',
  floorGlow: '#14101f',
  keeperCore: '#ffd98a',
  keeperRim: '#ff9d3c',
  light: '#ffb347',
  ember: '#ffcf5e',
  emberCore: '#fff3c4',
  text: '#f5ead6',
  muted: '#9a8fb0',
  dim: '#6b6280',
  danger: '#ff5d5d',
  hudPanel: 'rgba(10, 8, 18, 0.55)',
  waveBanner: '#ffd98a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberlight.best';
