import { KEEPSAKES, MARA_BASE, RECIPES, TOTAL_DAYS } from './config.js';
import { addFloatingText, triggerEventBanner } from './survival.js';

export function getRecipeCost(recipe, state) {
  if (recipe.id === 'pyreStage') {
    const stage = state.structures.pyre.stage;
    if (stage >= 3) return null;
    return recipe.costByStage[stage];
  }
  return recipe.cost;
}

export function isRecipeDone(recipe, state) {
  if (recipe.id === 'campfire') return state.structures.campfire.built;
  if (recipe.id === 'spear') return state.mara.hasSpear;
  if (recipe.id === 'shelter') return state.structures.shelter.built;
  if (recipe.id === 'dryingRack') return state.structures.dryingRack.built;
  if (recipe.id === 'pyreStage') return state.structures.pyre.stage >= 3;
  return false;
}

export function canAffordCost(inventory, cost) {
  if (!cost) return false;
  for (const [item, qty] of Object.entries(cost)) {
    if ((inventory[item] ?? 0) < qty) return false;
  }
  return true;
}

export function spendCost(inventory, cost) {
  for (const [item, qty] of Object.entries(cost)) {
    inventory[item] = Math.max(0, (inventory[item] ?? 0) - qty);
  }
}

export function performCraft(state, recipeId, sound) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, reason: 'Unknown recipe' };
  if (isRecipeDone(recipe, state)) {
    addFloatingText(state, state.mara.x, state.mara.y - 34, 'ALREADY BUILT', '#d5c7a8');
    return { ok: false, reason: 'Already built' };
  }

  const cost = getRecipeCost(recipe, state);
  if (!canAffordCost(state.inventory, cost)) {
    addFloatingText(state, state.mara.x, state.mara.y - 34, 'NEED MORE MATERIALS', '#f28b79');
    return { ok: false, reason: 'Insufficient resources' };
  }

  spendCost(state.inventory, cost);
  const lm = state.world.landmarks;

  if (recipeId === 'campfire') {
    state.structures.campfire.built = true;
    state.structures.campfire.fuel = 80;
    addFloatingText(state, lm.campfireSlot.x, lm.campfireSlot.y - 24, 'CAMPFIRE LIT!', '#ffbf5e');
  } else if (recipeId === 'spear') {
    state.mara.hasSpear = true;
    state.mara.spearDurability = Math.max(state.mara.spearDurability || 0, 12);
    addFloatingText(state, state.mara.x, state.mara.y - 34, 'CRAFTED SPEAR', '#9ad4eb');
  } else if (recipeId === 'shelter') {
    state.structures.shelter.built = true;
    addFloatingText(state, lm.shelterSlot.x, lm.shelterSlot.y - 28, 'SHELTER BUILT!', '#8fd19e');
  } else if (recipeId === 'dryingRack') {
    state.structures.dryingRack.built = true;
    addFloatingText(state, lm.dryingRackSlot.x, lm.dryingRackSlot.y - 24, 'DRYING RACK BUILT!', '#e8b36d');
  } else if (recipeId === 'pyreStage') {
    state.structures.pyre.stage += 1;
    const st = state.structures.pyre.stage;
    addFloatingText(state, lm.pyre.x, lm.pyre.y - 40, `PYRE STAGE ${st}/3`, '#ffd27a');
    if (st === 3) {
      triggerEventBanner(state, 'SIGNAL PYRE BUILT — SURVIVE TO DAWN DAY 6!', '#ffd68a', 4.0);
    }
  }

  if (sound) sound.playCraft();
  return { ok: true };
}

export function lightSignalPyre(state, sound) {
  if (state.structures.pyre.stage < 3) {
    addFloatingText(state, state.mara.x, state.mara.y - 36, 'FINISH PYRE STAGES FIRST', '#f28b79');
    return { ok: false, reason: 'Pyre incomplete' };
  }
  if (state.day <= TOTAL_DAYS) {
    addFloatingText(state, state.mara.x, state.mara.y - 36, 'WAIT FOR DAWN DAY 6', '#f2cc84');
    return { ok: false, reason: 'Wait until Dawn Day 6' };
  }
  if ((state.inventory.oil ?? 0) < 1) {
    addFloatingText(state, state.mara.x, state.mara.y - 36, 'NEED 1 OIL FLASK TO LIGHT', '#f28b79');
    return { ok: false, reason: 'Need 1 oil flask' };
  }

  state.inventory.oil -= 1;
  state.structures.pyre.lit = true;
  state.screen = 'end';
  state.outcome = {
    won: true,
    cause: 'rescued',
    day: state.day,
    phase: 'DAWN',
    title: 'RESCUED AT DAWN',
    line: 'THE WIDE SKY SAW THE LIGHT.',
  };
  if (sound) sound.playVictory();
  return { ok: true };
}

