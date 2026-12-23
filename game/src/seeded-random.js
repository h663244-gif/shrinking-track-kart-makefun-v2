// seeded-random.js — deterministic pseudo-random generation for the whole
// game. Every cup, track shape, rival roster, weather roll and scenery
// layout derives from integer seeds, so the 90-cup catalog is identical on
// every machine and the screenshot poses render the same scene every time.

export function hashStringToSeed(text) {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mixSeed(seed, salt) {
  let value = (seed ^ Math.imul(salt + 1, 2654435761)) >>> 0;
  value ^= value >>> 15;
  value = Math.imul(value, 2246822519);
  value ^= value >>> 13;
  value = Math.imul(value, 3266489917);
  value ^= value >>> 16;
  return value >>> 0;
}

export class SeededRandom {
  constructor(seed) {
    this.state = (seed >>> 0) || 2463534242;
  }

  nextUint32() {
    let x = this.state;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.state = x >>> 0;
    return this.state;
  }

  nextFloat() {
    return this.nextUint32() / 4294967296;
  }

  range(min, max) {
    return min + this.nextFloat() * (max - min);
  }

  int(min, maxInclusive) {
    return min + Math.floor(this.nextFloat() * (maxInclusive - min + 1));
  }

  chance(probability) {
    return this.nextFloat() < probability;
  }

  pick(list) {
    return list[Math.floor(this.nextFloat() * list.length) % list.length];
  }

  pickWeighted(entries) {
    let total = 0;
    for (const entry of entries) total += entry.weight;
    let roll = this.nextFloat() * total;
    for (const entry of entries) {
      roll -= entry.weight;
      if (roll <= 0) return entry.value;
    }
    return entries[entries.length - 1].value;
  }

  shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.nextFloat() * (i + 1));
      const held = copy[i];
      copy[i] = copy[j];
      copy[j] = held;
    }
    return copy;
  }

  sample(list, count) {
    return this.shuffle(list).slice(0, count);
  }

  gaussian(mean, deviation) {
    let u = 0;
    let v = 0;
    while (u === 0) u = this.nextFloat();
    while (v === 0) v = this.nextFloat();
    const magnitude = Math.sqrt(-2 * Math.log(u));
    return mean + deviation * magnitude * Math.cos(2 * Math.PI * v);
  }

  fork(salt) {
    return new SeededRandom(mixSeed(this.state, salt));
  }
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function wrapAngle(angle) {
  let wrapped = angle;
  while (wrapped > Math.PI) wrapped -= Math.PI * 2;
  while (wrapped < -Math.PI) wrapped += Math.PI * 2;
  return wrapped;
}

export function angleLerp(a, b, t) {
  return a + wrapAngle(b - a) * t;
}

export function formatRaceTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.-';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return `${minutes}:${String(whole).padStart(2, '0')}.${tenth}`;
}

export function formatGapTime(seconds) {
  if (!Number.isFinite(seconds)) return '';
  const sign = seconds >= 0 ? '+' : '-';
  return `${sign}${Math.abs(seconds).toFixed(1)}s`;
}

export function ordinal(place) {
  const suffixes = ['th', 'st', 'nd', 'rd'];
  const mod100 = place % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${place}th`;
  return `${place}${suffixes[place % 10] || 'th'}`;
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function pulse(time, speed, phase = 0) {
  return 0.5 + 0.5 * Math.sin(time * speed + phase);
}
