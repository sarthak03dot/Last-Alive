import { Client, Room } from '@colyseus/core';
import {
  CHARACTER_COLOR_ORDER,
  GAME_CONSTANTS,
  LOOT_SPAWNS,
  SAFE_ZONE_PHASES,
  SPAWN_POINTS,
  WEAPONS,
  clientInputSchema,
  getTerrainHeight,
  interactSchema,
  joinOptionsSchema,
  resolveObstacleCollisions,
  setColorSchema,
  setReadySchema,
  shootMessageSchema,
  switchWeaponSchema,
  type EliminationCause,
  type KillEvent,
  type LootType,
  type MatchResultPayload,
  type PickupEvent,
  type PlayerColorId,
  type ShotEvent,
  type WeaponId,
} from '@los/shared';
import { GameState, KillFeedEntry, LootItemState, PlayerState } from './schema/GameState';
import {
  applyDamage,
  computePelletDirection,
  determineWinner,
  healPlayer,
  stepSafeZone,
  traceBulletRay,
  type CombatTarget,
  type MatchParticipantSnapshot,
} from '../game/combat';
import { roomRegistry } from '../game/roomRegistry';
import { statsDb } from '../database/client';

interface RateBucket {
  count: number;
  resetAt: number;
}

export class BattleRoyaleRoom extends Room<GameState> {
  maxClients = GAME_CONSTANTS.MAX_PLAYERS;

  private lastShotAt = new Map<string, number>();
  private rateBuckets = new Map<string, RateBucket>();
  private countdownTimer = 0;
  private winnerAnnounced = false;
  private safeZoneDamageAccum = new Map<string, number>();
  private pendingAnimReset = new Map<string, number>();
  private isSoloMode = false;
  private botIds = new Set<string>();
  private botStrafeTimers = new Map<string, { dir: number; until: number }>();
  private posHistory = new Map<string, Array<{ t: number; x: number; y: number; z: number }>>();
  private airdropTimerDone = false;
  private finalDuelAnnounced = false;

  onCreate(options: Record<string, unknown>): void {
    this.setState(new GameState());
    this.isSoloMode = Boolean(options?.isSolo);

    const roomCode = roomRegistry.generateUniqueCode();
    this.state.roomCode = roomCode;
    this.state.maxMatchDurationSec = GAME_CONSTANTS.MAX_MATCH_DURATION_SEC;
    this.state.safeZone.radius = GAME_CONSTANTS.PLAYABLE_RADIUS;
    this.state.safeZone.targetRadius = SAFE_ZONE_PHASES[0].targetRadius;
    this.state.safeZone.phase = 0;
    this.state.safeZone.phaseTimeRemaining = SAFE_ZONE_PHASES[0].waitSec;

    roomRegistry.register(roomCode, this.roomId, this.maxClients);

    this.setMetadata({
      roomCode,
      phase: 'lobby',
      playerCount: 0,
      maxPlayers: this.maxClients,
      isPrivate: Boolean(options?.isPrivate ?? true),
      isSolo: this.isSoloMode,
    });

    this.populateLoot();
    this.registerMessageHandlers();

    this.setSimulationInterval((deltaTime) => {
      this.onSimulationTick(deltaTime / 1000);
    }, GAME_CONSTANTS.SERVER_TICK_MS);

    console.info(
      JSON.stringify({
        event: 'room_created',
        roomId: this.roomId,
        roomCode,
      })
    );
  }

  onAuth(_client: Client, options: Record<string, unknown>): boolean {
    const parsed = joinOptionsSchema.safeParse(options);
    if (!parsed.success) {
      throw new Error('Invalid join payload');
    }
    if (this.state.phase !== 'lobby') {
      throw new Error('Match has already started.');
    }
    if (this.state.players.size >= this.maxClients) {
      throw new Error('Room is full.');
    }
    return true;
  }

  onJoin(client: Client, options: Record<string, unknown>): void {
    const parsed = joinOptionsSchema.safeParse(options);
    const username =
      (parsed.success && parsed.data.username) ||
      `Scout-${Math.floor(100 + Math.random() * 899)}`;
    const userId = (parsed.success && parsed.data.userId) || `guest_${client.sessionId}`;
    const requestedColor = parsed.success ? (parsed.data.color as PlayerColorId | undefined) : undefined;

    const assignedColor = this.pickAvailableColor(requestedColor);
    const spawnIdx = this.state.players.size % SPAWN_POINTS.length;
    const sp = SPAWN_POINTS[spawnIdx];
    const groundY = getTerrainHeight(sp.x, sp.z);

    const player = new PlayerState();
    player.sessionId = client.sessionId;
    player.userId = userId;
    player.username = username;
    player.color = assignedColor;
    player.isHost = this.state.players.size === 0;
    player.ready = false;
    player.connected = true;
    player.alive = true;
    player.x = sp.x;
    player.y = groundY;
    player.z = sp.z;
    player.yaw = sp.yaw;
    player.health = GAME_CONSTANTS.START_HEALTH;
    player.armour = GAME_CONSTANTS.START_ARMOUR;
    player.equippedWeapon = 'pistol';
    player.hasPistol = true;
    player.ammoPistolMag = WEAPONS.pistol.magazineSize;
    player.ammoPistolReserve = WEAPONS.pistol.defaultReserveAmmo;

    this.state.players.set(client.sessionId, player);
    if (player.isHost) {
      this.state.hostSessionId = client.sessionId;
    }

    this.updateRoomMeta();

    client.send('room:joined', {
      roomCode: this.state.roomCode,
      sessionId: client.sessionId,
      color: assignedColor,
      isHost: player.isHost,
      isSolo: this.isSoloMode,
    });

    console.info(
      JSON.stringify({
        event: 'player_joined',
        roomCode: this.state.roomCode,
        sessionId: client.sessionId,
        username,
        color: assignedColor,
        playerCount: this.state.players.size,
        isSolo: this.isSoloMode,
      })
    );

    if (this.isSoloMode && this.botIds.size === 0) {
      player.ready = true;
      this.spawnSoloBots();
      this.startCountdown();
    }
  }

