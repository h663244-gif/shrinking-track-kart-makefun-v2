// content-catalog.js — the full content universe of Shrinking Track Kart
// Grand Prix: 90 cups across 14 biomes, every cup a track with 18 named
// corners and 12 item boxes, plus the weather each cup rolls. All counts
// shown in the HUD, the menu and the README are counted from this catalog
// by countCatalogContent(), never typed in by hand twice.

import { SeededRandom, hashStringToSeed, mixSeed } from './seeded-random.js';

export const CORNERS_PER_TRACK = 18;
export const ITEM_BOXES_PER_TRACK = 12;
export const TOTAL_CUPS = 90;
export const LAPS_PER_RACE = 3;
export const KARTS_PER_RACE = 12;

// The signature mechanic: the road itself narrows every lap.
export const LAP_WIDTH_FACTORS = [1.0, 0.68, 0.42];
export const LAP_WIDTH_LABELS = ['100%', '68%', '42%'];

export const BIOMES = [
  {
    id: 'sunset-bay', name: 'Sunset Bay', ground: '#3f9e4d', groundDark: '#35853f',
    road: '#4a4a58', roadEdge: '#f4f1e6', accent: '#ffb703', water: '#2ec4e6',
    sky: '#ffd9a0', decor: 'palms', weatherPool: ['clear', 'clear', 'rain', 'night'],
  },
  {
    id: 'frostpeak', name: 'Frostpeak', ground: '#dceef5', groundDark: '#c3dde9',
    road: '#5a6672', roadEdge: '#ffffff', accent: '#4cc9f0', water: '#a8dadc',
    sky: '#eaf6fb', decor: 'pines', weatherPool: ['snow', 'snow', 'clear', 'fog'],
  },
  {
    id: 'ember-dunes', name: 'Ember Dunes', ground: '#e8b96a', groundDark: '#d9a84f',
    road: '#6b5a4a', roadEdge: '#fff3d6', accent: '#ef476f', water: '#ffd166',
    sky: '#ffe8c2', decor: 'cacti', weatherPool: ['clear', 'clear', 'clear', 'night'],
  },
  {
    id: 'neon-harbor', name: 'Neon Harbor', ground: '#22304a', groundDark: '#1a2740',
    road: '#33334d', roadEdge: '#00f5d4', accent: '#f15bb5', water: '#123a5c',
    sky: '#141c30', decor: 'cranes', weatherPool: ['night', 'night', 'rain', 'clear'],
  },
  {
    id: 'mistwood', name: 'Mistwood', ground: '#2e6b46', groundDark: '#26593a',
    road: '#54504a', roadEdge: '#e9f5db', accent: '#b7e4c7', water: '#40916c',
    sky: '#cfe8d8', decor: 'oaks', weatherPool: ['fog', 'fog', 'rain', 'clear'],
  },
  {
    id: 'candy-cliffs', name: 'Candy Cliffs', ground: '#f7a8c4', groundDark: '#ef8fb2',
    road: '#7a5a7a', roadEdge: '#ffffff', accent: '#06d6a0', water: '#8ecae6',
    sky: '#ffe5ec', decor: 'lollipops', weatherPool: ['clear', 'clear', 'rain', 'fog'],
  },
  {
    id: 'volcano-rim', name: 'Volcano Rim', ground: '#4a3a3a', groundDark: '#3d2f2f',
    road: '#3a3a42', roadEdge: '#ff8500', accent: '#ff3d00', water: '#ff6d00',
    sky: '#5c2e2e', decor: 'basalt', weatherPool: ['night', 'clear', 'fog', 'rain'],
  },
  {
    id: 'aurora-fields', name: 'Aurora Fields', ground: '#1d3557', groundDark: '#172b47',
    road: '#3d405b', roadEdge: '#80ffdb', accent: '#72efdd', water: '#22577a',
    sky: '#0b1d33', decor: 'pines', weatherPool: ['night', 'snow', 'night', 'fog'],
  },
  {
    id: 'rice-terraces', name: 'Rice Terraces', ground: '#7fb069', groundDark: '#6d9a57',
    road: '#5c5548', roadEdge: '#fefae0', accent: '#e9c46a', water: '#a7c957',
    sky: '#f4f1de', decor: 'bamboo', weatherPool: ['rain', 'clear', 'fog', 'clear'],
  },
  {
    id: 'crystal-caves', name: 'Crystal Caves', ground: '#3a2e5c', groundDark: '#30254d',
    road: '#4a4468', roadEdge: '#c77dff', accent: '#e0aaff', water: '#5a189a',
    sky: '#241a3f', decor: 'crystals', weatherPool: ['night', 'night', 'fog', 'clear'],
  },
  {
    id: 'storm-coast', name: 'Storm Coast', ground: '#4e7a6b', groundDark: '#42685b',
    road: '#46525e', roadEdge: '#caf0f8', accent: '#ffd60a', water: '#0077b6',
    sky: '#90a4ae', decor: 'lighthouses', weatherPool: ['rain', 'rain', 'fog', 'clear'],
  },
  {
    id: 'golden-savanna', name: 'Golden Savanna', ground: '#c9a227', groundDark: '#b28d1f',
    road: '#6e5a44', roadEdge: '#fff8e1', accent: '#d00000', water: '#74c69d',
    sky: '#ffecb3', decor: 'acacias', weatherPool: ['clear', 'clear', 'night', 'rain'],
  },
  {
    id: 'mushroom-glen', name: 'Mushroom Glen', ground: '#40916c', groundDark: '#357a5a',
    road: '#5a4a52', roadEdge: '#ffe5d9', accent: '#ff8fa3', water: '#52b788',
    sky: '#d8f3dc', decor: 'mushrooms', weatherPool: ['fog', 'rain', 'clear', 'clear'],
  },
  {
    id: 'sky-islands', name: 'Sky Islands', ground: '#8ecae6', groundDark: '#74b6d8',
    road: '#5a6b8a', roadEdge: '#ffffff', accent: '#ffb703', water: '#ffffff',
    sky: '#caf0f8', decor: 'clouds', weatherPool: ['clear', 'fog', 'clear', 'night'],
  },
];

