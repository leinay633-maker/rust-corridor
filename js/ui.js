(function () {
  'use strict';
  const RC = window.RC;
  let msgQueue = [], currentMsg = null, msgTimer = 0;
  function t() { return RC.I18N.t.apply(RC.I18N, arguments); }
  function esc(s) { return (s || '').replace(/</g, '&lt;'); }
  function setText(id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt; }
  function k(s) { return '<span class="key">' + s + '</span>'; }

  function showScreen(id) {
    ['title-screen', 'game-hud', 'pause-screen', 'success-screen', 'gameover-screen', 'how-to-play', 'bestiary-screen'].forEach(s => {
      const el = document.getElementById(s); if (el) el.classList.toggle('active', s === id);
    });
  }

  function refreshTitleText() {
    setText('title-main', t('title.main')); setText('title-sub', t('title.sub')); setText('title-flavor', t('title.flavor'));
    setText('btn-start-normal', t('title.normal')); setText('btn-start-hard', t('title.hard'));
    setText('btn-how', t('title.howto')); setText('btn-bestiary', t('title.bestiary')); setText('btn-lang-title', t('title.lang'));
    const cb = document.getElementById('btn-continue');
    if (cb) { cb.textContent = t('title.continue'); cb.style.display = RC.Save.hasRun() ? '' : 'none'; }
  }

  function refreshHowText() {
    setText('how-title', t('how.title'));
    const body = document.getElementById('how-body');
    if (body) body.innerHTML =
      k('W') + k('A') + k('S') + k('D') + ' — ' + esc(t('how.move').split('—')[1]) + '<br>' +
      k('Mouse') + ' — ' + esc(t('how.aim').split('—')[1]) + '<br>' +
      k('F') + ' / ' + k('Space') + ' — ' + esc(t('how.flash').split('—')[1]) + '<br>' +
      k('E') + ' — ' + esc(t('how.interact').split('—')[1]) + '<br>' +
      k('Shift') + ' — ' + esc(t('how.sprint').split('—')[1]) + '<br>' +
      k('Esc') + ' — ' + esc(t('how.pause').split('—')[1]) + '<br>' +
      '<div style="margin:6px 0;color:#3a7a6a;font-size:11px">' + esc(t('how.sprintDetail')) + '</div>' +
      '<strong>' + esc(t('how.objective')) + '</strong><br><br>' +
      '<strong>' + esc(t('how.threats')) + '</strong><br>' +
      '• <span style="color:#8a3322">' + esc(t('how.stalker')) + '</span><br>' +
      '• <span style="color:#5a3570">' + esc(t('how.listener')) + '</span><br>' +
      '• <span style="color:#2a7a50">' + esc(t('how.moth')) + '</span><br>' +
      '• <span style="color:#4a4a60">' + esc(t('how.lurker')) + '</span><br>' +
      '• <span style="color:#6a2a2a">' + esc(t('how.warden')) + '</span><br>' +
      '• ' + esc(t('how.env')) + '<br><br>' +
      esc(t('how.watch')) + '<br>' +
      '🔥 ' + esc(t('how.bonfire')) + '<br>📦 ' + esc(t('how.chest'));
    setText('btn-how-back', t('how.back'));
  }

  function showHUD() { showScreen('game-hud'); }
  function showTitle() { showScreen('title-screen'); refreshTitleText(); refreshHowText(); }
  function showPause() {
    document.getElementById('pause-screen').classList.add('active');
    setText('pause-title', t('pause.title')); setText('btn-resume', t('pause.resume'));
    setText('btn-quit-pause', t('pause.quit'));
    const lb = document.getElementById('btn-lang-pause'); if (lb) lb.textContent = t('title.lang');
  }
  function hidePause() { document.getElementById('pause-screen').classList.remove('active'); }

  function sl(l, v) { return '<div class="stat-line">' + esc(l) + ': ' + esc(v) + '</div>'; }
  function fmtTime(s) { return Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2); }

  function showSuccess(stats) {
    const el = document.getElementById('success-screen');
    setText('suc-title', t('success.title')); setText('suc-sub', t('success.sub'));
    const b = document.getElementById('success-stats');
    if (b) b.innerHTML = sl(t('success.time'), fmtTime(stats.time)) + sl(t('success.cells'), stats.cells + '/' + RC.CFG.TARGET_CELLS) +
      sl(t('success.health'), Math.round(stats.health) + '%') + sl(t('success.battery'), Math.round(stats.battery) + '%') + sl(t('success.peak'), Math.round(stats.peakStress) + '%');
    setText('btn-restart-success', t('success.newrun')); setText('btn-quit-success', t('success.quit'));
    el.classList.add('active');
  }

  function showGameOver(stats) {
    const el = document.getElementById('gameover-screen');
    setText('go-title', t('over.title')); setText('go-sub', t('over.sub'));
    const cause = stats.health <= 0 ? t('over.causeHp') : t('over.causeStr');
    const b = document.getElementById('gameover-stats');
    if (b) b.innerHTML = '<div class="stat-line cause">' + esc(cause) + '</div>' +
      sl(t('over.floor'), '' + (stats.floor || 1)) +
      sl(t('over.survived'), fmtTime(stats.time)) + sl(t('over.cells'), stats.cells + '/' + RC.CFG.TARGET_CELLS) +
      sl(t('over.rooms'), '' + stats.roomsExplored);
    const bfBtn = document.getElementById('btn-bonfire');
    if (bfBtn) { bfBtn.textContent = t('over.bonfire'); bfBtn.style.display = stats.hasSave ? '' : 'none'; }
    setText('btn-restart-gameover', t('over.retry')); setText('btn-quit-gameover', t('over.quit'));
    el.classList.add('active');
  }

  function updateHUD(player, mapData, time) {
    const C = RC.CFG, P = C.PLAYER;
    setBar('health-bar', player.health, P.MAX_HEALTH, C.COLORS.HUD_HEALTH);
    setBar('battery-bar', player.battery, P.MAX_BATTERY, C.COLORS.HUD_BATTERY_COL);
    setBar('stress-bar', player.stress, P.MAX_STRESS, C.COLORS.HUD_STRESS);
    setBar('stamina-bar', player.stamina, P.MAX_STAMINA, player.exhausted ? C.COLORS.HUD_WARN : C.COLORS.HUD_STAMINA);
    setText('health-val', '' + Math.round(player.health));
    setText('battery-val', '' + Math.round(player.battery));
    setText('stress-val', '' + Math.round(player.stress));
    setText('stamina-val', '' + Math.round(player.stamina));

    const floorEl = document.getElementById('floor-display');
    if (floorEl) floorEl.textContent = t('hud.floor', (mapData.floorIndex || 0) + 1, C.TOTAL_FLOORS);

    const obj = document.getElementById('objective-text');
    if (obj) {
      const isFinal = (mapData.floorIndex || 0) >= C.TOTAL_FLOORS - 1;
      const needKeys = mapData.hardMode && player.hardkeys < C.HARD_KEYS_PER_FLOOR;
      if (!mapData.generatorPowered) {
        if (player.powercells < C.TARGET_CELLS) obj.textContent = t('hud.obj.findCells', player.powercells, C.TARGET_CELLS);
        else if (needKeys) obj.textContent = t('hud.obj.findKeys', player.hardkeys, C.HARD_KEYS_PER_FLOOR);
        else obj.textContent = t('hud.obj.activateGen');
      } else obj.textContent = t(isFinal ? 'hud.obj.evacuateFinal' : 'hud.obj.evacuate');
    }

    const items = document.getElementById('item-count');
    if (items) {
      let tx = '';
      if (player.hasKeycard) tx += '🔑 ';
      tx += '⚡' + player.powercells + '/' + C.TARGET_CELLS;
      if (mapData.hardMode) tx += ' 🗝' + player.hardkeys + '/' + C.HARD_KEYS_PER_FLOOR;
      items.textContent = tx;
    }

    const prompt = document.getElementById('interact-prompt');
    if (prompt) { const p = RC.Player.getPrompt(player, mapData); prompt.textContent = p || ''; prompt.style.opacity = p ? '1' : '0'; }

    const rl = document.getElementById('room-label');
    if (rl) { const [tx, ty] = RC.Utils.worldToTile(player.x, player.y); const room = mapData.findRoomAt(tx, ty); rl.textContent = room ? t('room.' + room.type) : t('room.corridor'); }

    updateBuffDisplay(player);
    updateMessage();
  }

  function updateBuffDisplay(player) {
    const container = document.getElementById('buff-list');
    if (!container) return;
    container.innerHTML = '';
    if (!player.activeBuffs) return;
    player.activeBuffs.forEach(b => {
      const def = RC.Buffs.DEFS[b.id];
      const div = document.createElement('div');
      div.className = 'buff-item'; div.style.borderColor = def.color;
      div.innerHTML = '<span class="buff-name" style="color:' + def.color + '">' + esc(t('buff.' + b.id)) + '</span>' +
        '<span class="buff-desc">' + esc(t(def.descKey)) + '</span>' +
        '<span class="buff-time">' + b.remaining.toFixed(1) + 's</span>';
      container.appendChild(div);
    });
  }

  function setBar(id, val, max, color) {
    const el = document.getElementById(id); if (!el) return;
    const pct = RC.Utils.clamp(val / max * 100, 0, 100);
    el.style.width = pct + '%';
    el.style.backgroundColor = pct < 25 ? RC.CFG.COLORS.HUD_WARN : color;
  }

  function pushMessage(msg, dur) { msgQueue.push({ text: msg, duration: dur || 2.5 }); }
  function updateMessage() {
    const el = document.getElementById('msg-text'); if (!el) return;
    if (currentMsg) { msgTimer -= 0.016; if (msgTimer <= 0) { currentMsg = null; el.style.opacity = '0'; } }
    if (!currentMsg && msgQueue.length > 0) { currentMsg = msgQueue.shift(); msgTimer = currentMsg.duration; el.textContent = currentMsg.text; el.style.opacity = '1'; }
  }
  function refreshBestiary() {
    setText('bestiary-title', t('bestiary.title'));
    setText('btn-bestiary-back', t('bestiary.back'));
    const body = document.getElementById('bestiary-body');
    if (!body) return;
    body.innerHTML =
      '<div class="bestiary-section">' + esc(t('bestiary.monsters')) + '</div>' +
      '<div class="be"><span style="color:#8a3322">●</span> ' + esc(t('bestiary.stalker')) + '</div>' +
      '<div class="be"><span style="color:#5a3570">●</span> ' + esc(t('bestiary.listener')) + '</div>' +
      '<div class="be"><span style="color:#2a7a50">●</span> ' + esc(t('bestiary.moth')) + '</div>' +
      '<div class="be"><span style="color:#4a4a60">●</span> ' + esc(t('bestiary.lurker')) + '</div>' +
      '<div class="be"><span style="color:#6a2a2a">●</span> ' + esc(t('bestiary.warden')) + '</div>' +
      '<div class="bestiary-section">' + esc(t('bestiary.items')) + '</div>' +
      '<div class="be"><span style="color:#ffea00">●</span> ' + esc(t('bestiary.battery')) + '</div>' +
      '<div class="be"><span style="color:#39ff14">●</span> ' + esc(t('bestiary.medkit')) + '</div>' +
      '<div class="be"><span style="color:#00e5ff">●</span> ' + esc(t('bestiary.powercell')) + '</div>' +
      '<div class="be"><span style="color:#ffab00">●</span> ' + esc(t('bestiary.keycard')) + '</div>' +
      '<div class="be"><span style="color:#ff44aa">●</span> ' + esc(t('bestiary.hardkey')) + '</div>' +
      '<div class="be"><span style="color:#ffea00">■</span> ' + esc(t('bestiary.chest')) + '</div>' +
      '<div class="be"><span style="color:#ff6600">▲</span> ' + esc(t('bestiary.bonfire')) + '</div>' +
      '<div class="bestiary-section">' + esc(t('bestiary.buffs')) + '</div>' +
      '<div class="be"><span style="color:#00e5ff">●</span> ' + esc(t('buff.overclock')) + ' — ' + esc(t('buff.desc.overclock')) + '</div>' +
      '<div class="be"><span style="color:#aa00ff">●</span> ' + esc(t('buff.phaseShell')) + ' — ' + esc(t('buff.desc.phaseShell')) + '</div>' +
      '<div class="be"><span style="color:#ffea00">●</span> ' + esc(t('buff.stasisBurst')) + ' — ' + esc(t('buff.desc.stasisBurst')) + '</div>' +
      '<div class="be"><span style="color:#39ff14">●</span> ' + esc(t('buff.ionSurge')) + ' — ' + esc(t('buff.desc.ionSurge')) + '</div>' +
      '<div class="be"><span style="color:#ff6d00">●</span> ' + esc(t('buff.traumaPurge')) + ' — ' + esc(t('buff.desc.traumaPurge')) + '</div>';
  }

  function countExploredRooms(mapData) { let c = 0; mapData.rooms.forEach(r => { if (mapData.explored[r.cy] && mapData.explored[r.cy][r.cx]) c++; }); return c; }

  RC.UI = { showScreen, showHUD, showTitle, showPause, hidePause, showSuccess, showGameOver, updateHUD, pushMessage, countExploredRooms, refreshTitleText, refreshHowText, refreshBestiary };
})();
