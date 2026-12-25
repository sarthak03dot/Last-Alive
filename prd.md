# PROJECT: LAST ONE STANDING

## Complete 3D Multiplayer Battle Royale Web Game – Development Specification

### 1. YOUR ROLE

Act as a senior full-stack game developer, 3D game engineer, multiplayer networking architect, UI/UX designer, backend engineer, security engineer, and QA automation engineer.

Your responsibility is to design, develop, test, and deliver a complete, playable browser-based 3D multiplayer survival battle game.

Do not build just a UI prototype. The game must have actual multiplayer functionality, real-time movement, combat, player elimination, and winner detection.

Work independently, make sensible engineering decisions, and complete the implementation in phases without waiting for approval after every small task.

If an existing repository is available:

- Inspect the entire project structure first.
- Understand existing dependencies and conventions.
- Preserve working functionality.
- Do not unnecessarily recreate or overwrite existing files.
- Identify incomplete implementations and fix them.

If no project exists, initialise the complete project from scratch.

---

# 2. GAME OVERVIEW

**Game Name:** Last One Standing

**Game Type:** 3D Multiplayer Battle Royale / Survival Arena

**Platform:** Web browser (desktop and mobile browser)

**Players:** Maximum 4 players per match.

**Game Mode:** Free-for-all.

**Main Objective:**

Four players enter a 3D battle arena. Every player fights independently against the other players.

Players can:

- Move around the map.
- Run and jump.
- Collect weapons and ammunition.
- Shoot other players.
- Collect health packs.
- Avoid the shrinking danger zone.
- Eliminate opponents.

The last player alive wins the match.

If all players are eliminated simultaneously, the match should end in a draw.

The game must support private multiplayer rooms using unique room codes.

---

# 3. TECHNOLOGY STACK

Use the following technology stack.

### Frontend

- React
- Vite
- TypeScript
- Three.js
- React Three Fiber
- Drei
- React Router
- Zustand for client-side game/UI state
- Tailwind CSS for UI styling
- Framer Motion for interface animations
- @react-three/rapier for 3D physics

### Backend

- Node.js
- TypeScript
- Colyseus multiplayer framework
- WebSockets
- Server-authoritative game logic

### Database

- PostgreSQL
- Prisma ORM

### Testing

- Vitest
- Playwright
- Backend integration tests

### Architecture

Create a monorepo structure:

    last-one-standing/
    ├── apps/
    │   ├── client/
    │   │   ├── src/
    │   │   │   ├── components/
    │   │   │   ├── game/
    │   │   │   │   ├── characters/
    │   │   │   │   ├── weapons/
    │   │   │   │   ├── environment/
    │   │   │   │   ├── physics/
    │   │   │   │   ├── camera/
    │   │   │   │   └── effects/
    │   │   │   ├── pages/
    │   │   │   ├── hooks/
    │   │   │   ├── stores/
    │   │   │   ├── services/
    │   │   │   ├── styles/
    │   │   │   └── utils/
    │   │   └── package.json
    │   └── server/
    │       ├── src/
    │       │   ├── rooms/
    │       │   ├── game/
    │       │   ├── systems/
    │       │   ├── entities/
    │       │   ├── networking/
    │       │   ├── database/
    │       │   ├── middleware/
    │       │   └── utils/
    │       └── package.json
    ├── packages/
    │   └── shared/
    │       ├── types/
    │       ├── constants/
    │       └── validation/
    ├── prisma/
    ├── docker-compose.yml
    ├── .env.example
    └── README.md

Keep shared interfaces, game constants, and validation schemas in the shared package.

---

# 4. VISUAL DESIGN AND GAME ART DIRECTION

Create a visually attractive, polished 3D game.

### Art direction

Use a stylised low-poly / cartoon 3D visual style.

Requirements:

- Beautiful natural environment.
- Green terrain.
- Mountains and hills.
- Trees and bushes.
- Rocks and environmental objects.
- Small houses and buildings.
- Roads and pathways.
- Weapon pickup locations.
- Health pickup locations.
- Atmospheric sky and lighting.
- Shadows and environmental effects.