const CUP_NAME_HEADS = [
  'Shrinking', 'Narrowing', 'Squeezing', 'Collapsing', 'Pinching', 'Tapering',
  'Constricting', 'Tightening', 'Crushing', 'Folding', 'Vanishing', 'Melting',
];
const CUP_NAME_TAILS = [
  'Grand Prix', 'Cup', 'Trophy', 'Challenge', 'Showdown', 'Derby',
  'Championship', 'Gauntlet', 'Invitational', 'Classic',
];
const CORNER_NAMES = [
  'Hairpin', 'Sweeper', 'Chicane', 'Kink', 'Carousel', 'Esses', 'Corkscrew',
  'Banked Turn', 'Blind Crest', 'Double Apex', 'Bus Stop', 'Spoon Curve',
  'Parabolica', 'Degner Bend', '130R Rush', 'Copse Corner', 'Maggotts Flick',
  'Becketts Bend', 'Stowe Sweep', 'Club Corner', 'Abbey Kink', 'Farm Curve',
  'Village Loop', 'Loop Hairpin', 'Aintree Bend', 'Chapel Curve', 'Hangar Run',
  'Vale Chicane', 'Priory Bend', 'Brooklands', 'Luffield Loop', 'Woodcote',
  'Paddock Hill', 'Druids Bend', 'Graham Hill', 'Surtees Sweep', 'Hawthorn',
  'Westfield', 'Dingle Dell', 'Sheene Curve', 'Stirling Bend', 'Clearways',
  'Clark Curve', 'South Bank', 'Mansell Corner', 'Rainey Curve', 'Craner Drop',
  'Old Hairpin', 'Starkey Bridge', 'McLeans Bend', 'Coppice Corner', 'Foggy Esses',
  'Melbourne Loop', 'Goddards', 'Redgate Corner', 'Hollywood Bend', 'Schwantz',
];

export function biomeById(id) {
  return BIOMES.find((biome) => biome.id === id) || BIOMES[0];
}

