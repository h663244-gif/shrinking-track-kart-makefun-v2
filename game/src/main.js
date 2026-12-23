// main.js — Shrinking Track Kart Grand Prix entry point. Owns the game
// modes (menu / racing / paused / settlement), the championship season,
// cup selection, effects + audio wiring from race events, touch pads, the
// ?shot= screenshot poses, and the window.__kartV2 playtest hooks.

import { buildCupCatalog, cupByIndex, countCatalogContent } from './content-catalog.js';
import { TOTAL_RIVALS } from './kart-roster.js';
import { RaceState } from './race-state.js';
import { ChampionshipSeason } from './championship-season.js';
import { InputControls, CONTROL_HELP } from './input-controls.js';
import { EffectsLayer } from './effects.js';
import { AudioSynth } from './audio-synth.js';
import { drawRaceScene } from './scene-render.js';
import { drawMenuOverlay, drawPauseOverlay, drawSettlementScreen, drawHelpOverlay } from './screens-render.js';
import { drawTouchPads } from './hud-render.js';
import { poseFromQuery, POSES } from './screenshot-poses.js';
import { positionOnTrack } from './track-geometry.js';
import { ordinal } from './seeded-random.js';

const WIDTH = 1280;
const HEIGHT = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const counts = countCatalogContent(TOTAL_RIVALS);
const input = new InputControls(canvas);
const effects = new EffectsLayer();
const audio = new AudioSynth();

const game = {
  mode: 'menu', // menu | racing | paused | settlement
  cupIndex: 0,
  season: new ChampionshipSeason(1),
  race: null,
  awarded: null,
  time: 0,
  showHelp: false,
  lastCountdownStage: null,
};

function currentCup() {
  return cupByIndex(game.cupIndex);
}

function newRace(cupIndex) {
  game.cupIndex = ((cupIndex % 90) + 90) % 90;
  game.race = new RaceState(currentCup());
  game.awarded = null;
  game.lastCountdownStage = null;
  return game.race;
}

function startSeasonRace() {
  const cup = game.season.currentCup();
  if (cup) newRace(cup.index);
  else newRace(game.cupIndex);
  game.mode = 'racing';
  announceCup();
}

function startFreeRace(cupIndex) {
  newRace(cupIndex);
  game.mode = 'racing';
  announceCup();
}

function announceCup() {
  const race = game.race;
  effects.announce(`🏁 ${race.cup.shortName}`, {
    subtext: `${game.season.stationLabel()} · ${race.weather.bannerText()} · road shrinks 100% → 68% → 42%`,
    color: '#ffd60a',
    seconds: 2.6,
    size: 46,
  });
  setStatus(`${race.cup.name}. ${race.weather.profile.description} ` +
    'Drive with W, steer with A and D, drift with Shift, use items with Space, fuse with F.');
}

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function handleRaceEvents() {
  const race = game.race;
  for (const event of race.drainEvents()) {
    const playerPos = race.playerPosition();
    switch (event.type) {
      case 'countdown':
        if (event.stage !== game.lastCountdownStage) {
          game.lastCountdownStage = event.stage;
          audio.countdownBeep(event.stage === 0);
        }
        break;
      case 'go':
        effects.announce('GO! GO! GO!', { color: '#2ee66b', seconds: 1.1, size: 72 });
        audio.countdownBeep(true);
        break;
      case 'lap-shrink': {
        const pct = Math.round(event.widthFactor * 100);
        effects.announce(
          event.lap >= 3 ? `FINAL LAP — ROAD ONLY ${pct}%!` : `LAP ${event.lap} — ROAD SHRUNK TO ${pct}%!`,
          {
            subtext: event.ghostImproved ? 'New best lap — ghost updated!' : 'The walls are closing in…',
            color: event.lap >= 3 ? '#ff5d00' : '#ffd60a',
            seconds: 2.3,
            size: 50,
          });
        effects.shockwave(playerPos.x, playerPos.y, '#ff8500');
        effects.shake(5);
        audio.shrinkRumble();
        audio.lapChime(event.lap >= 3);
        break;
      }
      case 'item-pickup':
        if (event.kart.isPlayer) {
          audio.pickup();
          effects.burst(playerPos.x, playerPos.y, {
            colors: ['#ffd60a', '#ffffff', '#f15bb5'], count: 16,
          });
          if (event.kart.inventory.slots[0] && event.kart.inventory.slots[1]) {
            effects.announce('⚗ TWO ITEMS — PRESS F TO FUSE!', {
              color: '#ffd60a', seconds: 1.6, size: 36,
            });
          }
        }
        break;
      case 'item-fused':
        if (event.kart.isPlayer) {
          audio.fusion();
          effects.announce(`${event.item.icon} ${event.item.label}!`, {
            subtext: event.item.description, color: event.item.color, seconds: 1.9, size: 44,
          });
          effects.burst(playerPos.x, playerPos.y, {
            colors: [event.item.color, '#ffffff', '#ffd60a'], count: 34, speed: 300,
          });
          effects.shockwave(playerPos.x, playerPos.y, event.item.color);
        }
        break;
      case 'item-used':
        if (event.kart.isPlayer) {
          if (event.item.id.includes('boost') || event.item.id.includes('star') ||
              event.item.id.includes('supernova') || event.item.id.includes('comet')) audio.boost();
          else if (event.item.id.includes('shell')) audio.shellLaunch();
          else if (event.item.id.includes('shield') || event.item.id.includes('aegis')) audio.shieldBlock();
        }
        break;
      case 'kart-hit': {
        const pos = positionOnTrack(race.track, event.kart.distance, event.kart.lateral);
        effects.burst(pos.x, pos.y, { colors: ['#ff5964', '#ffd60a', '#ffffff'], count: 22 });
        if (event.kart.isPlayer) {
          if (event.result === 'blocked-shield') {
            audio.shieldBlock();
            effects.announce('🛡 SHIELD BLOCKED IT!', { color: '#4cc9f0', seconds: 1.3, size: 38 });
          } else if (event.result === 'spun') {
            audio.hit();
            audio.spinOut();
            effects.shake(7);
            effects.announce('💫 SPUN OUT!', { color: '#ff5964', seconds: 1.3, size: 44 });
          }
        }
        break;
      }
      case 'shortcut':
        if (event.kart.isPlayer) {
          audio.shortcutZap();
          effects.announce('⚡ SHORTCUT GATE!', {
            subtext: 'Threaded it — big jump forward!', color: '#06d6a0', seconds: 1.6, size: 42,
          });
          effects.burst(playerPos.x, playerPos.y, {
            colors: ['#06d6a0', '#ffffff'], count: 28,
          });
        }
        break;
      case 'mini-turbo':
        audio.boost();
        break;
      case 'wall-hit':
        effects.shake(3);
        audio.hit();
        break;
      case 'player-finished':
        effects.announce(
          event.place === 1 ? '🏆 FIRST ACROSS THE FINISH!' : `${ordinal(event.place).toUpperCase()} PLACE!`,
          { color: event.place === 1 ? '#ffd60a' : '#ffffff', seconds: 2.6, size: 56 });
        if (event.place <= 3) effects.confettiRain(WIDTH);
        audio.finishFanfare(event.place === 1);
        break;
      case 'race-finished':
        finishRace();
        break;
      default:
        break;
    }
  }
}