  private spawnSoloBots(): void {
    const botNames = ['Viper', 'Phantom', 'Apex'];
    for (let i = 0; i < 3; i++) {
      const botId = `bot_${i + 1}`;
      const sp = SPAWN_POINTS[(this.state.players.size) % SPAWN_POINTS.length];
      const botColor = this.pickAvailableColor();
      const bot = new PlayerState();
      bot.sessionId = botId;
      bot.userId = botId;
      bot.username = `${botNames[i]} (Bot)`;
      bot.color = botColor;
      bot.isHost = false;
      bot.isBot = true;
      bot.ready = true;
      bot.connected = true;
      bot.alive = true;
      bot.x = sp.x;
      bot.y = getTerrainHeight(sp.x, sp.z);
      bot.z = sp.z;
      bot.yaw = sp.yaw;
      bot.health = GAME_CONSTANTS.START_HEALTH;
      bot.armour = GAME_CONSTANTS.START_ARMOUR;
      bot.equippedWeapon = 'pistol';
      bot.hasPistol = true;
      bot.ammoPistolMag = WEAPONS.pistol.magazineSize;
      bot.ammoPistolReserve = WEAPONS.pistol.defaultReserveAmmo;
      this.state.players.set(botId, bot);
      this.botIds.add(botId);
    }
    this.updateRoomMeta();
  }

  async onLeave(client: Client, consented: boolean): Promise<void> {
    const player = this.state.players.get(client.sessionId);
    if (!player) return;

    player.connected = false;

    if (!consented && this.state.phase !== 'ended') {
      try {
        await this.allowReconnection(client, GAME_CONSTANTS.RECONNECT_WINDOW_SEC);
        player.connected = true;
        console.info(
          JSON.stringify({
            event: 'player_reconnected',
            roomCode: this.state.roomCode,
            sessionId: client.sessionId,
          })
        );
        return;
      } catch {
        // Reconnection timed out
      }
    }

    if (this.isSoloMode && !player.isBot) {
      // No need to keep solo bot room alive after the human leaves
      void this.disconnect();
      return;
    }

    if (this.state.phase === 'lobby' || this.state.phase === 'countdown') {
      this.state.players.delete(client.sessionId);
      if (this.state.hostSessionId === client.sessionId) {
        this.transferHost();
      }
      if (this.state.phase === 'countdown' && this.state.players.size < GAME_CONSTANTS.MIN_PLAYERS) {
        this.state.phase = 'lobby';
        this.state.countdownSec = 0;
        this.broadcast('match:countdown_cancelled', { reason: 'Not enough players' });
      }
      this.updateRoomMeta();
    } else if (this.state.phase === 'playing') {
      if (player.alive) {
        this.eliminatePlayer(player, null, 'disconnect');
      }
      if (this.state.hostSessionId === client.sessionId) {
        this.transferHost();
      }
      this.checkWinner();
    }
  }

  onDispose(): void {
    roomRegistry.unregister(this.state.roomCode);
    console.info(
      JSON.stringify({
        event: 'room_disposed',
        roomId: this.roomId,
        roomCode: this.state.roomCode,
      })
    );
  }

