import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await wait(150); } return false; };
const errs = [];
const page = await browser.newPage();
page.on('pageerror', (e) => errs.push(e.message));
await page.setViewport({ width: 1280, height: 720, hasTouch: true, isMobile: true });
await page.goto('http://localhost:4173/?debug', { waitUntil: 'networkidle0' });
await wait(1200);
const client = await page.createCDPSession();
const touch = (type, pts) => client.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, x, y]) => ({ id, x, y })) });
const st = () => page.evaluate(() => {
  const s = window.__game.scene.getScene('GameScene');
  return { x: Math.round(s.player.x), ammo: s.weapons.current.ammo, weapon: s.weapons.current.def.id, fire: s.input2.touch.mapper.isPressed('fire'), alt: s.player.altitude, grounded: s.player.grounded, active: s.input2.touch.mapper.active.size };
});

await page.evaluate(() => { window.__game.scene.getScene('MenuScene')._start('level1'); });
await wait(1200);
console.log('touch enabled:', await page.evaluate(() => !!window.__game.scene.getScene('GameScene').touch));

// Stick: left thumb moves left
await touch('touchStart', [[1, 150, 560]]);
await touch('touchMove', [[1, 70, 560]]);
const a = await st();
await until(async () => (await st()).x < a.x - 15);
const moved = await st();
console.log('stick left moved player:', a.x, '->', moved.x);

// Two thumbs: keep stick and press FIRE with the right thumb
await touch('touchStart', [[1, 70, 560], [2, 1130, 560]]);
await page.evaluate(() => { window.__game.scene.getScene('GameScene').weapons.switchNext(0); });
const b0 = await st();
await until(async () => (await st()).ammo < b0.ammo - 2);
const both = await st();
console.log('stick + fire together: x', b0.x, '->', both.x, '| ammo', b0.ammo, '->', both.ammo, '| fire held:', both.fire, '| active touches:', both.active);
await touch('touchEnd', []);
await wait(400);
const released = await st();
console.log('after all fingers up: fire held:', released.fire, '| active touches:', released.active);

// Jump tap
await page.evaluate(() => { window.__probe = 0; const s = window.__game.scene.getScene('GameScene'); s.events.on('postupdate', () => { window.__probe = Math.max(window.__probe, s.player.altitude); }); });
await touch('touchStart', [[3, 1000, 630]]);
await touch('touchEnd', []);
await until(async () => (await page.evaluate(() => window.__probe)) > 20);
console.log('jump tap peak altitude:', Math.round(await page.evaluate(() => window.__probe)));

// Portrait: game pauses and shows the rotate prompt
await page.setViewport({ width: 720, height: 1280, hasTouch: true, isMobile: true });
await wait(1500);
const portrait = await page.evaluate(() => {
  const s = window.__game.scene.getScene('GameScene');
  return { isPortrait: window.innerHeight > window.innerWidth, prompt: s.rotateText.visible };
});
const x0 = (await st()).x;
await touch('touchStart', [[4, 150, 560]]);
await touch('touchMove', [[4, 70, 560]]);
await wait(2000);
await touch('touchEnd', []);
console.log('portrait:', JSON.stringify(portrait), '| player x while in portrait:', x0, '->', (await st()).x);
await page.screenshot({ path: '/home/claude/browser-test/shots/touch_portrait.png' });
await page.setViewport({ width: 1280, height: 720, hasTouch: true, isMobile: true });
await wait(1500);
await page.screenshot({ path: '/home/claude/browser-test/shots/touch_landscape.png' });
console.log('errors', errs.length ? errs : 'none');
await browser.close();
