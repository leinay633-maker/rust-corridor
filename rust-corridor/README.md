# Rust Corridor / 锈蚀回廊

A dark neon-industrial survival-exploration 2D web game. Pure HTML/CSS/JavaScript.

## How to Run

1. **Double-click** `index.html`, or
2. Use any local static server (`npx serve .`, VS Code Live Server, etc.)

No build tools, frameworks, or internet required.

## Controls

| Key | Action |
|-----|--------|
| WASD / Arrows | Move |
| Mouse | Aim flashlight |
| F / Space | Toggle flashlight |
| E | Interact / Pick up |
| Shift | Sprint (generates noise) |
| Esc | Pause |

## Objective

1. Explore the abandoned facility
2. Find **3 Power Cells**
3. Activate the **Generator Terminal**
4. Reach the **Elevator** to evacuate

## New Features

### Bonfires & Checkpoints
- 3 bonfires in the facility (Entry Hall, Safe Room, late-game room)
- Resting at a bonfire: fully heals, recharges battery, clears stress, resets all enemies, saves progress
- On death: return to last bonfire instead of full restart
- Closing the game and reopening: "Continue" button loads last save

### Chests & Power-ups
- 5 chests with powerful buffs:
  - **Overclock** — +60% move speed (20s)
  - **Phase Shell** — Invulnerability (20s)
  - **Stasis Burst** — Freeze all enemies (10.5s)
  - **Ion Surge** — Full battery + no drain (20s)
  - **Trauma Purge** — Instant +45 HP, -40 stress

### Random Drops
- Every 35–45 seconds, a temporary power-up spawns on explored tiles
- Drops disappear after 20 seconds; max 2 on map at once
- Same buff pool as chests, but 20% shorter duration

### Minimap
- Top-right corner, shows explored tiles, player, bonfires, chests, exit
- Does not reveal enemies

### Internationalization
- Default Chinese (zh-CN), toggle to English (en-US) on title/pause screen
- Language preference saved to localStorage

## Threats

- **Stalkers** (orange) — Patrol, chase on sight (nerfed vision/speed)
- **Listeners** (purple) — React to noise
- **Moths** (green) — Attracted to flashlight
- Steam vents & electrical hazards

## Project Structure

```
rust-corridor/
├── index.html
├── README.md
├── css/style.css
├── js/
│   ├── config.js       Constants, quality, colors
│   ├── utils.js        Math, pathfinding, collision
│   ├── i18n.js         Internationalization (zh-CN / en-US)
│   ├── input.js        Keyboard & mouse input
│   ├── audio.js        Procedural audio (Web Audio API)
│   ├── buffs.js        Buff system (chests & drops)
│   ├── save.js         Checkpoint save/load (localStorage)
│   ├── sprites.js      4-direction procedural sprite system
│   ├── minimap.js      Minimap rendering
│   ├── mapgen.js       Procedural map + chests + bonfires
│   ├── player.js       Player entity + interaction
│   ├── enemies.js      Enemy AI (Stalker/Listener/Moth)
│   ├── renderer.js     3-layer neon rendering + lighting
│   ├── ui.js           HUD + menus (i18n-driven)
│   └── game.js         State machine + main loop
└── assets/audio/       Optional background music
```
