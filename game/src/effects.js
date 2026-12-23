// effects.js — particles, floating announcements, confetti and screen
// juice: shrink shockwaves when a lap narrows the road, fusion flashes,
// pickup sparkles, hit bursts, countdown rings and finish confetti.

import { SeededRandom } from './seeded-random.js';

export class EffectsLayer {
  constructor() {
    this.particles = [];
    this.announcements = [];
    this.shockwaves = [];
    this.rng = new SeededRandom(987654321);
    this.screenShake = 0;
  }

  burst(x, y, options = {}) {
    const count = options.count || 18;
    const colors = options.colors || ['#ffd60a', '#ff8500', '#ffffff'];
    for (let i = 0; i < count; i += 1) {
      const angle = this.rng.range(0, Math.PI * 2);
      const speed = this.rng.range(40, options.speed || 220);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        life: 0,
        maxLife: this.rng.range(0.35, options.life || 0.9),
        size: this.rng.range(2, options.size || 5.5),
        color: this.rng.pick(colors),
        gravity: options.gravity ?? 260,
        shape: options.shape || 'circle',
        rotation: this.rng.range(0, Math.PI * 2),
        spin: this.rng.range(-9, 9),
      });
    }
  }

  confettiRain(width = 1280) {
    const colors = ['#ff5964', '#ffb703', '#06d6a0', '#4cc9f0', '#f15bb5', '#fee440'];
    for (let i = 0; i < 220; i += 1) {
      this.particles.push({
        x: this.rng.range(0, width),
        y: this.rng.range(-260, -10),
        vx: this.rng.range(-36, 36),
        vy: this.rng.range(90, 210),
        life: 0,
        maxLife: this.rng.range(2.2, 3.6),
        size: this.rng.range(4, 8),
        color: this.rng.pick(colors),
        gravity: 26,
        shape: 'rect',
        rotation: this.rng.range(0, Math.PI * 2),
        spin: this.rng.range(-12, 12),
      });
    }
  }

  announce(text, options = {}) {
    this.announcements.push({
      text,
      subtext: options.subtext || '',
      color: options.color || '#ffffff',
      life: 0,
      maxLife: options.seconds || 2.1,
      size: options.size || 54,
    });
    if (this.announcements.length > 3) this.announcements.shift();
  }

  shockwave(x, y, color = '#ffd60a') {
    this.shockwaves.push({ x, y, radius: 24, life: 0, maxLife: 0.85, color });
  }

  shake(amount) {
    this.screenShake = Math.max(this.screenShake, amount);
  }

  update(dt) {
    for (const particle of this.particles) {
      particle.life += dt;
      particle.vy += particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.rotation += particle.spin * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
    for (const note of this.announcements) note.life += dt;
    this.announcements = this.announcements.filter((n) => n.life < n.maxLife);
    for (const wave of this.shockwaves) {
      wave.life += dt;
      wave.radius += dt * 560;
    }
    this.shockwaves = this.shockwaves.filter((w) => w.life < w.maxLife);
    this.screenShake = Math.max(0, this.screenShake - dt * 26);
  }

  shakeOffset(time) {
    if (this.screenShake <= 0) return { x: 0, y: 0 };
    return {
      x: Math.sin(time * 71) * this.screenShake,
      y: Math.cos(time * 83) * this.screenShake * 0.7,
    };
  }

  draw(ctx, width, height) {
    for (const wave of this.shockwaves) {
      const fade = 1 - wave.life / wave.maxLife;
      ctx.save();
      ctx.globalAlpha = fade * 0.85;
      ctx.strokeStyle = wave.color;
      ctx.lineWidth = 7 * fade + 1;
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const particle of this.particles) {
      const fade = 1 - particle.life / particle.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.min(1, fade * 1.6);
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.rotation);
      ctx.fillStyle = particle.color;
      if (particle.shape === 'rect') {
        ctx.fillRect(-particle.size / 2, -particle.size / 4,
          particle.size, particle.size / 2);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, particle.size * fade + 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    this.drawAnnouncements(ctx, width, height);
  }

  drawAnnouncements(ctx, width, height) {
    this.announcements.forEach((note, index) => {
      const t = note.life / note.maxLife;
      const pop = note.life < 0.22 ? note.life / 0.22 : 1;
      const fade = t > 0.78 ? 1 - (t - 0.78) / 0.22 : 1;
      const y = height * 0.30 + index * 74;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(width / 2, y);
      ctx.scale(0.7 + pop * 0.3, 0.7 + pop * 0.3);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${note.size}px system-ui, sans-serif`;
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(20,8,40,0.88)';
      ctx.strokeText(note.text, 0, 0);
      ctx.fillStyle = note.color;
      ctx.fillText(note.text, 0, 0);
      if (note.subtext) {
        ctx.font = '800 24px system-ui, sans-serif';
        ctx.lineWidth = 6;
        ctx.strokeText(note.subtext, 0, note.size * 0.72);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(note.subtext, 0, note.size * 0.72);
      }
      ctx.restore();
    });
  }
}

export function drawCountdownLights(ctx, x, y, stage) {
  // stage: 3,2,1 reds lit; 0 = green GO.
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(10,10,24,0.9)';
  ctx.beginPath();
  ctx.roundRect(-118, -34, 236, 68, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i < 3; i += 1) {
    const lit = stage === 0 ? true : i < 4 - stage;
    ctx.fillStyle = stage === 0 ? '#2ee66b' : lit ? '#ff3b30' : '#4a2a2a';
    ctx.beginPath();
    ctx.arc(-72 + i * 72, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    if (lit) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(-80 + i * 72, -8, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
