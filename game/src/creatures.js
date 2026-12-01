import { DAY_DEFINITIONS, MARA_BASE } from './config.js';
import { getPhaseBlend } from './render.js';
import { addFloatingText, damageMara, triggerEventBanner } from './survival.js';
import { clampToIsland, getShorelineY } from './world.js';

export function createCreatures(rng) {
  const crabs = [];
  for (let i = 0; i < 6; i++) {
    const x = 620 + i * 135;
    crabs.push({
      id: `crab-${i}`,
      x,
      y: getShorelineY(x) + 18,
      vx: 0,
      vy: 0,
      dir: i % 2 === 0 ? 1 : -1,
      active: true,
    });
  }

  const gulls = [];
  for (let i = 0; i < 7; i++) {
    const x = 440 + i * 195;
    gulls.push({
      id: `gull-${i}`,
      x,
      y: getShorelineY(x) - 12,
      vx: 0,
      vy: 0,
      flying: false,
      flapPhase: rng.nextRange(0, Math.PI * 2),
      homeX: x,
      homeY: getShorelineY(x) - 12,
    });
  }

  return {
    crabs,
    gulls,
    fox: {
      active: false,
      x: 420,
      y: 480,
      vx: 0,
      vy: 0,
      scareTimer: 0,
      stealCooldown: 0,
    },
    stag: {
      active: false,
      x: 1120,
      y: 250,
      facingAngle: Math.PI * 0.5,
      mode: 'watch',
      retreatTimer: 0,
      scentLocked: false,
      scentBannerCooldown: 0,
      attackCooldown: 0,
      hp: 3,
    },
    yearling: {
      active: false,
      x: 1460,
      y: 255,
      facingAngle: Math.PI * 0.65,
      retreatTimer: 0,
      attackCooldown: 0,
      hp: 2,
    },
  };
}