  private registerMessageHandlers(): void {
    this.onMessage('ping', (client, payload: { t?: number }) => {
      client.send('pong', { t: payload?.t ?? Date.now() });
    });

    this.onMessage('lobby:ready', (client, payload: unknown) => {
      if (!this.allowMessage(client.sessionId)) return;
      if (this.state.phase !== 'lobby') return;
      const parsed = setReadySchema.safeParse(payload);
      if (!parsed.success) return;
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      player.ready = parsed.data.ready;
    });

    this.onMessage('lobby:color', (client, payload: unknown) => {
      if (!this.allowMessage(client.sessionId)) return;
      if (this.state.phase !== 'lobby') return;
      const parsed = setColorSchema.safeParse(payload);
      if (!parsed.success) return;
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      const desired = parsed.data.color as PlayerColorId;
      // Check if taken by another player
      for (const [id, p] of this.state.players.entries()) {
        if (id !== client.sessionId && p.color === desired) {
          client.send('lobby:error', { message: 'That character color is already taken.' });
          return;
        }
      }
      player.color = desired;
    });

    this.onMessage('lobby:start', (client) => {
      if (!this.allowMessage(client.sessionId)) return;
      if (this.state.phase !== 'lobby') return;
      const player = this.state.players.get(client.sessionId);
      if (!player || !player.isHost) {
        client.send('lobby:error', { message: 'Only the host can start the match.' });
        return;
      }
      if (this.state.players.size < GAME_CONSTANTS.MIN_PLAYERS) {
        client.send('lobby:error', {
          message: `At least ${GAME_CONSTANTS.MIN_PLAYERS} players are required to start.`,
        });
        return;
      }
      for (const p of this.state.players.values()) {
        if (!p.ready) {
          client.send('lobby:error', { message: 'All players must be ready before starting.' });
          return;
        }
      }

      this.startCountdown();
    });

    this.onMessage('match:play_again', (client) => {
      if (this.state.phase !== 'ended') return;
      const player = this.state.players.get(client.sessionId);
      if (!player || !player.isHost) return;
      if (this.isSoloMode) {
        this.startCountdown();
      } else {
        this.resetToLobby();
      }
    });

    this.onMessage('input', (client, payload: unknown) => {
      if (!this.allowMessage(client.sessionId)) return;
      if (this.state.phase !== 'playing') return;
      const parsed = clientInputSchema.safeParse(payload);
      if (!parsed.success) return;
      const player = this.state.players.get(client.sessionId);
      if (!player || !player.alive) return;

      const input = parsed.data;
      const dt = Math.min(GAME_CONSTANTS.MAX_INPUT_DT, Math.max(0.001, input.dt));

      // Clamp movement magnitude to prevent speed hacks
      let mx = input.moveX;
      let mz = input.moveZ;
      const mag = Math.hypot(mx, mz);
      if (mag > 1) {
        mx /= mag;
        mz /= mag;
      }

      player.yaw = input.yaw;
      player.pitch = Math.max(-1.35, Math.min(1.35, input.pitch));
      player.stance = input.crouch ? 'crouching' : 'standing';

      const speedMul = this.state.chaosEvent === 'speed_blitz' ? 1.25 : 1.0;
      const speed =
        (input.crouch
          ? GAME_CONSTANTS.CROUCH_SPEED
          : input.sprint
            ? GAME_CONSTANTS.RUN_SPEED
            : GAME_CONSTANTS.WALK_SPEED) * speedMul;

      // Local forward = (-sin(yaw), -cos(yaw)), right = (cos(yaw), -sin(yaw))
      const sinY = Math.sin(player.yaw);
      const cosY = Math.cos(player.yaw);
      const worldVx = (mx * cosY - mz * sinY) * speed;
      const worldVz = (-mx * sinY - mz * cosY) * speed;

      player.vx = worldVx;
      player.vz = worldVz;

      const nextX = player.x + worldVx * dt;
      const nextZ = player.z + worldVz * dt;
      const resolved = resolveObstacleCollisions(nextX, nextZ, GAME_CONSTANTS.PLAYER_RADIUS);

      // Push slightly apart from other living players
      let fx = resolved.x;
      let fz = resolved.z;
      const minSep = GAME_CONSTANTS.PLAYER_RADIUS * 2.05;
      for (const other of this.state.players.values()) {
        if (other.sessionId === player.sessionId || !other.alive) continue;
        const dx = fx - other.x;
        const dz = fz - other.z;
        const dSq = dx * dx + dz * dz;
        if (dSq > 0.0001 && dSq < minSep * minSep) {
          const d = Math.sqrt(dSq);
          const push = (minSep - d) * 0.5;
          fx += (dx / d) * push;
          fz += (dz / d) * push;
        }
      }

      player.x = fx;
      player.z = fz;

      const groundY = getTerrainHeight(player.x, player.z);

      if (input.jump && player.grounded && !input.crouch) {
        player.vy = GAME_CONSTANTS.JUMP_VELOCITY;
        player.grounded = false;
      }

      const gravMul = this.state.chaosEvent === 'low_gravity' ? 0.48 : 1.0;
      if (!player.grounded) {
        player.vy -= GAME_CONSTANTS.GRAVITY * gravMul * dt;
        player.y += player.vy * dt;
        if (player.y <= groundY) {
          player.y = groundY;
          player.vy = 0;
          player.grounded = true;
        }
      } else {
        player.y = groundY;
        player.vy = 0;
      }

      // Animation state
      if (!player.isReloading && (this.pendingAnimReset.get(player.sessionId) ?? 0) <= Date.now()) {
        if (!player.grounded) {
          player.anim = 'jump';
        } else if (mag > 0.1) {
          if (input.crouch) player.anim = 'crouch_walk';
          else if (input.sprint) player.anim = 'run';
          else player.anim = 'walk';
        } else {
          player.anim = input.crouch ? 'crouch' : 'idle';
        }
      }

      player.lastProcessedSeq = input.seq;
    });

    this.onMessage('combat:shoot', (client, payload: unknown) => {
      if (!this.allowMessage(client.sessionId)) return;
      if (this.state.phase !== 'playing') return;
      const parsed = shootMessageSchema.safeParse(payload);
      if (!parsed.success) return;
      const player = this.state.players.get(client.sessionId);
      if (!player || !player.alive) return;
      if (player.isReloading) return;

      const weaponId = player.equippedWeapon as WeaponId;
      if (parsed.data.weaponId !== weaponId) return;
      this.fireWeapon(player, weaponId, parsed.data.yaw, parsed.data.pitch);
    });

    this.onMessage('combat:reload', (client) => {
      if (!this.allowMessage(client.sessionId)) return;
      if (this.state.phase !== 'playing') return;
      const player = this.state.players.get(client.sessionId);
      if (!player || !player.alive || player.isReloading) return;
      const weaponId = player.equippedWeapon as WeaponId;
      this.beginReload(player, weaponId);
    });

    this.onMessage('combat:switch', (client, payload: unknown) => {
      if (!this.allowMessage(client.sessionId)) return;
      if (this.state.phase !== 'playing') return;
      const parsed = switchWeaponSchema.safeParse(payload);
      if (!parsed.success) return;
      const player = this.state.players.get(client.sessionId);
      if (!player || !player.alive) return;
      const weaponId = parsed.data.weaponId as WeaponId;
      if (!this.hasWeapon(player, weaponId)) return;
      if (player.equippedWeapon === weaponId) return;

      player.equippedWeapon = weaponId;
      player.isReloading = false;
      player.reloadEndTime = 0;
    });

    this.onMessage('loot:interact', (client, payload: unknown) => {
      if (!this.allowMessage(client.sessionId)) return;
      if (this.state.phase !== 'playing') return;
      const player = this.state.players.get(client.sessionId);
      if (!player || !player.alive) return;
      const parsed = interactSchema.safeParse(payload);
      const targetLootId = parsed.success ? parsed.data.lootId : undefined;
      this.tryPickupLoot(player, targetLootId);
    });
  }