The environment should look like a professionally designed indie multiplayer game.

Avoid a basic flat plane with randomly positioned boxes.

### Character design

Create four visually distinguishable characters.

Each character must have:

- Different colour outfit.
- 3D body model.
- Head and facial features.
- Arms and legs.
- Running animation.
- Walking animation.
- Jumping animation.
- Shooting animation.
- Death/elimination animation.
- Idle animation.

Use original, self-created or properly licensed assets. If suitable character models are unavailable, create simple stylised 3D characters using procedural geometry as a temporary implementation.

Do not leave placeholder cubes as the final player characters.

---

# 5. MAIN APPLICATION SCREENS

Implement all the following screens.

## Screen 1: Loading Screen

Show:

- Game logo.
- Animated loading indicator.
- Loading progress.
- Loading game assets.
- Connection status.

Handle loading errors gracefully.

## Screen 2: Main Menu

Create a polished main menu.

Display:

- Game logo.
- Play button.
- Create Room button.
- Join Room button.
- Character selection.
- Settings.
- How to Play.
- Player profile.
- Current game statistics.

Use a beautiful 3D animated background scene with a character and environment.

Buttons must be functional.

## Screen 3: Create Room

When a player clicks Create Room:

1. Connect to the multiplayer server.
2. Create a new private room.
3. Generate a unique 6-character alphanumeric room code.
4. Display the room code.
5. Allow copying the room code.
6. Show the room host.
7. Allow the host to start the game.

Room settings:

- Maximum players: 4.
- Minimum players: 2.
- Game mode: Free-for-all.
- Map: Small Island.
- Match duration: Until one player remains or maximum match time is reached.

Room codes must be case-insensitive and unique among active rooms.

Never generate the room code only on the client.

## Screen 4: Join Room

Provide:

- Room code input.
- Join button.
- Connection status.
- Invalid room error.
- Room full error.
- Match already started error.
- Room expired error.

Validation:

- Exactly 6 alphanumeric characters.
- Trim whitespace.
- Convert input to uppercase.
- Prevent empty submissions.
- Prevent duplicate join requests.
- Show meaningful error messages.

A player must not be able to join an already-started match.

## Screen 5: Multiplayer Lobby

Display four player slots.

Each slot should show:

- Character avatar.
- Username.
- Player status.
- Ready indicator.
- Host indicator.

Lobby functionality:

- Players join and leave dynamically.
- Show the number of connected players.
- Host can start the match.
- Host can leave or close the room.
- Non-host players can leave.
- Allow players to select their character colour.
- Prevent two players from selecting the same colour if possible.

Start match requirements:

- At least 2 players.
- All connected players ready.
- Host initiates the start.
- All clients receive the same match-start event.

If a player disconnects before the match starts, update the lobby immediately.

---

# 6. 3D GAMEPLAY

This is the most important part of the application.

Implement a fully playable third-person 3D survival game.

### Camera

Use a third-person follow camera.

Requirements:

- Camera follows the local player.
- Smooth camera movement.
- Mouse-based camera rotation.
- Camera collision detection.
- Prevent camera clipping through walls.
- Camera should not reveal players through walls.
- Adjustable camera sensitivity.
- Smooth transitions between gameplay and spectator mode.

### Player movement

Implement:

- Forward movement.
- Backward movement.
- Left movement.
- Right movement.
- Running.
- Jumping.
- Crouching.
- Rotation.
- Collision detection.
- Ground detection.

Desktop controls:

| Action | Key |
| --- | --- |
| Forward | W |
| Backward | S |
| Left | A |
| Right | D |
| Run | Shift |
| Jump | Space |
| Crouch | C |
| Fire | Left Mouse |
| Aim | Right Mouse |
| Reload | R |
| Switch weapon | 1 / 2 |
| Interact | E |
| Pause | ESC |

Mobile controls:

- Virtual joystick on the left.
- Fire button on the right.
- Jump button.
- Crouch button.
- Reload button.
- Weapon switching.
- Camera drag using touch.

