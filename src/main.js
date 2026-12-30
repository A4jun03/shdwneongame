import Phaser from 'phaser';
import { GAME } from './config.js';
import MenuScene from './scenes/MenuScene.js';
import GameScene from './scenes/GameScene.js';

// Scale to the available window while keeping the 16:9 logical size.
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-root',
  backgroundColor: '#05060a',
  width: GAME.width,
  height: GAME.height,
  title: GAME.title,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  fps: { target: 60 },
  scene: [MenuScene, GameScene],
});

// Read-only hook for automated browser tests (only with ?debug in the URL).
if (new URLSearchParams(window.location.search).has('debug')) {
  window.__game = game;
}
