import Phaser from 'phaser';
import { GAME, PHYSICS } from '../config.js';
import InputController from '../controls/InputController.js';
import Player from '../characters/Player.js';
import ShadowSoldier from '../characters/ShadowSoldier.js';
import { project } from '../systems/projection.js';
import Effects from '../systems/Effects.js';
import { bulletHitsEnemy, bulletHitsPlayer } from '../systems/collision.js';
import { WEAPON_DEFS } from '../weapons/weaponDefs.js';
import { WeaponManager } from '../weapons/Weapon.js';
import ProjectileSystem from '../weapons/ProjectileSystem.js';
import Enemy from '../enemies/Enemy.js';
import Boss, { BOSS } from '../enemies/Boss.js';
import { LEVELS } from '../levels/index.js';
import { resolvePlayerX, bulletBlocked } from '../systems/obstacles.js';
import { markComplete } from '../systems/progress.js';
import { getAudio } from '../audio/AudioManager.js';
import { PRESETS, decideAutoQuality } from '../graphics/presets.js';
import { loadGraphics } from '../graphics/settings.js';
import TouchControls, { touchSupported } from '../controls/TouchControls.js';
import WebcamTracker from '../ai/WebcamTracker.js';
import { GestureProcessor, GESTURE } from '../ai/gestures.js';
import { loadControls } from '../controls/controlSettings.js';

// Portrait is judged from the real window shape. Phaser's screen-orientation
// value can disagree with it (for example in mobile emulation).
function isPortraitWindow() {
  return window.innerHeight > window.innerWidth;
}

const MAX_AIM_SLOPE = 0.8;
const WEBCAM_AIM_REACH = 420;   // px from the muzzle that a full finger point aims
const DEATH_FADE = 0.6;
const MAX_FRAME_DT = 0.05;   // ignore stalls longer than 50 ms
const FIXED_STEP = 1 / 120;  // simulation step; keeps physics and hits stable at low fps
const BOSS_BAR_WIDTH = 560;
// Maps enemy AI states to the silhouette's pose.
const ENEMY_POSE = {
  patrol: 'walk', alert: 'idle', approach: 'walk', attack: 'idle', retreat: 'walk',
  intro: 'idle', fight: 'idle', transition: 'idle', dead: 'idle',
};

// Phase 2–8 slice: street, depth lanes, movement, weapons, enemies, boss, hit detection.
export default class GameScene extends Phaser.Scene {
  constructor() { super('GameScene'); }

