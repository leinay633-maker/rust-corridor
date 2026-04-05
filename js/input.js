(function () {
  'use strict';
  const RC = window.RC;

  const keys = {};
  let mouseX = 0, mouseY = 0, mouseDown = false;
  let canvasRect = { left: 0, top: 0 };

  function onKeyDown(e) {
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
  }
  function onKeyUp(e) { keys[e.code] = false; }
  function onMouseMove(e) {
    mouseX = e.clientX - canvasRect.left;
    mouseY = e.clientY - canvasRect.top;
  }
  function onMouseDown() { mouseDown = true; }
  function onMouseUp() { mouseDown = false; }

  const Input = {
    init(canvas) {
      canvasRect = canvas.getBoundingClientRect();
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      canvas.addEventListener('mousemove', onMouseMove);
      canvas.addEventListener('mousedown', onMouseDown);
      window.addEventListener('mouseup', onMouseUp);
      window.addEventListener('resize', () => { canvasRect = canvas.getBoundingClientRect(); });
    },
    updateRect(canvas) { canvasRect = canvas.getBoundingClientRect(); },
    key(code) { return !!keys[code]; },
    get mouseX() { return mouseX; },
    get mouseY() { return mouseY; },
    get mouseDown() { return mouseDown; },

    getMoveDir() {
      let dx = 0, dy = 0;
      if (keys['KeyA'] || keys['ArrowLeft']) dx -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) dx += 1;
      if (keys['KeyW'] || keys['ArrowUp']) dy -= 1;
      if (keys['KeyS'] || keys['ArrowDown']) dy += 1;
      if (dx !== 0 && dy !== 0) { dx *= 0.707; dy *= 0.707; }
      return { x: dx, y: dy };
    },
    wantSprint() { return keys['ShiftLeft'] || keys['ShiftRight']; },
    wantFlashlight() { return keys['KeyF'] || keys['Space']; },
    wantInteract() { return keys['KeyE']; },
    wantPause() { return keys['Escape']; },

    consumeKey(code) {
      if (keys[code]) { keys[code] = false; return true; }
      return false;
    },
    clearAll() {
      Object.keys(keys).forEach(k => keys[k] = false);
      mouseDown = false;
    }
  };

  RC.Input = Input;
})();
