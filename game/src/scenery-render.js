// scenery-render.js — biome ground, water, and themed decoration for the
// 14 biomes: palms, pines, cacti, cranes, oaks, lollipops, basalt columns,
// bamboo, crystals, lighthouses, acacias, mushrooms and clouds. Scenery is
// placed by seed away from the road ribbon so the track always reads clean.

import { SeededRandom, mixSeed } from './seeded-random.js';
import { TRACK_BOUNDS } from './track-geometry.js';
import { shade } from './kart-render.js';

export function drawGround(ctx, biome, width, height, time) {
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, biome.ground);
  gradient.addColorStop(1, biome.groundDark);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  // Mow stripes / texture bands.
  ctx.save();
  ctx.globalAlpha = 0.10;
  ctx.fillStyle = '#ffffff';
  for (let x = -height; x < width; x += 92) {
    ctx.beginPath();
    ctx.moveTo(x, height);
    ctx.lineTo(x + height * 0.5, 0);
    ctx.lineTo(x + height * 0.5 + 46, 0);
    ctx.lineTo(x + 46, height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Speckle texture, deterministic.
  const rng = new SeededRandom(mixSeed(1234567, biome.id.length * 97));
  ctx.save();
  for (let i = 0; i < 420; i += 1) {
    const x = rng.range(0, width);
    const y = rng.range(0, height);
    ctx.globalAlpha = rng.range(0.05, 0.16);
    ctx.fillStyle = rng.chance(0.5) ? '#ffffff' : '#000000';
    ctx.beginPath();
    ctx.arc(x, y, rng.range(1.2, 3.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  void time;
}

export function placeScenery(cup, track) {
  const rng = new SeededRandom(mixSeed(cup.seed, 24680));
  const items = [];
  let attempts = 0;
  while (items.length < 86 && attempts < 900) {
    attempts += 1;
    const x = rng.range(16, 1264);
    const y = rng.range(14, 706);
    let clear = true;
    for (let i = 0; i < track.samples.length; i += 18) {
      const sample = track.samples[i];
      const dx = sample.x - x;
      const dy = sample.y - y;
      if (dx * dx + dy * dy < 86 * 86) { clear = false; break; }
    }
    if (!clear) continue;
    // Keep the HUD columns mostly clear.
    if (x < 196 && y < 470) continue;
    if (x > 1084 && y < 300) continue;
    items.push({
      x, y,
      scale: rng.range(0.75, 1.45),
      variant: rng.int(0, 3),
      phase: rng.range(0, Math.PI * 2),
    });
  }
  // Infield lake / plaza feature.
  const cx = TRACK_BOUNDS.x + TRACK_BOUNDS.width / 2;
  const cy = TRACK_BOUNDS.y + TRACK_BOUNDS.height / 2;
  return { items, feature: { x: cx + rng.range(-70, 70), y: cy + rng.range(-46, 46), radius: rng.range(58, 86) } };
}

export function drawInfieldFeature(ctx, biome, feature, time) {
  ctx.save();
  ctx.translate(feature.x, feature.y);
  const water = ctx.createRadialGradient(-14, -12, 6, 0, 0, feature.radius);
  water.addColorStop(0, shade(biome.water, 42));
  water.addColorStop(1, biome.water);
  ctx.fillStyle = water;
  ctx.beginPath();
  ctx.ellipse(0, 0, feature.radius, feature.radius * 0.62, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 3; i += 1) {
    const wobble = Math.sin(time * 1.8 + i * 2.1) * 4;
    ctx.beginPath();
    ctx.ellipse(wobble, -feature.radius * 0.22 + i * feature.radius * 0.24,
      feature.radius * (0.34 + i * 0.13), feature.radius * 0.13, 0.3, 0.2, Math.PI - 0.4);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawScenery(ctx, biome, scenery, time) {
  const sorted = scenery.items.slice().sort((a, b) => a.y - b.y);
  for (const item of sorted) {
    drawDecor(ctx, biome.decor, item, biome, time);
  }
}

function drawDecor(ctx, kind, item, biome, time) {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.scale(item.scale, item.scale);
  const sway = Math.sin(time * 1.6 + item.phase) * 0.05;
  ctx.rotate(sway);
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(3, 9, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  switch (kind) {
    case 'palms': drawPalm(ctx, biome); break;
    case 'pines': drawPine(ctx, biome); break;
    case 'cacti': drawCactus(ctx); break;
    case 'cranes': drawCrane(ctx, biome); break;
    case 'oaks': drawOak(ctx, biome); break;
    case 'lollipops': drawLollipop(ctx, item.variant); break;
    case 'basalt': drawBasalt(ctx, biome); break;
    case 'bamboo': drawBamboo(ctx); break;
    case 'crystals': drawCrystal(ctx, biome); break;
    case 'lighthouses': drawLighthouse(ctx); break;
    case 'acacias': drawAcacia(ctx); break;
    case 'mushrooms': drawMushroom(ctx, item.variant); break;
    case 'clouds': drawCloudPuff(ctx); break;
    default: drawOak(ctx, biome);
  }
  ctx.restore();
}

function drawPalm(ctx, biome) {
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.quadraticCurveTo(4, -8, 9, -20);
  ctx.stroke();
  ctx.strokeStyle = shade(biome.ground, -40);
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(9, -20);
    ctx.quadraticCurveTo(9 + Math.cos(angle) * 15, -26 + Math.sin(angle) * 6,
      9 + Math.cos(angle) * 24, -14 + Math.sin(angle) * 10);
    ctx.stroke();
  }
  ctx.fillStyle = '#6b4423';
  ctx.beginPath(); ctx.arc(6, -17, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(12, -16, 3.2, 0, Math.PI * 2); ctx.fill();
}

function drawPine(ctx, biome) {
  ctx.fillStyle = '#5a3d24';
  ctx.fillRect(-2.5, 2, 5, 10);
  const greens = ['#1e5c3a', '#26734a', '#2f8a58'];
  for (let layer = 0; layer < 3; layer += 1) {
    ctx.fillStyle = greens[layer];
    const width = 30 - layer * 7;
    const top = -34 + layer * 11;
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.lineTo(-width / 2, top + 18);
    ctx.lineTo(width / 2, top + 18);
    ctx.closePath();
    ctx.fill();
  }
  if (biome.id === 'frostpeak' || biome.id === 'aurora-fields') {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(-6, -24);
    ctx.lineTo(6, -24);
    ctx.closePath();
    ctx.fill();
  }
}

function drawCactus(ctx) {
  ctx.fillStyle = '#2e8b57';
  ctx.beginPath(); ctx.roundRect(-5, -26, 10, 38, 5); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-15, -16, 7, 16, 3.5); ctx.fill();
  ctx.beginPath(); ctx.roundRect(8, -20, 7, 18, 3.5); ctx.fill();
  ctx.fillStyle = '#ff8fa3';
  ctx.beginPath(); ctx.arc(0, -28, 4, 0, Math.PI * 2); ctx.fill();
}

function drawCrane(ctx, biome) {
  ctx.strokeStyle = biome.accent;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(0, 12); ctx.lineTo(0, -30);
  ctx.moveTo(-22, -30); ctx.lineTo(26, -30);
  ctx.moveTo(0, -38); ctx.lineTo(-22, -30);
  ctx.moveTo(0, -38); ctx.lineTo(26, -30);
  ctx.moveTo(18, -30); ctx.lineTo(18, -12);
  ctx.stroke();
  ctx.fillStyle = '#ffd60a';
  ctx.fillRect(12, -12, 12, 9);
  ctx.fillStyle = '#ffe66d';
  ctx.beginPath(); ctx.arc(0, -38, 3, 0, Math.PI * 2); ctx.fill();
}

function drawOak(ctx, biome) {
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(-3, -2, 6, 14);
  const greens = [shade(biome.ground, -34), shade(biome.ground, -12), shade(biome.ground, 16)];
  const blobs = [[0, -20, 17], [-13, -11, 12], [13, -11, 12], [0, -9, 13]];
  blobs.forEach(([x, y, r], i) => {
    ctx.fillStyle = greens[i % greens.length];
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.arc(-6, -24, 8, 0, Math.PI * 2); ctx.fill();
}

function drawLollipop(ctx, variant) {
  const colors = ['#ff5964', '#4cc9f0', '#ffb703', '#9b5de5'];
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, -12); ctx.stroke();
  ctx.fillStyle = colors[variant % colors.length];
  ctx.beginPath(); ctx.arc(0, -20, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -20, 8, 0.4, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -20, 4, Math.PI, Math.PI * 2.4);
  ctx.stroke();
}

function drawBasalt(ctx, biome) {
  const heights = [30, 42, 24];
  heights.forEach((height, i) => {
    const x = (i - 1) * 11;
    ctx.fillStyle = i === 1 ? '#3a3238' : '#4a4048';
    ctx.beginPath();
    ctx.moveTo(x - 6, 12);
    ctx.lineTo(x - 4, 12 - height);
    ctx.lineTo(x + 4, 12 - height);
    ctx.lineTo(x + 6, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = biome.accent;
    ctx.fillRect(x - 4, 10 - height, 8, 3);
  });
}

function drawBamboo(ctx) {
  for (let i = -1; i <= 1; i += 1) {
    ctx.strokeStyle = i === 0 ? '#4c956c' : '#74c69d';
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(i * 8, 12);
    ctx.lineTo(i * 10, -30 - Math.abs(i) * -6);
    ctx.stroke();
    ctx.strokeStyle = '#2d6a4f';
    ctx.lineWidth = 3;
    for (let leaf = 0; leaf < 3; leaf += 1) {
      const y = -18 - leaf * 8;
      ctx.beginPath();
      ctx.moveTo(i * 10, y);
      ctx.quadraticCurveTo(i * 10 + 12, y - 4, i * 10 + 18, y + 3);
      ctx.stroke();
    }
  }
}

function drawCrystal(ctx, biome) {
  const shards = [[0, 44, 11], [-13, 28, 8], [13, 32, 9]];
  for (const [x, height, width] of shards) {
    const gradient = ctx.createLinearGradient(x, 12 - height, x, 12);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.4, biome.accent);
    gradient.addColorStop(1, shade(biome.accent, -60));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(x, 12 - height);
    ctx.lineTo(x + width / 2, 12 - height * 0.4);
    ctx.lineTo(x + width / 3, 12);
    ctx.lineTo(x - width / 3, 12);
    ctx.lineTo(x - width / 2, 12 - height * 0.4);
    ctx.closePath();
    ctx.fill();
  }
}

function drawLighthouse(ctx) {
  ctx.fillStyle = '#f1fa8c';
  ctx.beginPath();
  ctx.moveTo(-7, 12); ctx.lineTo(-5, -22); ctx.lineTo(5, -22); ctx.lineTo(7, 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e63946';
  ctx.fillRect(-6.2, -8, 12.4, 8);
  ctx.fillRect(-5.4, -20, 10.8, 6);
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath(); ctx.arc(0, -26, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d3557';
  ctx.beginPath();
  ctx.moveTo(-7, -29); ctx.lineTo(0, -36); ctx.lineTo(7, -29);
  ctx.closePath(); ctx.fill();
}

function drawAcacia(ctx) {
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 12); ctx.lineTo(-2, -8);
  ctx.moveTo(-2, -8); ctx.lineTo(-16, -18);
  ctx.moveTo(-2, -8); ctx.lineTo(14, -19);
  ctx.stroke();
  ctx.fillStyle = '#7a8b2e';
  ctx.beginPath(); ctx.ellipse(0, -21, 27, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#93a83c';
  ctx.beginPath(); ctx.ellipse(-6, -24, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
}

function drawMushroom(ctx, variant) {
  const caps = ['#ef476f', '#9b5de5', '#ff8500', '#06d6a0'];
  ctx.fillStyle = '#fff3e0';
  ctx.beginPath(); ctx.roundRect(-5, -8, 10, 20, 4); ctx.fill();
  ctx.fillStyle = caps[variant % caps.length];
  ctx.beginPath();
  ctx.arc(0, -8, 17, Math.PI, 0);
  ctx.quadraticCurveTo(0, -1, -17, -8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [x, y, r] of [[-8, -16, 3], [4, -21, 4], [10, -13, 2.6]]) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCloudPuff(ctx) {
  ctx.fillStyle = 'rgba(255,255,255,0.94)';
  for (const [x, y, r] of [[0, -8, 16], [-15, -2, 11], [15, -2, 12], [0, 0, 13]]) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}