  private onSimulationTick(dt: number): void {
    const now = Date.now();

    if (this.state.phase === 'countdown') {
      this.countdownTimer -= dt;
      this.state.countdownSec = Math.max(0, Math.ceil(this.countdownTimer));
      if (this.countdownTimer <= 0) {
        this.state.phase = 'playing';
        this.state.matchTimeSec = 0;
        this.updateRoomMeta();
        this.broadcast('match:started', {
          roomCode: this.state.roomCode,
          startTime: now,
        });
      }
      return;
    }

    if (this.state.phase !== 'playing') return;

    this.state.matchTimeSec += dt;

    // Record lag-compensation position history (last 350ms)
    for (const p of this.state.players.values()) {
      if (!p.alive) continue;
      let hist = this.posHistory.get(p.sessionId);
      if (!hist) {
        hist = [];
        this.posHistory.set(p.sessionId, hist);
      }
      hist.push({ t: now, x: p.x, y: p.y, z: p.z });
      while (hist.length > 14 || (hist.length > 1 && now - hist[0].t > 350)) {
        hist.shift();
      }
    }

    // Spawn Golden Airdrop mid-match (at 22s)
    if (!this.airdropTimerDone && this.state.matchTimeSec >= 22) {
      this.airdropTimerDone = true;
      this.state.airdropSpawned = true;
      const drop = new LootItemState();
      drop.id = 'loot_golden_airdrop';
      drop.type = 'golden_airdrop';
      drop.x = this.state.safeZone.centerX;
      drop.z = this.state.safeZone.centerZ;
      drop.y = getTerrainHeight(drop.x, drop.z) + 0.65;
      drop.collected = false;
      this.state.loot.set(drop.id, drop);
      this.broadcast('match:airdrop', { x: drop.x, z: drop.z });
    }

    // Update reloads & survival times & safe zone damage
    let aliveCount = 0;
    stepSafeZone(this.state.safeZone, dt);
    if (this.isSoloMode) {
      this.stepBots(dt);
    }

    for (const player of this.state.players.values()) {
      if (!player.alive) continue;
      aliveCount += 1;
      player.survivalTime = this.state.matchTimeSec;

      // Complete reload
      if (player.isReloading && now >= player.reloadEndTime) {
        this.finishReload(player);
      }

      // Check safe zone damage
      const dist = Math.hypot(
        player.x - this.state.safeZone.centerX,
        player.z - this.state.safeZone.centerZ
      );
      if (dist > this.state.safeZone.radius && this.state.safeZone.damagePerSec > 0) {
        const prevAccum = this.safeZoneDamageAccum.get(player.sessionId) ?? 0;
        const nextAccum = prevAccum + this.state.safeZone.damagePerSec * dt;
        if (nextAccum >= 1) {
          const dmg = Math.floor(nextAccum);
          this.safeZoneDamageAccum.set(player.sessionId, nextAccum - dmg);
          const result = applyDamage(player.health, 0, dmg);
          player.health = result.health;

          const pClient = this.clients.find((c) => c.sessionId === player.sessionId);
          if (pClient) {
            pClient.send('combat:damaged', {
              amount: dmg,
              fromX: this.state.safeZone.centerX,
              fromZ: this.state.safeZone.centerZ,
              cause: 'safe_zone',
            });
          }

          if (result.killed) {
            this.eliminatePlayer(player, null, 'safe_zone');
            aliveCount -= 1;
          }
        } else {
          this.safeZoneDamageAccum.set(player.sessionId, nextAccum);
        }
      }
    }

    this.state.aliveCount = Math.max(0, aliveCount);

    // Update Bounty Crown holder (living player with highest kills >= 1)
    let crownId = '';
    let bestKills = 0;
    for (const p of this.state.players.values()) {
      if (p.alive && p.kills > bestKills) {
        bestKills = p.kills;
        crownId = p.sessionId;
      }
    }
    this.state.crownHolderId = crownId;

    // Final Duel trigger when 2 players remain
    if (this.state.aliveCount === 2 && !this.finalDuelAnnounced && this.state.players.size >= 2) {
      this.finalDuelAnnounced = true;
      this.state.finalDuel = true;
      this.broadcast('match:final_duel', {});
    }

    // Check match end conditions
    const timeExpired = this.state.matchTimeSec >= this.state.maxMatchDurationSec;
    this.checkWinner(timeExpired);
  }