export function stepCreatures(state, dt, sound) {
  const phase = getPhaseBlend(state.dayTimeNorm);
  const dayDef = DAY_DEFINITIONS[state.day] || DAY_DEFINITIONS[6];
  const isNight = phase.id === 'night';
  const isDusk = phase.id === 'dusk';
  const lm = state.world.landmarks;
  const fireActive = state.structures.campfire.built && state.structures.campfire.fuel > 0;
  const fireRadius = MARA_BASE.campfireBaseRadius * dayDef.fireRadiusMul;

  // 1. Shore Crabs (daytime beach dwellers)
  for (const crab of state.creatures.crabs) {
    if (!crab.active) continue;
    if (isNight) continue;
    const dMara = Math.hypot(state.mara.x - crab.x, state.mara.y - crab.y);
    if (dMara < 110) {
      const dx = crab.x - state.mara.x;
      const dy = crab.y - state.mara.y;
      const mag = Math.hypot(dx, dy) || 1;
      crab.x += (dx / mag) * 85 * dt;
      crab.y += (dy / mag) * 45 * dt;
    } else {
      crab.x += crab.dir * 18 * dt;
      if (crab.x < 520 || crab.x > 1420) crab.dir *= -1;
    }
    crab.x = Math.max(460, Math.min(1480, crab.x));
    crab.y = Math.max(getShorelineY(crab.x) + 4, Math.min(getShorelineY(crab.x) + 34, crab.y));
  }

  // 2. Gulls (wind-affected, scatter when Mara runs close)
  for (const gull of state.creatures.gulls) {
    gull.flapPhase += dt * (gull.flying ? 12 : 3);
    const dMara = Math.hypot(state.mara.x - gull.x, state.mara.y - gull.y);
    if (!gull.flying && dMara < 95 && !isNight) {
      gull.flying = true;
      gull.vx = (gull.x - state.mara.x) * 1.1 + dayDef.wind * 160;
      gull.vy = -85;
    }
    if (gull.flying) {
      gull.vx += dayDef.wind * 95 * dt;
      gull.x += gull.vx * dt;
      gull.y += gull.vy * dt;
      if (gull.y < 140 || gull.x > 2250 || gull.x < 100) {
        gull.flying = false;
        gull.x = gull.homeX;
        gull.y = gull.homeY;
        gull.vx = 0;
        gull.vy = 0;
      }
    } else if (dayDef.wind > 0.6) {
      // Storm pushes resting gulls sideways slightly
      gull.x += dayDef.wind * 14 * dt;
      if (gull.x > 1750) gull.x = 460;
    }
  }

  // 3. Cinder Fox (dusk/night food thief from Day 3 onward, or dusk Day 2+)
  const fox = state.creatures.fox;
  if (fox.scareTimer > 0) fox.scareTimer = Math.max(0, fox.scareTimer - dt);
  if (fox.stealCooldown > 0) fox.stealCooldown = Math.max(0, fox.stealCooldown - dt);

  const foxShouldProwl = state.day >= 3 && (isDusk || isNight);
  if (foxShouldProwl) {
    fox.active = true;
    if (fox.scareTimer > 0) {
      const awayX = fox.x - state.mara.x;
      const awayY = fox.y - state.mara.y;
      const mag = Math.hypot(awayX, awayY) || 1;
      fox.x += (awayX / mag) * 240 * dt;
      fox.y += (awayY / mag) * 240 * dt;
    } else {
      const dx = state.mara.x - fox.x;
      const dy = state.mara.y - fox.y;
      const dist = Math.hypot(dx, dy) || 1;
      fox.x += (dx / dist) * 142 * dt;
      fox.y += (dy / dist) * 142 * dt;
      if (dist < 34 && fox.stealCooldown <= 0) {
        const stolen = stealFromInventory(state);
        fox.stealCooldown = 6.0;
        fox.scareTimer = 3.5;
        if (stolen) {
          addFloatingText(state, state.mara.x, state.mara.y - 36, `FOX STOLE 1 ${stolen}!`, '#f58f3d');
          if (sound) sound.playHurt();
        }
      }
    }
    const clampedFox = clampToIsland(fox);
    fox.x = clampedFox.x;
    fox.y = clampedFox.y;
  } else {
    fox.active = false;
  }

  // 4. The Gloom Stag & Yearling
  const stag = state.creatures.stag;
  const yearling = state.creatures.yearling;
  if (stag.scentBannerCooldown > 0) stag.scentBannerCooldown = Math.max(0, stag.scentBannerCooldown - dt);
  if (stag.attackCooldown > 0) stag.attackCooldown = Math.max(0, stag.attackCooldown - dt);
  if (stag.retreatTimer > 0) stag.retreatTimer = Math.max(0, stag.retreatTimer - dt);

  if (isNight && state.day <= 5) {
    stag.active = true;
    stag.mode = dayDef.stagMode;

    if (stag.mode === 'watch') {
      // Night 1: glowing eyes at the treeline, patrols northern woods
      const watchX = 1020 + Math.sin(state.elapsed * 0.6) * 240;
      const watchY = 335;
      stag.x += (watchX - stag.x) * Math.min(1, dt * 2.5);
      stag.y += (watchY - stag.y) * Math.min(1, dt * 2.5);
      stag.facingAngle = Math.atan2(state.mara.y - stag.y, state.mara.x - stag.x);
      stag.scentLocked = false;
    } else if (stag.retreatTimer > 0) {
      // Retreating back toward treeline
      const tx = 1020;
      const ty = 310;
      const dx = tx - stag.x;
      const dy = ty - stag.y;
      const mag = Math.hypot(dx, dy) || 1;
      stag.x += (dx / mag) * (dayDef.stagSpeed * 1.45) * dt;
      stag.y += (dy / mag) * (dayDef.stagSpeed * 1.45) * dt;
      stag.facingAngle = Math.atan2(dy, dx);
      stag.scentLocked = false;
    } else {
      // Actively hunting Mara; pushed back at campfire edge unless Day 4/5 very close
      const dx = state.mara.x - stag.x;
      const dy = state.mara.y - stag.y;
      const dist = Math.hypot(dx, dy) || 1;
      stag.facingAngle = Math.atan2(dy, dx);

      const distToFire = Math.hypot(stag.x - lm.campfireSlot.x, stag.y - lm.campfireSlot.y);
      const fireHoldLine = fireRadius * 0.92;

      if (dist < 420) {
        if (!stag.scentLocked && stag.scentBannerCooldown <= 0) {
          triggerEventBanner(state, 'THE STAG HAS YOUR SCENT!', '#ff7f59', 3.4);
          stag.scentBannerCooldown = 14;
        }
        stag.scentLocked = true;
      } else {
        stag.scentLocked = false;
      }

      if (fireActive && distToFire < fireHoldLine) {
        // Light pushes stag back to perimeter
        const fx = stag.x - lm.campfireSlot.x;
        const fy = stag.y - lm.campfireSlot.y;
        const fmag = Math.hypot(fx, fy) || 1;
        stag.x += (fx / fmag) * 145 * dt;
        stag.y += (fy / fmag) * 145 * dt;
      } else {
        stag.x += (dx / dist) * dayDef.stagSpeed * dt;
        stag.y += (dy / dist) * dayDef.stagSpeed * dt;
      }

      if (dist < 38 && stag.attackCooldown <= 0) {
        stag.attackCooldown = 1.4;
        damageMara(state, 12, dx, dy, 'CLAW', sound);
      }
    }
  } else {
    // Daylight burns the Stag back to the treeline
    stag.scentLocked = false;
    stag.y += (240 - stag.y) * Math.min(1, dt * 2.5);
    if (stag.y < 270) stag.active = false;
  }

  // Yearling Stag (Night 3+)
  if (yearling.attackCooldown > 0) yearling.attackCooldown = Math.max(0, yearling.attackCooldown - dt);
  if (yearling.retreatTimer > 0) yearling.retreatTimer = Math.max(0, yearling.retreatTimer - dt);

  if (isNight && dayDef.hasYearling && state.day <= 5) {
    yearling.active = true;
    if (yearling.retreatTimer > 0) {
      yearling.x += (1480 - yearling.x) * Math.min(1, dt * 2);
      yearling.y += (295 - yearling.y) * Math.min(1, dt * 2);
    } else {
      const dx = state.mara.x - yearling.x;
      const dy = state.mara.y - yearling.y;
      const dist = Math.hypot(dx, dy) || 1;
      yearling.facingAngle = Math.atan2(dy, dx);
      const distToFire = Math.hypot(yearling.x - lm.campfireSlot.x, yearling.y - lm.campfireSlot.y);
      if (fireActive && distToFire < fireRadius * 0.96) {
        const fx = yearling.x - lm.campfireSlot.x;
        const fy = yearling.y - lm.campfireSlot.y;
        const fmag = Math.hypot(fx, fy) || 1;
        yearling.x += (fx / fmag) * 125 * dt;
        yearling.y += (fy / fmag) * 125 * dt;
      } else {
        yearling.x += (dx / dist) * (dayDef.stagSpeed * 0.88) * dt;
        yearling.y += (dy / dist) * (dayDef.stagSpeed * 0.88) * dt;
      }
      if (dist < 34 && yearling.attackCooldown <= 0) {
        yearling.attackCooldown = 1.6;
        damageMara(state, 8, dx, dy, 'HORN', sound);
      }
    }
  } else {
    yearling.y += (240 - yearling.y) * Math.min(1, dt * 2.5);
    if (yearling.y < 270) yearling.active = false;
  }

  // 5. Moss early-warning behaviour
  stepMoss(state, dt, sound, isNight);
}

