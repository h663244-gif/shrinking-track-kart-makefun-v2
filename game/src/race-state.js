// race-state.js — one race of Shrinking Track Kart Grand Prix: countdown,
// 12 karts (player + 11 tiered rivals), lap shrink events, item boxes and
// fusion, shells/peels/magnet projectiles, the shortcut gate, ghost
// recording, places, finish order and settlement data.

import { SeededRandom, clamp, mixSeed } from './seeded-random.js';
import { biomeById, LAPS_PER_RACE } from './content-catalog.js';
import { buildTrack, gridSlot, halfWidthForLap, widthFactorForLap, sampleAtDistance, distanceDelta } from './track-geometry.js';
import { WeatherSystem } from './weather-system.js';
import { PLAYER_DRIVER, pickRaceRivals } from './kart-roster.js';
import { KartState, stepKart, resolveKartBumps, kartWorldPosition } from './kart-physics.js';
import { AiBrain } from './ai-drivers.js';
import { ItemBoxField, KartInventory, rollItem } from './item-system.js';
import { GhostRecorder } from './ghost-replay.js';
import { placeScenery } from './scenery-render.js';

export class RaceState {
  constructor(cup, options = {}) {
    this.cup = cup;
    this.biome = biomeById(cup.biomeId);
    this.track = buildTrack(cup);
    this.weather = new WeatherSystem(cup);
    this.scenery = placeScenery(cup, this.track);
    this.rng = new SeededRandom(mixSeed(cup.seed, 13579));
    this.mode = 'countdown'; // countdown | racing | finished
    this.countdown = 3.6;
    this.time = 0;
    this.raceTime = 0;
    this.events = [];
    this.projectiles = [];
    this.peels = [];
    this.itemBoxes = new ItemBoxField(this.track);
    this.ghost = new GhostRecorder();
    this.ghost.seedDemoGhost(this.track);
    this.playerLapStartedAt = 0;
    this.finishOrder = [];
    this.autopilot = false;
    this.setupKarts(options.rivalCount ?? 11);
  }

