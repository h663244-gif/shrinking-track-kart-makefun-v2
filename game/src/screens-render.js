// screens-render.js — menu, cup browser, pause, race settlement and the
// championship season table. The settlement screen pairs the station
// result with the running championship standings so the season system is
// visible in screenshots, not just in code.

import { panel } from './hud-render.js';
import { roundRectPath } from './item-system.js';
import { contentHeadline, LAP_WIDTH_LABELS } from './content-catalog.js';
import { AI_TIERS, tierCounts } from './kart-roster.js';
import { formatRaceTime, ordinal } from './seeded-random.js';
import { weatherProfile } from './weather-system.js';
import { POINTS_TABLE } from './championship-season.js';
import { drawKartBody } from './kart-render.js';

export function drawMenuOverlay(ctx, state) {
  // state: { counts, cup, season, selectedMode, time }
  ctx.save();
  ctx.fillStyle = 'rgba(10,6,28,0.42)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.lineWidth = 13;
  ctx.strokeStyle = 'rgba(24,6,48,0.95)';
  const title = 'EVERY LAP SHRINKS THE TRACK!';
  ctx.strokeText(title, 640, 86);
  const gradient = ctx.createLinearGradient(240, 0, 1040, 0);
  gradient.addColorStop(0, '#ffd60a');
  gradient.addColorStop(0.5, '#ffffff');
  gradient.addColorStop(1, '#ff8500');
  ctx.fillStyle = gradient;
  ctx.fillText(title, 640, 86);
  ctx.font = '800 23px system-ui, sans-serif';
  ctx.lineWidth = 6;
  const sub = `Road narrows ${LAP_WIDTH_LABELS.join(' → ')} · ${contentHeadline(state.counts)}`;
  ctx.strokeText(sub, 640, 132);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(sub, 640, 132);

  const tiers = tierCounts();
  panel(ctx, 330, 168, 620, 300, { stroke: '#f15bb5' });
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(`🏆 ${state.cup.name}`, 640, 202);
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillStyle = '#cfd8ff';
  const weather = weatherProfile(state.cup.weather);
  ctx.fillText(`${weather.icon} ${weather.label} · 18 corners · 12 item boxes · par ${formatRaceTime(state.cup.parLapSeconds)}`, 640, 234);
  ctx.fillText(`Rivals: ${tiers.rookie} rookies · ${tiers.pro} pros · ${tiers.legend} legends (144 total)`, 640, 264);
  if (state.season) {
    ctx.fillStyle = '#ffd60a';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(`Championship ${state.season.stationLabel()} · you are ${ordinal(state.season.playerChampionshipPlace())} on ${state.season.playerPoints()} pts`, 640, 298);
  }
  const features = [
    '🌧 Weather changes grip — rain, snow, fog, night headlights',
    '⚗ Fuse two items into comet boosts & homing shells',
    '👻 Race your best-lap ghost · ⚡ thread the shortcut gate',
    '🏁 12-station championship season across 14 biomes',
  ];
  ctx.font = '700 18.5px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  features.forEach((line, i) => ctx.fillText(line, 640, 338 + i * 30));

  const pulse = 1 + Math.sin(state.time * 4) * 0.03;
  ctx.save();
  ctx.translate(640, 528);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#06d6a0';
  roundRectPath(ctx, -230, -34, 460, 68, 20);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = '#06351f';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('▶  ENTER — START RACE', 0, 2);
  ctx.restore();
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(24,6,48,0.9)';
  const controls = '← → choose cup · W drive · Shift drift · Space item · F fuse · P pause';
  ctx.strokeText(controls, 640, 592);
  ctx.fillText(controls, 640, 592);
  ctx.restore();
}

export function drawPauseOverlay(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,24,0.66)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('⏸ PAUSED', 640, 300);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('P or Enter to resume · Esc for menu', 640, 362);
  ctx.restore();
}

export function drawSettlementScreen(ctx, race, season, awarded) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,6,28,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  const player = race.player;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.lineWidth = 11;
  ctx.strokeStyle = 'rgba(24,6,48,0.95)';
  const headline = player.place === 1
    ? '🏆 YOU WIN — FIRST ACROSS THE FINISH!'
    : `${ordinal(player.place).toUpperCase()} PLACE`;
  ctx.strokeText(headline, 640, 58);
  ctx.fillStyle = player.place === 1 ? '#ffd60a' : '#ffffff';
  ctx.fillText(headline, 640, 58);
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.lineWidth = 5;
  const sub = `${race.cup.name} · ${season ? season.stationLabel() + ' result' : 'race result'} · road shrank 100% → 68% → 42%`;
  ctx.strokeText(sub, 640, 100);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(sub, 640, 100);

  drawStationResultTable(ctx, race, awarded);
  if (season) drawChampionshipTable(ctx, season);
  drawPodiumKarts(ctx, race);

  ctx.font = '900 24px system-ui, sans-serif';
  ctx.lineWidth = 6;
  const next = season && !season.isComplete
    ? `ENTER — next station: ${season.currentCup().shortName}`
    : 'ENTER — back to menu';
  ctx.strokeText(next, 640, 682);
  ctx.fillStyle = '#2ee66b';
  ctx.fillText(next, 640, 682);
  ctx.restore();
}

