# Last One Standing

A complete, browser-based **3D Multiplayer Battle Royale** web game for up to **4 players** built with React, Three.js / React Three Fiber, TypeScript, Tailwind CSS, Zustand, Colyseus (WebSockets), and PostgreSQL / Prisma.

## Architecture

- **`packages/shared` (`@los/shared`)**: Shared strict TypeScript types, weapon/loot/safe-zone constants, Zod validation schemas, deterministic terrain heightmap (`getTerrainHeight`), obstacle collision resolution, and raycast helpers.
- **`apps/server` (`@los/server`)**: Authoritative 30 Hz Colyseus multiplayer server with unique 6-character room codes, lobby readiness & duplicate-color protection, reconnection tokens, server-validated movement, authoritative raycast combat with LOS occlusion, atomic loot pickup, shrinking safe zone, spectator tracking, one-shot winner/draw detection, rate limiting, and `/health` + `/api/rooms/:code` HTTP endpoints.
- **`apps/client` (`@los/client`)**: React + Vite + Three.js (R3F) frontend featuring a live 3D Main Menu, Loading Screen, Create/Join Room flows, 4-slot Multiplayer Lobby, stylized Small Island map, articulated low-poly 3D characters, third-person collision-safe camera, procedural Web Audio SFX, gameplay HUD with minimap & kill feed, pause/settings/profile modals, desktop & mobile touch controls, spectator mode, and Victory/Defeat/Draw screens.
- **`prisma/schema.prisma`**: PostgreSQL schema for `users`, `player_statistics`, `matches`, and `match_players`.

## Quick Start

```bash
npm install
npm run build:shared
```

Run server and client in separate terminals:

```bash
npm run dev:server   # starts Colyseus + HTTP API on http://localhost:2567
npm run dev:client   # starts Vite dev server on http://localhost:5173
```

Open up to 4 browser tabs at `http://localhost:5173`, create a room in tab 1, copy the 6-character room code, join from the other tabs, mark all players ready, and start the match!

## Testing & Verification

```bash
npm test             # runs shared build + server unit & 4-player integration tests
npm run typecheck    # runs strict TypeScript typecheck on server and client
npm run build        # full production build (shared, server, client)
```

## Docker Deployment

```bash
cp .env.example .env
docker compose up --build
```
