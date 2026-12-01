import * as THREE from 'three';
import { isSolid, BLOCK, SEA_LEVEL } from './blocks.js';

const GRAVITY = 30;
const JUMP_SPEED = 8.8;
const WALK_SPEED = 4.6;
const SPRINT_SPEED = 7.4;
const FLY_SPEED = 14;
const HALF = 0.3;
const HEIGHT = 1.8;

export const EYE_HEIGHT = 1.62;

export class Player {
  constructor(world) {
    this.world = world;
    this.pos = new THREE.Vector3(0, SEA_LEVEL + 4, 0);
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = false;
    this.flying = false;
    this.inWater = false;
  }

  collides(x, y, z) {
    const world = this.world;
    const minX = Math.floor(x - HALF + 1e-4);
    const maxX = Math.floor(x + HALF - 1e-4);
    const minY = Math.floor(y + 1e-4);
    const maxY = Math.floor(y + HEIGHT - 1e-4);
    const minZ = Math.floor(z - HALF + 1e-4);
    const maxZ = Math.floor(z + HALF - 1e-4);

    for (let by = minY; by <= maxY; by++) {
      for (let bz = minZ; bz <= maxZ; bz++) {
        for (let bx = minX; bx <= maxX; bx++) {
          if (isSolid(world.getBlock(bx, by, bz))) return true;
        }
      }
    }
    return false;
  }

  update(dt, input) {
    const world = this.world;
    this.inWater = world.getBlock(
      Math.floor(this.pos.x),
      Math.floor(this.pos.y + 0.1),
      Math.floor(this.pos.z)
    ) === BLOCK.WATER;

    let wishX = 0;
    let wishZ = 0;
    const forward = input.forward;
    const strafe = input.strafe;
    if (forward !== 0 || strafe !== 0) {
      const length = Math.hypot(forward, strafe);
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      wishX = (-sin * forward + cos * strafe) / length;
      wishZ = (-cos * forward - sin * strafe) / length;
    }

    const speed = this.flying
      ? input.sprint
        ? FLY_SPEED * 1.7
        : FLY_SPEED
      : input.sprint
        ? SPRINT_SPEED
        : WALK_SPEED;

    const targetX = wishX * speed;
    const targetZ = wishZ * speed;
    const response = this.flying ? 10 : this.onGround ? 16 : 6;
    const blend = 1 - Math.exp(-response * dt);
    this.vel.x += (targetX - this.vel.x) * blend;
    this.vel.z += (targetZ - this.vel.z) * blend;

    if (this.flying) {
      const targetY = input.jump ? speed : input.crouch ? -speed : 0;
      this.vel.y += (targetY - this.vel.y) * (1 - Math.exp(-12 * dt));
    } else if (this.inWater) {
      this.vel.y -= GRAVITY * 0.22 * dt;
      if (input.jump) this.vel.y = 4.4;
      if (this.vel.y < -4.5) this.vel.y = -4.5;
    } else {
      this.vel.y -= GRAVITY * dt;
      if (input.jump && this.onGround) {
        this.vel.y = JUMP_SPEED;
        this.onGround = false;
      }
      if (this.vel.y < -58) this.vel.y = -58;
    }

    const mx = this.vel.x * dt;
    const my = this.vel.y * dt;
    const mz = this.vel.z * dt;
    const longest = Math.max(Math.abs(mx), Math.abs(my), Math.abs(mz));
    const steps = Math.max(1, Math.min(24, Math.ceil(longest / 0.2)));
    const stepDt = dt / steps;
    let grounded = false;

    for (let i = 0; i < steps; i++) {
      const nx = this.pos.x + this.vel.x * stepDt;
      if (!this.collides(nx, this.pos.y, this.pos.z)) this.pos.x = nx;
      else this.vel.x = 0;

      const nz = this.pos.z + this.vel.z * stepDt;
      if (!this.collides(this.pos.x, this.pos.y, nz)) this.pos.z = nz;
      else this.vel.z = 0;

      const ny = this.pos.y + this.vel.y * stepDt;
      if (!this.collides(this.pos.x, ny, this.pos.z)) {
        this.pos.y = ny;
      } else {
        if (this.vel.y < 0) {
          grounded = true;
          this.pos.y = Math.floor(this.pos.y) + 1e-4;
        }
        this.vel.y = 0;
      }
    }

    this.onGround = grounded && !this.flying;

    if (this.pos.y < -20) this.respawn();
  }

  respawn() {
    this.pos.set(this.pos.x, 80, this.pos.z);
    this.vel.set(0, 0, 0);
  }
}
