import { LANE_TOL } from '../systems/collision.js';

// Enemy archetypes. Shared state machine; stats differ per type.
export const ENEMY_TYPES = {
  basic:  { maxHp: 60,  speed: 110, sightRange: 720,  attackRange: 520,  fireCooldown: 1.1, damage: 8,  accuracy: 0.05, retreatAt: 0.25 },
  fast:   { maxHp: 40,  speed: 200, sightRange: 760,  attackRange: 360,  fireCooldown: 0.8, damage: 6,  accuracy: 0.09, retreatAt: 0 },
  heavy:  { maxHp: 220, speed: 60,  sightRange: 620,  attackRange: 600,  fireCooldown: 1.7, damage: 15, accuracy: 0.04, retreatAt: 0 },
  sniper: { maxHp: 55,  speed: 70,  sightRange: 1500, attackRange: 1400, fireCooldown: 2.4, damage: 30, accuracy: 0.01, retreatAt: 0.3 },
};

const ALERT_TIME = 0.6;        // reaction delay after spotting the player
const LOST_TIME_APPROACH = 3;  // seconds without sight before giving up a chase
const LOST_TIME_ATTACK = 1;    // seconds without sight before re-approaching
const RETREAT_TIME = 3;
const DEPTH_SPEED = 0.3;       // lanes per second when closing in on the player
const PATROL_RANGE = 260;      // px either side of the spawn point
const PATROL_SPEED_FACTOR = 0.4;
const SHOT_SPEED = 900;
const SHOT_RANGE = 1800;
const SHOT_HEIGHT = 60;        // px, enemy chest height
const DEATH_TIME = 0.6;

// States: patrol -> alert -> approach -> attack, with retreat and dead.
export default class Enemy {
  constructor(id, typeId, x, depth, rng = Math.random) {
    const type = ENEMY_TYPES[typeId];
    if (!type) throw new Error(`Unknown enemy type: ${typeId}`);
    this.id = id;
    this.typeId = typeId;
    this.type = type;
    this.rng = rng;
    this.x = x;
    this.spawnX = x;
    this.depth = depth;
    this.maxHp = type.maxHp;
    this.hp = type.maxHp;
    this.state = 'patrol';
    this.facing = 1;
    this.patrolDir = 1;
    this.cooldown = 0;
    this.alertTimer = 0;
    this.lostTimer = 0;
    this.retreatTimer = 0;
    this.deathTimer = DEATH_TIME;
    this.dead = false;
  }

  canSee(player) {
    return Math.abs(player.depth - this.depth) < LANE_TOL &&
      Math.abs(player.x - this.x) < this.type.sightRange;
  }

  // Called by the scene when a player bullet hits this enemy.
  takeDamage(amount) {
    if (this.dead) return;
    this.hp = Math.max(0, this.hp - amount);
    // Being shot alerts a patrolling enemy even if it cannot see the shooter.
    if (this.state === 'patrol') {
      this.state = 'alert';
      this.alertTimer = ALERT_TIME;
    }
    if (this.hp === 0) {
      this.dead = true;
      this.state = 'dead';
    }
  }

  // Advances the AI. Returns an array of shot descriptors to spawn.
  update(dt, player) {
    const shots = [];
    if (this.dead) {
      this.deathTimer -= dt;
      return shots;
    }
    const t = this.type;
    this.cooldown -= dt;
    const dist = Math.abs(player.x - this.x);
    const sees = this.canSee(player);
    this.lostTimer = sees ? 0 : this.lostTimer + dt;

    // Retreat when badly hurt (only for types with retreatAt > 0).
    if (t.retreatAt > 0 && this.hp <= this.maxHp * t.retreatAt && sees && this.state !== 'retreat') {
      this.state = 'retreat';
      this.retreatTimer = RETREAT_TIME;
    }

    if (this.state === 'retreat') {
      this.facing = player.x > this.x ? 1 : -1;
      this.x -= this.facing * t.speed * dt;
      this.retreatTimer -= dt;
      if (this.retreatTimer <= 0) this.state = 'patrol';
      return shots;
    }

    switch (this.state) {
      case 'patrol': {
        this.facing = this.patrolDir;
        this.x += this.patrolDir * t.speed * PATROL_SPEED_FACTOR * dt;
        if (Math.abs(this.x - this.spawnX) >= PATROL_RANGE) {
          this.patrolDir *= -1;
          this.x = this.spawnX + Math.sign(this.x - this.spawnX) * PATROL_RANGE;
        }
        if (sees) {
          this.state = 'alert';
          this.alertTimer = ALERT_TIME;
        }
        break;
      }
      case 'alert': {
        this.facing = player.x > this.x ? 1 : -1;
        this.alertTimer -= dt;
        if (!sees && this.lostTimer > LOST_TIME_ATTACK) this.state = 'patrol';
        else if (this.alertTimer <= 0) this.state = 'approach';
        break;
      }
      case 'approach': {
        this.facing = player.x > this.x ? 1 : -1;
        if (!sees && this.lostTimer > LOST_TIME_APPROACH) {
          this.state = 'patrol';
          break;
        }
        if (dist > t.attackRange) {
          this.x += this.facing * t.speed * dt;
          this._closeDepth(player.depth, dt);
        } else {
          this.state = 'attack';
        }
        break;
      }
      case 'attack': {
        this.facing = player.x > this.x ? 1 : -1;
        if (!sees && this.lostTimer > LOST_TIME_ATTACK) {
          this.state = 'approach';
          break;
        }
        if (dist > t.attackRange * 1.15) {
          this.state = 'approach';
          break;
        }
        this._closeDepth(player.depth, dt);
        if (sees && this.cooldown <= 0) {
          shots.push(this._fire(player));
          this.cooldown = t.fireCooldown;
        }
        break;
      }
    }
    return shots;
  }

  _closeDepth(targetDepth, dt) {
    const diff = targetDepth - this.depth;
    const step = DEPTH_SPEED * dt;
    this.depth += Math.abs(diff) < step ? diff : Math.sign(diff) * step;
  }

  _fire(player) {
    const dx = Math.max(40, Math.abs(player.x - this.x));
    const targetHeight = (player.altitude || 0) + 50;
    const jitter = (this.rng() * 2 - 1) * this.type.accuracy;
    return {
      x: this.x,
      depth: this.depth,
      height: SHOT_HEIGHT,
      dir: this.facing,
      speed: SHOT_SPEED,
      range: SHOT_RANGE,
      damage: this.type.damage,
      slope: (targetHeight - SHOT_HEIGHT) / dx + jitter,
    };
  }
}
