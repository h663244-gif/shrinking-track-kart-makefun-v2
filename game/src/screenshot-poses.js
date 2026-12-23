// screenshot-poses.js — deterministic staged scenes for the four
// screenshots, rendered by the game's own code via ?shot=cover|lap2|lap3|
// settlement. Each pose builds a real RaceState and arranges karts, items,
// weather and HUD state so the required elements read at thumbnail size:
// track, karts on a grid, pick-up items, lap counter, finish line.

import { buildCupCatalog, countCatalogContent } from './content-catalog.js';
import { RaceState } from './race-state.js';
import { ChampionshipSeason, demoSeasonForScreenshot } from './championship-season.js';
import { TOTAL_RIVALS } from './kart-roster.js';
import { drawRaceScene } from './scene-render.js';
import { drawSettlementScreen } from './screens-render.js';
import { halfWidthForLap } from './track-geometry.js';

export const POSE_TIME = 7.35;

function findCup(biomeId, weather) {
  const cups = buildCupCatalog();
  return cups.find((cup) => cup.biomeId === biomeId && cup.weather === weather) ||
    cups.find((cup) => cup.biomeId === biomeId) || cups[0];
}

function spreadKartsOnGrid(race, rowSpacing = 66, lateralSpread = 0.5) {
  const halfWidth = halfWidthForLap(1);
  race.karts.forEach((kart, index) => {
    const row = Math.floor(index / 2);
    const column = index % 2;
    kart.distance = race.track.totalLength - 30 - row * rowSpacing;
    kart.lateral = (column === 0 ? -1 : 1) * halfWidth * lateralSpread;
    kart.speed = 0;
    kart.lap = 1;
    kart.totalProgress = kart.distance - race.track.totalLength;
    kart.headingOffset = column === 0 ? 0.05 : -0.05;
  });
  race.updatePlaces();
}

function stageMidRace(race, lap, playerFraction, gaps) {
  const total = race.track.totalLength;
  race.mode = 'racing';
  race.raceTime = lap === 2 ? 31.4 : 52.8;
  race.playerLapStartedAt = race.raceTime - (lap === 2 ? 9.2 : 12.6);
  const playerDistance = total * playerFraction;
  race.karts.forEach((kart, index) => {
    const gap = gaps[index % gaps.length];
    kart.lap = lap;
    kart.distance = ((playerDistance + gap) % total + total) % total;
    kart.totalProgress = total * (lap - 1) + playerDistance + gap;
    kart.lateral = [0, -0.45, 0.4, -0.2, 0.55, -0.6, 0.15, -0.35, 0.65, -0.5, 0.3, 0][index] *
      halfWidthForLap(lap);
    kart.speed = 285 + (index % 5) * 22;
    kart.now = POSE_TIME;
    kart.lapStartedAt = race.playerLapStartedAt;
  });
  race.player.distance = playerDistance;
  race.player.totalProgress = total * (lap - 1) + playerDistance;
  race.player.lateral = 0;
  race.updatePlaces();
}

export function buildCoverPose() {
  const cup = findCup('sunset-bay', 'rain');
  const race = new RaceState(cup);
  race.mode = 'racing';
  race.raceTime = 0;
  race.time = POSE_TIME;
  spreadKartsOnGrid(race, 92, 0.5);
  race.player.inventory.add('boost');
  const season = new ChampionshipSeason(1);
  return { race, season };
}

export function drawCoverPose(ctx) {
  const { race, season } = buildCoverPose();
  const counts = countCatalogContent(TOTAL_RIVALS);
  drawRaceScene(ctx, race, {
    time: POSE_TIME,
    nestedRibbons: true,
    kartScale: 1.18,
    season,
    counts,
    showGrid: true,
    hudMode: 'cover',
    namePlates: 'player',
    title: 'EVERY LAP SHRINKS THE TRACK!',
    subtitle: 'Road narrows 100% → 68% → 42% · rain-slick · fuse items · chase your ghost',
  });
}

