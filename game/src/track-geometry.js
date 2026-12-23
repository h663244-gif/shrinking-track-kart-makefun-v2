// track-geometry.js — turns a cup seed into a closed racing circuit.
// The circuit is a Catmull-Rom spline through 18 control points (the 18
// named corners), sampled densely with arc-length lookup so karts can be
// positioned by (distance along track, lateral offset). The road half-width
// shrinks per lap: 100% -> 68% -> 42% of the full width.

import { SeededRandom, clamp, lerp, mixSeed } from './seeded-random.js';
import { CORNERS_PER_TRACK, LAP_WIDTH_FACTORS } from './content-catalog.js';

export const TRACK_BOUNDS = { x: 196, y: 64, width: 888, height: 592 };
export const FULL_HALF_WIDTH = 52;
const SAMPLE_COUNT = 1440;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

export function generateControlPoints(cup) {
  const rng = new SeededRandom(mixSeed(cup.seed, 4242));
  const cx = TRACK_BOUNDS.x + TRACK_BOUNDS.width / 2;
  const cy = TRACK_BOUNDS.y + TRACK_BOUNDS.height / 2;
  const baseRx = TRACK_BOUNDS.width / 2 - 78;
  const baseRy = TRACK_BOUNDS.height / 2 - 74;
  const phaseA = rng.range(0, Math.PI * 2);
  const phaseB = rng.range(0, Math.PI * 2);
  const wobbleA = rng.range(0.10, 0.22);
  const wobbleB = rng.range(0.05, 0.14);
  const squash = rng.range(0.9, 1.05);
  const points = [];
  for (let i = 0; i < CORNERS_PER_TRACK; i += 1) {
    const angle = (i / CORNERS_PER_TRACK) * Math.PI * 2;
    const radiusScale = 1 +
      Math.sin(angle * 2 + phaseA) * wobbleA +
      Math.sin(angle * 3 + phaseB) * wobbleB +
      rng.range(-0.045, 0.045);
    points.push({
      x: cx + Math.cos(angle) * baseRx * radiusScale,
      y: cy + Math.sin(angle) * baseRy * radiusScale * squash,
      cornerIndex: i,
    });
  }
  return points;
}

export function buildTrack(cup) {
  const control = generateControlPoints(cup);
  const samples = [];
  const perSegment = Math.floor(SAMPLE_COUNT / CORNERS_PER_TRACK);
  for (let seg = 0; seg < CORNERS_PER_TRACK; seg += 1) {
    const p0 = control[(seg - 1 + CORNERS_PER_TRACK) % CORNERS_PER_TRACK];
    const p1 = control[seg];
    const p2 = control[(seg + 1) % CORNERS_PER_TRACK];
    const p3 = control[(seg + 2) % CORNERS_PER_TRACK];
    for (let step = 0; step < perSegment; step += 1) {
      const point = catmullRom(p0, p1, p2, p3, step / perSegment);
      samples.push({ x: point.x, y: point.y, cornerIndex: seg });
    }
  }
  // Arc lengths, tangents, normals, curvature.
  let totalLength = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const next = samples[(i + 1) % samples.length];
    const dx = next.x - samples[i].x;
    const dy = next.y - samples[i].y;
    samples[i].segmentLength = Math.hypot(dx, dy);
    samples[i].distance = totalLength;
    totalLength += samples[i].segmentLength;
  }
  for (let i = 0; i < samples.length; i += 1) {
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const next = samples[(i + 1) % samples.length];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    samples[i].tangentX = tx;
    samples[i].tangentY = ty;
    samples[i].normalX = -ty;
    samples[i].normalY = tx;
    samples[i].heading = Math.atan2(ty, tx);
  }
  for (let i = 0; i < samples.length; i += 1) {
    const prev = samples[(i - 6 + samples.length) % samples.length];
    const next = samples[(i + 6) % samples.length];
    let turn = next.heading - prev.heading;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    samples[i].curvature = turn;
  }
  const track = {
    cup,
    control,
    samples,
    totalLength,
    fullHalfWidth: FULL_HALF_WIDTH,
    startDistance: 0,
    shortcutGateDistance: totalLength * cup.shortcutGateFraction,
    itemBoxSpots: cup.itemBoxes.map((box) => ({
      number: box.number,
      distance: totalLength * box.atFraction,
      lateralLane: box.lateralLane,
    })),
    cornerDistances: control.map((point, i) => {
      const sample = samples[i * perSegment];
      return { cornerIndex: i, distance: sample.distance, x: point.x, y: point.y };
    }),
  };
  return track;
}

