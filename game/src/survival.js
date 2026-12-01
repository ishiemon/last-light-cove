import { DAY_DEFINITIONS, DAY_DURATION, DAY_PHASES, MARA_BASE, TOTAL_DAYS } from './config.js';
import { getPhaseBlend } from './render.js';
import { clampToIsland } from './world.js';

export function addFloatingText(state, x, y, text, color = '#fff3d6') {
  state.floatingTexts.push({
    x,
    y,
    text,
    color,
    life: 1.55,
    maxLife: 1.55,
  });
}

export function triggerEventBanner(state, text, color = '#ffbe6b', duration = 3.2) {
  state.banner.text = text;
  state.banner.color = color;
  state.banner.timer = duration;
}

export function stepSurvival(state, input, dt, sound) {
  state.elapsed += dt;

  // Decay UI/hit timers
  if (state.hitStopTimer > 0) {
    state.hitStopTimer = Math.max(0, state.hitStopTimer - dt);
    return; // freeze simulation frames briefly on heavy impact
  }
  if (state.hurtFlash > 0) state.hurtFlash = Math.max(0, state.hurtFlash - dt * 2.4);
  if (state.mara.invulnTimer > 0) state.mara.invulnTimer = Math.max(0, state.mara.invulnTimer - dt);
  if (state.mara.attackAnim > 0) state.mara.attackAnim = Math.max(0, state.mara.attackAnim - dt * 4.5);
  if (state.tobin.speechTimer > 0) state.tobin.speechTimer = Math.max(0, state.tobin.speechTimer - dt);
  if (state.banner.timer > 0) state.banner.timer = Math.max(0, state.banner.timer - dt);
  if (state.dayBannerTimer > 0) state.dayBannerTimer = Math.max(0, state.dayBannerTimer - dt);

  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.life -= dt;
    ft.y -= 24 * dt;
    if (ft.life <= 0) state.floatingTexts.splice(i, 1);
  }
  for (const node of state.world.nodes) {
    if (node.shakeTimer > 0) node.shakeTimer = Math.max(0, node.shakeTimer - dt);
  }

  // Advance day-night clock
  const prevPhase = getPhaseBlend(state.dayTimeNorm).id;
  state.dayTimeNorm += dt / DAY_DURATION;
  if (state.dayTimeNorm >= 1) {
    onNewDay(state, sound);
  }
  const currPhase = getPhaseBlend(state.dayTimeNorm).id;
  if (currPhase !== prevPhase && currPhase === 'night') {
    state.stats.nightsEntered = Math.max(state.stats.nightsEntered, state.day);
  }

  const dayDef = DAY_DEFINITIONS[state.day] || DAY_DEFINITIONS[6];
  const isRainActive =
    dayDef.weather === 'storm' ||
    (dayDef.weather === 'rain' && state.dayTimeNorm >= 0.25);

  state.weather.rain = isRainActive ? dayDef.rainIntensity : 0;
  state.weather.wind = dayDef.wind;

  // Update rain streaks
  for (const drop of state.weather.drops) {
    if (state.weather.rain > 0) {
      drop.x += (65 + state.weather.wind * 260) * dt;
      drop.y += (520 + state.weather.rain * 220) * dt;
      if (drop.y > 740) {
        drop.y = -20;
        drop.x = ((drop.x % 1400) + 1400) % 1400 - 100;
      }
      if (drop.x > 1380) drop.x -= 1480;
    }
  }

  // Campfire fuel burn & warmth recovery
  const lm = state.world.landmarks;
  const cf = state.structures.campfire;
  const phase = getPhaseBlend(state.dayTimeNorm);
  const fireActive = cf.built && cf.fuel > 0;
  if (fireActive) {
    const nightMul = phase.id === 'night' ? 1.28 : 0.72;
    cf.fuel = Math.max(0, cf.fuel - 0.62 * nightMul * dayDef.fireDrainMul * dt);
  }

  // Mara hunger drain (balanced so ~2 berries or 1 smoked fish covers a full day)
  const moveVec = input.getMoveVector();
  const isMoving = Math.hypot(moveVec.dx, moveVec.dy) > 0.05;
  const sprinting = isMoving && input.isSprinting();
  const hungerDrain = sprinting ? 1.45 : isMoving ? 0.42 : 0.26;
  state.mara.hunger = Math.max(0, state.mara.hunger - hungerDrain * dt);

  if (state.mara.hunger <= 0) {
    state.mara.health = Math.max(0, state.mara.health - 4.8 * dt);
  }

  // Mara warmth drain / recovery
  const fireRadius = MARA_BASE.campfireBaseRadius * dayDef.fireRadiusMul;
  const distToFire = Math.hypot(state.mara.x - lm.campfireSlot.x, state.mara.y - lm.campfireSlot.y);
  const nearLitFire = fireActive && distToFire <= fireRadius * 0.82;
  const nearShelter = state.structures.shelter.built && Math.hypot(state.mara.x - lm.shelterSlot.x, state.mara.y - lm.shelterSlot.y) <= 105;

  if (nearLitFire) {
    state.mara.warmth = Math.min(MARA_BASE.maxWarmth, state.mara.warmth + 16.5 * dt);
  } else {
    let coldDrain = 0.18;
    if (phase.id === 'dusk') coldDrain += 0.65;
    if (phase.id === 'night') coldDrain += 1.65;
    if (state.weather.rain > 0) coldDrain += 1.45 * state.weather.rain;
    if (dayDef.weather === 'storm') coldDrain += 1.75;
    if (nearShelter) coldDrain *= 0.25;
    state.mara.warmth = Math.max(0, state.mara.warmth - coldDrain * dt);
  }

  if (state.mara.warmth <= 0) {
    state.mara.health = Math.max(0, state.mara.health - 4.2 * dt);
  }

  // Track lowest health for today's story chart (Days 1-5 only; do not overwrite Day 5 on Day 6)
  if (state.day >= 1 && state.day <= 5) {
    const idx = state.day - 1;
    state.history[idx].maraMinHealth = Math.min(state.history[idx].maraMinHealth, state.mara.health);
    state.history[idx].tobinHealth = state.tobin.health;
    state.history[idx].stagBoldness = dayDef.stagBoldness;
  }

  // Tobin gradual hunger fade (fades out by Night 2 if never fed for 2 days)
  const tobinFadeRate = 39 / DAY_DURATION;
  state.tobin.health = Math.max(0, state.tobin.health - tobinFadeRate * dt);

  // Check lose conditions
  if (state.mara.health <= 0) {
    const cause =
      state.mara.warmth <= 0
        ? 'FROZEN IN THE COVE'
        : state.mara.hunger <= 0
        ? 'STARVED BEFORE DAWN'
        : 'TAKEN BY THE GLOOM STAG';
    endInDefeat(state, cause);
  } else if (state.tobin.health <= 0) {
    endInDefeat(state, 'TOBIN FADED UNFED');
  }
}

