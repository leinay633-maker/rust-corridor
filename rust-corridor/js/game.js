(function () {
  'use strict';
  const RC = window.RC;
  const STATE = { TITLE: 0, PLAYING: 1, PAUSED: 2, SUCCESS: 3, GAMEOVER: 4, FLOOR_TRANSITION: 5 };

  let state = STATE.TITLE, mapData = null, player = null, enemies = [];
  let gameTime = 0, peakStress = 0, rafId = null, lastTime = 0;
  let pauseDebounce = 0, interactDebounce = 0, screenShake = 0;
  let currentFloor = 0, transitionTimer = 0, hardMode = false;
  let fireworks = [], fireworkTimer = 0;

  const game = {
    screenW: 900, screenH: 650,
    get state() { return state; },
    get screenShake() { return screenShake; }, set screenShake(v) { screenShake = v; },
    get time() { return gameTime; },
    get player() { return player; },
    get mapData() { return mapData; },
    get enemies() { return enemies; },
    get floor() { return currentFloor; },
    get hardMode() { return hardMode; }
  };

  function init() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) return;
    RC.I18N.init(); RC.Renderer.init(canvas); RC.Input.init(canvas); RC.Audio.init(); RC.Minimap.init();
    const s = RC.Renderer.resize(); game.screenW = s.w; game.screenH = s.h;
    window.addEventListener('resize', () => { const z = RC.Renderer.resize(); game.screenW = z.w; game.screenH = z.h; RC.Input.updateRect(canvas); });

    document.getElementById('btn-start-normal').addEventListener('click', () => { hardMode = false; newGame(); });
    document.getElementById('btn-start-hard').addEventListener('click', () => { hardMode = true; newGame(); });
    const cb = document.getElementById('btn-continue');
    if (cb) cb.addEventListener('click', continueGame);
    document.getElementById('btn-how').addEventListener('click', () => document.getElementById('how-to-play').classList.add('active'));
    document.getElementById('btn-how-back').addEventListener('click', () => document.getElementById('how-to-play').classList.remove('active'));
    document.getElementById('btn-bestiary').addEventListener('click', () => { RC.UI.refreshBestiary(); document.getElementById('bestiary-screen').classList.add('active'); });
    document.getElementById('btn-bestiary-back').addEventListener('click', () => document.getElementById('bestiary-screen').classList.remove('active'));
    document.getElementById('btn-resume').addEventListener('click', resumeGame);
    document.getElementById('btn-quit-pause').addEventListener('click', quitToTitle);
    document.getElementById('btn-restart-success').addEventListener('click', () => { hardMode = false; newGame(); });
    document.getElementById('btn-quit-success').addEventListener('click', quitToTitle);
    document.getElementById('btn-restart-gameover').addEventListener('click', newGame);
    document.getElementById('btn-quit-gameover').addEventListener('click', quitToTitle);
    const bf = document.getElementById('btn-bonfire');
    if (bf) bf.addEventListener('click', returnToBonfire);
    ['btn-lang-title', 'btn-lang-pause'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', () => { RC.I18N.toggle(); RC.UI.refreshTitleText(); RC.UI.refreshHowText(); if (state === STATE.PAUSED) RC.UI.showPause(); });
    });
    const mb = document.getElementById('btn-mute');
    if (mb) mb.addEventListener('click', () => { mb.textContent = RC.Audio.toggleMute() ? '🔇' : '🔊'; });

    RC.UI.showTitle();
    lastTime = performance.now();
    loop(lastTime);
  }

  function startFloor(floorIdx, carryPlayer) {
    mapData = RC.MapGen.generate(floorIdx, hardMode);
    if (carryPlayer) {
      player.x = mapData.playerStart.x; player.y = mapData.playerStart.y;
      player.powercells = 0; player.hasKeycard = false; player.hardkeys = 0;
    } else {
      player = RC.Player.create(mapData.playerStart.x, mapData.playerStart.y);
    }
    enemies = RC.Enemies.spawn(mapData);
    currentFloor = floorIdx;
    RC.Buffs.clearAll(player, enemies);
    RC.Renderer.resetCamera(player.x, player.y);
    writeCheckpoint();
    RC.UI.pushMessage(RC.I18N.t('msg.welcome', floorIdx + 1, RC.CFG.TARGET_CELLS), 4);
  }

  function newGame() {
    RC.Save.clearRun();
    RC.Audio.init(); RC.Audio.tryPlayMusic(); RC.Audio.startAmbient();
    gameTime = 0; peakStress = 0; screenShake = 0; currentFloor = 0;
    fireworks = [];
    player = null;
    startFloor(0, false);
    RC.Input.clearAll(); state = STATE.PLAYING; RC.UI.showHUD();
  }

  function continueGame() {
    const snap = RC.Save.loadRun();
    if (!snap) { newGame(); return; }
    RC.Audio.init(); RC.Audio.tryPlayMusic(); RC.Audio.startAmbient();
    const res = RC.Save.restoreFromSnapshot(snap);
    player = res.player; mapData = res.mapData; enemies = res.enemies;
    gameTime = res.gameTime; peakStress = res.peakStress; currentFloor = res.floorIndex;
    hardMode = snap.hardMode || false;
    screenShake = 0; fireworks = [];
    RC.Renderer.resetCamera(player.x, player.y);
    RC.Input.clearAll(); state = STATE.PLAYING; RC.UI.showHUD();
    RC.UI.pushMessage(RC.I18N.t('msg.bonfireRest'), 3);
  }

  function returnToBonfire() {
    const snap = RC.Save.loadRun();
    if (!snap) { newGame(); return; }
    const res = RC.Save.restoreFromSnapshot(snap);
    player = res.player; mapData = res.mapData; enemies = res.enemies;
    gameTime = res.gameTime; peakStress = res.peakStress; currentFloor = res.floorIndex;
    hardMode = snap.hardMode || false;
    screenShake = 0; mapData.liveDrops = []; fireworks = [];
    RC.Renderer.resetCamera(player.x, player.y);
    RC.Input.clearAll(); state = STATE.PLAYING; RC.UI.showHUD();
    RC.UI.pushMessage(RC.I18N.t('msg.bonfireRest'), 3);
  }

  function writeCheckpoint() {
    if (!player || !mapData) return;
    const snap = RC.Save.buildSnapshot(player, mapData, enemies, gameTime, peakStress);
    snap.hardMode = hardMode;
    RC.Save.writeCheckpoint(snap);
  }

  function advanceFloor() {
    const isFinal = currentFloor >= RC.CFG.TOTAL_FLOORS - 1;
    if (isFinal) {
      state = STATE.SUCCESS; RC.Save.clearRun();
      fireworks = []; fireworkTimer = 0;
      RC.UI.showSuccess({ time: gameTime, cells: player.powercells, health: player.health, battery: player.battery, peakStress, hardMode });
      return;
    }
    RC.UI.pushMessage(RC.I18N.t('msg.floorClear', currentFloor + 1, currentFloor + 2), 3);
    transitionTimer = 2; state = STATE.FLOOR_TRANSITION;
  }

  function resumeGame() { if (state === STATE.PAUSED) { state = STATE.PLAYING; RC.UI.hidePause(); RC.Input.clearAll(); pauseDebounce = 0.3; } }
  function quitToTitle() { if (state === STATE.SUCCESS) RC.Save.clearRun(); state = STATE.TITLE; fireworks = []; RC.Audio.stopAmbient(); RC.Audio.stopMusic(); RC.Input.clearAll(); RC.UI.showTitle(); }

  function loop(timestamp) {
    rafId = requestAnimationFrame(loop);
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;
    pauseDebounce = Math.max(0, pauseDebounce - dt);
    interactDebounce = Math.max(0, interactDebounce - dt);
    switch (state) {
      case STATE.TITLE: renderTitle(); break;
      case STATE.PLAYING: updateGame(dt); renderGame(dt); break;
      case STATE.PAUSED: renderGame(0); if (RC.Input.consumeKey('Escape') && pauseDebounce <= 0) resumeGame(); break;
      case STATE.SUCCESS: renderGame(0); updateFireworks(dt); renderFireworks(); break;
      case STATE.GAMEOVER: renderGame(0); break;
      case STATE.FLOOR_TRANSITION: updateTransition(dt); renderGame(0); break;
    }
  }

  function updateTransition(dt) { transitionTimer -= dt; if (transitionTimer <= 0) { startFloor(currentFloor + 1, true); state = STATE.PLAYING; } }

  function renderTitle() {
    const ctx = document.getElementById('game-canvas').getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#040608'; ctx.fillRect(0, 0, game.screenW, game.screenH);
    const time = performance.now() / 1000;
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = 'rgba(0,229,255,' + (0.012 + Math.sin(time + i) * 0.006) + ')';
      ctx.fillRect(((time * 8 + i * 73) % (game.screenW + 100)) - 50, 0, 1, game.screenH);
    }
  }

  function updateGame(dt) {
    gameTime += dt;
    if (RC.Input.consumeKey('Escape') && pauseDebounce <= 0) { state = STATE.PAUSED; RC.UI.showPause(); pauseDebounce = 0.3; return; }
    RC.Player.update(player, dt, mapData);
    RC.Buffs.tick(player, dt, enemies);
    if (interactDebounce <= 0 && RC.Input.wantInteract()) {
      const result = RC.Player.interact(player, mapData);
      if (result) {
        RC.UI.pushMessage(result.msg, result.type === 'terminal' || result.type === 'bonfire' ? 4 : 2.5);
        interactDebounce = 0.3;
        if (result.type === 'bonfire') { RC.Enemies.resetAll(enemies); mapData.liveDrops = []; RC.Buffs.clearAll(player, enemies); writeCheckpoint(); }
        if (result.type === 'exit') { advanceFloor(); return; }
      }
      RC.Input.consumeKey('KeyE');
    }
    RC.Enemies.updateAll(enemies, dt, player, mapData);
    updateHazardDamage(dt); updateDrops(dt);
    peakStress = Math.max(peakStress, player.stress);
    if (!player.alive) {
      state = STATE.GAMEOVER; RC.Audio.death();
      RC.UI.showGameOver({ time: gameTime, cells: player.powercells, health: player.health, stress: player.stress, roomsExplored: RC.UI.countExploredRooms(mapData), hasSave: RC.Save.hasRun(), floor: currentFloor + 1 });
    }
  }

  function updateHazardDamage(dt) {
    const [ptx, pty] = RC.Utils.worldToTile(player.x, player.y);
    mapData.hazards.forEach(h => {
      if (h.x === ptx && h.y === pty && h.active) {
        RC.Player.damage(player, h.dmg * dt * 3, 'hazard');
        RC.Audio[h.type === RC.CFG.TILE.HAZARD_STEAM ? 'steamHiss' : 'electricSpark']();
      }
    });
  }

  function updateDrops(dt) {
    const C = RC.CFG;
    if (mapData.liveDrops) for (let i = mapData.liveDrops.length - 1; i >= 0; i--) { mapData.liveDrops[i].lifetime -= dt; if (mapData.liveDrops[i].lifetime <= 0) mapData.liveDrops.splice(i, 1); }
    mapData.dropTimer -= dt;
    if (mapData.dropTimer <= 0) {
      mapData.dropTimer = C.DROP_INTERVAL_MIN + Math.random() * (C.DROP_INTERVAL_MAX - C.DROP_INTERVAL_MIN);
      if (mapData.liveDrops.length < C.DROP_MAX_ACTIVE) { const pos = findDropPosition(); if (pos) mapData.liveDrops.push({ x: pos.x, y: pos.y, buffId: RC.Buffs.randomId(), lifetime: C.DROP_LIFETIME }); }
    }
  }

  function findDropPosition() {
    const ts = RC.CFG.TILE_SIZE, [ptx, pty] = RC.Utils.worldToTile(player.x, player.y);
    for (let a = 0; a < 40; a++) {
      const dx = RC.Utils.randInt(-16, 16), dy = RC.Utils.randInt(-16, 16), d = Math.sqrt(dx * dx + dy * dy);
      if (d < 8 || d > 16) continue;
      const tx = ptx + dx, ty = pty + dy;
      if (!RC.Utils.tilePassable(mapData.grid, tx, ty) || !mapData.explored[ty] || !mapData.explored[ty][tx]) continue;
      const wx = tx * ts + ts / 2, wy = ty * ts + ts / 2;
      let near = false; for (const e of enemies) if (RC.Utils.dist(e.x, e.y, wx, wy) < ts * 3) { near = true; break; }
      if (!near) return { x: wx, y: wy };
    }
    return null;
  }

  // ===== FIREWORKS =====
  const FW_COLORS = ['#ff4444', '#44ff44', '#4488ff', '#ffff44', '#ff44ff', '#44ffff', '#ff8844', '#ff44aa', '#88ff44', '#ffffff'];
  function spawnFirework() {
    const x = RC.Utils.randFloat(game.screenW * 0.1, game.screenW * 0.9);
    const y = RC.Utils.randFloat(game.screenH * 0.1, game.screenH * 0.5);
    const color = FW_COLORS[Math.random() * FW_COLORS.length | 0];
    const count = 30 + Math.random() * 40 | 0;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 160;
      fireworks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1.2 + Math.random() * 0.8, maxLife: 2, color, size: 1.5 + Math.random() * 2 });
    }
  }

  function updateFireworks(dt) {
    fireworkTimer -= dt;
    if (fireworkTimer <= 0) { spawnFirework(); fireworkTimer = 0.3 + Math.random() * 0.5; }
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const p = fireworks[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 80 * dt; p.life -= dt;
      if (p.life <= 0) fireworks.splice(i, 1);
    }
  }

  function renderFireworks() {
    const ctx = document.getElementById('game-canvas').getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fireworks.forEach(p => {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.shadowColor = p.color; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  }

  function renderGame(dt) {
    RC.Renderer.renderFrame({ player, mapData, enemies, time: gameTime, screenShake }, dt);
    RC.UI.updateHUD(player, mapData, gameTime);
  }

  RC.game = game;
  RC.Game = { init, STATE };
  document.addEventListener('DOMContentLoaded', init);
})();
