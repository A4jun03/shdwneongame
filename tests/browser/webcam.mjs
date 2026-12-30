import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
const args = [...chromium.args, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args, headless: true, defaultViewport: { width: 1280, height: 720 } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await wait(150); } return false; };
const errs = [];
const CK = 'shadowshooter.controls.v1';
const open = async ({ deny = false } = {}) => {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluateOnNewDocument((k, v) => localStorage.setItem(k, v), CK, JSON.stringify({ webcam: true, webcamPreview: true, sensitivity: 1 }));
  if (deny) await page.evaluateOnNewDocument(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('denied'), { name: 'NotAllowedError' }));
  });
  await page.goto('http://localhost:4173/?debug', { waitUntil: 'networkidle0' });
  await wait(1000);
  return page;
};
const hud = (page) => page.evaluate(() => window.__game.scene.getScene('GameScene').hud.text);
const cam = (page) => page.evaluate(() => { const s = window.__game.scene.getScene('GameScene'); return { status: s.webcamStatus, detail: s.webcamDetail, streamTracks: s.webcam?.stream?.getTracks().map(t => t.readyState) ?? null }; });

// 1. Permission granted, model missing: camera starts, the model step fails clearly, keyboard still works
let page = await open();
await page.evaluate(() => { window.__game.scene.getScene('MenuScene')._start('level1'); });
const failed = await until(async () => (await cam(page)).status === 'model_error', 60000);
const c1 = await cam(page);
console.log('camera path ended at:', c1.status, '| tracks:', JSON.stringify(c1.streamTracks), '| reached:', failed);
console.log('HUD mentions webcam status:', (await hud(page)).includes('hand model missing'));
await page.evaluate(() => { const s = window.__game.scene.getScene('GameScene'); s.player.x = 400; });
await wait(300);
await page.click('canvas');
await page.keyboard.down('KeyD'); await wait(1200); await page.keyboard.up('KeyD');
console.log('keyboard still moves player:', await page.evaluate(() => Math.round(window.__game.scene.getScene('GameScene').player.x) > 400));
await page.screenshot({ path: '/home/claude/browser-test/shots/webcam_model_missing.png' });

// 2. Synthetic hands through the real gesture path (labelled synthetic). Palm moved to the user's right.
await page.evaluate(() => {
  const s = window.__game.scene.getScene('GameScene');
  s.webcam.status = 'tracking';
  s.webcamStatus = 'tracking';
  s.calib = null;
  const palm = { x: 0.35, y: 0.5 };
  const lm = Array.from({ length: 21 }, () => ({ x: palm.x, y: palm.y, z: 0 }));
  lm[0] = { x: palm.x, y: palm.y + 0.1, z: 0 };
  lm[9] = { x: palm.x, y: palm.y, z: 0 };
  s.webcam.injectHands([{ landmarks: lm, score: 0.95 }]);
});
const x0 = await page.evaluate(() => window.__game.scene.getScene('GameScene').player.x);
await until(async () => (await page.evaluate(() => window.__game.scene.getScene('GameScene').player.x)) > x0 + 20);
console.log('synthetic palm to the right moved player:', x0, '->', Math.round(await page.evaluate(() => window.__game.scene.getScene('GameScene').player.x)));

// 3. Leaving the level stops the camera
await page.keyboard.press('Escape');
await wait(1500);
console.log('after leaving level, scene:', await page.evaluate(() => window.__game.scene.getScenes(true).map(s => s.scene.key)), '| preview element left:', await page.evaluate(() => !!document.getElementById('webcam-preview')));
await page.close();

// 4. Permission denied: a clear message, not a crash
page = await open({ deny: true });
await page.evaluate(() => { window.__game.scene.getScene('MenuScene')._start('level1'); });
await until(async () => (await cam(page)).status === 'denied', 30000);
console.log('denied path:', JSON.stringify(await cam(page)), '| HUD:', (await hud(page)).includes('permission denied'));
await page.close();

console.log('errors', errs.length ? errs : 'none');
await browser.close();
