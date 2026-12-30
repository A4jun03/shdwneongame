import { LANE_TOL } from '../systems/collision.js';

// Boss tuning. Health and phase thresholds are fractions of maxHp.
export const BOSS = {
  name: 'THE WARDEN',
  maxHp: 400,
  halfWidth: 45,        // px, hitbox half-width
  bodyHeight: 200,      // px, hitbox height
  scale: 1.9,           // silhouette scale relative to the player
  speed: 90,            // px/s
  preferredDistance: 520,
  shotHeight: 80,       // px; below a standing player's 110px body, above a jumping one's clearance
  accuracy: 0.03,
};

const INTRO_TIME = 2.5;
const TRANSITION_TIME = 1.5;
const DEATH_TIME = 1.2;
const SWEEP_EVERY = 6;
const SWEEP_WINDUP = 0.9;          // telegraph before the sweep fires
const DASH_EVERY = 3.5;
const DASH_DISTANCE = 140;
const DEPTH_RATE = 0.25;           // lanes per second
// Seconds between volleys, per phase.
const CADENCE = { 1: 1.4, 2: 1.8, 3: 0.7 };

// Three phases: 1 (above 66% hp), 2 (33–66%), 3 (below 33%).
// Phases 2 and 3 add lateral dashes; phase 3 adds a telegraphed fan sweep.
export default class Boss {
  constructor(id, x, depth, rng = Math.random) {
    this.id = id;
    this.typeId = 'boss';
    this.name = BOSS.name;
    this.rng = rng;
    this.x = x;
    this.depth = depth;
    this.facing = -1;
    this.maxHp = BOSS.maxHp;
    this.hp = BOSS.maxHp;
    this.halfWidth = BOSS.halfWidth;
    this.bodyHeight = BOSS.bodyHeight;
    this.scale = BOSS.scale;
    this.phase = 1;
    this.state = 'intro';            // intro -> fight <-> transition, then dead
    this.timer = INTRO_TIME;
    this.attackCd = 1.2;
    this.sweepCd = SWEEP_EVERY;
    this.dashCd = DASH_EVERY;
    this.windup = 0;
    this.dead = false;
    this.deathTimer = DEATH_TIME;
  }

  // Bullets pass through while the boss is invulnerable.
  get invulnerable() {
    return this.dead || this.state === 'intro' || this.state === 'transition';
  }

  phaseFor(hp) {
    const f = hp / this.maxHp;
    return f > 0.66 ? 1 : f > 0.33 ? 2 : 3;
  }

  takeDamage(amount) {
    if (this.invulnerable) return false;
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp === 0) {
      this.dead = true;
      this.state = 'dead';
      this.windup = 0;
      return true;
    }
    const p = this.phaseFor(this.hp);
    if (p !== this.phase) {
      this.phase = p;
      this.state = 'transition';
      this.timer = TRANSITION_TIME;
      this.windup = 0;
    }
    return true;
  }

  update(dt, player) {
    const shots = [];
    if (this.dead) {
      this.deathTimer -= dt;
      return shots;
    }
    this.facing = player.x > this.x ? 1 : -1;

    if (this.state === 'intro' || this.state === 'transition') {
      this.timer -= dt;
      if (this.timer <= 0) this.state = 'fight';
      return shots;
    }

    // Hold a preferred distance; close in or back off as needed.
    const dist = Math.abs(player.x - this.x);
    const speed = BOSS.speed * (this.phase === 3 ? 1.4 : 1);
    if (dist > BOSS.preferredDistance + 60) this.x += this.facing * speed * dt;
    else if (dist < BOSS.preferredDistance - 60) this.x -= this.facing * speed * dt;
    this._closeDepth(player.depth, dt);

    if (this.phase >= 2) {
      this.dashCd -= dt;
      if (this.dashCd <= 0) {
        this.dashCd = DASH_EVERY;
        this.x -= this.facing * DASH_DISTANCE;
      }
    }

    this.attackCd -= dt;
    if (this.attackCd <= 0 && this.windup <= 0) {
      this.attackCd = CADENCE[this.phase];
      shots.push(...this._volley(player));
    }

    if (this.phase === 3) {
      this.sweepCd -= dt;
      if (this.sweepCd <= 0 && this.windup <= 0) {
        this.windup = SWEEP_WINDUP;
        this.sweepCd = SWEEP_EVERY;
      }
    }
    if (this.windup > 0) {
      this.windup -= dt;
      if (this.windup <= 0) shots.push(...this._fan(7, 0.35, 8, 1000, player));
    }
    return shots;
  }

  // Telegraph flag for the renderer (true while the sweep is charging).
  get charging() { return this.windup > 0; }

  _volley(player) {
    if (this.phase === 1) return this._fan(3, 0.05, 10, 1500, player);
    if (this.phase === 2) return this._fan(5, 0.1, 12, 1500, player);
    return this._fan(1, 0, 10, 1500, player);
  }

  // Fires n shots fanned around the aim line. spread is the max slope offset.
  _fan(n, spread, damage, range, player) {
    const dx = Math.max(60, Math.abs(player.x - this.x));
    const targetHeight = (player.altitude || 0) + 60;
    const base = (targetHeight - BOSS.shotHeight) / dx;
    const shots = [];
    for (let i = 0; i < n; i++) {
      const offset = n === 1 ? 0 : ((i / (n - 1)) - 0.5) * 2 * spread;
      const jitter = (this.rng() * 2 - 1) * BOSS.accuracy;
      shots.push({
        x: this.x + this.facing * 40,
        depth: this.depth,
        height: BOSS.shotHeight,
        dir: this.facing,
        speed: 850,
        range,
        damage,
        slope: base + offset + jitter,
      });
    }
    return shots;
  }

  _closeDepth(target, dt) {
    const diff = target - this.depth;
    const step = DEPTH_RATE * dt;
    this.depth += Math.abs(diff) < step ? diff : Math.sign(diff) * step;
  }
}
