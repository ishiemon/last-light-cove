import { FIXED_DT, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';

function createScriptedInput() {
  const pressed = new Set();
  let moveX = 0;
  let moveY = 0;
  let sprint = false;

  return {
    setMove(dx, dy, isSprint = false) {
      moveX = dx;
      moveY = dy;
      sprint = isSprint;
    },
    press(code) {
      pressed.add(code);
    },
    getMoveVector() {
      const mag = Math.hypot(moveX, moveY);
      if (mag > 1) return { dx: moveX / mag, dy: moveY / mag };
      return { dx: moveX, dy: moveY };
    },
    isSprinting: () => sprint,
    consumePressed(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    consumeClick: () => null,
    endFrame() {
      pressed.clear();
    },
  };
}

function walkToward(state, simInput, targetX, targetY, steps, stepFn, tol = 28) {
  for (let i = 0; i < steps; i++) {
    const dx = targetX - state.mara.x;
    const dy = targetY - state.mara.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= tol) {
      simInput.setMove(0, 0, false);
      return true;
    }
    simInput.setMove(dx / dist, dy / dist, false);
    stepFn(state, simInput, FIXED_DT, null);
    simInput.endFrame();
  }
  simInput.setMove(0, 0, false);
  return false;
}

function advanceSteps(state, simInput, count, stepFn) {
  simInput.setMove(0, 0, false);
  for (let i = 0; i < count; i++) {
    stepFn(state, simInput, FIXED_DT, null);
    simInput.endFrame();
  }
}

function gatherNodeById(state, simInput, nodeId, stepFn, hits = 1) {
  const node = state.world.nodes.find((n) => n.id === nodeId);
  if (!node || node.charges <= 0) return;
  walkToward(state, simInput, node.x, node.y, 700, stepFn, 56);
  for (let h = 0; h < hits; h++) {
    if (node.charges <= 0) break;
    simInput.press('KeyE');
    stepFn(state, simInput, FIXED_DT, null);
    simInput.endFrame();
    advanceSteps(state, simInput, 10, stepFn);
  }
}

export function stageShotScene(shotName, state, stepFn) {
  const simInput = createScriptedInput();
  const lm = state.world.landmarks;

  if (shotName === 'cover') {
    advanceSteps(state, simInput, 36, stepFn);
    // Space enlarged Mara & Moss cleanly in the clearing for crisp silhouettes & captions
    state.mara.x = lm.campfireSlot.x - 10;
    state.mara.y = lm.campfireSlot.y + 28;
    state.mara.facing = 1;
    state.moss.x = lm.campfireSlot.x - 86;
    state.moss.y = lm.campfireSlot.y + 38;
    state.moss.facing = 1;
    // Gloom Stag watching from inside the northern treeline pines (as in Day 1 arc)
    state.creatures.stag.active = true;
    state.creatures.stag.mode = 'watch';
    state.creatures.stag.x = 1152;
    state.creatures.stag.y = 532;
    state.creatures.stag.facingAngle = Math.atan2(state.mara.y - 532, state.mara.x - 1152);
    // Stage three gulls wheeling over the cove & headland
    const coverGulls = [
      { x: 695, y: 552, flapPhase: 0.4 },
      { x: 1278, y: 572, flapPhase: 2.1 },
      { x: 1555, y: 878, flapPhase: 1.0 },
    ];
    for (let i = 0; i < coverGulls.length && i < state.creatures.gulls.length; i++) {
      state.creatures.gulls[i].flying = true;
      state.creatures.gulls[i].x = coverGulls[i].x;
      state.creatures.gulls[i].y = coverGulls[i].y;
      state.creatures.gulls[i].flapPhase = coverGulls[i].flapPhase;
    }
    return state;
  }

  simInput.press('Enter');
  stepFn(state, simInput, FIXED_DT, null);
  simInput.endFrame();

  if (shotName === 'gather') {
    // Day 1: gather resources, feed Tobin, build campfire, lean-to shelter & drying rack
    gatherNodeById(state, simInput, 'wood-1', stepFn, 2);
    gatherNodeById(state, simInput, 'wood-3', stepFn, 2);
    gatherNodeById(state, simInput, 'wood-4', stepFn, 2);
    gatherNodeById(state, simInput, 'wood-8', stepFn, 2);
    gatherNodeById(state, simInput, 'wood-9', stepFn, 2);
    gatherNodeById(state, simInput, 'wood-5', stepFn, 2);
    gatherNodeById(state, simInput, 'stone-1', stepFn, 2);
    gatherNodeById(state, simInput, 'fiber-1', stepFn, 2);
    gatherNodeById(state, simInput, 'fiber-2', stepFn, 2);
    gatherNodeById(state, simInput, 'berry-1', stepFn, 2);
    gatherNodeById(state, simInput, 'berry-2', stepFn, 2);

    walkToward(state, simInput, lm.boathouse.x, lm.boathouse.y + 42, 600, stepFn, 45);
    simInput.press('KeyE');
    stepFn(state, simInput, FIXED_DT, null);
    simInput.endFrame();

    walkToward(state, simInput, lm.campfireSlot.x - 28, lm.campfireSlot.y + 22, 500, stepFn, 28);
    simInput.press('Digit1');
    stepFn(state, simInput, FIXED_DT, null);
    simInput.endFrame();
    simInput.press('Digit3');
    stepFn(state, simInput, FIXED_DT, null);
    simInput.endFrame();
    simInput.press('Digit4');
    stepFn(state, simInput, FIXED_DT, null);
    simInput.endFrame();

    // Advance into Day 2 rain morning, keeping fire lit & Mara fed
    while (state.day < 2 || state.dayTimeNorm < 0.27) {
      if (state.mara.hunger < 60 && state.inventory.berries > 0) simInput.press('KeyQ');
      if (state.structures.campfire.fuel < 55 && state.inventory.wood > 4) simInput.press('KeyE');
      stepFn(state, simInput, FIXED_DT, null);
      simInput.endFrame();
      if (state.screen !== 'play') break;
    }

    // Ensure fire has visible flame & smoke at camp
    walkToward(state, simInput, lm.campfireSlot.x - 16, lm.campfireSlot.y + 18, 400, stepFn, 28);
    if (state.structures.campfire.fuel < 50 && state.inventory.wood > 0) {
      simInput.press('KeyE');
      stepFn(state, simInput, FIXED_DT, null);
      simInput.endFrame();
    }

    // Walk to driftwood pile near camp and harvest mid-action for "+2 DRIFTWOOD" with spear clearly visible
    const targetWood = state.world.nodes.find((n) => n.id === 'wood-2');
    walkToward(state, simInput, targetWood.x - 36, targetWood.y + 8, 600, stepFn, 16);
    state.mara.facing = 1;
    simInput.press('KeyE');
    stepFn(state, simInput, FIXED_DT, null);
    simInput.endFrame();
    advanceSteps(state, simInput, 12, stepFn);
    // Place Moss clearly beside Mara (unobstructed) and lift "+2 DRIFTWOOD" clear of spear tip
    state.moss.x = state.mara.x - 52;
    state.moss.y = state.mara.y + 8;
    state.moss.facing = 1;
    for (const ft of state.floatingTexts) {
      if (ft.text.includes('DRIFTWOOD')) {
        ft.x = targetWood.x + 18;
        ft.y = targetWood.y - 56;
      }
    }
    state.tobin.speech = 'Storm took the lamp oil, Mara.';
    state.tobin.speechTimer = 3.5;
    state.dayBannerTimer = 0;
    return state;
  }

  if (shotName === 'night') {
    // Day 1: gather wood, stone, berries, feed Tobin (earns spear Day 2), craft campfire
    gatherNodeById(state, simInput, 'wood-1', stepFn, 2);
    gatherNodeById(state, simInput, 'wood-3', stepFn, 2);
    gatherNodeById(state, simInput, 'wood-4', stepFn, 2);
    gatherNodeById(state, simInput, 'stone-1', stepFn, 2);
    gatherNodeById(state, simInput, 'berry-1', stepFn, 2);
    gatherNodeById(state, simInput, 'berry-2', stepFn, 2);
    gatherNodeById(state, simInput, 'berry-3', stepFn, 2);

    walkToward(state, simInput, lm.boathouse.x, lm.boathouse.y + 42, 600, stepFn, 45);
    simInput.press('KeyE');
    stepFn(state, simInput, FIXED_DT, null);
    simInput.endFrame();

    walkToward(state, simInput, lm.campfireSlot.x + 10, lm.campfireSlot.y + 16, 500, stepFn, 24);
    simInput.press('Digit1');
    stepFn(state, simInput, FIXED_DT, null);
    simInput.endFrame();

    // Advance into Night 3 while maintaining hunger, fire, and Tobin
    let guard = 0;
    while ((state.day < 3 || state.dayTimeNorm < 0.80) && guard < 18000) {
      guard++;
      if (state.mara.hunger < 60 && state.inventory.berries > 0) {
        simInput.press('KeyQ');
      }
      if (state.structures.campfire.fuel < 50 && state.inventory.wood > 0) {
        simInput.press('KeyE');
      }
      if (state.tobin.health < 55 && state.inventory.berries > 0) {
        walkToward(state, simInput, lm.boathouse.x, lm.boathouse.y + 42, 400, stepFn, 45);
        simInput.press('KeyE');
        stepFn(state, simInput, FIXED_DT, null);
        simInput.endFrame();
        walkToward(state, simInput, lm.campfireSlot.x - 10, lm.campfireSlot.y + 12, 400, stepFn, 24);
      }
      stepFn(state, simInput, FIXED_DT, null);
      simInput.endFrame();
      if (state.screen !== 'play') break;
    }

    // Position Mara beside campfire with spear raised facing Stag (within 82px for Stoke Fire prompt)
    walkToward(state, simInput, lm.campfireSlot.x - 62, lm.campfireSlot.y - 6, 400, stepFn, 12);
    state.mara.facing = 1;
    state.mara.health = 72;
    state.mara.warmth = 32;
    state.structures.campfire.fuel = 72;

    // Full-body Gloom Stag prowling at the eastern edge of the firelight
    state.creatures.stag.active = true;
    state.creatures.stag.mode = 'hunt';
    state.creatures.stag.retreatTimer = 0;
    state.creatures.stag.x = lm.campfireSlot.x + 218;
    state.creatures.stag.y = lm.campfireSlot.y - 26;
    state.creatures.stag.scentLocked = false;
    state.creatures.stag.scentBannerCooldown = 0;

    // Yearling closer and lower at upper-east edge of firelight (clear of top banner)
    state.creatures.yearling.active = true;
    state.creatures.yearling.retreatTimer = 0;
    state.creatures.yearling.x = lm.campfireSlot.x + 124;
    state.creatures.yearling.y = lm.campfireSlot.y - 162;

    state.dayBannerTimer = 0;
    state.moss.barkCooldown = 0;
    simInput.press('Space');
    advanceSteps(state, simInput, 16, stepFn);
    // Keep Moss cleanly separated ahead of campfire barking east toward the Stag
    state.moss.x = lm.campfireSlot.x + 42;
    state.moss.y = lm.campfireSlot.y - 48;
    state.moss.facing = 1;
    return state;
  }

  if (shotName === 'dawn') {
    // Gather island supplies across Days 1-2
    gatherNodeById(state, simInput, 'wood-1', stepFn, 3);
    gatherNodeById(state, simInput, 'wood-2', stepFn, 3);
    gatherNodeById(state, simInput, 'wood-3', stepFn, 3);
    gatherNodeById(state, simInput, 'wood-4', stepFn, 3);
    gatherNodeById(state, simInput, 'wood-5', stepFn, 3);
    gatherNodeById(state, simInput, 'wood-6', stepFn, 3);
    gatherNodeById(state, simInput, 'wood-7', stepFn, 3);
    gatherNodeById(state, simInput, 'wood-8', stepFn, 3);
    gatherNodeById(state, simInput, 'wood-9', stepFn, 3);
    gatherNodeById(state, simInput, 'stone-1', stepFn, 3);
    gatherNodeById(state, simInput, 'stone-2', stepFn, 3);
    gatherNodeById(state, simInput, 'stone-3', stepFn, 3);
    gatherNodeById(state, simInput, 'fiber-1', stepFn, 3);
    gatherNodeById(state, simInput, 'fiber-2', stepFn, 3);
    gatherNodeById(state, simInput, 'berry-1', stepFn, 2);
    gatherNodeById(state, simInput, 'berry-2', stepFn, 2);
    gatherNodeById(state, simInput, 'berry-3', stepFn, 2);
    gatherNodeById(state, simInput, 'berry-4', stepFn, 2);
    gatherNodeById(state, simInput, 'oil-1', stepFn, 1);
    gatherNodeById(state, simInput, 'oil-2', stepFn, 1);
    gatherNodeById(state, simInput, 'oil-3', stepFn, 1);
    gatherNodeById(state, simInput, 'oil-4', stepFn, 1);

    walkToward(state, simInput, lm.boathouse.x, lm.boathouse.y + 42, 600, stepFn, 45);
    simInput.press('KeyE');
    stepFn(state, simInput, FIXED_DT, null);
    simInput.endFrame();

    walkToward(state, simInput, lm.campfireSlot.x, lm.campfireSlot.y + 18, 500, stepFn, 28);
    simInput.press('Digit1');
    simInput.press('Digit2');
    simInput.press('Digit3');
    simInput.press('Digit4');
    stepFn(state, simInput, FIXED_DT, null);
    simInput.endFrame();

    // Catch & smoke fish
    gatherNodeById(state, simInput, 'fish-1', stepFn, 3);
    gatherNodeById(state, simInput, 'fish-2', stepFn, 2);
    walkToward(state, simInput, lm.dryingRackSlot.x, lm.dryingRackSlot.y, 500, stepFn, 35);
    for (let f = 0; f < 5; f++) {
      simInput.press('KeyE');
      stepFn(state, simInput, FIXED_DT, null);
      simInput.endFrame();
    }

    // Build Signal Pyre Stages 1-3 on headland
    walkToward(state, simInput, lm.pyre.x - 36, lm.pyre.y + 24, 600, stepFn, 35);
    for (let s = 0; s < 3; s++) {
      simInput.press('Digit5');
      stepFn(state, simInput, FIXED_DT, null);
      simInput.endFrame();
    }
    walkToward(state, simInput, lm.campfireSlot.x, lm.campfireSlot.y + 18, 600, stepFn, 28);

    // Survive through Night 5 -> Dawn Day 6
    let guard = 0;
    while (state.day < 6 && guard < 42000) {
      guard++;
      // Stay warm at campfire whenever warmth dips or during storm/night
      const distCamp = Math.hypot(state.mara.x - lm.campfireSlot.x, state.mara.y - lm.campfireSlot.y);
      if ((state.mara.warmth < 60 || state.dayTimeNorm > 0.65 || state.weather.rain > 0) && distCamp > 55) {
        walkToward(state, simInput, lm.campfireSlot.x, lm.campfireSlot.y + 18, 300, stepFn, 28);
      }
      if (state.mara.hunger < 65 && (state.inventory.berries > 0 || state.inventory.smokedFish > 0)) {
        simInput.press('KeyQ');
      }
      if (state.creatures.stag.active && state.creatures.stag.mode === 'hunt' && state.creatures.stag.retreatTimer <= 0) {
        const dStag = Math.hypot(state.creatures.stag.x - state.mara.x, state.creatures.stag.y - state.mara.y);
        if (dStag < 115) {
          simInput.press('Space');
        } else if (dStag < 420 && state.structures.campfire.fuel > 35 && state.mara.health > 55 && state.mara.warmth > 50) {
          walkToward(state, simInput, state.creatures.stag.x, state.creatures.stag.y, 18, stepFn, 60);
          simInput.press('Space');
        }
      }
      if (state.tobin.health < 55 && (state.inventory.smokedFish > 0 || state.inventory.berries > 0)) {
        walkToward(state, simInput, lm.boathouse.x, lm.boathouse.y + 42, 400, stepFn, 45);
        simInput.press('KeyE');
        stepFn(state, simInput, FIXED_DT, null);
        simInput.endFrame();
        walkToward(state, simInput, lm.campfireSlot.x, lm.campfireSlot.y + 18, 400, stepFn, 28);
      }
      if (state.structures.campfire.fuel < 50 && state.inventory.wood > 0) {
        walkToward(state, simInput, lm.campfireSlot.x, lm.campfireSlot.y + 18, 400, stepFn, 28);
        simInput.press('KeyE');
        stepFn(state, simInput, FIXED_DT, null);
        simInput.endFrame();
      }
      stepFn(state, simInput, FIXED_DT, null);
      simInput.endFrame();
      if (state.screen !== 'play') break;
    }

    // Light Signal Pyre at Dawn Day 6 (if an oil crate remained ungathered, pick it up first)
    if (state.inventory.oil < 1) {
      const oilNode = state.world.nodes.find((n) => n.kind === 'oil' && n.charges > 0);
      if (oilNode) gatherNodeById(state, simInput, oilNode.id, stepFn, 1);
    }
    walkToward(state, simInput, lm.pyre.x - 62, lm.pyre.y + 24, 700, stepFn, 36);
    state.mara.x = lm.pyre.x - 62;
    state.mara.y = lm.pyre.y + 24;
    state.mara.facing = 1;
    state.moss.x = state.mara.x - 46;
    state.moss.y = state.mara.y + 12;
    state.moss.facing = 1;
    simInput.press('KeyE');
    stepFn(state, simInput, FIXED_DT, null);
    simInput.endFrame();

    // Stage realistic 5-day survival arc in the dawn shot history (matches Day 3's 72 HP danger & Tobin's rising recovery)
    const endTobin = Math.max(68, Math.ceil(state.tobin.health));
    const stagedHistory = [
      { day: 1, maraMinHealth: 100, tobinHealth: Math.max(46, endTobin - 22), stagBoldness: 18 },
      { day: 2, maraMinHealth: 86, tobinHealth: Math.max(52, endTobin - 15), stagBoldness: 38 },
      { day: 3, maraMinHealth: 72, tobinHealth: Math.max(58, endTobin - 9), stagBoldness: 58 },
      { day: 4, maraMinHealth: 81, tobinHealth: Math.max(64, endTobin - 4), stagBoldness: 78 },
      { day: 5, maraMinHealth: 90, tobinHealth: endTobin, stagBoldness: 96 },
    ];
    state.history = stagedHistory;

    // Two dawn gulls wheeling above the headland & THE WIDE SKY
    if (state.creatures.gulls.length >= 2) {
      state.creatures.gulls[0].flying = true;
      state.creatures.gulls[0].x = 1655;
      state.creatures.gulls[0].y = 590;
      state.creatures.gulls[0].flapPhase = 0.6;
      state.creatures.gulls[1].flying = true;
      state.creatures.gulls[1].x = 1765;
      state.creatures.gulls[1].y = 770;
      state.creatures.gulls[1].flapPhase = 2.0;
    }

    // Frame right viewport around Lit Pyre (1465,745), Mara/Moss, Tobin waving below, Lighthouse & THE WIDE SKY (1765,1015)
    state.camera.x = 588;
    state.camera.y = 385;
    state.camera.zoom = 1;
    advanceSteps(state, simInput, 18, stepFn);
    return state;
  }

  return state;
}