export function interactWithWorld(state, sound) {
  const mx = state.mara.x;
  const my = state.mara.y;
  const lm = state.world.landmarks;

  // 1. Signal Pyre on Headland (light at dawn Day 6, or add stage if close)
  if (Math.hypot(mx - lm.pyre.x, my - lm.pyre.y) <= MARA_BASE.interactRadius + 16) {
    if (state.structures.pyre.stage >= 3) {
      return lightSignalPyre(state, sound);
    }
    const res = performCraft(state, 'pyreStage', sound);
    if (res.ok) return res;
  }

  // 2. Tobin at Boathouse doorway (feed or talk)
  if (Math.hypot(mx - lm.boathouse.x, my - (lm.boathouse.y + 38)) <= MARA_BASE.interactRadius + 12) {
    return interactWithTobin(state, sound);
  }

  // 3. Drying Rack (smoke raw fish -> smoked fish)
  if (state.structures.dryingRack.built && Math.hypot(mx - lm.dryingRackSlot.x, my - lm.dryingRackSlot.y) <= MARA_BASE.interactRadius) {
    if ((state.inventory.rawFish ?? 0) > 0) {
      state.inventory.rawFish -= 1;
      state.inventory.smokedFish = (state.inventory.smokedFish ?? 0) + 1;
      state.stats.fishSmoked += 1;
      addFloatingText(state, lm.dryingRackSlot.x, lm.dryingRackSlot.y - 28, '+1 SMOKED FISH', '#f0a656');
      if (sound) sound.playCraft();
      return { ok: true, action: 'smokeFish' };
    }
    addFloatingText(state, lm.dryingRackSlot.x, lm.dryingRackSlot.y - 26, 'NEED RAW FISH', '#d5c7a8');
    return { ok: false, reason: 'Need raw fish' };
  }

  // 4. Campfire (stoke with wood, or cook raw fish if wood low? Prioritize stoke if fuel < 92)
  if (state.structures.campfire.built && Math.hypot(mx - lm.campfireSlot.x, my - lm.campfireSlot.y) <= MARA_BASE.interactRadius) {
    if ((state.inventory.wood ?? 0) > 0 && state.structures.campfire.fuel < 95) {
      state.inventory.wood -= 1;
      state.structures.campfire.fuel = Math.min(100, state.structures.campfire.fuel + 34);
      addFloatingText(state, lm.campfireSlot.x, lm.campfireSlot.y - 28, 'STOKED FIRE (-1 WOOD)', '#ffb95c');
      if (sound) sound.playPickup();
      return { ok: true, action: 'stoke' };
    }
  }

  // 5. Shelter Lean-To (sleep to skip dusk/night to dawn at hunger + fire cost)
  if (state.structures.shelter.built && Math.hypot(mx - lm.shelterSlot.x, my - lm.shelterSlot.y) <= MARA_BASE.interactRadius) {
    return sleepInShelter(state, sound);
  }

  // 6. Gather nearest resource node
  let bestNode = null;
  let bestDist = MARA_BASE.interactRadius + 6;
  for (const node of state.world.nodes) {
    if (node.charges <= 0) continue;
    const d = Math.hypot(mx - node.x, my - node.y);
    if (d < bestDist) {
      bestDist = d;
      bestNode = node;
    }
  }
  if (bestNode) {
    if (bestNode.requiresSpear && !state.mara.hasSpear) {
      addFloatingText(state, bestNode.x, bestNode.y - 24, 'NEED SPEAR TO FISH', '#f28b79');
      return { ok: false, reason: 'Spear required' };
    }
    bestNode.charges -= 1;
    bestNode.shakeTimer = 0.25;
    if (bestNode.charges <= 0) {
      bestNode.depletedDay = state.day;
    }
    const qty = bestNode.amount;
    state.inventory[bestNode.yieldItem] = (state.inventory[bestNode.yieldItem] ?? 0) + qty;
    addFloatingText(state, bestNode.x, bestNode.y - 22, `+${qty} ${bestNode.label}`, '#e9f2c7');
    if (sound) sound.playPickup();
    return { ok: true, action: 'gather', nodeId: bestNode.id };
  }

  return { ok: false, reason: 'Nothing in range' };
}

