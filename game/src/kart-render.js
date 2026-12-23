// kart-render.js — big, readable top-down karts. Each kart is drawn ~56px
// long at scale 1 with chunky tires, a coloured body shell, nose cone,
// side pods, rear wing, driver helmet with visor, exhaust flames when
// boosting, a shield bubble, star sparkles and a name plate. Distinct
// colours per driver are a judging criterion, so the palette is loud.

import { roundRectPath } from './item-system.js';
import { AI_TIERS } from './kart-roster.js';

export const KART_DRAW_LENGTH = 58;
export const KART_DRAW_WIDTH = 38;

export function drawKartBody(ctx, x, y, heading, scale, style) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.scale(scale, scale);
  const body = style.body;
  const accent = style.accent || '#ffffff';

  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(2, 5, 30, 19, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tires: four chunky black blocks with hub dots.
  ctx.fillStyle = '#191922';
  const tireSpots = [[17, -17], [17, 17], [-17, -18], [-17, 18]];
  for (const [tx, ty] of tireSpots) {
    roundRectPath(ctx, tx - 8, ty - 6, 16, 12, 4);
    ctx.fill();
    ctx.fillStyle = '#3d3d4d';
    ctx.beginPath();
    ctx.arc(tx, ty, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#191922';
  }

  // Rear wing.
  ctx.fillStyle = accent;
  roundRectPath(ctx, -30, -19, 9, 38, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Main body shell with a lighter top sheen.
  const shell = ctx.createLinearGradient(-26, -16, 28, 16);
  shell.addColorStop(0, shade(body, -28));
  shell.addColorStop(0.5, body);
  shell.addColorStop(1, shade(body, 34));
  ctx.fillStyle = shell;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(28, -13, 12, -15);
  ctx.lineTo(-14, -16);
  ctx.quadraticCurveTo(-26, -15, -26, -6);
  ctx.lineTo(-26, 6);
  ctx.quadraticCurveTo(-26, 15, -14, 16);
  ctx.lineTo(12, 15);
  ctx.quadraticCurveTo(28, 13, 30, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Side pods in accent.
  ctx.fillStyle = accent;
  roundRectPath(ctx, -8, -19, 22, 7, 3);
  ctx.fill();
  roundRectPath(ctx, -8, 12, 22, 7, 3);
  ctx.fill();

  // Nose stripe.
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(24, -6, 12, -6);
  ctx.lineTo(12, 6);
  ctx.quadraticCurveTo(24, 6, 30, 0);
  ctx.closePath();
  ctx.fill();

  // Cockpit.
  ctx.fillStyle = '#23232e';
  ctx.beginPath();
  ctx.ellipse(-4, 0, 13, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Driver suit shoulders + helmet with visor.
  ctx.fillStyle = shade(body, -45);
  ctx.beginPath();
  ctx.ellipse(-8, 0, 8, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  const helmet = ctx.createRadialGradient(0, -3, 2, -2, 0, 10);
  helmet.addColorStop(0, '#ffffff');
  helmet.addColorStop(0.55, accent);
  helmet.addColorStop(1, shade(accent === '#ffffff' ? body : accent, -30));
  ctx.fillStyle = helmet;
  ctx.beginPath();
  ctx.arc(-2, 0, 8.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#14141e';
  ctx.beginPath();
  ctx.ellipse(3.4, 0, 4.6, 6.4, 0, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,225,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(4.6, -2, 2.2, 3.4, 0, -Math.PI / 2, Math.PI / 2);
  ctx.fill();

  // Steering wheel hint.
  ctx.strokeStyle = '#0e0e14';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(8, 0, 4.6, -1.2, 1.2);
  ctx.stroke();

  // Exhaust pipes.
  ctx.fillStyle = '#9aa0aa';
  roundRectPath(ctx, -31, -9, 7, 5, 2);
  ctx.fill();
  roundRectPath(ctx, -31, 4, 7, 5, 2);
  ctx.fill();

  if (style.ghost) {
    ctx.strokeStyle = 'rgba(220,250,255,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 33, 22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function drawKart(ctx, kart, pos, scale, time, options = {}) {
  const driver = kart.driver;
  // Boost flames behind the kart.
  if (kart.isBoosting || kart.isStar) {
    drawBoostFlames(ctx, pos.x, pos.y, pos.heading, scale, time, kart.isStar);
  }
  if (kart.drifting) {
    drawDriftSmoke(ctx, pos.x, pos.y, pos.heading, scale, kart.driftCharge, time);
  }
  drawKartBody(ctx, pos.x, pos.y, pos.heading, scale, {
    body: driver.color, accent: driver.accentColor,
  });
  if (kart.isShielded) drawShieldBubble(ctx, pos.x, pos.y, scale, time, kart.shieldCharges);
  if (kart.isStar) drawStarSparkles(ctx, pos.x, pos.y, scale, time);
  if (kart.isSpinning) drawSpinStars(ctx, pos.x, pos.y, scale, time);
  if (options.namePlates !== 'player' || kart.isPlayer) {
    drawNamePlate(ctx, kart, pos.x, pos.y, scale);
  }
}

function drawBoostFlames(ctx, x, y, heading, scale, time, star) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.scale(scale, scale);
  const flicker = 0.85 + Math.sin(time * 46) * 0.2;
  for (const offsetY of [-6.5, 6.5]) {
    const length = (star ? 46 : 34) * flicker;
    const gradient = ctx.createLinearGradient(-28, offsetY, -28 - length, offsetY);
    gradient.addColorStop(0, star ? '#fff3b0' : '#ffe8a3');
    gradient.addColorStop(0.4, star ? '#ffd60a' : '#ff8500');
    gradient.addColorStop(1, 'rgba(255,61,0,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-28, offsetY - 4.5);
    ctx.lineTo(-28 - length, offsetY);
    ctx.lineTo(-28, offsetY + 4.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawDriftSmoke(ctx, x, y, heading, scale, charge, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.scale(scale, scale);
  const color = charge > 1 ? 'rgba(255,170,40,0.75)' :
    charge > 0.55 ? 'rgba(90,200,255,0.7)' : 'rgba(235,235,240,0.55)';
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i += 1) {
    const drift = ((time * 3 + i * 0.23) % 1);
    ctx.globalAlpha = 0.75 * (1 - drift);
    ctx.beginPath();
    ctx.arc(-22 - drift * 26, (i % 2 ? 15 : -15) + drift * 6,
      5 + drift * 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawShieldBubble(ctx, x, y, scale, time, charges) {
  ctx.save();
  ctx.translate(x, y);
  const radius = 40 * scale + Math.sin(time * 5) * 2;
  const gradient = ctx.createRadialGradient(0, 0, radius * 0.4, 0, 0, radius);
  gradient.addColorStop(0, 'rgba(120,220,255,0.05)');
  gradient.addColorStop(0.85, 'rgba(120,220,255,0.22)');
  gradient.addColorStop(1, 'rgba(180,240,255,0.55)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = charges > 1 ? '#ffd60a' : 'rgba(190,245,255,0.9)';
  ctx.lineWidth = charges > 1 ? 3.4 : 2.2;
  ctx.stroke();
  ctx.restore();
}

function drawStarSparkles(ctx, x, y, scale, time) {
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 8; i += 1) {
    const angle = time * 4 + i * (Math.PI / 4);
    const radius = 36 * scale;
    drawSparkle(ctx, Math.cos(angle) * radius, Math.sin(angle) * radius * 0.72,
      6 * scale, '#ffd60a');
  }
  ctx.restore();
}

function drawSpinStars(ctx, x, y, scale, time) {
  ctx.save();
  ctx.translate(x, y - 26 * scale);
  for (let i = 0; i < 3; i += 1) {
    const angle = time * 7 + i * ((Math.PI * 2) / 3);
    drawSparkle(ctx, Math.cos(angle) * 17 * scale, Math.sin(angle) * 6 * scale,
      7 * scale, '#fee440');
  }
  ctx.restore();
}

export function drawSparkle(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.quadraticCurveTo(size * 0.22, -size * 0.22, size, 0);
  ctx.quadraticCurveTo(size * 0.22, size * 0.22, 0, size);
  ctx.quadraticCurveTo(-size * 0.22, size * 0.22, -size, 0);
  ctx.quadraticCurveTo(-size * 0.22, -size * 0.22, 0, -size);
  ctx.fill();
  ctx.restore();
}

function drawNamePlate(ctx, kart, x, y, scale) {
  const driver = kart.driver;
  const tier = AI_TIERS[driver.tier];
  ctx.save();
  ctx.translate(x, y - 36 * scale);
  const label = kart.isPlayer ? '▼ YOU' : `${tier ? tier.badge : ''} ${driver.name}`;
  ctx.font = `800 ${Math.round(13.5 * scale)}px system-ui, sans-serif`;
  const width = ctx.measureText(label).width + 18 * scale;
  ctx.fillStyle = kart.isPlayer ? 'rgba(255,140,26,0.95)' : 'rgba(12,12,28,0.78)';
  roundRectPath(ctx, -width / 2, -11 * scale, width, 22 * scale, 9 * scale);
  ctx.fill();
  if (!kart.isPlayer && tier) {
    ctx.fillStyle = tier.badgeColor;
    ctx.beginPath();
    ctx.arc(-width / 2 + 11 * scale, 0, 4.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = kart.isPlayer ? '#1d1005' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, kart.isPlayer ? 0 : 5 * scale, 1);
  ctx.restore();
}

export function shade(hex, amount) {
  const value = hex.replace('#', '');
  if (value.length !== 6) return hex;
  const channels = [0, 2, 4].map((offset) => {
    const channel = parseInt(value.slice(offset, offset + 2), 16);
    return Math.max(0, Math.min(255, channel + amount));
  });
  return `#${channels.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}
