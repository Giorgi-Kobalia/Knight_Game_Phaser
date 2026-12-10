# Knight Blade — Phaser 3

A side-scrolling 2D action combat game built with **Phaser 3**, **TypeScript**, and **Vite**.

## Gameplay

Play as a knight defending the forest against escalating waves of enemies and bosses. Time your shield for **Perfect Parries** to stun melee foes and reflect arrows and skulls back at attackers, dash through crowds with `E` or `Ctrl`, and chain kills for score multipliers.

### Controls

| Input | Action |
|-------|--------|
| `A` / `D` or `←` / `→` | Move left / right |
| `Space` or `LMB` (also `F` / `J`) | Sword Attack |
| `Shift` or `RMB` | Shield & Perfect Parry (raise right before impact) |
| `E` or `Ctrl` | Dash (invincibility frames, passes through enemies) |
| `Esc` / `P` | Pause |
| `M` | Toggle Sound Effects |
| `R` / `Enter` | Play Again (on Game Over) |

## Enemies & Bosses

| Enemy | Base Score | Behavior |
|-------|------------|----------|
| Ronin | +10 | Fast melee fighter, active from Wave 1 |
| Archer | +20 | Fires arrows from range and retreats while reloading, unlocked at Wave 2 |
| Necromancer | +30 | Casts dark skulls from distance, unlocked at Wave 3 |
| Paladin | +40 | Armored 2-HP warrior with hit-stagger, unlocked at Wave 4 |
| Iron Paladin (Boss) | +150 | Multi-HP boss every 5th wave with Phase 2 Enrage at ≤50% HP |

## Features

- 12-layer parallax forest background with ambient drifting fireflies and FPS-independent `delta`-time physics
- Edge-to-edge **Fullscreen** mode with adaptive viewport sizing (zero black bars on 16:9, 16:10, and ultrawide screens)
- Procedural Web Audio API SFX synthesizer (no external audio assets required)
- Combat game feel: hitstop freeze, camera shake, impact sparks, blood bursts, run dust, dash afterimages, red damage vignette
- Shield stamina, Guard Break, and **Perfect Parry** (stuns melee attackers & reflects projectiles back at enemies)
- **Dash** on `E` / `Ctrl` with invincibility frames and HUD cooldown bar
- **Combo multiplier** (`x2`–`x5`) with decay timer and floating score popups
- **Enemy drops**: Heart (`+1 HP`, up to 5), Fire Blade (faster 2-damage strikes), Aegis Shield (infinite stamina)
- Wave progression, Boss HP bar, and offscreen enemy edge indicators
- Title menu, Pause overlay, and Game Over summary screen with persistent high score & best wave (`localStorage`)

## Tech Stack

- [Phaser 3](https://phaser.io/) v3.88
- TypeScript 5.7
- Vite 6.2

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Build & Deployment

```bash
npm run build
```

Pushes to `main` automatically build and deploy `./dist` to GitHub Pages via [`.github/workflows/static.yml`](.github/workflows/static.yml).
