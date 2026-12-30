// Data-driven weapon definitions. All gameplay numbers live here.
//   damage      : per projectile
//   pellets     : projectiles per trigger pull (shotgun > 1)
//   spread      : max random slope deviation (radians-ish, slope = dy/dx)
//   recoil      : slope kick added per shot (decays over time)
//   range       : max travel distance in px before the projectile dies
//   auto        : fires continuously while the trigger is held
export const WEAPON_DEFS = {
  pistol: {
    id: 'pistol', name: 'Pistol',
    damage: 18, pellets: 1, spread: 0.012, recoil: 0.04,
    fireRateMs: 260, magSize: 12, reserve: 60, reloadMs: 1100,
    projectileSpeed: 1400, range: 1100, auto: false, unlockedByDefault: true,
    color: 0xffd27a,
  },
  rifle: {
    id: 'rifle', name: 'Assault Rifle',
    damage: 14, pellets: 1, spread: 0.03, recoil: 0.07,
    fireRateMs: 110, magSize: 30, reserve: 180, reloadMs: 1800,
    projectileSpeed: 1600, range: 1300, auto: true, unlockedByDefault: true,
    color: 0xffb35a,
  },
  shotgun: {
    id: 'shotgun', name: 'Shotgun',
    damage: 9, pellets: 7, spread: 0.18, recoil: 0.16,
    fireRateMs: 800, magSize: 6, reserve: 36, reloadMs: 2600,
    projectileSpeed: 1100, range: 420, auto: false, unlockedByDefault: false,
    color: 0xff8a5a,
  },
  sniper: {
    id: 'sniper', name: 'Sniper Rifle',
    damage: 95, pellets: 1, spread: 0.002, recoil: 0.22,
    fireRateMs: 1300, magSize: 5, reserve: 25, reloadMs: 2800,
    projectileSpeed: 2600, range: 2000, auto: false, unlockedByDefault: false,
    color: 0x9fe8ff,
  },
};