Automatically adapt controls based on device type.

### Movement physics

Implement:

- Gravity.
- Acceleration.
- Deceleration.
- Friction.
- Jump velocity.
- Collision response.
- Ground detection.
- Fall prevention.

Prevent:

- Flying without jumping.
- Walking through buildings.
- Walking through map boundaries.
- Infinite jumping.
- Getting stuck in walls.
- Moving through other solid environmental objects.

Use server-validated movement limits to prevent impossible movement speeds.

---

# 7. WEAPON AND COMBAT SYSTEM

Implement a working weapon system.

Initial weapons:

1. Pistol.
2. Assault Rifle.
3. Shotgun.

### Weapon properties

Each weapon must have:

- Damage.
- Fire rate.
- Magazine capacity.
- Reload duration.
- Bullet range.
- Spread.
- Recoil.
- Reload animation.
- Shooting animation.
- Sound effects.

Suggested initial balancing:

| Weapon | Damage | Magazine | Fire style |
| --- | ---: | ---: | --- |
| Pistol | 20 | 12 | Semi-auto |
| Assault Rifle | 15 | 30 | Automatic |
| Shotgun | 12 per pellet | 6 | Pump-action |

The shotgun fires multiple pellets per shot.

### Combat implementation

Implement:

- Weapon pickup.
- Weapon switching.
- Ammunition tracking.
- Reloading.
- Shooting.
- Hit detection.
- Damage calculation.
- Death detection.
- Hit feedback.
- Muzzle flash.
- Bullet impact effects.
- Shooting sounds.
- Hit marker.

### Critical multiplayer security

All important combat decisions must happen on the server.

The client must never be trusted to decide:

- Whether a bullet hit.
- How much damage was dealt.
- Whether a player died.
- Whether a weapon can fire.
- Whether ammunition is available.

The server must validate:

- Shooter is alive.
- Weapon is equipped.
- Ammunition is available.
- Fire-rate restrictions.
- Reload state.
- Shooting distance.
- Line of sight.
- Valid target.
- Weapon damage.

Use server-side raycasting or an equivalent authoritative hit-detection system.

Do not accept arbitrary client-provided damage values.

---

# 8. HEALTH AND ELIMINATION SYSTEM

Each player starts with:

- Health: 100 HP.
- Armour: 0.
- Maximum health: 100.

Implement:

- Health reduction.
- Health bar.
- Damage indicators.
- Health regeneration only if explicitly designed as a later feature.
- Death animation.
- Elimination notification.

When health reaches zero:

1. Mark the player as eliminated on the server.
2. Prevent further movement and combat.
3. Broadcast the elimination event.
4. Record the killer, if applicable.
5. Show elimination UI.
6. Move the eliminated player into spectator mode.

An eliminated player must not be able to:

- Shoot.
- Collect items.
- Damage other players.
- Block living players.
- Trigger victory conditions incorrectly.

---

# 9. HEALTH PACK AND LOOT SYSTEM

Place pickups at predetermined spawn points across the map.

Items:

- Small health pack: +25 HP.
- Large health pack: +50 HP.
- Pistol ammunition.
- Rifle ammunition.
- Shotgun ammunition.
- Pistol.
- Assault rifle.
- Shotgun.

Rules:

- Players must be alive to collect items.
- Players must be within pickup range.
- Pickups should disappear after collection.
- Pickup state must synchronise across all players.
- Prevent two players from collecting the same item simultaneously.
- Respawn loot only according to configured server rules.
- Do not allow health to exceed 100.

Display a pickup notification when an item is collected.

---

# 10. MAP AND SAFE ZONE

Create one detailed small-island map for the first release.

### Map components

- Central open arena.
- Buildings.
- Small village.
- Trees.
- Rocks.
- Hills.
- Roads.
- Cover objects.
- Loot areas.
- Different elevation levels.

### Safe zone system

Implement a shrinking playable area.

Gameplay phases:

