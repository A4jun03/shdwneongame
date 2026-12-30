import Phaser from 'phaser';
import { GAME } from '../config.js';
import { LEVELS, LEVEL_ORDER } from '../levels/index.js';
import { loadProgress, unlockedLevels } from '../systems/progress.js';
import { getAudio } from '../audio/AudioManager.js';
import { clampVolume } from '../audio/settings.js';
import { loadGraphics, saveGraphics, nextQuality } from '../graphics/settings.js';
import { loadControls, saveControls, nextSensitivity } from '../controls/controlSettings.js';

const cx = GAME.width / 2;
const STYLE = { fontFamily: 'system-ui, sans-serif', fontSize: '22px', color: '#e6edf5' };
const LABEL = { ...STYLE, color: '#9fb3c8' };

// Title screen: level select, volume, graphics and display settings.
export default class MenuScene extends Phaser.Scene {
  constructor() { super('MenuScene'); }

  create() {
    this.audio = getAudio();
    this.gfx = loadGraphics();
    const progress = loadProgress();
    const unlocked = unlockedLevels(progress);

    this.add.rectangle(cx, GAME.height / 2, GAME.width, GAME.height, 0x05060a);
    this.add.text(cx, 90, 'SHADOW SHOOTER', {
      fontFamily: 'system-ui, sans-serif', fontSize: '56px', color: '#e6edf5',
    }).setOrigin(0.5);
    this.add.text(cx, 150, 'AI EDITION', {
      fontFamily: 'system-ui, sans-serif', fontSize: '20px', color: '#9fb3c8',
    }).setOrigin(0.5);

    LEVEL_ORDER.forEach((id, i) => {
      const open = unlocked.includes(id);
      const done = progress.completed.includes(id);
      const label = `${i + 1}.  ${LEVELS[id].name}${done ? '   ✓' : ''}${open ? '' : '   (locked)'}`;
      const t = this.add.text(cx, 230 + i * 50, label, {
        fontFamily: 'system-ui, sans-serif', fontSize: '26px',
        color: open ? '#e6edf5' : '#4b5563',
      }).setOrigin(0.5);
      if (open) {
        t.setInteractive({ useHandCursor: true });
        t.on('pointerover', () => t.setColor('#ffd27a'));
        t.on('pointerout', () => t.setColor('#e6edf5'));
        t.on('pointerdown', () => this._start(id));
      }
    });

    this._volumeRow('Music', 'music', 480);
    this._volumeRow('Effects', 'sfx', 520);
    this._qualityRow(570);
    this._toggleRow(615);
    this._webcamRow(655);

    this.add.text(cx, 680, 'Click a level, or press ENTER to play the newest unlocked level', {
      fontFamily: 'system-ui, sans-serif', fontSize: '16px', color: '#6b7a8c',
    }).setOrigin(0.5);

    this.input.once('pointerdown', () => this.audio.unlock());
    this.input.keyboard.once('keydown', () => this.audio.unlock());
    this.input.keyboard.on('keydown-ENTER', () => this._start(unlocked[unlocked.length - 1]));
  }

  _start(levelId) {
    this.audio.uiClick();
    this.registry.set('levelId', levelId);
    this.scene.start('GameScene');
  }

  // A label, a value between - and + buttons, and clickable step controls.
  _volumeRow(label, key, y) {
    this.add.text(cx - 260, y, label, LABEL).setOrigin(0, 0.5);
    const value = this.add.text(cx, y, '', STYLE).setOrigin(0.5);
    const refresh = () => value.setText(`${Math.round(this.audio.settings[key] * 100)}%`);
    const step = (delta) => {
      this.audio.setVolumes({ ...this.audio.settings, [key]: clampVolume(this.audio.settings[key] + delta) });
      refresh();
      this.audio.uiClick();
    };
    this._button(cx - 90, y, '−', () => step(-0.1));
    this._button(cx + 90, y, '+', () => step(0.1));
    refresh();
  }

  _qualityRow(y) {
    this.add.text(cx - 260, y, 'Graphics', LABEL).setOrigin(0, 0.5);
    const value = this.add.text(cx, y, '', STYLE).setOrigin(0.5);
    const refresh = () => value.setText(this.gfx.quality.toUpperCase());
    this._button(cx + 150, y, 'Change', () => {
      this.gfx = { ...this.gfx, quality: nextQuality(this.gfx.quality) };
      saveGraphics(this.gfx);
      refresh();
      this.audio.uiClick();
    }, '#ffd27a');
    refresh();
  }

  // Particles, shadows and fullscreen as clickable on/off labels.
  _toggleRow(y) {
    const items = [
      { key: 'particles', label: 'Particles' },
      { key: 'shadows', label: 'Shadows' },
      { key: 'fullscreen', label: 'Fullscreen' },
    ];
    const texts = {};
    const refresh = () => {
      for (const it of items) texts[it.key].setText(`${it.label}: ${this.gfx[it.key] ? 'On' : 'Off'}`);
    };
    items.forEach((it, i) => {
      texts[it.key] = this.add.text(cx - 260 + i * 200, y, '', STYLE)
        .setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
      texts[it.key].on('pointerdown', () => {
        this.gfx = { ...this.gfx, [it.key]: !this.gfx[it.key] };
        saveGraphics(this.gfx);
        if (it.key === 'fullscreen') this._setFullscreen(this.gfx.fullscreen);
        refresh();
        this.audio.uiClick();
      });
    });
    refresh();
  }

  // Webcam hand control: on/off, preview, and sensitivity. Camera permission is asked when a level starts.
  _webcamRow(y) {
    this.controls = loadControls();
    const style = { fontFamily: 'system-ui, sans-serif', fontSize: '22px', color: '#e6edf5' };
    const texts = {};
    const refresh = () => {
      texts.webcam.setText(`Webcam: ${this.controls.webcam ? 'On' : 'Off'}`);
      texts.preview.setText(`Preview: ${this.controls.webcamPreview ? 'On' : 'Off'}`);
      texts.sens.setText(`Sensitivity: ${this.controls.sensitivity}×`);
    };
    const change = (patch) => {
      this.controls = { ...this.controls, ...patch };
      saveControls(this.controls);
      refresh();
      this.audio.uiClick();
    };
    texts.webcam = this.add.text(cx - 260, y, '', style).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
    texts.preview = this.add.text(cx - 20, y, '', style).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
    texts.sens = this.add.text(cx + 220, y, '', style).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
    texts.webcam.on('pointerdown', () => change({ webcam: !this.controls.webcam }));
    texts.preview.on('pointerdown', () => change({ webcamPreview: !this.controls.webcamPreview }));
    texts.sens.on('pointerdown', () => change({ sensitivity: nextSensitivity(this.controls.sensitivity) }));
    refresh();
  }

  _setFullscreen(on) {
    if (!this.scale.fullscreen.available) return;
    if (on) this.scale.startFullscreen();
    else if (this.scale.isFullscreen) this.scale.stopFullscreen();
  }

  _button(x, y, text, onClick, color = '#e6edf5') {
    const b = this.add.text(x, y, text, { ...STYLE, color }).setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    b.on('pointerover', () => b.setColor('#ffd27a'));
    b.on('pointerout', () => b.setColor(color));
    b.on('pointerdown', onClick);
    return b;
  }
}