function onNewDay(state, sound) {
  state.dayTimeNorm -= 1;
  state.day += 1;

  if (state.day <= TOTAL_DAYS) {
    state.stats.nightsSurvived = Math.max(state.stats.nightsSurvived, state.day - 1);
  } else {
    state.stats.nightsSurvived = TOTAL_DAYS;
  }

  // Day 2 gift if Tobin was fed on Day 1
  if (state.day === 2 && state.tobin.fedDaysCount > 0 && !state.tobin.giftGiven) {
    state.tobin.giftGiven = true;
    state.mara.hasSpear = true;
    state.mara.spearDurability = 15;
    state.tobin.speech = 'I whittled this spear for you, Mara.';
    state.tobin.speechTimer = 6.0;
    addFloatingText(state, state.world.landmarks.boathouse.x, state.world.landmarks.boathouse.y + 4, 'GIFT: WHITTLED SPEAR!', '#9ad4eb');
  }

  // Respawn eligible nodes
  for (const node of state.world.nodes) {
    if (node.charges <= 0 && state.day - node.depletedDay >= node.respawnDays) {
      node.charges = node.maxCharges;
    }
  }

  state.tobin.fedToday = false;
  const def = DAY_DEFINITIONS[state.day] || DAY_DEFINITIONS[6];
  state.dayBannerText = state.day <= TOTAL_DAYS ? `DAY ${state.day} — ${def.title}` : 'DAWN DAY 6 — LIGHT THE PYRE';
  state.dayBannerSub = def.subtitle;
  state.dayBannerTimer = 4.5;

  if (state.day === 6 && state.structures.pyre.stage >= 3) {
    triggerEventBanner(state, 'THE WIDE SKY IS PASSING — LIGHT THE PYRE AT THE HEADLAND!', '#ffe08a', 5.0);
  }

  if (sound) sound.playDawn();
}

export function damageMara(state, amount, knockDx, knockDy, tag, sound) {
  if (state.mara.invulnTimer > 0 || state.screen !== 'play') return false;
  state.mara.health = Math.max(0, state.mara.health - amount);
  state.mara.invulnTimer = 0.85;
  state.hitStopTimer = 0.05; // 3 frames at 60fps
  state.hurtFlash = 1.0;

  const mag = Math.hypot(knockDx, knockDy) || 1;
  const knocked = clampToIsland({
    x: state.mara.x + (knockDx / mag) * 34,
    y: state.mara.y + (knockDy / mag) * 34,
  });
  state.mara.x = knocked.x;
  state.mara.y = knocked.y;

  addFloatingText(state, state.mara.x, state.mara.y - 36, `-${amount} ${tag}`, '#ff6f69');
  if (sound) sound.playHurt();

  if (state.mara.health <= 0) {
    endInDefeat(state, 'TAKEN BY THE GLOOM STAG');
  }
  return true;
}

function endInDefeat(state, causeText) {
  const phase = getPhaseBlend(state.dayTimeNorm).label;
  state.screen = 'end';
  state.outcome = {
    won: false,
    cause: causeText,
    day: state.day,
    phase,
    title: causeText,
    line: `Fallen on Day ${state.day} (${phase}).`,
  };
}
