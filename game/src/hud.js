import { DAY_DEFINITIONS, ITEM_META, ITEM_ORDER, KEEPSAKES, RECIPES, TOTAL_DAYS, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { canAffordCost, getRecipeCost, isRecipeDone } from './crafting.js';
import { getPhaseBlend } from './render.js';

export function getCraftCardRects() {
  const cardW = 205;
  const cardH = 82;
  const gap = 12;
  const totalW = RECIPES.length * cardW + (RECIPES.length - 1) * gap;
  const startX = (VIEW_WIDTH - totalW) * 0.5;
  const y = VIEW_HEIGHT - 168;
  return RECIPES.map((recipe, idx) => ({
    recipe,
    x: startX + idx * (cardW + gap),
    y,
    w: cardW,
    h: cardH,
  }));
}

export function getKeepsakeRects() {
  const cardW = 208;
  const cardH = 68;
  const gap = 12;
  const startX = 48;
  const y = VIEW_HEIGHT - 164;
  return KEEPSAKES.map((k, idx) => ({
    keepsake: k,
    x: startX + idx * (cardW + gap),
    y,
    w: cardW,
    h: cardH,
  }));
}

export function renderHud(ctx, state) {
  if (state.screen === 'title') {
    drawTitleScreen(ctx, state);
    return;
  }
  if (state.screen === 'end') {
    drawEndScreen(ctx, state);
    return;
  }

  // Top-left gauges (driftwood-framed bars)
  drawGauge(ctx, 20, 18, 224, 24, state.mara.health / 100, '#cf4b45', 'HEALTH', `${Math.ceil(state.mara.health)}`);
  drawGauge(ctx, 20, 48, 224, 24, state.mara.hunger / 100, '#df9c38', 'HUNGER', `${Math.ceil(state.mara.hunger)}`);
  drawGauge(ctx, 20, 78, 224, 24, state.mara.warmth / 100, '#4ca8cf', 'WARMTH', `${Math.ceil(state.mara.warmth)}`);

  // Tobin status line tucked cleanly beneath Mara's gauges
  drawTobinStatusStrip(ctx, 20, 108, 224, state);

  // Top-center Sun/Moon Day Dial
  drawDayDial(ctx, VIEW_WIDTH * 0.5, 42, state);

  // Top-right Goals Checklist
  drawGoalsChecklist(ctx, VIEW_WIDTH - 278, 18, 258, state);

  // In-world speech bubbles (Tobin & Moss)
  drawWorldBubbles(ctx, state);

  // Big in-scene event banner (e.g., "THE STAG HAS YOUR SCENT!")
  if (state.banner.timer > 0) {
    drawEventBanner(ctx, state.banner.text, state.banner.color);
  } else if (state.dayBannerTimer > 0) {
    drawDayDawnBanner(ctx, state.dayBannerText, state.dayBannerSub);
  }

  // Context prompt / tradeoff hint above inventory
  const promptText = computeContextPrompt(state);
  if (promptText && !state.craftMenuOpen) {
    drawContextPrompt(ctx, promptText);
  }

  // Craft menu cards if open
  if (state.craftMenuOpen) {
    drawCraftMenu(ctx, state);
  }

  // Bottom inventory bar
  drawInventoryBar(ctx, state);
}

function drawGauge(ctx, x, y, w, h, ratio, fillColor, label, valueText) {
  const clamped = Math.max(0, Math.min(1, ratio));
  ctx.save();
  ctx.fillStyle = 'rgba(17, 23, 31, 0.90)';
  ctx.strokeStyle = '#926943';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();

  if (clamped > 0) {
    ctx.fillStyle = fillColor;
    roundRect(ctx, x + 3, y + 3, Math.max(5, (w - 6) * clamped), h - 6, 4);
    ctx.fill();
  }

  ctx.fillStyle = '#faf3e8';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 10, y + h * 0.5 + 1);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w - 10, y + h * 0.5 + 1);
  ctx.restore();
}