  private fireWeapon(player: PlayerState, weaponId: WeaponId, yaw: number, pitch: number): void {
    if (!this.hasWeapon(player, weaponId)) return;

    const weapon = WEAPONS[weaponId];
    const now = Date.now();
    const last = this.lastShotAt.get(player.sessionId) ?? 0;
    if (now - last < weapon.fireRateMs - GAME_CONSTANTS.MAX_SHOOT_RATE_SLACK_MS) {
      return;
    }

    const mag = this.getMagAmmo(player, weaponId);
    if (mag <= 0) {
      if (!player.isBot) {
        const c = this.clients.find((cl) => cl.sessionId === player.sessionId);
        c?.send('combat:empty', { weaponId });
      } else if (this.getReserveAmmo(player, weaponId) > 0) {
        this.beginReload(player, weaponId);
      }
      return;
    }

    this.setMagAmmo(player, weaponId, mag - 1);
    this.lastShotAt.set(player.sessionId, now);
    player.anim = 'shoot';
    this.pendingAnimReset.set(player.sessionId, now + 180);

    const eyeOffset =
      player.stance === 'crouching'
        ? GAME_CONSTANTS.PLAYER_EYE_CROUCH
        : GAME_CONSTANTS.PLAYER_EYE_STAND;
    const origin = { x: player.x, y: player.y + eyeOffset, z: player.z };

    const targets: CombatTarget[] = [];
    const rewindTargetTime = now - 90;
    for (const other of this.state.players.values()) {
      if (other.sessionId !== player.sessionId && other.alive) {
        let tx = other.x;
        let ty = other.y;
        let tz = other.z;
        if (!player.isBot) {
          const hist = this.posHistory.get(other.sessionId);
          if (hist && hist.length > 0) {
            const sample = hist.find((h) => h.t >= rewindTargetTime) ?? hist[0];
            tx = sample.x;
            ty = sample.y;
            tz = sample.z;
          }
        }
        targets.push({
          sessionId: other.sessionId,
          x: tx,
          y: ty,
          z: tz,
          alive: other.alive,
          stance: other.stance,
        });
      }
    }

    const impacts: ShotEvent['impacts'] = [];
    const damageByTarget = new Map<string, number>();
    const botSpreadPenalty = player.isBot ? 0.08 : 0;

    for (let i = 0; i < weapon.pellets; i++) {
      const dir = computePelletDirection(yaw, pitch, weapon.spreadRad + botSpreadPenalty);
      const hit = traceBulletRay(player.sessionId, origin, dir, weaponId, targets);
      impacts.push({
        point: hit.point,
        hitPlayerId: hit.hitPlayerId,
        damage: hit.damage > 0 ? hit.damage : undefined,
      });
      if (hit.hitPlayerId && hit.damage > 0) {
        damageByTarget.set(
          hit.hitPlayerId,
          (damageByTarget.get(hit.hitPlayerId) ?? 0) + hit.damage
        );
      }
    }

    const shooterClient = this.clients.find((c) => c.sessionId === player.sessionId);

    for (const [targetId, totalDamage] of damageByTarget.entries()) {
      const target = this.state.players.get(targetId);
      if (!target || !target.alive) continue;
      const result = applyDamage(target.health, target.armour, totalDamage);
      target.health = result.health;
      target.armour = result.armour;

      const targetClient = this.clients.find((c) => c.sessionId === targetId);
      if (targetClient) {
        targetClient.send('combat:damaged', {
          amount: totalDamage,
          fromX: player.x,
          fromZ: player.z,
          cause: 'weapon',
        });
      }

      if (result.killed) {
        const idx = impacts.findIndex((imp) => imp.hitPlayerId === targetId);
        if (idx >= 0) impacts[idx].isKill = true;
        this.eliminatePlayer(target, player, 'weapon', weaponId);
      } else if (shooterClient) {
        shooterClient.send('combat:hit_marker', { damage: totalDamage, isKill: false });
      }
    }

    const shotEvent: ShotEvent = {
      shooterId: player.sessionId,
      weaponId,
      origin,
      impacts,
      timestamp: now,
    };
    this.broadcast('combat:shot', shotEvent);

    if (this.getMagAmmo(player, weaponId) === 0 && this.getReserveAmmo(player, weaponId) > 0) {
      this.beginReload(player, weaponId);
    }

    this.checkWinner();
  }

  private stepBots(dt: number): void {
    const now = Date.now();
    for (const botId of this.botIds) {
      const bot = this.state.players.get(botId);
      if (!bot || !bot.alive) continue;

      // 1. Find closest living enemy
      let nearestEnemy: PlayerState | null = null;
      let nearestEnemyDist = Infinity;
      for (const other of this.state.players.values()) {
        if (other.sessionId === bot.sessionId || !other.alive) continue;
        const d = Math.hypot(other.x - bot.x, other.z - bot.z);
        if (d < nearestEnemyDist) {
          nearestEnemyDist = d;
          nearestEnemy = other;
        }
      }

      // 2. Check safe zone urgency
      const distFromZone = Math.hypot(
        bot.x - this.state.safeZone.centerX,
        bot.z - this.state.safeZone.centerZ
      );
      const needsZone = distFromZone > this.state.safeZone.radius - 4;

      // 3. Check nearby useful loot
      let targetLoot: LootItemState | null = null;
      if (!needsZone) {
        let bestLootDist = 18;
        for (const item of this.state.loot.values()) {
          if (item.collected) continue;
          const wantsHealth = bot.health < 75 && item.type.startsWith('health_');
          const wantsWeapon = !bot.hasRifle && item.type === 'weapon_rifle';
          const wantsShotgun = !bot.hasShotgun && item.type === 'weapon_shotgun';
          if (!wantsHealth && !wantsWeapon && !wantsShotgun) continue;
          const d = Math.hypot(item.x - bot.x, item.z - bot.z);
          if (d < bestLootDist) {
            bestLootDist = d;
            targetLoot = item;
          }
        }
      }

      // Determine movement target
      let goalX = this.state.safeZone.centerX;
      let goalZ = this.state.safeZone.centerZ;
      let strafing = false;

      if (needsZone) {
        goalX = this.state.safeZone.centerX;
        goalZ = this.state.safeZone.centerZ;
      } else if (targetLoot) {
        goalX = targetLoot.x;
        goalZ = targetLoot.z;
      } else if (nearestEnemy) {
        if (nearestEnemyDist > 16) {
          goalX = nearestEnemy.x;
          goalZ = nearestEnemy.z;
        } else {
          // Strafe around target at combat range
          strafing = true;
          let st = this.botStrafeTimers.get(botId);
          if (!st || now >= st.until) {
            st = { dir: Math.random() > 0.5 ? 1 : -1, until: now + 1200 + Math.random() * 1400 };
            this.botStrafeTimers.set(botId, st);
          }
          const dx = nearestEnemy.x - bot.x;
          const dz = nearestEnemy.z - bot.z;
          const len = Math.hypot(dx, dz) || 1;
          goalX = bot.x + (-dz / len) * st.dir * 8;
          goalZ = bot.z + (dx / len) * st.dir * 8;
        }
      }

      // Move bot smoothly
      const mdx = goalX - bot.x;
      const mdz = goalZ - bot.z;
      const mDist = Math.hypot(mdx, mdz);
      const speed = needsZone ? GAME_CONSTANTS.RUN_SPEED * 0.85 : GAME_CONSTANTS.WALK_SPEED * 0.78;
      if (mDist > 0.5) {
        const vx = (mdx / mDist) * speed;
        const vz = (mdz / mDist) * speed;
        const resolved = resolveObstacleCollisions(
          bot.x + vx * dt,
          bot.z + vz * dt,
          GAME_CONSTANTS.PLAYER_RADIUS
        );
        bot.x = resolved.x;
        bot.z = resolved.z;
        bot.y = getTerrainHeight(bot.x, bot.z);
        if (!bot.isReloading && (this.pendingAnimReset.get(botId) ?? 0) <= now) {
          bot.anim = needsZone ? 'run' : 'walk';
        }
      }

      // Auto pickup nearby loot
      if (targetLoot && Math.hypot(targetLoot.x - bot.x, targetLoot.z - bot.z) <= GAME_CONSTANTS.PICKUP_RANGE) {
        this.tryPickupLoot(bot, targetLoot.id);
      }

      // Aim & fire at nearest enemy
      if (nearestEnemy) {
        const aimDx = nearestEnemy.x - bot.x;
        const aimDz = nearestEnemy.z - bot.z;
        const aimYaw = Math.atan2(-aimDx, -aimDz);
        bot.yaw = aimYaw;

        if (!bot.isReloading && nearestEnemyDist <= 42 && (strafing || nearestEnemyDist <= 30)) {
          const weaponId = bot.equippedWeapon as WeaponId;
          const last = this.lastShotAt.get(botId) ?? 0;
          const botCadenceMs = WEAPONS[weaponId].fireRateMs + 340 + Math.random() * 260;
          if (now - last >= botCadenceMs) {
            const aimDy = nearestEnemy.y - bot.y;
            const aimPitch = Math.atan2(aimDy, Math.max(1, nearestEnemyDist));
            this.fireWeapon(bot, weaponId, aimYaw, aimPitch);
          }
        }
      } else if (mDist > 0.5) {
        bot.yaw = Math.atan2(-mdx, -mdz);
      }
    }
  }

