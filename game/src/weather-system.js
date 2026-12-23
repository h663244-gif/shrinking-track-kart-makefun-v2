// weather-system.js — per-cup weather with real handling consequences.
// Rain slicks the road and drops puddles that aquaplane karts sideways,
// snow builds drifts on the outside of corners, fog eats visibility, and
// night races run under headlight cones. Every effect is drawn on the
// canvas and feeds the physics grip model.

import { SeededRandom, clamp, mixSeed, pulse } from './seeded-random.js';

export const WEATHER_KINDS = {
  clear: {
    id: 'clear', label: 'Clear skies', icon: '☀', grip: 1.0,
    visibility: 1.0, topSpeedFactor: 1.0, driftFactor: 1.0,
    description: 'Dry road, full grip, long sight lines.',
  },
  rain: {
    id: 'rain', label: 'Rain — slick road', icon: '🌧', grip: 0.72,
    visibility: 0.82, topSpeedFactor: 0.96, driftFactor: 1.45,
    description: 'Wet asphalt: less grip, longer drifts, puddles aquaplane.',
  },
  snow: {
    id: 'snow', label: 'Snow — icy edges', icon: '❄', grip: 0.62,
    visibility: 0.78, topSpeedFactor: 0.93, driftFactor: 1.7,
    description: 'Packed snow: slidey corners, drifts slow the outside line.',
  },
  fog: {
    id: 'fog', label: 'Fog — low visibility', icon: '🌫', grip: 0.92,
    visibility: 0.45, topSpeedFactor: 0.98, driftFactor: 1.1,
    description: 'Thick fog banks hide corners and item boxes until late.',
  },
  night: {
    id: 'night', label: 'Night — headlights on', icon: '🌙', grip: 0.95,
    visibility: 0.6, topSpeedFactor: 1.0, driftFactor: 1.05,
    description: 'Dark circuit lit by kart headlights and track lamps.',
  },
};

export function weatherProfile(kind) {
  return WEATHER_KINDS[kind] || WEATHER_KINDS.clear;
}

export class WeatherSystem {
  constructor(cup) {
    this.kind = cup.weather;
    this.profile = weatherProfile(cup.weather);
    this.rng = new SeededRandom(mixSeed(cup.seed, 9182));
    this.particles = [];
    this.puddles = [];
    this.snowDrifts = [];
    this.fogBanks = [];
    this.time = 0;
    this.buildSurfaceFeatures(cup);
    this.buildParticles();
  }

  buildSurfaceFeatures(cup) {
    const rng = new SeededRandom(mixSeed(cup.seed, 5551));
    if (this.kind === 'rain') {
      for (let i = 0; i < 26; i += 1) {
        this.puddles.push({
          atFraction: rng.nextFloat(),
          lateralLane: rng.range(-0.7, 0.7),
          radius: rng.range(16, 34),
          wobble: rng.range(0, Math.PI * 2),
        });
      }
    }
    if (this.kind === 'snow') {
      for (let i = 0; i < 22; i += 1) {
        this.snowDrifts.push({
          atFraction: rng.nextFloat(),
          side: rng.chance(0.5) ? -1 : 1,
          size: rng.range(20, 44),
        });
      }
    }
    if (this.kind === 'fog' || this.kind === 'night') {
      for (let i = 0; i < 16; i += 1) {
        this.fogBanks.push({
          x: rng.range(120, 1160),
          y: rng.range(60, 660),
          radius: rng.range(90, 210),
          driftSpeed: rng.range(2, 7),
          phase: rng.range(0, Math.PI * 2),
        });
      }
    }
  }

