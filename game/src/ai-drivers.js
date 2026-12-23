// ai-drivers.js — rival driving brains, one per tier. Rookies wander and
// brake early, pros hold the racing line and spend items, legends drift
// every corner for mini-turbos, thread the shortcut gate and snipe the
// kart ahead. Rubber-banding is gentle and capped so races stay honest.

import { AI_TIERS } from './kart-roster.js';
import { clamp, lerp } from './seeded-random.js';
import { halfWidthForLap, racingLineLateral, distanceDelta } from './track-geometry.js';

export class AiBrain {
  constructor(driver, rng) {
    this.driver = driver;
    this.tier = AI_TIERS[driver.tier] || AI_TIERS.pro;
    this.rng = rng;
    this.targetLateral = 0;
    this.retargetAt = 0;
    this.itemReadyAt = 0;
    this.mistakeUntil = 0;
    this.wanderPhase = rng.range(0, Math.PI * 2);
    this.preferredLane = rng.range(-0.5, 0.5);
  }

  paceFactor(kart, leaderProgress, difficulty) {
    const base = this.tier.paceFactor * this.driver.skill;
    const gap = leaderProgress - kart.totalProgress;
    // Gentle catch-up for the back, gentle restraint at the front.
    const rubber = clamp(gap / 5200, -0.035, 0.055);
    const difficultyBoost = 0.94 + difficulty * 0.012;
    return base * difficultyBoost + rubber;
  }

  decide(kart, env) {
    // env: { track, now, karts, itemBoxes, difficulty }
    const { track, now } = env;
    const halfWidth = halfWidthForLap(kart.lap);
    const line = racingLineLateral(track, kart.distance + 70, kart.lap);

    if (now >= this.retargetAt) {
      this.retargetAt = now + this.tier.reactionSeconds * this.rng.range(0.8, 1.5);
      const wander = Math.sin(now * 0.7 + this.wanderPhase) *
        this.tier.lineWander * halfWidth;
      this.targetLateral = clamp(
        line + wander + this.preferredLane * halfWidth * 0.35,
        -halfWidth * 0.85, halfWidth * 0.85);
      // Aim at the nearest active item box when hands are empty-ish.
      if (kart.inventory && !kart.inventory.isFull && this.tier.id !== 'rookie') {
        let best = null;
        let bestGap = 460;
        for (const box of env.itemBoxes.boxes) {
          if (!box.active) continue;
          const gap = distanceDelta(track, kart.distance, box.distance);
          if (gap > 20 && gap < bestGap) { bestGap = gap; best = box; }
        }
        if (best) this.targetLateral = best.lateralLane * halfWidth;
      }
      // Legends and pros line up for the shortcut gate once per lap.
      if (!kart.shortcutUsedThisLap && this.tier.id !== 'rookie') {
        const gateGap = distanceDelta(track, kart.distance, track.shortcutGateDistance);
        if (gateGap > 30 && gateGap < 520) {
          this.targetLateral = -halfWidth * 0.78;
        }
      }
      // Overtaking: if a slower kart is right ahead, swing around it.
      for (const other of env.karts) {
        if (other === kart) continue;
        const ahead = other.totalProgress - kart.totalProgress;
        if (ahead > 0 && ahead < 74 && Math.abs(other.lateral - kart.lateral) < 30) {
          const side = kart.lateral <= other.lateral ? -1 : 1;
          this.targetLateral = clamp(other.lateral + side * 40,
            -halfWidth * 0.88, halfWidth * 0.88);
        }
      }
    }

    if (this.rng.chance(this.tier.mistakeChancePerSecond * env.dt)) {
      this.mistakeUntil = now + this.rng.range(0.5, 1.1);
      this.targetLateral = clamp(this.targetLateral +
        this.rng.range(-1, 1) * halfWidth * 0.9, -halfWidth, halfWidth);
    }
    const mistaken = now < this.mistakeUntil;

    const lateralError = this.targetLateral - kart.lateral;
    const steer = clamp(lateralError / 46, -1, 1);
    const sampleCurvature = Math.abs(env.curvatureAt(kart.distance + 120));
    const wantsDrift = this.rng.nextFloat() < this.tier.driftSkill &&
      sampleCurvature > 0.16 && Math.abs(steer) > 0.3 && kart.speed > 190;
    let throttle = 1;
    if (mistaken && this.tier.id === 'rookie') throttle = 0.55;
    if (sampleCurvature > 0.42 && this.tier.id === 'rookie' && kart.speed > 240) {
      throttle = 0.4;
    }
    return {
      steer: mistaken ? steer * 0.4 : steer,
      throttle,
      drift: wantsDrift,
      useItem: this.shouldUseItem(kart, env),
      fuseItems: this.shouldFuse(kart, env),
    };
  }

  shouldUseItem(kart, env) {
    if (!kart.inventory) return false;
    const held = kart.inventory.fused || kart.inventory.slots[0];
    if (!held) return false;
    if (env.now < this.itemReadyAt) return false;
    const id = typeof held === 'string' ? held : held.id;
    const ahead = env.karts.some((other) => other !== kart &&
      other.totalProgress > kart.totalProgress &&
      other.totalProgress - kart.totalProgress < 340);
    const behind = env.karts.some((other) => other !== kart &&
      other.totalProgress < kart.totalProgress &&
      kart.totalProgress - other.totalProgress < 240);
    let want = false;
    if (id.includes('boost') || id === 'star' || id.includes('star') ||
        id.includes('supernova') || id.includes('comet')) want = kart.speed > 170;
    else if (id.includes('shell')) want = ahead;
    else if (id.includes('banana') || id.includes('peel')) want = behind;
    else if (id.includes('shield') || id.includes('aegis')) want = behind || ahead;
    else if (id.includes('magnet') || id.includes('gravity')) want = ahead;
    else want = true;
    if (want && this.rng.chance(0.9)) {
      this.itemReadyAt = env.now + this.tier.itemUseDelay * this.rng.range(0.8, 1.6);
      return true;
    }
    return false;
  }

  shouldFuse(kart, env) {
    if (!kart.inventory || kart.inventory.fused) return false;
    if (!kart.inventory.slots[0] || !kart.inventory.slots[1]) return false;
    // Pros and legends fuse eagerly; rookies mostly forget.
    const eagerness = { rookie: 0.15, pro: 0.65, legend: 0.92 }[this.tier.id];
    return this.rng.chance(eagerness * env.dt * 0.8);
  }
}

export function describeTierBehaviour(tierId) {
  const tier = AI_TIERS[tierId];
  return `${tier.label}: pace x${tier.paceFactor}, line wander ${tier.lineWander}, ` +
    `drift skill ${Math.round(tier.driftSkill * 100)}%. ${tier.description}`;
}

export { lerp };