  private startCountdown(): void {
    this.winnerAnnounced = false;
    this.airdropTimerDone = false;
    this.finalDuelAnnounced = false;
    this.posHistory.clear();
    this.state.airdropSpawned = false;
    this.state.finalDuel = false;
    this.state.crownHolderId = '';
    const chaosPool = ['low_gravity', 'fog_of_war', 'night_mode', 'speed_blitz', 'none'];
    this.state.chaosEvent = chaosPool[Math.floor(Math.random() * chaosPool.length)];
    this.state.phase = 'countdown';
    this.countdownTimer = GAME_CONSTANTS.COUNTDOWN_SEC;
    this.state.countdownSec = GAME_CONSTANTS.COUNTDOWN_SEC;
    this.state.matchTimeSec = 0;
    this.state.winnerId = '';
    this.state.winnerName = '';
    this.state.isDraw = false;
    this.state.endReason = '';
    this.state.killFeed.clear();
    this.populateLoot();

    // Reset safe zone
    this.state.safeZone.centerX = 0;
    this.state.safeZone.centerZ = 0;
    this.state.safeZone.radius = GAME_CONSTANTS.PLAYABLE_RADIUS;
    this.state.safeZone.targetRadius = SAFE_ZONE_PHASES[0].targetRadius;
    this.state.safeZone.phase = 0;
    this.state.safeZone.shrinking = false;
    this.state.safeZone.phaseTimeRemaining = SAFE_ZONE_PHASES[0].waitSec;
    this.state.safeZone.damagePerSec = 0;

    // Position all players on spawn points
    let idx = 0;
    for (const player of this.state.players.values()) {
      const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
      idx += 1;
      player.x = sp.x;
      player.z = sp.z;
      player.y = getTerrainHeight(sp.x, sp.z);
      player.vx = 0;
      player.vy = 0;
      player.vz = 0;
      player.yaw = sp.yaw;
      player.pitch = 0;
      player.grounded = true;
      player.stance = 'standing';
      player.anim = 'idle';
      player.alive = true;
      player.health = GAME_CONSTANTS.START_HEALTH;
      player.armour = GAME_CONSTANTS.START_ARMOUR;
      player.equippedWeapon = 'pistol';
      player.hasPistol = true;
      player.hasRifle = false;
      player.hasShotgun = false;
      player.ammoPistolMag = WEAPONS.pistol.magazineSize;
      player.ammoPistolReserve = WEAPONS.pistol.defaultReserveAmmo;
      player.ammoRifleMag = 0;
      player.ammoRifleReserve = 0;
      player.ammoShotgunMag = 0;
      player.ammoShotgunReserve = 0;
      player.isReloading = false;
      player.reloadEndTime = 0;
      player.kills = 0;
      player.deaths = 0;
      player.survivalTime = 0;
      player.eliminationCause = '';
    }

    this.state.aliveCount = this.state.players.size;
    this.updateRoomMeta();
    this.broadcast('match:countdown', { seconds: GAME_CONSTANTS.COUNTDOWN_SEC });
  }

