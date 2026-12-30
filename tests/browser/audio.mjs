import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, '--autoplay-policy=no-user-gesture-required'], headless: true, defaultViewport: { width: 1280, height: 720 } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await wait(150); } return false; };
const errs = [];
const page = await browser.newPage();
page.on('pageerror', (e) => errs.push('PAGE: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
await page.goto('http://localhost:4173/?debug', { waitUntil: 'networkidle0' });
await wait(1200);

// 1. Menu: audio context exists; move the music slider down and check it persists
const ctxState = await page.evaluate(async () => {
  const m = window.__game.scene.getScene('MenuScene');
  return { hasCtx: !!m.audio.ctx, state: m.audio.ctx?.state, settings: m.audio.settings };
});
console.log('menu audio:', JSON.stringify(ctxState));
// Click the music "-" button (cx - 90 = 550, y 560)
await page.mouse.click(550, 560);
await wait(200);
const saved = await page.evaluate(() => localStorage.getItem('shadowshooter.audio.v1'));
console.log('music volume saved:', saved);

// 2. Start the final boss level and watch sound events
await page.evaluate(() => { window.__game.scene.getScene('MenuScene')._start('final'); });
await wait(1200);
await page.click('canvas');
await page.evaluate(() => {
  const s = window.__game.scene.getScene('GameScene');
  window.__calls = {};
  const wrap = (name) => { const orig = s.audio[name].bind(s.audio); s.audio[name] = (...a) => { window.__calls[name] = (window.__calls[name] || 0) + 1; return orig(...a); }; };
  ['shot', 'enemyShot', 'impact', 'playerHit', 'jump', 'land', 'step', 'reload', 'enemyDeath', 'startBossMusic', 'stopBossMusic'].forEach(wrap);
  s.player.hp = 100; s.events.on('postupdate', () => { s.player.hp = 100; });
});
await wait(800);
console.log('boss music on at intro:', await page.evaluate(() => window.__game.scene.getScene('GameScene').bossMusicOn));

// 3. Fire, jump, walk
await page.keyboard.press('Space');
await until(async () => (await page.evaluate(() => window.__calls.jump || 0)) >= 1);
await page.keyboard.down('KeyD');
await wait(1500);
await page.keyboard.up('KeyD');
await page.mouse.move(700, 440);
await page.keyboard.press('KeyQ');
await wait(500);
await page.mouse.down();
await until(async () => (await page.evaluate(() => window.__calls.shot || 0)) >= 3);
await page.mouse.up();
await page.keyboard.press('KeyR');
await until(async () => (await page.evaluate(() => window.__calls.reload || 0)) >= 1);
const calls1 = await page.evaluate(() => window.__calls);
console.log('sound calls so far:', JSON.stringify(calls1));

// 4. Kill the boss: music should stop
await until(async () => (await page.evaluate(() => window.__game.scene.getScene('GameScene').enemies.find((e) => e.typeId === 'boss')?.state)) === 'fight');
await page.evaluate(() => { const s = window.__game.scene.getScene('GameScene'); const b = s.enemies.find((e) => e.typeId === 'boss'); b.takeDamage(999); });
const stopped = await until(async () => !(await page.evaluate(() => window.__game.scene.getScene('GameScene').bossMusicOn)));
console.log('boss music stopped after defeat:', stopped);
console.log('final call counts:', JSON.stringify(await page.evaluate(() => window.__calls)));
console.log('errors', errs.length ? errs : 'none');
await browser.close();
