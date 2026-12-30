// Temporary procedural silhouette so movement and combat can be verified.
// This is NOT the final character art; it will be replaced by sprite sheets
// or skeletal animation in the character phase.
const ARM_LEN = 46;

export default class ShadowSoldier {
  constructor(scene, opts = {}) {
    this.shadows = opts.shadows ?? true;
    this.g = scene.add.graphics().setDepth(10);
    this.color = opts.color ?? 0x0b0c10;
    this.recoilVisual = 0;
  }

  // Where the rifle barrel ends, in screen space, for a given aim slope.
  muzzle(p, facing, slope) {
    const s = p.scale;
    const { legLen, torsoLen } = this._dims(s);
    const shoulderY = p.y - legLen - torsoLen;
    const startY = shoulderY + 14 * s - this.recoilVisual * 4;
    const dx = facing * ARM_LEN * s;
    return { x: p.x + dx, y: startY + slope * dx };
  }

  kick(amount) { this.recoilVisual = Math.min(1, this.recoilVisual + amount); }

  draw(p, state, facing, t, aimSlope) {
    this.recoilVisual = Math.max(0, this.recoilVisual - 0.08);
    const g = this.g;
    g.clear();
    const s = p.scale;
    const cx = p.x;
    const footY = p.groundY;
    const bob = state === 'run' ? Math.sin(t * 18) * 3 : state === 'walk' ? Math.sin(t * 10) * 1.5 : 0;
    const { legLen, torsoLen } = this._dims(s);
    const headR = 11 * s;

    // Ground contact shadow, shrinks when airborne.
    const lift = Math.max(0, footY - p.y);
    const shadowW = 34 * s * (1 - Math.min(0.6, lift / 260));
    if (this.shadows) {
      g.fillStyle(0x000000, 0.45);
      g.fillEllipse(cx, footY + 4, shadowW, 10 * s);
    }

    const bodyBottom = p.y;
    const hipY = bodyBottom - legLen;
    const shoulderY = hipY - torsoLen;
    const flip = facing;
    const stride = state === 'run' ? 10 : state === 'walk' ? 6 : 0;

    g.lineStyle(9 * s, this.color, 1);
    g.beginPath();
    g.moveTo(cx, hipY);
    g.lineTo(cx - stride * flip * s, bodyBottom + bob * 0.3);
    g.strokePath();
    g.beginPath();
    g.moveTo(cx, hipY);
    g.lineTo(cx + stride * flip * s, bodyBottom - bob * 0.3);
    g.strokePath();

    g.fillStyle(this.color, 1);
    g.fillRoundedRect(cx - 12 * s, shoulderY, 24 * s, torsoLen, 4 * s);
    g.fillCircle(cx, shoulderY - headR, headR);

    // Rifle follows the aim slope and recoils backward on fire.
    const m = this.muzzle(p, facing, aimSlope);
    const startX = cx;
    const startY = shoulderY + 14 * s - this.recoilVisual * 4;
    g.lineStyle(4 * s, this.color, 1);
    g.beginPath();
    g.moveTo(startX, startY);
    g.lineTo(m.x, m.y);
    g.strokePath();
  }

  _dims(s) {
    return { legLen: 46 * s, torsoLen: 52 * s };
  }

  destroy() { this.g.destroy(); }
}