  private resetToLobby(): void {
    this.winnerAnnounced = false;
    this.state.phase = 'lobby';
    this.state.countdownSec = 0;
    this.state.matchTimeSec = 0;
    this.state.winnerId = '';
    this.state.winnerName = '';
    this.state.isDraw = false;
    this.state.endReason = '';
    this.state.killFeed.clear();
    this.populateLoot();

    for (const player of this.state.players.values()) {
      player.ready = false;
      player.alive = true;
      player.health = GAME_CONSTANTS.START_HEALTH;
      player.armour = GAME_CONSTANTS.START_ARMOUR;
      player.anim = 'idle';
    }
    this.updateRoomMeta();
    this.broadcast('lobby:reset', {});
  }

  private populateLoot(): void {
    this.state.loot.clear();
    for (const def of LOOT_SPAWNS) {
      const item = new LootItemState();
      item.id = def.id;
      item.type = def.type;
      item.x = def.x;
      item.z = def.z;
      item.y = getTerrainHeight(def.x, def.z) + 0.5;
      item.collected = false;
      this.state.loot.set(def.id, item);
    }
  }

  private tryPickupLoot(player: PlayerState, specificId?: string): void {
    let best: LootItemState | null = null;
    let bestDist: number = GAME_CONSTANTS.PICKUP_RANGE;

    for (const item of this.state.loot.values()) {
      if (item.collected) continue;
      if (specificId && item.id !== specificId) continue;
      const dist = Math.hypot(player.x - item.x, player.z - item.z);
      if (dist <= bestDist) {
        best = item;
        bestDist = dist;
      }
    }

    if (!best) return;

    const lootType = best.type as LootType;
    let amount = 0;

    switch (lootType) {
      case 'health_small': {
        if (player.health >= GAME_CONSTANTS.MAX_HEALTH) return;
        const r = healPlayer(player.health, GAME_CONSTANTS.SMALL_HEALTH_AMOUNT);
        player.health = r.health;
        amount = r.applied;
        break;
      }
      case 'health_large': {
        if (player.health >= GAME_CONSTANTS.MAX_HEALTH) return;
        const r = healPlayer(player.health, GAME_CONSTANTS.LARGE_HEALTH_AMOUNT);
        player.health = r.health;
        amount = r.applied;
        break;
      }
      case 'armour_vest': {
        if (player.armour >= GAME_CONSTANTS.MAX_ARMOUR) return;
        const nextArmour = Math.min(GAME_CONSTANTS.MAX_ARMOUR, player.armour + 50);
        amount = nextArmour - player.armour;
        player.armour = nextArmour;
        break;
      }
      case 'golden_airdrop': {
        player.health = GAME_CONSTANTS.MAX_HEALTH;
        player.armour = GAME_CONSTANTS.MAX_ARMOUR;
        player.hasRifle = true;
        player.ammoRifleMag = WEAPONS.rifle.magazineSize;
        player.ammoRifleReserve += 90;
        player.equippedWeapon = 'rifle';
        amount = 1;
        break;
      }
      case 'ammo_pistol':
        player.ammoPistolReserve += WEAPONS.pistol.pickupAmmo;
        amount = WEAPONS.pistol.pickupAmmo;
        break;
      case 'ammo_rifle':
        player.ammoRifleReserve += WEAPONS.rifle.pickupAmmo;
        amount = WEAPONS.rifle.pickupAmmo;
        break;
      case 'ammo_shotgun':
        player.ammoShotgunReserve += WEAPONS.shotgun.pickupAmmo;
        amount = WEAPONS.shotgun.pickupAmmo;
        break;
      case 'weapon_pistol':
        player.hasPistol = true;
        player.ammoPistolReserve += WEAPONS.pistol.pickupAmmo;
        amount = 1;
        break;
      case 'weapon_rifle':
        if (!player.hasRifle) {
          player.hasRifle = true;
          player.ammoRifleMag = WEAPONS.rifle.magazineSize;
          player.ammoRifleReserve += WEAPONS.rifle.defaultReserveAmmo;
          player.equippedWeapon = 'rifle';
        } else {
          player.ammoRifleReserve += WEAPONS.rifle.pickupAmmo;
        }
        amount = 1;
        break;
      case 'weapon_shotgun':
        if (!player.hasShotgun) {
          player.hasShotgun = true;
          player.ammoShotgunMag = WEAPONS.shotgun.magazineSize;
          player.ammoShotgunReserve += WEAPONS.shotgun.defaultReserveAmmo;
          player.equippedWeapon = 'shotgun';
        } else {
          player.ammoShotgunReserve += WEAPONS.shotgun.pickupAmmo;
        }
        amount = 1;
        break;
    }

    // Mark collected atomically inside single-threaded tick
    best.collected = true;

    const event: PickupEvent = {
      playerId: player.sessionId,
      lootId: best.id,
      type: lootType,
      amount,
      timestamp: Date.now(),
    };
    this.broadcast('loot:picked', event);
  }

