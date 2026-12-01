// The screenshot scenes behind ?shot=start|play|wave5|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot, so the frame is what a real game looks like and the
// same seed always gives the same frame.
//
// The good pilot flees the nearest enemy, chases the nearest ember and
// flares when the dark closes in. The end scene's pilot freezes — it stands
// still and never flares — so its flame drains and the dark catches it, as a
// player who never moves to collect embers is.

import { FIELD, KEEPER, STEP } from './config.js';
import { EVENT_OVER } from './entities.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_LIMIT_SECONDS = 60;
const WAVE5_LIMIT_SECONDS = 420;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Direction away from the nearest enemy when one is close, else toward the nearest ember. */
function autopilot(state) {
  const keeper = state.keeper;
  // Near a wall, steer back toward the middle instead of hugging the corner.
  if (keeper.x < 150 || keeper.x > FIELD.width - 150 || keeper.y < 130 || keeper.y > FIELD.height - 130) {
    const dx = FIELD.width / 2 - keeper.x;
    const dy = FIELD.height / 2 - keeper.y;
    const length = Math.hypot(dx, dy) || 1;
    return { x: dx / length, y: dy / length };
  }
  let threat = null;
  let threatDistance = Infinity;
  for (const enemy of state.enemies) {
    const distance = Math.hypot(enemy.x - keeper.x, enemy.y - keeper.y);
    if (distance < threatDistance) {
      threatDistance = distance;
      threat = enemy;
    }
  }
  if (threat !== null && threatDistance < 170) {
    const dx = keeper.x - threat.x;
    const dy = keeper.y - threat.y;
    const length = Math.hypot(dx, dy) || 1;
    return { x: dx / length, y: dy / length };
  }
  let ember = null;
  let emberDistance = Infinity;
  for (const item of state.embers) {
    const distance = Math.hypot(item.x - keeper.x, item.y - keeper.y);
    if (distance < emberDistance) {
      emberDistance = distance;
      ember = item;
    }
  }
  if (ember !== null && emberDistance < 320) {
    const dx = ember.x - keeper.x;
    const dy = ember.y - keeper.y;
    const length = Math.hypot(dx, dy) || 1;
    return { x: dx / length, y: dy / length };
  }
  const dx = FIELD.width / 2 - keeper.x;
  const dy = FIELD.height / 2 - keeper.y;
  const length = Math.hypot(dx, dy);
  if (length < 40) return null;
  return { x: dx / length, y: dy / length };
}

/**
 * The frozen pilot: it stands still and never flares. Enemies burn at the
 * light's edge and their embers fall out of reach, so the flame drains, the
 * light shrinks to a spark, and the dark finally touches the keeper — as a
 * player who never moves to collect embers is caught out.
 */
function frozenPilot() {
  return null;
}

/** Fire a flare when at least two enemies are inside flare range and flame allows. */
function shouldFlare(state) {
  if (state.flame <= KEEPER.flareCost + 5) return false;
  let near = 0;
  for (const enemy of state.enemies) {
    if (Math.hypot(enemy.x - state.keeper.x, enemy.y - state.keeper.y) < KEEPER.flareRadius) near += 1;
  }
  return near >= 2;
}

function runSteps(world, seconds, pilot, flare) {
  for (let index = 0; index < seconds / STEP; index += 1) {
    const events = world.step(STEP, pilot(world.state), null, flare ? shouldFlare(world.state) : false, false);
    if (events & EVENT_OVER) return true;
  }
  return world.state.over;
}

/**
 * Set `world` to the named scene (start, play, wave5 or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave5' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, null, null, false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Play until wave 2 is underway with several enemies on the field, so
    // the frame shows real action rather than an empty lull between waves.
    const start = Date.now();
    for (let elapsed = 0; elapsed < PLAY_LIMIT_SECONDS; elapsed += SAMPLE) {
      if (world.state.wave >= 2 && world.state.enemies.length >= 5) break;
      if (world.state.over) break;
      const events = world.step(SAMPLE, autopilot(world.state), null, shouldFlare(world.state), false);
      if (events & EVENT_OVER) break;
      if (Date.now() - start > 8000) break;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'wave5') {
    const start = Date.now();
    for (let elapsed = 0; elapsed < WAVE5_LIMIT_SECONDS; elapsed += SAMPLE) {
      if (world.state.wave >= 5 && world.state.enemies.length >= 8) break;
      if (world.state.over) break;
      const events = world.step(SAMPLE, autopilot(world.state), null, shouldFlare(world.state), false);
      if (events & EVENT_OVER) break;
      // Keep the staging loop bounded in wall time too.
      if (Date.now() - start > 8000) break;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // end: the frozen pilot stands still until the flame goes out.
  runSteps(world, END_LIMIT_SECONDS, frozenPilot, false);
  return { screen: SCREEN_OVER, best: world.state.score };
}
