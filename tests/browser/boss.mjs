import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true, defaultViewport: { width: 1280, height: 720 } });
const page = await browser.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const boss = () => page.evaluate(() => { const s = window.__game.scene.getScene('GameScene'); const b = s.enemies.find(e => e.typeId === 'boss'); return b ? { hp: b.hp, phase: b.phase, state: b.state, x: Math.round(b.x), depth: +b.depth.toFixed(2) } : null; });
const pollUntil = async (fn, maxMs) => { const t0 = Date.now(); while (Date.now() - t0 < maxMs) { if (await fn()) return true; await wait(100); } return false; };

await page.goto('http://localhost:4173/?debug', { waitUntil: 'networkidle0' });
await wait(1000);
// Select the boss level via the registry, then restart the scene to load it.
await page.evaluate(() => { const s = window.__game.scene.getScene('GameScene'); s.registry.set('levelId', 'final'); s.scene.restart(); });
await wait(1200);
await page.click('canvas');
console.log('boss at start:', JSON.stringify(await boss()));
await page.screenshot({ path: '/home/claude/browser-test/shots/boss_intro.png' });

// Keep the player alive so the test exercises the boss, not the death screen.
await page.evaluate(() => { const s = window.__game.scene.getScene('GameScene'); s.events.on('postupdate', () => { s.player.hp = 100; }); });

await pollUntil(async () => (await boss())?.state === 'fight', 20000);
console.log('after intro:', JSON.stringify(await boss()));

// Stand in the boss lane, switch to rifle, and fire at its body until it takes damage.
await page.evaluate(() => {
  const s = window.__game.scene.getScene('GameScene'); const b = s.enemies.find(e => e.typeId === 'boss');
  s.player.depth = b.depth; s.player.x = b.x - 400; s.player.facing = 1;
});
await wait(400);
const aim = await page.evaluate(() => { const s = window.__game.scene.getScene('GameScene'); const b = s.enemies.find(e => e.typeId === 'boss'); return { x: 640 + (b.x - s.cameraX), y: 440 }; });
await page.keyboard.press('KeyQ');
await page.mouse.move(aim.x, aim.y);
const hpBefore = (await boss()).hp;
await page.mouse.down();
await pollUntil(async () => (await boss()).hp < hpBefore - 40, 20000);
await page.mouse.up();
console.log('after rifle burst:', JSON.stringify(await boss()));
await page.screenshot({ path: '/home/claude/browser-test/shots/boss_fight.png' });

// Push it to phase 2, then phase 3, checking the transition and telegraph states.
await page.evaluate(() => { const b = window.__game.scene.getScene('GameScene').enemies.find(e => e.typeId === 'boss'); b.takeDamage(b.hp - 260); });
const toPhase2 = await boss();
console.log('forced to ~65% hp:', JSON.stringify(toPhase2));
await pollUntil(async () => (await boss()).state === 'fight', 10000);
await page.evaluate(() => { const b = window.__game.scene.getScene('GameScene').enemies.find(e => e.typeId === 'boss'); b.takeDamage(b.hp - 100); });
console.log('forced to ~25% hp (phase 3):', JSON.stringify(await boss()));
await pollUntil(async () => (await boss()).state === 'fight', 10000);
await page.screenshot({ path: '/home/claude/browser-test/shots/boss_phase3.png' });

// Finish the boss: wait for it to become attackable, then shoot.
await page.evaluate(() => { const b = window.__game.scene.getScene('GameScene').enemies.find(e => e.typeId === 'boss'); b.takeDamage(b.hp - 1); });
await pollUntil(async () => (await boss()).state === 'fight', 10000);
await page.evaluate(() => { const s = window.__game.scene.getScene('GameScene'); const b = s.enemies.find(e => e.typeId === 'boss'); s.player.depth = b.depth; s.player.x = b.x - 400; });
await wait(300);
const aim2 = await page.evaluate(() => { const s = window.__game.scene.getScene('GameScene'); const b = s.enemies.find(e => e.typeId === 'boss'); return { x: 640 + (b.x - s.cameraX), y: 440 }; });
await page.mouse.move(aim2.x, aim2.y);
await page.mouse.down();
const dead = await pollUntil(async () => (await page.evaluate(() => window.__game.scene.getScene('GameScene').centerText.text)).includes('LEVEL COMPLETE'), 30000);
await page.mouse.up();
console.log('level complete shown:', dead, '| centre text:', JSON.stringify(await page.evaluate(() => window.__game.scene.getScene('GameScene').centerText.text)));
await page.screenshot({ path: '/home/claude/browser-test/shots/boss_victory.png' });
console.log('errors', errs.length ? errs : 'none');
await browser.close();
