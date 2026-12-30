// Bullets travel along the x axis at a fixed depth lane.
// height = px above ground, slope = height change per px travelled.
// Pure logic so it can be unit-tested; rendering lives in Effects.js.
export default class ProjectileSystem {
  constructor() {
    this.items = [];
  }

  spawn(shot, origin, dir) {
    this.items.push({
      x: origin.x,
      depth: origin.depth,
      height: origin.height,
      dir,
      speed: shot.speed,
      slope: shot.slope,
      damage: shot.damage,
      traveled: 0,
      range: shot.range,
    });
  }

  // Advances all bullets. Returns the bullets that ended this frame,
  // each with an `endReason` of 'range' or 'ground', for impact effects.
  update(dt) {
    const ended = [];
    const keep = [];
    for (const b of this.items) {
      const step = b.speed * dt;
      b.x += b.dir * step;
      b.height += b.slope * step;
      b.traveled += step;
      if (b.height < 0) {
        b.endReason = 'ground';
        ended.push(b);
      } else if (b.traveled >= b.range) {
        b.endReason = 'range';
        ended.push(b);
      } else {
        keep.push(b);
      }
    }
    this.items = keep;
    return ended;
  }
}