1. Match starts with the entire island safe.
2. First warning appears.
3. Safe zone starts shrinking.
4. Players outside the zone receive continuous damage.
5. The safe zone shrinks again.
6. Final arena becomes very small.

Display:

- Safe zone boundary.
- Countdown.
- Warning messages.
- Outside-zone damage.
- Remaining time.

Make safe zone calculations server-authoritative.

Prevent the safe zone from shrinking to an invalid or zero-sized area.

If a player is eliminated by the zone, correctly record the cause of elimination.

---

# 11. MULTIPLAYER NETWORKING

This is a core requirement.

Use Colyseus and WebSockets.

Create authoritative game rooms.

### Server responsibilities

The server controls:

- Player positions and validated movement.
- Player health.
- Weapon inventory.
- Ammunition.
- Damage.
- Eliminations.
- Loot state.
- Safe zone.
- Match status.
- Winner detection.
- Match timer.

### Client responsibilities

The client handles:

- Rendering.
- Camera.
- Local input.
- UI.
- Visual effects.
- Audio.
- Animation.
- Interpolation.

### Synchronisation

Implement:

- Player position synchronisation.
- Player rotation synchronisation.
- Player animation state.
- Health synchronisation.
- Weapon state.
- Shooting events.
- Elimination events.
- Loot updates.
- Safe zone updates.

Use interpolation for remote players and client-side prediction with server reconciliation for the local player where appropriate.

Avoid sending unnecessary updates every frame.

Use an appropriate server simulation tick and network snapshot rate, initially targeting around 30 server simulation updates per second, subject to performance testing.

Implement:

- Connection heartbeat.
- Reconnection handling.
- Latency tracking.
- Network timeout handling.
- Disconnect detection.

Never let the game freeze permanently when one player loses their connection.

---

# 12. SPECTATOR SYSTEM

When a player dies:

- Switch to spectator mode.
- Display the remaining players.
- Allow switching between living players.
- Display current player count.
- Display match status.
- Show elimination information.

Spectators must not interact with the game world.

Do not expose hidden opponent positions or information that would give spectators an unfair advantage.

---

# 13. WINNER DETECTION

The server must determine the winner.

Rules:

- One living player remaining: that player wins.
- Zero living players: draw.
- Match time expires with multiple survivors: use a predefined tie-breaker.

Suggested tie-breaker:

1. Highest remaining health.
2. Highest number of eliminations.
3. If still tied, declare a draw.

When a winner is determined:

- Stop combat.
- Stop safe zone damage.
- Freeze the match state.
- Broadcast winner information.
- Display victory or defeat screen.
- Show player rankings.

Victory screen should show:

- Winner username.
- Winner character.
- Number of kills.
- Survival duration.
- Final rankings.
- Play Again.
- Return to Main Menu.

Ensure winner detection is executed only once.

---

# 14. UI / HUD DURING GAMEPLAY

Design a professional game HUD.

Display:

Top area:

- Remaining players.
- Match timer.
- Safe zone countdown.
- Network latency indicator.

Bottom left:

- Player health.
- Armour.
- Movement status.

Bottom right:

- Equipped weapon.
- Remaining ammunition.
- Reload status.
- Weapon switching.

Other:

- Mini-map.
- Kill feed.
- Elimination notifications.
- Damage indicators.
- Crosshair.
- Pause menu.

All HUD elements must update from actual game state, not hardcoded values.

Keep the HUD readable and avoid obstructing gameplay.

---

# 15. AUDIO SYSTEM

Implement:

- Background music.
- Button sounds.
- Footsteps.
- Jump sounds.
- Landing sounds.
- Shooting sounds.
- Reload sounds.
- Bullet impact sounds.
- Health pickup sounds.
- Elimination sounds.
- Victory sound.
- Defeat sound.

Provide audio settings:

- Master volume.
- Music volume.
- Sound effects volume.
- Mute toggle.

Respect browser autoplay restrictions. Start audio after user interaction.

---

# 16. SETTINGS AND PLAYER PROFILE

### Settings

Include:

- Mouse sensitivity.
- Camera sensitivity.
- Graphics quality.
- Sound settings.
- Control configuration.
- Fullscreen toggle.
- Mobile control sensitivity.

### Player profile

Include:

- Username.
- Avatar.
- Total matches.
- Total wins.
- Total kills.
- Win percentage.
- Average survival time.

For the initial MVP, allow guest accounts with automatically generated usernames.

Do not require registration before a player can join a private room.

If account persistence is implemented, use secure authentication and appropriate database validation.

---

# 17. DATABASE DESIGN

Use PostgreSQL with Prisma.

Suggested tables:

### users

- id
- username
- email (nullable for guests)
- password_hash (nullable)
- avatar
- created_at

### player_statistics

- id
- user_id
- total_matches
- total_wins
- total_kills
- total_deaths
- total_survival_time

### matches

- id
- room_code
- map_id
- status
- started_at
- ended_at
- winner_id

### match_players

- id
- match_id
- user_id
- kills
- deaths
- survival_time
- final_position
- elimination_cause

Use proper foreign keys, indexes, transactions and constraints.

Do not store high-frequency player movement in PostgreSQL.

Room state and real-time gameplay should live in the multiplayer server.

Persist completed match statistics after the match ends.

---

# 18. EDGE CASES AND ERROR HANDLING

This section is mandatory. Test all these situations.

### Room management

1. Two players attempt to create a room simultaneously.
2. Two rooms accidentally generate the same code.
3. Player enters an invalid code.
4. Player enters an expired code.
5. Player attempts to join a full room.
6. Player attempts to join an active match.
7. Host closes the room.
8. Host disconnects in the lobby.
9. Host disconnects during gameplay.
10. All players leave the room.
11. Room becomes empty.
12. Duplicate join requests arrive.
13. A player attempts to join twice using different browser tabs.

### Multiplayer connectivity

 1. Player disconnects temporarily.
 2. Player reconnects during the lobby.
 3. Player reconnects during gameplay.
 4. Internet connection becomes unstable.
 5. Server becomes unavailable.
 6. WebSocket connection closes unexpectedly.
 7. Player's browser tab is refreshed.
 8. Player closes their browser.
 9. Player opens the game in multiple tabs.
10. Player sends delayed or duplicated messages.
11. Network latency becomes very high.

Define clear reconnection rules. In particular, do not silently recreate a new player in the old match.

### Combat

 1. Player fires without ammunition.
 2. Player fires while reloading.
 3. Player fires faster than the allowed fire rate.
 4. Player fires while eliminated.
 5. Player shoots through a wall.
 6. Player attempts to shoot outside weapon range.
 7. Player sends fabricated damage.
 8. Player attacks themselves.
 9. Two players eliminate each other simultaneously.
10. Player is hit while collecting an item.
11. Two players attempt to collect the same item simultaneously.
12. Player dies while reloading.
13. Player attempts to switch weapons while dead.
14. Player tries to damage an already eliminated opponent.

### Movement and physics

 1. Player jumps repeatedly without landing.
 2. Player falls outside the map.
 3. Player gets stuck in a building.
 4. Player moves outside the map boundaries.
 5. Player attempts to teleport using manipulated coordinates.
 6. Player moves faster than allowed.
 7. Player experiences physics glitches.
 8. Player collides with another player.
 9. Camera enters geometry.
10. Player gets stuck on terrain.

### Match logic

 1. Only one player joins a room.
 2. Match starts with insufficient players.
 3. All players die simultaneously.
 4. Last player disconnects.
 5. Winner disconnects immediately after winning.
 6. Safe zone eliminates the last two players.
 7. Match timer expires with multiple players alive.
 8. Winner notification is sent multiple times.
 9. Player tries to rejoin after elimination.
10. Match is restarted before the previous match is completely cleaned up.

### Frontend

 1. Assets fail to load.
 2. 3D model is missing.
 3. Audio file fails to load.
 4. Browser does not support WebGL.
 5. User refreshes the page during gameplay.
 6. Browser loses focus.
 7. Mobile device rotates.
 8. User presses multiple movement controls simultaneously.
 9. Mobile touch controls overlap.
