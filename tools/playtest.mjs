// Local play-test + screenshot tool for EMBERLIGHT.
// Serves game/ with serve.ts on :8080, drives it in headless Chromium via
// playwright-core, plays it for real (keys, clicks, forced hits, restart),
// then takes the four deterministic screenshots from shots.json.
//
// Usage: node tools/playtest.mjs [--shots-only]
// playwright-core lives in ~/workspace/makefun/shot-tool/node_modules:
// run with NODE_PATH=~/workspace/makefun/shot-tool/node_modules
import { createRequire } from 'node:module';
const require = createRequire('/home/hatch/workspace/makefun/shot-tool/package.json');
const { chromium } = require('playwright-core');
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';

const ROOT = new URL('..', import.meta.url);
const shots = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8'));
const shotsOnly = process.argv.includes('--shots-only');
const exe = process.env.CHROME_PATH
  ?? '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';

const failures = [];
function check(name, ok, detail) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures.push(name);
}

const server = spawn('node', ['serve.ts', '--port', '8080'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'pipe' });
await new Promise((resolve) => setTimeout(resolve, 1200));

const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
  page.on('pageerror', (err) => errors.push('pageerror: ' + err.message));

  if (!shotsOnly) {
    // --- Title screen loads, then Enter starts the game. ---
    await page.goto('http://localhost:8080/', { waitUntil: 'load' });
    await page.waitForTimeout(800);
    let state = await page.evaluate(() => ({ screen: window.__emberlight.screen, lives: window.__emberlight.world.state.lives, score: window.__emberlight.world.state.score }));
    check('title screen shows', state.screen === 'title', JSON.stringify(state));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    state = await page.evaluate(() => ({ screen: window.__emberlight.screen }));
    check('Enter starts play', state.screen === 'play', JSON.stringify(state));

    // --- Move, wait for spawns, flare, and confirm the score moves. ---
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(900);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(700);
    await page.keyboard.up('ArrowUp');
    await page.keyboard.press('Space');
    await page.waitForTimeout(12000);
    state = await page.evaluate(() => {
      const s = window.__emberlight.world.state;
      return { screen: window.__emberlight.screen, score: s.score, wave: s.wave, lives: s.lives, flame: Math.round(s.flame), enemies: s.enemies.length, embers: s.embers.length, burns: s.burns };
    });
    console.log('  after 14s of play:', JSON.stringify(state));
    check('score increases while playing', state.score > 0, `score=${state.score}`);
    check('enemies are spawning', state.enemies > 0 || state.burns > 0, `enemies=${state.enemies} burns=${state.burns}`);
    check('wave is 1 or 2', state.wave >= 1, `wave=${state.wave}`);

    // --- Pause and resume. ---
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(300);
    state = await page.evaluate(() => ({ screen: window.__emberlight.screen }));
    check('P pauses', state.screen === 'paused', JSON.stringify(state));
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(300);
    state = await page.evaluate(() => ({ screen: window.__emberlight.screen }));
    check('P resumes', state.screen === 'play', JSON.stringify(state));

    // --- Mouse steer + click flare. ---
    await page.mouse.move(900, 300);
    await page.mouse.down();
    await page.waitForTimeout(600);
    await page.mouse.up();
    state = await page.evaluate(() => ({ x: Math.round(window.__emberlight.world.state.keeper.x), y: Math.round(window.__emberlight.world.state.keeper.y) }));
    check('mouse steers the keeper', state.x > 700, JSON.stringify(state));

    // --- A hit costs a life: drop an enemy on the keeper with flame spent. ---
    await page.evaluate(() => {
      const w = window.__emberlight.world;
      w.state.lives = 2;
      w.state.flame = 0;
      w.state.invulnerableTimer = 0;
      w.state.enemies.push({ kind: 'moth', x: w.state.keeper.x, y: w.state.keeper.y, radius: 16, speed: 60, hp: 1, maxHp: 1, wobble: 0, wobbleSpeed: 1, nearMissed: true, flashTimer: 0 });
    });
    await page.waitForTimeout(400);
    state = await page.evaluate(() => ({ lives: window.__emberlight.world.state.lives, screen: window.__emberlight.screen }));
    check('touch costs a life', state.lives === 1, JSON.stringify(state));

    // --- Last life lost shows game over with a final score; R restarts instantly. ---
    await page.evaluate(() => {
      const w = window.__emberlight.world;
      w.state.lives = 1;
      w.state.flame = 0;
      w.state.invulnerableTimer = 0;
      w.state.enemies.push({ kind: 'moth', x: w.state.keeper.x, y: w.state.keeper.y, radius: 16, speed: 60, hp: 1, maxHp: 1, wobble: 0, wobbleSpeed: 1, nearMissed: true, flashTimer: 0 });
    });
    await page.waitForTimeout(500);
    state = await page.evaluate(() => {
      const s = window.__emberlight.world.state;
      return { screen: window.__emberlight.screen, lives: s.lives, score: s.score, over: s.over };
    });
    console.log('  at game over:', JSON.stringify(state));
    check('game over appears with final score', state.screen === 'over' && state.score > 0, JSON.stringify(state));
    await page.keyboard.press('KeyR');
    await page.waitForTimeout(400);
    state = await page.evaluate(() => {
      const s = window.__emberlight.world.state;
      return { screen: window.__emberlight.screen, lives: s.lives, score: s.score, wave: s.wave };
    });
    check('R restarts instantly', state.screen === 'play' && state.lives === 3 && state.score === 0, JSON.stringify(state));
  }

  // --- Deterministic screenshots from shots.json. ---
  const outDir = new URL('../screenshots/', import.meta.url).pathname;
  mkdirSync(outDir, { recursive: true });
  for (const shot of shots) {
    const shotPage = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    shotPage.on('pageerror', (err) => errors.push(`pageerror ${shot.name}: ${err.message}`));
    await shotPage.goto('http://localhost:8080/' + shot.query, { waitUntil: 'load' });
    await shotPage.waitForFunction(() => window.__shotReady === true, { timeout: 20000 });
    await shotPage.waitForTimeout(200);
    const buf = await shotPage.screenshot({ type: 'jpeg', quality: 80 });
    writeFileSync(outDir + shot.name, buf);
    const hash = createHash('sha256').update(buf).digest('hex').slice(0, 12);
    console.log(`  shot ${shot.name}: ${buf.length} bytes sha ${hash}`);
    check(`${shot.name} under 256 KiB`, buf.length <= 262144, `${buf.length} bytes`);
    await shotPage.close();
  }

  // --- Determinism: the play shot rendered twice must be byte-identical. ---
  const again = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await again.goto('http://localhost:8080/?shot=play&seed=1', { waitUntil: 'load' });
  await again.waitForFunction(() => window.__shotReady === true, { timeout: 20000 });
  const buf2 = await again.screenshot({ type: 'jpeg', quality: 80 });
  const first = readFileSync(outDir + '2-play.jpg');
  check('play shot is deterministic', Buffer.compare(first, buf2) === 0, `${first.length} vs ${buf2.length} bytes`);
  await again.close();

  check('zero console/page errors', errors.length === 0, errors.join(' | ') || 'none');
} finally {
  await browser.close();
  server.kill();
}

console.log(failures.length === 0 ? 'ALL CHECKS PASSED' : `FAILURES: ${failures.join(', ')}`);
process.exit(failures.length === 0 ? 0 : 1);