function buildCup(index) {
  const seed = mixSeed(hashStringToSeed('shrinking-track-kart-v2'), index * 7919 + 13);
  const rng = new SeededRandom(seed);
  const biome = BIOMES[index % BIOMES.length];
  const head = CUP_NAME_HEADS[Math.floor(index / CUP_NAME_TAILS.length) % CUP_NAME_HEADS.length];
  const tail = CUP_NAME_TAILS[index % CUP_NAME_TAILS.length];
  const weather = rng.pick(biome.weatherPool);
  const corners = [];
  for (let c = 0; c < CORNERS_PER_TRACK; c += 1) {
    corners.push({
      number: c + 1,
      name: CORNER_NAMES[(index * 7 + c * 3) % CORNER_NAMES.length],
      tightness: Math.round(rng.range(1, 10) * 10) / 10,
      camber: Math.round(rng.range(-6, 9) * 10) / 10,
    });
  }
  const itemBoxes = [];
  for (let b = 0; b < ITEM_BOXES_PER_TRACK; b += 1) {
    itemBoxes.push({
      number: b + 1,
      atFraction: (b + 0.5) / ITEM_BOXES_PER_TRACK,
      lateralLane: [-0.55, 0, 0.55][b % 3],
    });
  }
  return {
    index,
    number: index + 1,
    id: `cup-${index + 1}`,
    name: `${biome.name} ${head} ${tail}`,
    shortName: `${biome.name} ${tail}`,
    biomeId: biome.id,
    seed,
    weather,
    corners,
    itemBoxes,
    parLapSeconds: Math.round(rng.range(6.2, 8.4) * 10) / 10,
    rivalTierMix: {
      rookie: 4 + (index % 3),
      pro: 5,
      legend: Math.max(1, Math.floor(index / 18)),
    },
    shortcutGateFraction: 0.28 + rng.nextFloat() * 0.44,
    difficulty: 1 + Math.floor(index / 15),
  };
}

let catalogCache = null;

export function buildCupCatalog() {
  if (catalogCache) return catalogCache;
  const cups = [];
  for (let i = 0; i < TOTAL_CUPS; i += 1) cups.push(buildCup(i));
  catalogCache = cups;
  return cups;
}

export function cupByIndex(index) {
  const cups = buildCupCatalog();
  return cups[((index % TOTAL_CUPS) + TOTAL_CUPS) % TOTAL_CUPS];
}

export function countCatalogContent(rivalCount) {
  const cups = buildCupCatalog();
  let corners = 0;
  let itemBoxes = 0;
  const names = new Set();
  const weathers = new Set();
  for (const cup of cups) {
    corners += cup.corners.length;
    itemBoxes += cup.itemBoxes.length;
    names.add(cup.name);
    weathers.add(cup.weather);
  }
  return {
    cups: cups.length,
    corners,
    rivals: rivalCount,
    itemBoxes,
    biomes: BIOMES.length,
    distinctNames: names.size,
    weatherKinds: weathers.size,
    lapsPerRace: LAPS_PER_RACE,
    kartsPerRace: KARTS_PER_RACE,
  };
}

export function contentHeadline(counts) {
  return `${counts.cups} cups · ${counts.corners.toLocaleString('en-US')} corners · ` +
    `${counts.rivals} rival karts · ${counts.itemBoxes.toLocaleString('en-US')} item boxes · ` +
    `${counts.biomes} biomes`;
}

export function cupsByBiome(biomeId) {
  return buildCupCatalog().filter((cup) => cup.biomeId === biomeId);
}

export function cupsByWeather(weather) {
  return buildCupCatalog().filter((cup) => cup.weather === weather);
}

export function seasonStationCups(seasonNumber) {
  // A championship season visits 12 stations drawn across the catalog.
  const rng = new SeededRandom(mixSeed(hashStringToSeed('season'), seasonNumber * 104729));
  const stations = [];
  const used = new Set();
  while (stations.length < 12) {
    const pick = rng.int(0, TOTAL_CUPS - 1);
    if (used.has(pick)) continue;
    used.add(pick);
    stations.push(pick);
  }
  return stations;
}