export function buildLap2Pose() {
  const cup = findCup('storm-coast', 'rain');
  const race = new RaceState(cup);
  race.time = POSE_TIME;
  stageMidRace(race, 2, 0.13,
    [0, 150, -130, 300, -270, 460, -420, 620, -580, 800, -760, 980]);
  race.player.inventory.add('boost');
  race.player.inventory.add('boost');
  race.player.applyBoost(POSE_TIME, 2, 1.45);
  race.player.drifting = true;
  race.player.driftCharge = 0.9;
  race.player.headingOffset = 0.42;
  const rival = race.karts[1];
  rival.inventory.add('shell');
  race.launchShell(rival, 0, false);
  const shell = race.projectiles[0];
  shell.distance = (race.player.distance + 210) % race.track.totalLength;
  shell.lateral = 6;
  shell.totalProgress = race.player.totalProgress + 210;
  race.dropPeel(race.karts[2], 0.4);
  const season = new ChampionshipSeason(1);
  season.currentStation = 3;
  return { race, season };
}

export function drawLap2Pose(ctx) {
  const { race, season } = buildLap2Pose();
  drawRaceScene(ctx, race, {
    time: POSE_TIME,
    kartScale: 1.22,
    season,
    title: 'LAP 2 — ROAD SHRUNK TO 68% IN THE RAIN!',
    subtitle: 'Puddles aquaplane · two boosts held: press F to fuse a COMET BOOST',
  });
}

export function buildLap3Pose() {
  const cup = findCup('frostpeak', 'snow');
  const race = new RaceState(cup);
  race.time = POSE_TIME;
  stageMidRace(race, 3, 0.16,
    [0, 120, -110, 560, -240, 760, -390, 960, -540, 1160, -700, 1360]);
  // Fused item ready + star power through the narrowest lap.
  race.player.inventory.add('boost');
  race.player.inventory.add('star');
  race.fuseItems(race.player);
  race.player.applyStar(POSE_TIME, 4);
  race.player.speed = 430;
  // Ghost just ahead of the player.
  race.ghost.seedDemoGhost(race.track);
  const ghostTargetDistance = race.player.distance + 310;
  const fraction = ghostTargetDistance / race.track.totalLength;
  race.playerLapStartedAt = race.raceTime - fraction * race.ghost.bestLap.time;
  race.dropPeel(race.karts[3], -0.3);
  race.dropPeel(race.karts[3], 0.35);
  const season = new ChampionshipSeason(1);
  season.currentStation = 6;
  return { race, season };
}

export function drawLap3Pose(ctx) {
  const { race, season } = buildLap3Pose();
  drawRaceScene(ctx, race, {
    time: POSE_TIME,
    kartScale: 1.24,
    season,
    showGhost: true,
    title: 'LAP 3 — ONLY 42% OF ROAD LEFT!',
    subtitle: 'Snow drifts on the edges · SUPERNOVA fused · best-lap ghost ahead',
  });
}

export function buildSettlementPose() {
  const season = demoSeasonForScreenshot();
  const cup = season.stationCupIndexes[6] !== undefined
    ? buildCupCatalog()[season.stationCupIndexes[6]]
    : buildCupCatalog()[0];
  const race = new RaceState(cup);
  race.time = POSE_TIME;
  race.mode = 'finished';
  race.raceTime = 56.4;
  const lastAwarded = season.stationResults[season.stationResults.length - 1].awarded;
  // Order the race karts to match the recorded station result names where
  // possible; the player takes the recorded player place.
  const playerAward = lastAwarded.find((entry) => entry.driverId === 'player');
  const rivals = race.karts.filter((kart) => !kart.isPlayer);
  const order = [];
  let rivalIndex = 0;
  for (let place = 1; place <= 12; place += 1) {
    if (playerAward && place === playerAward.place) order.push(race.player);
    else order.push(rivals[rivalIndex++]);
  }
  order.forEach((kart, index) => {
    kart.finished = true;
    kart.place = index + 1;
    kart.finishTime = 53.8 + index * 0.9;
    kart.lap = 3;
    kart.distance = race.track.totalLength - 40 - index * 52;
    kart.lateral = (index % 2 === 0 ? -1 : 1) * 18;
    kart.speed = 0;
  });
  race.finishOrder = order;
  race.updatePlaces();
  return { race, season, awarded: lastAwarded };
}

export function drawSettlementPose(ctx) {
  const { race, season, awarded } = buildSettlementPose();
  drawRaceScene(ctx, race, {
    time: POSE_TIME,
    kartScale: 1.1,
    season,
    showHud: false,
  });
  drawSettlementScreen(ctx, race, season, awarded);
}

export const POSES = {
  cover: drawCoverPose,
  lap2: drawLap2Pose,
  lap3: drawLap3Pose,
  settlement: drawSettlementPose,
};

export function poseFromQuery(search) {
  const params = new URLSearchParams(search || '');
  const shot = params.get('shot');
  return POSES[shot] ? shot : null;
}
