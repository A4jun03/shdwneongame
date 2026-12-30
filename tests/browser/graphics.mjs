import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true, defaultViewport: { width: 1280, height: 720 } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await wait(150); } return false; };
const errs = [];
const KEY = 'shadowshooter.graphics.v1';
const open = async (saved) => {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errs.push(e.message));
  if (saved) await page.evaluateOnNewDocument((k, v) => localStorage.setItem(k, v), KEY, saved);
  await page.goto('http://localhost:4173/?debug', { waitUntil: 'networkidle0' });
  await wait(1200);
  return page;
};

// 1. Menu: change quality to Low, turn particles off, check they are saved
let page = await open(null);
await page.mouse.click(790, 570); // "Change" button for Graphics
await wait(200);
await page.mouse.click(420, 615); // "Particles" toggle
await wait(200);
const saved1 = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY));
console.log('saved after menu clicks:', JSON.stringify(saved1));
await page.screenshot({ path: '/home/claude/browser-test/shots/menu_graphics.png' });
await page.close();

// 2. Game with Low and particles off: the effects reflect those settings
page = await open(JSON.stringify({ quality: 'low', particles: false, shadows: true, fullscreen: false }));
await page.evaluate(() => { window.__game.scene.getScene('MenuScene')._start('level1'); });
await wait(1200);
const low = await page.evaluate(() => { const s = window.__game.scene.getScene('GameScene'); return { sparkCount: s.effects.quality.sparkCount, particles: s.effects.particles, fog: s.quality.fog }; });
console.log('low + particles off:', JSON.stringify(low));
await page.close();

// 3. Auto: after measuring frame rate, the game picks a preset and shows it
page = await open(JSON.stringify({ quality: 'auto', particles: true, shadows: true, fullscreen: false }));
await page.evaluate(() => { window.__game.scene.getScene('MenuScene')._start('level3'); });
await wait(1200);
const decided = await until(async () => (await page.evaluate(() => window.__game.scene.getScene('GameScene').autoResult)) !== null, 90000);
const auto = await page.evaluate(() => { const s = window.__game.scene.getScene('GameScene'); return { autoResult: s.autoResult, samples: s.autoTimes.length, sparkCount: s.effects.quality.sparkCount, hud: s.weaponHud.text.split('\n').pop() }; });
console.log('auto decided:', decided, JSON.stringify(auto));
await page.screenshot({ path: '/home/claude/browser-test/shots/level3_auto.png' });
await page.close();

console.log('errors', errs.length ? errs : 'none');
await browser.close();
