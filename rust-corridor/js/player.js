(function () {
  'use strict';
  const RC = window.RC;

  function createPlayer(sx, sy) {
    const P = RC.CFG.PLAYER;
    return {
      x: sx, y: sy, vx: 0, vy: 0, facing: 0, radius: P.RADIUS,
      health: P.MAX_HEALTH, battery: P.MAX_BATTERY, stress: 0,
      stamina: P.MAX_STAMINA, maxStamina: P.MAX_STAMINA, exhausted: false, staminaRegenDelay: 0,
      flashlightOn: false, sprinting: false, moving: false,
      noiseLevel: 0, invulnTimer: 0, hitFlash: 0,
      powercells: 0, hasKeycard: false, hardkeys: 0,
      interactCooldown: 0, flashlightCooldown: 0,
      footstepTimer: 0, heartbeatTimer: 0,
      alive: true, activeBuffs: []
    };
  }

  function updatePlayer(p, dt, mapData) {
    if (!p.alive) return;
    const C = RC.CFG, P = C.PLAYER, Input = RC.Input;
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.interactCooldown = Math.max(0, p.interactCooldown - dt);
    p.flashlightCooldown = Math.max(0, p.flashlightCooldown - dt);

    if ((Input.consumeKey('KeyF') || Input.consumeKey('Space')) && p.flashlightCooldown <= 0) {
      p.flashlightOn = !p.flashlightOn; p.flashlightCooldown = 0.2;
      RC.Audio[p.flashlightOn ? 'flashlightOn' : 'flashlightOff']();
    }
    if (p.flashlightOn && p.battery <= 0) { p.flashlightOn = false; RC.Audio.flashlightOff(); }

    const move = Input.getMoveDir();
    const wantSprint = Input.wantSprint() && (move.x !== 0 || move.y !== 0);

    if (p.exhausted) {
      if (p.stamina >= P.STAMINA_RESUME_THRESHOLD) p.exhausted = false;
      p.sprinting = false;
    } else {
      p.sprinting = wantSprint && p.stamina > 0;
    }
    p.moving = move.x !== 0 || move.y !== 0;

    if (p.sprinting) {
      p.stamina = Math.max(0, p.stamina - P.STAMINA_DRAIN * dt);
      p.staminaRegenDelay = P.STAMINA_REGEN_DELAY;
      if (p.stamina <= 0) { p.exhausted = true; p.sprinting = false; }
    } else {
      p.staminaRegenDelay = Math.max(0, p.staminaRegenDelay - dt);
      if (p.staminaRegenDelay <= 0) p.stamina = Math.min(P.MAX_STAMINA, p.stamina + P.STAMINA_REGEN * dt);
    }

    const buffSpd = RC.Buffs.getSpeedMult(p);
    const speed = (p.sprinting ? P.SPRINT_SPEED : P.SPEED) * buffSpd;
    const nx = p.x + move.x * speed * dt, ny = p.y + move.y * speed * dt;
    if (RC.Utils.canMoveTo(mapData.grid, nx, p.y, p.radius)) p.x = nx;
    if (RC.Utils.canMoveTo(mapData.grid, p.x, ny, p.radius)) p.y = ny;

    p.facing = RC.Utils.angle(0, 0, Input.mouseX - RC.game.screenW / 2, Input.mouseY - RC.game.screenH / 2);
    p.noiseLevel = p.sprinting ? P.SPRINT_NOISE : (p.moving ? 60 : 10);

    if (p.flashlightOn && !RC.Buffs.noBatteryDrain(p)) p.battery = Math.max(0, p.battery - P.BATTERY_DRAIN * dt);
    updateStress(p, dt, mapData);
    updateExplored(p, mapData);
    autoPickup(p, mapData);

    p.footstepTimer -= dt;
    if (p.moving && p.footstepTimer <= 0) { p.footstepTimer = p.sprinting ? 0.22 : 0.38; RC.Audio[p.sprinting ? 'sprint' : 'footstep'](); }
    p.heartbeatTimer -= dt;
    if (p.stress > 55 && p.heartbeatTimer <= 0) { const i = (p.stress - 55) / 45; p.heartbeatTimer = RC.Utils.lerp(1.2, 0.5, i); RC.Audio.heartbeat(i); }
    if (p.health <= 0 || p.stress >= P.MAX_STRESS) p.alive = false;
  }

  function updateStress(p, dt, mapData) {
    const P = RC.CFG.PLAYER, [tx, ty] = RC.Utils.worldToTile(p.x, p.y);
    const room = mapData.findRoomAt(tx, ty), inSafe = room && room.type === 'saferoom';
    if (inSafe) p.stress += P.STRESS_SAFE * dt;
    else if (p.flashlightOn) p.stress += P.STRESS_LIGHT * dt;
    else p.stress += P.STRESS_DARK * dt;
    if (!p.moving && p.stress > 0) p.stress += P.STRESS_IDLE * dt;
    p.stress = RC.Utils.clamp(p.stress, 0, P.MAX_STRESS);
  }

  function updateExplored(p, mapData) {
    const range = p.flashlightOn ? 8 : 3, [ptx, pty] = RC.Utils.worldToTile(p.x, p.y);
    for (let dy = -range; dy <= range; dy++)
      for (let dx = -range; dx <= range; dx++) {
        const tx = ptx + dx, ty = pty + dy;
        if (tx >= 0 && ty >= 0 && tx < RC.CFG.MAP_W && ty < RC.CFG.MAP_H && dx * dx + dy * dy <= range * range)
          mapData.explored[ty][tx] = true;
      }
  }

  const AUTO_RANGE = 28;
  function autoPickup(p, mapData) {
    if (!p.alive) return;
    const C = RC.CFG, t = RC.I18N.t.bind(RC.I18N);
    for (const item of mapData.items) {
      if (item.collected || RC.Utils.dist(p.x, p.y, item.x, item.y) > AUTO_RANGE) continue;
      item.collected = true;
      const cfg = C.ITEMS[item.type];
      switch (item.type) {
        case 'BATTERY': p.battery = Math.min(C.PLAYER.MAX_BATTERY, p.battery + cfg.val); RC.Audio.pickup(); RC.UI.pushMessage(t('msg.bat', cfg.val), 1.5); break;
        case 'MEDKIT': p.health = Math.min(C.PLAYER.MAX_HEALTH, p.health + cfg.val); RC.Audio.pickup(); RC.UI.pushMessage(t('msg.med', cfg.val), 1.5); break;
        case 'POWERCELL': p.powercells++; RC.Audio.pickupKey(); RC.UI.pushMessage(t('msg.cell', p.powercells, C.TARGET_CELLS), 2.5); break;
        case 'KEYCARD': p.hasKeycard = true; RC.Audio.pickupKey(); RC.UI.pushMessage(t('msg.keycard'), 2.5); break;
      }
    }
    if (mapData.hardKeys) for (const hk of mapData.hardKeys) {
      if (hk.collected || RC.Utils.dist(p.x, p.y, hk.x, hk.y) > AUTO_RANGE) continue;
      hk.collected = true; p.hardkeys++;
      RC.Audio.pickupKey();
      RC.UI.pushMessage(t('msg.hardkey', p.hardkeys, RC.CFG.HARD_KEYS_PER_FLOOR), 2.5);
    }
    if (mapData.chests) for (const ch of mapData.chests) {
      if (ch.opened || RC.Utils.dist(p.x, p.y, ch.x, ch.y) > AUTO_RANGE) continue;
      ch.opened = true;
      const bDef = RC.Buffs.DEFS[ch.buffId];
      RC.Buffs.apply(p, ch.buffId, 1, RC.game.enemies);
      RC.Audio.pickupKey();
      RC.UI.pushMessage(t('msg.chestOpen', t('buff.' + ch.buffId), t(bDef.descKey)), 3);
    }
    if (mapData.liveDrops) for (let i = mapData.liveDrops.length - 1; i >= 0; i--) {
      const dr = mapData.liveDrops[i];
      if (RC.Utils.dist(p.x, p.y, dr.x, dr.y) > AUTO_RANGE) continue;
      const bDef = RC.Buffs.DEFS[dr.buffId];
      RC.Buffs.apply(p, dr.buffId, RC.CFG.DROP_DURATION_MULT, RC.game.enemies);
      mapData.liveDrops.splice(i, 1);
      RC.Audio.pickup();
      RC.UI.pushMessage(t('msg.dropPickup', t('buff.' + dr.buffId), t(bDef.descKey)), 2.5);
    }
  }

  function damagePlayer(p, amount, source) {
    if (!p.alive || p.invulnTimer > 0 || RC.Buffs.isInvulnerable(p)) return;
    p.health = Math.max(0, p.health - amount);
    p.invulnTimer = RC.CFG.PLAYER.HIT_INVULN; p.hitFlash = 0.3;
    p.stress = Math.min(p.stress + 10, RC.CFG.PLAYER.MAX_STRESS);
    RC.Audio.hurt(); if (RC.game) RC.game.screenShake = 0.3;
  }

  function handleInteraction(p, mapData) {
    if (!p.alive || p.interactCooldown > 0 || !RC.Input.wantInteract()) return null;
    p.interactCooldown = 0.3;
    const C = RC.CFG, ts = C.TILE_SIZE, TILE = C.TILE, dist = C.PLAYER.INTERACT_DIST;
    const t = RC.I18N.t.bind(RC.I18N);
    const isFinal = (mapData.floorIndex || 0) >= C.TOTAL_FLOORS - 1;

    if (mapData.bonfires) for (const bf of mapData.bonfires) {
      if (RC.Utils.dist(p.x, p.y, bf.x, bf.y) < dist) {
        const wasLit = bf.lit; bf.lit = true; mapData.lastCheckpointId = bf.id;
        p.health = C.PLAYER.MAX_HEALTH; p.battery = C.PLAYER.MAX_BATTERY; p.stress = 0; p.stamina = C.PLAYER.MAX_STAMINA; p.exhausted = false;
        RC.Audio.pickup();
        return { type: 'bonfire', msg: t(wasLit ? 'msg.bonfireRest' : 'msg.bonfireLit') };
      }
    }

    const checkDirs = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [ddx, ddy] of checkDirs) {
      const tx = Math.floor(p.x / ts) + ddx, ty = Math.floor(p.y / ts) + ddy;
      if (tx < 0 || ty < 0 || tx >= C.MAP_W || ty >= C.MAP_H) continue;
      const tile = mapData.grid[ty][tx];
      if (tile === TILE.TERMINAL) {
        const needKeys = mapData.hardMode && p.hardkeys < C.HARD_KEYS_PER_FLOOR;
        if (p.powercells >= C.TARGET_CELLS && !needKeys && !mapData.generatorPowered) {
          mapData.generatorPowered = true; RC.Audio.terminalUse();
          mapData.doors.forEach(d => { if (d.locked) mapData.grid[d.y][d.x] = TILE.DOOR_OPEN; });
          return { type: 'terminal', msg: t('msg.genOnline') };
        }
        if (mapData.generatorPowered) return { type: 'info', msg: t('msg.genAlready') };
        if (needKeys) { RC.Audio.doorLocked(); return { type: 'info', msg: t('msg.needKeys', C.HARD_KEYS_PER_FLOOR, p.hardkeys) }; }
        RC.Audio.doorLocked(); return { type: 'info', msg: t('msg.genNeed', C.TARGET_CELLS, p.powercells) };
      }
      if (tile === TILE.EXIT) {
        if (mapData.generatorPowered) { RC.Audio.success(); return { type: 'exit', msg: t('msg.evacuated') }; }
        return { type: 'info', msg: t('msg.exitOff') };
      }
    }
    return null;
  }

  function getInteractPrompt(p, mapData) {
    if (!p.alive) return null;
    const C = RC.CFG, ts = C.TILE_SIZE, dist = C.PLAYER.INTERACT_DIST, TILE = C.TILE;
    const t = RC.I18N.t.bind(RC.I18N);
    const isFinal = (mapData.floorIndex || 0) >= C.TOTAL_FLOORS - 1;

    if (mapData.bonfires) for (const bf of mapData.bonfires) {
      if (RC.Utils.dist(p.x, p.y, bf.x, bf.y) < dist) return t(bf.lit ? 'interact.bonfireRest' : 'interact.bonfireLight');
    }
    const checkDirs = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [ddx, ddy] of checkDirs) {
      const tx = Math.floor(p.x / ts) + ddx, ty = Math.floor(p.y / ts) + ddy;
      if (tx < 0 || ty < 0 || tx >= C.MAP_W || ty >= C.MAP_H) continue;
      const tile = mapData.grid[ty][tx];
      if (tile === TILE.TERMINAL) {
        if (mapData.generatorPowered) return t('interact.termOnline');
        return p.powercells >= C.TARGET_CELLS ? t('interact.termReady') : t('interact.termNeed');
      }
      if (tile === TILE.EXIT) return mapData.generatorPowered ? t(isFinal ? 'interact.exitReadyFinal' : 'interact.exitReady') : t('interact.exitOff');
    }
    return null;
  }

  RC.Player = { create: createPlayer, update: updatePlayer, damage: damagePlayer, interact: handleInteraction, getPrompt: getInteractPrompt };
})();
