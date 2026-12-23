// item-system.js — pickups, two-slot inventory and the fusion system.
// Every kart carries two item slots. Holding two items and pressing the
// fusion key welds them into a stronger fused item (boost+boost = comet
// boost, shell+magnet = homing shell, and so on). Item boxes respawn,
// shrink with the road each lap, and grant comeback-weighted rolls.

import { SeededRandom, clamp } from './seeded-random.js';

export const ITEM_KINDS = {
  boost: {
    id: 'boost', label: 'Boost', icon: '🚀', color: '#ffb703',
    description: 'Burst of speed for 1.6s.',
  },
  shell: {
    id: 'shell', label: 'Shell', icon: '🐚', color: '#06d6a0',
    description: 'Fires forward; spins the first kart it meets.',
  },
  banana: {
    id: 'banana', label: 'Peel', icon: '🍌', color: '#fee440',
    description: 'Drops a peel behind you.',
  },
  shield: {
    id: 'shield', label: 'Shield', icon: '🛡', color: '#4cc9f0',
    description: 'Blocks one hit for 8s.',
  },
  magnet: {
    id: 'magnet', label: 'Magnet', icon: '🧲', color: '#f15bb5',
    description: 'Drags the kart ahead toward you and steals speed.',
  },
  star: {
    id: 'star', label: 'Star', icon: '⭐', color: '#ffd60a',
    description: 'Invincible and fast for 4s; bumps rivals aside.',
  },
};

export const FUSED_ITEMS = {
  'boost+boost': {
    id: 'comet-boost', label: 'COMET BOOST', icon: '☄', color: '#ff8500',
    description: 'Fused: 3.4s of comet speed with a fire trail.',
  },
  'boost+star': {
    id: 'supernova', label: 'SUPERNOVA', icon: '💥', color: '#ff3d00',
    description: 'Fused: invincible comet that shoves everyone aside.',
  },
  'magnet+shell': {
    id: 'homing-shell', label: 'HOMING SHELL', icon: '🎯', color: '#06d6a0',
    description: 'Fused: a shell that hunts the kart ahead.',
  },
  'shell+shell': {
    id: 'triple-shell', label: 'TRIPLE SHELL', icon: '🌀', color: '#2a9d8f',
    description: 'Fused: three shells in a fan.',
  },
  'banana+banana': {
    id: 'peel-fortress', label: 'PEEL FORTRESS', icon: '🏰', color: '#e9c46a',
    description: 'Fused: a wall of five peels across the road.',
  },
  'shield+shield': {
    id: 'aegis', label: 'AEGIS', icon: '🔰', color: '#4361ee',
    description: 'Fused: double shield that reflects shells.',
  },
  'magnet+magnet': {
    id: 'gravity-well', label: 'GRAVITY WELL', icon: '🕳', color: '#9b5de5',
    description: 'Fused: drags every rival within range backward.',
  },
  'star+star': {
    id: 'galaxy-star', label: 'GALAXY STAR', icon: '🌌', color: '#7209b7',
    description: 'Fused: 7s of unstoppable galaxy speed.',
  },
};

export function fusionResult(first, second) {
  if (!first || !second) return null;
  const keyA = `${first}+${second}`;
  const keyB = `${second}+${first}`;
  if (FUSED_ITEMS[keyA]) return FUSED_ITEMS[keyA];
  if (FUSED_ITEMS[keyB]) return FUSED_ITEMS[keyB];
  // Any other pair fuses into an overcharged version of the first item.
  const base = ITEM_KINDS[first];
  return {
    id: `overcharged-${first}`,
    label: `OVERCHARGED ${base.label.toUpperCase()}`,
    icon: '⚡',
    color: '#ffffff',
    description: `Fused: ${base.description} Twice as strong.`,
    overchargedFrom: first,
  };
}

export function canFuse(slots) {
  return Boolean(slots[0] && slots[1]);
}

