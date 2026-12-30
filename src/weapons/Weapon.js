// Runtime state of one weapon: ammo, reload, cooldown and recoil.
// Pure logic (no Phaser) so it can be unit-tested in Node.
export default class Weapon {
  constructor(def, rng = Math.random) {
    this.def = def;
    this.rng = rng;
    this.ammo = def.magSize;
    this.reserve = def.reserve;
    this.nextFireAt = 0;
    this.reloadEndsAt = 0;
    this.reloading = false;
    this.kick = 0;
  }

  get name() { return this.def.name; }

  // Returns an array of shot descriptors, or null if the weapon cannot fire now.
  tryFire(now, aimSlope) {
    if (this.reloading || now < this.nextFireAt) return null;
    if (this.ammo <= 0) {
      // Dry fire: no shot, but nothing is consumed. Caller may auto-reload.
      this.nextFireAt = now + 200;
      return null;
    }
    this.ammo -= 1;
    this.nextFireAt = now + this.def.fireRateMs;
    this.kick += this.def.recoil;
    const shots = [];
    for (let i = 0; i < this.def.pellets; i++) {
      const jitter = (this.rng() * 2 - 1) * this.def.spread;
      shots.push({
        damage: this.def.damage,
        speed: this.def.projectileSpeed,
        range: this.def.range,
        slope: aimSlope + jitter + this.kick * 0.25 * (this.rng() * 2 - 1),
      });
    }
    return shots;
  }

  startReload(now) {
    if (this.reloading || this.ammo === this.def.magSize || this.reserve <= 0) return false;
    this.reloading = true;
    this.reloadEndsAt = now + this.def.reloadMs;
    return true;
  }

  update(now, dt) {
    this.kick = Math.max(0, this.kick - dt * 0.6);
    if (this.reloading && now >= this.reloadEndsAt) {
      const take = Math.min(this.def.magSize - this.ammo, this.reserve);
      this.ammo += take;
      this.reserve -= take;
      this.reloading = false;
    }
  }
}

// Holds all weapons, tracks unlocks and the current selection.
export class WeaponManager {
  constructor(rng = Math.random) {
    this.list = [];
    this.unlocked = new Set();
    this.index = 0;
    this.rng = rng;
    this.byId = {};
  }

  add(def) {
    const w = new Weapon(def, this.rng);
    this.list.push(w);
    this.byId[def.id] = w;
    if (def.unlockedByDefault) this.unlocked.add(def.id);
    return w;
  }

  unlock(id) { this.unlocked.add(id); }

  get current() { return this.list[this.index]; }

  // Cycles to the next unlocked weapon. Returns true if the weapon changed.
  switchNext(now) {
    const start = this.index;
    for (let i = 1; i <= this.list.length; i++) {
      const idx = (start + i) % this.list.length;
      if (this.unlocked.has(this.list[idx].def.id)) {
        if (idx === start) return false;
        this.index = idx;
        // Brief holster delay before the new weapon can fire.
        this.current.nextFireAt = Math.max(this.current.nextFireAt, now + 250);
        return true;
      }
    }
    return false;
  }
}