  create() {
    this.world = { minX: 40, maxX: 3960 };
    this.clock = 0;
    this.gameOver = false;       // true when the run has ended (death or victory)
    this.prevFire = false;
    this.aimSlope = 0;
    this.restartQueued = false;

    // Level choice persists across restarts via the registry.
    const levelId = this.registry.get('levelId') ?? 'level1';
    this.level = LEVELS[levelId] ?? LEVELS.level1;
    this.levelId = levelId;
    this.victory = false;

    // Touch controls appear on touch devices. Landscape is the play orientation.
    this.touch = touchSupported() ? new TouchControls(this) : null;
    this.input2 = new InputController(this, this.touch);

    // Webcam hand control (optional). Camera permission is asked when the level starts.
    this.controls = loadControls();
    this.webcam = this.controls.webcam
      ? new WebcamTracker((status, detail) => this._onWebcamStatus(status, detail), { preview: this.controls.webcamPreview })
      : null;
    this.gesture = new GestureProcessor({ range: GESTURE.range / this.controls.sensitivity });
    this.calib = null;
    this.webcamStatus = this.webcam ? 'off' : null;
    this.webcamDetail = '';
    this.handVisible = false;
    if (this.webcam) {
      this.webcam.start();
      this.events.once('shutdown', () => this.webcam.stop());
    }
    if (this.touch) {
      this.rotateGfx = this.add.graphics().setDepth(290);
      this.rotateText = this.add.text(GAME.width / 2, GAME.height / 2,
        'Rotate your device to landscape to play', {
          fontFamily: 'system-ui, sans-serif', fontSize: '28px', color: '#e6edf5', align: 'center',
        }).setOrigin(0.5).setDepth(291);
      // Best effort: lock to landscape where the browser allows it. Often needs fullscreen.
      try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch { /* not supported */ }
    }

    // Audio: create the context now if allowed, and resume it on the first player input.
    this.audio = getAudio();
    this.audio.unlock();
    this.input.once('pointerdown', () => this.audio.unlock());
    this.input.keyboard.once('keydown', () => this.audio.unlock());
    this.audio.startAmbience();
    this.wasGrounded = true;
    this.stepDist = 0;
    this.wasReloading = false;
    this.bossMusicOn = false;
    this.events.once('shutdown', () => {
      this.audio.stopAmbience();
      this.audio.stopBossMusic();
    });
    // Queue ENTER on key-down so a quick tap is not lost (see InputController).
    this.input.keyboard.on('keydown-ENTER', () => { this.restartQueued = true; });

    // Graphics: Auto starts at medium and switches once frame rate has been measured.
    this.gfx = loadGraphics();
    this.autoSampling = this.gfx.quality === 'auto';
    this.autoResult = null;
    this.autoTimes = [];
    this.lastWallMs = null;
    this.quality = PRESETS[this.autoSampling ? 'medium' : this.gfx.quality];

    this.player = new Player(400, 0.5);
    this.soldier = new ShadowSoldier(this, { shadows: this.gfx.shadows });
    this.effects = new Effects(this, { quality: this.quality, particles: this.gfx.particles });
    this.projectiles = new ProjectileSystem();      // player bullets
    this.enemyProjectiles = new ProjectileSystem(); // enemy bullets

    this.weapons = new WeaponManager();
    for (const def of Object.values(WEAPON_DEFS)) this.weapons.add(def);

    this.enemies = this.level.spawns.map((s, i) => (
      s.type === 'boss' ? new Boss(i, s.x, s.depth) : new Enemy(i, s.type, s.x, s.depth)
    ));
    this.enemyViews = new Map();
    for (const e of this.enemies) {
      const color = e.typeId === 'boss' ? 0x3d1313 : 0x4a1a1a;
      this.enemyViews.set(e.id, new ShadowSoldier(this, { color, shadows: this.gfx.shadows }));
    }

    this.cameraX = this.player.x;
    this.bg = this.add.graphics().setDepth(0);
    this.drawBackdrop(this.level.theme);
    this.obstacleGfx = this.add.graphics().setDepth(9);
    if (this.level.theme.fog && this.quality.fog) {
      this.add.rectangle(GAME.width / 2, GAME.height / 2, GAME.width, GAME.height, 0x9fb8a8, this.level.theme.fog).setDepth(40);
    }
    this.shotGfx = this.add.graphics().setDepth(24);
    this.barGfx = this.add.graphics().setDepth(22);

    this.hud = this.add.text(16, 12, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '14px', color: '#9fb3c8',
    }).setDepth(100);
    this.weaponHud = this.add.text(GAME.width - 16, 12, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '16px', color: '#e6edf5', align: 'right',
    }).setOrigin(1, 0).setDepth(100);
    this.centerText = this.add.text(GAME.width / 2, GAME.height / 2, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '36px', color: '#e6edf5', align: 'center',
    }).setOrigin(0.5).setDepth(200);
    this.bossBarBg = this.add.graphics().setDepth(150);
    this.bossBarFill = this.add.graphics().setDepth(151);
    this.bossName = this.add.text(GAME.width / 2, 40, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '16px', color: '#e6edf5', letterSpacing: 3,
    }).setOrigin(0.5, 0).setDepth(151);
    this.banner = this.add.text(GAME.width / 2, GAME.height * 0.35, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '44px', color: '#e6edf5', align: 'center',
    }).setOrigin(0.5).setDepth(160).setAlpha(0);
  }

  drawBackdrop(theme) {
    const g = this.bg;
    g.clear();
    const [r, gr, b] = theme.sky;
    for (let i = 0; i < 12; i++) {
      g.fillStyle(Phaser.Display.Color.GetColor(r + i, gr + i, b + i * 2), 1);
      g.fillRect(0, i * 60, GAME.width, 60);
    }
    const top = PHYSICS.groundY - PHYSICS.depthGroundSpread;
    g.fillStyle(theme.ground, 1);
    g.fillRect(0, top, GAME.width, GAME.height - top);
    g.lineStyle(1, 0x1f2633, 0.9);
    for (let i = 0; i <= 4; i++) {
      const y = top + (PHYSICS.depthGroundSpread * i) / 4;
      g.lineBetween(0, y, GAME.width, y);
    }
    if (theme.ceiling) {
      g.fillStyle(theme.ceiling, 1);
      g.fillRect(0, 0, GAME.width, 70);
      g.lineStyle(3, 0x2a2630, 1);
      g.lineBetween(0, 70, GAME.width, 70);
    }
  }

  update(time, delta) {
    const frameDt = Math.min(delta, MAX_FRAME_DT * 1000) / 1000;
    this.clock += frameDt;
    if (this.autoSampling) this._sampleAuto();
    const weapon = this.weapons.current;

    // Touch play pauses in portrait until the device is rotated.
    if (this.touch && isPortraitWindow()) {
      this._showRotatePrompt(true);
      this._drawHud(weapon);
      return;
    }
    this._showRotatePrompt(false);

    if (this.gameOver) {
      if (this.restartQueued) {
        this.restartQueued = false;
        if (this.victory) this.scene.start('MenuScene');
        else this.scene.restart();
        return;
      }
      this._drawHud(weapon);
      return;
    }
    if (this.player.dead) {
      this._endRun(`YOU DIED\nPress ENTER to restart`);
      this._drawHud(weapon);
      return;
    }

    // Webcam gestures for this frame, then calibration if one is running.
    let w = null;
    const nowMs = performance.now();
    const hands = this.webcam ? this.webcam.hands() : [];
    if (this.webcam && this.webcam.status === 'tracking') {
      this.handVisible = hands.some((h) => h.score >= GESTURE.minScore);
      w = this.gesture.update(hands, nowMs);
      this._calibrationStep(hands, nowMs);
    }
    const intent = this.input2.read(w);
    if (intent.calibrate && this.webcam) this.calib = { start: nowMs, palms: [] };
    if (intent.pause) {
      this.scene.start('MenuScene');
      return;
    }

    // Run the simulation in fixed sub-steps so physics and hit detection do
    // not depend on the frame rate. One-shot actions apply on the first step only.
    const steps = Math.max(1, Math.ceil(frameDt / FIXED_STEP));
    const stepDt = frameDt / steps;
    for (let i = 0; i < steps; i++) {
      const stepIntent = i === 0
        ? intent
        : { ...intent, jump: false, reload: false, switchWeapon: false, pause: false };
      this._simulate(stepDt, stepIntent, this.clock * 1000);
      if (this.gameOver) break;
    }

    this._render(frameDt);
    if (this.touch) this.touch.draw();
    this._drawHud(this.weapons.current);
  }

  _simulate(dt, intent, now) {
    if (intent.switchWeapon) this.weapons.switchNext(now);
    if (intent.reload) this.weapons.current.startReload(now);
    const weapon = this.weapons.current;

    const prevX = this.player.x;
    this.player.update(intent, dt, this.world);
    this._updatePlayerSound(dt);
    const allowedX = resolvePlayerX(prevX, this.player.x, this.player, this.level.obstacles);
    if (allowedX !== this.player.x) {
      this.player.x = allowedX;
      this.player.vx = 0;
    }

    // Aim: mouse position relative to the muzzle. Facing follows the aim side.
    const p = project(this.player.x, this.player.depth, this.player.altitude, this.cameraX);
    const m0 = this.soldier.muzzle(p, this.player.facing, 0);
    // Webcam aim is a direction from the muzzle; mouse and touch give a screen point.
    const aimX = intent.aimVec ? m0.x + intent.aimVec.ax * WEBCAM_AIM_REACH : intent.aimX;
    const aimY = intent.aimVec ? m0.y + intent.aimVec.ay * WEBCAM_AIM_REACH : intent.aimY;
    const dxAim = aimX - m0.x;
    if (Math.abs(dxAim) > 8) this.player.facing = dxAim > 0 ? 1 : -1;
    const aimDx = Math.max(60, Math.abs(aimX - m0.x));
    this.aimSlope = Phaser.Math.Clamp((aimY - m0.y) / aimDx, -MAX_AIM_SLOPE, MAX_AIM_SLOPE);

    // Automatic weapons fire while held; semi-automatic ones fire once per click.
    const firePressed = intent.fire && !this.prevFire;
    this.prevFire = intent.fire;
    const wantsFire = weapon.def.auto ? intent.fire : firePressed;
    if (wantsFire) {
      const shots = weapon.tryFire(now, this.aimSlope);
      if (shots) this._fire(weapon, shots, p, this.aimSlope);
      else if (weapon.ammo === 0) weapon.startReload(now);
    }
    weapon.update(now, dt);
    if (!this.wasReloading && weapon.reloading) this.audio.reload(0);
    this.wasReloading = weapon.reloading;

    this.cameraX += (this.player.x - this.cameraX) * Math.min(1, 6 * dt);

    for (const e of this.enemies) {
      for (const s of e.update(dt, this.player)) {
        this.enemyProjectiles.spawn(s, { x: s.x, depth: s.depth, height: s.height }, s.dir);
        this.audio.enemyShot(this._panWorld(s.x));
      }
    }
    this._updateEnemySound();

    for (const b of [...this.projectiles.update(dt), ...this.enemyProjectiles.update(dt)]) {
      const at = project(b.x, b.depth, Math.max(0, b.height), this.cameraX);
      this.effects.impact(at.x, at.y, b.damage >= 50);
    }
    this._resolveHits();
    this._pruneEnemies();
    if (this.enemies.length === 0) this._win();
  }

  _render(frameDt) {
    const ps = project(this.player.x, this.player.depth, this.player.altitude, this.cameraX);
    this.soldier.draw(ps, this.player.state, this.player.facing, this.clock, this.aimSlope);
    this._drawObstacles();
    this._drawEnemies();
    this._drawBossUi();
    this._drawBullets(frameDt);
    this.effects.update(frameDt);
  }

  _fire(weapon, shots, p, aimSlope) {
    const m = this.soldier.muzzle(p, this.player.facing, aimSlope);
    const origin = {
      x: this.player.x + (m.x - p.x) / p.scale,
      depth: this.player.depth,
      height: p.groundY - m.y,
    };
    for (const shot of shots) this.projectiles.spawn(shot, origin, this.player.facing);
    this.audio.shot(weapon.def.id, this._pan(p.x));

    const big = weapon.def.pellets > 1 ? 1.6 : 1;
    this.effects.muzzleFlash(m.x, m.y, weapon.def.color, big);
    this.effects.casing(p.x, p.groundY - 60, this.player.facing);
    this.soldier.kick(Math.min(1, weapon.kick * 4));
    this.cameras.main.shake(40, (0.0015 + weapon.def.recoil * 0.01) * this.quality.shake);
  }

  _resolveHits() {
    for (const b of this.projectiles.items) {
      if (bulletBlocked(b, this.level.obstacles)) { b.hit = true; continue; }
      const target = this.enemies.find((e) => bulletHitsEnemy(b, e));
      if (!target) continue;
      target.takeDamage(b.damage);
      const at = project(b.x, b.depth, b.height, this.cameraX);
      this.effects.impact(at.x, at.y, b.damage >= 50);
      this.audio.impact(this._pan(at.x));
      b.hit = true;
    }
    this.projectiles.items = this.projectiles.items.filter((b) => !b.hit);

    for (const b of this.enemyProjectiles.items) {
      if (bulletBlocked(b, this.level.obstacles)) { b.hit = true; continue; }
      if (!bulletHitsPlayer(b, this.player)) continue;
      this.player.takeDamage(b.damage);
      this.audio.playerHit();
      this.cameras.main.flash(120, 90, 0, 0);
      const at = project(b.x, b.depth, b.height, this.cameraX);
      this.effects.impact(at.x, at.y, false);
      b.hit = true;
    }
    this.enemyProjectiles.items = this.enemyProjectiles.items.filter((b) => !b.hit);
  }

  _drawObstacles() {
    const g = this.obstacleGfx;
    g.clear();
    for (const ob of this.level.obstacles) {
      const p = project(ob.x, ob.depth, 0, this.cameraX);
      const w = ob.halfWidth * 2 * p.scale;
      const h = ob.height * p.scale;
      g.fillStyle(0x07080b, 1);
      g.fillRect(p.x - w / 2, p.groundY - h, w, h);
      g.lineStyle(1, 0x1f2633, 0.8);
      g.strokeRect(p.x - w / 2, p.groundY - h, w, h);
    }
  }

  _drawBullets(frameDt) {
    const g = this.shotGfx;
    g.clear();
    const systems = [[this.projectiles, 0xffe7a8], [this.enemyProjectiles, 0xff5a5a]];
    for (const [sys, color] of systems) {
      for (const b of sys.items) {
        const cur = project(b.x, b.depth, b.height, this.cameraX);
        const prev = project(b.x - b.dir * b.speed * frameDt, b.depth,
          b.height - b.slope * b.speed * frameDt, this.cameraX);
        g.lineStyle(2, color, 0.85 * this.quality.tracerAlpha);
        g.lineBetween(prev.x, prev.y, cur.x, cur.y);
      }
    }
  }

  _pruneEnemies() {
    this.enemies = this.enemies.filter((e) => {
      if (e.dead && e.deathTimer <= 0) {
        this.enemyViews.get(e.id)?.destroy();
        this.enemyViews.delete(e.id);
        return false;
      }
      return true;
    });
  }

  _drawEnemies() {
    const g = this.barGfx;
    g.clear();
    for (const e of this.enemies) {
      const view = this.enemyViews.get(e.id);
      const isBoss = e.typeId === 'boss';
      const base = project(e.x, e.depth, 0, this.cameraX);
      const p = isBoss ? { ...base, scale: base.scale * BOSS.scale } : base;

      // Fade out on death; pulse while a boss charges its sweep.
      let alpha = 1;
      if (e.dead) alpha = Math.max(0, e.deathTimer / DEATH_FADE);
      else if (isBoss && e.charging) alpha = 0.55 + 0.45 * Math.abs(Math.sin(this.clock * 18));
      view.g.setAlpha(alpha);
      view.draw(p, ENEMY_POSE[e.state], e.facing, this.clock, 0);

      // Regular enemies get a small health bar; bosses use the top bar instead.
      if (!isBoss && !e.dead && e.hp < e.maxHp) {
        const w = 44 * p.scale;
        const x = p.x - w / 2;
        const y = p.y - 122 * p.scale;
        g.fillStyle(0x000000, 0.6);
        g.fillRect(x, y, w, 4);
        g.fillStyle(0xc0392b, 0.9);
        g.fillRect(x, y, w * (e.hp / e.maxHp), 4);
      }
    }
  }

  _drawBossUi() {
    const boss = this.enemies.find((e) => e.typeId === 'boss' && !e.dead);
    this.bossBarBg.clear();
    this.bossBarFill.clear();
    if (!boss) {
      this.bossName.setText('');
      this.banner.setAlpha(0);
      return;
    }
    const x = GAME.width / 2 - BOSS_BAR_WIDTH / 2;
    this.bossName.setText(boss.name);
    this.bossBarBg.fillStyle(0x000000, 0.6);
    this.bossBarBg.fillRect(x, 60, BOSS_BAR_WIDTH, 10);
    this.bossBarFill.fillStyle(0xc0392b, 0.95);
    this.bossBarFill.fillRect(x, 60, BOSS_BAR_WIDTH * (boss.hp / boss.maxHp), 10);

    // Intro banner: shown while the boss is entering, then fades.
    if (boss.state === 'intro') {
      this.banner.setText(`${boss.name}\n${this.level.name}`).setAlpha(1);
    } else if (this.banner.alpha > 0) {
      this.banner.setAlpha(Math.max(0, this.banner.alpha - 0.02));
    }
  }

  // Stereo position from a screen x: far left is -1, far right is +1.
  _pan(screenX) {
    return Math.max(-1, Math.min(1, (screenX - GAME.width / 2) / (GAME.width / 2)));
  }

  _panWorld(worldX) {
    return this._pan(project(worldX, this.player.depth, 0, this.cameraX).x);
  }

  // Jump, landing and footsteps, driven by the player's state changes.
  _updatePlayerSound(dt) {
    if (this.wasGrounded && !this.player.grounded) this.audio.jump(0);
    if (!this.wasGrounded && this.player.grounded) this.audio.land(0);
    this.wasGrounded = this.player.grounded;
    if (this.player.grounded) {
      this.stepDist += Math.abs(this.player.vx) * dt;
      if (this.stepDist > 70) {
        this.stepDist = 0;
        this.audio.step(0);
      }
    }
  }

  // Death sounds once per enemy, and the boss drone while the boss is alive.
  _updateEnemySound() {
    for (const e of this.enemies) {
      if (e.dead && !e.deathSounded) {
        e.deathSounded = true;
        this.audio.enemyDeath(this._panWorld(e.x));
      }
    }
    const boss = this.enemies.find((e) => e.typeId === 'boss');
    const bossAlive = !!boss && !boss.dead;
    if (bossAlive && !this.bossMusicOn) {
      this.audio.startBossMusic();
      this.bossMusicOn = true;
    } else if (!bossAlive && this.bossMusicOn) {
      this.audio.stopBossMusic();
      this.bossMusicOn = false;
    }
  }

  // Auto: time the gaps between real updates (wall clock), then pick a preset once enough is measured.
  _sampleAuto() {
    const now = performance.now();
    if (this.lastWallMs !== null) this.autoTimes.push(now - this.lastWallMs);
    this.lastWallMs = now;
    const choice = decideAutoQuality(this.autoTimes);
    if (choice) {
      this.autoSampling = false;
      this.autoResult = choice;
      this.quality = PRESETS[choice];
      this.effects.setOptions(this.quality, this.gfx.particles);
    }
  }

  // Calibration: the neutral point is the average palm position over about a second.
  _calibrationStep(hands, nowMs) {
    if (!this.calib) return;
    const hand = hands.find((h) => h.score >= GESTURE.minScore);
    if (hand) this.calib.palms.push({ x: hand.landmarks[9].x, y: hand.landmarks[9].y });
    if (nowMs - this.calib.start >= 1000) {
      if (this.calib.palms.length >= 10) this.gesture.calibrate(this.calib.palms);
      this.calib = null;
    }
  }

  _onWebcamStatus(status, detail) {
    this.webcamStatus = status;
    this.webcamDetail = detail;
    if (status === 'tracking') this.calib = { start: performance.now(), palms: [] };
  }

  _showRotatePrompt(on) {
    if (!this.rotateGfx) return;
    this.rotateGfx.setVisible(on);
    this.rotateText.setVisible(on);
    if (on) {
      this.rotateGfx.clear();
      this.rotateGfx.fillStyle(0x05060a, 0.92);
      this.rotateGfx.fillRect(0, 0, GAME.width, GAME.height);
    }
    this.touch?.setVisible(!on);
  }

  _webcamLabel() {
    const names = {
      off: 'off',
      camera: 'asking for camera…',
      model: 'loading hand model…',
      denied: 'camera permission denied · keyboard or touch still work',
      unsupported: 'not supported here · keyboard or touch still work',
      camera_error: 'camera error · keyboard or touch still work',
      model_error: 'hand model missing (see README) · keyboard or touch still work',
    };
    if (this.webcamStatus !== 'tracking') return names[this.webcamStatus] ?? this.webcamStatus;
    if (this.calib) return 'tracking · calibrating, hold your palm still in the middle';
    return `tracking · hand ${this.handVisible ? 'seen' : 'not seen'} · press C to recalibrate`;
  }

  _endRun(message) {
    if (this.gameOver) return;
    this.gameOver = true;
    this.centerText.setText(message);
  }

  _win() {
    if (this.gameOver) return;
    this.victory = true;
    markComplete(this.levelId);
    this._endRun('LEVEL COMPLETE\nPress ENTER for the level menu');
  }

  _drawHud(weapon) {
    const status = weapon.reloading ? 'RELOADING…' : weapon.ammo === 0 ? 'EMPTY – press R' : '';
    this.weaponHud.setText(
      `${weapon.name}\n${weapon.ammo} / ${weapon.reserve}   ${status}\n` +
      `${this.level.name} · Enemies left: ${this.enemies.filter((e) => !e.dead).length}\n` +
      `Graphics: ${this.gfx.quality === 'auto' ? `auto (${this.autoResult ?? 'measuring'})` : this.gfx.quality}`,
    );
    const controls = this.touch
      ? 'Left stick move · FIRE/JUMP/RELOAD/SWAP on the right · drag to aim'
      : 'A/D move · W/S depth · SPACE jump · SHIFT run · Mouse aim+fire · R reload · Q switch · ESC: menu';
    const cam = this.webcam ? `\nWebcam: ${this._webcamLabel()}` : '';
    this.hud.setText(
      `HP ${this.player.hp}/${this.player.maxHp}   state: ${this.player.state}   ` +
      `depth: ${this.player.depth.toFixed(2)}   ${controls}${cam}`,
    );
  }
}