  setupKarts(rivalCount) {
    const rivals = pickRaceRivals(this.cup, rivalCount);
    const drivers = [PLAYER_DRIVER, ...rivals];
    // Player starts mid-grid so the cover shows rivals ahead and behind.
    const order = drivers.slice();
    const playerSlot = 5;
    order.splice(0, 1);
    order.splice(playerSlot, 0, PLAYER_DRIVER);
    this.karts = order.map((driver, slotIndex) => {
      const slot = { ...gridSlot(this.track, slotIndex), slotIndex };
      const kart = new KartState(driver, slot);
      kart.inventory = new KartInventory();
      kart.totalProgress = slot.distance - this.track.totalLength;
      kart.now = 0;
      if (!kart.isPlayer) {
        kart.brain = new AiBrain(driver, new SeededRandom(mixSeed(this.cup.seed, slotIndex * 101 + 7)));
      }
      return kart;
    });
    this.player = this.karts.find((kart) => kart.isPlayer);
    this.updatePlaces();
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  drainEvents() {
    const events = this.events;
    this.events = [];
    return events;
  }

  update(dt, playerInput) {
    this.time += dt;
    this.weather.update(dt);
    this.itemBoxes.update(this.time);
    if (this.mode === 'countdown') {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      const after = Math.ceil(this.countdown);
      if (after !== before && after >= 0) this.emit('countdown', { stage: after });
      // Revving on the grid.
      for (const kart of this.karts) {
        kart.now = this.time;
        kart.headingOffset = Math.sin(this.time * 22 + kart.place) * 0.012;
      }
      if (this.countdown <= 0) {
        this.mode = 'racing';
        this.raceTime = 0;
        this.ghost.beginLap(0);
        this.playerLapStartedAt = 0;
        this.emit('go');
      }
      return;
    }
    if (this.mode === 'finished') {
      // Winners cruise; confetti handled by effects layer.
      for (const kart of this.karts) {
        kart.now = this.time;
        kart.speed = Math.max(0, kart.speed - 60 * dt);
        kart.distance = (kart.distance + kart.speed * dt) % this.track.totalLength;
      }
      return;
    }

    this.raceTime += dt;
    const leaderProgress = Math.max(...this.karts.map((k) => k.totalProgress));
    for (const kart of this.karts) {
      if (kart.finished) {
        kart.now = this.time;
        kart.speed = Math.max(120, kart.speed - 40 * dt);
        kart.distance = (kart.distance + kart.speed * dt) % this.track.totalLength;
        continue;
      }
      let input;
      let paceFactor = 1;
      if (kart.isPlayer && !this.autopilot) {
        input = playerInput;
      } else {
        const brain = kart.isPlayer
          ? (this.playerBrain ||= new AiBrain(
              { ...PLAYER_DRIVER, tier: 'legend' }, new SeededRandom(424242)))
          : kart.brain;
        input = brain.decide(kart, {
          track: this.track,
          now: this.time,
          dt,
          karts: this.karts,
          itemBoxes: this.itemBoxes,
          curvatureAt: (d) => sampleAtDistance(this.track, d).curvature,
        });
        paceFactor = kart.isPlayer ? 1.0 :
          brain.paceFactor(kart, leaderProgress, this.cup.difficulty);
      }
      const beforeDistance = kart.distance;
      stepKart(kart, input, dt, {
        track: this.track, weather: this.weather, now: this.time, paceFactor,
      });
      kart.totalProgress += kart.speed * dt;
      if (kart.crossedLine) {
        kart.crossedLine = false;
        this.onLapCrossed(kart);
      }
      void beforeDistance;
      if (input.fuseItems) this.fuseItems(kart);
      if (input.useItem) this.useItem(kart);
      this.checkItemPickup(kart);
      this.checkShortcutGate(kart);
      this.checkPeelHits(kart);
      if (kart.justMiniTurbo) {
        kart.justMiniTurbo = false;
        if (kart.isPlayer) this.emit('mini-turbo', { kart });
      }
      if (kart.justHitWall) {
        kart.justHitWall = false;
        if (kart.isPlayer) this.emit('wall-hit', { kart });
      }
    }
    resolveKartBumps(this.karts, this.time);
    this.updateProjectiles(dt);
    this.updatePlaces();
    if (this.player && !this.player.finished) {
      this.ghost.sample(this.raceTime, this.player.distance,
        this.player.lateral, this.player.speed, dt);
    }
    if (this.finishOrder.length >= this.karts.length ||
        (this.player.finished && this.raceTime > this.player.finishTime + 2.5)) {
      this.completeRace();
    }
  }

  onLapCrossed(kart) {
    if (!kart.hasCrossedStart) {
      // The grid sits behind the finish line: the first crossing starts
      // lap 1 rather than completing it.
      kart.hasCrossedStart = true;
      kart.lapStartedAt = this.raceTime;
      if (kart.isPlayer) {
        this.ghost.beginLap(this.raceTime);
        this.playerLapStartedAt = this.raceTime;
      }
      return;
    }
    const lapTime = this.raceTime - kart.lapStartedAt;
    if (kart.lap >= 1 && lapTime > 4) kart.lapTimes.push(lapTime);
    kart.lapStartedAt = this.raceTime;
    kart.shortcutUsedThisLap = false;
    if (kart.lap >= LAPS_PER_RACE) {
      kart.finished = true;
      kart.finishTime = this.raceTime;
      kart.place = this.finishOrder.length + 1;
      this.finishOrder.push(kart);
      this.emit('kart-finished', { kart, place: kart.place });
      if (kart.isPlayer) this.emit('player-finished', { kart, place: kart.place });
      return;
    }
    kart.lap += 1;
    if (kart.isPlayer) {
      const ghostResult = this.ghost.finishLap(this.raceTime);
      this.playerLapStartedAt = this.raceTime;
      this.emit('lap-shrink', {
        kart,
        lap: kart.lap,
        widthFactor: widthFactorForLap(kart.lap),
        lapTime,
        ghostImproved: ghostResult.improved,
      });
    }
  }

  checkItemPickup(kart) {
    if (kart.inventory.isFull) return;
    const halfWidth = halfWidthForLap(kart.lap);
    for (const box of this.itemBoxes.boxes) {
      if (!box.active) continue;
      const along = Math.abs(distanceDelta(this.track, box.distance, kart.distance));
      const wrappedAlong = Math.min(along, this.track.totalLength - along);
      if (wrappedAlong < 30 &&
          Math.abs(kart.lateral - box.lateralLane * halfWidth) < 32) {
        box.active = false;
        box.respawnAt = this.time + 6;
        const itemId = rollItem(this.rng, kart.place);
        kart.inventory.add(itemId);
        if (kart.isPlayer) this.playerPickups = (this.playerPickups || 0) + 1;
        this.emit('item-pickup', { kart, itemId, box });
        return;
      }
    }
  }

  fuseItems(kart) {
    const fused = kart.inventory.fuse();
    if (fused) this.emit('item-fused', { kart, item: fused });
    return fused;
  }

  useItem(kart) {
    const item = kart.inventory.takeNext();
    if (!item) return null;
    const now = this.time;
    const power = item.overchargedFrom ? 1.6 : 1;
    switch (item.id) {
      case 'boost': kart.applyBoost(now, 1.6, 1.42); break;
      case 'overcharged-boost': kart.applyBoost(now, 2.6, 1.5); break;
      case 'comet-boost': kart.applyBoost(now, 3.4, 1.62); break;
      case 'star': kart.applyStar(now, 4); break;
      case 'galaxy-star': kart.applyStar(now, 7); kart.applyBoost(now, 7, 1.5); break;
      case 'supernova': kart.applyStar(now, 5); kart.applyBoost(now, 5, 1.66); break;
      case 'shield': kart.applyShield(now, 8, 1); break;
      case 'aegis': kart.applyShield(now, 12, 2); break;
      case 'shell':
      case 'overcharged-shell':
        this.launchShell(kart, 0, false);
        break;
      case 'homing-shell': this.launchShell(kart, 0, true); break;
      case 'triple-shell':
        this.launchShell(kart, -0.5, false);
        this.launchShell(kart, 0, false);
        this.launchShell(kart, 0.5, false);
        break;
      case 'banana':
      case 'overcharged-banana':
        this.dropPeel(kart, 0);
        break;
      case 'peel-fortress':
        for (const lane of [-0.8, -0.4, 0, 0.4, 0.8]) this.dropPeel(kart, lane);
        break;
      case 'magnet':
      case 'overcharged-magnet':
        this.applyMagnet(kart, 460, power);
        break;
      case 'gravity-well':
        this.applyMagnet(kart, 900, 2.2);
        break;
      default:
        kart.applyBoost(now, 1.4 * power, 1.4);
    }
    this.emit('item-used', { kart, item });
    return item;
  }

  launchShell(owner, lateralLaneOffset, homing) {
    this.projectiles.push({
      kind: 'shell',
      ownerId: owner.driver.id,
      distance: owner.distance + 36,
      lateral: owner.lateral + lateralLaneOffset * halfWidthForLap(owner.lap),
      speed: Math.max(430, owner.speed + 190),
      homing,
      life: 0,
      totalProgress: owner.totalProgress + 36,
    });
  }

  dropPeel(owner, lateralLane) {
    const halfWidth = halfWidthForLap(owner.lap);
    this.peels.push({
      ownerId: owner.driver.id,
      distance: (owner.distance - 40 + this.track.totalLength) % this.track.totalLength,
      lateral: lateralLane === 0 ? owner.lateral : lateralLane * halfWidth,
      totalProgress: owner.totalProgress - 40,
      life: 0,
    });
  }

  applyMagnet(kart, range, power) {
    let affected = 0;
    for (const other of this.karts) {
      if (other === kart || other.finished) continue;
      const ahead = other.totalProgress - kart.totalProgress;
      if (ahead > 0 && ahead < range) {
        other.speed *= clamp(1 - 0.34 * power, 0.25, 0.9);
        other.lateral += clamp(kart.lateral - other.lateral, -26, 26) * 0.4;
        affected += 1;
      }
    }
    kart.applyBoost(this.time, 0.9 * power, 1.3);
    this.emit('magnet-pulse', { kart, affected });
  }

  updateProjectiles(dt) {
    for (const shell of this.projectiles) {
      shell.life += dt;
      shell.distance += shell.speed * dt;
      shell.totalProgress += shell.speed * dt;
      if (shell.distance >= this.track.totalLength) shell.distance -= this.track.totalLength;
      if (shell.homing) {
        const target = this.karts
          .filter((k) => k.driver.id !== shell.ownerId && !k.finished &&
            k.totalProgress > shell.totalProgress)
          .sort((a, b) => a.totalProgress - b.totalProgress)[0];
        if (target) {
          shell.lateral += clamp(target.lateral - shell.lateral, -190 * dt, 190 * dt);
        }
      }
      for (const kart of this.karts) {
        if (kart.driver.id === shell.ownerId || kart.finished) continue;
        const along = Math.abs(kart.totalProgress - shell.totalProgress);
        if (along < 30 && Math.abs(kart.lateral - shell.lateral) < 30) {
          const result = kart.takeHit(this.time, 'shell');
          this.emit('kart-hit', { kart, by: 'shell', result });
          shell.life = 99;
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter((shell) => shell.life < 6);
    for (const peel of this.peels) peel.life += dt;
    this.peels = this.peels.filter((peel) => peel.life < 26);
  }

  checkPeelHits(kart) {
    for (const peel of this.peels) {
      if (peel.ownerId === kart.driver.id && peel.life < 1.2) continue;
      const along = Math.abs(kart.totalProgress - peel.totalProgress);
      if (along < 26 && Math.abs(kart.lateral - peel.lateral) < 26) {
        const result = kart.takeHit(this.time, 'peel');
        this.emit('kart-hit', { kart, by: 'peel', result });
        peel.life = 99;
      }
    }
    this.peels = this.peels.filter((peel) => peel.life < 26);
  }

  checkShortcutGate(kart) {
    if (kart.shortcutUsedThisLap) return;
    const halfWidth = halfWidthForLap(kart.lap);
    const gateLateral = -halfWidth * 0.78;
    const along = Math.abs(distanceDelta(this.track, this.track.shortcutGateDistance, kart.distance));
    const wrapped = Math.min(along, this.track.totalLength - along);
    if (wrapped < 26 && Math.abs(kart.lateral - gateLateral) < 34) {
      kart.shortcutUsedThisLap = true;
      const jump = this.track.totalLength * 0.045;
      kart.distance = (kart.distance + jump) % this.track.totalLength;
      kart.totalProgress += jump;
      kart.applyBoost(this.time, 1.1, 1.36);
      this.emit('shortcut', { kart, jump });
    }
  }

  updatePlaces() {
    const ranked = this.karts.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
    ranked.forEach((kart, index) => { kart.place = index + 1; });
    this.rankedKarts = ranked;
  }

  completeRace() {
    if (this.mode === 'finished') return;
    // Unfinished karts place by progress behind the finishers.
    const rest = this.karts.filter((kart) => !kart.finished)
      .sort((a, b) => b.totalProgress - a.totalProgress);
    for (const kart of rest) {
      kart.finished = true;
      kart.finishTime = this.raceTime +
        Math.max(0, (this.track.totalLength * LAPS_PER_RACE - kart.totalProgress) / 240);
      kart.place = this.finishOrder.length + 1;
      this.finishOrder.push(kart);
    }
    this.mode = 'finished';
    this.emit('race-finished', { order: this.finishOrder });
  }

  playerPosition() {
    return kartWorldPosition(this.track, this.player);
  }

  snapshot() {
    const player = this.player;
    return {
      mode: this.mode,
      raceMode: this.mode,
      time: this.time,
      raceTime: this.raceTime,
      lap: player.lap,
      place: player.place,
      kartCount: this.karts.length,
      widthFactor: widthFactorForLap(player.lap),
      playerSpeed: player.speed,
      playerDistance: player.distance,
      playerProgress: player.totalProgress,
      inventory: player.inventory.slots.slice(),
      fused: player.inventory.fused ? player.inventory.fused.id : null,
      finishedCount: this.finishOrder.length,
      playerFinished: player.finished,
      playerPlace: player.finished ? player.place : null,
      weather: this.cup.weather,
      cupName: this.cup.name,
      ghostBest: this.ghost.bestLap ? this.ghost.bestLap.time : null,
      activeItemBoxes: this.itemBoxes.activeCount(),
      shortcutUsed: player.shortcutUsedThisLap,
      playerPickups: this.playerPickups || 0,
    };
  }
}