function drawTobinStatusStrip(ctx, x, y, w, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(17, 23, 31, 0.86)';
  ctx.strokeStyle = '#775a3d';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 24, 6);
  ctx.fill();
  ctx.stroke();

  const th = Math.max(0, Math.min(100, Math.ceil(state.tobin.health)));
  ctx.fillStyle = th < 30 ? '#f27268' : '#a7d6ad';
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`TOBIN: ${th}%`, x + 10, y + 12);

  ctx.fillStyle = state.mara.hasSpear ? '#9ad4eb' : '#9aa3ad';
  ctx.textAlign = 'right';
  ctx.fillText(state.mara.hasSpear ? 'SPEAR READY' : 'NO SPEAR', x + w - 10, y + 12);
  ctx.restore();
}

function drawDayDial(ctx, cx, cy, state) {
  const phase = getPhaseBlend(state.dayTimeNorm);
  const def = DAY_DEFINITIONS[state.day] || DAY_DEFINITIONS[6];
  ctx.save();
  ctx.fillStyle = 'rgba(16, 23, 33, 0.90)';
  ctx.strokeStyle = '#9c754d';
  ctx.lineWidth = 3;
  roundRect(ctx, cx - 134, cy - 26, 268, 52, 12);
  ctx.fill();
  ctx.stroke();

  const iconX = cx - 104;
  const isNight = phase.id === 'night';
  ctx.fillStyle = isNight ? '#dce8f8' : phase.id === 'dusk' ? '#f28b49' : '#ffd257';
  ctx.beginPath();
  ctx.arc(iconX, cy, 11, 0, Math.PI * 2);
  ctx.fill();
  if (isNight) {
    ctx.fillStyle = 'rgba(16, 23, 33, 1)';
    ctx.beginPath();
    ctx.arc(iconX + 5, cy - 3, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#f9ebd2';
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const dayHeading = state.day > TOTAL_DAYS ? `DAWN DAY ${state.day}` : `DAY ${state.day} · ${phase.label}`;
  ctx.fillText(dayHeading, cx + 10, cy - 7);

  ctx.fillStyle = '#c5bca8';
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.fillText(def.title, cx + 10, cy + 12);
  ctx.restore();
}

function drawGoalsChecklist(ctx, x, y, w, state) {
  const def = DAY_DEFINITIONS[state.day] || DAY_DEFINITIONS[6];
  const goals = buildGoalsForState(state);
  const h = 34 + goals.length * 22;

  ctx.save();
  ctx.fillStyle = 'rgba(16, 23, 33, 0.88)';
  ctx.strokeStyle = '#8d6844';
  ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f6dfba';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`DAY ${state.day} — ${def.title}`, x + 12, y + 17);

  for (let i = 0; i < goals.length; i++) {
    const g = goals[i];
    const gy = y + 38 + i * 22;
    ctx.fillStyle = g.done ? '#8ad198' : '#e6decb';
    ctx.font = '13px "Trebuchet MS", sans-serif';
    ctx.fillText(`${g.done ? '[x]' : '[ ]'} ${g.label}`, x + 12, gy);
  }
  ctx.restore();
}

function buildGoalsForState(state) {
  if (state.day >= 6) {
    return [
      { label: 'Finish Signal Pyre (3/3)', done: state.structures.pyre.stage >= 3 },
      { label: 'Light the Pyre with Oil', done: state.structures.pyre.lit },
    ];
  }
  if (state.day === 1) {
    return [
      { label: 'Build a campfire', done: state.structures.campfire.built },
      { label: 'Feed Tobin at boathouse', done: state.tobin.fedDaysCount > 0 },
      { label: 'Gather wood & berries', done: (state.inventory.wood ?? 0) >= 6 },
    ];
  }
  if (state.day === 2) {
    return [
      { label: 'Build a campfire', done: state.structures.campfire.built },
      { label: 'Smoke fish for Tobin', done: state.stats.fishSmoked > 0 },
      { label: 'Find oil in the wreck', done: (state.inventory.oil ?? 0) >= 1 || state.structures.pyre.stage >= 3 },
    ];
  }
  return [
    { label: `Signal Pyre (${state.structures.pyre.stage}/3)`, done: state.structures.pyre.stage >= 3 },
    { label: 'Keep Tobin & fire alive', done: state.tobin.health >= 45 && state.structures.campfire.fuel > 25 },
    { label: 'Hold 1 Oil for Dawn 6', done: (state.inventory.oil ?? 0) >= 1 },
  ];
}

function drawWorldBubbles(ctx, state) {
  const camX = Math.round(state.camera.x);
  const camY = Math.round(state.camera.y);
  const zoom = state.camera.zoom || 1;
  const lm = state.world.landmarks;

  if (state.tobin.speechTimer > 0 && state.tobin.speech) {
    const sx = (lm.boathouse.x - camX) * zoom - 6;
    const sy = (lm.boathouse.y - 14 - camY) * zoom;
    drawSpeechBubble(ctx, sx, sy, state.tobin.speech, '#fff6e3', '#352617');
  }

  if (state.moss.barkTimer > 0 && state.moss.barkText) {
    const mx = (state.moss.x - camX) * zoom;
    const my = (state.moss.y - 36 - camY) * zoom;
    drawSpeechBubble(ctx, mx, my, state.moss.barkText, '#fef3c7', '#2b1e11');
  }
}

function drawSpeechBubble(ctx, x, y, text, bgColor, textColor) {
  ctx.save();
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  const tw = ctx.measureText(text).width;
  const bw = tw + 24;
  const bh = 30;
  const bx = Math.max(12, Math.min(VIEW_WIDTH - bw - 12, x - bw * 0.5));
  // Clamp below top HUD dial/gauges so bubbles never collide with top bars
  const by = Math.max(82, Math.min(VIEW_HEIGHT - bh - 120, y - bh));

  ctx.fillStyle = bgColor;
  ctx.strokeStyle = '#3b2b1d';
  ctx.lineWidth = 2.5;
  roundRect(ctx, bx, by, bw, bh, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + bw * 0.5, by + bh * 0.5 + 1);
  ctx.restore();
}

function drawEventBanner(ctx, text, color) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 14, 18, 0.90)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  const bw = Math.min(680, Math.max(400, text.length * 16 + 44));
  const bx = (VIEW_WIDTH - bw) * 0.5;
  const by = 84;
  roundRect(ctx, bx, by, bw, 46, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.font = 'bold 23px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW_WIDTH * 0.5, by + 24);
  ctx.restore();
}

function drawDayDawnBanner(ctx, title, sub) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 24, 34, 0.86)';
  ctx.strokeStyle = '#dfb06b';
  ctx.lineWidth = 2.5;
  roundRect(ctx, VIEW_WIDTH * 0.5 - 270, 84, 540, 56, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fae5bf';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW_WIDTH * 0.5, 104);
  ctx.fillStyle = '#cbd6df';
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillText(sub, VIEW_WIDTH * 0.5, 126);
  ctx.restore();
}

