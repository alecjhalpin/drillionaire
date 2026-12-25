// Every number that affects balance or money lives in this file.

export const APP = {
  name: 'Drillionaire',
  supportEmail: '',   // shown in Settings when set
  privacyUrl: '',     // REQUIRED before App Store submission
  appStoreId: '',
};

/* ------------------------------------------------------------------ ads */
// These are Google's public TEST ids. They never earn money and are safe to tap.
// Replace all four (and GADApplicationIdentifier in ios/App/App/Info.plist)
// with your own from admob.google.com, then set useTestAds to false.
export const ADS = {
  useTestAds: true,
  rewarded: 'ca-app-pub-3940256099942544/1712485313',
  interstitial: 'ca-app-pub-3940256099942544/4411468910',
  banner: 'ca-app-pub-3940256099942544/2934735716',

  bannerOnHome: true,
  // Forced full-screen ads only appear once ALL of these are true.
  interstitialFromRun: 4,       // nothing forced in the first 3 runs
  interstitialMinPlaySec: 150,  // or in the first 2.5 minutes
  interstitialGapSec: 90,       // or within 90s of any other full-screen ad
};

/* ------------------------------------------------------------ purchases */
// Ids must match the products you create in App Store Connect.
// `price` is only shown in the web demo. The app shows Apple's localised price.
export type ProductId = 'noads' | 'pack' | 'gems_s' | 'gems_m' | 'gems_l';
export const PRODUCTS: Record<ProductId, { sku: string; consumable: boolean; price: string; gems: number }> = {
  noads:  { sku: 'drillionaire.noads.lifetime', consumable: false, price: '$4.99', gems: 0 },
  pack:   { sku: 'drillionaire.pack.lifetime',  consumable: false, price: '$9.99', gems: 300 },
  gems_s: { sku: 'drillionaire.gems.100',       consumable: true,  price: '$1.99', gems: 100 },
  gems_m: { sku: 'drillionaire.gems.350',       consumable: true,  price: '$4.99', gems: 350 },
  gems_l: { sku: 'drillionaire.gems.900',       consumable: true,  price: '$9.99', gems: 900 },
};

/* ------------------------------------------------------------- the dig */
export const WORLD_W = 10;          // tunnel world is 10 units wide
export const M_PER_UNIT = 10;       // 1 unit is shown to the player as 10 m
export const LAYER_ENDS = [50, 120, 215, 335, 465, 600]; // in units; the last one is the core
export const HARDNESS = [1, 1.6, 2.8, 5, 9, 16];
export const ORE_VALUE = [5, 7, 10, 15, 22, 32];
export const BASE_SPEED = 7.4;
export const BASE_FUEL = 9;         // seconds
export const DRILL_R = 0.62;
export const RUSH_PICKUPS = 55;     // pickups to fill the Gold Rush meter
export const RUSH_SECONDS = 5;

