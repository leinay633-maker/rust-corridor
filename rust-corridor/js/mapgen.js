(function () {
  'use strict';
  const RC = window.RC;

  function createGrid(w, h, val) { const g = []; for (let y = 0; y < h; y++) g[y] = new Array(w).fill(val); return g; }

  function generateRooms(C) {
    const rooms = [], gridCols = 4, gridRows = 3;
    const cellW = Math.floor(C.MAP_W / gridCols), cellH = Math.floor(C.MAP_H / gridRows), pad = 2;
    for (let gy = 0; gy < gridRows; gy++)
      for (let gx = 0; gx < gridCols; gx++) {
        const maxW = Math.min(12, cellW - pad * 2 - 2), maxH = Math.min(9, cellH - pad * 2 - 2);
        const rw = RC.Utils.randInt(5, maxW), rh = RC.Utils.randInt(4, maxH);
        const rx = gx * cellW + RC.Utils.randInt(pad + 1, cellW - rw - pad - 1);
        const ry = gy * cellH + RC.Utils.randInt(pad + 1, cellH - rh - pad - 1);
        rooms.push({ x: rx, y: ry, w: rw, h: rh, cx: rx + (rw >> 1), cy: ry + (rh >> 1), gx, gy, type: null });
      }
    return rooms;
  }

  function assignRoomTypes(rooms) {
    rooms[0].type = 'entrance'; rooms[rooms.length - 1].type = 'elevator';
    const rem = rooms.filter(r => r !== rooms[0] && r !== rooms[rooms.length - 1]);
    RC.Utils.shuffle(rem);
    const types = ['generator', 'saferoom', 'control', 'storage', 'dormitory', 'storage', 'dormitory', 'control', 'storage', 'corridor_room'];
    rem.forEach((r, i) => { r.type = types[i % types.length]; });
  }

  function carveWide(map, tx, ty, TILE) {
    const W = RC.CFG.MAP_W, H = RC.CFG.MAP_H;
    for (let dy = 0; dy <= 1; dy++) for (let dx = 0; dx <= 1; dx++) {
      const nx = tx + dx, ny = ty + dy;
      if (nx >= 0 && nx < W && ny >= 0 && ny < H && map[ny][nx] === TILE.WALL) map[ny][nx] = TILE.CORRIDOR;
    }
  }

  function carveRoom(map, room, TILE) {
    const ft = room.type === 'saferoom' ? TILE.SAFE_FLOOR : room.type === 'entrance' ? TILE.ENTRANCE : TILE.FLOOR;
    for (let dy = 0; dy < room.h; dy++) for (let dx = 0; dx < room.w; dx++) map[room.y + dy][room.x + dx] = ft;
    if (room.type === 'generator') map[room.y + 1][room.x + (room.w >> 1)] = TILE.TERMINAL;
    if (room.type === 'elevator') map[room.y + (room.h >> 1)][room.x + (room.w >> 1)] = TILE.EXIT;
  }

  function carveCorridor(map, x1, y1, x2, y2, TILE) {
    let cx = x1, cy = y1;
    if (Math.random() > 0.5) {
      while (cx !== x2) { carveWide(map, cx, cy, TILE); cx += cx < x2 ? 1 : -1; }
      while (cy !== y2) { carveWide(map, cx, cy, TILE); cy += cy < y2 ? 1 : -1; }
    } else {
      while (cy !== y2) { carveWide(map, cx, cy, TILE); cy += cy < y2 ? 1 : -1; }
      while (cx !== x2) { carveWide(map, cx, cy, TILE); cx += cx < x2 ? 1 : -1; }
    }
    carveWide(map, cx, cy, TILE);
  }

  function connectRooms(map, rooms, TILE) {
    for (let i = 0; i < rooms.length; i++)
      for (let j = i + 1; j < rooms.length; j++) {
        const a = rooms[i], b = rooms[j];
        if ((Math.abs(a.gx - b.gx) === 1 && a.gy === b.gy) || (Math.abs(a.gy - b.gy) === 1 && a.gx === b.gx))
          carveCorridor(map, a.cx, a.cy, b.cx, b.cy, TILE);
      }
    for (let i = 0; i < 3; i++) { const a = RC.Utils.pick(rooms), b = RC.Utils.pick(rooms); if (a !== b) carveCorridor(map, a.cx, a.cy, b.cx, b.cy, TILE); }
  }

  function openDoorways(map, rooms, TILE) {
    const W = RC.CFG.MAP_W, H = RC.CFG.MAP_H, doors = [];
    rooms.forEach(room => {
      const edges = [];
      for (let dx = 0; dx < room.w; dx++) { edges.push([room.x + dx, room.y - 1]); edges.push([room.x + dx, room.y + room.h]); }
      for (let dy = 0; dy < room.h; dy++) { edges.push([room.x - 1, room.y + dy]); edges.push([room.x + room.w, room.y + dy]); }
      edges.forEach(([ox, oy]) => { if (ox >= 0 && ox < W && oy >= 0 && oy < H && map[oy][ox] === TILE.CORRIDOR) map[oy][ox] = TILE.DOOR_OPEN; });
    });
    return doors;
  }

  function placeHazards(map, rooms, TILE, chance) {
    const hazards = [];
    rooms.forEach(room => {
      if (room.type === 'entrance' || room.type === 'saferoom') return;
      for (let dy = 1; dy < room.h - 1; dy++)
        for (let dx = 1; dx < room.w - 1; dx++) {
          const tx = room.x + dx, ty = room.y + dy;
          if (map[ty][tx] !== TILE.FLOOR) continue;
          if (Math.random() < chance) {
            const type = Math.random() < 0.5 ? TILE.HAZARD_STEAM : TILE.HAZARD_ELECTRIC;
            map[ty][tx] = type;
            hazards.push({ x: tx, y: ty, type, timer: Math.random() * 3, period: 2 + Math.random() * 3, active: false, dmg: type === TILE.HAZARD_STEAM ? 5 : 8 });
          }
        }
    });
    return hazards;
  }

  function safePos(map, room, ts) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const tx = room.x + RC.Utils.randInt(1, room.w - 2);
      const ty = room.y + RC.Utils.randInt(1, room.h - 2);
      if (RC.CFG.PASSABLE.has(map[ty][tx])) return { x: tx * ts + ts / 2, y: ty * ts + ts / 2 };
    }
    return { x: (room.x + (room.w >> 1)) * ts + ts / 2, y: (room.y + (room.h >> 1)) * ts + ts / 2 };
  }

  function placeItems(map, rooms, lvl) {
    const C = RC.CFG, ts = C.TILE_SIZE, items = [];
    const pcRooms = rooms.filter(r => ['storage', 'control', 'dormitory', 'corridor_room'].includes(r.type));
    RC.Utils.shuffle(pcRooms);
    for (let i = 0; i < C.TARGET_CELLS && i < pcRooms.length; i++) {
      const p = safePos(map, pcRooms[i], ts);
      items.push({ type: 'POWERCELL', x: p.x, y: p.y, collected: false });
    }
    const kcRoom = rooms.find(r => r.type === 'control') || RC.Utils.pick(rooms.filter(r => r.type !== 'entrance' && r.type !== 'elevator'));
    if (kcRoom) { const p = safePos(map, kcRoom, ts); items.push({ type: 'KEYCARD', x: p.x, y: p.y, collected: false }); }
    const sup = rooms.filter(r => r.type !== 'entrance' && r.type !== 'elevator');
    for (let i = 0; i < lvl.battery; i++) { const r = RC.Utils.pick(sup); const p = safePos(map, r, ts); items.push({ type: 'BATTERY', x: p.x, y: p.y, collected: false }); }
    for (let i = 0; i < lvl.medkit; i++) { const r = RC.Utils.pick(sup); const p = safePos(map, r, ts); items.push({ type: 'MEDKIT', x: p.x, y: p.y, collected: false }); }
    return items;
  }

  function placeHardKeys(map, rooms, count) {
    const ts = RC.CFG.TILE_SIZE, keys = [];
    const allRooms = rooms.filter(r => r.type !== 'entrance');
    RC.Utils.shuffle(allRooms);
    for (let i = 0; i < count; i++) {
      const r = allRooms[i % allRooms.length];
      const p = safePos(map, r, ts);
      keys.push({ type: 'HARDKEY', x: p.x, y: p.y, collected: false });
    }
    return keys;
  }

  function placeChests(map, rooms, bonfirePositions, count) {
    const C = RC.CFG, ts = C.TILE_SIZE, chests = [];
    const valid = rooms.filter(r => ['storage', 'control', 'dormitory', 'corridor_room'].includes(r.type));
    RC.Utils.shuffle(valid);
    for (let i = 0; i < count && i < valid.length; i++) {
      const p = safePos(map, valid[i], ts);
      let ok = true;
      for (const bp of bonfirePositions) if (RC.Utils.dist(p.x, p.y, bp.x, bp.y) < ts * 3) { ok = false; break; }
      if (!ok) continue;
      chests.push({ x: p.x, y: p.y, opened: false, buffId: RC.Buffs.randomId(), glowTimer: 0 });
    }
    return chests;
  }

  function placeBonfires(rooms) {
    const ts = RC.CFG.TILE_SIZE, bfs = [];
    const entrance = rooms.find(r => r.type === 'entrance');
    if (entrance) bfs.push({ x: (entrance.x + (entrance.w >> 1) + 1) * ts + ts / 2, y: (entrance.y + (entrance.h >> 1)) * ts + ts / 2, lit: true, id: 0, roomType: 'entrance' });
    const safe = rooms.find(r => r.type === 'saferoom');
    if (safe) bfs.push({ x: (safe.x + (safe.w >> 1)) * ts + ts / 2, y: (safe.y + (safe.h >> 1)) * ts + ts / 2, lit: false, id: 1, roomType: 'saferoom' });
    const late = rooms.filter(r => ['control', 'storage', 'dormitory'].includes(r.type) && r.gx >= 2);
    const lr = late.length > 0 ? RC.Utils.pick(late) : rooms.find(r => r.type === 'generator');
    if (lr) bfs.push({ x: (lr.x + (lr.w >> 1)) * ts + ts / 2, y: (lr.y + (lr.h >> 1)) * ts + ts / 2, lit: false, id: 2, roomType: lr.type });
    return bfs;
  }

  function findRoomAt(rooms, tx, ty) { for (const r of rooms) if (tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h) return r; return null; }

  RC.MapGen = {
    generate(floorIndex, hardMode) {
      floorIndex = floorIndex || 0;
      const C = RC.CFG, TILE = C.TILE;
      const lvl = C.LEVELS[floorIndex] || C.LEVELS[0];
      const map = createGrid(C.MAP_W, C.MAP_H, TILE.WALL);
      const rooms = generateRooms(C);
      assignRoomTypes(rooms);
      rooms.forEach(r => carveRoom(map, r, TILE));
      connectRooms(map, rooms, TILE);
      const doors = openDoorways(map, rooms, TILE);
      const hazards = placeHazards(map, rooms, TILE, lvl.hazardChance);
      const bonfires = placeBonfires(rooms);
      const items = placeItems(map, rooms, lvl);
      const chests = placeChests(map, rooms, bonfires, lvl.chests);
      const hardKeys = hardMode ? placeHardKeys(map, rooms, C.HARD_KEYS_PER_FLOOR) : [];
      const entrance = rooms.find(r => r.type === 'entrance');
      const elevator = rooms.find(r => r.type === 'elevator');
      const generator = rooms.find(r => r.type === 'generator');
      const ts = C.TILE_SIZE;
      return {
        grid: map, rooms, doors, hazards, items, chests, bonfires, hardKeys,
        floorIndex, hardMode: !!hardMode,
        playerStart: { x: entrance.cx * ts + ts / 2, y: entrance.cy * ts + ts / 2 },
        exitPos: { x: elevator.cx * ts + ts / 2, y: elevator.cy * ts + ts / 2 },
        terminalPos: generator ? { x: generator.cx * ts + ts / 2, y: (generator.y + 1) * ts + ts / 2 } : { x: elevator.cx * ts + ts / 2, y: elevator.cy * ts + ts / 2 },
        explored: createGrid(C.MAP_W, C.MAP_H, false),
        entrance, elevator, generator,
        generatorPowered: false, lastCheckpointId: 0,
        liveDrops: [], dropTimer: C.DROP_INTERVAL_MIN + Math.random() * (C.DROP_INTERVAL_MAX - C.DROP_INTERVAL_MIN),
        findRoomAt(tx, ty) { return findRoomAt(rooms, tx, ty); }
      };
    }
  };
})();