export function interactWithTobin(state, sound) {
  const bh = state.world.landmarks.boathouse;
  let foodKey = null;
  let healAmount = 0;
  let label = '';

  if ((state.inventory.smokedFish ?? 0) > 0) {
    foodKey = 'smokedFish';
    healAmount = 45;
    label = 'SMOKED FISH';
  } else if ((state.inventory.rawFish ?? 0) > 0) {
    foodKey = 'rawFish';
    healAmount = 22;
    label = 'RAW FISH';
  } else if ((state.inventory.berries ?? 0) > 0) {
    foodKey = 'berries';
    healAmount = 18;
    label = 'BERRIES';
  }

  if (!foodKey) {
    state.tobin.speech = state.day === 1 ? 'Bring berries or fish, Mara.' : 'Build the pyre HIGH, girl.';
    state.tobin.speechTimer = 4.0;
    addFloatingText(state, bh.x, bh.y + 8, 'NO FOOD FOR TOBIN', '#f2cc84');
    return { ok: false, reason: 'No food' };
  }

  state.inventory[foodKey] -= 1;
  state.tobin.health = Math.min(100, state.tobin.health + healAmount);
  state.tobin.fedToday = true;
  state.tobin.fedDaysCount += 1;
  state.tobin.speech =
    foodKey === 'smokedFish'
      ? 'Smoked fish! That warms my bones.'
      : 'Thank you, Mara. Keep the fire fed.';
  state.tobin.speechTimer = 4.5;
  addFloatingText(state, bh.x, bh.y + 8, `FED TOBIN (+${healAmount} HP, -1 ${label})`, '#9ce3a8');
  if (sound) sound.playPickup();
  return { ok: true, action: 'feedTobin', foodKey };
}

export function eatFood(state, sound) {
  let foodKey = null;
  let hungerGain = 0;
  let healthGain = 0;

  if ((state.inventory.smokedFish ?? 0) > 0) {
    foodKey = 'smokedFish';
    hungerGain = 52;
    healthGain = 14;
  } else if ((state.inventory.berries ?? 0) > 0) {
    foodKey = 'berries';
    hungerGain = 26;
    healthGain = 6;
  } else if ((state.inventory.rawFish ?? 0) > 0) {
    foodKey = 'rawFish';
    hungerGain = 22;
    healthGain = 0;
  }

  if (!foodKey) {
    addFloatingText(state, state.mara.x, state.mara.y - 32, 'NO FOOD TO EAT', '#f28b79');
    return { ok: false, reason: 'No food' };
  }

  state.inventory[foodKey] -= 1;
  state.mara.hunger = Math.min(MARA_BASE.maxHunger, state.mara.hunger + hungerGain);
  state.mara.health = Math.min(MARA_BASE.maxHealth, state.mara.health + healthGain);
  addFloatingText(state, state.mara.x, state.mara.y - 32, `+${hungerGain} HUNGER`, '#f6c86b');
  if (sound) sound.playPickup();
  return { ok: true, foodKey };
}

export function sleepInShelter(state, sound) {
  if (state.dayTimeNorm < 0.52) {
    addFloatingText(state, state.mara.x, state.mara.y - 34, 'REST AT DUSK OR NIGHT', '#d5c7a8');
    return { ok: false, reason: 'Only skip dusk/night' };
  }
  if (state.day > TOTAL_DAYS) {
    return { ok: false, reason: 'Already dawn Day 6' };
  }

  const lm = state.world.landmarks;
  state.mara.hunger = Math.max(0, state.mara.hunger - 22);
  state.mara.warmth = Math.min(100, state.mara.warmth + 35);
  if (state.structures.campfire.built) {
    state.structures.campfire.fuel = Math.max(0, state.structures.campfire.fuel - 35);
  }
  state.dayTimeNorm = 0.995; // advance immediately into next dawn cleanly
  addFloatingText(state, lm.shelterSlot.x, lm.shelterSlot.y - 32, 'SLEPT TO DAWN (-22 HUNGER)', '#9fd4eb');
  if (sound) sound.playDawn();
  return { ok: true, action: 'sleep' };
}

export function applyKeepsakeBonus(state, keepsakeId) {
  state.selectedKeepsake = keepsakeId;
  if (keepsakeId === 'knife') {
    state.mara.hasSpear = true;
    state.mara.spearDurability = 18;
  } else if (keepsakeId === 'flask') {
    state.inventory.oil += 1;
    state.mara.lanternBonus = 34;
  } else if (keepsakeId === 'bell') {
    state.moss.bellBonus = 1.45;
  }
}

export function getKeepsakeList() {
  return KEEPSAKES;
}
