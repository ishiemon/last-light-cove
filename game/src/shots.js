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
    return state;
  }

  simInput.press('Enter');
  stepFn(state, simInput, FIXED_DT, null);
  simInput.endFrame();

  if (shotName === 'gather') {
    // Day 1: gather resources, feed Tobin, build campfire & shelter
    gatherNodeById(state, simInput, 'wood-1', stepFn, 2);
    gatherNodeById(state, simInput, 'wood-3', stepFn, 2);
    gatherNodeById(state, simInput, 'wood-4', stepFn, 2);
    gatherNodeById(state, simInput, 'wood-9', stepFn, 2);
    gatherNodeById(state, simInput, 'stone-1', stepFn, 2);
    gatherNodeById(state, simInput, 'fiber-1', stepFn, 2);
    gatherNodeById(state, simInput, 'berry-1', stepFn, 2);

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

    // Walk to driftwood pile near camp and harvest mid-action for "+2 DRIFTWOOD"
    const targetWood = state.world.nodes.find((n) => n.id === 'wood-2');
    walkToward(state, simInput, targetWood.x - 24, targetWood.y + 10, 600, stepFn, 20);
    simInput.press('KeyE');
    stepFn(state, simInput, FIXED_DT, null);
    simInput.endFrame();
    advanceSteps(state, simInput, 12, stepFn);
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

    // Position Mara between campfire and Tobin with spear raised facing Stag
    walkToward(state, simInput, lm.campfireSlot.x - 24, lm.campfireSlot.y - 42, 400, stepFn, 16);
    state.mara.facing = 1;
    state.mara.health = 72;
    state.mara.warmth = 34;
    state.structures.campfire.fuel = 72;

    state.creatures.stag.active = true;
    state.creatures.stag.mode = 'hunt';
    state.creatures.stag.retreatTimer = 0;
    state.creatures.stag.x = lm.campfireSlot.x + 195;
    state.creatures.stag.y = lm.campfireSlot.y - 82;
    state.creatures.stag.scentLocked = false;
    state.creatures.stag.scentBannerCooldown = 0;

    // Yearling eyes visible near treeline
    state.creatures.yearling.active = true;
    state.creatures.yearling.retreatTimer = 0;
    state.creatures.yearling.x = lm.campfireSlot.x + 95;
    state.creatures.yearling.y = lm.campfireSlot.y - 260;

    state.dayBannerTimer = 0;
    state.moss.barkCooldown = 0;
    simInput.press('Space');
    advanceSteps(state, simInput, 16, stepFn);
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
    walkToward(state, simInput, lm.pyre.x - 42, lm.pyre.y + 26, 700, stepFn, 40);
    state.mara.facing = 1;
    state.moss.x = state.mara.x - 32;
    state.moss.y = state.mara.y + 12;
    simInput.press('KeyE');
    stepFn(state, simInput, FIXED_DT, null);
    simInput.endFrame();

    // Frame right viewport around Lit Pyre (1465,745), Mara/Moss, Tobin waving below, Lighthouse & THE WIDE SKY (1715,995)
    state.camera.x = 605;
    state.camera.y = 385;
    advanceSteps(state, simInput, 18, stepFn);
    return state;
  }

  return state;
}
