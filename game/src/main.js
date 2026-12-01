import { DAY_DEFINITIONS, FIXED_DT, KEEPSAKES, MARA_BASE, RECIPES, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { applyKeepsakeBonus, eatFood, interactWithWorld, performCraft } from './crafting.js';
import { createCreatures, performSpearAction, stepCreatures } from './creatures.js';
import { getCraftCardRects, getKeepsakeRects, renderHud } from './hud.js';
import { createInput } from './input.js';
import { createRng, normalizeSeed } from './random.js';
import { getPhaseBlend, renderWorld } from './render.js';
import { createSoundSystem } from './sound.js';
import { stageShotScene } from './shots.js';
import { stepSurvival } from './survival.js';
import { clampToIsland, createWorld } from './world.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

export function createGameState(seed = 1, keepsakeId = null) {
  const rng = createRng(seed);
  const world = createWorld(rng);
  const camp = world.landmarks.campfireSlot;

  const drops = [];
  for (let i = 0; i < 95; i++) {
    drops.push({
      x: rng.nextRange(-60, VIEW_WIDTH + 60),
      y: rng.nextRange(0, VIEW_HEIGHT),
    });
  }

  const history = [];
  for (let d = 1; d <= 5; d++) {
    history.push({
      day: d,
      maraMinHealth: 100,
      tobinHealth: 75,
      stagBoldness: DAY_DEFINITIONS[d].stagBoldness,
    });
  }

  const state = {
    seed: normalizeSeed(seed),
    rng,
    world,
    screen: 'title',
    day: 1,
    dayTimeNorm: 0.06,
    elapsed: 0,
    camera: { x: 520, y: 392, zoom: 1.06 },
    mara: {
      x: camp.x - 42,
      y: camp.y + 42,
      facing: 1,
      health: MARA_BASE.maxHealth,
      hunger: MARA_BASE.maxHunger,
      warmth: MARA_BASE.maxWarmth,
      hasSpear: false,
      spearDurability: 0,
      lanternBonus: 0,
      invulnTimer: 0,
      attackAnim: 0,
    },
    tobin: {
      health: 75,
      fedToday: false,
      fedDaysCount: 0,
      giftGiven: false,
      speech: 'Storm took the lamp oil, Mara.',
      speechTimer: 5.5,
    },
    moss: {
      x: camp.x - 78,
      y: camp.y + 52,
      facing: 1,
      warnActive: false,
      warnAngle: -Math.PI * 0.5,
      barkTimer: 0,
      barkCooldown: 0,
      barkText: '',
      bellBonus: 1.0,
    },
    inventory: {
      wood: 2,
      stone: 1,
      fiber: 0,
      berries: 1,
      rawFish: 0,
      smokedFish: 0,
      oil: 0,
    },
    structures: {
      campfire: { built: false, fuel: 0 },
      shelter: { built: false },
      dryingRack: { built: false },
      pyre: { stage: 0, lit: false },
    },
    creatures: createCreatures(rng),
    weather: {
      rain: 0,
      wind: DAY_DEFINITIONS[1].wind,
      drops,
    },
    stats: {
      nightsSurvived: 0,
      nightsEntered: 0,
      fishSmoked: 0,
      stagDrivenOff: 0,
    },
    history,
    floatingTexts: [],
    banner: { text: '', color: '#ffbe6b', timer: 0 },
    dayBannerText: 'DAY 1 — THE WRECK',
    dayBannerSub: DAY_DEFINITIONS[1].subtitle,
    dayBannerTimer: 4.0,
    hitStopTimer: 0,
    hurtFlash: 0,
    craftMenuOpen: false,
    nextKeepsake: KEEPSAKES[0].id,
    selectedKeepsake: null,
    outcome: null,
  };

  if (keepsakeId) {
    applyKeepsakeBonus(state, keepsakeId);
  }
  return state;
}

export function stepGame(state, input, dt, sound = null) {
  if (input.consumePressed('KeyM') && sound) {
    sound.toggleMute();
  }

  if (state.screen === 'title') {
    state.elapsed += dt;
    // Frame cove tighter showing treeline, Mara, Tobin, Moss, Wreck, Dark Lighthouse & Pyre scaffold
    state.camera.x = 520;
    state.camera.y = 392;
    state.camera.zoom = 1.06;
    const click = input.consumeClick();
    if (input.consumePressed('Enter') || click) {
      if (sound) sound.unlock();
      state.camera.zoom = 1;
      state.screen = 'play';
    }
    return null;
  }

  if (state.screen === 'end') {
    state.elapsed += dt;
    const click = input.consumeClick();
    if (click) {
      for (const c of getKeepsakeRects()) {
        if (click.x >= c.x && click.x <= c.x + c.w && click.y >= c.y && click.y <= c.y + c.h) {
          state.nextKeepsake = c.keepsake.id;
          return null;
        }
      }
      if (sound) sound.unlock();
      return 'restart';
    }
    if (input.consumePressed('Digit1')) state.nextKeepsake = KEEPSAKES[0].id;
    if (input.consumePressed('Digit2')) state.nextKeepsake = KEEPSAKES[1].id;
    if (input.consumePressed('Digit3')) state.nextKeepsake = KEEPSAKES[2].id;
    if (input.consumePressed('Enter') || input.consumePressed('KeyR')) {
      if (sound) sound.unlock();
      return 'restart';
    }
    return null;
  }

  // Play screen
  if (input.consumePressed('KeyF')) {
    state.craftMenuOpen = !state.craftMenuOpen;
  }

  // Crafting hotkeys 1..5
  for (const recipe of RECIPES) {
    if (input.consumePressed(`Digit${recipe.key}`)) {
      performCraft(state, recipe.id, sound);
    }
  }

  const click = input.consumeClick();
  if (click) {
    if (sound) sound.unlock();
    if (state.craftMenuOpen) {
      for (const c of getCraftCardRects()) {
        if (click.x >= c.x && click.x <= c.x + c.w && click.y >= c.y && click.y <= c.y + c.h) {
          performCraft(state, c.recipe.id, sound);
          break;
        }
      }
    }
  }

  if (input.consumePressed('KeyE')) {
    interactWithWorld(state, sound);
  }
  if (input.consumePressed('KeyQ')) {
    eatFood(state, sound);
  }
  if (input.consumePressed('Space')) {
    performSpearAction(state, sound);
  }

  // Movement (paused during hit-stop)
  if (state.hitStopTimer <= 0) {
    const move = input.getMoveVector();
    const speed = input.isSprinting() ? MARA_BASE.sprintSpeed : MARA_BASE.walkSpeed;
    const next = clampToIsland({
      x: state.mara.x + move.dx * speed * dt,
      y: state.mara.y + move.dy * speed * dt,
    });
    state.mara.x = next.x;
    state.mara.y = next.y;
    if (Math.abs(move.dx) > 0.05) {
      state.mara.facing = move.dx > 0 ? 1 : -1;
    }
  }

  stepSurvival(state, input, dt, sound);
  if (state.screen === 'play' && state.hitStopTimer <= 0) {
    stepCreatures(state, dt, sound);
  }

  updateCamera(state, dt);
  return null;
}

function updateCamera(state, dt) {
  state.camera.zoom = 1;
  let leadX = 0;
  let leadY = 0;
  // Look ahead toward Moss's bark warning / nearest night threat so danger enters frame early
  if (state.moss.warnActive) {
    leadX = Math.cos(state.moss.warnAngle) * 115;
    leadY = Math.sin(state.moss.warnAngle) * 95;
  }
  const targetCamX = Math.max(110, Math.min(state.world.width - VIEW_WIDTH - 110, state.mara.x + leadX - VIEW_WIDTH * 0.5));
  const targetCamY = Math.max(70, Math.min(state.world.height - VIEW_HEIGHT - 70, state.mara.y + leadY - VIEW_HEIGHT * 0.5));
  state.camera.x += (targetCamX - state.camera.x) * Math.min(1, dt * 6);
  state.camera.y += (targetCamY - state.camera.y) * Math.min(1, dt * 6);
}

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.floor(window.innerWidth * dpr));
  const h = Math.max(1, Math.floor(window.innerHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

function renderFrame(state) {
  resizeCanvas();
  const scaleX = canvas.width / VIEW_WIDTH;
  const scaleY = canvas.height / VIEW_HEIGHT;
  ctx.save();
  ctx.scale(scaleX, scaleY);
  renderWorld(ctx, state);
  renderHud(ctx, state);
  ctx.restore();
}

function buildSummary(state) {
  return {
    screen: state.screen,
    day: state.day,
    phase: getPhaseBlend(state.dayTimeNorm).id,
    dayTimeNorm: Number(state.dayTimeNorm.toFixed(4)),
    mara: {
      x: Math.round(state.mara.x),
      y: Math.round(state.mara.y),
      health: Math.round(state.mara.health),
      hunger: Math.round(state.mara.hunger),
      warmth: Math.round(state.mara.warmth),
      hasSpear: state.mara.hasSpear,
    },
    tobin: {
      health: Math.round(state.tobin.health),
      fedDaysCount: state.tobin.fedDaysCount,
    },
    inventory: { ...state.inventory },
    structures: {
      campfire: state.structures.campfire.built,
      campfireFuel: Math.round(state.structures.campfire.fuel),
      shelter: state.structures.shelter.built,
      dryingRack: state.structures.dryingRack.built,
      pyreStage: state.structures.pyre.stage,
      pyreLit: state.structures.pyre.lit,
    },
    outcome: state.outcome,
  };
}

function boot() {
  const params = new URLSearchParams(window.location.search);
  const seed = normalizeSeed(params.get('seed') ?? '1');
  const shotName = params.get('shot');
  let state = createGameState(seed);
  const input = createInput(canvas);
  const sound = createSoundSystem();

  if (shotName) {
    state = stageShotScene(shotName, state, stepGame);
  }

  window.__LAST_LIGHT_COVE__ = {
    getSummary: () => buildSummary(state),
    getState: () => state,
    injectKey: (code, down) => input.injectKey(code, down),
  };

  if (statusEl) {
    statusEl.textContent = `Last Light Cove ready (seed ${seed}).`;
  }

  let lastTs = performance.now();
  let acc = 0;

  function frame(now) {
    const delta = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;
    if (!shotName) {
      acc += delta;
      while (acc >= FIXED_DT) {
        const res = stepGame(state, input, FIXED_DT, sound);
        input.endFrame();
        if (res === 'restart') {
          const keep = state.nextKeepsake;
          state = createGameState(seed, keep);
          state.screen = 'play';
        }
        acc -= FIXED_DT;
      }
    }
    renderFrame(state);
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', () => renderFrame(state));
  renderFrame(state);
  requestAnimationFrame(frame);
}

boot();
