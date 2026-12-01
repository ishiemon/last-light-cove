import { VIEW_WIDTH, VIEW_HEIGHT } from './config.js';

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const pointer = {
    x: VIEW_WIDTH * 0.5,
    y: VIEW_HEIGHT * 0.5,
    clicked: false,
    clickX: 0,
    clickY: 0,
  };
  const keyHistory = [];

  function toLogicalCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: VIEW_WIDTH * 0.5, y: VIEW_HEIGHT * 0.5 };
    return {
      x: ((clientX - rect.left) / rect.width) * VIEW_WIDTH,
      y: ((clientY - rect.top) / rect.height) * VIEW_HEIGHT,
    };
  }

  function onKeyDown(ev) {
    const code = ev.code || ev.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      ev.preventDefault();
    }
    if (!held.has(code)) {
      pressed.add(code);
    }
    held.add(code);
    keyHistory.push(code);
    if (keyHistory.length > 16) keyHistory.shift();
  }

  function onKeyUp(ev) {
    const code = ev.code || ev.key;
    held.delete(code);
  }

  function onPointerMove(ev) {
    const pt = toLogicalCoords(ev.clientX, ev.clientY);
    pointer.x = pt.x;
    pointer.y = pt.y;
  }

  function onPointerDown(ev) {
    const pt = toLogicalCoords(ev.clientX, ev.clientY);
    pointer.x = pt.x;
    pointer.y = pt.y;
    pointer.clicked = true;
    pointer.clickX = pt.x;
    pointer.clickY = pt.y;
  }

  function onBlur() {
    held.clear();
    pressed.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);

  function getMoveVector() {
    let dx = 0;
    let dy = 0;
    if (held.has('KeyA') || held.has('ArrowLeft')) dx -= 1;
    if (held.has('KeyD') || held.has('ArrowRight')) dx += 1;
    if (held.has('KeyW') || held.has('ArrowUp')) dy -= 1;
    if (held.has('KeyS') || held.has('ArrowDown')) dy += 1;
    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }
    return { dx, dy };
  }

  function isSprinting() {
    return held.has('ShiftLeft') || held.has('ShiftRight');
  }

  function consumePressed(code) {
    if (!pressed.has(code)) return false;
    pressed.delete(code);
    return true;
  }

  function consumeClick() {
    if (!pointer.clicked) return null;
    pointer.clicked = false;
    return { x: pointer.clickX, y: pointer.clickY };
  }

  function endFrame() {
    pressed.clear();
    pointer.clicked = false;
  }

  function injectKey(code, isDown = true) {
    if (isDown) {
      if (!held.has(code)) pressed.add(code);
      held.add(code);
    } else {
      held.delete(code);
    }
  }

  function destroy() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
  }

  return {
    held,
    pressed,
    pointer,
    getMoveVector,
    isSprinting,
    consumePressed,
    consumeClick,
    endFrame,
    injectKey,
    destroy,
  };
}