export function halfWidthForLap(lap) {
  const factor = LAP_WIDTH_FACTORS[clamp(lap - 1, 0, LAP_WIDTH_FACTORS.length - 1)];
  return FULL_HALF_WIDTH * factor;
}

export function widthFactorForLap(lap) {
  return LAP_WIDTH_FACTORS[clamp(lap - 1, 0, LAP_WIDTH_FACTORS.length - 1)];
}

export function sampleAtDistance(track, distance) {
  const total = track.totalLength;
  let wrapped = distance % total;
  if (wrapped < 0) wrapped += total;
  const samples = track.samples;
  let low = 0;
  let high = samples.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high + 1) / 2);
    if (samples[mid].distance <= wrapped) low = mid;
    else high = mid - 1;
  }
  const current = samples[low];
  const next = samples[(low + 1) % samples.length];
  const span = current.segmentLength || 1;
  const t = clamp((wrapped - current.distance) / span, 0, 1);
  let heading = current.heading;
  let turn = next.heading - current.heading;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  heading += turn * t;
  return {
    x: lerp(current.x, next.x, t),
    y: lerp(current.y, next.y, t),
    tangentX: Math.cos(heading),
    tangentY: Math.sin(heading),
    normalX: -Math.sin(heading),
    normalY: Math.cos(heading),
    heading,
    curvature: lerp(current.curvature, next.curvature, t),
    cornerIndex: current.cornerIndex,
  };
}

export function positionOnTrack(track, distance, lateral) {
  const sample = sampleAtDistance(track, distance);
  return {
    x: sample.x + sample.normalX * lateral,
    y: sample.y + sample.normalY * lateral,
    heading: sample.heading,
    curvature: sample.curvature,
    cornerIndex: sample.cornerIndex,
    sample,
  };
}

export function racingLineLateral(track, distance, lap) {
  // Aim for the inside of the upcoming bend, scaled by current road width.
  const ahead = sampleAtDistance(track, distance + 90);
  const half = halfWidthForLap(lap);
  return clamp(-ahead.curvature * half * 2.6, -half * 0.72, half * 0.72);
}

export function cornerAtDistance(track, distance) {
  const sample = sampleAtDistance(track, distance);
  return track.cup.corners[sample.cornerIndex];
}

export function distanceDelta(track, from, to) {
  // Signed shortest forward distance from `from` to `to` along the loop.
  const total = track.totalLength;
  let delta = (to - from) % total;
  if (delta < 0) delta += total;
  return delta;
}

export function gridSlot(track, slotIndex) {
  // Two staggered columns behind the finish line, spread far enough apart
  // that every kart reads as its own big shape on the cover.
  const row = Math.floor(slotIndex / 2);
  const column = slotIndex % 2;
  const distance = track.totalLength - 26 - row * 58;
  const lateral = column === 0 ? -FULL_HALF_WIDTH * 0.46 : FULL_HALF_WIDTH * 0.46;
  return { distance, lateral, row, column };
}

export function trackOutlinePoints(track, halfWidth, side) {
  const points = [];
  const step = 6;
  for (let i = 0; i < track.samples.length; i += step) {
    const sample = track.samples[i];
    points.push({
      x: sample.x + sample.normalX * halfWidth * side,
      y: sample.y + sample.normalY * halfWidth * side,
    });
  }
  return points;
}

export function isInsideShrunkRoad(lateral, lap) {
  return Math.abs(lateral) <= halfWidthForLap(lap);
}

export function offRoadDepth(lateral, lap) {
  return Math.max(0, Math.abs(lateral) - halfWidthForLap(lap));
}
