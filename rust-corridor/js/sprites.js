(function () {
  'use strict';
  const RC = window.RC = window.RC || {};

  const SIZE = 32;
  const DIRS = ['down', 'left', 'right', 'up'];
  const FRAME_COUNT = 3;
  const sheets = {};
  let ready = false;

  function dirIndex(facing) {
    const a = RC.Utils.normAngle(facing);
    if (a > -Math.PI * 0.25 && a <= Math.PI * 0.25) return 2;  // right
    if (a > Math.PI * 0.25 && a <= Math.PI * 0.75) return 0;   // down
    if (a > -Math.PI * 0.75 && a <= -Math.PI * 0.25) return 3; // up
    return 1; // left
  }

  function createSheet(drawFn) {
    const cols = FRAME_COUNT * 2;
    const rows = 4;
    const c = document.createElement('canvas');
    c.width = SIZE * cols;
    c.height = SIZE * rows;
    const ctx = c.getContext('2d');
    for (let d = 0; d < 4; d++) {
      for (let s = 0; s < 2; s++) {
        for (let f = 0; f < FRAME_COUNT; f++) {
          ctx.save();
          ctx.translate((s * FRAME_COUNT + f) * SIZE, d * SIZE);
          drawFn(ctx, DIRS[d], s === 0 ? 'idle' : 'walk', f);
          ctx.restore();
        }
      }
    }
    return c;
  }

  function drawPlayer(ctx, dir, state, frame) {
    const body = '#4a6a8a', bodyL = '#3a5a7a', head = '#5a8aaa', visor = '#00e5ff', flash = '#ffdd66';
    const walkOff = state === 'walk' ? [[-2, 2], [0, 0], [2, -2]][frame] : [0, (frame === 1 ? -1 : 0)];
    const lo = walkOff[0], ro = walkOff[1] !== undefined ? walkOff[1] : 0;

    ctx.fillStyle = bodyL;
    if (dir === 'down' || dir === 'up') {
      ctx.fillRect(8, 24 + lo, 6, 7);
      ctx.fillRect(18, 24 + ro, 6, 7);
      ctx.fillRect(6, 14, 5, 11);
      ctx.fillRect(21, 14, 5, 11);
      ctx.fillStyle = body;
      ctx.fillRect(9, 12, 14, 13);
      ctx.fillStyle = head;
      ctx.beginPath(); ctx.arc(16, 9, 6, 0, Math.PI * 2); ctx.fill();
      if (dir === 'down') {
        ctx.fillStyle = visor;
        ctx.fillRect(11, 7, 10, 3);
        ctx.fillStyle = '#003344';
        ctx.fillRect(12, 8, 3, 1);
        ctx.fillRect(17, 8, 3, 1);
      } else {
        ctx.fillStyle = '#3a5a6a';
        ctx.fillRect(12, 5, 8, 4);
      }
      ctx.fillStyle = flash;
      ctx.fillRect(dir === 'down' ? 23 : 22, 15, 4, 3);
    } else {
      const flip = dir === 'left';
      ctx.save();
      if (flip) { ctx.translate(SIZE, 0); ctx.scale(-1, 1); }
      ctx.fillStyle = bodyL;
      ctx.fillRect(12, 24 + lo, 5, 7);
      ctx.fillRect(18, 24 + ro, 5, 7);
      ctx.fillRect(20, 14, 5, 10);
      ctx.fillStyle = body;
      ctx.fillRect(10, 12, 12, 13);
      ctx.fillStyle = head;
      ctx.beginPath(); ctx.arc(16, 9, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = visor;
      ctx.fillRect(18, 7, 5, 3);
      ctx.fillStyle = flash;
      ctx.fillRect(23, 14, 4, 3);
      ctx.restore();
    }
  }

  function drawStalker(ctx, dir, state, frame) {
    const body = '#6a3322', bodyD = '#4a2218', eye = '#ff3322';
    const walkOff = state === 'walk' ? [[-3, 2], [0, 0], [2, -3]][frame] : [0, (frame === 1 ? -1 : 0)];
    const lo = walkOff[0], ro = walkOff[1] !== undefined ? walkOff[1] : 0;

    if (dir === 'down' || dir === 'up') {
      ctx.fillStyle = bodyD;
      ctx.fillRect(7, 23 + lo, 7, 8);
      ctx.fillRect(18, 23 + ro, 7, 8);
      ctx.fillStyle = body;
      ctx.fillRect(6, 10, 20, 15);
      ctx.fillRect(3, 13, 5, 9);
      ctx.fillRect(24, 13, 5, 9);
      ctx.fillStyle = bodyD;
      ctx.beginPath();
      ctx.moveTo(16, 2); ctx.lineTo(8, 11); ctx.lineTo(24, 11); ctx.closePath();
      ctx.fill();
      if (dir === 'down') {
        ctx.fillStyle = eye;
        ctx.shadowColor = eye; ctx.shadowBlur = 6;
        ctx.fillRect(10, 6, 4, 2);
        ctx.fillRect(18, 6, 4, 2);
        ctx.shadowBlur = 0;
      }
    } else {
      const flip = dir === 'left';
      ctx.save();
      if (flip) { ctx.translate(SIZE, 0); ctx.scale(-1, 1); }
      ctx.fillStyle = bodyD;
      ctx.fillRect(11, 23 + lo, 6, 8);
      ctx.fillRect(18, 23 + ro, 6, 8);
      ctx.fillStyle = body;
      ctx.fillRect(8, 10, 17, 15);
      ctx.fillRect(22, 14, 6, 7);
      ctx.fillStyle = bodyD;
      ctx.beginPath();
      ctx.moveTo(16, 2); ctx.lineTo(8, 11); ctx.lineTo(24, 11); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = eye;
      ctx.shadowColor = eye; ctx.shadowBlur = 6;
      ctx.fillRect(20, 6, 4, 2);
      ctx.shadowBlur = 0;
      ctx.restore();
    }
  }

  function drawListener(ctx, dir, state, frame) {
    const body = '#4a3060', bodyL = '#382248', sensor = '#cc88ff';
    const sway = state === 'idle' ? Math.sin(frame * 2.1) * 1 : 0;
    const walkOff = state === 'walk' ? [[-2, 1], [0, 0], [1, -2]][frame] : [0, 0];

    if (dir === 'down' || dir === 'up') {
      ctx.fillStyle = bodyL;
      ctx.fillRect(11, 24 + walkOff[0], 4, 8);
      ctx.fillRect(17, 24 + walkOff[1], 4, 8);
      ctx.fillRect(4, 16, 3, 10);
      ctx.fillRect(25, 16, 3, 10);
      ctx.fillStyle = body;
      ctx.fillRect(10, 12, 12, 14);
      ctx.fillStyle = bodyL;
      ctx.beginPath(); ctx.arc(16, 8, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = sensor;
      ctx.shadowColor = sensor; ctx.shadowBlur = 8;
      ctx.fillRect(14 + sway, 0, 4, 6);
      ctx.shadowBlur = 0;
      if (dir === 'down') {
        ctx.fillStyle = sensor;
        ctx.globalAlpha = 0.7;
        ctx.fillRect(13, 7, 2, 2);
        ctx.fillRect(17, 7, 2, 2);
        ctx.globalAlpha = 1;
      }
    } else {
      const flip = dir === 'left';
      ctx.save();
      if (flip) { ctx.translate(SIZE, 0); ctx.scale(-1, 1); }
      ctx.fillStyle = bodyL;
      ctx.fillRect(13, 24 + walkOff[0], 4, 8);
      ctx.fillRect(18, 24 + walkOff[1], 4, 8);
      ctx.fillRect(22, 16, 3, 9);
      ctx.fillStyle = body;
      ctx.fillRect(11, 12, 11, 14);
      ctx.fillStyle = bodyL;
      ctx.beginPath(); ctx.arc(16, 8, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = sensor;
      ctx.shadowColor = sensor; ctx.shadowBlur = 8;
      ctx.fillRect(14, 0, 4, 6);
      ctx.shadowBlur = 0;
      ctx.restore();
    }
  }

  function drawMoth(ctx, dir, state, frame) {
    const body = '#2a6a44', glow = '#66ffaa', wing = '#1a5a34';
    const bob = Math.sin(frame * 2.1) * 2;
    const wingSpread = state === 'walk' ? 4 + frame * 2 : 2 + Math.sin(frame) * 2;

    ctx.fillStyle = glow;
    ctx.globalAlpha = 0.15;
    ctx.shadowColor = glow; ctx.shadowBlur = 15;
    ctx.beginPath(); ctx.arc(16, 16 + bob, 14, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;

    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.ellipse(16 - 8 - wingSpread, 14 + bob, 6 + wingSpread, 8, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(16 + 8 + wingSpread, 14 + bob, 6 + wingSpread, 8, 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(16, 16 + bob, 6, 8, 0, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = glow;
    ctx.shadowColor = glow; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.arc(16, 14 + bob, 3, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = glow;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const ox = (i - 1) * 3;
      ctx.beginPath();
      ctx.moveTo(16 + ox, 24 + bob);
      ctx.lineTo(16 + ox + Math.sin(frame + i) * 2, 30 + bob);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawLurker(ctx, dir, state, frame) {
    const body = '#3a3a50', bodyD = '#2a2a3a', eye = '#ffffff';
    const crouch = state === 'idle' ? 4 : 0;
    const walkOff = state === 'walk' ? [[-3, 2], [0, 0], [2, -3]][frame] : [0, 0];
    ctx.fillStyle = bodyD;
    ctx.fillRect(8, 20 + crouch + walkOff[0], 6, 8 - crouch);
    ctx.fillRect(18, 20 + crouch + walkOff[1], 6, 8 - crouch);
    ctx.fillStyle = body;
    ctx.fillRect(7, 10 + crouch, 18, 12 - crouch);
    ctx.fillStyle = bodyD;
    ctx.beginPath(); ctx.arc(16, 8 + crouch, 6, 0, Math.PI * 2); ctx.fill();
    if (dir === 'down' || dir === 'up') {
      ctx.fillStyle = eye; ctx.shadowColor = eye; ctx.shadowBlur = 4;
      ctx.fillRect(12, 6 + crouch, 3, 2); ctx.fillRect(17, 6 + crouch, 3, 2);
      ctx.shadowBlur = 0;
    }
  }

  function drawWarden(ctx, dir, state, frame) {
    const body = '#5a2222', bodyD = '#3a1414', eye = '#ff4444';
    const walkOff = state === 'walk' ? [[-2, 1], [0, 0], [1, -2]][frame] : [0, (frame === 1 ? -1 : 0)];
    ctx.fillStyle = bodyD;
    ctx.fillRect(6, 24 + walkOff[0], 8, 8);
    ctx.fillRect(18, 24 + walkOff[1], 8, 8);
    ctx.fillStyle = body;
    ctx.fillRect(4, 8, 24, 18);
    ctx.fillRect(2, 12, 4, 10); ctx.fillRect(26, 12, 4, 10);
    ctx.fillStyle = bodyD;
    ctx.fillRect(6, 4, 20, 8);
    if (dir === 'down' || dir === 'up') {
      ctx.fillStyle = eye; ctx.shadowColor = eye; ctx.shadowBlur = 6;
      ctx.fillRect(10, 6, 4, 3); ctx.fillRect(18, 6, 4, 3);
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = '#3a1a1a';
    ctx.fillRect(10, 2, 12, 3);
  }

  function init() {
    try {
      sheets.player = createSheet(drawPlayer);
      sheets.stalker = createSheet(drawStalker);
      sheets.listener = createSheet(drawListener);
      sheets.moth = createSheet(drawMoth);
      sheets.lurker = createSheet(drawLurker);
      sheets.warden = createSheet(drawWarden);
      ready = true;
    } catch (e) {
      ready = false;
    }
  }

  function drawSprite(ctx, type, x, y, facing, moving, time) {
    if (!ready || !sheets[type]) return false;
    const di = dirIndex(facing);
    const animFrame = (time * 6 | 0) % FRAME_COUNT;
    const stateOffset = moving ? FRAME_COUNT : 0;
    const sx = (stateOffset + animFrame) * SIZE;
    const sy = di * SIZE;
    ctx.drawImage(sheets[type], sx, sy, SIZE, SIZE, x - SIZE / 2, y - SIZE / 2, SIZE, SIZE);
    return true;
  }

  RC.Sprites = { init: init, draw: drawSprite, get ready() { return ready; } };
})();