function finishRace() {
  const race = game.race;
  const order = race.finishOrder.map((kart) => ({
    driverId: kart.driver.id,
    name: kart.driver.name,
    place: kart.place,
    time: kart.finishTime,
  }));
  if (!game.season.isComplete && race.cup.index === game.season.currentCup()?.index) {
    game.awarded = game.season.recordStationResult(order);
  } else {
    game.awarded = order.map((entry) => ({ ...entry, points: 0 }));
  }
  game.mode = 'settlement';
  setStatus(`Race finished. You placed ${ordinal(race.player.place)} of ${race.karts.length}. ` +
    `Championship place ${ordinal(game.season.playerChampionshipPlace())} on ${game.season.playerPoints()} points.`);
}

function update(dt) {
  game.time += dt;
  effects.update(dt);
  if (input.wasPressed('KeyM')) {
    const muted = audio.toggleMute();
    effects.announce(muted ? '🔇 MUTED' : '🔊 SOUND ON', { seconds: 1, size: 34 });
  }
  if (input.wasPressed('KeyH')) game.showHelp = !game.showHelp;

  if (game.mode === 'menu') {
    if (!game.race) newRace(game.season.currentCup()?.index ?? 0);
    game.race.time = game.time;
    game.race.weather.update(dt);
    const action = input.menuAction();
    if (action === 'left') { newRace(game.cupIndex - 1); audio.uiClick(); }
    if (action === 'right') { newRace(game.cupIndex + 1); audio.uiClick(); }
    if (action === 'confirm') { audio.ensureStarted(); startFreeRace(game.cupIndex); }
    if (input.wasPressed('KeyC')) { audio.ensureStarted(); startSeasonRace(); }
  } else if (game.mode === 'racing') {
    if (input.wasPressed('KeyP', 'Escape')) {
      game.mode = 'paused';
    } else {
      const driving = input.drivingInput();
      game.race.update(dt, driving);
      handleRaceEvents();
      audio.setEngine(Math.min(1, Math.abs(game.race.player.speed) / 480),
        game.race.player.isBoosting);
    }
  } else if (game.mode === 'paused') {
    if (input.wasPressed('KeyP', 'Enter', 'Space')) game.mode = 'racing';
    if (input.wasPressed('Escape')) game.mode = 'menu';
  } else if (game.mode === 'settlement') {
    game.race.update(dt, { steer: 0, throttle: 0, drift: false });
    effects.update(0);
    if (input.wasPressed('Enter', 'Space')) {
      audio.uiClick();
      if (!game.season.isComplete) startSeasonRace();
      else {
        game.season = new ChampionshipSeason(game.season.seasonNumber + 1);
        game.mode = 'menu';
        newRace(game.season.currentCup().index);
      }
    }
    if (input.wasPressed('Escape')) game.mode = 'menu';
  }
  input.endFrame();
}

