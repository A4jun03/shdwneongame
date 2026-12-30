import Phaser from 'phaser';
import { PRESETS } from '../graphics/presets.js';

// Short-lived combat visuals: muzzle flash, tracers, shell casings, impact sparks.
// Each effect owns a Graphics object that is destroyed when it expires.
// TODO(perf): switch to pooled Graphics once HUD/enemies are in place.
export default class Effects {
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.items = [];
    this.quality = opts.quality ?? PRESETS.medium;
    this.particles = opts.particles ?? true;
  }

  setOptions(quality, particles) {
    this.quality = quality;
    this.particles = particles;
  }

  muzzleFlash(x, y, color = 0xffd27a, big = 1) {
    big *= this.quality.muzzleScale;
    const g = this.scene.add.graphics().setDepth(30);
    this.items.push({ g, life: 0.06, max: 0.06, kind: 'flash', x, y, color, big, update: (t) => {
      g.clear();
      const r = (14 + 10 * big) * (1 - t);
      g.fillStyle(color, 0.9);
      g.fillCircle(x, y, r);
      g.fillStyle(0xffffff, 0.8);
      g.fillCircle(x, y, r * 0.45);
    }});
  }

  tracer(fromX, fromY, toX, toY, color = 0xffe7a8, width = 2) {
    const g = this.scene.add.graphics().setDepth(25);
    this.items.push({ g, life: 0.09, max: 0.09, kind: 'tracer', update: (t) => {
      g.clear();
      g.lineStyle(width, color, t);
      g.lineBetween(fromX, fromY, toX, toY);
    }});
  }

  casing(x, y, facing) {
    if (!this.particles || !this.quality.casings) return;
    const g = this.scene.add.graphics().setDepth(26);
    let px = x, py = y;
    const vx = -facing * (60 + Math.random() * 40);
    let vy = -(120 + Math.random() * 60);
    const spin = Math.random() * 6;
    this.items.push({ g, life: 0.7, max: 0.7, kind: 'casing', update: (t, dt) => {
      vy += 900 * dt;
      px += vx * dt;
      py += vy * dt;
      g.clear();
      g.fillStyle(0xc9a54b, 1);
      g.fillRect(px - 2, py - 1, 4, 2);
    }});
  }

  impact(x, y, big = false) {
    if (!this.particles) return;
    const g = this.scene.add.graphics().setDepth(27);
    const count = big ? this.quality.sparkCount * 2 : this.quality.sparkCount;
    const sparks = Array.from({ length: count }, () => {
      const a = Math.random() * Math.PI * 2;
      const s = 80 + Math.random() * 160;
      return { vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60 };
    });
    let sx = x, sy = y;
    this.items.push({ g, life: 0.25, max: 0.25, kind: 'impact', update: (t, dt) => {
      g.clear();
      g.fillStyle(0xffe9b0, t);
      for (const s of sparks) {
        s.vy += 600 * dt;
        g.fillCircle(sx + s.vx * (0.25 - t), sy + s.vy * (0.25 - t), 1.8);
      }
    }});
  }

  update(dt) {
    const keep = [];
    for (const it of this.items) {
      it.life -= dt;
      const t = Math.max(0, it.life / it.max);
      if (it.life <= 0) {
        it.g.destroy();
      } else {
        it.update(t, dt);
        keep.push(it);
      }
    }
    this.items = keep;
  }
}
