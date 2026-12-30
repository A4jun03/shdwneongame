import Phaser from 'phaser';

// Input abstraction. Keyboard, mouse, touch and webcam gestures all feed one intent shape.
//
// One-shot actions (jump, reload, switch, pause, calibrate) are queued on the
// key-down event itself. Phaser's JustDown and key state are cleared on key-up,
// so a tap shorter than one frame would otherwise be lost.
const clamp1 = (v) => Math.max(-1, Math.min(1, v));

export default class InputController {
  constructor(scene, touch = null) {
    this.pointer = scene.input.activePointer;
    this.touch = touch;
    const k = scene.input.keyboard;
    this.keys = k.addKeys({
      left: 'A', right: 'D', forward: 'W', back: 'S',
      jump: 'SPACE', run: 'SHIFT', reload: 'R', switchWeapon: 'Q', pause: 'ESC', calibrate: 'C',
    });
    this.queued = { jump: false, reload: false, switchWeapon: false, pause: false, calibrate: false };
    k.on('keydown-SPACE', () => { this.queued.jump = true; });
    k.on('keydown-R', () => { this.queued.reload = true; });
    k.on('keydown-Q', () => { this.queued.switchWeapon = true; });
    k.on('keydown-ESC', () => { this.queued.pause = true; });
    k.on('keydown-C', () => { this.queued.calibrate = true; });
  }

  // w: the webcam gesture intent for this frame, or null when webcam control is off.
  read(w = null) {
    const d = (k) => k.isDown;
    const q = this.queued;
    const oneShot = { ...q };
    this.queued = { jump: false, reload: false, switchWeapon: false, pause: false, calibrate: false };
    const t = this.touch ? this.touch.read() : null;

    const kbX = (d(this.keys.right) ? 1 : 0) - (d(this.keys.left) ? 1 : 0);
    const kbDepth = (d(this.keys.forward) ? 1 : 0) - (d(this.keys.back) ? 1 : 0);

    // Aim priority: webcam finger pointing, then touch aim zone, then the mouse.
    // With webcam tracking on and no pointing finger, aim stays straight ahead.
    let aimVec = null;
    if (w && w.tracking) aimVec = w.aim ?? (t?.aim ? null : { ax: 0, ay: 0 });
    const touchAim = t && t.aim ? t.aim : null;

    return {
      moveX: clamp1(kbX + (t ? t.stickX : 0) + (w ? w.moveX : 0)),
      moveDepth: clamp1(kbDepth + (t ? t.moveDepth : 0) + (w ? w.moveDepth : 0)),
      run: d(this.keys.run) || (t ? t.stickRun : false),
      jump: oneShot.jump || (t ? t.jump : false) || (w ? w.jump : false),
      reload: oneShot.reload || (t ? t.reload : false) || (w ? w.reload : false),
      switchWeapon: oneShot.switchWeapon || (t ? t.switchWeapon : false),
      pause: oneShot.pause,
      calibrate: oneShot.calibrate,
      fire: this.pointer.leftButtonDown() || (t ? t.fire : false) || (w ? w.fire : false),
      aimVec,
      aimX: touchAim ? touchAim.x : this.pointer.x,
      aimY: touchAim ? touchAim.y : this.pointer.y,
    };
  }
}
