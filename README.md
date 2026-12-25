<div align="center">

# 🎯 Last One Standing

**A browser-based 3D Multiplayer & Offline Solo Battle Royale Web Game**

[![CI/CD — Verify, Build & Deploy Frontend](https://github.com/sarthak03dot/Last-Alive/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/sarthak03dot/Last-Alive/actions/workflows/ci-cd.yml)
[![Play Live Demo](https://img.shields.io/badge/Play%20Live-GitHub%20Pages-fbbf24?style=flat&logo=github)](https://sarthak03dot.github.io/Last-Alive/)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-10b981?style=flat&logo=node.js)](https://nodejs.org/)
[![Three.js](https://img.shields.io/badge/Three.js-R3F-38bdf8?style=flat&logo=threedotjs)](https://threejs.org/)

<img src="./docs/preview-banner.jpg" alt="Last One Standing 3D Battle Royale Preview" width="100%" />

### 🔗 Links
- **Live Playable Demo (GitHub Pages):** https://sarthak03dot.github.io/Last-Alive/
- **GitHub Repository:** https://github.com/sarthak03dot/Last-Alive
- **CI/CD Pipeline:** https://github.com/sarthak03dot/Last-Alive/actions

</div>

---

## 📸 In-Game Preview

<img src="./docs/home-screenshot.jpg" alt="Last One Standing Main Menu & Live 3D Island" width="100%" />

---

## ✨ Features

- **4-Player Online Multiplayer (Colyseus):** Authoritative 30 Hz WebSocket server with unique 6-character room codes, lobby readiness, duplicate-color protection, reconnection tokens, and spectator mode.
- **Instant Offline Solo Mode (vs 3 AI Bots):** Automatically runs a full 30 Hz Battle Royale simulation in the browser when no backend server is running—play anywhere on GitHub Pages or locally!
- **LocalStorage Persistence & Custom Avatars:** Automatically saves your player name, custom uploaded avatar image, career stats (wins, kills, deaths, survival time, XP, level), settings, and recent match history locally.
- **5 Rigged 3D Characters:** `Soldier`, `Vanguard`, `Striker`, `Titan Mech`, and `Nomad` (`.glb` models with `AnimationMixer` crossfading and 3D profile showcase).
- **Tactical Combat & Shrinking Safe Zone:** Pistol, Assault Rifle, and Shotgun with line-of-sight raycasting, armour absorption, Golden Airdrop at 45s, and 4-phase shrinking energy barrier.
- **Web Audio SFX & Music:** Master compressor, layered weapon cracks, footsteps, jump/land audio, kill streaks, and smooth looping background music.
- **Desktop & Mobile Controls:** Full mouse-look + keyboard controls and responsive touch thumbstick + action buttons.

---

## 🎮 Controls

| Action | Desktop | Mobile / Touch |
| :--- | :--- | :--- |
| **Move** | `W` `A` `S` `D` / Arrow Keys | Left Virtual Thumbstick |
| **Aim** | Mouse Move (click to lock pointer) | Drag Right Side |
| **Fire** | Left Click | Fire Button |
| **Aim Down Sights** | Right Click | — |
| **Sprint / Jump / Crouch** | `Shift` / `Space` / `C` | Jump & Crouch Buttons |
| **Switch Weapon** | `1` (Pistol) · `2` (Rifle) · `3` (Shotgun) | HUD Weapon Slots |
| **Reload / Loot / Pause** | `R` / `E` / `Esc` | HUD / Pause Button |

---

## 🏗️ Architecture

| Workspace | Path | Description |
| :--- | :--- | :--- |
| **Shared** (`@los/shared`) | `packages/shared` | Strict TypeScript types, weapon/loot/safe-zone constants, Zod schemas, deterministic terrain heightmap (`getTerrainHeight`), obstacle collision, and raycast math. |
| **Backend** (`@los/server`) | `apps/server` | Authoritative 30 Hz Colyseus + Express server (`/health`, `/api/rooms/:code`, `/api/stats/:userId`, `/api/matches/recent`) with in-memory fallback when PostgreSQL is not configured. |
| **Frontend** (`@los/client`) | `apps/client` | React + Vite + Three.js (`@react-three/fiber`) + Tailwind CSS + Zustand client with offline solo engine, SEO pages (`/how-to-play`, `/weapons`, `/characters`), and `localStorage` persistence. |
| **Database** | `prisma/schema.prisma` | PostgreSQL schema for `users`, `player_statistics`, `matches`, and `match_players`. |
| **CI/CD** | `.github/workflows/ci-cd.yml` | Runs typecheck, unit/integration tests, full monorepo build, backend Docker build check, and auto-deploys frontend to GitHub Pages. |

---

## 🚀 Running Locally

### Prerequisites
- **Node.js** `>= 20.0.0`

### 1. Install & Build Shared Package

```bash
npm install
npm run build:shared
```

### 2. Run Frontend Only (Offline Solo Mode)

You can play immediately without starting the backend—Solo Mode and `localStorage` saving work out of the box:

```bash
npm run dev:client
```

Open **http://localhost:5173** and click **Play Solo (vs 3 Bots)**.

### 3. Run Full Multiplayer (Server + Client)

Open **two terminals** at the repository root:

**Terminal 1 — Backend (`http://localhost:2567`):**
```bash
npm run dev:server
```

**Terminal 2 — Frontend (`http://localhost:5173`):**
```bash
npm run dev:client
```

Open up to 4 browser tabs at **http://localhost:5173**, create a room in tab 1, share the 6-character code, ready up, and start!

---

## 🧪 Testing, Build & Docker

```bash
npm run typecheck    # Typechecks @los/shared, @los/server, and @los/client
npm test             # Runs server unit & 4-player/solo integration tests
npm run build        # Full production build (shared, server, client)
```

### Docker (Backend + PostgreSQL)

```bash
cp .env.example .env
docker compose up --build
```