function drawStationResultTable(ctx, race, awarded) {
  panel(ctx, 70, 128, 520, 452, { stroke: '#ffd60a' });
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd60a';
  ctx.font = '900 23px system-ui, sans-serif';
  ctx.fillText('STATION RESULT', 96, 156);
  ctx.fillStyle = '#cfd8ff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('place · driver · time · points', 96, 182);
  race.finishOrder.forEach((kart, index) => {
    const y = 210 + index * 28.5;
    const isPlayer = kart.isPlayer;
    if (isPlayer) {
      ctx.fillStyle = 'rgba(255,140,26,0.9)';
      roundRectPath(ctx, 84, y - 13, 492, 27, 9);
      ctx.fill();
    }
    ctx.fillStyle = kart.driver.color;
    ctx.beginPath();
    ctx.arc(112, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isPlayer ? '#1d1005' : '#ffffff';
    ctx.font = `${isPlayer ? '900' : '700'} 17px system-ui, sans-serif`;
    const tier = AI_TIERS[kart.driver.tier];
    ctx.fillText(`${index + 1}. ${kart.driver.name}${isPlayer ? '' : ' ' + (tier ? tier.badge : '')}`, 130, y + 1);
    ctx.textAlign = 'right';
    ctx.fillText(formatRaceTime(kart.finishTime), 486, y + 1);
    const points = awarded ? (awarded.find((a) => a.driverId === kart.driver.id)?.points ?? POINTS_TABLE[index] ?? 0) : (POINTS_TABLE[index] ?? 0);
    ctx.fillStyle = isPlayer ? '#1d1005' : '#ffd60a';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.fillText(`+${points}`, 562, y + 1);
    ctx.textAlign = 'left';
  });
  ctx.restore();
}

function drawChampionshipTable(ctx, season) {
  panel(ctx, 630, 128, 580, 452, { stroke: '#f15bb5' });
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f15bb5';
  ctx.font = '900 23px system-ui, sans-serif';
  ctx.fillText(`🏆 CHAMPIONSHIP — SEASON ${season.seasonNumber}`, 656, 156);
  ctx.fillStyle = '#cfd8ff';
  ctx.font = '700 15px system-ui, sans-serif';
  const progress = season.isComplete
    ? season.seasonVerdict()
    : `${season.currentStation} of 12 stations done · leader ${season.leader().name} · gap ${season.pointsGapToLeader()} pts`;
  ctx.fillText(progress, 656, 182);
  const rows = season.standings(12);
  rows.forEach((row, index) => {
    const y = 210 + index * 28.5;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255,140,26,0.9)';
      roundRectPath(ctx, 644, y - 13, 552, 27, 9);
      ctx.fill();
    }
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(672, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = row.isPlayer ? '#1d1005' : '#ffffff';
    ctx.font = `${row.isPlayer ? '900' : '700'} 17px system-ui, sans-serif`;
    const tier = AI_TIERS[row.tier];
    ctx.fillText(`${row.championshipPlace}. ${row.name}${row.isPlayer ? '' : ' ' + (tier ? tier.badge : '')}`, 690, y + 1);
    ctx.fillStyle = row.isPlayer ? '#1d1005' : '#cfd8ff';
    ctx.font = '600 14.5px system-ui, sans-serif';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(row.team, 912, y + 1);
    ctx.textAlign = 'right';
    ctx.fillStyle = row.isPlayer ? '#1d1005' : '#ffd60a';
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.fillText(`${row.points} pts`, 1180, y + 1);
    ctx.textAlign = 'left';
  });
  // Season progress bar.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRectPath(ctx, 656, 548, 528, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#06d6a0';
  roundRectPath(ctx, 656, 548, 528 * season.progressFraction(), 14, 7);
  ctx.fill();
  ctx.restore();
}

function drawPodiumKarts(ctx, race) {
  const top3 = race.finishOrder.slice(0, 3);
  const spots = [
    { x: 470, y: 620, scale: 0.95 },
    { x: 640, y: 610, scale: 1.2 },
    { x: 810, y: 620, scale: 0.95 },
  ];
  const order = [top3[1], top3[0], top3[2]];
  order.forEach((kart, i) => {
    if (!kart) return;
    drawKartBody(ctx, spots[i].x, spots[i].y, -Math.PI / 2, spots[i].scale, {
      body: kart.driver.color, accent: kart.driver.accentColor,
    });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(24,6,48,0.9)';
    const label = `${['2nd', '1st', '3rd'][i]} ${kart.driver.name}`;
    ctx.strokeText(label, spots[i].x, spots[i].y + 38);
    ctx.fillText(label, spots[i].x, spots[i].y + 38);
    ctx.restore();
  });
}

export function drawHelpOverlay(ctx, helpLines) {
  panel(ctx, 390, 150, 500, 420, { stroke: '#4cc9f0' });
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#4cc9f0';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText('HOW TO RACE', 430, 190);
  helpLines.forEach(([key, action], i) => {
    const y = 236 + i * 38;
    ctx.fillStyle = '#ffd60a';
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.fillText(key, 430, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText(action, 600, y);
  });
  ctx.restore();
}
