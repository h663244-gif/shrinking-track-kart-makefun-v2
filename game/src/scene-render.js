// scene-render.js — composes one full frame: biome ground, infield
// feature, scenery, the road (nested shrink ribbons on the cover, live
// width in a race), item boxes, peels, shells, shortcut gate, ghost kart,
// all 12 karts sorted by depth, weather atmosphere, effects and HUD.

import { drawGround, drawInfieldFeature, drawScenery } from './scenery-render.js';
import {
  drawNestedShrinkRibbons, drawRaceRoad, drawFinishLineAndArch,
  drawGridSlots, drawShortcutGate, drawCornerSigns, drawShrinkWidthLabels,
} from './track-render.js';
import { drawKart } from './kart-render.js';
import { drawGhostKart } from './ghost-replay.js';
import { drawItemBox, ITEM_KINDS } from './item-system.js';
import { halfWidthForLap, positionOnTrack } from './track-geometry.js';
import {
  drawLapPanel, drawShrinkBars, drawStandingsTower, drawPlaceAndClock,
  drawWeatherBadge, drawSpeedometer, drawItemSlots, drawGhostDelta,
  drawCountdownOverlay, drawTitleBanner, drawContentStrip,
} from './hud-render.js';
import { drawSparkle } from './kart-render.js';

export function drawRaceScene(ctx, race, options = {}) {
  const {
    time = race.time,
    nestedRibbons = false,
    kartScale = 1.06,
    season = null,
    counts = null,
    showHud = true,
    hudMode = 'full',
    namePlates = 'all',
    title = null,
    subtitle = null,
    showGrid = false,
    effects = null,
    width = 1280,
    height = 720,
  } = options;
  const { biome, track } = race;
  const playerLap = race.player.lap;
  const halfWidth = halfWidthForLap(playerLap);

  ctx.save();
  if (effects) {
    const offset = effects.shakeOffset(time);
    ctx.translate(offset.x, offset.y);
  }
  drawGround(ctx, biome, width, height, time);
  drawInfieldFeature(ctx, biome, race.scenery.feature, time);
  drawScenery(ctx, biome, race.scenery, time);

  if (nestedRibbons) {
    drawNestedShrinkRibbons(ctx, track, biome, time);
  } else {
    drawRaceRoad(ctx, track, biome, playerLap, time);
  }
  drawCornerSigns(ctx, track, race.cup);
  race.weather.drawSurfaceFeatures(ctx, track, halfWidth,
    (distance, lateral) => positionOnTrack(track, distance, lateral));
  if (showGrid) {
    // Paint each slot under the kart actually sitting in it, so the
    // grid boxes always line up with the karts on screen.
    const slots = race.karts.map((kart) => ({
      distance: kart.distance,
      lateral: kart.lateral,
    }));
    drawGridSlots(ctx, track, slots, race.karts.indexOf(race.player));
  }
  drawShortcutGate(ctx, track, playerLap, time, race.player.shortcutUsedThisLap);
  drawItemBoxes(ctx, race, halfWidth, time, nestedRibbons ? 40 : 34);
  if (nestedRibbons) drawShrinkWidthLabels(ctx, track);
  drawPeels(ctx, race, time);
  drawShells(ctx, race, time);

  // Headlight cones under the karts at night / in fog.
  for (const kart of race.karts) {
    const pos = positionOnTrack(track, kart.distance, kart.lateral);
    race.weather.drawHeadlightCone(ctx, pos.x, pos.y,
      pos.heading + kart.headingOffset, kart.isPlayer ? 1 : 0.7);
  }

  // Ghost of the best lap.
  if (race.mode === 'racing' || options.showGhost) {
    const lapElapsed = options.ghostLapElapsed ??
      (race.raceTime - race.playerLapStartedAt);
    const ghost = race.ghost.ghostAt(Math.max(0, lapElapsed));
    if (ghost && !ghost.finished) {
      const pos = positionOnTrack(track, ghost.distance, ghost.lateral);
      drawGhostKart(ctx, pos.x, pos.y, pos.heading, kartScale, time,
        (c, x, y, heading, scale, style) => {
          // Imported lazily through drawKart's body painter.
          drawGhostBody(c, x, y, heading, scale, style);
        });
    }
  }

  const sorted = race.karts
    .map((kart) => ({ kart, pos: positionOnTrack(track, kart.distance, kart.lateral) }))
    .sort((a, b) => a.pos.y - b.pos.y);
  for (const { kart, pos } of sorted) {
    drawKart(ctx, kart, { ...pos, heading: pos.heading + kart.headingOffset },
      kartScale, time, { namePlates });
  }

  // The finish gantry passes over the karts, so it draws last.
  drawFinishLineAndArch(ctx, track, biome, time, nestedRibbons ? 1.12 : 1);
  race.weather.drawAtmosphere(ctx, width, height);
  if (effects) effects.draw(ctx, width, height);
  ctx.restore();

  if (title) drawTitleBanner(ctx, title, subtitle);
  if (counts && nestedRibbons) drawContentStrip(ctx, counts);
  if (showHud) {
    drawLapPanel(ctx, race, season);
    drawShrinkBars(ctx, race);
    if (hudMode === 'full') drawStandingsTower(ctx, race);
    drawPlaceAndClock(ctx, race);
    if (hudMode === 'full') drawWeatherBadge(ctx, race);
    drawSpeedometer(ctx, race);
    drawItemSlots(ctx, race, time);
    if (hudMode === 'full') drawGhostDelta(ctx, race);
    if (hudMode === 'full') drawCountdownOverlay(ctx, race);
  }
}

import { drawKartBody } from './kart-render.js';
function drawGhostBody(ctx, x, y, heading, scale, style) {
  drawKartBody(ctx, x, y, heading, scale, style);
}

function drawItemBoxes(ctx, race, halfWidth, time, size) {
  for (const box of race.itemBoxes.boxes) {
    if (!box.active) continue;
    const pos = positionOnTrack(race.track, box.distance, box.lateralLane * halfWidth);
    drawItemBox(ctx, pos.x, pos.y, size, time, box.spinPhase, race.biome.accent);
  }
}

function drawPeels(ctx, race, time) {
  for (const peel of race.peels) {
    const pos = positionOnTrack(race.track, peel.distance, peel.lateral);
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(pos.heading + Math.sin(time * 3 + peel.distance) * 0.2);
    ctx.strokeStyle = '#fee440';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -6, 17, Math.PI * 0.12, Math.PI * 0.92);
    ctx.stroke();
    ctx.strokeStyle = '#e9c46a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -6, 17, Math.PI * 0.3, Math.PI * 0.72);
    ctx.stroke();
    ctx.restore();
  }
}

function drawShells(ctx, race, time) {
  for (const shell of race.projectiles) {
    const pos = positionOnTrack(race.track, shell.distance, shell.lateral);
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(pos.heading);
    ctx.fillStyle = shell.homing ? '#ef476f' : '#06d6a0';
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
    ctx.stroke();
    drawSparkle(ctx, -20, Math.sin(time * 18) * 5, 6, '#ffffff');
    ctx.restore();
    if (shell.homing) {
      ctx.save();
      ctx.translate(pos.x, pos.y - 28);
      ctx.font = '900 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ef476f';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(24,6,48,0.9)';
      ctx.strokeText('🎯 HOMING', 0, 0);
      ctx.fillText('🎯 HOMING', 0, 0);
      ctx.restore();
    }
  }
}

export function itemIconLabel(itemId) {
  const item = ITEM_KINDS[itemId];
  return item ? `${item.icon} ${item.label}` : itemId;
}