const COMEBACK_TABLE = [
  // [placeFrom, placeTo, weights] — trailing karts roll stronger items.
  { from: 1, to: 2, weights: { banana: 34, shell: 26, shield: 24, boost: 12, magnet: 4, star: 0 } },
  { from: 3, to: 5, weights: { banana: 16, shell: 26, shield: 18, boost: 28, magnet: 10, star: 2 } },
  { from: 6, to: 9, weights: { banana: 8, shell: 18, shield: 12, boost: 36, magnet: 18, star: 8 } },
  { from: 10, to: 12, weights: { banana: 4, shell: 10, shield: 8, boost: 38, magnet: 22, star: 18 } },
];

export function rollItem(rng, place) {
  const row = COMEBACK_TABLE.find((entry) => place >= entry.from && place <= entry.to) ||
    COMEBACK_TABLE[COMEBACK_TABLE.length - 1];
  const entries = Object.entries(row.weights)
    .filter(([, weight]) => weight > 0)
    .map(([value, weight]) => ({ value, weight }));
  return rng.pickWeighted(entries);
}

export class ItemBoxField {
  constructor(track) {
    this.boxes = track.itemBoxSpots.map((spot) => ({
      number: spot.number,
      distance: spot.distance,
      lateralLane: spot.lateralLane,
      active: true,
      respawnAt: 0,
      spinPhase: spot.number * 0.7,
    }));
  }

  update(now) {
    for (const box of this.boxes) {
      if (!box.active && now >= box.respawnAt) box.active = true;
    }
  }

  tryPickup(kartDistance, kartLateral, halfWidth, now) {
    for (const box of this.boxes) {
      if (!box.active) continue;
      const boxLateral = box.lateralLane * halfWidth;
      const alongGap = Math.abs(wrapGap(kartDistance, box.distance));
      if (alongGap < 30 && Math.abs(kartLateral - boxLateral) < 30) {
        box.active = false;
        box.respawnAt = now + 6;
        return box;
      }
    }
    return null;
  }

  activeCount() {
    return this.boxes.filter((box) => box.active).length;
  }
}

function wrapGap(a, b) {
  // Caller passes distances on the same lap scale; plain difference is fine
  // because boxes repeat every lap at the same circuit distance.
  return a - b;
}

export class KartInventory {
  constructor() {
    this.slots = [null, null];
    this.fused = null;
  }

  get isFull() {
    return Boolean(this.slots[0] && this.slots[1]) || Boolean(this.fused);
  }

  get heldLabel() {
    if (this.fused) return this.fused.label;
    const held = this.slots.filter(Boolean);
    return held.length ? held.map((id) => ITEM_KINDS[id].label).join(' + ') : '—';
  }

  add(itemId) {
    if (this.fused) return false;
    if (!this.slots[0]) { this.slots[0] = itemId; return true; }
    if (!this.slots[1]) { this.slots[1] = itemId; return true; }
    return false;
  }

  fuse() {
    if (!canFuse(this.slots)) return null;
    this.fused = fusionResult(this.slots[0], this.slots[1]);
    this.slots = [null, null];
    return this.fused;
  }

  takeNext() {
    if (this.fused) {
      const item = this.fused;
      this.fused = null;
      return item;
    }
    if (this.slots[0]) {
      const id = this.slots[0];
      this.slots[0] = this.slots[1];
      this.slots[1] = null;
      return ITEM_KINDS[id];
    }
    return null;
  }

  clear() {
    this.slots = [null, null];
    this.fused = null;
  }
}

export function drawItemBox(ctx, x, y, size, time, phase, accent) {
  ctx.save();
  ctx.translate(x, y);
  const bob = Math.sin(time * 3 + phase) * 3;
  ctx.translate(0, bob);
  ctx.rotate(Math.sin(time * 2 + phase) * 0.16);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 1.5);
  glow.addColorStop(0, 'rgba(255,240,180,0.85)');
  glow.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, size * 1.5, 0, Math.PI * 2);
  ctx.fill();
  const half = size / 2;
  const gradient = ctx.createLinearGradient(-half, -half, half, half);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.45, accent);
  gradient.addColorStop(1, '#7a4fd0');
  ctx.fillStyle = gradient;
  roundRectPath(ctx, -half, -half, size, size, size * 0.22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(size * 0.72)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 1);
  ctx.restore();
}

