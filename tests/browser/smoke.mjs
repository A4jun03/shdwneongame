import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import fs from 'node:fs';

const out = '/home/claude/browser-test/shots';
fs.mkdirSync(out, { recursive: true });
const errors = [];
const browser = await puppeteer.launch({
  executablePath: await chromium.executablePath(), args: chromium.args, headless: true,
  defaultViewport: { width: 1280, height: 720 },
});
const page = await browser.newPage();
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

await page.goto('http://localhost:4173/?debug', { waitUntil: 'networkidle0' });
await wait(1200);
// Probe runs inside the scene's own update loop, so it sees every game frame.
await page.evaluate(() => {
  const s = window.__game.scene.getScene('GameScene');
  window.__probe = { maxAlt: 0, shots: 0, lastAmmo: s.weapons.current.ammo };
  s.events.on('postupdate', () => {
    const p = window.__probe; const sc = window.__game.scene.getScene('GameScene');
    p.maxAlt = Math.max(p.maxAlt, sc.player.altitude);
    const a = sc.weapons.current.ammo;
    if (a < p.lastAmmo) p.shots += p.lastAmmo - a;
    p.lastAmmo = a;
  });
});
const snap = () => page.evaluate(() => {
  const s = window.__game.scene.getScene('GameScene');
  return { clock: s.clock, x: s.player.x, depth: s.player.depth, hp: s.player.hp,
    enemies: s.enemies.map((e) => ({ id: e.id, hp: e.hp, state: e.state, x: e.x, depth: e.depth })) };
});

await page.click('canvas');

// 1. Walking speed in game time
let a = await snap();
await page.keyboard.down('KeyD'); await wait(1500); await page.keyboard.up('KeyD');
let b = await snap();
const walkSpeed = (b.x - a.x) / (b.clock - a.clock);
console.log(`walk speed: ${walkSpeed.toFixed(0)} px/s (expected ~220)`);

// 2. Depth speed in game time
a = await snap();
await page.keyboard.down('KeyW'); await wait(1500); await page.keyboard.up('KeyW');
b = await snap();
console.log(`depth speed: ${((b.depth - a.depth) / (b.clock - a.clock)).toFixed(3)} lanes/s (expected ~0.25)`);

// 3. Jump peak height (expected about 153 px)
await page.evaluate(() => { window.__probe.maxAlt = 0; });
await page.keyboard.press('Space');
// Wait for a full jump in game time (headless wall-clock runs slower than the game clock).
for (let i = 0; i < 200; i++) { await wait(100); const landed = await page.evaluate(() => { const sc = window.__game.scene.getScene('GameScene'); return sc.player.grounded && window.__probe.maxAlt > 0; }); if (landed) break; }
const jump = await page.evaluate(() => window.__probe.maxAlt);
console.log(`jump peak: ${jump.toFixed(0)} px (expected ~153)`);

// 4. Combat: stand in enemy 0's lane, switch to rifle, hold fire at its body
await page.evaluate(() => {
  const s = window.__game.scene.getScene('GameScene');
  s.player.depth = s.enemies[0].depth;
  s.player.x = s.enemies[0].x - 350;
  s.player.facing = 1;
});
await wait(400);
const t = await page.evaluate(() => {
  const s = window.__game.scene.getScene('GameScene');
  return { x: 640 + (s.enemies[0].x - s.cameraX), y: 470 };
});
await page.keyboard.press('KeyQ'); // pistol -> rifle
await page.mouse.move(t.x, t.y);
await page.evaluate(() => { window.__probe.shots = 0; });
const hpBefore = (await snap()).enemies[0]?.hp;
await page.mouse.down();
for (let i = 0; i < 120; i++) { await wait(150); const pr = await page.evaluate(() => window.__probe.shots); if (pr >= 6) break; }
await page.mouse.up();
await wait(300);
const c = await snap();

const probe = await page.evaluate(() => window.__probe);
console.log(`rifle burst: shots fired ${probe.shots}; enemy0 hp ${hpBefore} -> ${c.enemies[0]?.hp ?? 'dead/removed'}`);

// 5. Let enemies act; check the game keeps running and no errors
await wait(3000);
const d = await snap();
console.log(`after 3s: player hp ${d.hp}; enemy states: ${d.enemies.map((e) => e.state).join(', ')}`);
await page.screenshot({ path: `${out}/02_combat.png` });
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