function computeContextPrompt(state) {
  const mx = state.mara.x;
  const my = state.mara.y;
  const lm = state.world.landmarks;

  if (Math.hypot(mx - lm.pyre.x, my - lm.pyre.y) <= 98) {
    if (state.structures.pyre.stage >= 3) {
      return state.day >= 6
        ? '[E] Light Signal Pyre (-1 Oil) — Rescue!'
        : `Signal Pyre Ready (${state.structures.pyre.stage}/3) — Wait for Dawn Day 6`;
    }
    return `[E] Build Signal Pyre Stage ${state.structures.pyre.stage + 1}/3`;
  }
  if (Math.hypot(mx - lm.boathouse.x, my - (lm.boathouse.y + 38)) <= 94) {
    return '[E] Feed Tobin (his strength vs your food) · [Q] Eat yourself';
  }
  if (state.structures.campfire.built && Math.hypot(mx - lm.campfireSlot.x, my - lm.campfireSlot.y) <= 82) {
    return '[E] Stoke Fire (-1 Wood: save warmth, spend pyre wood) · [F] Craft';
  }
  if (state.structures.shelter.built && Math.hypot(mx - lm.shelterSlot.x, my - lm.shelterSlot.y) <= 82) {
    return '[E] Sleep to Dawn (-22 Hunger, Fire burns -35) · [F] Craft';
  }
  if (state.structures.dryingRack.built && Math.hypot(mx - lm.dryingRackSlot.x, my - lm.dryingRackSlot.y) <= 82) {
    return '[E] Smoke Raw Fish -> Smoked Fish (+45 for Tobin)';
  }
  return '[WASD] Move · [Shift] Sprint · [E] Gather/Interact · [F] Craft · [Q] Eat · [Space] Spear';
}