export interface Planet { name: string; hue: number; sky: [string, string]; layers: string[] }
export const PLANETS: Planet[] = [
  { name: 'Earth',   hue: 0,    sky: ['#4cc3e6', '#c9f2ee'], layers: ['Topsoil', 'Red clay', 'Permafrost', 'Crystal caves', 'Magma sea', 'The deep'] },
  { name: 'Moon',    hue: 205,  sky: ['#1c2450', '#6a7bb8'], layers: ['Moondust', 'Grey basalt', 'Ice vaults', 'Echo caves', 'Old lava', 'Dark heart'] },
  { name: 'Mars',    hue: -14,  sky: ['#d9724a', '#ffd9a8'], layers: ['Rust plains', 'Iron crust', 'Buried ocean', 'Ruby caves', 'Dead volcano', 'War vault'] },
  { name: 'Europa',  hue: 170,  sky: ['#2f6fb5', '#d8f4ff'], layers: ['Snowfield', 'Blue shelf', 'Slush sea', 'Coral caves', 'Steam vents', 'Leviathan'] },
  { name: 'Venus',   hue: 32,   sky: ['#e8a23c', '#fff0b8'], layers: ['Acid flats', 'Sulphur bed', 'Glass sheet', 'Amber caves', 'Furnace', 'Hidden city'] },
  { name: 'Titan',   hue: 75,   sky: ['#8a8f2e', '#f0e9a0'], layers: ['Tar dunes', 'Moss crust', 'Methane ice', 'Jade caves', 'Green fire', 'Sleeping god'] },
  { name: 'Pluto',   hue: 250,  sky: ['#33265e', '#b99be0'], layers: ['Frost dust', 'Plum rock', 'Deep freeze', 'Ghost caves', 'Cold flame', 'Last door'] },
  { name: 'Candy X', hue: 310,  sky: ['#ff8fc0', '#ffe3ee'], layers: ['Sprinkles', 'Fudge', 'Sherbet', 'Gumdrop caves', 'Hot syrup', 'Sugar core'] },
];
export const planetOf = (p: number): Planet => {
  const base = PLANETS[p % PLANETS.length];
  const lap = Math.floor(p / PLANETS.length);
  return lap ? { ...base, name: `${base.name} ${lap + 1}` } : base;
};
export const planetValue = (p: number) => 7 ** p;
export const planetCost = (p: number) => 10 ** p;
export const planetHardness = (p: number) => 1.25 ** p;

/* ------------------------------------------------------------ upgrades */
export type UpId = 'fuel' | 'power' | 'value' | 'magnet' | 'crew' | 'luck';
export interface Up { id: UpId; name: string; hint: string; cost: number; grow: number; max: number }
export const UPGRADES: Up[] = [
  { id: 'fuel',   name: 'Fuel',    hint: 'Dig for longer',         cost: 90,  grow: 1.4, max: 60 },
  { id: 'power',  name: 'Drill',   hint: 'Faster in hard rock',    cost: 110, grow: 1.4, max: 60 },
  { id: 'value',  name: 'Refinery', hint: 'Everything sells higher', cost: 130, grow: 1.42, max: 80 },
  { id: 'magnet', name: 'Magnet',  hint: 'Pull ore from further',  cost: 180, grow: 1.75, max: 20 },
  { id: 'crew',   name: 'Crew',    hint: 'Earns while you are away', cost: 220, grow: 1.6, max: 50 },
  { id: 'luck',   name: 'Luck',    hint: 'More and rarer relics',  cost: 300, grow: 1.9,  max: 20 },
];
export const upCost = (id: UpId, level: number, planet: number) => {
  const u = UPGRADES.find(x => x.id === id)!;
  return Math.round(u.cost * u.grow ** level * planetCost(planet));
};
export const fuelSeconds = (l: number) => BASE_FUEL + l * 0.75;
export const drillPower = (l: number) => 1.095 ** l;
export const valueMult = (l: number) => 1 + l * 0.12;
export const magnetRadius = (l: number) => 1.0 + l * 0.085;
export const crewPerMin = (l: number, planet: number) => (l ? 14 * 1.34 ** (l - 1) * planetValue(planet) : 0);
export const CREW_CAP_HOURS = 4;

