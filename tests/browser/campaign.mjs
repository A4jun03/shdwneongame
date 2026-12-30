import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true, defaultViewport: { width: 1280, height: 720 } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const errs = [];
const KEY = 'shadowshooter.progress.v1';
const newPage = async (progress) => {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errs.push(e.message));
  if (progress) await page.evaluateOnNewDocument((k, p) => localStorage.setItem(k, p), KEY, progress);
  await page.goto('http://localhost:4173/?debug', { waitUntil: 'networkidle0' });
  await wait(1200);
  return page;
};
const active = (page) => page.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key));
const gs = (page, fn) => page.evaluate(fn);
const saved = (page) => page.evaluate((k) => localStorage.getItem(k), KEY);

// 1. Fresh save: menu is shown, level 1 is the only open level
let page = await newPage(null);
console.log('fresh start, active scenes:', JSON.stringify(await active(page)));
await page.screenshot({ path: '/home/claude/browser-test/shots/menu_fresh.png' });
await page.close();

// 2. Save with level 1 complete: ENTER on the menu starts level 2
page = await newPage(JSON.stringify({ completed: ['level1'] }));
await page.keyboard.press('Enter');
await wait(1200);
console.log('ENTER starts newest unlocked:', await gs(page, () => window.__game.scene.getScene('GameScene').levelId));
console.log('level 2 obstacles:', await gs(page, () => window.__game.scene.getScene('GameScene').level.obstacles.length));

// 3. Obstacle blocks the player: obstacle at x=700 (halfWidth 60, depth 0.4)
await page.click('canvas');
await gs(page, () => { const s = window.__game.scene.getScene('GameScene'); s.player.depth = 0.4; s.player.x = 500; s.player.hp = 100; s.events.on('postupdate', () => { s.player.hp = 100; }); });
await wait(300);
await page.keyboard.down('KeyD');
// Walk right until the player reaches the wall or 20 s pass (headless runs slower than real time).
for (let i = 0; i < 200; i++) { await wait(100); const x = await gs(page, () => window.__game.scene.getScene('GameScene').player.x); if (x >= 615) break; }
await wait(300);
await page.keyboard.up('KeyD');
const px = await gs(page, () => window.__game.scene.getScene('GameScene').player.x);
console.log(`player stopped at x=${Math.round(px)} (obstacle edge expected 618)`);
await page.screenshot({ path: '/home/claude/browser-test/shots/level2_obstacle.png' });

// 4. ESC returns to the menu
await page.keyboard.press('Escape');
await wait(800);
console.log('after ESC, active scenes:', JSON.stringify(await active(page)));

// 5. Complete level 1 from the menu by clicking it, then check progress is saved
await page.evaluate(() => { window.__game.registry.set('levelId', 'level1'); });
await page.evaluate(() => { const m = window.__game.scene.getScene('MenuScene'); m._start('level1'); });
await wait(1200);
await page.evaluate(() => {
  const s = window.__game.scene.getScene('GameScene');
  s.enemies.forEach((e) => e.takeDamage(999));
});
let done = false;
for (let i = 0; i < 100 && !done; i++) {
  await wait(150);
  done = await gs(page, () => window.__game.scene.getScene('GameScene').victory);
}
console.log('level 1 victory:', done, '| saved:', await saved(page));
await page.screenshot({ path: '/home/claude/browser-test/shots/level1_victory.png' });
const savedNow = await saved(page);
await page.close();

// 6. Reloading with the save shows level 2 unlocked and level 1 ticked
page = await newPage(savedNow);
await page.screenshot({ path: '/home/claude/browser-test/shots/menu_after_win.png' });
console.log('errors', errs.length ? errs : 'none');
await browser.close();