function drawContextPrompt(ctx, text) {
  ctx.save();
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  const tw = ctx.measureText(text).width;
  const bw = tw + 28;
  const bx = (VIEW_WIDTH - bw) * 0.5;
  const by = VIEW_HEIGHT - 104;
  ctx.fillStyle = 'rgba(15, 22, 32, 0.86)';
  ctx.strokeStyle = '#73583c';
  ctx.lineWidth = 2;
  roundRect(ctx, bx, by, bw, 28, 7);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f2e6cf';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW_WIDTH * 0.5, by + 15);
  ctx.restore();
}

function drawCraftMenu(ctx, state) {
  const cards = getCraftCardRects();
  ctx.save();
  for (const c of cards) {
    const done = isRecipeDone(c.recipe, state);
    const cost = getRecipeCost(c.recipe, state);
    const affordable = !done && canAffordCost(state.inventory, cost);

    ctx.fillStyle = done
      ? 'rgba(34, 56, 42, 0.94)'
      : affordable
      ? 'rgba(26, 39, 52, 0.95)'
      : 'rgba(20, 24, 30, 0.92)';
    ctx.strokeStyle = done ? '#74b882' : affordable ? '#e5b15e' : '#58626e';
    ctx.lineWidth = 2.5;
    roundRect(ctx, c.x, c.y, c.w, c.h, 8);
    ctx.fill();
    ctx.stroke();

    const title =
      c.recipe.id === 'pyreStage' && !done
        ? `[${c.recipe.key}] Pyre (${state.structures.pyre.stage + 1}/3)`
        : `[${c.recipe.key}] ${c.recipe.name}`;
    ctx.fillStyle = '#faf0df';
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, c.x + 10, c.y + 20);

    ctx.fillStyle = '#c4baa8';
    ctx.font = '11px "Trebuchet MS", sans-serif';
    ctx.fillText(c.recipe.purpose, c.x + 10, c.y + 39);

    ctx.fillStyle = done ? '#8bd699' : affordable ? '#ffd178' : '#e08379';
    ctx.font = 'bold 11.5px "Trebuchet MS", sans-serif';
    const costStr = done
      ? 'BUILT'
      : Object.entries(cost)
          .map(([k, v]) => `${v} ${ITEM_META[k]?.short || k}`)
          .join(' + ');
    ctx.fillText(costStr, c.x + 10, c.y + 63);
  }
  ctx.restore();
}