10. Screen size changes during gameplay.

For every edge case, provide meaningful handling, logging and user feedback.

Never leave a blank screen or unhandled error.

---

# 19. SECURITY AND ANTI-CHEAT

Implement server-side protection.

- Validate every incoming network message.
- Validate all coordinates and movement speeds.
- Validate weapon cooldowns.
- Validate ammunition.
- Validate hit distances.
- Validate player status.
- Prevent duplicate event processing.
- Rate-limit sensitive requests.
- Prevent room code enumeration abuse.
- Prevent arbitrary room joining.
- Prevent client-side winner manipulation.
- Prevent client-side health manipulation.
- Prevent clients from modifying other players' states.

Never expose database credentials, server secrets or private configuration to the frontend.

Use environment variables.

Add structured server logging.

Do not trust client-reported kill counts, damage or survival times.

---

# 20. PERFORMANCE OPTIMISATION

The game must run smoothly in modern browsers.

Target:

- 60 FPS on capable desktop devices.
- 30 FPS minimum target on supported lower-end devices.
- Stable multiplayer synchronisation.
- Fast initial loading.
- Reasonable memory usage.

Implement:

- Instanced meshes for repeated objects.
- Level of detail (LOD).
- Frustum culling.
- Texture compression.
- Asset optimisation.
- Efficient physics colliders.
- Object pooling for bullets and effects.
- Efficient network updates.
- Lazy loading where appropriate.
- Shadow quality controls.
- Graphics quality presets.

Graphics presets:

- Low.
- Medium.
- High.

Do not load unnecessarily large 3D assets.

Ensure the game remains usable on modest hardware.

---

# 21. RESPONSIVE DESIGN

Desktop:

- Keyboard and mouse.
- Full-screen gameplay.
- Mouse camera control.
- Responsive menus.

Mobile:

- Touch joystick.
- Touch camera control.
- On-screen action buttons.
- Responsive HUD.
- Landscape-oriented gameplay.

Display a message suggesting landscape mode when playing on a portrait-oriented phone.

Ensure all menus, buttons and room-code input work on mobile.

---

# 22. TESTING REQUIREMENTS

Do not consider the game complete until it passes real multiplayer testing.

### Unit tests

Test:

- Damage calculations.
- Weapon fire rate.
- Ammunition.
- Reloading.
- Health packs.
- Elimination logic.
- Winner detection.
- Room code generation.
- Match state transitions.

### Integration tests

Test:

- Create room.
- Join room.
- Four players connecting.
- Lobby readiness.
- Match start.
- Movement synchronisation.
- Shooting.
- Damage synchronisation.
- Player elimination.
- Winner announcement.

### End-to-end testing

Use Playwright to launch four independent browser contexts.

Simulate four different players:

Player A
Player B
Player C
Player D

Test the complete flow:

1. Player A creates a room.
2. Players B, C and D join using the code.
3. All players become ready.
4. Player A starts the match.
5. All four players spawn.
6. All players move independently.
7. Players shoot each other.
8. Players collect items.
9. Three players are eliminated.
10. The final surviving player wins.
11. All clients receive the correct result.

Also test unexpected disconnections and reconnections.

Do not rely only on a single-browser test.

---

# 23. DEPLOYMENT

Prepare the project for production deployment.

Frontend:

- Vercel or Cloudflare Pages.

Backend:

- VPS or suitable Node.js hosting.
- Persistent WebSocket support.
- Docker deployment.

Database:

- Managed PostgreSQL.

Requirements:

- Production environment variables.
- CORS configuration.
- WebSocket configuration.
- Health-check endpoint.
- Graceful shutdown.
- Server logs.
- Database migrations.
- Deployment instructions.

Ensure the multiplayer server is not deployed to a hosting environment that terminates long-lived WebSocket connections.

Create:

- Dockerfile.
- docker-compose.yml.
- .env.example.
- Production build commands.
- Deployment documentation.

---

