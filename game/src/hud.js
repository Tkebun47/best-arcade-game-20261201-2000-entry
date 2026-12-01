// The heads-up display: score top-center, lives as flame icons top-left,
// wave top-right, the flame meter under the score, and the combo readout.
// Drawn on every screen so the arcade essentials are always visible.

import { FIELD, FLAME, FONT, PALETTE } from './config.js';

function drawFlameIcon(ctx, x, y, size, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.bezierCurveTo(7, -4, 10, 2, 8, 8);
  ctx.bezierCurveTo(6, 13, -6, 13, -8, 8);
  ctx.bezierCurveTo(-10, 2, -7, -4, 0, -12);
  ctx.closePath();
  ctx.fillStyle = lit ? PALETTE.keeperRim : '#2c2438';
  ctx.fill();
  if (lit) {
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.bezierCurveTo(4, 0, 5, 4, 3, 7);
    ctx.bezierCurveTo(1, 9, -3, 9, -4, 6);
    ctx.bezierCurveTo(-5, 3, -3, 0, 0, -4);
    ctx.closePath();
    ctx.fillStyle = PALETTE.keeperCore;
    ctx.fill();
  }
  ctx.restore();
}

/** Paint the HUD bar over the current frame. */
export function drawHud(ctx, state, best, muted) {
  ctx.save();
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(0, 0, FIELD.width, 64);

  // Lives: three flame icons, top-left corner.
  ctx.font = '700 13px ' + FONT;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('LIVES', 20, 20);
  for (let i = 0; i < 3; i += 1) drawFlameIcon(ctx, 34 + i * 30, 42, 20, i < state.lives);

  // Score, top-center, with the flame meter bar under it.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 13px ' + FONT;
  ctx.fillText('SCORE', FIELD.width / 2, 16);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 30px ' + FONT;
  ctx.fillText(String(state.score), FIELD.width / 2, 40);
  const barWidth = 260;
  const barX = FIELD.width / 2 - barWidth / 2;
  const barY = 56;
  ctx.fillStyle = '#241d33';
  ctx.fillRect(barX, barY, barWidth, 6);
  const flameFraction = state.flame / FLAME.max;
  ctx.fillStyle = state.flame <= FLAME.lowThreshold ? PALETTE.danger : PALETTE.light;
  ctx.fillRect(barX, barY, barWidth * flameFraction, 6);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 10px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('FLAME', barX - 42, barY + 3);
  if (state.flame <= FLAME.lowThreshold) {
    ctx.fillStyle = PALETTE.danger;
    ctx.textAlign = 'right';
    ctx.fillText('LOW!', barX + barWidth + 40, barY + 3);
  }
  ctx.textAlign = 'center';

  // Wave, top-right.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 13px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillText('WAVE', FIELD.width - 20, 20);
  ctx.fillStyle = PALETTE.waveBanner;
  ctx.font = '800 30px ' + FONT;
  ctx.fillText(String(state.wave), FIELD.width - 20, 42);

  // Combo, when a chain is alive.
  if (state.combo > 1) {
    const multiplier = Math.min(8, Math.pow(2, state.combo - 1));
    ctx.textAlign = 'center';
    ctx.font = '800 22px ' + FONT;
    ctx.fillStyle = '#ffcf5e';
    ctx.fillText(`COMBO x${multiplier}`, FIELD.width / 2, 96);
    ctx.fillStyle = 'rgba(255, 207, 94, 0.35)';
    ctx.fillRect(FIELD.width / 2 - 40, 104, 80 * (state.comboTimer / 2), 3);
  }

  // Mute hint, bottom-right.
  ctx.textAlign = 'right';
  ctx.font = '700 11px ' + FONT;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(muted ? 'M — SOUND OFF' : 'M — MUTE', FIELD.width - 14, FIELD.height - 14);
  ctx.restore();
}
