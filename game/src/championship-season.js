// championship-season.js — the 12-station championship season that ties
// the 90 cups together. Points flow 25-18-15-12-10-8-6-4-2-1-0-0, every
// one of the 144 rivals carries a season total, and the settlement screen
// shows the station result beside the running championship table.

import { buildRivalRoster, PLAYER_DRIVER } from './kart-roster.js';
import { cupByIndex, seasonStationCups } from './content-catalog.js';
import { SeededRandom, mixSeed, hashStringToSeed } from './seeded-random.js';

export const POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0];
export const STATIONS_PER_SEASON = 12;

export function pointsForPlace(place) {
  return POINTS_TABLE[place - 1] || 0;
}

export class ChampionshipSeason {
  constructor(seasonNumber = 1) {
    this.seasonNumber = seasonNumber;
    this.stationCupIndexes = seasonStationCups(seasonNumber);
    this.currentStation = 0; // 0-based; == STATIONS_PER_SEASON when done
    this.points = new Map();
    this.wins = new Map();
    this.podiums = new Map();
    this.stationResults = [];
    for (const rival of buildRivalRoster()) {
      this.points.set(rival.id, 0);
      this.wins.set(rival.id, 0);
      this.podiums.set(rival.id, 0);
    }
    this.points.set(PLAYER_DRIVER.id, 0);
    this.wins.set(PLAYER_DRIVER.id, 0);
    this.podiums.set(PLAYER_DRIVER.id, 0);
    this.simulateOffScreenBaseline();
  }

  simulateOffScreenBaseline() {
    // Rivals who are not in your race still score in parallel heats, so the
    // table feels alive; seeded, so a season is reproducible.
    const rng = new SeededRandom(mixSeed(hashStringToSeed('season-baseline'), this.seasonNumber));
    for (const rival of buildRivalRoster()) {
      const tierBase = rival.tier === 'legend' ? 6 : rival.tier === 'pro' ? 3 : 1;
      this.points.set(rival.id, Math.round(tierBase * rng.range(0.4, 1.2)));
    }
  }

  get isComplete() {
    return this.currentStation >= STATIONS_PER_SEASON;
  }

  currentCup() {
    if (this.isComplete) return null;
    return cupByIndex(this.stationCupIndexes[this.currentStation]);
  }

  nextCup() {
    if (this.currentStation + 1 >= STATIONS_PER_SEASON) return null;
    return cupByIndex(this.stationCupIndexes[this.currentStation + 1]);
  }

  stationLabel() {
    return `Station ${Math.min(this.currentStation + 1, STATIONS_PER_SEASON)}/${STATIONS_PER_SEASON}`;
  }

  recordStationResult(finishOrder) {
    // finishOrder: [{ driverId, name, place, time }] for the 12 race karts.
    const awarded = finishOrder.map((entry) => {
      const points = pointsForPlace(entry.place);
      this.points.set(entry.driverId, (this.points.get(entry.driverId) || 0) + points);
      if (entry.place === 1) this.wins.set(entry.driverId, (this.wins.get(entry.driverId) || 0) + 1);
      if (entry.place <= 3) this.podiums.set(entry.driverId, (this.podiums.get(entry.driverId) || 0) + 1);
      return { ...entry, points };
    });
    this.stationResults.push({
      station: this.currentStation + 1,
      cupIndex: this.stationCupIndexes[this.currentStation],
      awarded,
    });
    this.currentStation += 1;
    return awarded;
  }

  standings(limit = 12) {
    const rows = [];
    const roster = buildRivalRoster();
    const byId = new Map(roster.map((rival) => [rival.id, rival]));
    for (const [driverId, points] of this.points.entries()) {
      const driver = driverId === PLAYER_DRIVER.id ? PLAYER_DRIVER : byId.get(driverId);
      rows.push({
        driverId,
        name: driver.name,
        team: driver.team,
        tier: driver.tier,
        color: driver.color,
        points,
        wins: this.wins.get(driverId) || 0,
        podiums: this.podiums.get(driverId) || 0,
        isPlayer: driverId === PLAYER_DRIVER.id,
      });
    }
    rows.sort((a, b) =>
      b.points - a.points || b.wins - a.wins || b.podiums - a.podiums ||
      a.name.localeCompare(b.name));
    rows.forEach((row, i) => { row.championshipPlace = i + 1; });
    if (limit >= rows.length) return rows;
    const top = rows.slice(0, limit);
    const playerRow = rows.find((row) => row.isPlayer);
    if (playerRow && !top.includes(playerRow)) top.push(playerRow);
    return top;
  }

  playerChampionshipPlace() {
    const all = this.standings(1000);
    const row = all.find((entry) => entry.isPlayer);
    return row ? row.championshipPlace : null;
  }

  playerPoints() {
    return this.points.get(PLAYER_DRIVER.id) || 0;
  }

  leader() {
    return this.standings(1)[0];
  }

  pointsGapToLeader() {
    return this.leader().points - this.playerPoints();
  }

  seasonVerdict() {
    if (!this.isComplete) return null;
    const place = this.playerChampionshipPlace();
    if (place === 1) return 'CHAMPION of the Shrinking Track Grand Prix!';
    if (place <= 3) return 'Podium finish in the championship!';
    if (place <= 10) return 'Top-10 championship finish.';
    return 'Season complete — the road shrinks again next year.';
  }

  progressFraction() {
    return this.currentStation / STATIONS_PER_SEASON;
  }
}

export function demoSeasonForScreenshot() {
  // A mid-season table with real recorded stations, used by the settlement
  // screenshot pose so the championship screen shows a lived-in table.
  const season = new ChampionshipSeason(1);
  const rng = new SeededRandom(20261223);
  for (let station = 0; station < 7; station += 1) {
    const cup = season.currentCup();
    const field = rng.sample(buildRivalRoster(), 11);
    const order = [PLAYER_DRIVER, ...field].map((driver, i) => ({
      driverId: driver.id,
      name: driver.name,
      place: 0,
      time: 54 + i * rng.range(0.4, 1.6),
    }));
    const shuffled = rng.shuffle(order);
    shuffled.forEach((entry, i) => { entry.place = i + 1; });
    // Keep the player competitive in the demo table.
    const playerEntry = shuffled.find((entry) => entry.driverId === PLAYER_DRIVER.id);
    const targetPlace = [2, 1, 3, 1, 2, 4, 1][station];
    const holder = shuffled.find((entry) => entry.place === targetPlace);
    holder.place = playerEntry.place;
    playerEntry.place = targetPlace;
    shuffled.sort((a, b) => a.place - b.place);
    season.recordStationResult(shuffled);
    void cup;
  }
  return season;
}
