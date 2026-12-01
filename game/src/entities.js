// The world: the keeper, the enemies, the embers and the flare — one state
// object and the step that advances it. Rules live here; spawning tables and
// wave pacing live in waves.js; drawing lives in render.js.

import {
  COMBO, EMBER, ENEMY_KINDS, FIELD, FLAME, KEEPER, LIVES, NEAR_MISS, WAVE,
} from './config.js';
import { randomRange } from './random.js';
import { buildSpawnTable, enemiesInWave, spawnIntervalForWave } from './waves.js';

export const EVENT_NONE = 0;
export const EVENT_BURN = 1;
export const EVENT_PICKUP = 2;
export const EVENT_HIT = 4;
export const EVENT_FLARE = 8;
export const EVENT_WAVE_CLEAR = 16;
export const EVENT_OVER = 32;

export const KIND_MOTH = 'moth';
export const KIND_BAT = 'bat';
export const KIND_EATER = 'eater';

/** A fresh world for a seeded random stream. */
export function createWorld(random) {
  const state = freshState();
  let spawnTimer = WAVE.firstDelay;
  let spawnQueue = 0;
  let betweenTimer = 0;
  let flareTimer = 0;
  let flareX = 0;
  let flareY = 0;
  let waveBannerTimer = 0;

  function freshState() {
    return {
      keeper: { x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0 },
      enemies: [],
      embers: [],
      score: 0,
      bestCombo: 0,
      combo: 0,
      comboTimer: 0,
      lives: LIVES,
      flame: FLAME.max,
      wave: 1,
      waveCleared: 0,
      burns: 0,
      nearMisses: 0,
      invulnerableTimer: 0,
      time: 0,
      over: false,
    };
  }

  function reset() {
    const fresh = freshState();
    for (const key of Object.keys(fresh)) state[key] = fresh[key];
    spawnTimer = WAVE.firstDelay;
    spawnQueue = enemiesInWave(1);
    betweenTimer = 0;
    flareTimer = 0;
    waveBannerTimer = 1.6;
  }

  function lightRadius() {
    const fraction = state.flame / FLAME.max;
    if (state.flame <= 0) return KEEPER.sparkRadius;
    return KEEPER.sparkRadius + (KEEPER.lightRadius - KEEPER.sparkRadius) * fraction;
  }

  function spawnEdgePoint() {
    const side = Math.floor(random() * 4);
    const margin = 30;
    if (side === 0) return { x: randomRange(random, 0, FIELD.width), y: -margin };
    if (side === 1) return { x: FIELD.width + margin, y: randomRange(random, 0, FIELD.height) };
    if (side === 2) return { x: randomRange(random, 0, FIELD.width), y: FIELD.height + margin };
    return { x: -margin, y: randomRange(random, 0, FIELD.height) };
  }

  function spawnEnemy(kind) {
    const spec = ENEMY_KINDS[kind];
    const point = spawnEdgePoint();
    const speed = spec.speed + (state.wave - 1) * WAVE.speedPerWave + randomRange(random, -12, 12);
    state.enemies.push({
      kind,
      x: point.x,
      y: point.y,
      radius: spec.radius,
      speed: Math.max(30, speed),
      hp: spec.hp,
      maxHp: spec.hp,
      wobble: random() * Math.PI * 2,
      wobbleSpeed: randomRange(random, 1.2, 2.6),
      nearMissed: false,
      flashTimer: 0,
    });
  }

  function dropEmber(x, y) {
    state.embers.push({
      x: Math.max(20, Math.min(FIELD.width - 20, x + randomRange(random, -18, 18))),
      y: Math.max(20, Math.min(FIELD.height - 20, y + randomRange(random, -18, 18))),
      age: 0,
      phase: random() * Math.PI * 2,
    });
  }

  /** Add burn points with the combo multiplier; returns the points scored.
   *  In attract mode (the title-screen demo) nothing is scored: the demo
   *  burns for show, and the light still spends flame for each burn. */
  function awardBurn(enemy, attract) {
    if (attract) return 0;
    const spec = ENEMY_KINDS[enemy.kind];
    if (state.comboTimer > 0) state.combo += 1;
    else state.combo = 1;
    state.comboTimer = COMBO.windowSeconds;
    const multiplier = Math.min(COMBO.maxMultiplier, Math.pow(2, state.combo - 1));
    const points = spec.points * multiplier;
    state.score += points;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.burns += 1;
    return points;
  }

  function burnEnemyAt(index, attract) {
    const enemy = state.enemies[index];
    awardBurn(enemy, attract);
    // The demo's flame never runs out; a real game pays flame for every burn.
    if (!attract) state.flame = Math.max(0, state.flame - FLAME.burnCost);
    dropEmber(enemy.x, enemy.y);
    if (enemy.kind === KIND_EATER) dropEmber(enemy.x, enemy.y);
    state.enemies.splice(index, 1);
    return EVENT_BURN;
  }

  function hurtKeeper() {
    state.lives -= 1;
    state.invulnerableTimer = KEEPER.invulnerableSeconds;
    state.combo = 0;
    state.comboTimer = 0;
    if (state.lives <= 0) {
      state.over = true;
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  /**
   * Advance the world one fixed step. `move` is a normalised direction or
   * null; `pointer` is a mouse target or null; `flare` requests a flare
   * burst. `attract` (title-screen demo) runs the rules without scoring.
   * Returns a bitmask of events for sound and announcements.
   */
  function step(dt, move, pointer, flare, attract) {
    let events = EVENT_NONE;
    state.time += dt;
    if (state.over) return events;

    // The keeper drifts toward keys or the held pointer, and stays in bounds.
    const keeper = state.keeper;
    let tx = keeper.x;
    let ty = keeper.y;
    if (move !== null) {
      tx = keeper.x + move.x * KEEPER.speed * dt;
      ty = keeper.y + move.y * KEEPER.speed * dt;
    } else if (pointer !== null) {
      const dx = pointer.x - keeper.x;
      const dy = pointer.y - keeper.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 6) {
        const stepDistance = Math.min(distance, KEEPER.speed * dt);
        tx = keeper.x + (dx / distance) * stepDistance;
        ty = keeper.y + (dy / distance) * stepDistance;
      }
    }
    keeper.x = Math.max(KEEPER.radius, Math.min(FIELD.width - KEEPER.radius, tx));
    keeper.y = Math.max(KEEPER.radius, Math.min(FIELD.height - KEEPER.radius, ty));

    // Flame drains slowly; a spent flame leaves only a spark. The demo's
    // flame never runs out.
    if (!attract) state.flame = Math.max(0, state.flame - FLAME.drainPerSecond * dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (state.invulnerableTimer > 0) state.invulnerableTimer -= dt;
    if (flareTimer > 0) flareTimer -= dt;
    if (waveBannerTimer > 0) waveBannerTimer -= dt;

    // Flare: a burst that burns everything near the keeper, at a flame cost.
    if (flare && state.flame > KEEPER.flareCost && flareTimer <= 0) {
      state.flame -= KEEPER.flareCost;
      flareTimer = 0.45;
      flareX = keeper.x;
      flareY = keeper.y;
      for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
        const enemy = state.enemies[i];
        if (Math.hypot(enemy.x - keeper.x, enemy.y - keeper.y) < KEEPER.flareRadius + enemy.radius) {
          enemy.hp -= 2;
          if (enemy.hp <= 0) events |= burnEnemyAt(i, attract);
          else enemy.flashTimer = 0.25;
        }
      }
      events |= EVENT_FLARE;
    }

    // Spawn the wave, one enemy at a time, then wait for the field to clear.
    if (spawnQueue > 0) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnEnemy(buildSpawnTable(state.wave, random));
        spawnQueue -= 1;
        spawnTimer = spawnIntervalForWave(state.wave);
      }
    } else if (state.enemies.length === 0) {
      betweenTimer -= dt;
      if (betweenTimer <= 0) {
        state.wave += 1;
        state.waveCleared += 1;
        if (!attract) {
          state.score += WAVE.clearBonusBase + WAVE.clearBonusPerWave * state.wave;
          events |= EVENT_WAVE_CLEAR;
        }
        spawnQueue = enemiesInWave(state.wave);
        spawnTimer = 0.4;
        betweenTimer = WAVE.betweenWaves;
        waveBannerTimer = 1.6;
      }
    }

    const light = lightRadius();

    // Enemies drift toward the keeper with a wobble; inside the light they burn.
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = state.enemies[i];
      enemy.wobble += enemy.wobbleSpeed * dt;
      const dx = keeper.x - enemy.x;
      const dy = keeper.y - enemy.y;
      const distance = Math.hypot(dx, dy) || 1;
      const wobbleX = Math.cos(enemy.wobble) * 18;
      const wobbleY = Math.sin(enemy.wobble * 0.8) * 18;
      enemy.x += ((dx / distance) * enemy.speed + wobbleX * 0.4) * dt;
      enemy.y += ((dy / distance) * enemy.speed + wobbleY * 0.4) * dt;
      if (enemy.flashTimer > 0) enemy.flashTimer -= dt;

      const touchDistance = distance - enemy.radius;
      if (touchDistance < light + enemy.radius && state.flame > 0) {
        enemy.hp -= 1;
        enemy.flashTimer = 0.2;
        if (enemy.hp <= 0) {
          events |= burnEnemyAt(i, attract);
          continue;
        }
      }

      // A near miss: it slipped past close without touching — risk paid.
      if (!enemy.nearMissed && touchDistance < NEAR_MISS.radius && touchDistance > KEEPER.radius + enemy.radius) {
        enemy.nearMissed = true;
        if (!attract) {
          state.score += NEAR_MISS.points;
          state.nearMisses += 1;
        }
      }

      // Touching the keeper costs a life (unless briefly invulnerable).
      // On the title screen the demo keeper never dies: it just shoves them off.
      if (distance < KEEPER.radius + enemy.radius - 4) {
        if (attract) {
          enemy.x -= (dx / distance) * 60 * dt * 10;
          enemy.y -= (dy / distance) * 60 * dt * 10;
        } else if (state.invulnerableTimer <= 0) {
          events |= hurtKeeper();
          state.enemies.splice(i, 1);
          if (state.over) return events;
        } else {
          // During invulnerability the enemy is shoved away, not eaten.
          enemy.x -= (dx / distance) * 60 * dt * 10;
          enemy.y -= (dy / distance) * 60 * dt * 10;
        }
      }
    }

    // Embers drift toward the keeper when close, and refill the flame.
    for (let i = state.embers.length - 1; i >= 0; i -= 1) {
      const ember = state.embers[i];
      ember.age += dt;
      if (ember.age > EMBER.lifetime) {
        state.embers.splice(i, 1);
        continue;
      }
      const dx = keeper.x - ember.x;
      const dy = keeper.y - ember.y;
      const distance = Math.hypot(dx, dy);
      if (distance < EMBER.magnetRadius) {
        const pull = 260 * dt;
        ember.x += (dx / (distance || 1)) * pull;
        ember.y += (dy / (distance || 1)) * pull;
      }
      if (distance < EMBER.collectRadius + KEEPER.radius) {
        state.flame = Math.min(FLAME.max, state.flame + FLAME.emberRefill);
        state.embers.splice(i, 1);
        events |= EVENT_PICKUP;
      }
    }

    return events;
  }

  return {
    state,
    reset,
    step,
    lightRadius,
    flareState: () => ({ active: flareTimer > 0, x: flareX, y: flareY, timer: flareTimer }),
    waveBanner: () => waveBannerTimer,
  };
}
