(function () {
  'use strict';
  const RC = window.RC = window.RC || {};

  let mmCanvas, mmCtx;
  const SCALE = 3;
  let mmW, mmH;

  function init() {
    const C = RC.CFG;
    mmW = C.MAP_W * SCALE;
    mmH = C.MAP_H * SCALE;
    mmCanvas = document.createElement('canvas');
    mmCanvas.width = mmW;
    mmCanvas.height = mmH;
    mmCtx = mmCanvas.getContext('2d');
  }

  function render(ctx, mapData, player, screenW) {
    if (!mmCanvas) init();
    const C = RC.CFG;
    const TILE = C.TILE;
    const explored = mapData.explored;
    const grid = mapData.grid;
    const mc = mmCtx;

    mc.fillStyle = '#080a10';
    mc.fillRect(0, 0, mmW, mmH);

    for (let ty = 0; ty < C.MAP_H; ty++) {
      for (let tx = 0; tx < C.MAP_W; tx++) {
        if (!explored[ty][tx]) continue;
        const tile = grid[ty][tx];
        const sx = tx * SCALE, sy = ty * SCALE;
        switch (tile) {
          case TILE.WALL:
            mc.fillStyle = '#0c1018';
            break;
          case TILE.FLOOR: case TILE.CORRIDOR: case TILE.ENTRANCE:
          case TILE.DOOR: case TILE.DOOR_OPEN: case TILE.DOOR_LOCKED:
          case TILE.HAZARD_STEAM: case TILE.HAZARD_ELECTRIC:
            mc.fillStyle = '#344058';
            break;
          case TILE.SAFE_FLOOR:
            mc.fillStyle = '#2a4a30';
            break;
          case TILE.EXIT:
            mc.fillStyle = mapData.generatorPowered ? '#20aa50' : '#205030';
            break;
          case TILE.TERMINAL:
            mc.fillStyle = '#208040';
            break;
          default:
            mc.fillStyle = '#2a3040';
        }
        mc.fillRect(sx, sy, SCALE, SCALE);
      }
    }

    if (mapData.bonfires) {
      mapData.bonfires.forEach(function (b) {
        const bx = Math.floor(b.x / C.TILE_SIZE);
        const by = Math.floor(b.y / C.TILE_SIZE);
        if (!explored[by] || !explored[by][bx]) return;
        mc.fillStyle = b.lit ? '#ff8800' : '#664422';
        mc.shadowColor = b.lit ? '#ff6600' : '#000';
        mc.shadowBlur = b.lit ? 6 : 0;
        mc.fillRect(bx * SCALE - 2, by * SCALE - 2, SCALE + 4, SCALE + 4);
        mc.shadowBlur = 0;
      });
    }

    if (mapData.chests) {
      mapData.chests.forEach(function (c) {
        if (c.opened) return;
        const cx = Math.floor(c.x / C.TILE_SIZE);
        const cy = Math.floor(c.y / C.TILE_SIZE);
        if (!explored[cy] || !explored[cy][cx]) return;
        mc.fillStyle = '#ffea00';
        mc.fillRect(cx * SCALE, cy * SCALE, SCALE, SCALE);
      });
    }

    var genRoom = mapData.generator;
    if (genRoom) {
      var gcx = genRoom.cx, gcy = genRoom.cy;
      if (explored[gcy] && explored[gcy][gcx]) {
        var tPulse = 0.7 + Math.sin(Date.now() / 300) * 0.3;
        mc.fillStyle = mapData.generatorPowered ? '#22aa44' : '#40ee70';
        mc.shadowColor = '#40ee70'; mc.shadowBlur = 8 * tPulse;
        mc.fillRect(gcx * SCALE - 3, gcy * SCALE - 3, SCALE + 6, SCALE + 6);
        mc.shadowBlur = 0;
        if (!mapData.generatorPowered) {
          mc.strokeStyle = '#40ee70'; mc.lineWidth = 1;
          mc.strokeRect(gcx * SCALE - 4, gcy * SCALE - 4, SCALE + 8, SCALE + 8);
        }
      }
    }

    var exitRoom = mapData.elevator;
    if (exitRoom) {
      var ecx = exitRoom.cx, ecy = exitRoom.cy;
      if (explored[ecy] && explored[ecy][ecx]) {
        var ePulse = 0.7 + Math.sin(Date.now() / 350) * 0.3;
        mc.fillStyle = mapData.generatorPowered ? '#39ff14' : '#306040';
        mc.shadowColor = mapData.generatorPowered ? '#39ff14' : '#306040';
        mc.shadowBlur = mapData.generatorPowered ? 10 * ePulse : 4;
        mc.fillRect(ecx * SCALE - 3, ecy * SCALE - 3, SCALE + 6, SCALE + 6);
        mc.shadowBlur = 0;
        if (mapData.generatorPowered) {
          mc.strokeStyle = '#39ff14'; mc.lineWidth = 1;
          mc.strokeRect(ecx * SCALE - 5, ecy * SCALE - 5, SCALE + 10, SCALE + 10);
        }
      }
    }

    const ptx = Math.floor(player.x / C.TILE_SIZE);
    const pty = Math.floor(player.y / C.TILE_SIZE);
    mc.fillStyle = '#00e5ff';
    mc.shadowColor = '#00e5ff';
    mc.shadowBlur = 4;
    mc.fillRect(ptx * SCALE - 1, pty * SCALE - 1, SCALE + 2, SCALE + 2);
    mc.shadowBlur = 0;

    const drawW = Math.min(200, mmW);
    const drawH = Math.min(160, mmH);
    const offX = RC.Utils.clamp(ptx * SCALE - drawW / 2, 0, Math.max(0, mmW - drawW));
    const offY = RC.Utils.clamp(pty * SCALE - drawH / 2, 0, Math.max(0, mmH - drawH));

    const destX = screenW - drawW - 10;
    const destY = 10;

    ctx.fillStyle = 'rgba(6,8,12,0.8)';
    ctx.fillRect(destX - 2, destY - 2, drawW + 4, drawH + 4);
    ctx.strokeStyle = '#1a2a2a';
    ctx.lineWidth = 1;
    ctx.strokeRect(destX - 2, destY - 2, drawW + 4, drawH + 4);

    ctx.drawImage(mmCanvas, offX, offY, drawW, drawH, destX, destY, drawW, drawH);

    ctx.strokeStyle = '#0a3a3a';
    ctx.lineWidth = 1;
    ctx.strokeRect(destX, destY, drawW, drawH);
  }

  RC.Minimap = { init: init, render: render };
})();