function render() {
  const race = game.race;
  if (!race) return;
  if (game.mode === 'menu') {
    race.mode = 'countdown';
    race.countdown = 3.2;
    // Menu backdrop: grid of big karts on nested shrink ribbons.
    race.karts.forEach((kart, index) => {
      const row = Math.floor(index / 2);
      const column = index % 2;
      kart.distance = race.track.totalLength - 30 - row * 68;
      kart.lateral = (column === 0 ? -1 : 1) * 27;
      kart.lap = 1;
    });
    race.updatePlaces();
    drawRaceScene(ctx, race, {
      time: game.time, nestedRibbons: true, kartScale: 1.3,
      season: game.season, counts, showGrid: true, effects,
    });
    drawMenuOverlay(ctx, {
      counts, cup: race.cup, season: game.season, time: game.time,
    });
  } else if (game.mode === 'settlement') {
    drawRaceScene(ctx, race, {
      time: game.time, kartScale: 1.1, season: game.season,
      showHud: false, effects,
    });
    drawSettlementScreen(ctx, race, game.season, game.awarded);
  } else {
    drawRaceScene(ctx, race, {
      time: game.time, kartScale: 1.12, season: game.season, effects,
    });
    if (game.mode === 'paused') drawPauseOverlay(ctx);
  }
  if (game.showHelp) drawHelpOverlay(ctx, CONTROL_HELP);
}

function bindTouchPads() {
  input.onPointerDown = (pointer) => {
    audio.ensureStarted();
    if (game.mode === 'menu') {
      if (pointer.y > 480 && pointer.y < 580) startFreeRace(game.cupIndex);
      return;
    }
    if (game.mode === 'settlement') {
      if (!game.season.isComplete) startSeasonRace();
      return;
    }
    const pads = [
      { x: 60, y: 470, apply: () => { input.touch.steer = -1; } },
      { x: 150, y: 470, apply: () => { input.touch.steer = 1; } },
      { x: 1090, y: 470, apply: () => { input.touch.throttle = 1; } },
      { x: 1180, y: 470, apply: () => { input.touch.throttle = -1; } },
      { x: 1090, y: 560, apply: () => { input.touch.useItem = true; } },
      { x: 1180, y: 560, apply: () => { input.touch.fuse = true; } },
    ];
    for (const pad of pads) {
      if (Math.hypot(pointer.x - pad.x, pointer.y - pad.y) < 48) pad.apply();
    }
  };
  canvas.addEventListener('pointerdown', () => audio.ensureStarted(), { once: true });
}

// Playtest / automation hooks (also handy for curious players in console).
window.__kartV2 = {
  contentCounts: counts,
  catalog: buildCupCatalog(),
  snapshot() {
    return {
      ...(game.race ? game.race.snapshot() : {}),
      mode: game.mode,
      seasonStation: game.season.currentStation + 1,
      championshipPlace: game.season.playerChampionshipPlace(),
      championshipPoints: game.season.playerPoints(),
    };
  },
  startRace(cupIndex) {
    if (typeof cupIndex === 'number') startFreeRace(cupIndex);
    else startSeasonRace();
    return this.snapshot();
  },
  setHeldKeys(codes) {
    input.setHeldKeys(codes);
  },
  simulateAutopilot(seconds) {
    if (!game.race) startSeasonRace();
    if (game.mode === 'settlement') return this.snapshot();
    game.mode = 'racing';
    game.race.autopilot = true;
    const step = 1 / 60;
    let elapsed = 0;
    while (elapsed < seconds) {
      game.race.update(step, { steer: 0, throttle: 1, drift: false });
      handleRaceEvents();
      effects.update(step);
      elapsed += step;
      if (game.mode === 'settlement') break;
    }
    game.race.autopilot = false;
    render();
    return this.snapshot();
  },
  forceItems(first, second) {
    const inventory = game.race.player.inventory;
    inventory.clear();
    if (first) inventory.add(first);
    if (second) inventory.add(second);
    return inventory.slots.slice();
  },
  fuseItems() {
    const fused = game.race.fuseItems(game.race.player);
    handleRaceEvents();
    return fused ? fused.id : null;
  },
  useItem() {
    const item = game.race.useItem(game.race.player);
    handleRaceEvents();
    return item ? item.id : null;
  },
  game,
};

const shot = poseFromQuery(window.location.search);
if (shot) {
  POSES[shot](ctx);
  setStatus(`Screenshot pose: ${shot}`);
} else {
  newRace(game.season.currentCup().index);
  bindTouchPads();
  let lastTimestamp = performance.now();
  const frame = (timestamp) => {
    const dt = Math.min(0.05, Math.max(0.0001, (timestamp - lastTimestamp) / 1000));
    lastTimestamp = timestamp;
    update(dt);
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  setStatus('Shrinking Track Kart Grand Prix. Press Enter to race. ' +
    `${counts.cups} cups, ${counts.corners} corners, ${counts.rivals} rivals, ${counts.itemBoxes} item boxes.`);
}

export { drawTouchPads };
