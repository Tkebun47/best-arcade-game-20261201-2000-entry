// Everything the eye sees: the dark field, the lantern light, the keeper, the
// enemies (barely visible in the dark — only their glowing eyes show outside
// the light), the embers, and the four screens. The canvas is a fixed
// 1280x720 logical area scaled to the window. The HUD bar lives in hud.js.

import { EMBER, FIELD, KEEPER, PALETTE, FONT } from './config.js';
import { drawHud } from './hud.js';

// Embers start fading 3 seconds before they expire.
const EMBER_LIFETIME_FADE_START = EMBER.lifetime - 3;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** A tiny seeded starfield so the dark is never flat black. */
function makeStars() {
  const stars = [];
  let seed = 1234567;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 90; i += 1) {
    stars.push({ x: next() * FIELD.width, y: next() * FIELD.height, r: 0.6 + next() * 1.4, tw: next() * Math.PI * 2 });
  }
  return stars;
}

const STARS = makeStars();

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fitCanvas() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = FIELD.width;
    canvas.height = FIELD.height;
    canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
  }

  function drawBackground(time) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of STARS) {
      const alpha = 0.12 + 0.1 * Math.sin(time * 1.4 + star.tw);
      ctx.globalAlpha = Math.max(0.02, alpha);
      ctx.fillStyle = '#cdd6ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawKeeper(state, time) {
    const keeper = state.keeper;
    const flicker = 1 + 0.05 * Math.sin(time * 11) + 0.03 * Math.sin(time * 23);
    const blink = state.invulnerableTimer > 0 && Math.floor(time * 12) % 2 === 0;
    ctx.save();
    if (blink) ctx.globalAlpha = 0.35;
    // Lantern glow halo.
    const halo = ctx.createRadialGradient(keeper.x, keeper.y, 4, keeper.x, keeper.y, 90 * flicker);
    halo.addColorStop(0, 'rgba(255, 190, 90, 0.5)');
    halo.addColorStop(0.5, 'rgba(255, 150, 60, 0.16)');
    halo.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(keeper.x, keeper.y, 90 * flicker, 0, Math.PI * 2);
    ctx.fill();
    // Little spirit body: a hooded wisp with a lantern.
    ctx.translate(keeper.x, keeper.y);
    ctx.fillStyle = '#f7e8c8';
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.quadraticCurveTo(14, -14, 13, 2);
    ctx.quadraticCurveTo(12, 14, 0, 16);
    ctx.quadraticCurveTo(-12, 14, -13, 2);
    ctx.quadraticCurveTo(-14, -14, 0, -22);
    ctx.closePath();
    ctx.fill();
    // Hood shadow and eyes.
    ctx.fillStyle = '#2b1d12';
    ctx.beginPath();
    ctx.arc(-5, -6, 2.4, 0, Math.PI * 2);
    ctx.arc(5, -6, 2.4, 0, Math.PI * 2);
    ctx.fill();
    // The lantern it carries.
    ctx.fillStyle = '#3a2c14';
    ctx.fillRect(-19, 4, 3, 12);
    ctx.fillStyle = PALETTE.keeperCore;
    ctx.beginPath();
    ctx.arc(-20, 20, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a2c14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-20, 20, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawEnemy(enemy, time) {
    const bob = Math.sin(enemy.wobble * 2) * 2;
    ctx.save();
    ctx.translate(enemy.x, enemy.y + bob);
    if (enemy.flashTimer > 0) ctx.globalAlpha = 0.85;
    if (enemy.kind === 'moth') {
      // Gloom-moth: ragged wings, cyan eyes.
      ctx.fillStyle = '#3a2b4d';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-26, -18 - Math.sin(time * 6 + enemy.wobble) * 6, -30, 4);
      ctx.quadraticCurveTo(-14, 12, 0, 6);
      ctx.quadraticCurveTo(14, 12, 30, 4);
      ctx.quadraticCurveTo(26, -18 - Math.sin(time * 6 + enemy.wobble) * 6, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#241a33';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (enemy.kind === 'bat') {
      // Shade-bat: swept wings, pink eyes.
      const flap = Math.sin(time * 14 + enemy.wobble) * 8;
      ctx.fillStyle = '#2b2138';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-20, -14 - flap, -32, -2 - flap);
      ctx.quadraticCurveTo(-16, 8, 0, 6);
      ctx.quadraticCurveTo(16, 8, 32, -2 - flap);
      ctx.quadraticCurveTo(20, -14 - flap, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1c1428';
      ctx.beginPath();
      ctx.ellipse(0, 0, 6, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Ember-eater: a bulky cinder maw, violet eyes, three hit points.
      ctx.fillStyle = '#241a33';
      ctx.beginPath();
      ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4a2f5e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, enemy.radius - 4, 0, Math.PI * 2);
      ctx.stroke();
      // Teeth.
      ctx.fillStyle = '#d8c8ff';
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 7 - 3, 8);
        ctx.lineTo(i * 7 + 3, 8);
        ctx.lineTo(i * 7, 14);
        ctx.closePath();
        ctx.fill();
      }
      // Hit-point pips.
      for (let i = 0; i < enemy.maxHp; i += 1) {
        ctx.fillStyle = i < enemy.hp ? '#b78cff' : '#3a2b4d';
        ctx.beginPath();
        ctx.arc(-12 + i * 12, -enemy.radius - 10, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // The eyes are drawn in a second pass, after the darkness, so they glow
    // through it: the only part of an enemy visible out in the dark.
    ctx.restore();
  }

  function drawEnemyEyes(enemy, time) {
    const bob = Math.sin(enemy.wobble * 2) * 2;
    const eyeColor = enemy.kind === 'moth' ? '#7fe7ff' : enemy.kind === 'bat' ? '#ff5d8f' : '#b78cff';
    ctx.save();
    ctx.translate(enemy.x, enemy.y + bob);
    ctx.fillStyle = eyeColor;
    ctx.shadowColor = eyeColor;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(-6, -3, 3.6, 0, Math.PI * 2);
    ctx.arc(6, -3, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawEmber(ember, time) {
    const pulse = 1 + 0.15 * Math.sin(time * 5 + ember.phase);
    const fade = ember.age > EMBER_LIFETIME_FADE_START
      ? Math.max(0.25, 1 - (ember.age - EMBER_LIFETIME_FADE_START) / 3)
      : 1;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(ember.x, ember.y + Math.sin(time * 3 + ember.phase) * 3);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = PALETTE.ember;
    ctx.shadowColor = PALETTE.ember;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.bezierCurveTo(6, -3, 8, 2, 6, 7);
    ctx.bezierCurveTo(4, 11, -4, 11, -6, 7);
    ctx.bezierCurveTo(-8, 2, -6, -3, 0, -9);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.emberCore;
    ctx.beginPath();
    ctx.arc(0, 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDarkness(state, lightRadius, flare) {
    // The dark: a radial hole of light follows the keeper, plus a flare flash.
    ctx.save();
    const keeper = state.keeper;
    const dark = ctx.createRadialGradient(keeper.x, keeper.y, lightRadius * 0.25, keeper.x, keeper.y, lightRadius);
    dark.addColorStop(0, 'rgba(4, 3, 8, 0)');
    dark.addColorStop(0.75, 'rgba(4, 3, 8, 0.45)');
    dark.addColorStop(1, 'rgba(3, 2, 7, 0.86)');
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Vignette corners, always dark.
    const vignette = ctx.createRadialGradient(
      FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.42,
      FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.95,
    );
    vignette.addColorStop(0, 'rgba(3, 2, 7, 0)');
    vignette.addColorStop(1, 'rgba(3, 2, 7, 0.42)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    if (flare.active) {
      const flash = ctx.createRadialGradient(flare.x, flare.y, 10, flare.x, flare.y, KEEPER.flareRadius + 60);
      flash.addColorStop(0, `rgba(255, 200, 110, ${0.55 * (flare.timer / 0.45)})`);
      flash.addColorStop(1, 'rgba(255, 200, 110, 0)');
      ctx.fillStyle = flash;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    ctx.restore();
  }

  function drawWaveBanner(state, bannerTimer) {
    if (bannerTimer <= 0) return;
    const alpha = Math.min(1, bannerTimer / 0.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.waveBanner;
    ctx.font = '800 44px ' + FONT;
    ctx.shadowColor = 'rgba(255, 180, 80, 0.7)';
    ctx.shadowBlur = 24;
    ctx.fillText(`WAVE ${state.wave}`, FIELD.width / 2, 190);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '700 16px ' + FONT;
    ctx.fillText(state.wave === 1 ? 'the dark stirs — keep your flame alive' : 'they come faster now', FIELD.width / 2, 224);
    ctx.restore();
  }

  function drawTitle(state, best) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 64px ' + FONT;
    ctx.shadowColor = 'rgba(255, 180, 80, 0.8)';
    ctx.shadowBlur = 30;
    ctx.fillText('EMBERLIGHT', FIELD.width / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.keeperCore;
    ctx.font = '700 22px ' + FONT;
    ctx.fillText('— Keeper of the Last Flame —', FIELD.width / 2, 292);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 18px ' + FONT;
    ctx.fillText('You are the last lantern spirit in the dark. Your light burns the', FIELD.width / 2, 350);
    ctx.fillText('gloom — but flame is fuel. Burn moths, catch embers, stay lit.', FIELD.width / 2, 376);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 17px ' + FONT;
    ctx.fillText('WASD / ARROWS — move      SPACE / CLICK — flare burst', FIELD.width / 2, 428);
    ctx.fillText('P — pause      M — mute      R — restart', FIELD.width / 2, 454);
    ctx.fillStyle = PALETTE.keeperCore;
    ctx.font = '800 22px ' + FONT;
    const blink = Math.floor(state.time * 1.6) % 2 === 0;
    if (blink) ctx.fillText('PRESS ENTER OR CLICK TO START', FIELD.width / 2, 520);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '700 15px ' + FONT;
      ctx.fillText(`BEST SCORE  ${best}`, FIELD.width / 2, 566);
    }
    ctx.restore();
  }

  function drawPaused() {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 3, 8, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 52px ' + FONT;
    ctx.fillText('PAUSED', FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 18px ' + FONT;
    ctx.fillText('Press P or Enter to keep the flame alive', FIELD.width / 2, 372);
    ctx.restore();
  }

  function drawGameOver(state, best) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 3, 8, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a7a';
    ctx.font = '800 58px ' + FONT;
    ctx.shadowColor = 'rgba(255, 93, 93, 0.6)';
    ctx.shadowBlur = 26;
    ctx.fillText('GAME OVER', FIELD.width / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '700 16px ' + FONT;
    ctx.fillText('THE LAST FLAME HAS GONE OUT', FIELD.width / 2, 288);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 46px ' + FONT;
    ctx.fillText(`FINAL SCORE  ${state.score}`, FIELD.width / 2, 366);
    ctx.font = '700 20px ' + FONT;
    ctx.fillStyle = PALETTE.keeperCore;
    ctx.fillText(`WAVE ${state.wave}    •    BEST COMBO x${Math.min(8, Math.pow(2, Math.max(0, state.bestCombo - 1)))}    •    ${state.burns} BURNED`, FIELD.width / 2, 414);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 17px ' + FONT;
    ctx.fillText(`Best score  ${Math.max(best, state.score)}`, FIELD.width / 2, 452);
    const blink = Math.floor(state.time * 1.6) % 2 === 0;
    if (blink) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = '800 21px ' + FONT;
      ctx.fillText('PRESS R FOR INSTANT RESTART', FIELD.width / 2, 520);
    }
    ctx.restore();
  }

  /** Paint one frame. `screen` is one of the SCREEN_* constants.
   *  Draw order matters: bodies under the darkness, then the darkness, then
   *  the glowing things (embers, eyes) shining through it, then the HUD. */
  function draw(state, screen, best, lightRadius, flare, bannerTimer, muted) {
    fitCanvas();
    drawBackground(state.time);
    if (screen === SCREEN_TITLE) {
      for (const enemy of state.enemies) drawEnemy(enemy, state.time);
      drawKeeper(state, state.time);
      drawDarkness(state, lightRadius, { active: false, x: 0, y: 0, timer: 0 });
      for (const ember of state.embers) drawEmber(ember, state.time);
      for (const enemy of state.enemies) drawEnemyEyes(enemy, state.time);
      drawHud(ctx, state, best, muted);
      drawTitle(state, best);
      return;
    }
    for (const enemy of state.enemies) drawEnemy(enemy, state.time);
    drawKeeper(state, state.time);
    drawDarkness(state, lightRadius, flare);
    for (const ember of state.embers) drawEmber(ember, state.time);
    for (const enemy of state.enemies) drawEnemyEyes(enemy, state.time);
    drawHud(ctx, state, best, muted);
    drawWaveBanner(state, bannerTimer);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawGameOver(state, best);
  }

  return { draw, fitCanvas };
}
