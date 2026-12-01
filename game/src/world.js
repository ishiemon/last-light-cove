import { WORLD_WIDTH, WORLD_HEIGHT } from './config.js';

export function createWorld(rng) {
  const landmarks = {
    boathouse: { x: 865, y: 690, w: 150, h: 112 },
    campfireSlot: { x: 995, y: 825 },
    shelterSlot: { x: 1140, y: 745 },
    dryingRackSlot: { x: 1105, y: 905 },
    signpost: { x: 800, y: 855 },
    wreck: { x: 540, y: 940, w: 190, h: 95 },
    lighthouse: { x: 1415, y: 605 },
    pyre: { x: 1465, y: 745 },
    shallowsCenter: { x: 970, y: 1125 },
    treelineY: 365,
  };

  const trees = [];
  for (let i = 0; i < 42; i++) {
    const x = rng.nextRange(250, 1980);
    const y = rng.nextRange(130, 355);
    const distLighthouse = Math.hypot(x - landmarks.lighthouse.x, y - landmarks.lighthouse.y);
    if (distLighthouse < 170) continue;
    trees.push({
      x,
      y,
      scale: rng.nextRange(0.82, 1.24),
      tone: rng.nextRange(0, 1),
    });
  }
  // Extra shelter trees flanking west and east cove ridges
  const flankCoords = [
    [325, 515], [385, 440], [450, 480], [1485, 430], [1560, 385], [1930, 560], [1890, 740],
  ];
  for (const [fx, fy] of flankCoords) {
    trees.push({ x: fx, y: fy, scale: rng.nextRange(0.88, 1.12), tone: rng.nextRange(0, 1) });
  }

  const rocks = [];
  for (let i = 0; i < 24; i++) {
    rocks.push({
      x: rng.nextRange(300, 1940),
      y: rng.nextRange(410, 990),
      r: rng.nextRange(8, 17),
    });
  }

  const puddles = [];
  for (let i = 0; i < 16; i++) {
    puddles.push({
      x: rng.nextRange(460, 1520),
      y: rng.nextRange(520, 960),
      rx: rng.nextRange(18, 36),
      ry: rng.nextRange(9, 16),
      phase: rng.nextRange(0, Math.PI * 2),
    });
  }

  const nodes = buildInitialNodes(landmarks);

  return {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    landmarks,
    trees,
    rocks,
    puddles,
    nodes,
  };
}

