import assert from 'node:assert/strict';
import Weapon, { WeaponManager } from '../src/weapons/Weapon.js';
import ProjectileSystem from '../src/weapons/ProjectileSystem.js';
import { WEAPON_DEFS } from '../src/weapons/weaponDefs.js';

const zeroRng = () => 0.5; // jitter = 0 for deterministic shots

// Fire rate gating
{
  const w = new Weapon(WEAPON_DEFS.pistol, zeroRng);
  assert.ok(w.tryFire(0, 0), 'first shot fires');
  assert.equal(w.tryFire(100, 0), null, 'blocked inside fire-rate window');
  assert.ok(w.tryFire(300, 0), 'fires after fire-rate window');
}

// Ammo consumption and dry fire never goes negative
{
  const w = new Weapon({ ...WEAPON_DEFS.pistol, magSize: 2, fireRateMs: 1 }, zeroRng);
  assert.ok(w.tryFire(0, 0)); assert.ok(w.tryFire(10, 0));
  assert.equal(w.ammo, 0);
  assert.equal(w.tryFire(20, 0), null, 'dry fire returns null');
  assert.equal(w.ammo, 0, 'dry fire does not consume');
}

// Reload: blocks firing, then fills magazine from reserve
{
  const w = new Weapon({ ...WEAPON_DEFS.rifle, magSize: 10, reserve: 15, fireRateMs: 1 }, zeroRng);
  w.tryFire(0, 0);
  assert.ok(w.startReload(0));
  assert.equal(w.tryFire(1, 0), null, 'cannot fire while reloading');
  w.update(WEAPON_DEFS.rifle.reloadMs + 1, 0.016);
  assert.equal(w.ammo, 10, 'magazine refilled');
  assert.equal(w.reserve, 14, "reserve reduced by the 1 round loaded (one shot was fired first)");
}

// Reload with partial reserve does not overfill
{
  const w = new Weapon({ ...WEAPON_DEFS.pistol, magSize: 12, reserve: 3, fireRateMs: 1 }, zeroRng);
  w.ammo = 2; w.startReload(0); w.update(99999, 0.1);
  assert.equal(w.ammo, 5); assert.equal(w.reserve, 0);
}

// Shotgun produces multiple pellets
{
  const w = new Weapon(WEAPON_DEFS.shotgun, zeroRng);
  const shots = w.tryFire(0, 0);
  assert.equal(shots.length, WEAPON_DEFS.shotgun.pellets);
}

// Spread stays within bounds
{
  const rng = () => 0; // extreme negative jitter
  const w = new Weapon(WEAPON_DEFS.shotgun, rng);
  const shots = w.tryFire(0, 0);
  for (const s of shots) assert.ok(Math.abs(s.slope) <= WEAPON_DEFS.shotgun.spread + w.kick * 0.25 + 1e-9);
}

// Recoil increases on fire and decays over time
{
  const w = new Weapon(WEAPON_DEFS.sniper, zeroRng);
  w.tryFire(0, 0);
  const k0 = w.kick;
  assert.ok(k0 > 0);
  w.update(0, 1);
  assert.equal(w.kick, 0, 'recoil decays to zero');
}

// Weapon switching skips locked weapons and wraps
{
  const m = new WeaponManager(zeroRng);
  for (const d of Object.values(WEAPON_DEFS)) m.add(d);
  assert.equal(m.current.def.id, 'pistol');
  m.switchNext(0);
  assert.equal(m.current.def.id, 'rifle');
  m.switchNext(0); // shotgun and sniper locked: wrap to pistol
  assert.equal(m.current.def.id, 'pistol');
  m.unlock('sniper');
  m.switchNext(0);
  assert.equal(m.current.def.id, 'rifle');
  m.switchNext(0);
  assert.equal(m.current.def.id, 'sniper', 'unlocked weapon is selectable');
}

// Projectiles: range expiry
{
  const ps = new ProjectileSystem();
  ps.spawn({ damage: 1, speed: 1000, range: 100, slope: 0 }, { x: 0, depth: 0.5, height: 50 }, 1);
  assert.equal(ps.update(0.05).length, 0, 'still in range');
  const ended = ps.update(0.1);
  assert.equal(ended.length, 1);
  assert.equal(ended[0].endReason, 'range');
  assert.equal(ps.items.length, 0);
}

// Projectiles: hit ground when sloping down
{
  const ps = new ProjectileSystem();
  ps.spawn({ damage: 1, speed: 1000, range: 5000, slope: -1 }, { x: 0, depth: 0.5, height: 20 }, 1);
  const ended = ps.update(0.05);
  assert.equal(ended.length, 1);
  assert.equal(ended[0].endReason, 'ground');
}

// Projectile moves in the given direction
{
  const ps = new ProjectileSystem();
  ps.spawn({ damage: 1, speed: 500, range: 5000, slope: 0 }, { x: 100, depth: 0.5, height: 50 }, -1);
  ps.update(0.1);
  assert.ok(Math.abs(ps.items[0].x - 50) < 1e-6, 'travels left');
}

console.log('weapons.test.mjs: all assertions passed');
