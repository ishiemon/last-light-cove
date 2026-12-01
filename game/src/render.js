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
  const phase = getPhaseBlend(state.dayTimeNorm);
  const camX = Math.round(state.camera.x);
  const camY = Math.round(state.camera.y);

  ctx.save();
  // Sky & deep horizon sea backdrop
  const skyGrad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  skyGrad.addColorStop(0, dayDef.skyTop);
  skyGrad.addColorStop(0.38, dayDef.skyBottom);
  skyGrad.addColorStop(1, '#153a50');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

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

  // Night lighting mask with circular cutouts
  const darkness = computeDarkness(state.dayTimeNorm);
  if (darkness > 0.04) {
    drawNightLightingMask(ctx, state, camX, camY, darkness, dayDef);
  }

  // Re-draw glowing eyes, flames, scent cone & floating world markers above darkness
  ctx.save();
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

  // Camp clearing dirt
  ctx.fillStyle = '#6c5d49';
  ctx.beginPath();
  ctx.ellipse(995, 812, 205, 112, -0.04, 0, Math.PI * 2);
  ctx.fill();

  // Headland stone shelf (under lighthouse & pyre)
  ctx.fillStyle = '#5f686e';
  ctx.beginPath();
  ctx.ellipse(1495, 680, 195, 145, -0.18, 0, Math.PI * 2);
  ctx.fill();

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

  // Pine treeline
  for (const tree of state.world.trees) {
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
  ctx.fillRect(-78, -42, 160, 96);
  ctx.fillStyle = '#624b39';
  ctx.fillRect(-72, -48, 144, 88);
  // Horizontal planks
  ctx.strokeStyle = '#473627';
  ctx.lineWidth = 2;
  for (let py = -34; py < 36; py += 14) {
    ctx.beginPath();
    ctx.moveTo(-72, py);
    ctx.lineTo(72, py);
    ctx.stroke();
  }
  // Roof
  ctx.fillStyle = '#3a4c59';
  ctx.beginPath();
  ctx.moveTo(-86, -44);
  ctx.lineTo(0, -98);
  ctx.lineTo(86, -44);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#25313a';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Warm window & doorway
  ctx.fillStyle = '#d99a44';
  ctx.fillRect(30, -24, 24, 20);
  ctx.fillStyle = '#181b20';
  ctx.fillRect(-20, -6, 40, 46);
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
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.fillStyle = '#737b82';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 19, Math.sin(a) * 13, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#4f3522';
    ctx.fillRect(-14, -4, 28, 8);
    if (state.structures.campfire.fuel > 0) {
      drawFlame(ctx, 0, -4, 1.0, state.elapsed);
      // Smoke wisps
      for (let s = 0; s < 3; s++) {
        const lift = ((state.elapsed * 18 + s * 16) % 48);
        const drift = state.weather.wind * lift * 1.4;
        ctx.fillStyle = `rgba(215, 222, 230, ${(1 - lift / 48) * 0.35})`;
        ctx.beginPath();
        ctx.arc(drift + Math.sin(state.elapsed * 2 + s) * 4, -22 - lift, 5 + lift * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    ctx.strokeStyle = 'rgba(242, 224, 185, 0.42)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 23, 15, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // 6. Shelter Lean-To
  ctx.save();
  ctx.translate(lm.shelterSlot.x, lm.shelterSlot.y);
  if (state.structures.shelter.built) {
    ctx.fillStyle = 'rgba(10, 14, 18, 0.26)';
    ctx.fillRect(-40, -14, 82, 42);
    // Slanted timber frame + kelp thatch
    ctx.fillStyle = '#5c4129';
    ctx.fillRect(-38, -28, 7, 50);
    ctx.fillRect(31, -28, 7, 50);
    ctx.fillStyle = '#7e6644';
    ctx.beginPath();
    ctx.moveTo(-44, -28);
    ctx.lineTo(44, -28);
    ctx.lineTo(36, 16);
    ctx.lineTo(-36, 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4c3823';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(190, 220, 195, 0.25)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(-34, -20, 68, 40);
    ctx.setLineDash([]);
  }
  ctx.restore();

  // 7. Drying Rack
  ctx.save();
  ctx.translate(lm.dryingRackSlot.x, lm.dryingRackSlot.y);
  if (state.structures.dryingRack.built) {
    ctx.strokeStyle = '#6f4c30';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-26, 16);
    ctx.lineTo(-16, -24);
    ctx.moveTo(26, 16);
    ctx.lineTo(16, -24);
    ctx.moveTo(-22, -20);
    ctx.lineTo(22, -20);
    ctx.stroke();
    // Hanging fish silhouettes
    ctx.fillStyle = '#d98a47';
    for (const fx of [-10, 2, 13]) {
      ctx.beginPath();
      ctx.ellipse(fx, -9, 3.5, 8, 0, 0, Math.PI * 2);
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
      ctx.fillStyle = '#8b5c34';
      ctx.fillRect(-17, -5, 34, 9);
      ctx.fillStyle = '#b07847';
      ctx.fillRect(-13, -12, 26, 7);
    } else if (node.kind === 'stone') {
      ctx.fillStyle = '#8a959e';
      ctx.beginPath();
      ctx.arc(-5, 2, 11, 0, Math.PI * 2);
      ctx.arc(8, 3, 8.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 'berries') {
      ctx.fillStyle = '#2d5839';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e44557';
      ctx.beginPath();
      ctx.arc(-6, -3, 3.8, 0, Math.PI * 2);
      ctx.arc(5, -5, 3.8, 0, Math.PI * 2);
      ctx.arc(1, 5, 3.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 'fiber') {
      ctx.fillStyle = '#498b5f';
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 8, 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 'oil') {
      ctx.fillStyle = '#755336';
      ctx.fillRect(-14, -11, 28, 22);
      ctx.strokeStyle = '#3f2a19';
      ctx.lineWidth = 2;
      ctx.strokeRect(-14, -11, 28, 22);
      ctx.fillStyle = '#f0bd48';
      ctx.fillRect(-5, -7, 10, 14);
    } else if (node.kind === 'fish') {
      const rad = 12 + Math.sin(state.elapsed * 3.4) * 3;
      ctx.strokeStyle = 'rgba(212, 242, 250, 0.78)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#6db8db';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 3.5, 0.3, 0, Math.PI * 2);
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
    ctx.fillStyle = '#d15238';
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d15238';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -3);
    ctx.lineTo(-11, -7);
    ctx.moveTo(7, -3);
    ctx.lineTo(11, -7);
    ctx.stroke();
    ctx.restore();
  }

  for (const gull of state.creatures.gulls) {
    ctx.save();
    ctx.translate(gull.x, gull.y);
    if (gull.flying) {
      const wing = Math.sin(gull.flapPhase) * 8;
      ctx.strokeStyle = '#f2f5f7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-12, wing);
      ctx.quadraticCurveTo(0, -6, 12, wing);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#f0f3f5';
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e5a43b';
      ctx.fillRect(6, -2, 5, 2.5);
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
  // Tobin in boathouse doorway (or waving from shore below headland once pyre is lit!)
  const bh = state.world.landmarks.boathouse;
  const pyre = state.world.landmarks.pyre;
  const tobinX = state.structures.pyre.lit ? pyre.x - 108 : bh.x;
  const tobinY = state.structures.pyre.lit ? pyre.y + 88 : bh.y + 34;
  const wave = state.structures.pyre.lit ? Math.sin(state.elapsed * 9) * 6 : 0;
  ctx.save();
  ctx.translate(tobinX, tobinY);
  ctx.fillStyle = '#334d64';
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  if (state.structures.pyre.lit) {
    ctx.strokeStyle = '#334d64';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(10, -4);
    ctx.lineTo(22, -18 + wave);
    ctx.stroke();
  }
  ctx.fillStyle = '#e5c4a7';
  ctx.beginPath();
  ctx.arc(0, -16, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dde0e3';
  ctx.beginPath();
  ctx.arc(0, -11, 7, 0, Math.PI);
  ctx.fill();
  ctx.restore();

  // Moss — gull-white sheepdog
  ctx.save();
  ctx.translate(state.moss.x, state.moss.y);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 14, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2f5f8';
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(state.moss.facing * 11, -5, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#626c76';
  ctx.beginPath();
  ctx.arc(state.moss.facing * 8, -8, 3.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Mara Venn — orange oilskin coat & teal scarf
  ctx.save();
  ctx.translate(state.mara.x, state.mara.y);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 15, 16, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Coat
  ctx.fillStyle = '#eb6e22';
  ctx.beginPath();
  ctx.moveTo(-13, 13);
  ctx.lineTo(-10, -13);
  ctx.lineTo(10, -13);
  ctx.lineTo(13, 13);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#993d0e';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Teal scarf
  ctx.fillStyle = '#21a6ae';
  ctx.fillRect(-11, -15, 22, 6.5);
  ctx.fillRect(state.mara.facing >= 0 ? -10 : 3, -10, 7, 14);

  // Head & dark hair
  ctx.fillStyle = '#f2ccb0';
  ctx.beginPath();
  ctx.arc(0, -23, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#36261e';
  ctx.beginPath();
  ctx.arc(0, -26, 9, Math.PI, Math.PI * 2);
  ctx.fill();

  // Spear if carried or raised
  if (state.mara.hasSpear) {
    const thrust = state.mara.attackAnim > 0 ? 14 : 0;
    const dir = state.mara.facing;
    ctx.save();
    ctx.translate(dir * (10 + thrust), -6);
    ctx.rotate(dir * (state.mara.attackAnim > 0 ? -0.15 : -0.58));
    ctx.strokeStyle = '#a77b4c';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-16, 12);
    ctx.lineTo(24, -18);
    ctx.stroke();
    ctx.fillStyle = '#cfd8df';
    ctx.beginPath();
    ctx.moveTo(22, -16);
    ctx.lineTo(31, -24);
    ctx.lineTo(26, -12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawNightCreatures(ctx, state) {
  const fox = state.creatures.fox;
  if (fox.active) {
    ctx.save();
    ctx.translate(fox.x, fox.y);
    ctx.fillStyle = '#e56822';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Bushy tail with white tip
    ctx.beginPath();
    ctx.ellipse(-14, -3, 9, 4.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6efe4';
    ctx.beginPath();
    ctx.arc(-20, -5, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const stag = state.creatures.stag;
  if (stag.active && stag.mode !== 'watch') {
    drawStagBody(ctx, stag.x, stag.y, 1.0);
  }
  const yearling = state.creatures.yearling;
  if (yearling.active) {
    drawStagBody(ctx, yearling.x, yearling.y, 0.72);
  }
}

function drawStagBody(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Dark shadow body
  ctx.fillStyle = '#121824';
  ctx.beginPath();
  ctx.ellipse(0, 6, 26, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -14, 15, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tall antlers
  ctx.strokeStyle = '#1e2736';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-6, -24);
  ctx.lineTo(-18, -50);
  ctx.lineTo(-28, -58);
  ctx.moveTo(-14, -40);
  ctx.lineTo(-6, -54);
  ctx.moveTo(6, -24);
  ctx.lineTo(18, -50);
  ctx.lineTo(28, -58);
  ctx.moveTo(14, -40);
  ctx.lineTo(6, -54);
  ctx.stroke();
  ctx.restore();
}

function drawNightLightingMask(ctx, state, camX, camY, darkness, dayDef) {
  const { lightCanvas: lc, lightCtx: lctx } = ensureLightLayer();
  lctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(7, 15, 32, ${darkness})`;
  lctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  lctx.globalCompositeOperation = 'destination-out';

  const punchLight = (wx, wy, radius, coreAlpha = 0.96) => {
    const sx = wx - camX;
    const sy = wy - camY;
    const grad = lctx.createRadialGradient(sx, sy, radius * 0.12, sx, sy, radius);
    grad.addColorStop(0, `rgba(0, 0, 0, ${coreAlpha})`);
    grad.addColorStop(0.65, `rgba(0, 0, 0, ${coreAlpha * 0.62})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    lctx.fillStyle = grad;
    lctx.beginPath();
    lctx.arc(sx, sy, radius, 0, Math.PI * 2);
    lctx.fill();
  };

  // Mara's storm lantern
  const lanternRad = MARA_BASE.lanternRadius + (state.mara.lanternBonus || 0);
  punchLight(state.mara.x, state.mara.y - 6, lanternRad, 0.88);

  // Campfire light circle
  const lm = state.world.landmarks;
  if (state.structures.campfire.built && state.structures.campfire.fuel > 0) {
    const pulse = Math.sin(state.elapsed * 8) * 6;
    const fireRad = MARA_BASE.campfireBaseRadius * dayDef.fireRadiusMul + pulse;
    punchLight(lm.campfireSlot.x, lm.campfireSlot.y, fireRad, 0.98);
  }

  // Boathouse warm doorway glow
  punchLight(lm.boathouse.x, lm.boathouse.y + 18, 95, 0.7);

  // Lit Signal Pyre beacon
  if (state.structures.pyre.lit) {
    punchLight(lm.pyre.x, lm.pyre.y - 40, 340, 1.0);
  }

  ctx.drawImage(lc, 0, 0);

  // Warm orange glow tint inside campfire circle
  if (state.structures.campfire.built && state.structures.campfire.fuel > 0) {
    const sx = lm.campfireSlot.x - camX;
    const sy = lm.campfireSlot.y - camY;
    const r = MARA_BASE.campfireBaseRadius * dayDef.fireRadiusMul;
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
    // Visible scent cone reaching toward Mara when hunting
    if (stag.mode !== 'watch' && stag.retreatTimer <= 0) {
      ctx.save();
      ctx.translate(stag.x, stag.y - 12);
      ctx.rotate(stag.facingAngle);
      const coneGrad = ctx.createLinearGradient(0, 0, 290, 0);
      coneGrad.addColorStop(0, 'rgba(255, 105, 55, 0.34)');
      coneGrad.addColorStop(1, 'rgba(255, 80, 40, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(290, -72);
      ctx.lineTo(290, 72);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Glowing ember eyes
    drawEmberEyes(ctx, stag.x, stag.y - 16, 6, 4.2);
  }

  const yearling = state.creatures.yearling;
  if (yearling.active) {
    drawEmberEyes(ctx, yearling.x, yearling.y - 12, 4.5, 3.2);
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

  // Keep campfire & pyre flames vivid at night
  if (darkness > 0.2) {
    const lm = state.world.landmarks;
    if (state.structures.campfire.built && state.structures.campfire.fuel > 0) {
      drawFlame(ctx, lm.campfireSlot.x, lm.campfireSlot.y - 4, 1.0, state.elapsed);
    }
    if (state.structures.pyre.lit) {
      drawFlame(ctx, lm.pyre.x, lm.pyre.y - 48, 2.8, state.elapsed);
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
