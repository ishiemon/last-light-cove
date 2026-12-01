import { DAY_DEFINITIONS, DAY_PHASES, MARA_BASE, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { getShorelineY } from './world.js';

let lightCanvas = null;
let lightCtx = null;

function ensureLightLayer() {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_WIDTH;
    lightCanvas.height = VIEW_HEIGHT;
    lightCtx = lightCanvas.getContext('2d');
  }
  return { lightCanvas, lightCtx };
}

export function getPhaseBlend(dayTimeNorm) {
  for (const ph of DAY_PHASES) {
    if (dayTimeNorm >= ph.start && dayTimeNorm < ph.end) {
      return ph;
    }
  }
  return DAY_PHASES[DAY_PHASES.length - 1];
}

export function renderWorld(ctx, state) {
  const dayDef = DAY_DEFINITIONS[state.day] || DAY_DEFINITIONS[6];
  const camX = Math.round(state.camera.x);
  const camY = Math.round(state.camera.y);
  const zoom = state.camera.zoom || 1;

  ctx.save();
  // Sky & deep horizon sea backdrop
  const skyGrad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  skyGrad.addColorStop(0, dayDef.skyTop);
  skyGrad.addColorStop(0.38, dayDef.skyBottom);
  skyGrad.addColorStop(1, '#153a50');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  drawOceanAndWaves(ctx, state, dayDef);
  drawIslandTerrain(ctx, state, dayDef);
  drawPuddles(ctx, state);
  drawLandmarks(ctx, state, dayDef);
  drawNodes(ctx, state);
  drawCrabsAndGulls(ctx, state);
  drawMossTrail(ctx, state);
  drawCharacters(ctx, state);
  drawNightCreatures(ctx, state);

  ctx.restore();

  // Day/night color wash
  if (dayDef.groundTint) {
    ctx.fillStyle = dayDef.groundTint;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }

  // Night lighting mask with circular cutouts (plus moody twilight on cover)
  const darkness = state.screen === 'title' ? 0.30 : computeDarkness(state.dayTimeNorm);
  if (darkness > 0.04) {
    drawNightLightingMask(ctx, state, camX, camY, zoom, darkness, dayDef);
  }

  // Re-draw glowing eyes, stag rim silhouette, flames, scent cone & floating world markers above darkness
  ctx.save();
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);
  drawAboveDarknessOverlays(ctx, state, darkness);
  drawFloatingTexts(ctx, state);
  ctx.restore();

  // Weather rain / storm wind streaks
  if (state.weather.rain > 0) {
    drawRainOverlay(ctx, state);
  }

  // Hurt red vignette flash
  if (state.hurtFlash > 0) {
    const grad = ctx.createRadialGradient(
      VIEW_WIDTH * 0.5, VIEW_HEIGHT * 0.5, VIEW_HEIGHT * 0.25,
      VIEW_WIDTH * 0.5, VIEW_HEIGHT * 0.5, VIEW_WIDTH * 0.65
    );
    grad.addColorStop(0, 'rgba(180, 20, 20, 0)');
    grad.addColorStop(1, `rgba(210, 25, 25, ${state.hurtFlash * 0.62})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }
}

function computeDarkness(t) {
  if (t < 0.14) return 0.22 - (t / 0.14) * 0.18;
  if (t < 0.54) return 0.02;
  if (t < 0.74) return 0.02 + ((t - 0.54) / 0.20) * 0.36;
  if (t < 0.96) return 0.38 + Math.min(1, (t - 0.74) / 0.08) * 0.44;
  return 0.82 - ((t - 0.96) / 0.04) * 0.55;
}

function drawOceanAndWaves(ctx, state, dayDef) {
  const w = state.world.width;
  const h = state.world.height;
  const seaGrad = ctx.createLinearGradient(0, 240, 0, h);
  seaGrad.addColorStop(0, '#16374c');
  seaGrad.addColorStop(0.55, '#1c4d68');
  seaGrad.addColorStop(1, '#0e283b');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 240, w, h - 240);

  // Horizon rescue ship THE WIDE SKY on Day 6 / win
  if (state.day >= 6 || state.structures.pyre.lit) {
    drawRescueShip(ctx, state);
  }

  // Animated sea swells (taller in storms)
  const waveAmp = 4 + dayDef.wind * 7;
  ctx.strokeStyle = `rgba(210, 236, 246, ${0.18 + dayDef.wind * 0.16})`;
  ctx.lineWidth = 2.4;
  for (let row = 0; row < 12; row++) {
    const y = 935 + row * 44;
    ctx.beginPath();
    for (let x = 60; x <= w - 60; x += 48) {
      const waveY = y + Math.sin(x * 0.016 + state.elapsed * (1.8 + dayDef.wind * 2.2) + row) * waveAmp;
      if (x === 60) ctx.moveTo(x, waveY);
      else ctx.lineTo(x, waveY);
    }
    ctx.stroke();
  }
}

function drawRescueShip(ctx, state) {
  const sx = 1765 + Math.sin(state.elapsed * 0.5) * 8;
  const sy = 1015 + Math.sin(state.elapsed * 1.4) * 3;
  ctx.save();
  ctx.translate(sx, sy);
  // Hull silhouette
  ctx.fillStyle = '#111b27';
  ctx.beginPath();
  ctx.moveTo(-72, -8);
  ctx.lineTo(76, -8);
  ctx.lineTo(58, 18);
  ctx.lineTo(-54, 18);
  ctx.closePath();
  ctx.fill();
  // Cabin & funnel
  ctx.fillStyle = '#243749';
  ctx.fillRect(-30, -28, 48, 20);
  ctx.fillStyle = '#b44c3c';
  ctx.fillRect(-8, -46, 16, 20);
  // Mast & signal lamp
  ctx.strokeStyle = '#1b2836';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(26, -8);
  ctx.lineTo(26, -64);
  ctx.stroke();
  ctx.fillStyle = '#ffe07d';
  ctx.beginPath();
  ctx.arc(26, -64, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Steam puff
  ctx.fillStyle = 'rgba(242, 245, 248, 0.55)';
  ctx.beginPath();
  ctx.arc(-18, -56, 8, 0, Math.PI * 2);
  ctx.arc(-32, -64, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fce8c8';
  ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE WIDE SKY', 2, 36);
  ctx.restore();
}

function drawIslandTerrain(ctx, state, dayDef) {
  const { width } = state.world;
  // Wet sand coastline with organic curved western & eastern capes
  ctx.beginPath();
  ctx.moveTo(110, 420);
  ctx.quadraticCurveTo(135, 220, 1050, 195);
  ctx.quadraticCurveTo(1920, 215, 2020, 380);
  ctx.quadraticCurveTo(2050, 650, 1985, 845);
  for (let x = 1975; x >= 220; x -= 35) {
    ctx.lineTo(x, getShorelineY(x) + 44);
  }
  ctx.quadraticCurveTo(100, 895, 110, 420);
  ctx.closePath();
  ctx.fillStyle = '#c8b893';
  ctx.fill();

  // Grassy coastal turf
  ctx.beginPath();
  ctx.moveTo(145, 430);
  ctx.quadraticCurveTo(170, 240, 1050, 215);
  ctx.quadraticCurveTo(1890, 235, 1980, 395);
  ctx.quadraticCurveTo(2005, 635, 1955, 810);
  for (let x = 1945; x >= 235; x -= 35) {
    ctx.lineTo(x, getShorelineY(x) - 18);
  }
  ctx.quadraticCurveTo(130, 840, 145, 430);
  ctx.closePath();
  ctx.fillStyle = state.day === 3 ? '#556546' : '#45644c';
  ctx.fill();

  // Camp clearing dirt & worn footpaths linking boathouse, headland, and beach
  ctx.strokeStyle = 'rgba(116, 98, 76, 0.58)';
  ctx.lineWidth = 34;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(865, 735);
  ctx.quadraticCurveTo(960, 815, 1140, 815);
  ctx.quadraticCurveTo(1285, 800, 1415, 745);
  ctx.moveTo(960, 835);
  ctx.quadraticCurveTo(855, 920, 740, 965);
  ctx.stroke();

  ctx.fillStyle = '#6c5d49';
  ctx.beginPath();
  ctx.ellipse(995, 812, 205, 112, -0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(130, 112, 88, 0.42)';
  ctx.beginPath();
  ctx.ellipse(995, 816, 150, 78, -0.04, 0, Math.PI * 2);
  ctx.fill();

  // Headland stone shelf (under lighthouse & pyre)
  ctx.fillStyle = '#5f686e';
  ctx.beginPath();
  ctx.ellipse(1495, 680, 195, 145, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(42, 50, 56, 0.35)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Deterministic coastal grass tufts to break up open turf
  ctx.strokeStyle = state.day === 3 ? '#3f4f34' : '#324d38';
  ctx.lineWidth = 2.2;
  const tufts = [
    [615, 605], [665, 705], [725, 755], [750, 555], [965, 585],
    [1040, 625], [1110, 610], [1225, 625], [1255, 735], [1245, 880],
    [1315, 830], [740, 885], [625, 830], [1585, 885], [1660, 795],
  ];
  for (const [tx, ty] of tufts) {
    ctx.beginPath();
    ctx.moveTo(tx - 6, ty);
    ctx.lineTo(tx - 9, ty - 8);
    ctx.moveTo(tx, ty + 1);
    ctx.lineTo(tx, ty - 10);
    ctx.moveTo(tx + 6, ty);
    ctx.lineTo(tx + 9, ty - 7);
    ctx.stroke();
  }

  // Decorative shore pebbles
  for (const rock of state.world.rocks) {
    ctx.fillStyle = '#7b838a';
    ctx.beginPath();
    ctx.ellipse(rock.x, rock.y, rock.r, rock.r * 0.68, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Animated sea foam along shoreline
  ctx.strokeStyle = `rgba(235, 248, 250, ${0.48 + dayDef.wind * 0.25})`;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  for (let x = 250; x <= width - 220; x += 24) {
    const sy = getShorelineY(x) + 42 + Math.sin(state.elapsed * (2.3 + dayDef.wind) + x * 0.022) * (3 + dayDef.wind * 4);
    if (x === 250) ctx.moveTo(x, sy);
    else ctx.lineTo(x, sy);
  }
  ctx.stroke();

  // Pine treeline + upper cove ridge evergreens framing the cove
  for (const tree of state.world.trees) {
    drawPineTree(ctx, tree, dayDef.wind, state.elapsed);
  }
  const ridgePines = [
    { x: 525, y: 495, scale: 1.12 },
    { x: 590, y: 472, scale: 1.04 },
    { x: 645, y: 488, scale: 0.94 },
    { x: 745, y: 468, scale: 1.08 },
    { x: 810, y: 484, scale: 0.98 },
    { x: 960, y: 476, scale: 1.06 },
    { x: 1020, y: 465, scale: 1.15 },
    { x: 1098, y: 535, scale: 1.16 },
    { x: 1152, y: 522, scale: 1.18 },
    { x: 1212, y: 536, scale: 1.14 },
    { x: 1285, y: 482, scale: 1.0 },
    { x: 1525, y: 480, scale: 1.14 },
    { x: 1595, y: 468, scale: 1.05 },
    { x: 1655, y: 492, scale: 0.96 },
  ];
  for (const tree of ridgePines) {
    drawPineTree(ctx, tree, dayDef.wind, state.elapsed);
  }
}

function drawPuddles(ctx, state) {
  if (state.weather.rain <= 0 && state.day !== 2 && state.day !== 4) return;
  for (const p of state.world.puddles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(110, 158, 185, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    if (state.weather.rain > 0) {
      const ripple = ((state.elapsed * 1.4 + p.phase) % 1);
      ctx.strokeStyle = `rgba(210, 236, 248, ${(1 - ripple) * 0.5})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.rx * ripple * 0.85, p.ry * ripple * 0.85, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawPineTree(ctx, tree, wind, elapsed) {
  const { x, y, scale } = tree;
  const sway = Math.sin(elapsed * 2.5 + x * 0.03) * wind * 6;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(10, 16, 22, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 7, 23, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#3b2c22';
  ctx.fillRect(-5, -15, 10, 20);

  const layers = [
    { y: -14, w: 31, h: 30, c: '#1c3329' },
    { y: -33, w: 25, h: 27, c: '#234034' },
    { y: -51, w: 18, h: 24, c: '#2d5041' },
  ];
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i];
    const off = sway * (i + 1) * 0.4;
    ctx.fillStyle = l.c;
    ctx.beginPath();
    ctx.moveTo(off, l.y - l.h);
    ctx.lineTo(-l.w, l.y);
    ctx.lineTo(l.w, l.y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawLandmarks(ctx, state) {
  const lm = state.world.landmarks;

  // 1. Tobin's Boathouse
  ctx.save();
  ctx.translate(lm.boathouse.x, lm.boathouse.y);
  ctx.fillStyle = 'rgba(8, 12, 18, 0.34)';
  ctx.fillRect(-80, -42, 164, 102);
  ctx.fillStyle = '#624b39';
  ctx.fillRect(-74, -48, 148, 90);
  // Horizontal planks
  ctx.strokeStyle = '#473627';
  ctx.lineWidth = 2;
  for (let py = -34; py < 38; py += 14) {
    ctx.beginPath();
    ctx.moveTo(-74, py);
    ctx.lineTo(74, py);
    ctx.stroke();
  }
  // Roof
  ctx.fillStyle = '#3a4c59';
  ctx.beginPath();
  ctx.moveTo(-88, -44);
  ctx.lineTo(0, -100);
  ctx.lineTo(88, -44);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#25313a';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Warm window, open doorway, wooden porch step & hanging porch lantern
  ctx.fillStyle = '#e5a84c';
  ctx.fillRect(34, -26, 26, 22);
  ctx.strokeStyle = '#3d2c1e';
  ctx.lineWidth = 2;
  ctx.strokeRect(34, -26, 26, 22);
  ctx.beginPath();
  ctx.moveTo(47, -26);
  ctx.lineTo(47, -4);
  ctx.moveTo(34, -15);
  ctx.lineTo(60, -15);
  ctx.stroke();
  // Wide open doorway so seated Tobin reads clearly
  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(-26, -12, 52, 54);
  ctx.strokeStyle = '#3e2c1d';
  ctx.lineWidth = 3;
  ctx.strokeRect(-26, -12, 52, 54);
  // Wooden porch step / threshold bench
  ctx.fillStyle = '#75563b';
  ctx.fillRect(-34, 40, 68, 14);
  ctx.strokeStyle = '#3f2b1b';
  ctx.lineWidth = 2;
  ctx.strokeRect(-34, 40, 68, 14);
  // Small glowing lantern beside doorway
  ctx.fillStyle = 'rgba(255, 195, 92, 0.35)';
  ctx.beginPath();
  ctx.arc(-35, 2, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd573';
  ctx.fillRect(-38, -3, 6, 9);
  ctx.restore();

  // 2. Controls Signpost by camp
  ctx.save();
  ctx.translate(lm.signpost.x, lm.signpost.y);
  ctx.fillStyle = '#4d3726';
  ctx.fillRect(-3, -24, 6, 28);
  ctx.fillStyle = '#8b633f';
  ctx.fillRect(-20, -34, 40, 16);
  ctx.strokeStyle = '#3f2b1b';
  ctx.lineWidth = 2;
  ctx.strokeRect(-20, -34, 40, 16);
  ctx.fillStyle = '#f5ebd6';
  ctx.font = 'bold 8px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD · E · F', 0, -23);
  ctx.restore();

  // 3. Ferry Wreck on beach
  ctx.save();
  ctx.translate(lm.wreck.x, lm.wreck.y);
  ctx.rotate(-0.16);
  ctx.fillStyle = '#4d3627';
  ctx.beginPath();
  ctx.moveTo(-82, 2);
  ctx.quadraticCurveTo(0, 46, 82, 4);
  ctx.lineTo(58, -30);
  ctx.lineTo(-68, -22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7e5f44';
  ctx.lineWidth = 4;
  ctx.stroke();
  // Broken mast
  ctx.strokeStyle = '#654932';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(26, -54);
  ctx.stroke();
  ctx.restore();

  // 4. Dark Lighthouse (cold unlit glass lantern house)
  ctx.save();
  ctx.translate(lm.lighthouse.x, lm.lighthouse.y);
  ctx.fillStyle = 'rgba(10, 14, 20, 0.30)';
  ctx.beginPath();
  ctx.ellipse(8, 22, 34, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d3d7da';
  ctx.beginPath();
  ctx.moveTo(-26, 20);
  ctx.lineTo(-16, -116);
  ctx.lineTo(16, -116);
  ctx.lineTo(26, 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9b3c33';
  ctx.fillRect(-21, -60, 42, 28);
  ctx.fillStyle = '#202832';
  ctx.fillRect(-20, -138, 40, 22);
  ctx.fillStyle = '#3c4d5e'; // dark unlit lantern pane
  ctx.fillRect(-13, -134, 26, 14);
  ctx.fillStyle = '#1b222a';
  ctx.beginPath();
  ctx.moveTo(-25, -138);
  ctx.lineTo(0, -162);
  ctx.lineTo(25, -138);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 5. Campfire
  ctx.save();
  ctx.translate(lm.campfireSlot.x, lm.campfireSlot.y);
  if (state.structures.campfire.built) {
    ctx.fillStyle = 'rgba(10, 12, 16, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 28, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0 ? '#7f8992' : '#656e76';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 21, Math.sin(a) * 14, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3d444b';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    // Crossed split firewood logs
    ctx.strokeStyle = '#5c3c24';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-15, 4);
    ctx.lineTo(15, -5);
    ctx.moveTo(-14, -5);
    ctx.lineTo(14, 5);
    ctx.stroke();
    if (state.structures.campfire.fuel > 0) {
      drawFlame(ctx, 0, -4, 1.12, state.elapsed);
      // Smoke wisps
      for (let s = 0; s < 3; s++) {
        const lift = ((state.elapsed * 18 + s * 16) % 48);
        const drift = state.weather.wind * lift * 1.4;
        ctx.fillStyle = `rgba(215, 222, 230, ${(1 - lift / 48) * 0.38})`;
        ctx.beginPath();
        ctx.arc(drift + Math.sin(state.elapsed * 2 + s) * 4, -24 - lift, 5.5 + lift * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (state.screen === 'play' && computeDarkness(state.dayTimeNorm) < 0.35) {
    ctx.strokeStyle = 'rgba(242, 224, 185, 0.42)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 23, 15, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // 6. Shelter Lean-To (clear sloped roof, timber supports, interior bedding shadow)
  ctx.save();
  ctx.translate(lm.shelterSlot.x, lm.shelterSlot.y);
  if (state.structures.shelter.built) {
    // Ground drop shadow
    ctx.fillStyle = 'rgba(8, 12, 16, 0.34)';
    ctx.beginPath();
    ctx.ellipse(2, 24, 58, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark sheltered interior & visible sleeping mat / folded blanket shadow
    ctx.fillStyle = 'rgba(18, 16, 15, 0.78)';
    ctx.beginPath();
    ctx.moveTo(-44, 22);
    ctx.lineTo(-42, -10);
    ctx.lineTo(42, -10);
    ctx.lineTo(44, 22);
    ctx.closePath();
    ctx.fill();

    // Woven kelp sleeping mat & folded warm blanket inside shade
    ctx.fillStyle = '#8b7450';
    ctx.fillRect(-30, 5, 58, 14);
    ctx.fillStyle = '#b45a33';
    ctx.fillRect(-26, 7, 26, 10);
    ctx.fillStyle = '#d4b487';
    ctx.beginPath();
    ctx.ellipse(-28, 12, 5, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rear low support poles & side walls
    ctx.strokeStyle = '#47301c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-42, 22);
    ctx.lineTo(-42, -18);
    ctx.moveTo(42, 22);
    ctx.lineTo(42, -18);
    ctx.stroke();

    // Sloped lean-to roof (tilted down toward back-right for crisp 3/4 silhouette)
    ctx.fillStyle = '#8d6c44';
    ctx.beginPath();
    ctx.moveTo(-52, -14); // front-left high eave
    ctx.lineTo(52, -14);  // front-right high eave
    ctx.lineTo(40, -48);  // rear-right lower ridge/back slope
    ctx.lineTo(-40, -48); // rear-left back slope
    ctx.closePath();
    ctx.fill();

    // Layered thatch/plank slope ribs & kelp lashings
    ctx.strokeStyle = '#5a4125';
    ctx.lineWidth = 2.2;
    for (let rx = -34; rx <= 34; rx += 17) {
      ctx.beginPath();
      ctx.moveTo(rx * 1.15, -14);
      ctx.lineTo(rx * 0.9, -47);
      ctx.stroke();
    }
    // Horizontal kelp-thatch cross bands
    ctx.strokeStyle = '#4e6742';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-48, -24);
    ctx.lineTo(48, -24);
    ctx.moveTo(-44, -36);
    ctx.lineTo(44, -36);
    ctx.stroke();

    // Roof outline & sunlit front ridgepole
    ctx.strokeStyle = '#382515';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-52, -14);
    ctx.lineTo(52, -14);
    ctx.lineTo(40, -48);
    ctx.lineTo(-40, -48);
    ctx.closePath();
    ctx.stroke();

    // Front sturdy vertical timber support posts & crossbeam
    ctx.fillStyle = '#684729';
    ctx.fillRect(-46, -16, 8, 42);
    ctx.fillRect(38, -16, 8, 42);
    ctx.strokeStyle = '#362313';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-46, -16, 8, 42);
    ctx.strokeRect(38, -16, 8, 42);

    // Front top ridge beam & kelp bindings
    ctx.fillStyle = '#a67f52';
    ctx.fillRect(-54, -18, 108, 7);
    ctx.strokeRect(-54, -18, 108, 7);
    ctx.fillStyle = '#73985c';
    ctx.fillRect(-47, -18, 10, 8);
    ctx.fillRect(37, -18, 10, 8);
  } else if (state.screen === 'play' && computeDarkness(state.dayTimeNorm) < 0.35) {
    ctx.strokeStyle = 'rgba(190, 220, 195, 0.25)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(-34, -20, 68, 40);
    ctx.setLineDash([]);
  }
  ctx.restore();

  // 7. Drying Rack (A-frame timber rack with two fish clearly hanging from crossbar)
  ctx.save();
  ctx.translate(lm.dryingRackSlot.x, lm.dryingRackSlot.y);
  if (state.structures.dryingRack.built) {
    // Ground shadow + faint warm smoking ember bed below fish
    ctx.fillStyle = 'rgba(8, 12, 16, 0.30)';
    ctx.beginPath();
    ctx.ellipse(0, 22, 46, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#53453d';
    ctx.beginPath();
    ctx.ellipse(0, 18, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9692b';
    ctx.beginPath();
    ctx.ellipse(0, 18, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Left & right crossed A-frame poles
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b2615';
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(-40, 22);
    ctx.lineTo(-22, -32);
    ctx.moveTo(-14, 22);
    ctx.lineTo(-30, -32);
    ctx.moveTo(40, 22);
    ctx.lineTo(22, -32);
    ctx.moveTo(14, 22);
    ctx.lineTo(30, -32);
    ctx.stroke();

    ctx.strokeStyle = '#7c5534';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-40, 22);
    ctx.lineTo(-22, -32);
    ctx.moveTo(-14, 22);
    ctx.lineTo(-30, -32);
    ctx.moveTo(40, 22);
    ctx.lineTo(22, -32);
    ctx.moveTo(14, 22);
    ctx.lineTo(30, -32);
    ctx.stroke();

    // Horizontal top crossbar
    ctx.strokeStyle = '#3b2615';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-42, -24);
    ctx.lineTo(42, -24);
    ctx.stroke();
    ctx.strokeStyle = '#a47648';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-42, -24);
    ctx.lineTo(42, -24);
    ctx.stroke();

    // Kelp lashings at A-frame joints
    ctx.fillStyle = '#7da663';
    ctx.fillRect(-30, -28, 9, 8);
    ctx.fillRect(21, -28, 9, 8);

    // Two clearly drawn fish hanging from crossbar by twine
    const hangingFish = [
      { fx: -12, body: '#e59648', back: '#9e5320' },
      { fx: 12, body: '#7bc0df', back: '#3d7491' },
    ];
    for (const f of hangingFish) {
      // Twine cord
      ctx.strokeStyle = '#d8caa8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(f.fx, -22);
      ctx.lineTo(f.fx, -13);
      ctx.stroke();

      // Fish body (vertical)
      ctx.fillStyle = f.body;
      ctx.strokeStyle = '#2d231b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(f.fx, -2, 6.2, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Darker dorsal stripe
      ctx.fillStyle = f.back;
      ctx.beginPath();
      ctx.ellipse(f.fx + 2.2, -2, 2.5, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Forked tail fin at bottom
      ctx.fillStyle = f.body;
      ctx.beginPath();
      ctx.moveTo(f.fx, 9);
      ctx.lineTo(f.fx - 6.5, 17);
      ctx.lineTo(f.fx, 13.5);
      ctx.lineTo(f.fx + 6.5, 17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Eye dot near top
      ctx.fillStyle = '#181c20';
      ctx.beginPath();
      ctx.arc(f.fx - 1.8, -8, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 8. Signal Pyre (stages 0..3 + lit beacon)
  drawSignalPyre(ctx, lm.pyre.x, lm.pyre.y, state.structures.pyre, state.elapsed);
}

function drawSignalPyre(ctx, x, y, pyre, elapsed) {
  ctx.save();
  ctx.translate(x, y);
  // Stone ring base
  ctx.strokeStyle = '#9aa4ac';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 8, 46, 26, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Unbuilt scaffold poles so cover & early play show the goal
  ctx.strokeStyle = '#5e442c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-26, 10);
  ctx.lineTo(-8, -32);
  ctx.moveTo(26, 10);
  ctx.lineTo(8, -32);
  ctx.stroke();

  if (pyre.stage >= 1) {
    ctx.fillStyle = '#755233';
    ctx.fillRect(-30, -8, 60, 18);
  }
  if (pyre.stage >= 2) {
    ctx.fillStyle = '#8b613c';
    ctx.beginPath();
    ctx.moveTo(-24, -6);
    ctx.lineTo(24, -6);
    ctx.lineTo(14, -44);
    ctx.lineTo(-14, -44);
    ctx.closePath();
    ctx.fill();
  }
  if (pyre.stage >= 3) {
    ctx.fillStyle = '#a27245';
    ctx.beginPath();
    ctx.moveTo(-16, -42);
    ctx.lineTo(16, -42);
    ctx.lineTo(0, -70);
    ctx.closePath();
    ctx.fill();
  }
  if (pyre.lit) {
    drawFlame(ctx, 0, -48, 2.8, elapsed);
    // Rising sparks
    for (let i = 0; i < 12; i++) {
      const spY = -80 - ((elapsed * 90 + i * 23) % 140);
      const spX = Math.sin(elapsed * 4 + i * 1.7) * 26;
      ctx.fillStyle = 'rgba(255, 218, 120, 0.85)';
      ctx.beginPath();
      ctx.arc(spX, spY, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFlame(ctx, x, y, scale, elapsed) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const flicker = Math.sin(elapsed * 14) * 3;
  ctx.fillStyle = '#f26f24';
  ctx.beginPath();
  ctx.moveTo(0, -34 + flicker);
  ctx.quadraticCurveTo(18, -10, 0, 6);
  ctx.quadraticCurveTo(-18, -10, 0, -34 + flicker);
  ctx.fill();

  ctx.fillStyle = '#ffd15c';
  ctx.beginPath();
  ctx.moveTo(0, -22 - flicker * 0.5);
  ctx.quadraticCurveTo(10, -6, 0, 4);
  ctx.quadraticCurveTo(-10, -6, 0, -22 - flicker * 0.5);
  ctx.fill();
  ctx.restore();
}

function drawNodes(ctx, state) {
  for (const node of state.world.nodes) {
    if (node.charges <= 0) continue;
    const shake = node.shakeTimer > 0 ? Math.sin(state.elapsed * 45) * 3 : 0;
    ctx.save();
    ctx.translate(node.x + shake, node.y);
    if (node.kind === 'wood') {
      // Driftwood pile: ground shadow + crossed weathered logs with end-grain rings
      ctx.fillStyle = 'rgba(10, 14, 18, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 7, 25, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7b4f2c';
      ctx.strokeStyle = '#3f2715';
      ctx.lineWidth = 2;
      ctx.fillRect(-23, -3, 46, 11);
      ctx.strokeRect(-23, -3, 46, 11);
      ctx.fillStyle = '#a87243';
      ctx.fillRect(-19, -12, 36, 10);
      ctx.strokeRect(-19, -12, 36, 10);
      ctx.fillStyle = '#c5925d';
      ctx.fillRect(-12, -19, 25, 8);
      ctx.strokeRect(-12, -19, 25, 8);
      // Pale cut log ends
      ctx.fillStyle = '#ddb484';
      ctx.beginPath();
      ctx.ellipse(22, 2.5, 4, 5.2, 0, 0, Math.PI * 2);
      ctx.ellipse(16, -7, 3.6, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 'stone') {
      // Faceted coastal stone pile (3 layered slate rocks)
      ctx.fillStyle = 'rgba(10, 14, 18, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 9, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3e4750';
      ctx.lineWidth = 2;
      ctx.fillStyle = '#73808c';
      ctx.beginPath();
      ctx.ellipse(-9, 2, 13, 10, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#9aa6b2';
      ctx.beginPath();
      ctx.ellipse(9, 4, 11, 8.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#87939f';
      ctx.beginPath();
      ctx.ellipse(0, -6, 10, 7.5, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Top highlight
      ctx.fillStyle = 'rgba(230, 240, 248, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-3, -9, 5, 2.4, -0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 'berries') {
      // Multi-lobed coastal berry bush with vivid crimson clusters
      ctx.fillStyle = 'rgba(10, 14, 18, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 12, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#193522';
      ctx.lineWidth = 2.2;
      const lobes = [
        [-11, 2, 12, '#254c31'],
        [11, 2, 12, '#254c31'],
        [0, -6, 14, '#2f613f'],
        [0, 5, 13, '#39734a'],
      ];
      for (const [lx, ly, lr, lc] of lobes) {
        ctx.fillStyle = lc;
        ctx.beginPath();
        ctx.arc(lx, ly, lr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      const berries = [[-9, -2], [-2, -9], [7, -6], [11, 3], [2, 6], [-6, 7]];
      for (const [bx, by] of berries) {
        ctx.fillStyle = '#ea4255';
        ctx.beginPath();
        ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff9ea8';
        ctx.beginPath();
        ctx.arc(bx - 1.2, by - 1.2, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (node.kind === 'fiber') {
      // Wavy sea kelp ribbon pile
      ctx.strokeStyle = '#255238';
      ctx.lineWidth = 2;
      ctx.fillStyle = '#478f62';
      ctx.beginPath();
      ctx.ellipse(-6, 1, 16, 7, 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5ba876';
      ctx.beginPath();
      ctx.ellipse(7, -2, 15, 6.5, -0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#2c6142';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-17, -2);
      ctx.quadraticCurveTo(0, 5, 17, -5);
      ctx.stroke();
    } else if (node.kind === 'oil') {
      // Slatted wooden wreck crate with bright amber oil bottle
      ctx.fillStyle = 'rgba(10, 14, 18, 0.30)';
      ctx.fillRect(-16, -9, 36, 26);
      ctx.fillStyle = '#7b5638';
      ctx.fillRect(-17, -13, 34, 26);
      ctx.strokeStyle = '#3b2615';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(-17, -13, 34, 26);
      ctx.beginPath();
      ctx.moveTo(-17, -4);
      ctx.lineTo(17, -4);
      ctx.moveTo(-17, 5);
      ctx.lineTo(17, 5);
      ctx.stroke();
      // Amber oil flask emblem
      ctx.fillStyle = '#f5c249';
      ctx.fillRect(-6, -7, 12, 15);
      ctx.strokeRect(-6, -7, 12, 15);
      ctx.fillStyle = '#f8ebd0';
      ctx.fillRect(-3.5, -11, 7, 4);
    } else if (node.kind === 'fish') {
      // Double ripples + darting fish silhouette with forked tail
      const rad = 16 + Math.sin(state.elapsed * 3.4) * 3.5;
      ctx.strokeStyle = 'rgba(218, 244, 252, 0.82)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(218, 244, 252, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#75c4e6';
      ctx.beginPath();
      ctx.ellipse(2, 0, 10, 4.8, 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-7, -1);
      ctx.lineTo(-14, -6);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawCrabsAndGulls(ctx, state) {
  for (const crab of state.creatures.crabs) {
    if (!crab.active) continue;
    ctx.save();
    ctx.translate(crab.x, crab.y);
    // Ground shadow
    ctx.fillStyle = 'rgba(20, 14, 12, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 5, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Side legs (3 per side)
    ctx.strokeStyle = '#9c321f';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (const sy of [-2, 1, 4]) {
      ctx.moveTo(-9, sy);
      ctx.lineTo(-16, sy + 2.5);
      ctx.moveTo(9, sy);
      ctx.lineTo(16, sy + 2.5);
    }
    ctx.stroke();
    // Raised pincer claws (distinctive crab silhouette)
    ctx.strokeStyle = '#c43e26';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.lineTo(-14, -11);
    ctx.moveTo(8, -4);
    ctx.lineTo(14, -11);
    ctx.stroke();
    ctx.fillStyle = '#e0573c';
    ctx.beginPath();
    ctx.arc(-15, -12, 4.2, 0.3, Math.PI * 1.85);
    ctx.lineTo(-15, -12);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(15, -12, 4.2, -Math.PI * 0.85, Math.PI * 0.7);
    ctx.lineTo(15, -12);
    ctx.fill();
    // Coral shell
    ctx.fillStyle = '#d95338';
    ctx.strokeStyle = '#7e2616';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 11.5, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Eye stalks
    ctx.fillStyle = '#181414';
    ctx.beginPath();
    ctx.arc(-4, -7.5, 1.8, 0, Math.PI * 2);
    ctx.arc(4, -7.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const gull of state.creatures.gulls) {
    ctx.save();
    ctx.translate(gull.x, gull.y);
    if (gull.flying) {
      const wing = Math.sin(gull.flapPhase) * 9;
      // Wide swept-M coastal gull wings with charcoal wingtips
      ctx.fillStyle = '#f4f7fa';
      ctx.strokeStyle = '#2d3945';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-21, wing - 2);
      ctx.quadraticCurveTo(-10, -12, 0, -2);
      ctx.quadraticCurveTo(10, -12, 21, wing - 2);
      ctx.quadraticCurveTo(10, -3, 0, 4);
      ctx.quadraticCurveTo(-10, -3, -21, wing - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Charcoal wingtips
      ctx.fillStyle = '#384552';
      ctx.beginPath();
      ctx.ellipse(-18, wing - 2, 4.5, 2.2, -0.3, 0, Math.PI * 2);
      ctx.ellipse(18, wing - 2, 4.5, 2.2, 0.3, 0, Math.PI * 2);
      ctx.fill();
      // Small yellow beak
      ctx.fillStyle = '#eea938';
      ctx.beginPath();
      ctx.moveTo(0, 3);
      ctx.lineTo(3, 8);
      ctx.lineTo(-2, 6);
      ctx.closePath();
      ctx.fill();
    } else {
      // Ground shadow & resting gull silhouette (body, folded grey wing, upright head, yellow beak, legs)
      ctx.fillStyle = 'rgba(10, 14, 18, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 7, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d9932e';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-3, 4);
      ctx.lineTo(-3, 9);
      ctx.moveTo(3, 4);
      ctx.lineTo(3, 9);
      ctx.stroke();
      ctx.fillStyle = '#f4f7fa';
      ctx.strokeStyle = '#475563';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(-1, 0, 11, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Folded grey wing
      ctx.fillStyle = '#9aa8b6';
      ctx.beginPath();
      ctx.ellipse(-3, 0, 8, 3.8, -0.12, 0, Math.PI * 2);
      ctx.fill();
      // Upright head & yellow beak
      ctx.fillStyle = '#f4f7fa';
      ctx.beginPath();
      ctx.arc(8, -7, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#eea938';
      ctx.beginPath();
      ctx.moveTo(12, -7);
      ctx.lineTo(18, -5.5);
      ctx.lineTo(12, -4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1b222a';
      ctx.beginPath();
      ctx.arc(9.5, -8, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawMossTrail(ctx, state) {
  const moss = state.moss;
  if (!moss.warnActive) return;
  const ang = moss.warnAngle;
  // Arrow of paw prints pointing toward nearest threat
  ctx.save();
  for (let i = 1; i <= 4; i++) {
    const dist = 24 + i * 20;
    const px = moss.x + Math.cos(ang) * dist;
    const py = moss.y + Math.sin(ang) * dist;
    ctx.fillStyle = `rgba(244, 236, 210, ${0.82 - i * 0.14})`;
    ctx.beginPath();
    ctx.arc(px, py, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCharacters(ctx, state) {
  // 1. Tobin — seated at boathouse doorway (or standing & waving below lit pyre at Dawn Day 6)
  const bh = state.world.landmarks.boathouse;
  const pyre = state.world.landmarks.pyre;
  const isRescue = state.structures.pyre.lit;
  const tobinX = isRescue ? pyre.x - 86 : bh.x;
  const tobinY = isRescue ? pyre.y + 92 : bh.y + 34;
  const wave = isRescue ? Math.sin(state.elapsed * 9) * 7 : 0;
  ctx.save();
  ctx.translate(tobinX, tobinY);
  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 18, 19, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!isRescue) {
    // Wooden crate/stool seat at doorway threshold
    ctx.fillStyle = '#5c4028';
    ctx.strokeStyle = '#2f1f12';
    ctx.lineWidth = 2;
    ctx.fillRect(-17, 2, 34, 13);
    ctx.strokeRect(-17, 2, 34, 13);
    // Seated legs & dark boots resting forward
    ctx.fillStyle = '#233240';
    ctx.fillRect(-13, 6, 10, 11);
    ctx.fillRect(3, 6, 10, 11);
    ctx.fillStyle = '#191615';
    ctx.beginPath();
    ctx.ellipse(-8, 17, 6.5, 3.8, 0, 0, Math.PI * 2);
    ctx.ellipse(8, 17, 6.5, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Standing legs & boots at headland shore
    ctx.fillStyle = '#233240';
    ctx.fillRect(-10, 6, 8, 12);
    ctx.fillRect(2, 6, 8, 12);
    ctx.fillStyle = '#191615';
    ctx.fillRect(-11, 15, 9, 4);
    ctx.fillRect(2, 15, 9, 4);
  }

  // Maritime blue fisherman's coat
  ctx.fillStyle = '#2e5d88';
  ctx.strokeStyle = '#18344e';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-16, 10);
  ctx.quadraticCurveTo(-18, -11, -11, -15);
  ctx.lineTo(11, -15);
  ctx.quadraticCurveTo(18, -11, 16, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Coat shoulder highlight & lapel buttons
  ctx.fillStyle = '#477dad';
  ctx.beginPath();
  ctx.ellipse(-8, -9, 5, 4, -0.3, 0, Math.PI * 2);
  ctx.ellipse(8, -9, 5, 4, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d4b278';
  ctx.beginPath();
  ctx.arc(0, -1, 1.7, 0, Math.PI * 2);
  ctx.arc(0, 5, 1.7, 0, Math.PI * 2);
  ctx.fill();

  if (isRescue) {
    // Raised waving arm toward THE WIDE SKY
    ctx.strokeStyle = '#2e5d88';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(12, -8);
    ctx.lineTo(25, -24 + wave);
    ctx.stroke();
    ctx.fillStyle = '#e7c3a3';
    ctx.beginPath();
    ctx.arc(26, -25 + wave, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Resting weathered hands on knees
    ctx.fillStyle = '#e7c3a3';
    ctx.beginPath();
    ctx.arc(-9, 8, 3.6, 0, Math.PI * 2);
    ctx.arc(9, 8, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head, navy knit cap, eyes & full unmistakable white beard
  ctx.fillStyle = '#e7c3a3';
  ctx.strokeStyle = '#4e3727';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -23, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Navy knit fisherman's beanie
  ctx.fillStyle = '#1f364c';
  ctx.beginPath();
  ctx.arc(0, -26, 10.8, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b4a66';
  ctx.fillRect(-11, -27, 22, 4.5);
  // Eyes
  ctx.fillStyle = '#1b2026';
  ctx.beginPath();
  ctx.arc(-3.5, -21, 1.4, 0, Math.PI * 2);
  ctx.arc(3.5, -21, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Full white beard draping over coat collar
  ctx.fillStyle = '#f3f6f9';
  ctx.strokeStyle = '#aeb9c4';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, -19);
  ctx.quadraticCurveTo(-11, -7, 0, -5);
  ctx.quadraticCurveTo(11, -7, 10, -19);
  ctx.quadraticCurveTo(0, -15, -10, -19);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 2. Moss — unmistakable gull-white sheepdog with dark patches, ears, tail & four legs
  ctx.save();
  ctx.translate(state.moss.x, state.moss.y);
  const mDir = state.moss.facing >= 0 ? 1 : -1;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 19, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back/far legs (shaded slightly for 4-leg clarity)
  ctx.strokeStyle = '#525d69';
  ctx.lineWidth = 1.4;
  ctx.fillStyle = '#d3dce4';
  ctx.fillRect(-12, 3, 4.5, 11);
  ctx.strokeRect(-12, 3, 4.5, 11);
  ctx.fillRect(6, 3, 4.5, 11);
  ctx.strokeRect(6, 3, 4.5, 11);

  // Fluffy curved sheepdog tail with dark tip
  ctx.save();
  ctx.strokeStyle = '#47525e';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-mDir * 14, -1);
  ctx.quadraticCurveTo(-mDir * 22, -4, -mDir * 21, -12);
  ctx.stroke();
  ctx.strokeStyle = '#f4f7fa';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(-mDir * 14, -1);
  ctx.quadraticCurveTo(-mDir * 22, -4, -mDir * 21, -12);
  ctx.stroke();
  ctx.fillStyle = '#47525e';
  ctx.beginPath();
  ctx.arc(-mDir * 21, -12, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Shaggy white sheepdog body
  ctx.fillStyle = '#f5f8fb';
  ctx.strokeStyle = '#47525e';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 16.5, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dark charcoal saddle patch across back & haunch
  ctx.fillStyle = '#46515e';
  ctx.beginPath();
  ctx.ellipse(-mDir * 4, -3, 9, 6.5, -mDir * 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Near legs (white with dark charcoal paws)
  ctx.fillStyle = '#f5f8fb';
  ctx.strokeStyle = '#47525e';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-7, 4, 4.8, 11);
  ctx.strokeRect(-7, 4, 4.8, 11);
  ctx.fillRect(10, 4, 4.8, 11);
  ctx.strokeRect(10, 4, 4.8, 11);
  ctx.fillStyle = '#46515e';
  ctx.fillRect(-7, 12, 4.8, 3);
  ctx.fillRect(10, 12, 4.8, 3);

  // Red sheepdog collar
  ctx.strokeStyle = '#cf4f3c';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(mDir * 8, -7);
  ctx.lineTo(mDir * 12, 2);
  ctx.stroke();

  // Raised head, muzzle/snout, dark floppy ears & black nose
  const headX = mDir * 14;
  const headY = -9;
  // Far floppy ear
  ctx.fillStyle = '#38414c';
  ctx.beginPath();
  ctx.ellipse(headX + mDir * 3, headY - 1, 3.6, 6.5, -mDir * 0.25, 0, Math.PI * 2);
  ctx.fill();
  // Head skull
  ctx.fillStyle = '#f5f8fb';
  ctx.strokeStyle = '#47525e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(headX, headY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Muzzle / snout
  ctx.fillStyle = '#f5f8fb';
  ctx.beginPath();
  ctx.ellipse(headX + mDir * 7, headY + 1.5, 5.2, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Open barking mouth when barking
  if (state.moss.barkTimer > 0) {
    ctx.fillStyle = '#8b2f35';
    ctx.beginPath();
    ctx.ellipse(headX + mDir * 8.5, headY + 4.5, 3, 2.2, mDir * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Black nose & bright dark eye
  ctx.fillStyle = '#171c22';
  ctx.beginPath();
  ctx.arc(headX + mDir * 11.5, headY + 0.5, 2.2, 0, Math.PI * 2);
  ctx.arc(headX + mDir * 3.5, headY - 2, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Prominent near floppy sheepdog ear (dark charcoal patch)
  ctx.fillStyle = '#46515e';
  ctx.beginPath();
  ctx.ellipse(headX - mDir * 4.5, headY + 1, 4.2, 7.5, mDir * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3. Mara Venn — scaled ~54px tall, orange oilskin coat, teal scarf, boots & clear spear
  ctx.save();
  ctx.translate(state.mara.x, state.mara.y);
  const dir = state.mara.facing >= 0 ? 1 : -1;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 17, 19, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sea boots & trousers
  ctx.fillStyle = '#2a221d';
  ctx.fillRect(-9, 8, 7, 10);
  ctx.fillRect(2, 8, 7, 10);
  ctx.fillStyle = '#1b1613';
  ctx.fillRect(-10, 14, 8, 4.5);
  ctx.fillRect(2, 14, 8, 4.5);

  // Orange oilskin coat
  ctx.fillStyle = '#eb6e22';
  ctx.strokeStyle = '#7e2f08';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-16, 12);
  ctx.lineTo(-12, -16);
  ctx.lineTo(12, -16);
  ctx.lineTo(16, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Coat highlight & storm-flap placket
  ctx.fillStyle = '#f68f44';
  ctx.beginPath();
  ctx.moveTo(-10, -14);
  ctx.lineTo(-4, -14);
  ctx.lineTo(-6, 10);
  ctx.lineTo(-13, 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#993d0e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(dir * 2, -14);
  ctx.lineTo(dir * 3, 11);
  ctx.stroke();

  // Coat arms
  ctx.fillStyle = '#dd621c';
  ctx.strokeStyle = '#7e2f08';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(-13, -3, 4.5, 9, 0.18, 0, Math.PI * 2);
  ctx.ellipse(13, -3, 4.5, 9, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Teal scarf & fluttering scarf tail
  ctx.fillStyle = '#20a8b0';
  ctx.strokeStyle = '#12646b';
  ctx.lineWidth = 1.6;
  ctx.fillRect(-13, -19, 26, 7.5);
  ctx.strokeRect(-13, -19, 26, 7.5);
  ctx.fillStyle = '#28bec7';
  ctx.fillRect(dir >= 0 ? -12 : 4, -13, 8, 17);
  ctx.strokeRect(dir >= 0 ? -12 : 4, -13, 8, 17);

  // Head, eyes & dark hair with ponytail
  ctx.fillStyle = '#34241c';
  ctx.beginPath();
  ctx.arc(-dir * 9, -27, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2ccb0';
  ctx.strokeStyle = '#5a3d2b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -28, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#34241c';
  ctx.beginPath();
  ctx.arc(0, -30, 10.8, Math.PI * 0.92, Math.PI * 2.08);
  ctx.fill();
  ctx.fillStyle = '#1e1918';
  ctx.beginPath();
  ctx.arc(dir * 3.5, -27, 1.5, 0, Math.PI * 2);
  ctx.arc(dir * 7.5, -27, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Prominent spear when carried or raised
  if (state.mara.hasSpear) {
    const thrust = state.mara.attackAnim > 0 ? 15 : 0;
    ctx.save();
    ctx.translate(dir * (12 + thrust), -5);
    ctx.rotate(dir * (state.mara.attackAnim > 0 ? -0.18 : -0.52));
    // Shaft dark outline + timber core
    ctx.strokeStyle = '#3b2412';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-dir * 22, 18);
    ctx.lineTo(dir * 34, -22);
    ctx.stroke();
    ctx.strokeStyle = '#be8d56';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(-dir * 22, 18);
    ctx.lineTo(dir * 34, -22);
    ctx.stroke();
    // Leather lashing below blade
    ctx.strokeStyle = '#d9c5a0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(dir * 26, -16);
    ctx.lineTo(dir * 30, -19);
    ctx.stroke();
    // Bright leaf-shaped spearhead
    ctx.fillStyle = '#e2edf4';
    ctx.strokeStyle = '#3b4d5c';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(dir * 29, -19);
    ctx.lineTo(dir * 45, -30);
    ctx.lineTo(dir * 36, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function getStagHeadOffset(scale, facing) {
  return { hx: facing * 26 * scale, hy: -26 * scale };
}

function drawNightCreatures(ctx, state) {
  const fox = state.creatures.fox;
  if (fox.active) {
    ctx.save();
    ctx.translate(fox.x, fox.y);
    ctx.fillStyle = '#e56822';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Bushy tail with white tip
    ctx.beginPath();
    ctx.ellipse(-15, -3, 10, 4.8, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6efe4';
    ctx.beginPath();
    ctx.arc(-22, -5, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const stag = state.creatures.stag;
  if (stag.active) {
    const facing = Math.cos(stag.facingAngle) < 0 ? -1 : 1;
    if (stag.mode === 'watch') {
      drawWatchingStagTreeline(ctx, stag.x, stag.y, 0.85);
    } else {
      drawStagBody(ctx, stag.x, stag.y, 1.0, facing, 0.45);
    }
  }
  const yearling = state.creatures.yearling;
  if (yearling.active) {
    const yFacing = Math.cos(yearling.facingAngle) < 0 ? -1 : 1;
    drawStagBody(ctx, yearling.x, yearling.y, 0.62, yFacing, 0.30);
  }
}

function drawWatchingStagTreeline(ctx, x, y, scale) {
  // Shadowy head, shoulders & branching antlers peeking from the dark pines (Cover & Night 1)
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(10, 15, 24, 0.90)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 22, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -14, 13, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ears
  ctx.beginPath();
  ctx.moveTo(-10, -22);
  ctx.lineTo(-22, -30);
  ctx.lineTo(-12, -16);
  ctx.moveTo(10, -22);
  ctx.lineTo(22, -30);
  ctx.lineTo(12, -16);
  ctx.fill();
  // Branching antlers silhouetted against twilight pines
  ctx.strokeStyle = '#151e2c';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -24);
  ctx.lineTo(-18, -46);
  ctx.lineTo(-30, -58);
  ctx.moveTo(-15, -40);
  ctx.lineTo(-7, -56);
  ctx.moveTo(-21, -49);
  ctx.lineTo(-32, -45);
  ctx.moveTo(6, -24);
  ctx.lineTo(18, -46);
  ctx.lineTo(30, -58);
  ctx.moveTo(15, -40);
  ctx.lineTo(7, -56);
  ctx.moveTo(21, -49);
  ctx.lineTo(32, -45);
  ctx.stroke();
  ctx.restore();
}

function drawStagBody(ctx, x, y, scale, facing = -1, rimAlpha = 0.55) {
  // Full-body Gloom Stag (~106px tall at scale 1.0): legs, body, arched shoulders, neck, head, branching antlers
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);

  // Ground shadow
  ctx.fillStyle = 'rgba(5, 8, 14, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 44, 38, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Four slender angular stalking legs & hooves (far legs slightly darker, near legs forward)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  // Far hind leg
  ctx.moveTo(-22, 12);
  ctx.lineTo(-28, 28);
  ctx.lineTo(-24, 43);
  // Far front leg
  ctx.moveTo(10, 10);
  ctx.lineTo(18, 27);
  ctx.lineTo(14, 43);
  ctx.stroke();

  ctx.strokeStyle = '#0f1624';
  ctx.lineWidth = 7;
  ctx.beginPath();
  // Near hind leg (coiled)
  ctx.moveTo(-15, 11);
  ctx.lineTo(-20, 27);
  ctx.lineTo(-14, 44);
  // Near front leg (stepping forward toward firelight)
  ctx.moveTo(16, 9);
  ctx.lineTo(25, 25);
  ctx.lineTo(29, 44);
  ctx.stroke();

  // Main lean body & high hunched shoulders
  ctx.fillStyle = '#0c121e';
  ctx.beginPath();
  ctx.moveTo(-28, 8);
  ctx.quadraticCurveTo(-24, -10, -4, -10);
  ctx.quadraticCurveTo(14, -16, 24, -4);
  ctx.quadraticCurveTo(26, 12, 12, 16);
  ctx.quadraticCurveTo(-8, 18, -24, 14);
  ctx.closePath();
  ctx.fill();

  // Short dark tail
  ctx.beginPath();
  ctx.moveTo(-26, 4);
  ctx.lineTo(-35, 11);
  ctx.lineTo(-24, 12);
  ctx.closePath();
  ctx.fill();

  // Muscular curving neck & lowered predatory head/snout
  ctx.beginPath();
  ctx.moveTo(6, -10);
  ctx.quadraticCurveTo(14, -28, 22, -32);
  ctx.lineTo(36, -24);
  ctx.lineTo(34, -17);
  ctx.lineTo(22, -16);
  ctx.quadraticCurveTo(22, -2, 18, 8);
  ctx.closePath();
  ctx.fill();

  // Swept-back pointed ears
  ctx.beginPath();
  ctx.moveTo(17, -30);
  ctx.lineTo(8, -39);
  ctx.lineTo(15, -24);
  ctx.closePath();
  ctx.fill();

  // Grand branching antlers (rising from -32 up to -64)
  ctx.strokeStyle = '#151e2e';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  // Back antler beam
  ctx.moveTo(19, -32);
  ctx.quadraticCurveTo(10, -46, 2, -58);
  ctx.moveTo(13, -43);
  ctx.lineTo(18, -56);
  ctx.moveTo(8, -50);
  ctx.lineTo(-6, -54);
  // Front antler beam
  ctx.moveTo(23, -32);
  ctx.quadraticCurveTo(26, -48, 36, -62);
  ctx.moveTo(25, -42);
  ctx.lineTo(38, -48);
  ctx.moveTo(29, -51);
  ctx.lineTo(22, -64);
  ctx.moveTo(32, -55);
  ctx.lineTo(44, -58);
  ctx.stroke();

  // Firelight rim highlight along front chest, neck, snout, leading leg & antlers
  if (rimAlpha > 0) {
    ctx.strokeStyle = `rgba(242, 140, 72, ${rimAlpha})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(29, 43);
    ctx.lineTo(25, 25);
    ctx.lineTo(18, 8);
    ctx.quadraticCurveTo(24, -4, 22, -16);
    ctx.lineTo(35, -18);
    ctx.lineTo(36, -24);
    ctx.lineTo(23, -32);
    ctx.quadraticCurveTo(26, -48, 36, -62);
    ctx.moveTo(25, -42);
    ctx.lineTo(38, -48);
    ctx.moveTo(29, -51);
    ctx.lineTo(22, -64);
    ctx.stroke();

    // Subtle cool moonlit spine outline so back & hind legs read against dark ground
    ctx.strokeStyle = `rgba(130, 165, 205, ${rimAlpha * 0.55})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(19, -32);
    ctx.quadraticCurveTo(10, -46, 2, -58);
    ctx.moveTo(8, -12);
    ctx.quadraticCurveTo(-16, -12, -28, 8);
    ctx.lineTo(-28, 28);
    ctx.stroke();
  }
  ctx.restore();
}

function drawNightLightingMask(ctx, state, camX, camY, zoom, darkness, dayDef) {
  const { lightCanvas: lc, lightCtx: lctx } = ensureLightLayer();
  lctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(7, 15, 32, ${darkness})`;
  lctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  lctx.globalCompositeOperation = 'destination-out';

  const punchLight = (wx, wy, radius, coreAlpha = 0.96) => {
    const sx = (wx - camX) * zoom;
    const sy = (wy - camY) * zoom;
    const sr = radius * zoom;
    const grad = lctx.createRadialGradient(sx, sy, sr * 0.12, sx, sy, sr);
    grad.addColorStop(0, `rgba(0, 0, 0, ${coreAlpha})`);
    grad.addColorStop(0.65, `rgba(0, 0, 0, ${coreAlpha * 0.62})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    lctx.fillStyle = grad;
    lctx.beginPath();
    lctx.arc(sx, sy, sr, 0, Math.PI * 2);
    lctx.fill();
  };

  // Mara's storm lantern
  const lanternRad = MARA_BASE.lanternRadius + (state.mara.lanternBonus || 0);
  punchLight(state.mara.x, state.mara.y - 6, lanternRad, 0.90);

  // Campfire light circle
  const lm = state.world.landmarks;
  if (state.structures.campfire.built && state.structures.campfire.fuel > 0) {
    const pulse = Math.sin(state.elapsed * 8) * 6;
    const fireRad = MARA_BASE.campfireBaseRadius * dayDef.fireRadiusMul + pulse;
    punchLight(lm.campfireSlot.x, lm.campfireSlot.y, fireRad, 0.98);
  }

  // Boathouse warm doorway glow
  punchLight(lm.boathouse.x, lm.boathouse.y + 18, 115, 0.78);

  // Subtle moonlight rim around headland on cover so lighthouse & pyre scaffold read crisply
  if (state.screen === 'title') {
    punchLight(lm.lighthouse.x, lm.lighthouse.y - 20, 185, 0.55);
    punchLight(lm.pyre.x, lm.pyre.y, 145, 0.55);
    punchLight(lm.wreck.x + 25, lm.wreck.y, 130, 0.50);
  }

  // Lit Signal Pyre beacon
  if (state.structures.pyre.lit) {
    punchLight(lm.pyre.x, lm.pyre.y - 40, 340, 1.0);
  }

  ctx.drawImage(lc, 0, 0);

  // Warm orange glow tint inside campfire circle
  if (state.structures.campfire.built && state.structures.campfire.fuel > 0) {
    const sx = (lm.campfireSlot.x - camX) * zoom;
    const sy = (lm.campfireSlot.y - camY) * zoom;
    const r = MARA_BASE.campfireBaseRadius * dayDef.fireRadiusMul * zoom;
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, r);
    glow.addColorStop(0, 'rgba(255, 165, 65, 0.24)');
    glow.addColorStop(0.6, 'rgba(255, 130, 45, 0.10)');
    glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAboveDarknessOverlays(ctx, state, darkness) {
  const stag = state.creatures.stag;
  if (stag.active) {
    const facing = Math.cos(stag.facingAngle) < 0 ? -1 : 1;
    if (stag.mode === 'watch') {
      // Redraw shadowy treeline antlers & bright glowing ember eyes above twilight wash
      drawWatchingStagTreeline(ctx, stag.x, stag.y, 0.85);
      drawEmberEyes(ctx, stag.x, stag.y - 14, 5.5, 4.0);
    } else {
      const { hx, hy } = getStagHeadOffset(1.0, facing);
      // Visible scent cone reaching from Stag's snout toward Mara
      if (stag.retreatTimer <= 0) {
        ctx.save();
        ctx.translate(stag.x + hx, stag.y + hy + 4);
        ctx.rotate(stag.facingAngle);
        const coneGrad = ctx.createLinearGradient(0, 0, 290, 0);
        coneGrad.addColorStop(0, 'rgba(255, 105, 55, 0.36)');
        coneGrad.addColorStop(1, 'rgba(255, 80, 40, 0)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(290, -70);
        ctx.lineTo(290, 70);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Re-draw crisp firelit stag silhouette above darkness so full body & antlers read at thumbnail size
      if (darkness > 0.25) {
        drawStagBody(ctx, stag.x, stag.y, 1.0, facing, 0.72);
      }
      // Glowing ember eyes on Stag's head
      drawEmberEyes(ctx, stag.x + hx + facing * 2, stag.y + hy + 2, 4.6, 3.8);
    }
  }

  const yearling = state.creatures.yearling;
  if (yearling.active) {
    const yFacing = Math.cos(yearling.facingAngle) < 0 ? -1 : 1;
    const { hx, hy } = getStagHeadOffset(0.62, yFacing);
    if (darkness > 0.25) {
      drawStagBody(ctx, yearling.x, yearling.y, 0.62, yFacing, 0.48);
    }
    drawEmberEyes(ctx, yearling.x + hx + yFacing * 1.5, yearling.y + hy + 1, 3.4, 2.9);
  }

  // Moss bark ring in the scene
  if (state.moss.barkTimer > 0) {
    const progress = 1 - state.moss.barkTimer / 1.9;
    const rad = 24 + progress * 125;
    ctx.strokeStyle = `rgba(246, 240, 200, ${Math.max(0, 1 - progress) * 0.85})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(state.moss.x, state.moss.y, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Keep campfire & pyre flames vivid (and draw roaring lit pyre beacon above ground nodes!)
  const lm = state.world.landmarks;
  if (darkness > 0.2 && state.structures.campfire.built && state.structures.campfire.fuel > 0) {
    drawFlame(ctx, lm.campfireSlot.x, lm.campfireSlot.y - 4, 1.12, state.elapsed);
  }
  if (state.structures.pyre.lit) {
    drawFlame(ctx, lm.pyre.x, lm.pyre.y - 48, 2.8, state.elapsed);
    for (let i = 0; i < 12; i++) {
      const spY = lm.pyre.y - 80 - ((state.elapsed * 90 + i * 23) % 140);
      const spX = lm.pyre.x + Math.sin(state.elapsed * 4 + i * 1.7) * 26;
      ctx.fillStyle = 'rgba(255, 218, 120, 0.90)';
      ctx.beginPath();
      ctx.arc(spX, spY, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawEmberEyes(ctx, x, y, sep, radius) {
  ctx.save();
  ctx.fillStyle = 'rgba(255, 110, 40, 0.35)';
  ctx.beginPath();
  ctx.arc(x - sep, y, radius * 2.4, 0, Math.PI * 2);
  ctx.arc(x + sep, y, radius * 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ff9c38';
  ctx.beginPath();
  ctx.arc(x - sep, y, radius, 0, Math.PI * 2);
  ctx.arc(x + sep, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFloatingTexts(ctx, state) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const ft of state.floatingTexts) {
    const alpha = Math.max(0, Math.min(1, ft.life / 0.45));
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(12, 16, 22, 0.9)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();
}

function drawRainOverlay(ctx, state) {
  ctx.save();
  ctx.strokeStyle = `rgba(198, 224, 240, ${0.32 + state.weather.rain * 0.25})`;
  ctx.lineWidth = 1.6;
  const dx = 9 + state.weather.wind * 26;
  const dy = 26;
  ctx.beginPath();
  for (const drop of state.weather.drops) {
    ctx.moveTo(drop.x, drop.y);
    ctx.lineTo(drop.x + dx, drop.y + dy);
  }
  ctx.stroke();
  ctx.restore();
}