/* -------------------------------------------------------------- relics */
export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';
export const RARITY: Record<Rarity, { weight: number; bonus: number; color: string }> = {
  Common:    { weight: 100, bonus: 2,  color: '#b9a894' },
  Uncommon:  { weight: 45,  bonus: 4,  color: '#4fbf5b' },
  Rare:      { weight: 16,  bonus: 7,  color: '#2f9de0' },
  Epic:      { weight: 5,   bonus: 12, color: '#b252e0' },
  Legendary: { weight: 1.4, bonus: 25, color: '#ff9417' },
  Mythic:    { weight: 0.35, bonus: 60, color: '#ff3f6c' },
};
export interface Relic { id: string; name: string; rarity: Rarity; layer: number }
export const RELICS: Relic[] = [
  { id: 'boot',     name: 'Old boot',         rarity: 'Common',    layer: 0 },
  { id: 'shoe',     name: 'Lucky horseshoe',  rarity: 'Common',    layer: 0 },
  { id: 'gnome',    name: 'Lost gnome',       rarity: 'Uncommon',  layer: 0 },
  { id: 'crown',    name: 'Buried crown',     rarity: 'Rare',      layer: 0 },
  { id: 'pot',      name: 'Clay pot',         rarity: 'Common',    layer: 1 },
  { id: 'arrow',    name: 'Flint arrowhead',  rarity: 'Common',    layer: 1 },
  { id: 'mask',     name: 'Bronze mask',      rarity: 'Uncommon',  layer: 1 },
  { id: 'idol',     name: 'Sun idol',         rarity: 'Epic',      layer: 1 },
  { id: 'fish',     name: 'Frozen fish',      rarity: 'Common',    layer: 2 },
  { id: 'ammonite', name: 'Ammonite',         rarity: 'Uncommon',  layer: 2 },
  { id: 'tusk',     name: 'Mammoth tusk',     rarity: 'Rare',      layer: 2 },
  { id: 'sabre',    name: 'Sabre-tooth skull', rarity: 'Epic',     layer: 2 },
  { id: 'geode',    name: 'Split geode',      rarity: 'Common',    layer: 3 },
  { id: 'key',      name: 'Crystal key',      rarity: 'Uncommon',  layer: 3 },
  { id: 'prism',    name: 'Watching prism',   rarity: 'Rare',      layer: 3 },
  { id: 'heart',    name: 'Crystal heart',    rarity: 'Legendary', layer: 3 },
  { id: 'dino',     name: 'Dino skull',       rarity: 'Uncommon',  layer: 4 },
  { id: 'blade',    name: 'Obsidian blade',   rarity: 'Rare',      layer: 4 },
  { id: 'egg',      name: 'Fire egg',         rarity: 'Epic',      layer: 4 },
  { id: 'feather',  name: 'Phoenix feather',  rarity: 'Legendary', layer: 4 },
  { id: 'robot',    name: 'Rusty robot',      rarity: 'Uncommon',  layer: 5 },
  { id: 'cube',     name: 'Humming cube',     rarity: 'Epic',      layer: 5 },
  { id: 'alien',    name: 'Visitor skull',    rarity: 'Legendary', layer: 5 },
  { id: 'star',     name: 'Star in a jar',    rarity: 'Mythic',    layer: 5 },
];
export type Variant = 0 | 1 | 2;
export const VARIANTS = [
  { name: '',        bonus: 1,  chance: 1 },
  { name: 'Golden',  bonus: 3,  chance: 1 / 14 },
  { name: 'Rainbow', bonus: 10, chance: 1 / 110 },
];
export const relicBonus = (r: Relic, v: number) => RARITY[r.rarity].bonus * VARIANTS[v].bonus;

