// Wave pacing: how many enemies a wave holds, how fast they arrive, and
// which kinds join the spawn table as the waves climb. Waves stay readable:
// the count grows, the speed grows, and each new kind arrives on its own wave.

import { WAVE } from './config.js';
import { pickWeighted } from './random.js';
import { KIND_BAT, KIND_EATER, KIND_MOTH } from './entities.js';

/** How many enemies wave `wave` spawns, capped so the field stays readable. */
export function enemiesInWave(wave) {
  return Math.min(WAVE.maxCount, WAVE.baseCount + (wave - 1) * WAVE.perWave);
}

/** Seconds between spawns in wave `wave`, shrinking toward a floor. */
export function spawnIntervalForWave(wave) {
  return Math.max(WAVE.spawnIntervalMin, WAVE.spawnInterval * Math.pow(0.94, wave - 1));
}

/**
 * The spawn table for wave `wave`: gloom-moths from the start, shade-bats
 * from wave 2, ember-eaters (tough, worth more) from wave 3.
 */
export function spawnTableForWave(wave) {
  const table = [{ kind: KIND_MOTH, weight: 10 }];
  if (wave >= WAVE.batsFromWave) table.push({ kind: KIND_BAT, weight: 4 + wave });
  if (wave >= WAVE.eatersFromWave) table.push({ kind: KIND_EATER, weight: 2 + Math.floor(wave / 2) });
  return table;
}

/** Pick one enemy kind for wave `wave` from its spawn table. */
export function buildSpawnTable(wave, random) {
  return pickWeighted(random, spawnTableForWave(wave));
}

/** The wave-clear bonus paid when wave `wave` is cleared. */
export function waveClearBonus(wave) {
  return WAVE.clearBonusBase + WAVE.clearBonusPerWave * wave;
}
