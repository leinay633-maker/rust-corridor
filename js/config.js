(function () {
  'use strict';
  const RC = window.RC = window.RC || {};

  const TILE = {
    WALL: 0, FLOOR: 1, CORRIDOR: 2, DOOR: 3, DOOR_LOCKED: 4,
    HAZARD_STEAM: 5, HAZARD_ELECTRIC: 6, EXIT: 7, ENTRANCE: 8,
    SAFE_FLOOR: 9, DOOR_OPEN: 10, TERMINAL: 11
  };

  const PASSABLE = new Set([
    TILE.FLOOR, TILE.CORRIDOR, TILE.DOOR, TILE.DOOR_LOCKED, TILE.DOOR_OPEN,
    TILE.HAZARD_STEAM, TILE.HAZARD_ELECTRIC, TILE.EXIT, TILE.ENTRANCE,
    TILE.SAFE_FLOOR, TILE.TERMINAL
  ]);

  const COLORS = {
    BG: '#030406',
    WALL: '#060810', WALL_MID: '#080b14', WALL_TOP: '#0c1018', WALL_EDGE: '#04060a',
    WALL_NEON: '#00e5ff', WALL_NEON_DIM: 'rgba(0,229,255,0.06)',
    FLOOR: '#1c2230', FLOOR_LINE: '#283040', FLOOR_STAIN: 'rgba(25,35,28,0.25)',
    CORRIDOR: '#182028', CORRIDOR_LIGHT: '#ffab00', CORRIDOR_STRIP: 'rgba(0,229,255,0.06)',
    DOOR: '#3a3520', DOOR_LOCKED: '#4a1a1a', DOOR_FRAME: '#28241a',
    DOOR_IND_OPEN: '#39ff14', DOOR_IND_LOCK: '#ff1744',
    SAFE_FLOOR: '#1a2a1c', SAFE_GLOW: 'rgba(57,255,20,0.10)',
    STEAM: '#182820', ELECTRIC: '#161a2a',
    EXIT_FLOOR: '#162e20', EXIT_GLOW: 'rgba(57,255,20,0.22)',
    TERM_FLOOR: '#162818', TERM_GLOW: 'rgba(57,255,20,0.15)',
    NEON_CYAN: '#00e5ff', NEON_GREEN: '#39ff14', NEON_AMBER: '#ffab00',
    NEON_RED: '#ff1744', NEON_VIOLET: '#aa00ff', NEON_YELLOW: '#ffea00',
    SODIUM: '#ffab00', COLD_WHITE: '#c8d8e8', DANGER_RED: '#ff1744',
    PLAYER_FILL: '#4a7a9a', PLAYER_STROKE: '#80c0e0',
    STALKER: '#8a3322', LISTENER: '#5a3570', MOTH: '#2a7a50',
    LURKER: '#4a4a60', WARDEN: '#6a2a2a',
    STALKER_EYE: '#ff3322', LISTENER_EYE: '#cc88ff', MOTH_EYE: '#66ffaa',
    LURKER_EYE: '#ffffff', WARDEN_EYE: '#ff4444',
    BATTERY: '#ffea00', MEDKIT: '#39ff14', POWERCELL: '#00e5ff', KEYCARD: '#ffab00',
    HARDKEY: '#ff44aa',
    CHEST: '#ffea00', CHEST_OPEN: '#5a5040',
    BONFIRE_LIT: '#ff6600', BONFIRE_UNLIT: '#3a2a1a',
    DROP_GLOW: '#aa00ff',
    HUD_BG: 'rgba(6,8,14,0.92)', HUD_BORDER: '#1a2a2a',
    HUD_TEXT: '#8aaa9a', HUD_ACCENT: '#00e5ff', HUD_WARN: '#ff1744',
    HUD_HEALTH: '#39ff14', HUD_BATTERY_COL: '#ffea00', HUD_STRESS: '#ff1744',
    HUD_STAMINA: '#00e5ff',
    DARKNESS: 'rgba(3,4,8,0.72)',
    EXPLORED_DIM: 'rgba(255,255,255,0.14)',
    VIGNETTE_OUTER: 'rgba(0,0,0,0.55)'
  };

  const PLAYER = {
    SPEED: 128, SPRINT_SPEED: 210, RADIUS: 6,
    MAX_HEALTH: 100, MAX_BATTERY: 100, MAX_STRESS: 100,
    MAX_STAMINA: 100, STAMINA_DRAIN: 25, STAMINA_REGEN: 18,
    STAMINA_REGEN_DELAY: 0.8, STAMINA_RESUME_THRESHOLD: 25,
    BATTERY_DRAIN: 9,
    STRESS_DARK: 0.5, STRESS_ENEMY_NEAR: 1.5, STRESS_CHASE: 3.5,
    STRESS_SAFE: -2.5, STRESS_LIGHT: -0.3, STRESS_IDLE: -0.15,
    FLASHLIGHT_RANGE: 252, FLASHLIGHT_ANGLE: Math.PI * 0.28, FLASHLIGHT_MIN_RANGE: 100,
    SPRINT_NOISE: 200, INTERACT_DIST: 44, HIT_INVULN: 0.8
  };

  const ENEMY = {
    RADIUS: 10,
    STALKER: { SPEED: 55, CHASE_SPEED: 115, VISION_RANGE: 152, VISION_ANGLE: Math.PI / 3, VISION_DARK_MULT: 0.45, VISION_FLASHLIGHT_MULT: 1.6, DMG: 18, ATK_CD: 1.0, ALERT_T: 1.8, LOSE_T: 3.5 },
    LISTENER: { SPEED: 35, CHASE_SPEED: 165, HEAR_RANGE: 90, HEAR_SPRINT_MULT: 1.3, DMG: 14, ATK_CD: 0.7, ALERT_T: 1.2, LOSE_T: 4.5 },
    MOTH: { SPEED: 28, CHASE_SPEED: 110, LIGHT_RANGE: 260, DMG: 10, ATK_CD: 0.5, WANDER_INTERVAL: 3 },
    LURKER: { SPEED: 0, CHASE_SPEED: 200, TRIGGER_RANGE: 80, TRIGGER_LIGHT_RANGE: 140, DMG: 22, ATK_CD: 0.9, ALERT_T: 0.4, LOSE_T: 2.5 },
    WARDEN: { SPEED: 30, CHASE_SPEED: 75, VISION_RANGE: 220, VISION_ANGLE: Math.PI / 2.5, VISION_DARK_MULT: 0.6, VISION_FLASHLIGHT_MULT: 1.4, DMG: 28, ATK_CD: 1.5, ALERT_T: 1.0, LOSE_T: 6 }
  };

  const ITEMS = {
    BATTERY:   { id: 'BATTERY',   val: 30, glow: '#ffea00', radius: 6 },
    MEDKIT:    { id: 'MEDKIT',    val: 25, glow: '#39ff14', radius: 6 },
    POWERCELL: { id: 'POWERCELL', val: 1,  glow: '#00e5ff', radius: 8 },
    KEYCARD:   { id: 'KEYCARD',   val: 1,  glow: '#ffab00', radius: 7 },
    HARDKEY:   { id: 'HARDKEY',   val: 1,  glow: '#ff44aa', radius: 7 }
  };

  const QUALITY = { particles: true, maxParticles: 120, fogLayers: 2, noiseAlpha: 0.02, lightRays: 36, vignette: true, screenShake: true, glowEffects: true };

  const LEVELS = [
    { floor: 1, hazardChance: 0.08, enemies: { stalker: 3, listener: 2, moth: 2, lurker: 0, warden: 0 }, battery: 5, medkit: 3, chests: 5 },
    { floor: 2, hazardChance: 0.10, enemies: { stalker: 3, listener: 2, moth: 3, lurker: 0, warden: 0 }, battery: 5, medkit: 3, chests: 4 },
    { floor: 3, hazardChance: 0.12, enemies: { stalker: 3, listener: 2, moth: 2, lurker: 2, warden: 0 }, battery: 4, medkit: 3, chests: 4 },
    { floor: 4, hazardChance: 0.14, enemies: { stalker: 4, listener: 2, moth: 2, lurker: 3, warden: 0 }, battery: 4, medkit: 2, chests: 3 },
    { floor: 5, hazardChance: 0.16, enemies: { stalker: 3, listener: 2, moth: 2, lurker: 2, warden: 1 }, battery: 4, medkit: 2, chests: 3 },
    { floor: 6, hazardChance: 0.18, enemies: { stalker: 3, listener: 3, moth: 2, lurker: 3, warden: 2 }, battery: 3, medkit: 2, chests: 3 },
    { floor: 7, hazardChance: 0.22, enemies: { stalker: 4, listener: 3, moth: 3, lurker: 3, warden: 2 }, battery: 3, medkit: 2, chests: 3 }
  ];

  RC.CFG = {
    TILE_SIZE: 32, MAP_W: 72, MAP_H: 52,
    TILE, PASSABLE, COLORS, PLAYER, ENEMY, ITEMS,
    quality: QUALITY, isMobile: false,
    TARGET_CELLS: 3, TOTAL_FLOORS: 7, LEVELS,
    HARD_KEYS_PER_FLOOR: 7,
    CAMERA_LERP: 0.08, FONT: '"Courier New", Courier, monospace',
    BONFIRE_COUNT: 3,
    DROP_INTERVAL_MIN: 35, DROP_INTERVAL_MAX: 45, DROP_MAX_ACTIVE: 2, DROP_LIFETIME: 20, DROP_DURATION_MULT: 0.8,
    SAVE_KEY: 'rc_save_v3'
  };
})();
