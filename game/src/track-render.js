// track-render.js — the road itself. The cover shot draws all three lap
// widths nested inside each other (100% outer ribbon, 68% middle, 42%
// inner) with big labels, so the shrinking mechanic reads at thumbnail
// size. In a race the current width is solid asphalt and the other widths
// show as ghost outlines. Finish arch, checkered line, grid slots,
// shortcut gate and corner signs all live here.

import { FULL_HALF_WIDTH, halfWidthForLap, positionOnTrack, sampleAtDistance } from './track-geometry.js';
import { LAP_WIDTH_FACTORS, LAP_WIDTH_LABELS } from './content-catalog.js';
import { shade } from './kart-render.js';
import { roundRectPath } from './item-system.js';

function traceRibbon(ctx, track, halfWidth) {
  const step = 4;
  ctx.beginPath();
  for (let i = 0; i < track.samples.length; i += step) {
    const sample = track.samples[i];
    const x = sample.x + sample.normalX * halfWidth;
    const y = sample.y + sample.normalY * halfWidth;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  for (let i = track.samples.length - 1; i >= 0; i -= step) {
    const sample = track.samples[i];
    const x = sample.x - sample.normalX * halfWidth;
    const y = sample.y - sample.normalY * halfWidth;
    if (i === track.samples.length - 1) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function fillRibbon(ctx, track, halfWidth, fillStyle) {
  ctx.save();
  traceRibbon(ctx, track, halfWidth);
  ctx.fillStyle = fillStyle;
  ctx.fill('evenodd');
  ctx.restore();
}

function strokeRibbonEdges(ctx, track, halfWidth, style, lineWidth, dash = []) {
  ctx.save();
  ctx.strokeStyle = style;
  ctx.lineWidth = lineWidth;
  ctx.setLineDash(dash);
  for (const side of [1, -1]) {
    ctx.beginPath();
    const step = 4;
    for (let i = 0; i <= track.samples.length; i += step) {
      const sample = track.samples[i % track.samples.length];
      const x = sample.x + sample.normalX * halfWidth * side;
      const y = sample.y + sample.normalY * halfWidth * side;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

function drawCenterDashes(ctx, track, color, width, dashLength, gapLength, offset = 0) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash([dashLength, gapLength]);
  ctx.lineDashOffset = offset;
  ctx.beginPath();
  const step = 4;
  for (let i = 0; i <= track.samples.length; i += step) {
    const sample = track.samples[i % track.samples.length];
    if (i === 0) ctx.moveTo(sample.x, sample.y);
    else ctx.lineTo(sample.x, sample.y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawKerbStripes(ctx, track, halfWidth, biome) {
  // Alternating accent/white kerb blocks just outside the road edge.
  ctx.save();
  const step = 14;
  for (let i = 0; i < track.samples.length; i += step) {
    const sample = track.samples[i];
    const next = track.samples[(i + step) % track.samples.length];
    for (const side of [1, -1]) {
      const ax = sample.x + sample.normalX * (halfWidth + 3) * side;
      const ay = sample.y + sample.normalY * (halfWidth + 3) * side;
      const bx = next.x + next.normalX * (halfWidth + 3) * side;
      const by = next.y + next.normalY * (halfWidth + 3) * side;
      const cx = next.x + next.normalX * (halfWidth + 11) * side;
      const cy = next.y + next.normalY * (halfWidth + 11) * side;
      const dx = sample.x + sample.normalX * (halfWidth + 11) * side;
      const dy = sample.y + sample.normalY * (halfWidth + 11) * side;
      ctx.fillStyle = (Math.floor(i / step) % 2 === 0) ? biome.accent : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.lineTo(dx, dy);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawNestedShrinkRibbons(ctx, track, biome, time) {
  // Cover mode: three nested ribbons, darkest outside, brightest inside.
  const shades = [shade(biome.road, -34), biome.road, shade(biome.road, 40)];
  for (let lap = 0; lap < 3; lap += 1) {
    const halfWidth = FULL_HALF_WIDTH * LAP_WIDTH_FACTORS[lap];
    fillRibbon(ctx, track, halfWidth, shades[lap]);
  }
  drawKerbStripes(ctx, track, FULL_HALF_WIDTH, biome);
  // Dashed boundaries between the lap widths.
  strokeRibbonEdges(ctx, track, FULL_HALF_WIDTH * LAP_WIDTH_FACTORS[1],
    '#ffd60a', 4, [16, 11]);
  strokeRibbonEdges(ctx, track, FULL_HALF_WIDTH * LAP_WIDTH_FACTORS[2],
    '#ff8500', 4, [12, 9]);
  strokeRibbonEdges(ctx, track, FULL_HALF_WIDTH, biome.roadEdge, 5);
  drawCenterDashes(ctx, track, 'rgba(255,214,64,0.9)', 5, 26, 20, -time * 30);
}

export function drawShrinkWidthLabels(ctx, track) {
  const spots = [0.22, 0.40, 0.66];
  const colors = ['#ffffff', '#ffd60a', '#ff8500'];
  for (let lap = 0; lap < 3; lap += 1) {
    const pos = positionOnTrack(track, track.totalLength * spots[lap],
      FULL_HALF_WIDTH * LAP_WIDTH_FACTORS[lap] + 26);
    const label = `LAP ${lap + 1} · ${LAP_WIDTH_LABELS[lap]}`;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.font = '900 21px system-ui, sans-serif';
    const width = ctx.measureText(label).width + 24;
    ctx.fillStyle = 'rgba(16,8,36,0.92)';
    roundRectPath(ctx, -width / 2, -17, width, 34, 10);
    ctx.fill();
    ctx.strokeStyle = colors[lap];
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = colors[lap];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 1);
    ctx.restore();
  }
}

export function drawRaceRoad(ctx, track, biome, currentLap, time) {
  // Ghost outlines of the other lap widths first.
  for (let lap = 1; lap <= 3; lap += 1) {
    if (lap === currentLap) continue;
    strokeRibbonEdges(ctx, track, halfWidthForLap(lap),
      lap < currentLap ? 'rgba(255,255,255,0.30)' : 'rgba(255,133,0,0.75)',
      3, [13, 10]);
  }
  const halfWidth = halfWidthForLap(currentLap);
  // Apron of packed dirt where the road used to be.
  if (currentLap > 1) {
    fillRibbon(ctx, track, FULL_HALF_WIDTH, 'rgba(120,86,50,0.55)');
  }
  fillRibbon(ctx, track, halfWidth, biome.road);
  drawKerbStripes(ctx, track, halfWidth, biome);
  strokeRibbonEdges(ctx, track, halfWidth, biome.roadEdge, 5);
  drawCenterDashes(ctx, track, 'rgba(255,214,64,0.85)', 5, 26, 20, -time * 24);
  // Tire scuff arcs on the racing line.
  ctx.save();
  ctx.globalAlpha = 0.14;
  strokeRibbonEdges(ctx, track, halfWidth * 0.45, '#000000', 9, [60, 90]);
  ctx.restore();
}

export function drawFinishLineAndArch(ctx, track, biome, time, scale = 1) {
  const start = sampleAtDistance(track, 0);
  const halfWidth = FULL_HALF_WIDTH;
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.heading);
  ctx.scale(scale, scale);
  // Wide checkered strip across the full original width, outlined so it
  // reads as the finish line even at thumbnail size.
  const rows = 4;
  const cols = 8;
  const cellW = 13;
  const cellH = (halfWidth * 2) / cols;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111118' : '#ffffff';
      ctx.fillRect(-cellW * rows / 2 + r * cellW, -halfWidth + c * cellH, cellW, cellH);
    }
  }
  ctx.strokeStyle = '#111118';
  ctx.lineWidth = 7;
  ctx.strokeRect(-cellW * rows / 2, -halfWidth, cellW * rows, halfWidth * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(-cellW * rows / 2, -halfWidth, cellW * rows, halfWidth * 2);
  // Arch pillars with flags.
  for (const side of [-1, 1]) {
    const px = 0;
    const py = side * (halfWidth + 20);
    ctx.fillStyle = biome.accent;
    roundRectPath(ctx, px - 10, py - 12, 20, 24, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawCheckeredFlag(ctx, px, py - side * 6, side, time);
  }
  ctx.restore();

  // Finish banner: a horizontal gantry sign offset toward the infield
  // from the line, sized to its text and clamped fully inside the
  // 1280x720 frame so it never clips at the right edge.
  const label = 'FINISH · FIRST ACROSS WINS';
  ctx.save();
  ctx.font = '900 20px system-ui, sans-serif';
  const bannerWidth = ctx.measureText(label).width + 76;
  const bannerHeight = 42;
  let inwardX = start.normalX;
  let inwardY = start.normalY;
  if (inwardX * (640 - start.x) + inwardY * (360 - start.y) < 0) {
    inwardX = -inwardX;
    inwardY = -inwardY;
  }
  const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
  const centerX = clamp(start.x + inwardX * 132,
    bannerWidth / 2 + 14, 1280 - bannerWidth / 2 - 14);
  const centerY = clamp(start.y + inwardY * 132, 120, 648);
  ctx.translate(centerX, centerY);
  const gradient = ctx.createLinearGradient(-bannerWidth / 2, 0, bannerWidth / 2, 0);
  gradient.addColorStop(0, '#2a1052');
  gradient.addColorStop(0.5, '#5a189a');
  gradient.addColorStop(1, '#2a1052');
  ctx.fillStyle = gradient;
  roundRectPath(ctx, -bannerWidth / 2, -bannerHeight / 2, bannerWidth, bannerHeight, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  // Checkered end caps inside the banner.
  for (const side of [-1, 1]) {
    const capX = side * (bannerWidth / 2 - 24);
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111118' : '#ffffff';
        ctx.fillRect(capX - 13 + c * 9, -13 + r * 13, 9, 13);
      }
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);
  ctx.restore();
}

function drawCheckeredFlag(ctx, x, y, side, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#33333f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -side * 34);
  ctx.stroke();
  const wave = Math.sin(time * 6 + side) * 3;
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111118' : '#ffffff';
      ctx.fillRect(c * 7, -side * 34 + (side > 0 ? r * 7 : -r * 7 - 7) + wave * (c / 4), 7, 7);
    }
  }
  ctx.restore();
}

export function drawGridSlots(ctx, track, slots, highlightSlot = 0) {
  // Bold starting-grid paint: a white box around every kart, a checkered
  // strip on each box's front edge, a transverse row line across the
  // whole road, and a numbered badge — unmistakably karts on a grid.
  slots.forEach((slot, index) => {
    if (index % 2 === 0) {
      const left = positionOnTrack(track, slot.distance + 45, -FULL_HALF_WIDTH);
      const right = positionOnTrack(track, slot.distance + 45, FULL_HALF_WIDTH);
      ctx.save();
      ctx.strokeStyle = 'rgba(17,17,24,0.85)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(left.x, left.y);
      ctx.lineTo(right.x, right.y);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(left.x, left.y);
      ctx.lineTo(right.x, right.y);
      ctx.stroke();
      ctx.restore();
    }
    const pos = positionOnTrack(track, slot.distance, slot.lateral);
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(pos.heading);
    ctx.fillStyle = 'rgba(10,10,24,0.38)';
    roundRectPath(ctx, -44, -29, 88, 58, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(17,17,24,0.9)';
    ctx.lineWidth = 10;
    roundRectPath(ctx, -44, -29, 88, 58, 8);
    ctx.stroke();
    ctx.strokeStyle = index === highlightSlot ? '#ffd60a' : '#ffffff';
    ctx.lineWidth = index === highlightSlot ? 6.5 : 5;
    roundRectPath(ctx, -44, -29, 88, 58, 8);
    ctx.stroke();
    // Checkered strip along the front edge of the slot.
    for (let c = 0; c < 6; c += 1) {
      ctx.fillStyle = c % 2 === 0 ? '#111118' : '#ffffff';
      ctx.fillRect(34, -27 + c * 9, 8, 9);
    }
    // Numbered badge at the rear corner, clear of the kart body.
    ctx.fillStyle = index === highlightSlot ? '#ffd60a' : '#111118';
    ctx.beginPath();
    ctx.arc(-38, -23, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = index === highlightSlot ? '#111118' : '#ffffff';
    ctx.font = '900 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(index + 1), -38, -22);
    ctx.restore();
  });
}

export function drawShortcutGate(ctx, track, lap, time, used) {
  const halfWidth = halfWidthForLap(lap);
  const pos = positionOnTrack(track, track.shortcutGateDistance, -halfWidth * 0.78);
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(pos.heading);
  const pulseScale = 1 + Math.sin(time * 5) * 0.06;
  ctx.scale(pulseScale, pulseScale);
  ctx.globalAlpha = used ? 0.35 : 1;
  // Twin pylons + glowing beam.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#06d6a0';
    roundRectPath(ctx, -6, side * 26 - 6, 12, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, side * 26, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const beam = ctx.createLinearGradient(0, -26, 0, 26);
  beam.addColorStop(0, 'rgba(6,214,160,0)');
  beam.addColorStop(0.5, 'rgba(6,214,160,0.75)');
  beam.addColorStop(1, 'rgba(6,214,160,0)');
  ctx.fillStyle = beam;
  ctx.fillRect(-4, -26, 8, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('»', 0, 0);
  ctx.restore();
  // Label.
  ctx.save();
  ctx.translate(pos.x, pos.y - 52);
  ctx.font = '900 16px system-ui, sans-serif';
  const label = used ? 'SHORTCUT USED' : '⚡ SHORTCUT GATE';
  const width = ctx.measureText(label).width + 20;
  ctx.fillStyle = 'rgba(4,40,32,0.9)';
  roundRectPath(ctx, -width / 2, -14, width, 28, 9);
  ctx.fill();
  ctx.strokeStyle = '#06d6a0';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = '#a7f3d0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);
  ctx.restore();
}

export function drawCornerSigns(ctx, track, cup) {
  // Small numbered signs at every third corner so the 18 corners read.
  for (let i = 0; i < track.cornerDistances.length; i += 3) {
    const corner = track.cornerDistances[i];
    const pos = positionOnTrack(track, corner.distance, FULL_HALF_WIDTH + 30);
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.fillStyle = 'rgba(16,8,36,0.85)';
    roundRectPath(ctx, -27, -13, 54, 26, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`T${cup.corners[i].number}`, 0, 1);
    ctx.restore();
  }
}
