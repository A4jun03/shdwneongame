import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true, defaultViewport: { width: 1280, height: 720 } });
const page = await browser.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto('http://localhost:4173/?debug', { waitUntil: 'networkidle0' });
await wait(1200);
await page.click('canvas');
// Pin enemy 0 in place (speed 0, out of reach of its own AI), no retreat, high HP so it stays alive.
await page.evaluate(() => {
  const s = window.__game.scene.getScene('GameScene');
  const e = s.enemies[0];
  e.type = { ...e.type, speed: 0, retreatAt: 0 };
  e.hp = e.maxHp = 100000;
  e.state = 'attack';
  e.spawnX = e.x;
  s.player.depth = e.depth; s.player.x = e.x - 350; s.player.facing = 1;
  window.__hits = 0; window.__shots = 0; window.__lastHp = e.hp; window.__lastAmmo = s.weapons.current.ammo;
  s.events.on('postupdate', () => {
    const sc = window.__game.scene.getScene('GameScene');
    const en = sc.enemies[0]; const w = sc.weapons.current;
    if (w.ammo < window.__lastAmmo) window.__shots += window.__lastAmmo - w.ammo;
    window.__lastAmmo = w.ammo;
    if (en.hp < window.__lastHp) window.__hits += 1;
    window.__lastHp = en.hp;
  });
});
await wait(300);
const t = await page.evaluate(() => { const s = window.__game.scene.getScene('GameScene'); return { x: 640 + (s.enemies[0].x - s.cameraX), y: 470 }; });
await page.keyboard.press('KeyQ');
await page.mouse.move(t.x, t.y);
await wait(400);
await page.mouse.down();
for (let i = 0; i < 200; i++) { await wait(100); const sh = await page.evaluate(() => window.__shots); if (sh >= 10) break; }
await page.mouse.up();
await wait(400);
const r = await page.evaluate(() => ({ shots: window.__shots, hits: window.__hits }));
console.log(`stationary target, rifle: ${r.shots} shots, ${r.hits} hits`);
console.log('errors', errs.length ? errs : 'none');
await browser.close();