  private eliminatePlayer(
    victim: PlayerState,
    killer: PlayerState | null,
    cause: EliminationCause,
    weaponId?: WeaponId
  ): void {
    if (!victim.alive) return;
    victim.alive = false;
    victim.health = 0;
    victim.deaths += 1;
    victim.isReloading = false;
    victim.anim = 'dead';
    victim.survivalTime = this.state.matchTimeSec;
    victim.eliminationCause = cause;

    if (killer && killer.sessionId !== victim.sessionId) {
      killer.kills += 1;
      const killerClient = this.clients.find((c) => c.sessionId === killer.sessionId);
      killerClient?.send('combat:hit_marker', { damage: 0, isKill: true, victimName: victim.username });
    }

    const entry = new KillFeedEntry();
    entry.id = `kill_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    entry.killerName = killer ? killer.username : '';
    entry.victimName = victim.username;
    entry.cause = cause;
    entry.weaponId = weaponId ?? '';
    entry.timestamp = Date.now();
    this.state.killFeed.push(entry);
    while (this.state.killFeed.length > 8) {
      this.state.killFeed.shift();
    }

    const killEvent: KillEvent = {
      victimId: victim.sessionId,
      victimName: victim.username,
      killerId: killer ? killer.sessionId : null,
      killerName: killer ? killer.username : null,
      cause,
      weaponId,
      timestamp: entry.timestamp,
    };
    this.broadcast('combat:eliminated', killEvent);

    console.info(
      JSON.stringify({
        event: 'player_eliminated',
        roomCode: this.state.roomCode,
        victim: victim.username,
        killer: killer?.username ?? null,
        cause,
      })
    );
  }

  private checkWinner(timeExpired = false): void {
    if (this.winnerAnnounced || this.state.phase !== 'playing') return;

    const snapshots: MatchParticipantSnapshot[] = [];
    for (const p of this.state.players.values()) {
      snapshots.push({
        sessionId: p.sessionId,
        userId: p.userId,
        username: p.username,
        color: p.color as PlayerColorId,
        alive: p.alive,
        health: p.health,
        kills: p.kills,
        deaths: p.deaths,
        survivalTime: p.survivalTime,
        eliminationCause: (p.eliminationCause || null) as EliminationCause | null,
      });
    }

    const outcome = determineWinner(snapshots, timeExpired);
    if (!outcome) return;

    this.winnerAnnounced = true;
    this.state.phase = 'ended';
    this.state.winnerId = outcome.winnerId ?? '';
    this.state.winnerName = outcome.winnerName ?? '';
    this.state.isDraw = outcome.isDraw;
    this.state.endReason = outcome.reason;
    this.updateRoomMeta();

    const payload: MatchResultPayload = {
      roomCode: this.state.roomCode,
      winnerId: outcome.winnerId,
      winnerName: outcome.winnerName,
      isDraw: outcome.isDraw,
      reason: outcome.reason,
      durationSec: Math.round(this.state.matchTimeSec * 10) / 10,
      rankings: outcome.rankings,
    };

    statsDb.recordCompletedMatch(payload);
    this.broadcast('match:ended', payload);
  }

  private beginReload(player: PlayerState, weaponId: WeaponId): void {
    const weapon = WEAPONS[weaponId];
    const mag = this.getMagAmmo(player, weaponId);
    const reserve = this.getReserveAmmo(player, weaponId);
    if (mag >= weapon.magazineSize || reserve <= 0) return;

    player.isReloading = true;
    player.reloadEndTime = Date.now() + weapon.reloadTimeMs;
    player.anim = 'reload';
  }

  private finishReload(player: PlayerState): void {
    const weaponId = player.equippedWeapon as WeaponId;
    const weapon = WEAPONS[weaponId];
    const mag = this.getMagAmmo(player, weaponId);
    const reserve = this.getReserveAmmo(player, weaponId);
    const needed = weapon.magazineSize - mag;
    const load = Math.min(needed, reserve);

    this.setMagAmmo(player, weaponId, mag + load);
    this.setReserveAmmo(player, weaponId, reserve - load);
    player.isReloading = false;
    player.reloadEndTime = 0;
    player.anim = 'idle';
  }

  private hasWeapon(player: PlayerState, id: WeaponId): boolean {
    if (id === 'pistol') return player.hasPistol;
    if (id === 'rifle') return player.hasRifle;
    return player.hasShotgun;
  }

  private getMagAmmo(player: PlayerState, id: WeaponId): number {
    if (id === 'pistol') return player.ammoPistolMag;
    if (id === 'rifle') return player.ammoRifleMag;
    return player.ammoShotgunMag;
  }

  private setMagAmmo(player: PlayerState, id: WeaponId, val: number): void {
    if (id === 'pistol') player.ammoPistolMag = val;
    else if (id === 'rifle') player.ammoRifleMag = val;
    else player.ammoShotgunMag = val;
  }

  private getReserveAmmo(player: PlayerState, id: WeaponId): number {
    if (id === 'pistol') return player.ammoPistolReserve;
    if (id === 'rifle') return player.ammoRifleReserve;
    return player.ammoShotgunReserve;
  }

  private setReserveAmmo(player: PlayerState, id: WeaponId, val: number): void {
    if (id === 'pistol') player.ammoPistolReserve = val;
    else if (id === 'rifle') player.ammoRifleReserve = val;
    else player.ammoShotgunReserve = val;
  }

  private pickAvailableColor(preferred?: PlayerColorId): PlayerColorId {
    const used = new Set<string>();
    for (const p of this.state.players.values()) used.add(p.color);
    if (preferred && !used.has(preferred)) return preferred;
    for (const c of CHARACTER_COLOR_ORDER) {
      if (!used.has(c)) return c;
    }
    return CHARACTER_COLOR_ORDER[0];
  }

  private transferHost(): void {
    const next = Array.from(this.state.players.values()).find((p) => p.connected) ??
      Array.from(this.state.players.values())[0];
    if (next) {
      next.isHost = true;
      this.state.hostSessionId = next.sessionId;
    } else {
      this.state.hostSessionId = '';
    }
  }

  private updateRoomMeta(): void {
    roomRegistry.update(this.state.roomCode, {
      phase: this.state.phase,
      playerCount: this.state.players.size,
    });
    this.setMetadata({
      roomCode: this.state.roomCode,
      phase: this.state.phase,
      playerCount: this.state.players.size,
      maxPlayers: this.maxClients,
    });
  }

  private allowMessage(sessionId: string): boolean {
    const now = Date.now();
    let bucket = this.rateBuckets.get(sessionId);
    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + 1000 };
      this.rateBuckets.set(sessionId, bucket);
    }
    bucket.count += 1;
    return bucket.count <= GAME_CONSTANTS.MAX_MESSAGES_PER_SEC;
  }
}
