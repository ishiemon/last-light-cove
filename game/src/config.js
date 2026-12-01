// All game constants, day schedules, palettes, recipes, and character definitions.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const FIXED_DT = 1 / 60;
export const WORLD_WIDTH = 2200;
export const WORLD_HEIGHT = 1500;
export const DAY_DURATION = 100; // seconds per full day-night cycle
export const TOTAL_DAYS = 5;

export const ITEM_ORDER = [
  'wood',
  'stone',
  'fiber',
  'berries',
  'rawFish',
  'smokedFish',
  'oil',
];

export const ITEM_META = {
  wood: { label: 'WOOD', short: 'Wood', color: '#c48349' },
  stone: { label: 'STONE', short: 'Stone', color: '#9ba8b4' },
  fiber: { label: 'KELP', short: 'Fiber', color: '#5c9f72' },
  berries: { label: 'BERRIES', short: 'Berries', color: '#d94858' },
  rawFish: { label: 'RAW FISH', short: 'Fish', color: '#6cb4d9' },
  smokedFish: { label: 'SMOKED', short: 'Smoked', color: '#e69b50' },
  oil: { label: 'OIL', short: 'Oil', color: '#eab949' },
};

export const DAY_PHASES = [
  { id: 'dawn', label: 'DAWN', start: 0.0, end: 0.18, darkness: 0.12, tint: [248, 188, 120] },
  { id: 'day', label: 'DAY', start: 0.18, end: 0.56, darkness: 0.04, tint: [224, 236, 242] },
  { id: 'dusk', label: 'DUSK', start: 0.56, end: 0.74, darkness: 0.34, tint: [226, 134, 72] },
  { id: 'night', label: 'NIGHT', start: 0.74, end: 1.0, darkness: 0.80, tint: [10, 22, 46] },
];

export const DAY_DEFINITIONS = {
  1: {
    title: 'THE WRECK',
    subtitle: 'Pale morning — gather driftwood, berries, and build a fire before dark',
    skyTop: '#567892',
    skyBottom: '#c9d7dc',
    groundTint: 'rgba(210, 226, 228, 0.06)',
    weather: 'clear',
    wind: 0.18,
    rainIntensity: 0,
    berryRichness: 1.0,
    stagMode: 'watch',
    stagSpeed: 112,
    stagBoldness: 18,
    hasYearling: false,
    fireDrainMul: 1.0,
    fireRadiusMul: 1.0,
  },
  2: {
    title: 'FIRST RAIN',
    subtitle: 'Midday squalls chill the cove — Tobin whittles a spear if fed',
    skyTop: '#456179',
    skyBottom: '#9db1bd',
    groundTint: 'rgba(130, 165, 190, 0.10)',
    weather: 'rain',
    wind: 0.38,
    rainIntensity: 0.7,
    berryRichness: 0.8,
    stagMode: 'hunt',
    stagSpeed: 132,
    stagBoldness: 38,
    hasYearling: false,
    fireDrainMul: 1.15,
    fireRadiusMul: 0.94,
  },
  3: {
    title: 'THE LONG DUSK',
    subtitle: 'Amber haze — cinder foxes prowl and the yearling stalks the treeline',
    skyTop: '#6b4f52',
    skyBottom: '#df9a64',
    groundTint: 'rgba(225, 135, 65, 0.12)',
    weather: 'clear',
    wind: 0.28,
    rainIntensity: 0,
    berryRichness: 0.45,
    stagMode: 'hunt',
    stagSpeed: 148,
    stagBoldness: 58,
    hasYearling: true,
    fireDrainMul: 1.1,
    fireRadiusMul: 0.92,
  },
  4: {
    title: 'STORM',
    subtitle: 'Gale all day — fire shrinks, warmth fades fast without shelter',
    skyTop: '#26384b',
    skyBottom: '#5a7288',
    groundTint: 'rgba(40, 72, 106, 0.18)',
    weather: 'storm',
    wind: 0.95,
    rainIntensity: 1.0,
    berryRichness: 0.4,
    stagMode: 'hunt',
    stagSpeed: 160,
    stagBoldness: 78,
    hasYearling: true,
    fireDrainMul: 1.6,
    fireRadiusMul: 0.72,
  },
  5: {
    title: 'THE LAST TIMBER',
    subtitle: 'Bitter clear cold — finish the headland pyre and endure the longest night',
    skyTop: '#3e5e7c',
    skyBottom: '#b9cadb',
    groundTint: 'rgba(165, 200, 230, 0.08)',
    weather: 'clear',
    wind: 0.35,
    rainIntensity: 0,
    berryRichness: 0.55,
    stagMode: 'hunt',
    stagSpeed: 174,
    stagBoldness: 96,
    hasYearling: true,
    fireDrainMul: 1.25,
    fireRadiusMul: 0.88,
  },
  6: {
    title: 'THE WIDE SKY',
    subtitle: 'Dawn breaks over Last Light Cove — light the signal pyre!',
    skyTop: '#516c8d',
    skyBottom: '#f4b375',
    groundTint: 'rgba(248, 196, 126, 0.14)',
    weather: 'clear',
    wind: 0.15,
    rainIntensity: 0,
    berryRichness: 0.6,
    stagMode: 'flee',
    stagSpeed: 130,
    stagBoldness: 0,
    hasYearling: false,
    fireDrainMul: 1.0,
    fireRadiusMul: 1.0,
  },
};

export const RECIPES = [
  {
    id: 'campfire',
    key: '1',
    name: 'Campfire',
    cost: { wood: 5, stone: 3 },
    purpose: 'Warmth + wards off the Stag',
    repeatable: false,
  },
  {
    id: 'spear',
    key: '2',
    name: 'Spear',
    cost: { wood: 3, stone: 1 },
    purpose: 'Strike creatures + catch fish',
    repeatable: false,
  },
  {
    id: 'shelter',
    key: '3',
    name: 'Shelter Lean-To',
    cost: { wood: 8, fiber: 4 },
    purpose: 'Block storm wet + sleep to dawn',
    repeatable: false,
  },
  {
    id: 'dryingRack',
    key: '4',
    name: 'Drying Rack',
    cost: { wood: 4, fiber: 2 },
    purpose: 'Smoke fish for Tobin (+45 HP)',
    repeatable: false,
  },
  {
    id: 'pyreStage',
    key: '5',
    name: 'Signal Pyre',
    costByStage: [
      { wood: 6, stone: 3 },
      { wood: 8, stone: 3 },
      { wood: 6, oil: 2 },
    ],
    purpose: 'Headland beacon (3 stages to win)',
    repeatable: true,
  },
];

export const KEEPSAKES = [
  {
    id: 'knife',
    name: "Take Tobin's Knife",
    detail: '+1 Spear & faster harvest',
  },
  {
    id: 'flask',
    name: 'Take a Fuller Oil Flask',
    detail: '+1 Oil & brighter lantern',
  },
  {
    id: 'bell',
    name: "Take Moss's Bell",
    detail: 'Wider bark & fox scare',
  },
];

export const MARA_BASE = {
  walkSpeed: 196,
  sprintSpeed: 288,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  lanternRadius: 118,
  campfireBaseRadius: 235,
  interactRadius: 82,
};
