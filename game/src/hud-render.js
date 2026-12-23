// hud-render.js — race HUD: giant lap counter, place, speedometer,
// standings tower with tier badges, shrink-width bars, weather badge,
// two item slots with the fusion prompt, season station, ghost delta and
// touch pads. Panels sit in the corners so the track owns the middle.

import { roundRectPath, ITEM_KINDS, canFuse, drawItemIcon } from './item-system.js';
import { LAP_WIDTH_FACTORS, LAP_WIDTH_LABELS, contentHeadline } from './content-catalog.js';
import { AI_TIERS } from './kart-roster.js';
import { formatRaceTime, ordinal } from './seeded-random.js';
import { drawCountdownLights } from './effects.js';

export function panel(ctx, x, y, width, height, options = {}) {
  ctx.save();
  ctx.fillStyle = options.fill || 'rgba(18,10,38,0.88)';
  roundRectPath(ctx, x, y, width, height, options.radius || 16);
  ctx.fill();
  ctx.strokeStyle = options.stroke || '#ffd60a';
  ctx.lineWidth = options.lineWidth || 3;
  ctx.stroke();
  ctx.restore();
}

export function drawTitleBanner(ctx, text, subtext) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let titleSize = 47;
  ctx.font = `900 ${titleSize}px system-ui, sans-serif`;
  while (ctx.measureText(text).width > 716 && titleSize > 26) {
    titleSize -= 2;
    ctx.font = `900 ${titleSize}px system-ui, sans-serif`;
  }
  ctx.lineWidth = 11;
  ctx.strokeStyle = 'rgba(24,6,48,0.92)';
  ctx.strokeText(text, 640, 40);
  const gradient = ctx.createLinearGradient(340, 0, 940, 0);
  gradient.addColorStop(0, '#ffd60a');
  gradient.addColorStop(0.55, '#ffffff');
  gradient.addColorStop(1, '#ff8500');
  ctx.fillStyle = gradient;
  ctx.fillText(text, 640, 40);
  if (subtext) {
    let subSize = 20;
    ctx.font = `800 ${subSize}px system-ui, sans-serif`;
    while (ctx.measureText(subtext).width > 760 && subSize > 13) {
      subSize -= 1;
      ctx.font = `800 ${subSize}px system-ui, sans-serif`;
    }
    ctx.lineWidth = 6;
    ctx.strokeText(subtext, 640, 76);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(subtext, 640, 76);
  }
  ctx.restore();
}

export function drawLapPanel(ctx, race, season) {
  const player = race.player;
  panel(ctx, 16, 14, 252, 104);
  ctx.save();
  ctx.fillStyle = '#ffd60a';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`LAP ${Math.min(player.lap, 3)}/3`, 34, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px system-ui, sans-serif';
  const cupLine = season
    ? `${season.stationLabel()} · Cup ${race.cup.number}/90`
    : `Cup ${race.cup.number}/90 · ${race.biome.name}`;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(cupLine, 34, 92);
  ctx.restore();
}

export function drawShrinkBars(ctx, race) {
  panel(ctx, 16, 128, 252, 118, { stroke: '#ff8500' });
  ctx.save();
  ctx.fillStyle = '#ffb703';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ROAD WIDTH — SHRINKS!', 30, 148);
  const colors = ['#ffd60a', '#ff9e00', '#ff5d00'];
  for (let lap = 0; lap < 3; lap += 1) {
    const y = 176 + lap * 24;
    const active = race.player.lap === lap + 1;
    ctx.fillStyle = active ? '#ffffff' : '#9aa3c7';
    ctx.font = `${active ? '900' : '700'} 16px system-ui, sans-serif`;
    ctx.fillText(`L${lap + 1}`, 30, y);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRectPath(ctx, 62, y - 8, 138, 16, 8);
    ctx.fill();
    ctx.fillStyle = colors[lap];
    roundRectPath(ctx, 62, y - 8, 138 * LAP_WIDTH_FACTORS[lap], 16, 8);
    ctx.fill();
    ctx.fillStyle = active ? '#ffffff' : '#9aa3c7';
    ctx.font = `${active ? '900' : '700'} 16px system-ui, sans-serif`;
    ctx.fillText(LAP_WIDTH_LABELS[lap], 208, y);
  }
  ctx.restore();
}

