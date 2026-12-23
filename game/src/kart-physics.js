// kart-physics.js — arcade kart handling on the (distance, lateral) track
// model. Speed, steering, drifting with mini-turbo charge, off-road drag
// as the road shrinks away under you, weather grip, boost/star/shield
// states, spin-outs from hits, and kart-to-kart bumping.

import { clamp, lerp } from './seeded-random.js';
import { halfWidthForLap, positionOnTrack, sampleAtDistance } from './track-geometry.js';

export const BASE_TOP_SPEED = 332; // px/s along the circuit
export const BASE_ACCELERATION = 238;
export const BRAKE_DECELERATION = 420;
export const REVERSE_TOP_SPEED = 90;

export class KartState {
  constructor(driver, slot) {
    this.driver = driver;
    this.isPlayer = driver.id === 'player';
    this.distance = slot.distance;
    this.lateral = slot.lateral;
    this.speed = 0;
    this.lateralVelocity = 0;
    this.headingOffset = 0; // visual yaw from steering/drift
    this.lap = 1;
    this.totalProgress = slot.distance - 100000; // set properly by race
    this.place = slot.slotIndex + 1;
    this.finished = false;
    this.finishTime = null;
    this.lapTimes = [];
    this.lapStartedAt = 0;
    this.boostUntil = 0;
    this.boostPower = 1;
    this.starUntil = 0;
    this.shieldUntil = 0;
    this.shieldCharges = 0;
    this.spinUntil = 0;
    this.spinAngle = 0;
    this.drifting = false;
    this.driftCharge = 0;
    this.driftDirection = 0;
    this.offRoad = false;
    this.shortcutUsedThisLap = false;
    this.lastCornerIndex = 0;
    this.steerInput = 0;
    this.throttleInput = 0;
    this.bumpCooldownUntil = 0;
  }

  get isBoosting() { return this.boostUntil > this.now; }
  get isStar() { return this.starUntil > this.now; }
  get isShielded() { return this.shieldCharges > 0 && this.shieldUntil > this.now; }
  get isSpinning() { return this.spinUntil > this.now; }

  applyBoost(now, seconds, power = 1.42) {
    this.boostUntil = Math.max(this.boostUntil, now + seconds);
    this.boostPower = power;
  }

  applyStar(now, seconds) {
    this.starUntil = Math.max(this.starUntil, now + seconds);
    this.applyBoost(now, seconds, 1.34);
  }

  applyShield(now, seconds, charges = 1) {
    this.shieldUntil = now + seconds;
    this.shieldCharges = charges;
  }

  takeHit(now, sourceLabel) {
    if (this.isStar) return 'ignored-star';
    if (this.isShielded) {
      this.shieldCharges -= 1;
      return 'blocked-shield';
    }
    this.spinUntil = now + 1.15;
    this.speed *= 0.18;
    this.drifting = false;
    this.driftCharge = 0;
    this.lastHitBy = sourceLabel;
    return 'spun';
  }

  speedKmh() {
    return Math.round(Math.abs(this.speed) * 0.42);
  }
}

