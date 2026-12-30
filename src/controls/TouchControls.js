import Phaser from 'phaser';
import { LAYOUT, TouchMapper } from './TouchMapper.js';

// True on devices with a touch screen. Mouse-only desktops keep the keyboard setup.
export function touchSupported() {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
}

// Draws the on-screen controls and feeds every Phaser pointer into the mapper.
export default class TouchControls {
  constructor(scene) {
    this.scene = scene;
    this.mapper = new TouchMapper(LAYOUT);
    scene.input.addPointer(3); // up to four simultaneous touches
    this.g = scene.add.graphics().setDepth(120);
    this.labels = {};
    for (const b of LAYOUT.buttons) {
      this.labels[b.name] = scene.add.text(b.x, b.y, LABELS[b.name], {
        fontFamily: 'system-ui, sans-serif', fontSize: '15px', color: '#e6edf5',
      }).setOrigin(0.5).setDepth(121);
    }
    this.onDown = (p) => this.mapper.down(p.id, p.x, p.y);
    this.onMove = (p) => { if (p.isDown) this.mapper.move(p.id, p.x, p.y); };
    this.onUp = (p) => this.mapper.up(p.id);
    scene.input.on('pointerdown', this.onDown);
    scene.input.on('pointermove', this.onMove);
    scene.input.on('pointerup', this.onUp);
    scene.input.on('pointerupoutside', this.onUp);
  }

  read() { return this.mapper.read(); }

  draw() {
    const g = this.g;
    g.clear();
    const s = LAYOUT.stick;
    g.fillStyle(0xffffff, 0.06);
    g.fillCircle(s.x, s.y, s.r);
    g.lineStyle(2, 0xffffff, 0.18);
    g.strokeCircle(s.x, s.y, s.r);
    g.fillStyle(0xffffff, this.mapper.stick.mag > 0 ? 0.35 : 0.2);
    g.fillCircle(this.mapper.knob.x, this.mapper.knob.y, 34);

    for (const b of LAYOUT.buttons) {
      const pressed = this.mapper.isPressed(b.name);
      g.fillStyle(b.name === 'fire' ? 0xc0392b : 0xffffff, pressed ? 0.45 : 0.14);
      g.fillCircle(b.x, b.y, b.r);
      g.lineStyle(2, 0xffffff, 0.25);
      g.strokeCircle(b.x, b.y, b.r);
    }
    if (this.mapper.aim) {
      g.lineStyle(1, 0xffffff, 0.35);
      g.strokeCircle(this.mapper.aim.x, this.mapper.aim.y, 14);
    }
  }

  setVisible(on) {
    this.g.setVisible(on);
    for (const t of Object.values(this.labels)) t.setVisible(on);
  }

  destroy() {
    this.scene.input.off('pointerdown', this.onDown);
    this.scene.input.off('pointermove', this.onMove);
    this.scene.input.off('pointerup', this.onUp);
    this.scene.input.off('pointerupoutside', this.onUp);
    this.g.destroy();
    for (const t of Object.values(this.labels)) t.destroy();
  }
}

const LABELS = { fire: 'FIRE', jump: 'JUMP', reload: 'RELOAD', switchWeapon: 'SWAP' };
