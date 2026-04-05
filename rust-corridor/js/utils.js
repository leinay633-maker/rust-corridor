(function () {
  'use strict';
  const RC = window.RC;

  const Utils = {
    clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; },
    lerp(a, b, t) { return a + (b - a) * t; },
    dist(x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1; return Math.sqrt(dx * dx + dy * dy); },
    angle(x1, y1, x2, y2) { return Math.atan2(y2 - y1, x2 - x1); },
    randInt(lo, hi) { if (hi < lo) hi = lo; return (Math.random() * (hi - lo + 1) | 0) + lo; },
    randFloat(lo, hi) { return Math.random() * (hi - lo) + lo; },
    pick(arr) { return arr[Math.random() * arr.length | 0]; },
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.random() * (i + 1) | 0;
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },

    normAngle(a) {
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return a;
    },

    inCone(px, py, ox, oy, dir, halfAng, range) {
      const d = Utils.dist(px, py, ox, oy);
      if (d > range) return false;
      const a = Math.atan2(py - oy, px - ox);
      return Math.abs(Utils.normAngle(a - dir)) <= halfAng;
    },

    tilePassable(map, tx, ty) {
      const C = RC.CFG;
      if (tx < 0 || ty < 0 || tx >= C.MAP_W || ty >= C.MAP_H) return false;
      return C.PASSABLE.has(map[ty][tx]);
    },

    worldToTile(wx, wy) {
      const ts = RC.CFG.TILE_SIZE;
      return [wx / ts | 0, wy / ts | 0];
    },

    tileCenter(tx, ty) {
      const ts = RC.CFG.TILE_SIZE;
      return [tx * ts + ts / 2, ty * ts + ts / 2];
    },

    canMoveTo(map, x, y, r) {
      const ts = RC.CFG.TILE_SIZE;
      const offsets = [[-r, -r], [r, -r], [-r, r], [r, r]];
      for (const [dx, dy] of offsets) {
        const tx = (x + dx) / ts | 0;
        const ty = (y + dy) / ts | 0;
        if (!Utils.tilePassable(map, tx, ty)) return false;
      }
      return true;
    },

    bfs(map, sx, sy, ex, ey, maxSteps) {
      const C = RC.CFG;
      maxSteps = maxSteps || 60;
      if (sx === ex && sy === ey) return [];
      const W = C.MAP_W;
      const key = (x, y) => x + y * W;
      const queue = [[sx, sy]];
      const from = new Map();
      from.set(key(sx, sy), null);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      let head = 0, steps = 0;
      while (head < queue.length && steps < maxSteps * 12) {
        const [cx, cy] = queue[head++];
        steps++;
        if (cx === ex && cy === ey) {
          const path = [];
          let cur = [ex, ey];
          while (cur) { path.unshift(cur); cur = from.get(key(cur[0], cur[1])); }
          return path.slice(1);
        }
        for (const [dx, dy] of dirs) {
          const nx = cx + dx, ny = cy + dy;
          const k = key(nx, ny);
          if (from.has(k)) continue;
          if (!Utils.tilePassable(map, nx, ny)) continue;
          from.set(k, [cx, cy]);
          queue.push([nx, ny]);
        }
      }
      return null;
    },

    lineOfSight(map, x1, y1, x2, y2) {
      const ts = RC.CFG.TILE_SIZE;
      let tx = x1 / ts | 0, ty = y1 / ts | 0;
      const ex = x2 / ts | 0, ey = y2 / ts | 0;
      const dx = Math.abs(ex - tx), dy = Math.abs(ey - ty);
      const sx = tx < ex ? 1 : -1, sy = ty < ey ? 1 : -1;
      let err = dx - dy;
      for (let i = 0; i < 200; i++) {
        if (map[ty] && map[ty][tx] === RC.CFG.TILE.WALL) return false;
        if (tx === ex && ty === ey) return true;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; tx += sx; }
        if (e2 < dx) { err += dx; ty += sy; }
      }
      return false;
    },

    createCanvas(w, h) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      return c;
    }
  };

  RC.Utils = Utils;
})();