function stepMoss(state, dt, sound, isNight) {
  const moss = state.moss;
  if (moss.barkTimer > 0) moss.barkTimer = Math.max(0, moss.barkTimer - dt);
  if (moss.barkCooldown > 0) moss.barkCooldown = Math.max(0, moss.barkCooldown - dt);

  const bellMul = moss.bellBonus || 1.0;
  let nearestThreat = null;
  let nearestDist = 560 * bellMul;

  const candidates = [];
  if (state.creatures.stag.active) candidates.push({ name: 'stag', x: state.creatures.stag.x, y: state.creatures.stag.y });
  if (state.creatures.yearling.active) candidates.push({ name: 'yearling', x: state.creatures.yearling.x, y: state.creatures.yearling.y });
  if (state.creatures.fox.active && state.creatures.fox.scareTimer <= 0) {
    candidates.push({ name: 'fox', x: state.creatures.fox.x, y: state.creatures.fox.y });
  }

  for (const c of candidates) {
    const d = Math.hypot(c.x - state.mara.x, c.y - state.mara.y);
    if (d < nearestDist) {
      nearestDist = d;
      nearestThreat = c;
    }
  }

  if (nearestThreat) {
    const dx = nearestThreat.x - state.mara.x;
    const dy = nearestThreat.y - state.mara.y;
    const ang = Math.atan2(dy, dx);
    moss.warnAngle = ang;
    moss.warnActive = true;
    const dirLabel = compassLabel(dx, dy);

    // Position Moss between Mara and threat slightly ahead
    const targetX = state.mara.x + Math.cos(ang) * 44;
    const targetY = state.mara.y + Math.sin(ang) * 44;
    moss.x += (targetX - moss.x) * Math.min(1, dt * 5);
    moss.y += (targetY - moss.y) * Math.min(1, dt * 5);
    moss.facing = dx >= 0 ? 1 : -1;

    if (moss.barkCooldown <= 0 && (isNight || nearestThreat.name === 'fox')) {
      moss.barkTimer = 1.9;
      moss.barkCooldown = state.day >= 5 ? 2.4 : 4.2;
      moss.barkText = `WOOF — ${dirLabel}!`;
      if (sound) sound.playBark();
      // Bark circle scares off Cinder Fox
      if (state.creatures.fox.active) {
        const dFox = Math.hypot(state.creatures.fox.x - moss.x, state.creatures.fox.y - moss.y);
        if (dFox < 165 * bellMul) {
          state.creatures.fox.scareTimer = 3.2;
          addFloatingText(state, state.creatures.fox.x, state.creatures.fox.y - 20, 'SHOOED BY MOSS!', '#eef2f5');
        }
      }
    }
  } else {
    moss.warnActive = false;
    const targetX = state.mara.x - state.mara.facing * 40;
    const targetY = state.mara.y + 12;
    moss.x += (targetX - moss.x) * Math.min(1, dt * 4.5);
    moss.y += (targetY - moss.y) * Math.min(1, dt * 4.5);
    moss.facing = state.mara.facing;
  }
}

