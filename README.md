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

## Enemies & Rotating Bosses

| Enemy | Base Score | Behavior |
|-------|------------|----------|
| Ronin | +10 | Fast melee fighter, active from Wave 1 |
| Archer | +20 | Fires arrows from range and retreats while reloading, unlocked at Wave 2 |
| Necromancer | +30 | Casts dark skulls from distance, unlocked at Wave 3 |
| Paladin | +40 | Armored 2-HP warrior with hit-stagger, unlocked at Wave 4 |

Every 5th wave in Classic mode (or **every single wave** in the dedicated **BOSS FIGHTS** mode from the Main Menu) features a Boss Fight with custom twilight atmosphere, a Boss HP bar, Phase 2 Enrage at ≤50% HP, and a 3-item victory loot shower. In **BOSS FIGHTS** mode, bosses spawn in randomized order and **each boss type upgrades independently** (`MK.2`, `MK.3`…) every time that same boss returns — gaining extra HP, speed, faster cooldowns, and upgraded attack patterns:

| Wave (Classic) | Boss | Signature Mechanics & `MK.2+` Upgrades |
|------|------|---------------------|
| 5, 25… | **Shadow Ronin** (+150) | Shadow-step dash, 2-hit slash combo, Phase 2 Shadow Blink behind you (`MK.2+`: earlier blink & 3-hit enraged combo) |
| 10, 30… | **Deadeye Archer** (+180) | 3–4 arrow rapid volleys (reflectable!), evasive backflip (`MK.2+`: +1–2 extra faster arrows per volley) |
| 15, 35… | **Arch-Necromancer** (+210) | Multi-skull barrages & summons minions (`ARISE!`) (`MK.2+`: extra skulls, faster double summons & archer summons) |
| 20, 40… | **Iron Paladin** (+250) | Armored tank with ground fiery Shockwave Slams & Phase 2 Enrage (`MK.2+`: faster twin shockwaves on every slam) |

## Features

- 12-layer parallax forest background with ambient drifting fireflies, Boss twilight tints, and FPS-independent `delta`-time physics
- Edge-to-edge **Fullscreen** mode with adaptive viewport sizing (zero black bars on 16:9, 16:10, and ultrawide screens)
- Procedural Web Audio API SFX synthesizer (no external audio assets required)
- Combat game feel: hitstop freeze, camera shake, impact sparks, blood bursts, run dust, dash afterimages, red damage vignette
- Shield stamina, Guard Break, and **Perfect Parry** (stuns melee attackers & reflects projectiles back at enemies)
- **Dash** on `E` / `Ctrl` with invincibility frames and HUD cooldown bar
- **Combo multiplier** (`x2`–`x5`) with decay timer and floating score popups
- **Upgraded enemy drops** (arc pop-up bounce, magnetic pull, floating labels):
  - **Heart**: `+1 HP` (or `+50 × combo` bonus at max HP)
  - **Fire Blade** (9s): faster 2-damage strikes that launch piercing Flame Waves
  - **Aegis Shield** (9s): infinite shield stamina + wider Perfect Parry window
  - **Swift Haste** (9s): +35% speed, half Dash cooldown, and electric dash-through damage
  - **Nova Bomb** (instant): shockwave blast clearing all enemy projectiles and stunning/damaging all foes
  - **Gold Relic** (instant): `+75 × combo` bonus points and combo extension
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