function drawInventoryBar(ctx, state) {
  const slotW = 92;
  const gap = 8;
  const totalW = ITEM_ORDER.length * slotW + (ITEM_ORDER.length - 1) * gap;
  const startX = (VIEW_WIDTH - totalW) * 0.5;
  const y = VIEW_HEIGHT - 68;

  ctx.save();
  for (let i = 0; i < ITEM_ORDER.length; i++) {
    const key = ITEM_ORDER[i];
    const meta = ITEM_META[key];
    const x = startX + i * (slotW + gap);
    ctx.fillStyle = 'rgba(17, 24, 34, 0.90)';
    ctx.strokeStyle = '#8d6540';
    ctx.lineWidth = 2.5;
    roundRect(ctx, x, y, slotW, 54, 8);
    ctx.fill();
    ctx.stroke();

    drawItemIcon(ctx, x + 22, y + 23, key, meta.color);

    ctx.fillStyle = '#fbf3e7';
    ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${state.inventory[key] ?? 0}`, x + slotW - 10, y + 22);

    ctx.fillStyle = '#cbbda6';
    ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(meta.label, x + slotW * 0.5, y + 43);
  }
  ctx.restore();
}

function drawItemIcon(ctx, x, y, key, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  if (key === 'wood') {
    ctx.fillRect(-10, -4, 20, 8);
  } else if (key === 'stone') {
    ctx.beginPath();
    ctx.arc(0, 1, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'fiber') {
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 5, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'berries') {
    ctx.beginPath();
    ctx.arc(-4, 0, 4, 0, Math.PI * 2);
    ctx.arc(4, -2, 4, 0, Math.PI * 2);
    ctx.arc(1, 5, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'rawFish' || key === 'smokedFish') {
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-13, -4);
    ctx.lineTo(-13, 4);
    ctx.closePath();
    ctx.fill();
  } else if (key === 'oil') {
    ctx.fillRect(-5, -7, 10, 13);
    ctx.fillStyle = '#f3e7ce';
    ctx.fillRect(-3, -10, 6, 3);
  }
  ctx.restore();
}

function drawTitleScreen(ctx, state) {
  const camX = Math.round(state.camera.x);
  const camY = Math.round(state.camera.y);
  const zoom = state.camera.zoom || 1;
  const lm = state.world.landmarks;

  ctx.save();
  const topGrad = ctx.createLinearGradient(0, 0, 0, 195);
  topGrad.addColorStop(0, 'rgba(9, 17, 32, 0.90)');
  topGrad.addColorStop(0.65, 'rgba(11, 20, 34, 0.56)');
  topGrad.addColorStop(1, 'rgba(11, 20, 34, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, VIEW_WIDTH, 195);

  // Twilight crescent moon & faint coastal stars in upper sky
  drawCoverCrescentMoon(ctx, 322, 72);

  ctx.fillStyle = '#fae7c8';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('LAST LIGHT COVE', VIEW_WIDTH * 0.5, 68);

  ctx.fillStyle = '#dfe8ef';
  ctx.font = 'bold 21px "Trebuchet MS", sans-serif';
  ctx.fillText('Survive 5 nights. Light the pyre at dawn.', VIEW_WIDTH * 0.5, 106);

  // Role captions on world actors & landmarks (positioned cleanly clear of enlarged sprites)
  drawRoleCaption(ctx, (lm.boathouse.x - camX) * zoom, (lm.boathouse.y - 30 - camY) * zoom, 'TOBIN — he keeps the light');
  drawRoleCaption(ctx, (state.mara.x - camX) * zoom + 24, (state.mara.y - 54 - camY) * zoom, 'MARA VENN — castaway');
  drawRoleCaption(ctx, (state.moss.x - camX) * zoom - 6, (state.moss.y + 40 - camY) * zoom, 'MOSS — she smells the dark first');
  drawRoleCaption(ctx, (lm.lighthouse.x - camX) * zoom - 20, Math.max(152, (lm.lighthouse.y - 160 - camY) * zoom), 'DARK LIGHTHOUSE');
  drawRoleCaption(ctx, (lm.pyre.x - camX) * zoom, (lm.pyre.y + 52 - camY) * zoom, 'SIGNAL PYRE SCAFFOLD');

  drawTitleLegend(ctx);

  // Start button prompt
  ctx.fillStyle = 'rgba(16, 24, 34, 0.92)';
  ctx.strokeStyle = '#f2b866';
  ctx.lineWidth = 3;
  roundRect(ctx, VIEW_WIDTH * 0.5 - 200, VIEW_HEIGHT - 62, 400, 44, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffd182';
  ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Press ENTER or Click to Begin', VIEW_WIDTH * 0.5, VIEW_HEIGHT - 39);
  ctx.restore();
}

function drawCoverCrescentMoon(ctx, cx, cy) {
  ctx.save();
  // Faint twilight stars flanking the moon & title
  const stars = [[306, 40, 1.5], [372, 34, 1.3], [362, 102, 1.2], [908, 34, 1.5], [944, 58, 1.3], [928, 96, 1.2]];
  ctx.fillStyle = 'rgba(246, 236, 206, 0.72)';
  for (const [sx, sy, sr] of stars) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  // Soft lunar halo
  const halo = ctx.createRadialGradient(cx, cy, 8, cx, cy, 48);
  halo.addColorStop(0, 'rgba(250, 234, 190, 0.34)');
  halo.addColorStop(0.55, 'rgba(220, 212, 185, 0.12)');
  halo.addColorStop(1, 'rgba(220, 212, 185, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 48, 0, Math.PI * 2);
  ctx.fill();
  // Crisp crescent moon silhouette via arc path
  ctx.fillStyle = '#faebc2';
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0.35, Math.PI * 1.65, false);
  ctx.quadraticCurveTo(cx - 4, cy, cx + Math.cos(0.35) * 22, cy + Math.sin(0.35) * 22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRoleCaption(ctx, x, y, text) {
  ctx.save();
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  const tw = ctx.measureText(text).width;
  const bw = tw + 20;
  const bx = Math.max(14, Math.min(VIEW_WIDTH - bw - 14, x - bw * 0.5));
  const by = Math.max(140, Math.min(VIEW_HEIGHT - 160, y - 14));
  ctx.fillStyle = 'rgba(14, 22, 32, 0.90)';
  ctx.strokeStyle = '#c59b62';
  ctx.lineWidth = 2;
  roundRect(ctx, bx, by, bw, 26, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#faf0dc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + bw * 0.5, by + 13);
  ctx.restore();
}

function drawTitleLegend(ctx) {
  ctx.save();
  // Left legend: 3 survival gauges
  ctx.fillStyle = 'rgba(14, 22, 32, 0.90)';
  ctx.strokeStyle = '#8b6540';
  ctx.lineWidth = 2.5;
  roundRect(ctx, 22, 18, 258, 114, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f4dcb7';
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SURVIVAL GAUGES', 34, 38);
  drawMiniBar(ctx, 34, 50, '#cf4b45', 'HEALTH — Stag hits & starvation');
  drawMiniBar(ctx, 34, 74, '#df9c38', 'HUNGER — Drains on foot & sprint');
  drawMiniBar(ctx, 34, 98, '#4ca8cf', 'WARMTH — Night cold, rain & storm');

  // Right legend: inventory items + controls (explicitly reset dark fillStyle!)
  ctx.fillStyle = 'rgba(14, 22, 32, 0.90)';
  ctx.strokeStyle = '#8b6540';
  ctx.lineWidth = 2.5;
  roundRect(ctx, VIEW_WIDTH - 298, 18, 276, 114, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f4dcb7';
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.fillText('INVENTORY & CONTROLS', VIEW_WIDTH - 284, 38);

  // Mini inventory icon strip inside legend
  for (let i = 0; i < ITEM_ORDER.length; i++) {
    const key = ITEM_ORDER[i];
    drawItemIcon(ctx, VIEW_WIDTH - 270 + i * 36, 58, key, ITEM_META[key].color);
  }
  ctx.fillStyle = '#dbe3ea';
  ctx.font = '11.5px "Trebuchet MS", sans-serif';
  ctx.fillText('Wood · Stone · Kelp · Berry · Fish · Smoke · Oil', VIEW_WIDTH - 284, 80);
  ctx.fillText('WASD Move · Shift Sprint · E Gather/Feed', VIEW_WIDTH - 284, 98);
  ctx.fillText('F Craft (1-5) · Q Eat · Space Spear · M Mute', VIEW_WIDTH - 284, 116);
  ctx.restore();
}

function drawMiniBar(ctx, x, y, color, label) {
  ctx.fillStyle = color;
  roundRect(ctx, x, y, 16, 14, 3);
  ctx.fill();
  ctx.fillStyle = '#e8e2d4';
  ctx.font = '11.5px "Trebuchet MS", sans-serif';
  ctx.fillText(label, x + 22, y + 11);
}

function drawEndScreen(ctx, state) {
  const outcome = state.outcome || { won: false, title: 'FALLEN', line: '' };
  ctx.save();

  // Left-side story panel leaves right 44% open so lit pyre, rescue boat & silhouettes shine
  const panelX = 24;
  const panelY = 26;
  const panelW = 698;
  const panelH = VIEW_HEIGHT - 52;

  ctx.fillStyle = 'rgba(11, 18, 28, 0.86)';
  ctx.strokeStyle = outcome.won ? '#f0be6a' : '#d26259';
  ctx.lineWidth = 3;
  roundRect(ctx, panelX, panelY, panelW, panelH, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = outcome.won ? '#fce8c0' : '#ff9a92';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('FIVE NIGHTS AT LAST LIGHT COVE', panelX + panelW * 0.5, 64);

  ctx.fillStyle = outcome.won ? '#ffd480' : '#f28b79';
  ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
  ctx.fillText(outcome.line || outcome.title, panelX + panelW * 0.5, 92);

  // Story graph Days 1-5
  drawStoryGraph(ctx, 48, 112, 650, 212, state.history, state.day);

  // Story ledger row
  drawStoryLedger(ctx, 48, 338, 650, 178, state, outcome);

  // Three keepsake choices
  ctx.fillStyle = '#f3dfbe';
  ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Choose a keepsake for the next voyage:', panelX + panelW * 0.5, VIEW_HEIGHT - 180);

  const cards = getKeepsakeRects();
  for (const c of cards) {
    const selected = state.nextKeepsake === c.keepsake.id;
    ctx.fillStyle = selected ? 'rgba(48, 76, 62, 0.94)' : 'rgba(22, 32, 44, 0.92)';
    ctx.strokeStyle = selected ? '#f2c46d' : '#7b5f42';
    ctx.lineWidth = selected ? 3 : 2;
    roundRect(ctx, c.x, c.y, c.w, c.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#faeacc';
    ctx.font = 'bold 12.5px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.keepsake.name, c.x + c.w * 0.5, c.y + 24);

    ctx.fillStyle = '#c5d0d8';
    ctx.font = '10.5px "Trebuchet MS", sans-serif';
    ctx.fillText(c.keepsake.detail, c.x + c.w * 0.5, c.y + 46);
  }

  ctx.fillStyle = '#ffd182';
  ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press ENTER or Click Play Again', panelX + panelW * 0.5, VIEW_HEIGHT - 60);

  // Scene caption on right side for rescue victory clarity
  if (outcome.won) {
    drawRoleCaptionRaw(ctx, 1005, 42, 'DAWN DAY 6 — RESCUE AT LAST LIGHT COVE');
  }
  ctx.restore();
}

function drawRoleCaptionRaw(ctx, x, y, text) {
  ctx.save();
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  const tw = ctx.measureText(text).width;
  const bw = tw + 22;
  const bx = x - bw * 0.5;
  const by = y - 14;
  ctx.fillStyle = 'rgba(14, 22, 32, 0.90)';
  ctx.strokeStyle = '#f0be6a';
  ctx.lineWidth = 2;
  roundRect(ctx, bx, by, bw, 28, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#faeacc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + bw * 0.5, by + 14);
  ctx.restore();
}

function drawStoryGraph(ctx, x, y, w, h, history, reachedDay) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 34, 0.90)';
  ctx.strokeStyle = '#6c563f';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  const padL = 42;
  const padR = 24;
  const padT = 34;
  const padB = 38;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  ctx.strokeStyle = 'rgba(180, 195, 210, 0.16)';
  ctx.lineWidth = 1;
  ctx.font = '10.5px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let p = 0; p <= 4; p++) {
    const gy = y + padT + (plotH * p) / 4;
    ctx.beginPath();
    ctx.moveTo(x + padL, gy);
    ctx.lineTo(x + padL + plotW, gy);
    ctx.stroke();
    if (p === 0 || p === 2 || p === 4) {
      ctx.fillStyle = '#8fa0b0';
      ctx.fillText(`${100 - p * 25}`, x + padL - 7, gy);
    }
  }

  ctx.fillStyle = '#cbd5df';
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  for (let d = 0; d < 5; d++) {
    const gx = x + padL + (plotW * d) / 4;
    ctx.fillText(`Day ${d + 1}`, gx, y + h - 14);
  }

  const maxDayIdx = Math.min(5, Math.max(1, reachedDay));
  const drawSeries = (getter, color, limit) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let d = 0; d < limit; d++) {
      const val = Math.max(0, Math.min(100, getter(history[d])));
      const gx = x + padL + (plotW * d) / 4;
      const gy = y + padT + plotH * (1 - val / 100);
      if (d === 0) ctx.moveTo(gx, gy);
      else ctx.lineTo(gx, gy);
    }
    ctx.stroke();
    for (let d = 0; d < limit; d++) {
      const val = Math.max(0, Math.min(100, getter(history[d])));
      const gx = x + padL + (plotW * d) / 4;
      const gy = y + padT + plotH * (1 - val / 100);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(gx, gy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawSeries((row) => row.maraMinHealth, '#eb7844', maxDayIdx);
  drawSeries((row) => row.tobinHealth, '#7cd196', maxDayIdx);
  drawSeries((row) => row.stagBoldness, '#d64f5e', 5);

  ctx.font = 'bold 11.5px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eb7844';
  ctx.fillText('● Mara Min Health', x + 16, y + 18);
  ctx.fillStyle = '#7cd196';
  ctx.fillText('● Tobin Strength', x + 168, y + 18);
  ctx.fillStyle = '#d64f5e';
  ctx.fillText('● Stag Boldness', x + 314, y + 18);
  ctx.restore();
}

function drawStoryLedger(ctx, x, y, w, h, state, outcome) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 34, 0.90)';
  ctx.strokeStyle = '#6c563f';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f6dfba';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('THE COVE LEDGER', x + 18, y + 26);

  const rows = [
    ['Nights survived', `${state.stats.nightsSurvived} / 5`],
    ['Fish smoked', `${state.stats.fishSmoked}`],
    ['Stag driven off', `${state.stats.stagDrivenOff}`],
    ['Tobin strength', `${Math.ceil(state.tobin.health)}%`],
    ['Signal Pyre', state.structures.pyre.lit ? 'LIT AT DAWN' : `${state.structures.pyre.stage}/3`],
  ];

  // Two-column compact ledger grid inside 650px box
  for (let i = 0; i < rows.length; i++) {
    const col = i < 3 ? 0 : 1;
    const row = i < 3 ? i : i - 3;
    const rx = x + 18 + col * 320;
    const ry = y + 58 + row * 32;
    ctx.fillStyle = '#c8d1da';
    ctx.font = '14px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(rows[i][0], rx, ry);
    ctx.fillStyle = '#faeacc';
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(rows[i][1], rx + 290, ry);
  }

  ctx.fillStyle = outcome.won ? '#ffd480' : '#f28b79';
  ctx.font = 'italic bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(outcome.won ? 'THE WIDE SKY SAW THE LIGHT.' : outcome.title, x + w * 0.5, y + h - 20);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}
