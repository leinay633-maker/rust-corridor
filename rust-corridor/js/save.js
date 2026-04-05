(function () {
  'use strict';
  const RC = window.RC = window.RC || {};
  const KEY = 'rc_save_v2';

  const Save = {
    hasRun() { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } },
    loadRun() { try { const r = localStorage.getItem(KEY); return r ? JSON.parse(r) : null; } catch (e) { return null; } },
    writeCheckpoint(snap) { try { localStorage.setItem(KEY, JSON.stringify(snap)); return true; } catch (e) { return false; } },
    clearRun() { try { localStorage.removeItem(KEY); } catch (e) {} },

    buildSnapshot(player, mapData, enemies, gameTime, peakStress) {
      const P = RC.CFG.PLAYER;
      return {
        ts: Date.now(), gameTime, peakStress,
        floorIndex: mapData.floorIndex || 0,
        player: {
          x: player.x, y: player.y, facing: player.facing,
          health: P.MAX_HEALTH, battery: P.MAX_BATTERY, stress: 0,
          stamina: P.MAX_STAMINA, exhausted: false,
          flashlightOn: false, powercells: player.powercells, hasKeycard: player.hasKeycard, hardkeys: player.hardkeys || 0, activeBuffs: []
        },
        grid: mapData.grid.map(r => r.slice()),
        explored: mapData.explored.map(r => r.slice()),
        generatorPowered: mapData.generatorPowered,
        items: mapData.items.map(it => ({ type: it.type, x: it.x, y: it.y, collected: it.collected })),
        hardMode: mapData.hardMode || false,
        hardKeys: (mapData.hardKeys || []).map(k => ({ x: k.x, y: k.y, collected: k.collected })),
        chests: (mapData.chests || []).map(c => ({ x: c.x, y: c.y, opened: c.opened, buffId: c.buffId })),
        bonfires: (mapData.bonfires || []).map(b => ({ x: b.x, y: b.y, lit: b.lit, id: b.id, roomType: b.roomType })),
        lastCheckpointId: mapData.lastCheckpointId || 0,
        doors: mapData.doors.map(d => ({ x: d.x, y: d.y, locked: d.locked })),
        hazards: mapData.hazards.map(h => ({ x: h.x, y: h.y, type: h.type, timer: h.timer, period: h.period, active: false, dmg: h.dmg })),
        enemySpawns: enemies.map(e => ({ type: e.type, homeX: e.homeX, homeY: e.homeY, patrolPath: e.patrolPath })),
        rooms: mapData.rooms.map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h, cx: r.cx, cy: r.cy, gx: r.gx, gy: r.gy, type: r.type }))
      };
    },

    restoreFromSnapshot(snap) {
      const C = RC.CFG, ts = C.TILE_SIZE;
      const rooms = snap.rooms.map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h, cx: r.cx, cy: r.cy, gx: r.gx, gy: r.gy, type: r.type }));
      function findRoomAt(tx, ty) { for (const r of rooms) if (tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h) return r; return null; }

      const mapData = {
        grid: snap.grid.map(r => r.slice()), rooms,
        doors: snap.doors.map(d => ({ x: d.x, y: d.y, locked: d.locked })),
        hazards: snap.hazards.map(h => ({ x: h.x, y: h.y, type: h.type, timer: h.timer, period: h.period, active: false, dmg: h.dmg })),
        items: snap.items.map(it => ({ type: it.type, x: it.x, y: it.y, collected: it.collected })),
        hardKeys: (snap.hardKeys || []).map(k => ({ type: 'HARDKEY', x: k.x, y: k.y, collected: k.collected })),
        hardMode: snap.hardMode || false,
        chests: (snap.chests || []).map(c => ({ x: c.x, y: c.y, opened: c.opened, buffId: c.buffId, glowTimer: 0 })),
        bonfires: (snap.bonfires || []).map(b => ({ x: b.x, y: b.y, lit: b.lit, id: b.id, roomType: b.roomType })),
        explored: snap.explored.map(r => r.slice()),
        playerStart: { x: snap.player.x, y: snap.player.y },
        generatorPowered: snap.generatorPowered,
        lastCheckpointId: snap.lastCheckpointId,
        floorIndex: snap.floorIndex || 0,
        liveDrops: [],
        dropTimer: C.DROP_INTERVAL_MIN + Math.random() * (C.DROP_INTERVAL_MAX - C.DROP_INTERVAL_MIN),
        entrance: rooms.find(r => r.type === 'entrance'),
        elevator: rooms.find(r => r.type === 'elevator'),
        generator: rooms.find(r => r.type === 'generator'),
        exitPos: null, terminalPos: null, findRoomAt
      };
      const elev = mapData.elevator;
      mapData.exitPos = { x: elev.cx * ts + ts / 2, y: elev.cy * ts + ts / 2 };
      const gen = mapData.generator;
      mapData.terminalPos = gen ? { x: gen.cx * ts + ts / 2, y: (gen.y + 1) * ts + ts / 2 } : mapData.exitPos;

      const player = RC.Player.create(snap.player.x, snap.player.y);
      player.health = snap.player.health; player.battery = snap.player.battery;
      player.stress = snap.player.stress; player.facing = snap.player.facing;
      player.stamina = snap.player.stamina || C.PLAYER.MAX_STAMINA;
      player.exhausted = snap.player.exhausted || false;
      player.powercells = snap.player.powercells; player.hasKeycard = snap.player.hasKeycard; player.hardkeys = snap.player.hardkeys || 0;

      const enemies = snap.enemySpawns.map(es => RC.Enemies.createSingle(es.type, es.homeX, es.homeY, es.patrolPath || []));
      return { player, mapData, enemies, gameTime: snap.gameTime, peakStress: snap.peakStress, floorIndex: snap.floorIndex || 0 };
    }
  };

  RC.Save = Save;
})();
