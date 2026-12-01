// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over.
//
// ?seed=N fixes the spawn pattern. ?shot=start|play|wave5|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BURN, EVENT_FLARE, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_WAVE_CLEAR } from './entities.js';
import { ACTION_CONFIRM, ACTION_FLARE, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.lightRadius(), world.flareState(), world.waveBanner(), false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // A flare press is kept until the next world step consumes it, so the
  // keypress is never eaten by the action handler running first.
  let pendingFlare = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    pendingFlare = false;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce(`Playing. ${LIVES} lives. Keep your flame alive.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.playGameOver();
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Final score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_OVER || screen === SCREEN_PAUSED)) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_FLARE) {
      pendingFlare = true;
      audio.unlock();
    }
  }

  function playSounds(events) {
    if (events & EVENT_BURN) audio.playBurn();
    if (events & EVENT_PICKUP) audio.playPickup();
    if (events & EVENT_FLARE) audio.playFlare();
    if (events & EVENT_WAVE_CLEAR) audio.playWaveClear();
    if (events & EVENT_HIT) {
      audio.playHurt();
      announce(world.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.state.lives} lives left.`);
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen runs a live demo behind the title: the keeper
      // drifts in a slow circle and the dark burns, but nobody scores or dies.
      const t = world.state.time;
      const drift = { x: Math.cos(t * 0.35), y: Math.sin(t * 0.5) * 0.7 };
      const length = Math.hypot(drift.x, drift.y) || 1;
      world.step(STEP, { x: drift.x / length, y: drift.y / length }, null, false, true);
      return;
    }
    const flare = pendingFlare;
    pendingFlare = false;
    const events = world.step(STEP, input.direction(), input.pointerTarget(), flare, false);
    playSounds(events);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.lightRadius(), world.flareState(), world.waveBanner(), audio.isMuted());
  }

  // Leaving the tab pauses a running game rather than letting the dark close in unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberlight, Keeper of the Last Flame. Press Enter or click to start.');
  // Debug hook for the local play-test: read the live world and screen.
  window.__emberlight = {
    world,
    get screen() { return screen; },
    get best() { return best; },
  };
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