function buildInitialNodes(landmarks) {
  const raw = [
    // Driftwood piles along beach & cove
    { id: 'wood-1', kind: 'wood', label: 'DRIFTWOOD', x: 640, y: 970, yieldItem: 'wood', amount: 2, maxCharges: 3, respawnDays: 1 },
    { id: 'wood-2', kind: 'wood', label: 'DRIFTWOOD', x: 825, y: 930, yieldItem: 'wood', amount: 2, maxCharges: 3, respawnDays: 1 },
    { id: 'wood-3', kind: 'wood', label: 'DRIFTWOOD', x: 1220, y: 990, yieldItem: 'wood', amount: 2, maxCharges: 3, respawnDays: 1 },
    { id: 'wood-4', kind: 'wood', label: 'DRIFTWOOD', x: 1380, y: 935, yieldItem: 'wood', amount: 2, maxCharges: 3, respawnDays: 1 },
    { id: 'wood-5', kind: 'wood', label: 'TIMBER LOG', x: 1470, y: 635, yieldItem: 'wood', amount: 3, maxCharges: 3, respawnDays: 1 },
    { id: 'wood-6', kind: 'wood', label: 'TIMBER LOG', x: 1180, y: 470, yieldItem: 'wood', amount: 3, maxCharges: 3, respawnDays: 1 },
    { id: 'wood-7', kind: 'wood', label: 'TIMBER LOG', x: 690, y: 515, yieldItem: 'wood', amount: 3, maxCharges: 3, respawnDays: 1 },
    { id: 'wood-8', kind: 'wood', label: 'DRIFTWOOD', x: 545, y: 865, yieldItem: 'wood', amount: 2, maxCharges: 3, respawnDays: 1 },
    { id: 'wood-9', kind: 'wood', label: 'DRIFTWOOD', x: 1555, y: 785, yieldItem: 'wood', amount: 2, maxCharges: 3, respawnDays: 1 },

    // Stones along ridges & cliffs
    { id: 'stone-1', kind: 'stone', label: 'SHORE STONE', x: 895, y: 550, yieldItem: 'stone', amount: 2, maxCharges: 3, respawnDays: 2 },
    { id: 'stone-2', kind: 'stone', label: 'SHORE STONE', x: 1315, y: 560, yieldItem: 'stone', amount: 2, maxCharges: 3, respawnDays: 2 },
    { id: 'stone-3', kind: 'stone', label: 'HEADLAND ROCK', x: 1585, y: 525, yieldItem: 'stone', amount: 2, maxCharges: 3, respawnDays: 2 },
    { id: 'stone-4', kind: 'stone', label: 'HEADLAND ROCK', x: 1755, y: 790, yieldItem: 'stone', amount: 2, maxCharges: 3, respawnDays: 2 },
    { id: 'stone-5', kind: 'stone', label: 'SHORE STONE', x: 610, y: 740, yieldItem: 'stone', amount: 2, maxCharges: 3, respawnDays: 2 },

    // Berry bushes (northern slopes)
    { id: 'berry-1', kind: 'berries', label: 'COAST BERRIES', x: 760, y: 610, yieldItem: 'berries', amount: 2, maxCharges: 2, respawnDays: 1 },
    { id: 'berry-2', kind: 'berries', label: 'COAST BERRIES', x: 1055, y: 530, yieldItem: 'berries', amount: 2, maxCharges: 2, respawnDays: 1 },
    { id: 'berry-3', kind: 'berries', label: 'COAST BERRIES', x: 1290, y: 660, yieldItem: 'berries', amount: 2, maxCharges: 2, respawnDays: 1 },
    { id: 'berry-4', kind: 'berries', label: 'COAST BERRIES', x: 545, y: 635, yieldItem: 'berries', amount: 2, maxCharges: 2, respawnDays: 1 },

    // Kelp / fiber washed onto sandbar
    { id: 'fiber-1', kind: 'fiber', label: 'SEA KELP', x: 700, y: 1050, yieldItem: 'fiber', amount: 2, maxCharges: 3, respawnDays: 1 },
    { id: 'fiber-2', kind: 'fiber', label: 'SEA KELP', x: 1030, y: 1065, yieldItem: 'fiber', amount: 2, maxCharges: 3, respawnDays: 1 },
    { id: 'fiber-3', kind: 'fiber', label: 'SEA KELP', x: 1320, y: 1020, yieldItem: 'fiber', amount: 2, maxCharges: 3, respawnDays: 1 },

    // Wreck crates containing lamp oil flasks
    { id: 'oil-1', kind: 'oil', label: 'OIL FLASK', x: landmarks.wreck.x - 42, y: landmarks.wreck.y + 44, yieldItem: 'oil', amount: 1, maxCharges: 1, respawnDays: 99 },
    { id: 'oil-2', kind: 'oil', label: 'OIL FLASK', x: landmarks.wreck.x + 68, y: landmarks.wreck.y + 26, yieldItem: 'oil', amount: 1, maxCharges: 1, respawnDays: 99 },
    { id: 'oil-3', kind: 'oil', label: 'OIL CACHE', x: landmarks.lighthouse.x - 48, y: landmarks.lighthouse.y + 68, yieldItem: 'oil', amount: 1, maxCharges: 1, respawnDays: 99 },
    { id: 'oil-4', kind: 'oil', label: 'OIL CRATE', x: 1365, y: 885, yieldItem: 'oil', amount: 1, maxCharges: 1, respawnDays: 99 },

    // Shallow-water fishing spots (requires spear)
    { id: 'fish-1', kind: 'fish', label: 'SHALLOWS FISH', x: 845, y: 1110, yieldItem: 'rawFish', amount: 1, maxCharges: 3, respawnDays: 1, requiresSpear: true },
    { id: 'fish-2', kind: 'fish', label: 'SHALLOWS FISH', x: 1140, y: 1105, yieldItem: 'rawFish', amount: 1, maxCharges: 3, respawnDays: 1, requiresSpear: true },
  ];

  return raw.map((n) => ({
    ...n,
    charges: n.maxCharges,
    depletedDay: -1,
    shakeTimer: 0,
  }));
}

export function isPointWalkable(x, y) {
  if (x < 265 || x > 1965 || y < 290 || y > 1145) return false;
  // Keep deep cove water west-south blocked
  const shorelineY = getShorelineY(x);
  if (y > shorelineY + 48) return false;
  // Boathouse interior obstacle
  if (x > 798 && x < 932 && y > 635 && y < 725) return false;
  // Lighthouse tower base
  if (Math.hypot(x - 1415, y - 605) < 38) return false;
  return true;
}

export function getShorelineY(x) {
  // Smooth coastal cove curve: dips deeper in center, rises onto headland on east
  const norm = (x - 250) / 1720;
  const coveDip = Math.sin(Math.max(0, Math.min(1, norm)) * Math.PI) * 145;
  const headlandLift = x > 1420 ? ((x - 1420) / 560) * 195 : 0;
  return 945 + coveDip - headlandLift;
}

export function clampToIsland(pos) {
  let x = Math.max(275, Math.min(1955, pos.x));
  let y = Math.max(300, Math.min(1135, pos.y));
  const maxShoreY = getShorelineY(x) + 42;
  if (y > maxShoreY) y = maxShoreY;
  // Push outside boathouse footprint
  if (x > 798 && x < 932 && y > 635 && y < 725) {
    const dyTop = Math.abs(y - 635);
    const dyBot = Math.abs(725 - y);
    const dxLeft = Math.abs(x - 798);
    const dxRight = Math.abs(932 - x);
    const minD = Math.min(dyTop, dyBot, dxLeft, dxRight);
    if (minD === dyBot) y = 726;
    else if (minD === dyTop) y = 634;
    else if (minD === dxLeft) x = 797;
    else x = 933;
  }
  const dxL = x - 1415;
  const dyL = y - 605;
  const dL = Math.hypot(dxL, dyL);
  if (dL < 39 && dL > 0.001) {
    x = 1415 + (dxL / dL) * 40;
    y = 605 + (dyL / dL) * 40;
  }
  return { x, y };
}