export function roundRectPath(ctx, x, y, width, height, radius) {
  const r = clamp(radius, 0, Math.min(width, height) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.arcTo(x + width, y, x + width, y + r, r);
  ctx.lineTo(x + width, y + height - r);
  ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
  ctx.lineTo(x + r, y + height);
  ctx.arcTo(x, y + height, x, y + height - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

export function itemRouletteFrames(rng, finalItem, frames = 14) {
  const ids = Object.keys(ITEM_KINDS);
  const sequence = [];
  for (let i = 0; i < frames; i += 1) sequence.push(rng.pick(ids));
  sequence.push(finalItem);
  return sequence;
}

export function drawItemIcon(ctx, itemId, x, y, size) {
  // Hand-drawn icons so they render identically in every browser,
  // with no emoji-font dependency.
  ctx.save();
  ctx.translate(x, y);
  const s = size;
  if (itemId === 'boost') {
    const flame = ctx.createLinearGradient(0, s, 0, -s);
    flame.addColorStop(0, '#ff3d00');
    flame.addColorStop(0.55, '#ff8500');
    flame.addColorStop(1, '#ffd60a');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.85, -s * 0.1, s * 0.45, s * 0.75);
    ctx.quadraticCurveTo(s * 0.2, s * 0.45, 0, s * 0.9);
    ctx.quadraticCurveTo(-s * 0.2, s * 0.45, -s * 0.45, s * 0.75);
    ctx.quadraticCurveTo(-s * 0.85, -s * 0.1, 0, -s);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.35, s * 0.28, s * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === 'shell') {
    ctx.fillStyle = '#06d6a0';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.95, s * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,60,40,0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.55, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, s * 0.26, 0, Math.PI * 2); ctx.stroke();
  } else if (itemId === 'banana') {
    ctx.strokeStyle = '#fee440';
    ctx.lineWidth = s * 0.42;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -s * 0.25, s * 0.72, Math.PI * 0.15, Math.PI * 0.9);
    ctx.stroke();
    ctx.strokeStyle = '#e9c46a';
    ctx.lineWidth = s * 0.16;
    ctx.beginPath();
    ctx.arc(0, -s * 0.25, s * 0.72, Math.PI * 0.3, Math.PI * 0.75);
    ctx.stroke();
  } else if (itemId === 'shield') {
    ctx.fillStyle = '#4cc9f0';
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.8, -s * 0.7, s * 0.8, -s * 0.1);
    ctx.quadraticCurveTo(s * 0.8, s * 0.6, 0, s);
    ctx.quadraticCurveTo(-s * 0.8, s * 0.6, -s * 0.8, -s * 0.1);
    ctx.quadraticCurveTo(-s * 0.8, -s * 0.7, 0, -s);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.55);
    ctx.lineTo(s * 0.18, -s * 0.12);
    ctx.lineTo(s * 0.55, -s * 0.12);
    ctx.lineTo(s * 0.26, s * 0.12);
    ctx.lineTo(s * 0.36, s * 0.52);
    ctx.lineTo(0, s * 0.28);
    ctx.lineTo(-s * 0.36, s * 0.52);
    ctx.lineTo(-s * 0.26, s * 0.12);
    ctx.lineTo(-s * 0.55, -s * 0.12);
    ctx.lineTo(-s * 0.18, -s * 0.12);
    ctx.closePath();
    ctx.fill();
  } else if (itemId === 'magnet') {
    ctx.strokeStyle = '#f15bb5';
    ctx.lineWidth = s * 0.44;
    ctx.beginPath();
    ctx.arc(0, -s * 0.1, s * 0.58, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-s * 0.8, -s * 0.12, s * 0.44, s * 0.5);
    ctx.fillRect(s * 0.36, -s * 0.12, s * 0.44, s * 0.5);
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 2.4;
    for (const dx of [-s * 0.58, s * 0.58]) {
      ctx.beginPath();
      ctx.moveTo(dx, s * 0.55);
      ctx.lineTo(dx, s * 0.92);
      ctx.stroke();
    }
  } else if (itemId === 'star') {
    ctx.fillStyle = '#ffd60a';
    ctx.strokeStyle = '#ff8500';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const radius = i % 2 === 0 ? s : s * 0.45;
      const angle = -Math.PI / 2 + i * (Math.PI / 5);
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(s * 1.5)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 0);
  }
  ctx.restore();
}

export { SeededRandom };
