(function () {
  'use strict';
  const RC = window.RC;

  let mainCanvas, mainCtx, lightCanvas, lightCtx;
  let screenW, screenH, noiseData = null, camX = 0, camY = 0;

  function init(canvas) {
    mainCanvas = canvas; mainCtx = canvas.getContext('2d');
    resize();
    lightCanvas = RC.Utils.createCanvas(screenW, screenH);
    lightCtx = lightCanvas.getContext('2d');
    genNoise();
    RC.Sprites.init();
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const ct = mainCanvas.parentElement;
    screenW = ct.clientWidth; screenH = ct.clientHeight;
    mainCanvas.width = screenW * dpr; mainCanvas.height = screenH * dpr;
    mainCanvas.style.width = screenW + 'px'; mainCanvas.style.height = screenH + 'px';
    mainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (lightCanvas) { lightCanvas.width = screenW; lightCanvas.height = screenH; }
    if (RC.game) { RC.game.screenW = screenW; RC.game.screenH = screenH; }
    return { w: screenW, h: screenH };
  }

  function genNoise() {
    const c = RC.Utils.createCanvas(128, 128), ctx = c.getContext('2d');
    const id = ctx.createImageData(128, 128);
    for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    ctx.putImageData(id, 0, 0); noiseData = c;
  }

  function updateCamera(px, py) {
    const ts = RC.CFG.TILE_SIZE;
    const tx = RC.Utils.clamp(px - screenW / 2, 0, Math.max(0, RC.CFG.MAP_W * ts - screenW));
    const ty = RC.Utils.clamp(py - screenH / 2, 0, Math.max(0, RC.CFG.MAP_H * ts - screenH));
    camX = RC.Utils.lerp(camX, tx, RC.CFG.CAMERA_LERP);
    camY = RC.Utils.lerp(camY, ty, RC.CFG.CAMERA_LERP);
  }

  // ===== NEON GLOW HELPER =====
  function neonLine(ctx, x1, y1, x2, y2, color, blur, width) {
    ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = blur || 6;
    ctx.strokeStyle = color; ctx.lineWidth = width || 1;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
  }
  function neonRect(ctx, x, y, w, h, color, blur) {
    ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = blur || 6;
    ctx.strokeStyle = color; ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h); ctx.restore();
  }

  // ===== TILE RENDERING (3-LAYER) =====
  function renderTile(ctx, mapData, tx, ty, ts, time) {
    const tile = mapData.grid[ty][tx], C = RC.CFG.COLORS, TILE = RC.CFG.TILE;
    const sx = tx * ts - camX, sy = ty * ts - camY;
    const hash = (tx * 7 + ty * 13) & 0xFF;

    switch (tile) {
      case TILE.WALL: {
        ctx.fillStyle = C.WALL; ctx.fillRect(sx, sy, ts, ts);
        ctx.fillStyle = C.WALL_MID; ctx.fillRect(sx, sy, ts, ts - 4);
        ctx.fillStyle = C.WALL_EDGE; ctx.fillRect(sx, sy + ts - 4, ts, 4);
        ctx.fillStyle = C.WALL_TOP; ctx.fillRect(sx + 1, sy + 1, ts - 2, 3);
        if (hash % 5 === 0) { ctx.fillStyle = 'rgba(20,28,20,0.25)'; ctx.fillRect(sx + 3, sy + 5, ts - 6, ts - 10); }
        if (hash % 7 === 0) { ctx.fillStyle = 'rgba(10,14,10,0.3)'; ctx.fillRect(sx + 2, sy + ts - 8, 4, 3); }
        if (ty % 4 === 0 && tx % 3 === 0) neonLine(ctx, sx + 2, sy + 2, sx + ts - 2, sy + 2, C.WALL_NEON, 5, 0.5);
        if (hash % 11 === 0) {
          ctx.fillStyle = Math.sin(time * 3 + hash) > 0.5 ? C.NEON_RED : '#330808';
          ctx.fillRect(sx + ts / 2 - 1, sy + 6, 3, 3);
        }
        break;
      }
      case TILE.FLOOR: {
        ctx.fillStyle = C.FLOOR; ctx.fillRect(sx, sy, ts, ts);
        ctx.strokeStyle = C.FLOOR_LINE; ctx.lineWidth = 0.3; ctx.strokeRect(sx + 0.5, sy + 0.5, ts - 1, ts - 1);
        if (hash % 8 === 0) { ctx.fillStyle = C.FLOOR_STAIN; ctx.beginPath(); ctx.arc(sx + (hash % ts), sy + ((hash * 3) % ts), 3 + hash % 3, 0, Math.PI * 2); ctx.fill(); }
        if (hash % 12 === 0) { ctx.strokeStyle = 'rgba(30,40,30,0.2)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(sx + hash % 10, sy + 10); ctx.lineTo(sx + 20, sy + hash % 20); ctx.stroke(); }
        break;
      }
      case TILE.CORRIDOR: {
        ctx.fillStyle = C.CORRIDOR; ctx.fillRect(sx, sy, ts, ts);
        ctx.strokeStyle = C.FLOOR_LINE; ctx.lineWidth = 0.2; ctx.strokeRect(sx + 0.5, sy + 0.5, ts - 1, ts - 1);
        if (tx % 2 === 0) { ctx.fillStyle = C.CORRIDOR_STRIP; ctx.fillRect(sx + 14, sy, 4, ts); }
        if (ty % 6 === 0 && tx % 8 === 0) {
          ctx.fillStyle = C.CORRIDOR_LIGHT;
          ctx.globalAlpha = 0.06 + Math.sin(time * 2 + hash) * 0.02; ctx.fillRect(sx, sy, ts, ts); ctx.globalAlpha = 1;
          neonLine(ctx, sx + ts / 2 - 3, sy + 1, sx + ts / 2 + 3, sy + 1, C.NEON_AMBER, 4, 0.8);
        }
        break;
      }
      case TILE.DOOR: case TILE.DOOR_LOCKED: case TILE.DOOR_OPEN: {
        ctx.fillStyle = C.CORRIDOR; ctx.fillRect(sx, sy, ts, ts);
        ctx.strokeStyle = C.FLOOR_LINE; ctx.lineWidth = 0.2; ctx.strokeRect(sx + 0.5, sy + 0.5, ts - 1, ts - 1);
        break;
      }
      case TILE.HAZARD_STEAM: {
        ctx.fillStyle = C.STEAM; ctx.fillRect(sx, sy, ts, ts);
        neonLine(ctx, sx + 2, sy + ts - 1, sx + ts - 2, sy + ts - 1, '#2a6a4a', 3, 0.5);
        ctx.strokeStyle = '#1a4a3a'; ctx.lineWidth = 0.5; ctx.setLineDash([2, 3]); ctx.strokeRect(sx + 1, sy + 1, ts - 2, ts - 2); ctx.setLineDash([]);
        break;
      }
      case TILE.HAZARD_ELECTRIC: {
        ctx.fillStyle = C.ELECTRIC; ctx.fillRect(sx, sy, ts, ts);
        neonLine(ctx, sx + 2, sy + ts - 1, sx + ts - 2, sy + ts - 1, '#4a4aff', 3, 0.5);
        if (Math.sin(time * 8 + hash) > 0.7) { neonLine(ctx, sx + 8, sy + 8, sx + 24, sy + 24, '#6688ff', 4, 1); }
        break;
      }
      case TILE.ENTRANCE: {
        ctx.fillStyle = C.FLOOR; ctx.fillRect(sx, sy, ts, ts);
        ctx.strokeStyle = C.FLOOR_LINE; ctx.lineWidth = 0.4; ctx.strokeRect(sx + 0.5, sy + 0.5, ts - 1, ts - 1);
        if ((tx + ty) % 4 === 0) neonLine(ctx, sx + ts / 2, sy, sx + ts / 2, sy + ts, 'rgba(0,229,255,0.03)', 2, 0.3);
        break;
      }
      case TILE.EXIT: {
        ctx.fillStyle = C.EXIT_FLOOR; ctx.fillRect(sx, sy, ts, ts);
        const ePow = mapData.generatorPowered;
        const ePulse = 0.5 + Math.sin(time * 2.5) * 0.3;
        ctx.save();
        ctx.shadowColor = ePow ? C.NEON_GREEN : '#206040'; ctx.shadowBlur = ePow ? 22 * ePulse : 8;
        ctx.fillStyle = ePow ? 'rgba(57,255,20,0.15)' : 'rgba(40,140,60,0.06)';
        ctx.beginPath(); ctx.arc(sx + ts / 2, sy + ts / 2, ts * 1.3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = C.EXIT_GLOW; ctx.globalAlpha = ePulse * 0.6; ctx.fillRect(sx - 4, sy - 4, ts + 8, ts + 8); ctx.globalAlpha = 1;
        neonRect(ctx, sx + 2, sy + 2, ts - 4, ts - 4, ePow ? C.NEON_GREEN : '#308050', ePow ? 14 : 6);
        ctx.fillStyle = ePow ? C.NEON_GREEN : '#408060';
        ctx.font = 'bold 10px ' + RC.CFG.FONT; ctx.textAlign = 'center';
        ctx.fillText('EXIT', sx + ts / 2, sy + ts / 2 + 4);
        if (ePow) {
          ctx.strokeStyle = C.NEON_GREEN; ctx.lineWidth = 1.5; ctx.globalAlpha = ePulse * 0.5;
          ctx.beginPath(); ctx.arc(sx + ts / 2, sy + ts / 2, ts + Math.sin(time * 3) * 6, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        break;
      }
      case TILE.SAFE_FLOOR: {
        ctx.fillStyle = C.SAFE_FLOOR; ctx.fillRect(sx, sy, ts, ts);
        ctx.fillStyle = C.SAFE_GLOW; ctx.fillRect(sx, sy, ts, ts);
        break;
      }
      case TILE.TERMINAL: {
        ctx.fillStyle = C.TERM_FLOOR; ctx.fillRect(sx, sy, ts, ts);
        const gp = mapData.generatorPowered;
        const tPulse = 0.6 + Math.sin(time * 3) * 0.3;
        ctx.save();
        ctx.shadowColor = gp ? C.NEON_GREEN : '#40cc60'; ctx.shadowBlur = 18 * tPulse;
        ctx.fillStyle = gp ? 'rgba(57,255,20,0.12)' : 'rgba(40,200,60,0.08)';
        ctx.beginPath(); ctx.arc(sx + ts / 2, sy + ts / 2, ts * 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = gp ? '#1a4a22' : '#0c2a14'; ctx.fillRect(sx + 4, sy + 2, ts - 8, ts - 4);
        neonRect(ctx, sx + 3, sy + 1, ts - 6, ts - 2, gp ? C.NEON_GREEN : '#30aa50', gp ? 12 : 8);
        ctx.fillStyle = gp ? '#0a1a0a' : '#061008'; ctx.fillRect(sx + 6, sy + 4, ts - 12, ts - 8);
        ctx.fillStyle = gp ? C.NEON_GREEN : '#50cc70';
        ctx.font = 'bold 9px ' + RC.CFG.FONT; ctx.textAlign = 'center';
        ctx.fillText(gp ? 'ON' : 'PWR', sx + ts / 2, sy + ts / 2 + 3);
        if (!gp) {
          ctx.strokeStyle = '#40cc60'; ctx.lineWidth = 1; ctx.globalAlpha = tPulse * 0.6;
          ctx.beginPath(); ctx.arc(sx + ts / 2, sy + ts / 2, ts * 0.8 + Math.sin(time * 2) * 4, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        break;
      }
    }
  }

  function renderHazardFx(ctx, hazards, time) {
    hazards.forEach(h => {
      const phase = (time + h.timer) % h.period;
      h.active = phase < 0.8;
      if (!h.active) return;
      const sx = h.x * RC.CFG.TILE_SIZE - camX, sy = h.y * RC.CFG.TILE_SIZE - camY, ts = RC.CFG.TILE_SIZE;
      if (h.type === RC.CFG.TILE.HAZARD_STEAM) {
        ctx.fillStyle = 'rgba(60,180,100,0.18)';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath(); ctx.arc(sx + ts / 2 + Math.sin(time * 3 + i * 2) * 6, sy + ts / 2 - Math.abs(Math.sin(time * 4 + i)) * 12 - i * 4, 4 + i * 2, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        ctx.save(); ctx.shadowColor = '#6688ff'; ctx.shadowBlur = 4;
        ctx.strokeStyle = 'rgba(100,140,255,0.7)'; ctx.lineWidth = 1.5;
        for (let i = 0; i < 2; i++) {
          const x1 = sx + Math.random() * ts, y1 = sy + Math.random() * ts;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + (Math.random() - 0.5) * 18, y1 + (Math.random() - 0.5) * 18); ctx.stroke();
        }
        ctx.restore();
      }
    });
  }

  function renderItems(ctx, items, time) {
    items.forEach(item => {
      if (item.collected) return;
      const cfg = RC.CFG.ITEMS[item.type], sx = item.x - camX, sy = item.y - camY;
      const bob = Math.sin(time * 3 + item.x) * 2;
      ctx.save(); ctx.shadowColor = cfg.glow; ctx.shadowBlur = 10;
      ctx.fillStyle = cfg.glow;
      switch (item.type) {
        case 'BATTERY': ctx.fillRect(sx - 4, sy - 5 + bob, 8, 10); ctx.fillRect(sx - 2, sy - 7 + bob, 4, 3); break;
        case 'MEDKIT': ctx.fillRect(sx - 5, sy - 2 + bob, 10, 4); ctx.fillRect(sx - 2, sy - 5 + bob, 4, 10); break;
        case 'POWERCELL':
          ctx.beginPath(); ctx.arc(sx, sy + bob, cfg.radius, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.5 + Math.sin(time * 5) * 0.2;
          ctx.beginPath(); ctx.arc(sx, sy + bob, 3, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; break;
        case 'KEYCARD': ctx.fillRect(sx - 6, sy - 4 + bob, 12, 8); ctx.fillStyle = '#fff5'; ctx.fillRect(sx - 4, sy - 2 + bob, 3, 4); break;
      }
      ctx.restore();
    });
  }

  function renderChests(ctx, chests, time) {
    if (!chests) return;
    chests.forEach(ch => {
      const sx = ch.x - camX, sy = ch.y - camY;
      if (ch.opened) {
        ctx.fillStyle = RC.CFG.COLORS.CHEST_OPEN; ctx.fillRect(sx - 8, sy - 5, 16, 10);
        ctx.strokeStyle = '#3a3020'; ctx.lineWidth = 1; ctx.strokeRect(sx - 8, sy - 5, 16, 10);
      } else {
        const pulse = 0.7 + Math.sin(time * 2.5 + ch.x) * 0.3;
        ctx.save(); ctx.shadowColor = RC.CFG.COLORS.CHEST; ctx.shadowBlur = 12 * pulse;
        ctx.fillStyle = RC.CFG.COLORS.CHEST; ctx.fillRect(sx - 8, sy - 6, 16, 12);
        ctx.fillStyle = '#aa8800'; ctx.fillRect(sx - 2, sy - 3, 4, 6);
        ctx.restore();
        neonRect(ctx, sx - 9, sy - 7, 18, 14, RC.CFG.COLORS.NEON_YELLOW, 6 * pulse);
      }
    });
  }

  function renderBonfires(ctx, bonfires, time) {
    if (!bonfires) return;
    bonfires.forEach(bf => {
      const sx = bf.x - camX, sy = bf.y - camY;
      ctx.fillStyle = '#4a3420'; ctx.fillRect(sx - 7, sy + 4, 14, 5);
      ctx.fillStyle = '#3a2210'; ctx.fillRect(sx - 9, sy + 7, 18, 4);
      if (bf.lit) {
        const flicker = 0.7 + Math.sin(time * 8) * 0.15 + Math.sin(time * 13) * 0.1;
        ctx.save();
        ctx.fillStyle = 'rgba(255,120,20,0.10)'; ctx.shadowColor = '#ff6600'; ctx.shadowBlur = 40 * flicker;
        ctx.beginPath(); ctx.arc(sx, sy, 30, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 25 * flicker;
        ctx.fillStyle = '#ff7700'; ctx.globalAlpha = flicker;
        ctx.beginPath(); ctx.moveTo(sx, sy - 18); ctx.lineTo(sx - 8, sy + 4); ctx.lineTo(sx + 8, sy + 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffaa33'; ctx.globalAlpha = flicker * 0.85;
        ctx.beginPath(); ctx.moveTo(sx, sy - 12); ctx.lineTo(sx - 5, sy + 2); ctx.lineTo(sx + 5, sy + 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffdd66'; ctx.globalAlpha = flicker * 0.6;
        ctx.beginPath(); ctx.moveTo(sx, sy - 7); ctx.lineTo(sx - 3, sy + 1); ctx.lineTo(sx + 3, sy + 1); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1; ctx.restore();
      } else {
        ctx.fillStyle = '#2a1810'; ctx.fillRect(sx - 3, sy - 2, 6, 6);
        ctx.fillStyle = '#4a3020'; ctx.fillRect(sx - 1, sy, 2, 3);
      }
    });
  }

  function renderDrops(ctx, drops, time) {
    if (!drops) return;
    drops.forEach(dr => {
      const sx = dr.x - camX, sy = dr.y - camY;
      const life = dr.lifetime / RC.CFG.DROP_LIFETIME;
      const pulse = 0.5 + Math.sin(time * 4 + dr.x) * 0.3;
      ctx.save();
      ctx.shadowColor = RC.Buffs.DEFS[dr.buffId].color; ctx.shadowBlur = 14 * pulse;
      ctx.fillStyle = RC.Buffs.DEFS[dr.buffId].color; ctx.globalAlpha = life * pulse;
      ctx.beginPath(); ctx.arc(sx, sy, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.globalAlpha = life * 0.4;
      ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.restore();
    });
  }

  function renderEnemies(ctx, enemies, player, mapData, time) {
    enemies.forEach(e => {
      const sx = e.x - camX, sy = e.y - camY;
      const isChase = RC.Enemies.isChasing(e);
      const moving = e.state === RC.Enemies.STATES.PATROL || e.state === RC.Enemies.STATES.CHASE || e.state === RC.Enemies.STATES.RETURN || e.state === RC.Enemies.STATES.WANDER;

      if (e.frozen) {
        ctx.save(); ctx.globalAlpha = 0.3;
        ctx.fillStyle = RC.CFG.COLORS.NEON_YELLOW; ctx.beginPath(); ctx.arc(sx, sy, e.radius + 6, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1; ctx.restore();
      }

      if (!RC.Sprites.draw(ctx, e.type, sx, sy, e.facing, moving && !e.frozen, time)) {
        drawEnemyFallback(ctx, e, sx, sy, isChase, time);
      }

      if (isChase) {
        ctx.save(); ctx.shadowColor = e.type === 'stalker' ? '#ff4422' : e.type === 'listener' ? '#aa66ff' : '#44ff88';
        ctx.shadowBlur = 8; ctx.strokeStyle = ctx.shadowColor; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(sx, sy, e.radius + 3, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }

      if (e.alertIcon > 0) {
        ctx.save(); ctx.shadowColor = RC.CFG.COLORS.NEON_RED; ctx.shadowBlur = 8;
        ctx.fillStyle = RC.CFG.COLORS.NEON_RED; ctx.globalAlpha = Math.min(1, e.alertIcon);
        ctx.font = 'bold 14px ' + RC.CFG.FONT; ctx.textAlign = 'center'; ctx.fillText('!', sx, sy - e.radius - 10);
        ctx.globalAlpha = 1; ctx.restore();
      }
    });
  }

  function drawEnemyFallback(ctx, e, sx, sy, isChase, time) {
    const C = RC.CFG.COLORS, r = e.radius;
    let color, eyeColor;
    switch (e.type) {
      case 'stalker': color = C.STALKER; eyeColor = C.STALKER_EYE; break;
      case 'listener': color = C.LISTENER; eyeColor = C.LISTENER_EYE; break;
      case 'moth': color = C.MOTH; eyeColor = C.MOTH_EYE; break;
      case 'lurker': color = C.LURKER; eyeColor = C.LURKER_EYE; break;
      case 'warden': color = C.WARDEN; eyeColor = C.WARDEN_EYE; break;
    }
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = isChase ? '#ff4422' : '#ffffff22'; ctx.lineWidth = isChase ? 2 : 1; ctx.stroke();
    const ex = sx + Math.cos(e.facing) * r * 0.5, ey = sy + Math.sin(e.facing) * r * 0.5;
    ctx.fillStyle = eyeColor; ctx.globalAlpha = 0.7 + Math.sin(time * 6) * 0.2;
    ctx.beginPath(); ctx.arc(ex, ey, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  }

  function renderPlayer(ctx, player, time) {
    if (!player.alive) return;
    const sx = player.x - camX, sy = player.y - camY;

    if (RC.Buffs.has(player, 'phaseShell')) {
      ctx.save(); ctx.strokeStyle = RC.CFG.COLORS.NEON_VIOLET; ctx.shadowColor = RC.CFG.COLORS.NEON_VIOLET; ctx.shadowBlur = 12;
      ctx.lineWidth = 1.5; ctx.globalAlpha = 0.5 + Math.sin(time * 6) * 0.2;
      ctx.beginPath(); ctx.arc(sx, sy, player.radius + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1; ctx.restore();
    }
    if (RC.Buffs.has(player, 'overclock')) {
      ctx.save(); ctx.fillStyle = RC.CFG.COLORS.NEON_CYAN; ctx.globalAlpha = 0.15;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath(); ctx.arc(sx - Math.cos(player.facing) * i * 5, sy - Math.sin(player.facing) * i * 5, player.radius - i, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.restore();
    }

    if (player.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255,30,20,0.3)'; ctx.beginPath(); ctx.arc(sx, sy, player.radius + 6, 0, Math.PI * 2); ctx.fill();
    }

    if (!RC.Sprites.draw(ctx, 'player', sx, sy, player.facing, player.moving, time)) {
      const C = RC.CFG.COLORS;
      ctx.fillStyle = C.PLAYER_FILL; ctx.strokeStyle = C.PLAYER_STROKE; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(sx, sy, player.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const fx = sx + Math.cos(player.facing) * (player.radius + 3), fy = sy + Math.sin(player.facing) * (player.radius + 3);
      ctx.fillStyle = player.flashlightOn ? '#ffdd88' : '#556677';
      ctx.beginPath(); ctx.arc(fx, fy, 3, 0, Math.PI * 2); ctx.fill();
    }

    if (player.invulnTimer > 0 && Math.sin(time * 20) > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(sx, sy, player.radius + 4, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function renderLighting(player, mapData, enemies, time) {
    const lc = lightCtx;
    lc.clearRect(0, 0, screenW, screenH);
    lc.fillStyle = RC.CFG.COLORS.DARKNESS; lc.fillRect(0, 0, screenW, screenH);
    lc.globalCompositeOperation = 'destination-out';

    const ts = RC.CFG.TILE_SIZE;
    const stx = Math.max(0, Math.floor(camX / ts) - 1), sty = Math.max(0, Math.floor(camY / ts) - 1);
    const etx = Math.min(RC.CFG.MAP_W, Math.ceil((camX + screenW) / ts) + 1);
    const ety = Math.min(RC.CFG.MAP_H, Math.ceil((camY + screenH) / ts) + 1);

    for (let ty = sty; ty < ety; ty++)
      for (let tx = stx; tx < etx; tx++)
        if (mapData.explored[ty][tx]) {
          lc.fillStyle = RC.CFG.COLORS.EXPLORED_DIM;
          lc.fillRect(tx * ts - camX, ty * ts - camY, ts, ts);
        }

    const safeRooms = mapData.rooms.filter(r => r.type === 'saferoom' || r.type === 'entrance');
    safeRooms.forEach(r => {
      const cx = (r.x + r.w / 2) * ts - camX, cy = (r.y + r.h / 2) * ts - camY;
      const rad = Math.max(r.w, r.h) * ts * 0.65;
      const g = lc.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, 'rgba(255,255,255,0.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      lc.fillStyle = g; lc.beginPath(); lc.arc(cx, cy, rad, 0, Math.PI * 2); lc.fill();
    });

    const genRoom = mapData.generator;
    if (genRoom) {
      const gx = (genRoom.x + genRoom.w / 2) * ts - camX, gy = (genRoom.y + genRoom.h / 2) * ts - camY;
      const grad = lc.createRadialGradient(gx, gy, 0, gx, gy, ts * 4);
      grad.addColorStop(0, 'rgba(255,255,255,0.30)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
      lc.fillStyle = grad; lc.beginPath(); lc.arc(gx, gy, ts * 4, 0, Math.PI * 2); lc.fill();
    }
    const elevRoom = mapData.elevator;
    if (elevRoom) {
      const ex2 = (elevRoom.x + elevRoom.w / 2) * ts - camX, ey2 = (elevRoom.y + elevRoom.h / 2) * ts - camY;
      const er = mapData.generatorPowered ? ts * 5 : ts * 3;
      const grad2 = lc.createRadialGradient(ex2, ey2, 0, ex2, ey2, er);
      grad2.addColorStop(0, 'rgba(255,255,255,' + (mapData.generatorPowered ? '0.40' : '0.15') + ')'); grad2.addColorStop(1, 'rgba(255,255,255,0)');
      lc.fillStyle = grad2; lc.beginPath(); lc.arc(ex2, ey2, er, 0, Math.PI * 2); lc.fill();
    }

    if (mapData.bonfires) mapData.bonfires.forEach(bf => {
      if (!bf.lit) return;
      const bsx = bf.x - camX, bsy = bf.y - camY;
      const g = lc.createRadialGradient(bsx, bsy, 0, bsx, bsy, 120);
      g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      lc.fillStyle = g; lc.beginPath(); lc.arc(bsx, bsy, 120, 0, Math.PI * 2); lc.fill();
    });

    mapData.items.forEach(it => {
      if (it.collected) return;
      const ix = it.x - camX, iy = it.y - camY;
      const g = lc.createRadialGradient(ix, iy, 0, ix, iy, 28);
      g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      lc.fillStyle = g; lc.beginPath(); lc.arc(ix, iy, 28, 0, Math.PI * 2); lc.fill();
    });

    if (mapData.chests) mapData.chests.forEach(ch => {
      if (ch.opened) return;
      const cx = ch.x - camX, cy = ch.y - camY;
      const g = lc.createRadialGradient(cx, cy, 0, cx, cy, 35);
      g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      lc.fillStyle = g; lc.beginPath(); lc.arc(cx, cy, 35, 0, Math.PI * 2); lc.fill();
    });

    if (mapData.elevator && mapData.generatorPowered) {
      const ex = (mapData.elevator.x + mapData.elevator.w / 2) * ts - camX;
      const ey = (mapData.elevator.y + mapData.elevator.h / 2) * ts - camY;
      const g = lc.createRadialGradient(ex, ey, 0, ex, ey, 90);
      g.addColorStop(0, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      lc.fillStyle = g; lc.beginPath(); lc.arc(ex, ey, 90, 0, Math.PI * 2); lc.fill();
    }

    const px = player.x - camX, py = player.y - camY;
    const ambG = lc.createRadialGradient(px, py, 0, px, py, 40);
    ambG.addColorStop(0, 'rgba(255,255,255,0.22)'); ambG.addColorStop(1, 'rgba(255,255,255,0)');
    lc.fillStyle = ambG; lc.beginPath(); lc.arc(px, py, 40, 0, Math.PI * 2); lc.fill();

    if (player.flashlightOn && player.battery > 0) {
      const P = RC.CFG.PLAYER;
      const bm = Math.max(0.4, player.battery / P.MAX_BATTERY);
      const range = RC.Utils.lerp(P.FLASHLIGHT_MIN_RANGE, P.FLASHLIGHT_RANGE, bm);
      const flicker = 1 + (player.battery < 15 ? (Math.random() - 0.5) * 0.12 : 0);
      const r = range * flicker;
      const g = lc.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(255,255,255,0.97)'); g.addColorStop(0.5, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      lc.fillStyle = g;
      lc.beginPath(); lc.moveTo(px, py); lc.arc(px, py, r, player.facing - P.FLASHLIGHT_ANGLE, player.facing + P.FLASHLIGHT_ANGLE); lc.closePath(); lc.fill();
      const wg = lc.createRadialGradient(px, py, 0, px, py, r * 0.4);
      wg.addColorStop(0, 'rgba(255,255,255,0.35)'); wg.addColorStop(1, 'rgba(255,255,255,0)');
      lc.fillStyle = wg; lc.beginPath(); lc.arc(px, py, r * 0.4, 0, Math.PI * 2); lc.fill();
    }

    enemies.forEach(e => {
      if (RC.Enemies.isChasing(e)) {
        const ex = e.x - camX, ey = e.y - camY;
        const g = lc.createRadialGradient(ex, ey, 0, ex, ey, 22);
        g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        lc.fillStyle = g; lc.beginPath(); lc.arc(ex, ey, 22, 0, Math.PI * 2); lc.fill();
      }
    });

    lc.globalCompositeOperation = 'source-over';
    mainCtx.drawImage(lightCanvas, 0, 0);
  }

  function renderVignette(player) {
    if (!RC.CFG.quality.vignette) return;
    const ctx = mainCtx, cx = screenW / 2, cy = screenH / 2;
    const outerR = Math.max(screenW, screenH) * 0.72, innerR = outerR * 0.42;
    const si = player.stress / RC.CFG.PLAYER.MAX_STRESS;
    const g = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + (0.4 + si * 0.35) + ')');
    ctx.fillStyle = g; ctx.fillRect(0, 0, screenW, screenH);
    if (si > 0.5) {
      const g2 = ctx.createRadialGradient(cx, cy, innerR * 0.8, cx, cy, outerR);
      g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(150,10,5,' + ((si - 0.5) * 0.15) + ')');
      ctx.fillStyle = g2; ctx.fillRect(0, 0, screenW, screenH);
    }
    if (player.hitFlash > 0) {
      ctx.fillStyle = 'rgba(200,20,15,' + (player.hitFlash * 0.35) + ')'; ctx.fillRect(0, 0, screenW, screenH);
    }
  }

  function renderNoise(player, time) {
    if (!noiseData) return;
    const a = RC.CFG.quality.noiseAlpha + (player.stress / 100) * 0.025;
    mainCtx.globalAlpha = a;
    const ox = (time * 100) % 128 | 0, oy = (time * 70) % 128 | 0;
    for (let y = -oy; y < screenH; y += 128) for (let x = -ox; x < screenW; x += 128) mainCtx.drawImage(noiseData, x, y);
    mainCtx.globalAlpha = 1;
  }

  function renderHardKeys(ctx, keys, time) {
    if (!keys) return;
    keys.forEach(k => {
      if (k.collected) return;
      const sx = k.x - camX, sy = k.y - camY;
      const bob = Math.sin(time * 4 + k.x * 0.1) * 2;
      const pulse = 0.7 + Math.sin(time * 3 + k.y * 0.1) * 0.3;
      ctx.save();
      ctx.shadowColor = '#ff44aa'; ctx.shadowBlur = 12 * pulse;
      ctx.fillStyle = '#ff44aa';
      ctx.beginPath(); ctx.arc(sx, sy + bob, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffaacc'; ctx.fillRect(sx - 1, sy - 3 + bob, 2, 6);
      ctx.fillRect(sx + 1, sy + bob, 3, 2);
      ctx.fillRect(sx + 1, sy + 3 + bob, 3, 2);
      ctx.restore();
    });
  }

  function renderFrame(gs, dt) {
    const player = gs.player, mapData = gs.mapData, enemies = gs.enemies, C = RC.CFG, ts = C.TILE_SIZE, ctx = mainCtx;
    updateCamera(player.x, player.y);

    let shX = 0, shY = 0;
    if (gs.screenShake > 0 && C.quality.screenShake) {
      shX = (Math.random() - 0.5) * gs.screenShake * 6; shY = (Math.random() - 0.5) * gs.screenShake * 6;
      gs.screenShake = Math.max(0, gs.screenShake - dt);
    }
    if (player.stress > 70) { const si = (player.stress - 70) / 30; shX += (Math.random() - 0.5) * si * 3; shY += (Math.random() - 0.5) * si * 3; }

    ctx.save(); ctx.translate(shX, shY);
    ctx.fillStyle = C.COLORS.BG; ctx.fillRect(-5, -5, screenW + 10, screenH + 10);

    const stx = Math.max(0, Math.floor(camX / ts) - 1), sty = Math.max(0, Math.floor(camY / ts) - 1);
    const etx = Math.min(C.MAP_W, Math.ceil((camX + screenW) / ts) + 1);
    const ety = Math.min(C.MAP_H, Math.ceil((camY + screenH) / ts) + 1);
    for (let ty = sty; ty < ety; ty++) for (let tx = stx; tx < etx; tx++) renderTile(ctx, mapData, tx, ty, ts, gs.time);

    renderHazardFx(ctx, mapData.hazards, gs.time);
    renderBonfires(ctx, mapData.bonfires, gs.time);
    renderChests(ctx, mapData.chests, gs.time);
    renderItems(ctx, mapData.items, gs.time);
    renderHardKeys(ctx, mapData.hardKeys, gs.time);
    renderDrops(ctx, mapData.liveDrops, gs.time);
    renderEnemies(ctx, enemies, player, mapData, gs.time);
    renderPlayer(ctx, player, gs.time);
    ctx.restore();

    renderLighting(player, mapData, enemies, gs.time);
    renderVignette(player);
    renderNoise(player, gs.time);

    RC.Minimap.render(mainCtx, mapData, player, screenW);
  }

  RC.Renderer = {
    init, resize, renderFrame, updateCamera,
    get camX() { return camX; }, get camY() { return camY; },
    get screenW() { return screenW; }, get screenH() { return screenH; },
    resetCamera(x, y) { camX = x - screenW / 2; camY = y - screenH / 2; }
  };
})();