/* -------------------------------------------------------------- drills */
export interface DrillSkin {
  id: string; name: string; gems: number; perk: string;
  body: string; dark: string; trim: string; bit: string; face: 'miner' | 'mole' | 'shark' | 'robot' | 'alien' | 'candy' | 'gold' | 'dragon';
  fuel?: number; power?: number; value?: number; magnet?: number; luck?: number;
}
export const DRILLS: DrillSkin[] = [
  { id: 'rusty',  name: 'Old Rusty',  gems: 0,   perk: 'Where it all began',  body: '#ffb81f', dark: '#d97f0c', trim: '#7a3b1d', bit: '#c9d1d6', face: 'miner' },
  { id: 'mole',   name: 'Moleson',    gems: 60,  perk: '+10% fuel',           body: '#8c6a5b', dark: '#61453a', trim: '#f29c9c', bit: '#e9dcc4', face: 'mole',   fuel: 0.1 },
  { id: 'shark',  name: 'Land Shark', gems: 140, perk: '+12% drill power',    body: '#4f8fb8', dark: '#2f6487', trim: '#eef7fb', bit: '#ffffff', face: 'shark',  power: 0.12 },
  { id: 'candy',  name: 'Sugar Rush', gems: 260, perk: '+20% ore value',      body: '#ff7eb0', dark: '#d64c86', trim: '#fff3f8', bit: '#ff4d6d', face: 'candy',  value: 0.2 },
  { id: 'robot',  name: 'Unit 08',    gems: 420, perk: '+25% magnet, +10% fuel', body: '#dfe6ea', dark: '#9fb0ba', trim: '#e8443a', bit: '#6c7b85', face: 'robot', magnet: 0.25, fuel: 0.1 },
  { id: 'alien',  name: 'Visitor',    gems: 650, perk: '+50% relic luck',     body: '#7ad957', dark: '#46a02c', trim: '#2b3a2a', bit: '#b7f7ff', face: 'alien',  luck: 0.5 },
  { id: 'dragon', name: 'Emberjaw',   gems: 950, perk: '+25% power, +25% value', body: '#d93a2b', dark: '#96201a', trim: '#ffcf4a', bit: '#ffe6a8', face: 'dragon', power: 0.25, value: 0.25 },
  { id: 'gold',   name: 'Midas',      gems: -1,  perk: 'Comes with the Drillionaire Pack', body: '#ffd23e', dark: '#e09a10', trim: '#fff6cf', bit: '#fff0a0', face: 'gold', fuel: 0.15, value: 0.15 },
];

/* ------------------------------------------------------- free rewards */
export const DAILY = [
  { gems: 5 }, { hauls: 2 }, { gems: 10 }, { hauls: 4 }, { gems: 15 }, { hauls: 6 }, { gems: 50 },
] as { gems?: number; hauls?: number }[];
export const FREE_GEMS = { gems: 5, perDay: 5 };
export const FIRST_DIG_MIN = 200;   // a clumsy first dig is topped up to this, enough for two upgrades
export const REFUEL = { fraction: 0.5, gems: 10 };
export const COIN_PACKS = [{ gems: 25, hauls: 3 }, { gems: 90, hauls: 12 }];
export const LAYER_GEMS = 3;   // first time you ever reach a layer on a planet
export const CORE_GEMS = 40;

export type MissionKind = 'ore' | 'smash' | 'tnt' | 'fuel' | 'rush' | 'relic' | 'depth' | 'bug' | 'runs';
export const MISSIONS: { kind: MissionKind; text: (n: number) => string; targets: number[]; gems: number[] }[] = [
  { kind: 'ore',   text: n => `Collect ${n} ore`,              targets: [150, 400, 1000], gems: [5, 8, 12] },
  { kind: 'smash', text: n => `Smash ${n} boulders`,           targets: [5, 15, 40],      gems: [5, 8, 12] },
  { kind: 'tnt',   text: n => `Set off ${n} TNT crates`,       targets: [4, 10, 25],      gems: [5, 8, 12] },
  { kind: 'fuel',  text: n => `Grab ${n} fuel cans`,           targets: [6, 20, 50],      gems: [5, 8, 12] },
  { kind: 'rush',  text: n => `Trigger ${n} Gold Rush${n > 1 ? 'es' : ''}`, targets: [2, 6, 15], gems: [6, 9, 14] },
  { kind: 'relic', text: n => `Dig up ${n} relic${n > 1 ? 's' : ''}`, targets: [1, 4, 10], gems: [6, 10, 15] },
  { kind: 'bug',   text: n => `Catch ${n} gold beetle${n > 1 ? 's' : ''}`, targets: [1, 4, 10], gems: [6, 10, 15] },
  { kind: 'runs',  text: n => `Finish ${n} digs`,              targets: [4, 10, 25],      gems: [5, 8, 12] },
];