export function stepKart(kart, input, dt, env) {
  // env: { track, weather, now, paceFactor }
  const { track, weather, now } = env;
  kart.now = now;
  const halfWidth = halfWidthForLap(kart.lap);
  const distanceFraction = ((kart.distance % track.totalLength) + track.totalLength) %
    track.totalLength / track.totalLength;
  const lateralLane = clamp(kart.lateral / Math.max(1, halfWidth), -1.6, 1.6);
  const grip = weather.gripAt(distanceFraction, lateralLane);
  const sample = sampleAtDistance(track, kart.distance);
  kart.lastCornerIndex = sample.cornerIndex;
  kart.offRoad = Math.abs(kart.lateral) > halfWidth;

  if (kart.isSpinning) {
    kart.spinAngle += dt * 14;
    kart.speed = lerp(kart.speed, 0, dt * 3.2);
    kart.distance += kart.speed * dt;
    kart.headingOffset = Math.sin(kart.spinAngle) * 0.9;
    return;
  }
  kart.spinAngle = 0;

  const pace = env.paceFactor || 1;
  let topSpeed = BASE_TOP_SPEED * pace * weather.profile.topSpeedFactor;
  if (kart.isBoosting) topSpeed *= kart.boostPower;
  if (kart.offRoad && !kart.isStar) topSpeed *= 0.52;
  // Tight corners scrub speed unless the kart is drifting through them.
  const cornerLoad = Math.abs(sample.curvature);
  const cornerLimit = BASE_TOP_SPEED * clamp(1.18 - cornerLoad * 0.85, 0.58, 1.1) * pace;
  if (!kart.drifting && kart.speed > cornerLimit && !kart.isBoosting) {
    kart.speed = lerp(kart.speed, cornerLimit, dt * (1.6 * grip));
  }

  const throttle = input.throttle;
  if (throttle > 0) {
    const accel = BASE_ACCELERATION * (kart.isBoosting ? 1.7 : 1) * (0.55 + grip * 0.45);
    kart.speed += accel * throttle * dt;
  } else if (throttle < 0) {
    if (kart.speed > 12) kart.speed -= BRAKE_DECELERATION * dt;
    else kart.speed = Math.max(-REVERSE_TOP_SPEED, kart.speed - 150 * dt);
  } else {
    kart.speed = lerp(kart.speed, 0, dt * 0.55);
  }
  if (kart.speed > topSpeed) kart.speed = lerp(kart.speed, topSpeed, dt * 2.4);
  if (kart.offRoad && kart.speed > 0) kart.speed -= 120 * dt;

  // Steering moves the kart across the road; grip decides how crisply.
  const steer = clamp(input.steer, -1, 1);
  kart.steerInput = steer;
  kart.throttleInput = throttle;
  const speedFactor = clamp(Math.abs(kart.speed) / BASE_TOP_SPEED, 0, 1.25);
  const wantsDrift = input.drift && Math.abs(steer) > 0.25 && kart.speed > 150;
  if (wantsDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDirection = Math.sign(steer);
    kart.driftCharge = 0;
  }
  if (kart.drifting) {
    if (!input.drift || kart.speed < 110) {
      // Release: charged drift pays out as a mini-turbo.
      if (kart.driftCharge > 0.55) {
        kart.applyBoost(now, 0.55 + kart.driftCharge * 0.5, 1.3);
        kart.justMiniTurbo = true;
      }
      kart.drifting = false;
      kart.driftCharge = 0;
    } else {
      kart.driftCharge = Math.min(1.6, kart.driftCharge + dt * grip);
      kart.speed -= 14 * dt;
    }
  }
  const lateralRate = (kart.drifting ? 215 : 168) * (0.45 + grip * 0.55) *
    weather.profile.driftFactor ** (kart.drifting ? 0.5 : 0);
  const targetLateralVelocity = steer * lateralRate * clamp(speedFactor + 0.15, 0, 1.15);
  kart.lateralVelocity = lerp(kart.lateralVelocity, targetLateralVelocity,
    dt * (kart.drifting ? 3.2 : 6.5) * (0.5 + grip * 0.5));
  kart.lateralVelocity += weather.aquaplanePush(distanceFraction, lateralLane) * dt * 3;
  kart.lateral += kart.lateralVelocity * dt;

  // The shrinking road: walls of packed scenery keep karts near the ribbon,
  // but lap 3 leaves barely a kart-width of margin either side.
  const hardLimit = halfWidth + 46;
  if (Math.abs(kart.lateral) > hardLimit) {
    kart.lateral = Math.sign(kart.lateral) * hardLimit;
    kart.lateralVelocity *= -0.25;
    kart.speed *= 0.94;
    kart.justHitWall = true;
  }

  kart.headingOffset = lerp(kart.headingOffset,
    steer * (kart.drifting ? 0.62 : 0.3) * clamp(speedFactor, 0, 1), dt * 9);
  kart.distance += kart.speed * dt;
  if (kart.distance >= track.totalLength) {
    kart.distance -= track.totalLength;
    kart.crossedLine = true;
  }
  if (kart.distance < 0) kart.distance += track.totalLength;
}

export function resolveKartBumps(karts, now) {
  for (let i = 0; i < karts.length; i += 1) {
    for (let j = i + 1; j < karts.length; j += 1) {
      const a = karts[i];
      const b = karts[j];
      const alongGap = Math.abs(a.totalProgress - b.totalProgress);
      const acrossGap = Math.abs(a.lateral - b.lateral);
      if (alongGap < 34 && acrossGap < 30) {
        const push = (30 - acrossGap) * 0.5 + 2;
        const direction = a.lateral <= b.lateral ? -1 : 1;
        a.lateral += direction * push * 0.4;
        b.lateral -= direction * push * 0.4;
        if (a.isStar && !b.isStar) { b.speed *= 0.55; b.lateralVelocity -= direction * 90; }
        if (b.isStar && !a.isStar) { a.speed *= 0.55; a.lateralVelocity += direction * 90; }
        if (now > a.bumpCooldownUntil && now > b.bumpCooldownUntil) {
          a.bumpCooldownUntil = now + 0.4;
          b.bumpCooldownUntil = now + 0.4;
          a.justBumped = true;
          b.justBumped = true;
        }
      }
    }
  }
}

export function kartWorldPosition(track, kart) {
  const pos = positionOnTrack(track, kart.distance, kart.lateral);
  return { ...pos, heading: pos.heading + kart.headingOffset };
}