export function performSpearAction(state, sound) {
  state.mara.attackAnim = 1.0;
  const mx = state.mara.x;
  const my = state.mara.y;
  const reach = state.mara.hasSpear ? 95 : 64;
  let hitAny = false;

  // Check Stag
  const stag = state.creatures.stag;
  if (stag.active && stag.mode !== 'watch' && Math.hypot(stag.x - mx, stag.y - my) <= reach) {
    if (state.mara.hasSpear) {
      stag.hp -= 1;
      const dx = stag.x - mx;
      const dy = stag.y - my;
      const mag = Math.hypot(dx, dy) || 1;
      stag.x += (dx / mag) * 75;
      stag.y += (dy / mag) * 75;
      if (stag.hp <= 0) {
        stag.hp = 3;
        stag.retreatTimer = 7.5;
        state.stats.stagDrivenOff += 1;
        addFloatingText(state, stag.x, stag.y - 44, 'STAG DRIVEN OFF!', '#9ce3a8');
      } else {
        addFloatingText(state, stag.x, stag.y - 44, 'SPEAR HIT!', '#ffe082');
      }
      hitAny = true;
    } else {
      addFloatingText(state, mx, my - 34, 'NEED SPEAR TO WOUND STAG', '#f28b79');
    }
  }

  // Check Yearling
  const yearling = state.creatures.yearling;
  if (yearling.active && Math.hypot(yearling.x - mx, yearling.y - my) <= reach) {
    if (state.mara.hasSpear) {
      yearling.hp -= 1;
      if (yearling.hp <= 0) {
        yearling.hp = 2;
        yearling.retreatTimer = 7.0;
        state.stats.stagDrivenOff += 1;
        addFloatingText(state, yearling.x, yearling.y - 34, 'YEARLING FLED!', '#9ce3a8');
      } else {
        addFloatingText(state, yearling.x, yearling.y - 34, 'HIT YEARLING!', '#ffe082');
      }
      hitAny = true;
    }
  }

  // Check Fox
  const fox = state.creatures.fox;
  if (fox.active && Math.hypot(fox.x - mx, fox.y - my) <= reach) {
    fox.scareTimer = 4.5;
    addFloatingText(state, fox.x, fox.y - 24, 'SHOOED FOX!', '#ffcb77');
    hitAny = true;
  }

  // Catch Shore Crabs as food (rawFish slot)
  for (const crab of state.creatures.crabs) {
    if (crab.active && Math.hypot(crab.x - mx, crab.y - my) <= 68) {
      crab.active = false;
      state.inventory.rawFish = (state.inventory.rawFish ?? 0) + 1;
      addFloatingText(state, crab.x, crab.y - 22, '+1 CRAB (FISH)', '#9ad4eb');
      hitAny = true;
      break;
    }
  }

  if (hitAny && sound) sound.playCraft();
  else if (sound) sound.playBark();
}

function stealFromInventory(state) {
  if ((state.inventory.berries ?? 0) > 0) {
    state.inventory.berries -= 1;
    return 'BERRIES';
  }
  if ((state.inventory.rawFish ?? 0) > 0) {
    state.inventory.rawFish -= 1;
    return 'RAW FISH';
  }
  if ((state.inventory.smokedFish ?? 0) > 0) {
    state.inventory.smokedFish -= 1;
    return 'SMOKED FISH';
  }
  return null;
}

function compassLabel(dx, dy) {
  const angle = Math.atan2(dy, dx);
  const deg = (angle * 180) / Math.PI;
  if (deg >= -135 && deg < -45) return 'north';
  if (deg >= -45 && deg < 45) return 'east';
  if (deg >= 45 && deg < 135) return 'south';
  return 'west';
}
