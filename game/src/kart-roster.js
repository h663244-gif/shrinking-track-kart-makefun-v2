// kart-roster.js — the 144 rival drivers of the Grand Prix, split into
// rookie / pro / legend tiers with visibly different pace, lines and item
// habits. Each race fields 11 of them against the player; the championship
// season tracks all 144 in its standings table.

import { SeededRandom, hashStringToSeed, mixSeed } from './seeded-random.js';

export const TOTAL_RIVALS = 144;

export const AI_TIERS = {
  rookie: {
    id: 'rookie', label: 'Rookie', badge: 'R', badgeColor: '#8ecae6',
    paceFactor: 0.86, lineWander: 0.55, reactionSeconds: 0.55,
    mistakeChancePerSecond: 0.05, itemUseDelay: 2.6, driftSkill: 0.25,
    description: 'Wobbly lines, late braking, forgets items.',
  },
  pro: {
    id: 'pro', label: 'Pro', badge: 'P', badgeColor: '#ffd60a',
    paceFactor: 0.95, lineWander: 0.28, reactionSeconds: 0.3,
    mistakeChancePerSecond: 0.018, itemUseDelay: 1.3, driftSkill: 0.62,
    description: 'Clean racing lines, uses items with intent.',
  },
  legend: {
    id: 'legend', label: 'Legend', badge: '★', badgeColor: '#ef476f',
    paceFactor: 1.03, lineWander: 0.12, reactionSeconds: 0.14,
    mistakeChancePerSecond: 0.004, itemUseDelay: 0.55, driftSkill: 0.95,
    description: 'Apex-perfect, drift-boosts every corner, snipes items.',
  },
};

const FIRST_NAMES = [
  'Beppe', 'Momo', 'Finn', 'Elif', 'Kasper', 'Xenia', 'Dante', 'Yuki',
  'Rosa', 'Omar', 'Ingrid', 'Pavel', 'Lucia', 'Hiro', 'Nadia', 'Felix',
  'Greta', 'Mateo', 'Sana', 'Viktor', 'Anya', 'Bruno', 'Cleo', 'Dario',
  'Esme', 'Florian', 'Gisela', 'Hana', 'Igor', 'Juno', 'Kira', 'Leon',
  'Mira', 'Nils', 'Oona', 'Petra', 'Quinn', 'Rhea', 'Silas', 'Tara',
  'Ulf', 'Vera', 'Wendell', 'Xiomara', 'Yannick', 'Zelda', 'Amara', 'Boris',
];
const TEAM_NAMES = [
  'Shrinkworks', 'Apex & Sons', 'Narrow Gauge Racing', 'Squeezebox GP',
  'Tapering Tires', 'Collapso Motorsport', 'Pinch Hitters', 'Vanish Racing',
  'Constrictor Club', 'Folding Wing', 'Meltdown Motors', 'Tightline Team',
];
export const KART_COLORS = [
  '#ff5964', '#ffb703', '#06d6a0', '#4cc9f0', '#f15bb5', '#9b5de5',
  '#00f5d4', '#fee440', '#ef476f', '#118ab2', '#ffd166', '#73d2de',
  '#ff8fa3', '#95d5b2', '#e0aaff', '#ff8500', '#48cae4', '#f72585',
  '#b8f135', '#ff6d00', '#4361ee', '#e63946', '#2a9d8f', '#e9c46a',
];

function buildRival(index) {
  const rng = new SeededRandom(mixSeed(hashStringToSeed('rival-roster'), index * 31337));
  const tier = index < 60 ? 'rookie' : index < 120 ? 'pro' : 'legend';
  const name = FIRST_NAMES[index % FIRST_NAMES.length] +
    (index >= FIRST_NAMES.length ? ` ${['Jr', 'II', 'the Swift', 'Prime'][Math.floor(index / FIRST_NAMES.length) % 4]}` : '');
  return {
    id: `rival-${index + 1}`,
    index,
    name,
    team: TEAM_NAMES[index % TEAM_NAMES.length],
    tier,
    color: KART_COLORS[index % KART_COLORS.length],
    accentColor: KART_COLORS[(index * 7 + 3) % KART_COLORS.length],
    number: index + 2,
    skill: Math.round((0.7 + rng.nextFloat() * 0.45) * 100) / 100,
    aggression: Math.round(rng.nextFloat() * 100) / 100,
    homeBiome: rng.int(0, 13),
  };
}

let rosterCache = null;

export function buildRivalRoster() {
  if (rosterCache) return rosterCache;
  const rivals = [];
  for (let i = 0; i < TOTAL_RIVALS; i += 1) rivals.push(buildRival(i));
  rosterCache = rivals;
  return rivals;
}

export function rivalsByTier(tier) {
  return buildRivalRoster().filter((rival) => rival.tier === tier);
}

export function tierCounts() {
  return {
    rookie: rivalsByTier('rookie').length,
    pro: rivalsByTier('pro').length,
    legend: rivalsByTier('legend').length,
  };
}

export function pickRaceRivals(cup, count = 11) {
  // Field composition follows the cup's tier mix so late cups are brutal.
  const rng = new SeededRandom(mixSeed(cup.seed, 777001));
  const mix = cup.rivalTierMix;
  const wanted = [];
  const legendCount = Math.min(mix.legend, count);
  const rookieCount = Math.min(mix.rookie, count - legendCount);
  const proCount = count - legendCount - rookieCount;
  wanted.push(...rng.sample(rivalsByTier('legend'), legendCount));
  wanted.push(...rng.sample(rivalsByTier('pro'), proCount));
  wanted.push(...rng.sample(rivalsByTier('rookie'), rookieCount));
  return rng.shuffle(wanted);
}

export const PLAYER_DRIVER = {
  id: 'player', name: 'YOU', team: 'Shrinkworks', tier: 'pro',
  color: '#ff8c1a', accentColor: '#ffffff', number: 1, skill: 1, aggression: 0.5,
};

export function tierBadgeText(tier) {
  const profile = AI_TIERS[tier];
  return `${profile.badge} ${profile.label}`;
}
