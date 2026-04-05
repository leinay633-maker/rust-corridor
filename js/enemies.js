(function () {
  'use strict';
  const RC = window.RC;
  const ST = { IDLE: 0, PATROL: 1, ALERT: 2, CHASE: 3, RETURN: 4, WANDER: 5, ATTRACTED: 6, AMBUSH: 7 };

  function create(type, x, y, patrolPath) {
    return {
      type, x, y, radius: RC.CFG.ENEMY.RADIUS,
      state: type === 'stalker' || type === 'warden' ? ST.PATROL : type === 'listener' ? ST.IDLE : type === 'lurker' ? ST.AMBUSH : ST.WANDER,
      facing: Math.random() * Math.PI * 2, speed: 0,
      patrolPath: patrolPath || [], patrolIdx: 0,
      homeX: x, homeY: y, targetX: x, targetY: y,
      alertTimer: 0, loseTimer: 0, attackCd: 0, wanderTimer: 0,
      pathCache: null, pathTimer: 0, visible: false, alertIcon: 0, frozen: false
    };
  }

  function spawn(mapData) {
    const C = RC.CFG, ts = C.TILE_SIZE, enemies = [];
    const lvl = C.LEVELS[mapData.floorIndex || 0] || C.LEVELS[0];
    const valid = mapData.rooms.filter(r => r.type !== 'entrance' && r.type !== 'saferoom' && r.type !== 'elevator');
    RC.Utils.shuffle(valid);
    let ri = 0;
    const types = ['stalker', 'listener', 'moth', 'lurker', 'warden'];
    types.forEach(type => {
      const count = lvl.enemies[type] || 0;
      for (let i = 0; i < count; i++) {
        const room = valid[ri++ % valid.length];
        if (type === 'stalker' || type === 'warden') {
          const path = genPatrol(room);
          const start = path[0] || RC.Utils.tileCenter(room.cx, room.cy);
          enemies.push(create(type, start[0], start[1], path));
        } else {
          const [ex, ey] = RC.Utils.tileCenter(room.x + RC.Utils.randInt(1, room.w - 2), room.y + RC.Utils.randInt(1, room.h - 2));
          enemies.push(create(type, ex, ey));
        }
      }
    });
    return enemies;
  }

  function genPatrol(room) {
    const corners = [[room.x + 1, room.y + 1], [room.x + room.w - 2, room.y + 1], [room.x + room.w - 2, room.y + room.h - 2], [room.x + 1, room.y + room.h - 2]];
    const s = RC.Utils.randInt(0, 3), pts = [];
    for (let i = 0; i < 4; i++) pts.push(RC.Utils.tileCenter(corners[(s + i) % 4][0], corners[(s + i) % 4][1]));
    return pts;
  }

  function update(e, dt, player, mapData) {
    if (e.frozen) return;
    e.attackCd = Math.max(0, e.attackCd - dt);
    e.alertIcon = Math.max(0, e.alertIcon - dt);
    e.pathTimer -= dt;
    switch (e.type) {
      case 'stalker': updStalker(e, dt, player, mapData); break;
      case 'listener': updListener(e, dt, player, mapData); break;
      case 'moth': updMoth(e, dt, player, mapData); break;
      case 'lurker': updLurker(e, dt, player, mapData); break;
      case 'warden': updWarden(e, dt, player, mapData); break;
    }
    checkAttack(e, player);
  }

  function updStalker(e, dt, p, m) {
    const cfg = RC.CFG.ENEMY.STALKER;
    switch (e.state) {
      case ST.PATROL: { if (!e.patrolPath.length) { e.state = ST.IDLE; return; } const t = e.patrolPath[e.patrolIdx]; if (RC.Utils.dist(e.x, e.y, t[0], t[1]) < 4) e.patrolIdx = (e.patrolIdx + 1) % e.patrolPath.length; moveTo(e, t[0], t[1], cfg.SPEED, dt, m); e.facing = RC.Utils.angle(e.x, e.y, t[0], t[1]); if (canSeeVision(e, p, m, cfg)) { e.state = ST.ALERT; e.alertTimer = cfg.ALERT_T; e.alertIcon = 1.5; RC.Audio.enemyAlert(); } break; }
      case ST.ALERT: { e.alertTimer -= dt; e.facing = RC.Utils.angle(e.x, e.y, p.x, p.y); if (e.alertTimer <= 0) { if (canSeeVision(e, p, m, cfg)) { e.state = ST.CHASE; e.loseTimer = cfg.LOSE_T; RC.Audio.enemyChase(); } else e.state = ST.PATROL; } break; }
      case ST.CHASE: { chase(e, p, m, cfg.CHASE_SPEED, dt); e.facing = RC.Utils.angle(e.x, e.y, p.x, p.y); addStress(p, RC.CFG.PLAYER.STRESS_CHASE, dt); if (canSeeVision(e, p, m, cfg)) e.loseTimer = cfg.LOSE_T; else { e.loseTimer -= dt; if (e.loseTimer <= 0) { e.state = ST.RETURN; e.pathCache = null; } } break; }
      case ST.RETURN: { if (RC.Utils.dist(e.x, e.y, e.homeX, e.homeY) < 8) { e.state = ST.PATROL; e.pathCache = null; } else { moveTo(e, e.homeX, e.homeY, cfg.SPEED, dt, m); e.facing = RC.Utils.angle(e.x, e.y, e.homeX, e.homeY); } if (canSeeVision(e, p, m, cfg)) { e.state = ST.CHASE; e.loseTimer = cfg.LOSE_T; e.alertIcon = 1; } break; }
    }
  }

  function updListener(e, dt, p, m) {
    const cfg = RC.CFG.ENEMY.LISTENER;
    switch (e.state) {
      case ST.IDLE: { const d = RC.Utils.dist(e.x, e.y, p.x, p.y), hr = cfg.HEAR_RANGE * (p.sprinting ? cfg.HEAR_SPRINT_MULT : 1); if (d < hr && p.noiseLevel > 40) { e.state = ST.ALERT; e.alertTimer = cfg.ALERT_T; e.targetX = p.x; e.targetY = p.y; e.alertIcon = 1.5; RC.Audio.enemyAlert(); } break; }
      case ST.ALERT: { e.alertTimer -= dt; e.facing = RC.Utils.angle(e.x, e.y, e.targetX, e.targetY); if (e.alertTimer <= 0) { e.state = ST.CHASE; e.loseTimer = cfg.LOSE_T; RC.Audio.enemyChase(); } break; }
      case ST.CHASE: { chase(e, p, m, cfg.CHASE_SPEED, dt); e.facing = RC.Utils.angle(e.x, e.y, p.x, p.y); addStress(p, RC.CFG.PLAYER.STRESS_CHASE, dt); const d = RC.Utils.dist(e.x, e.y, p.x, p.y), hr = cfg.HEAR_RANGE * (p.sprinting ? cfg.HEAR_SPRINT_MULT : 1); if (d < hr && p.noiseLevel > 30) { e.loseTimer = cfg.LOSE_T; e.targetX = p.x; e.targetY = p.y; } else e.loseTimer -= dt; if (e.loseTimer <= 0) { e.state = ST.RETURN; e.pathCache = null; } break; }
      case ST.RETURN: { if (RC.Utils.dist(e.x, e.y, e.homeX, e.homeY) < 8) { e.state = ST.IDLE; e.pathCache = null; } else moveTo(e, e.homeX, e.homeY, cfg.SPEED, dt, m); if (RC.Utils.dist(e.x, e.y, p.x, p.y) < cfg.HEAR_RANGE && p.noiseLevel > 50) { e.state = ST.CHASE; e.loseTimer = cfg.LOSE_T; e.alertIcon = 1; } break; }
    }
  }

  function updMoth(e, dt, p, m) {
    const cfg = RC.CFG.ENEMY.MOTH;
    switch (e.state) {
      case ST.WANDER: { e.wanderTimer -= dt; if (e.wanderTimer <= 0) { e.wanderTimer = cfg.WANDER_INTERVAL + Math.random() * 2; e.facing = Math.random() * Math.PI * 2; } const nx = e.x + Math.cos(e.facing) * cfg.SPEED * dt, ny = e.y + Math.sin(e.facing) * cfg.SPEED * dt; if (RC.Utils.canMoveTo(m.grid, nx, ny, e.radius)) { e.x = nx; e.y = ny; } else e.facing = Math.random() * Math.PI * 2; if (p.flashlightOn && RC.Utils.dist(e.x, e.y, p.x, p.y) < cfg.LIGHT_RANGE) { e.state = ST.ATTRACTED; e.alertIcon = 1; } break; }
      case ST.ATTRACTED: { if (!p.flashlightOn) { e.state = ST.WANDER; e.wanderTimer = 1; break; } const d = RC.Utils.dist(e.x, e.y, p.x, p.y); if (d > cfg.LIGHT_RANGE * 1.5) { e.state = ST.WANDER; e.wanderTimer = 1; break; } moveTo(e, p.x, p.y, cfg.SPEED * 1.5, dt, m); e.facing = RC.Utils.angle(e.x, e.y, p.x, p.y); if (d < 60) { e.state = ST.CHASE; e.alertIcon = 1; addStress(p, RC.CFG.PLAYER.STRESS_ENEMY_NEAR, dt); } break; }
      case ST.CHASE: { chase(e, p, m, cfg.CHASE_SPEED, dt); e.facing = RC.Utils.angle(e.x, e.y, p.x, p.y); addStress(p, RC.CFG.PLAYER.STRESS_CHASE * 0.6, dt); if (!p.flashlightOn && RC.Utils.dist(e.x, e.y, p.x, p.y) > 100) { e.state = ST.WANDER; e.wanderTimer = 2; } break; }
    }
  }

  function updLurker(e, dt, p, m) {
    const cfg = RC.CFG.ENEMY.LURKER;
    switch (e.state) {
      case ST.AMBUSH: {
        const d = RC.Utils.dist(e.x, e.y, p.x, p.y);
        const lightTrigger = p.flashlightOn && d < cfg.TRIGGER_LIGHT_RANGE && RC.Utils.lineOfSight(m.grid, e.x, e.y, p.x, p.y);
        const proxTrigger = d < cfg.TRIGGER_RANGE;
        if (lightTrigger || proxTrigger) {
          e.state = ST.ALERT; e.alertTimer = cfg.ALERT_T; e.alertIcon = 1.5; RC.Audio.enemyAlert();
        }
        break;
      }
      case ST.ALERT: { e.alertTimer -= dt; e.facing = RC.Utils.angle(e.x, e.y, p.x, p.y); if (e.alertTimer <= 0) { e.state = ST.CHASE; e.loseTimer = cfg.LOSE_T; RC.Audio.enemyChase(); } break; }
      case ST.CHASE: { chase(e, p, m, cfg.CHASE_SPEED, dt); e.facing = RC.Utils.angle(e.x, e.y, p.x, p.y); addStress(p, RC.CFG.PLAYER.STRESS_CHASE * 1.2, dt); e.loseTimer -= dt; const d = RC.Utils.dist(e.x, e.y, p.x, p.y); if (d < cfg.TRIGGER_RANGE * 1.5) e.loseTimer = cfg.LOSE_T; if (e.loseTimer <= 0) { e.state = ST.RETURN; e.pathCache = null; } break; }
      case ST.RETURN: { if (RC.Utils.dist(e.x, e.y, e.homeX, e.homeY) < 8) { e.state = ST.AMBUSH; e.pathCache = null; } else { moveTo(e, e.homeX, e.homeY, 60, dt, m); e.facing = RC.Utils.angle(e.x, e.y, e.homeX, e.homeY); } break; }
    }
  }

  function updWarden(e, dt, p, m) {
    const cfg = RC.CFG.ENEMY.WARDEN;
    switch (e.state) {
      case ST.PATROL: { if (!e.patrolPath.length) { e.state = ST.IDLE; return; } const t = e.patrolPath[e.patrolIdx]; if (RC.Utils.dist(e.x, e.y, t[0], t[1]) < 4) e.patrolIdx = (e.patrolIdx + 1) % e.patrolPath.length; moveTo(e, t[0], t[1], cfg.SPEED, dt, m); e.facing = RC.Utils.angle(e.x, e.y, t[0], t[1]); if (canSeeVision(e, p, m, cfg)) { e.state = ST.ALERT; e.alertTimer = cfg.ALERT_T; e.alertIcon = 1.5; RC.Audio.enemyAlert(); } break; }
      case ST.ALERT: { e.alertTimer -= dt; e.facing = RC.Utils.angle(e.x, e.y, p.x, p.y); if (e.alertTimer <= 0) { if (canSeeVision(e, p, m, cfg)) { e.state = ST.CHASE; e.loseTimer = cfg.LOSE_T; RC.Audio.enemyChase(); } else e.state = ST.PATROL; } break; }
      case ST.CHASE: { chase(e, p, m, cfg.CHASE_SPEED, dt); e.facing = RC.Utils.angle(e.x, e.y, p.x, p.y); addStress(p, RC.CFG.PLAYER.STRESS_CHASE * 1.3, dt); if (canSeeVision(e, p, m, cfg)) e.loseTimer = cfg.LOSE_T; else { e.loseTimer -= dt; if (e.loseTimer <= 0) { e.state = ST.RETURN; e.pathCache = null; } } break; }
      case ST.RETURN: { if (RC.Utils.dist(e.x, e.y, e.homeX, e.homeY) < 8) { e.state = ST.PATROL; e.pathCache = null; } else { moveTo(e, e.homeX, e.homeY, cfg.SPEED, dt, m); e.facing = RC.Utils.angle(e.x, e.y, e.homeX, e.homeY); } if (canSeeVision(e, p, m, cfg)) { e.state = ST.CHASE; e.loseTimer = cfg.LOSE_T; e.alertIcon = 1; } break; }
    }
  }

  function canSeeVision(e, p, m, cfg) {
    const d = RC.Utils.dist(e.x, e.y, p.x, p.y);
    let range = cfg.VISION_RANGE * (p.flashlightOn ? cfg.VISION_FLASHLIGHT_MULT : cfg.VISION_DARK_MULT);
    if (d > range) return false;
    if (!RC.Utils.inCone(p.x, p.y, e.x, e.y, e.facing, cfg.VISION_ANGLE, range) && d > 40) return false;
    return RC.Utils.lineOfSight(m.grid, e.x, e.y, p.x, p.y);
  }

  function chase(e, p, m, spd, dt) {
    if (RC.Utils.dist(e.x, e.y, p.x, p.y) < 4) return;
    if (RC.Utils.lineOfSight(m.grid, e.x, e.y, p.x, p.y)) { moveTo(e, p.x, p.y, spd, dt, m); return; }
    if (e.pathTimer <= 0 || !e.pathCache) {
      const [sx, sy] = RC.Utils.worldToTile(e.x, e.y), [ex, ey] = RC.Utils.worldToTile(p.x, p.y);
      e.pathCache = RC.Utils.bfs(m.grid, sx, sy, ex, ey, 40); e.pathTimer = 0.5;
    }
    if (e.pathCache && e.pathCache.length) {
      const [nx, ny] = RC.Utils.tileCenter(e.pathCache[0][0], e.pathCache[0][1]);
      if (RC.Utils.dist(e.x, e.y, nx, ny) < 6) e.pathCache.shift();
      if (e.pathCache.length) { const [tx, ty] = RC.Utils.tileCenter(e.pathCache[0][0], e.pathCache[0][1]); moveTo(e, tx, ty, spd, dt, m); }
    } else moveTo(e, p.x, p.y, spd * 0.5, dt, m);
  }

  function moveTo(e, tx, ty, spd, dt, m) {
    const dx = tx - e.x, dy = ty - e.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < 1) return;
    const mx = (dx / d) * spd * dt, my = (dy / d) * spd * dt;
    if (RC.Utils.canMoveTo(m.grid, e.x + mx, e.y, e.radius)) e.x += mx;
    if (RC.Utils.canMoveTo(m.grid, e.x, e.y + my, e.radius)) e.y += my;
  }

  function checkAttack(e, p) {
    if (e.attackCd > 0 || e.state !== ST.CHASE) return;
    if (RC.Utils.dist(e.x, e.y, p.x, p.y) < e.radius + p.radius + 4) {
      RC.Player.damage(p, RC.CFG.ENEMY[e.type.toUpperCase()].DMG, e.type);
      e.attackCd = RC.CFG.ENEMY[e.type.toUpperCase()].ATK_CD;
    }
  }

  function addStress(p, rate, dt) { p.stress = RC.Utils.clamp(p.stress + rate * dt, 0, RC.CFG.PLAYER.MAX_STRESS); }

  function resetAll(enemies) {
    enemies.forEach(e => {
      e.x = e.homeX; e.y = e.homeY;
      e.state = (e.type === 'stalker' || e.type === 'warden') ? ST.PATROL : e.type === 'listener' ? ST.IDLE : e.type === 'lurker' ? ST.AMBUSH : ST.WANDER;
      e.patrolIdx = 0; e.alertTimer = 0; e.loseTimer = 0; e.attackCd = 0;
      e.pathCache = null; e.frozen = false; e.alertIcon = 0;
    });
  }

  RC.Enemies = {
    STATES: ST, spawn, update, createSingle: create,
    isChasing(e) { return e.state === ST.CHASE; },
    updateAll(enemies, dt, p, m) { enemies.forEach(e => update(e, dt, p, m)); },
    resetAll
  };
})();