# 24. DEVELOPMENT PHASES

Develop in the following order.

### Phase 1: Project foundation

- Initialise frontend.
- Initialise backend.
- Configure TypeScript.
- Configure shared package.
- Configure database.
- Create the main menu.
- Create the 3D environment.

### Phase 2: 3D player

- Character models.
- Third-person camera.
- Player movement.
- Physics.
- Animation.
- Collision.

### Phase 3: Multiplayer

- Colyseus setup.
- Room creation.
- Room joining.
- Unique room codes.
- Lobby.
- Player synchronisation.

### Phase 4: Combat

- Weapons.
- Shooting.
- Damage.
- Health.
- Ammunition.
- Elimination.

### Phase 5: Survival gameplay

- Loot.
- Safe zone.
- Spectator mode.
- Winner detection.

### Phase 6: UI and polish

- HUD.
- Audio.
- Settings.
- Mobile controls.
- Animations.
- Victory and defeat screens.

### Phase 7: Testing and optimisation

- Edge case testing.
- Multiplayer testing.
- Performance testing.
- Security testing.
- Bug fixes.

### Phase 8: Deployment

- Production builds.
- Database migrations.
- Server deployment.
- Frontend deployment.
- Final verification.

---

# 25. DEFINITION OF DONE

The project is complete only when all the following conditions are met.

[ ] The application starts without errors.

[ ] The 3D main menu works.

[ ] Players can create private rooms.

[ ] Players can join using room codes.

[ ] Four players can join the same room.

[ ] All four players appear in the 3D game.

[ ] All players can move independently.

[ ] Movement synchronises in real time.

[ ] Players can shoot each other.

[ ] Weapons and ammunition work.

[ ] Health and damage synchronise correctly.

[ ] Players can collect health packs and weapons.

[ ] Dead players cannot continue fighting.

[ ] Eliminated players can spectate.

[ ] Safe zone shrinks correctly.

[ ] Winner detection works.

[ ] All clients see the same match result.

[ ] Reconnection and disconnection are handled.

[ ] Desktop controls work.

[ ] Mobile controls work.

[ ] No critical console errors.

[ ] No critical server errors.

[ ] Core multiplayer tests pass.

[ ] Production build succeeds.

[ ] Documentation is complete.

---

# 26. IMPORTANT DEVELOPMENT INSTRUCTIONS

Follow these instructions throughout development:

1. Do not create fake multiplayer using only local React state.
2. Do not simulate other players with hardcoded characters.
3. Do not use dummy health or ammunition values in the final implementation.
4. Do not create non-functional buttons.
5. Do not leave important features as TODO comments.
6. Do not trust client-side combat calculations.
7. Do not put all game logic inside one React component.
8. Keep frontend rendering separate from backend game logic.
9. Use strict TypeScript. Avoid the `any` type.
10. Use reusable components and maintainable architecture.
11. Handle errors at every networking boundary.
12. Write tests alongside the implementation.
13. Keep the UI polished and consistent.
14. Do not sacrifice gameplay functionality for visual appearance.
15. Do not stop after creating the initial menu or 3D scene.

If a feature is too complex to implement in one step, break it into smaller working tasks and continue until the feature is functional.

Maintain a DEVELOPMENT_PROGRESS.md file documenting:

- Completed features.
- In-progress features.
- Remaining tasks.
- Known bugs.
- Test results.
- Current blockers.

After each phase:

- Run the relevant tests.
- Fix failures.
- Verify that previous functionality still works.
- Update DEVELOPMENT_PROGRESS.md.

### FINAL EXPECTATION

Deliver a complete, functional, browser-based multiplayer 3D survival game.

The final experience should feel like a small, polished multiplayer battle royale game, not a basic Three.js demonstration.

The most important priority is:

**FOUR REAL PLAYERS + ONE SHARED 3D ARENA + REAL-TIME COMBAT + LAST PLAYER STANDING WINS.**

Start by inspecting the repository and producing a concise implementation plan. Then immediately begin development, implementing and testing each phase until the game is playable end to end.
