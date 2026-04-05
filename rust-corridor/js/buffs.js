(function () {
  'use strict';
  const RC = window.RC = window.RC || {};

  const BUFF_DEFS = {
    overclock:   { id: 'overclock',   duration: 20,   color: '#00e5ff', instant: false, descKey: 'buff.desc.overclock' },
    phaseShell:  { id: 'phaseShell',  duration: 20,   color: '#aa00ff', instant: false, descKey: 'buff.desc.phaseShell' },
    stasisBurst: { id: 'stasisBurst', duration: 10.5, color: '#ffea00', instant: false, descKey: 'buff.desc.stasisBurst' },
    ionSurge:    { id: 'ionSurge',    duration: 20,   color: '#39ff14', instant: false, descKey: 'buff.desc.ionSurge' },
    traumaPurge: { id: 'traumaPurge', duration: 0,    color: '#ff6d00', instant: true,  descKey: 'buff.desc.traumaPurge' }
  };

  const BUFF_POOL = ['overclock', 'phaseShell', 'stasisBurst', 'ionSurge', 'traumaPurge'];
  const MAX_ACTIVE_DURATION = 2;

  function applyBuff(player, buffId, durationMult, enemies) {
    durationMult = durationMult || 1;
    const def = BUFF_DEFS[buffId];
    if (!def) return;
    if (def.instant) { applyInstant(player, buffId); return; }
    const dur = def.duration * durationMult;
    const active = player.activeBuffs || [];
    const durBfs = active.filter(function (b) { return !BUFF_DEFS[b.id].instant; });
    if (durBfs.length >= MAX_ACTIVE_DURATION) {
      let si = -1;
      for (let i = 0; i < active.length; i++) {
        if (BUFF_DEFS[active[i].id].instant) continue;
        if (si < 0 || active[i].remaining < active[si].remaining) si = i;
      }
      if (si >= 0) removeBuff(player, si, enemies);
    }
    player.activeBuffs.push({ id: buffId, remaining: dur, maxDur: dur });
    onBuffStart(player, buffId, enemies);
  }

  function applyInstant(player, buffId) {
    if (buffId === 'traumaPurge') {
      player.health = Math.min(RC.CFG.PLAYER.MAX_HEALTH, player.health + 45);
      player.stress = Math.max(0, player.stress - 40);
    }
  }
  function onBuffStart(player, buffId, enemies) {
    if (buffId === 'ionSurge') player.battery = RC.CFG.PLAYER.MAX_BATTERY;
    if (buffId === 'stasisBurst' && enemies) enemies.forEach(function (e) { e.frozen = true; });
  }
  function onBuffEnd(player, buffId, enemies) {
    if (buffId === 'stasisBurst' && enemies) enemies.forEach(function (e) { e.frozen = false; });
  }
  function removeBuff(player, idx, enemies) {
    const b = player.activeBuffs[idx];
    if (b) onBuffEnd(player, b.id, enemies);
    player.activeBuffs.splice(idx, 1);
  }
  function tickBuffs(player, dt, enemies) {
    if (!player.activeBuffs) return;
    for (let i = player.activeBuffs.length - 1; i >= 0; i--) {
      player.activeBuffs[i].remaining -= dt;
      if (player.activeBuffs[i].remaining <= 0) removeBuff(player, i, enemies);
    }
  }
  function hasBuff(player, buffId) {
    return player.activeBuffs ? player.activeBuffs.some(function (b) { return b.id === buffId; }) : false;
  }
  function getSpeedMult(player) { return hasBuff(player, 'overclock') ? 1.6 : 1; }
  function isInvulnerable(player) { return hasBuff(player, 'phaseShell'); }
  function noBatteryDrain(player) { return hasBuff(player, 'ionSurge'); }
  function randomBuffId() { return BUFF_POOL[Math.random() * BUFF_POOL.length | 0]; }
  function clearAllBuffs(player, enemies) {
    if (!player.activeBuffs) return;
    while (player.activeBuffs.length > 0) removeBuff(player, 0, enemies);
  }

  RC.Buffs = {
    DEFS: BUFF_DEFS, POOL: BUFF_POOL,
    apply: applyBuff, tick: tickBuffs, has: hasBuff,
    getSpeedMult: getSpeedMult, isInvulnerable: isInvulnerable,
    noBatteryDrain: noBatteryDrain, randomId: randomBuffId,
    clearAll: clearAllBuffs
  };
})();