export function drawStandingsTower(ctx, race) {
  const ranked = race.rankedKarts || race.karts;
  ctx.save();
  ranked.forEach((kart, index) => {
    const y = 254 + index * 24.5;
    const isPlayer = kart.isPlayer;
    ctx.fillStyle = isPlayer ? 'rgba(255,140,26,0.95)' : 'rgba(14,10,34,0.82)';
    roundRectPath(ctx, 16, y, 196, 22, 11);
    ctx.fill();
    ctx.fillStyle = kart.driver.color;
    ctx.beginPath();
    ctx.arc(34, y + 12, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = isPlayer ? '#1d1005' : '#ffffff';
    ctx.font = `${isPlayer ? '900' : '700'} 15px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const tier = AI_TIERS[kart.driver.tier];
    const tierMark = isPlayer ? '' : ` ${tier ? tier.badge : ''}`;
    ctx.fillText(`${index + 1}. ${kart.driver.name}${tierMark}`, 48, y + 13);
    if (kart.finished) {
      ctx.textAlign = 'right';
      ctx.fillText('🏁', 204, y + 13);
    }
  });
  ctx.restore();
}

export function drawPlaceAndClock(ctx, race) {
  const player = race.player;
  panel(ctx, 1024, 14, 240, 104, { stroke: '#06d6a0' });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = player.place === 1 ? '#2ee66b' : '#ffffff';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText(ordinal(player.place), 1144, 54);
  ctx.fillStyle = '#cfd8ff';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(`of ${race.karts.length} karts`, 1144, 96);
  ctx.restore();
  panel(ctx, 1024, 128, 240, 76, { stroke: '#4cc9f0' });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(formatRaceTime(race.raceTime), 1144, 156);
  ctx.fillStyle = '#cfd8ff';
  ctx.font = '600 15px system-ui, sans-serif';
  const best = player.lapTimes.length ? Math.min(...player.lapTimes) : null;
  ctx.fillText(best ? `best lap ${formatRaceTime(best)} · par ${formatRaceTime(race.cup.parLapSeconds)}`
    : `par lap ${formatRaceTime(race.cup.parLapSeconds)}`, 1144, 186);
  ctx.restore();
}

export function drawWeatherBadge(ctx, race) {
  panel(ctx, 1024, 214, 240, 58, { stroke: '#9b5de5' });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(`${race.weather.profile.icon} ${race.weather.profile.label}`, 1144, 235);
  ctx.fillStyle = '#cfd8ff';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(`grip ${Math.round(race.weather.profile.grip * 100)}% · drift x${race.weather.profile.driftFactor.toFixed(2)}`, 1144, 256);
  ctx.restore();
}

export function drawSpeedometer(ctx, race) {
  const player = race.player;
  ctx.save();
  ctx.translate(96, 624);
  ctx.fillStyle = 'rgba(18,10,38,0.9)';
  ctx.beginPath();
  ctx.arc(0, 0, 76, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = 4;
  ctx.stroke();
  const fraction = Math.min(1, Math.abs(player.speed) / 540);
  ctx.strokeStyle = player.isBoosting ? '#ff5d00' : '#06d6a0';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 0, 62, Math.PI * 0.75, Math.PI * 0.75 + fraction * Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.speedKmh()), 0, -8);
  ctx.fillStyle = '#cfd8ff';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('km/h', 0, 24);
  if (player.drifting) {
    ctx.fillStyle = player.driftCharge > 0.55 ? '#4cc9f0' : '#ffb703';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText(player.driftCharge > 0.55 ? 'DRIFT BOOST READY!' : 'DRIFTING…', 0, 46);
  }
  ctx.restore();
}

export function drawItemSlots(ctx, race, time) {
  const player = race.player;
  const inventory = player.inventory;
  panel(ctx, 452, 588, 376, 118, { stroke: inventory.fused ? '#ff5d00' : '#f15bb5' });
  ctx.save();
  ctx.textBaseline = 'middle';
  if (inventory.fused) {
    const fused = inventory.fused;
    const pulseScale = 1 + Math.sin(time * 6) * 0.04;
    ctx.translate(640, 632);
    ctx.scale(pulseScale, pulseScale);
    ctx.textAlign = 'center';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillStyle = fused.color;
    ctx.fillText(`${fused.icon} ${fused.label}`, 0, 0);
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('SPACE to unleash the fused item!', 0, 34);
    ctx.restore();
    return;
  }
  inventory.slots.forEach((itemId, index) => {
    const x = 540 + index * 118;
    const y = 634;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = itemId ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.05)';
    roundRectPath(ctx, -46, -40, 92, 80, 14);
    ctx.fill();
    ctx.strokeStyle = itemId ? ITEM_KINDS[itemId].color : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    if (!itemId) ctx.setLineDash([7, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = 'center';
    if (itemId) {
      drawItemIcon(ctx, itemId, 0, -12, 17);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.fillText(ITEM_KINDS[itemId].label, 0, 26);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = '900 34px system-ui, sans-serif';
      ctx.fillText('?', 0, -4);
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText('grab a ? box', 0, 26);
    }
    ctx.restore();
  });
  ctx.textAlign = 'center';
  if (canFuse(inventory.slots)) {
    const fusedPreview = 'F = FUSE THEM INTO ONE!';
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.fillStyle = Math.sin(time * 7) > 0 ? '#ffd60a' : '#ff8500';
    ctx.fillText(fusedPreview, 640, 606);
  } else {
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillStyle = '#cfd8ff';
    ctx.fillText('SPACE use item · hold 2 items + F to fuse', 640, 606);
  }
  ctx.restore();
}

export function drawGhostDelta(ctx, race) {
  const ghost = race.ghost;
  if (!ghost.hasGhost() || race.mode !== 'racing') return;
  const lapElapsed = race.raceTime - race.playerLapStartedAt;
  const delta = ghost.deltaToGhost(lapElapsed, race.player.distance, race.track.totalLength);
  if (delta === null) return;
  panel(ctx, 1024, 282, 240, 54, { stroke: '#80ffdb' });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillStyle = delta >= 0 ? '#2ee66b' : '#ff5964';
  const meters = Math.round(Math.abs(delta) / 8);
  ctx.fillText(delta >= 0 ? `BEST-LAP GHOST +${meters}m` : `BEST-LAP GHOST -${meters}m`, 1144, 310);
  ctx.restore();
}

export function drawCountdownOverlay(ctx, race) {
  if (race.mode !== 'countdown') return;
  const stage = Math.ceil(race.countdown);
  drawCountdownLights(ctx, 640, 300, clampStage(stage));
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(24,6,48,0.92)';
  const text = stage > 0 ? String(stage) : 'GO!';
  ctx.strokeText(text, 640, 410);
  ctx.fillStyle = stage > 0 ? '#ffd60a' : '#2ee66b';
  ctx.fillText(text, 640, 410);
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.lineWidth = 6;
  const hint = 'Hold W to launch · Shift drifts · Space uses items · F fuses';
  ctx.strokeText(hint, 640, 472);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(hint, 640, 472);
  ctx.restore();
}

function clampStage(stage) {
  return Math.max(0, Math.min(3, stage));
}

export function drawContentStrip(ctx, counts) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 19px system-ui, sans-serif';
  const text = contentHeadline(counts);
  const width = ctx.measureText(text).width + 36;
  ctx.fillStyle = 'rgba(18,10,38,0.85)';
  roundRectPath(ctx, 640 - width / 2, 90, width, 32, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,64,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, 640, 107);
  ctx.restore();
}

export function drawTouchPads(ctx) {
  const pads = [
    { x: 60, y: 470, label: '◀' }, { x: 150, y: 470, label: '▶' },
    { x: 1090, y: 470, label: '▲' }, { x: 1180, y: 470, label: '▼' },
    { x: 1090, y: 560, label: 'ITEM' }, { x: 1180, y: 560, label: 'FUSE' },
  ];
  ctx.save();
  for (const pad of pads) {
    ctx.fillStyle = 'rgba(18,10,38,0.55)';
    ctx.beginPath();
    ctx.arc(pad.x, pad.y, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pad.label, pad.x, pad.y);
  }
  ctx.restore();
}
