// ghost-replay.js — best-lap ghost recording and replay. While the player
// races, every lap is sampled; the fastest lap becomes a translucent ghost
// kart that races alongside on later laps and later visits to the cup, so
// you are always chasing your own best line through the shrinking road.

export const GHOST_SAMPLE_HZ = 20;

export class GhostRecorder {
  constructor() {
    this.currentLapSamples = [];
    this.bestLap = null; // { time, samples: [{t, distance, lateral, speed}] }
    this.lapStartedAt = 0;
    this.sampleTimer = 0;
  }

  beginLap(now) {
    this.currentLapSamples = [];
    this.lapStartedAt = now;
    this.sampleTimer = 0;
  }

  sample(now, distance, lateral, speed, dt) {
    this.sampleTimer -= dt;
    if (this.sampleTimer > 0) return;
    this.sampleTimer = 1 / GHOST_SAMPLE_HZ;
    this.currentLapSamples.push({
      t: now - this.lapStartedAt,
      distance,
      lateral,
      speed,
    });
  }

  finishLap(now) {
    const lapTime = now - this.lapStartedAt;
    const improved = !this.bestLap || lapTime < this.bestLap.time;
    if (improved && this.currentLapSamples.length > 40) {
      this.bestLap = { time: lapTime, samples: this.currentLapSamples.slice() };
    }
    this.currentLapSamples = [];
    this.lapStartedAt = now;
    return { lapTime, improved, bestTime: this.bestLap ? this.bestLap.time : null };
  }

  hasGhost() {
    return Boolean(this.bestLap);
  }

  ghostAt(lapElapsed) {
    if (!this.bestLap) return null;
    const samples = this.bestLap.samples;
    if (lapElapsed >= this.bestLap.time) {
      const last = samples[samples.length - 1];
      return { distance: last.distance, lateral: last.lateral, speed: last.speed, finished: true };
    }
    let low = 0;
    let high = samples.length - 1;
    while (low < high) {
      const mid = Math.floor((low + high + 1) / 2);
      if (samples[mid].t <= lapElapsed) low = mid;
      else high = mid - 1;
    }
    const current = samples[low];
    const next = samples[Math.min(low + 1, samples.length - 1)];
    const span = Math.max(0.0001, next.t - current.t);
    const t = Math.min(1, Math.max(0, (lapElapsed - current.t) / span));
    return {
      distance: current.distance + (next.distance - current.distance) * t,
      lateral: current.lateral + (next.lateral - current.lateral) * t,
      speed: current.speed + (next.speed - current.speed) * t,
      finished: false,
    };
  }

  deltaToGhost(lapElapsed, playerDistance, trackLength) {
    const ghost = this.ghostAt(lapElapsed);
    if (!ghost) return null;
    let delta = playerDistance - ghost.distance;
    if (delta > trackLength / 2) delta -= trackLength;
    if (delta < -trackLength / 2) delta += trackLength;
    return delta;
  }

  seedDemoGhost(track) {
    // A house ghost so first-time players (and the lap-3 screenshot) always
    // have a best-lap rival to chase: a smooth racing-line lap.
    const samples = [];
    const lapTime = track.cup.parLapSeconds;
    const steps = Math.floor(lapTime * GHOST_SAMPLE_HZ);
    for (let i = 0; i <= steps; i += 1) {
      const t = i / GHOST_SAMPLE_HZ;
      const fraction = t / lapTime;
      samples.push({
        t,
        distance: track.totalLength * fraction,
        lateral: Math.sin(fraction * Math.PI * 6) * 14,
        speed: track.totalLength / lapTime,
      });
    }
    this.bestLap = { time: lapTime, samples, houseGhost: true };
    return this.bestLap;
  }

  serialize() {
    if (!this.bestLap) return null;
    return {
      time: this.bestLap.time,
      samples: this.bestLap.samples.map((s) => [
        Math.round(s.t * 100) / 100,
        Math.round(s.distance),
        Math.round(s.lateral * 10) / 10,
      ]),
    };
  }

  restore(data) {
    if (!data || !Array.isArray(data.samples) || data.samples.length < 40) return false;
    this.bestLap = {
      time: data.time,
      samples: data.samples.map(([t, distance, lateral]) => ({
        t, distance, lateral, speed: 0,
      })),
    };
    return true;
  }
}

export function drawGhostKart(ctx, x, y, heading, scale, time, drawKartBody) {
  ctx.save();
  ctx.globalAlpha = 0.58 + Math.sin(time * 6) * 0.08;
  drawKartBody(ctx, x, y, heading, scale, {
    body: '#35b6e8', accent: '#ffffff', ghost: true,
  });
  ctx.restore();
  ctx.save();
  ctx.translate(x, y - 34 * scale);
  ctx.fillStyle = 'rgba(10,30,50,0.72)';
  const label = 'BEST-LAP GHOST';
  ctx.font = `800 ${Math.round(13 * scale)}px system-ui, sans-serif`;
  const width = ctx.measureText(label).width + 16;
  ctx.beginPath();
  ctx.roundRect(-width / 2, -11 * scale, width, 22 * scale, 8 * scale);
  ctx.fill();
  ctx.fillStyle = '#b8f1ff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);
  ctx.restore();
}