  buildParticles() {
    const counts = { rain: 340, snow: 260, fog: 0, night: 90, clear: 40 };
    const count = counts[this.kind] || 0;
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        x: this.rng.range(0, 1280),
        y: this.rng.range(0, 720),
        speed: this.rng.range(0.6, 1.4),
        size: this.rng.range(0.7, 1.8),
        sway: this.rng.range(0, Math.PI * 2),
      });
    }
  }

  update(dt) {
    this.time += dt;
    for (const particle of this.particles) {
      if (this.kind === 'rain') {
        particle.y += 620 * particle.speed * dt;
        particle.x += 130 * particle.speed * dt;
      } else if (this.kind === 'snow') {
        particle.y += 74 * particle.speed * dt;
        particle.x += Math.sin(this.time * 1.7 + particle.sway) * 26 * dt;
      } else {
        particle.y += 9 * particle.speed * dt;
        particle.x += Math.sin(this.time * 0.6 + particle.sway) * 8 * dt;
      }
      if (particle.y > 730) { particle.y = -10; particle.x = this.rng.range(-80, 1280); }
      if (particle.x > 1300) particle.x = -20;
      if (particle.x < -30) particle.x = 1290;
    }
    for (const bank of this.fogBanks) {
      bank.x += Math.sin(this.time * 0.11 + bank.phase) * bank.driftSpeed * dt;
    }
  }

  gripAt(distanceFraction, lateralLane) {
    // Base weather grip, minus local surface hazards.
    let grip = this.profile.grip;
    if (this.kind === 'rain') {
      for (const puddle of this.puddles) {
        const along = Math.abs(distanceFraction - puddle.atFraction);
        const across = Math.abs(lateralLane - puddle.lateralLane);
        if (along < 0.012 && across < 0.42) grip *= 0.55;
      }
    }
    if (this.kind === 'snow') {
      for (const drift of this.snowDrifts) {
        const along = Math.abs(distanceFraction - drift.atFraction);
        if (along < 0.014 && Math.sign(lateralLane || drift.side) === drift.side &&
            Math.abs(lateralLane) > 0.55) {
          grip *= 0.7;
        }
      }
    }
    return clamp(grip, 0.3, 1.05);
  }

  aquaplanePush(distanceFraction, lateralLane) {
    if (this.kind !== 'rain') return 0;
    for (const puddle of this.puddles) {
      const along = Math.abs(distanceFraction - puddle.atFraction);
      const across = lateralLane - puddle.lateralLane;
      if (along < 0.01 && Math.abs(across) < 0.4) {
        return Math.sign(across || 1) * 46;
      }
    }
    return 0;
  }

  drawSurfaceFeatures(ctx, track, halfWidth, positionAt) {
    if (this.kind === 'rain') {
      for (const puddle of this.puddles) {
        const pos = positionAt(track.totalLength * puddle.atFraction,
          puddle.lateralLane * halfWidth);
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(pos.heading);
        const shimmer = 0.75 + pulse(this.time, 2.4, puddle.wobble) * 0.25;
        ctx.fillStyle = `rgba(120,190,255,${0.5 * shimmer})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, puddle.radius, puddle.radius * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(220,245,255,0.65)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
    }
    if (this.kind === 'snow') {
      for (const drift of this.snowDrifts) {
        const pos = positionAt(track.totalLength * drift.atFraction,
          drift.side * halfWidth * 0.92);
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(pos.heading);
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.beginPath();
        ctx.ellipse(0, 0, drift.size, drift.size * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(190,220,240,0.8)';
        ctx.beginPath();
        ctx.ellipse(-drift.size * 0.25, 2, drift.size * 0.55, drift.size * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  drawAtmosphere(ctx, width, height) {
    if (this.kind === 'night') {
      ctx.fillStyle = 'rgba(8,10,38,0.42)';
      ctx.fillRect(0, 0, width, height);
    }
    if (this.kind === 'fog') {
      ctx.fillStyle = 'rgba(215,225,230,0.20)';
      ctx.fillRect(0, 0, width, height);
      for (const bank of this.fogBanks) {
        const gradient = ctx.createRadialGradient(
          bank.x, bank.y, 0, bank.x, bank.y, bank.radius);
        gradient.addColorStop(0, 'rgba(235,242,245,0.55)');
        gradient.addColorStop(1, 'rgba(235,242,245,0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(bank.x, bank.y, bank.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (this.kind === 'rain') {
      ctx.strokeStyle = 'rgba(190,225,255,0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (const particle of this.particles) {
        ctx.moveTo(particle.x, particle.y);
        ctx.lineTo(particle.x - 5 * particle.size, particle.y + 17 * particle.size);
      }
      ctx.stroke();
    }
    if (this.kind === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (const particle of this.particles) {
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, 2.1 * particle.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (this.kind === 'night' || this.kind === 'clear') {
      ctx.fillStyle = this.kind === 'night'
        ? 'rgba(255,255,230,0.85)' : 'rgba(255,250,200,0.5)';
      for (const particle of this.particles) {
        const twinkle = 0.5 + pulse(this.time, 2.2, particle.sway) * 0.5;
        ctx.globalAlpha = twinkle;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, 1.5 * particle.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  drawHeadlightCone(ctx, x, y, heading, strength = 1) {
    if (this.kind !== 'night' && this.kind !== 'fog') return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    const gradient = ctx.createRadialGradient(10, 0, 4, 95, 0, 115);
    gradient.addColorStop(0, `rgba(255,244,180,${0.5 * strength})`);
    gradient.addColorStop(1, 'rgba(255,244,180,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(8, -7);
    ctx.lineTo(118, -42);
    ctx.lineTo(118, 42);
    ctx.lineTo(8, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  bannerText() {
    return `${this.profile.icon} ${this.profile.label} · grip ${Math.round(this.profile.grip * 100)}%`;
  }
}

export function weatherGripSummary(kind) {
  const profile = weatherProfile(kind);
  return `${profile.label}: grip ${Math.round(profile.grip * 100)}%, ` +
    `drift x${profile.driftFactor.toFixed(2)}, visibility ${Math.round(profile.visibility * 100)}%`;
}
