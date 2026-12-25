import {
  CHARACTER_COLOR_ORDER,
  GAME_CONSTANTS,
  LOOT_SPAWNS,
  SAFE_ZONE_PHASES,
  SPAWN_POINTS,
  WEAPONS,
  directionFromYawPitch,
  getTerrainHeight,
  rayIntersectCylinder,
  raycastObstacles,
  resolveObstacleCollisions,
  type ClientInputMessage,
  type EliminationCause,
  type LootType,
  type MatchPhase,
  type MatchResultPayload,
  type PlayerColorId,
  type PlayerRanking,
  type ShootMessage,
  type Vec3,
  type WeaponId,
} from '@los/shared';
import {
  useGameStore,
  type ClientLootSnapshot,
  type ClientPlayerSnapshot,
  type ClientSafeZoneSnapshot,
} from '../stores/gameStore';
import { soundEngine } from './audio';

const BOT_NAMES = ['Viper', 'Phantom', 'Apex'] as const;
const OFFLINE_ROOM_CODE = 'SOLO-AI';
const LOCAL_SESSION_ID = 'local_player';

interface SimPlayer extends ClientPlayerSnapshot {
  isBot: boolean;
  lastShotAt: number;
  botStrafeDir: number;
  botStrafeUntil: number;
  botTargetLootId: string | null;
}

function createBasePlayer(
  sessionId: string,
  userId: string,
  username: string,
  color: PlayerColorId,
  spawnIndex: number,
  isHost: boolean,
  isBot: boolean
): SimPlayer {
  const spawn = SPAWN_POINTS[spawnIndex % SPAWN_POINTS.length];
  const y = getTerrainHeight(spawn.x, spawn.z);
  return {
    sessionId,
    userId,
    username,
    color,
    isHost,
    ready: true,
    connected: true,
    alive: true,
    x: spawn.x,
    y,
    z: spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: spawn.yaw,
    pitch: -0.05,
    grounded: true,
    stance: 'standing',
    anim: 'idle',
    health: GAME_CONSTANTS.START_HEALTH,
    armour: GAME_CONSTANTS.START_ARMOUR,
    equippedWeapon: 'pistol',
    hasPistol: true,
    hasRifle: false,
    hasShotgun: false,
    ammoPistolMag: WEAPONS.pistol.magazineSize,
    ammoPistolReserve: WEAPONS.pistol.defaultReserveAmmo,
    ammoRifleMag: 0,
    ammoRifleReserve: 0,
    ammoShotgunMag: 0,
    ammoShotgunReserve: 0,
    isReloading: false,
    reloadEndTime: 0,
    kills: 0,
    deaths: 0,
    survivalTime: 0,
    eliminationCause: '',
    lastProcessedSeq: 0,
    isBot,
    lastShotAt: 0,
    botStrafeDir: Math.random() > 0.5 ? 1 : -1,
    botStrafeUntil: 0,
    botTargetLootId: null,
  };
}

function applyDamage(
  health: number,
  armour: number,
  rawDamage: number
): { health: number; armour: number; killed: boolean } {
  const dmg = Math.max(0, rawDamage);
  let nextArmour = armour;
  let nextHealth = health;
  if (nextArmour > 0) {
    const absorbed = Math.min(nextArmour, dmg * 0.5);
    nextArmour = Math.max(0, nextArmour - absorbed);
    nextHealth = Math.max(0, nextHealth - (dmg - absorbed));
  } else {
    nextHealth = Math.max(0, nextHealth - dmg);
  }
  return {
    health: Math.round(nextHealth * 10) / 10,
    armour: Math.round(nextArmour * 10) / 10,
    killed: nextHealth <= 0,
  };
}

/**
 * Client-side Solo Battle Royale simulation used automatically when no backend
 * server is reachable. Saves all player stats and match history to localStorage.
 */
class OfflineSoloEngine {
  private tickTimer: number | null = null;
  private countdownTimer: number | null = null;
  private active = false;
  private phase: MatchPhase = 'lobby';
  private countdownSec = 0;
  private matchTimeSec = 0;
  private airdropSpawned = false;
  private finalDuel = false;
  private crownHolderId = '';
  private players: Record<string, SimPlayer> = {};
  private loot: Record<string, ClientLootSnapshot> = {};
  private safeZone: ClientSafeZoneSnapshot = {
    centerX: 0,
    centerZ: 0,
    radius: GAME_CONSTANTS.PLAYABLE_RADIUS,
    targetRadius: SAFE_ZONE_PHASES[0].targetRadius,
    phase: 0,
    shrinking: false,
    phaseTimeRemaining: SAFE_ZONE_PHASES[0].waitSec,
    damagePerSec: 0,
  };
  private latestInput: ClientInputMessage | null = null;
  private lastTickMs = 0;

  isActive(): boolean {
    return this.active;
  }

  startSoloMatch(): { roomCode: string } {
    this.stop();
    this.active = true;

    const store = useGameStore.getState();
    store.resetMatchTransient();
    store.setOfflineMode(true);
    store.setRoomInfo(OFFLINE_ROOM_CODE, LOCAL_SESSION_ID);
    store.setConnected(true, null);
    store.setConnecting(false);
    store.setLatencyMs(0);

    const { profile } = store;
    const availableColors = CHARACTER_COLOR_ORDER.filter((c) => c !== profile.avatar);

    this.players = {
      [LOCAL_SESSION_ID]: createBasePlayer(
        LOCAL_SESSION_ID,
        profile.id,
        profile.username,
        profile.avatar,
        0,
        true,
        false
      ),
    };

    for (let i = 0; i < BOT_NAMES.length; i++) {
      const botId = `bot_${i + 1}`;
      this.players[botId] = createBasePlayer(
        botId,
        botId,
        BOT_NAMES[i],
        availableColors[i % availableColors.length],
        i + 1,
        false,
        true
      );
    }

    this.loot = {};
    for (const def of LOOT_SPAWNS) {
      this.loot[def.id] = {
        id: def.id,
        type: def.type,
        x: def.x,
        y: getTerrainHeight(def.x, def.z) + 0.5,
        z: def.z,
        collected: false,
      };
    }

    this.phase = 'countdown';
    this.countdownSec = GAME_CONSTANTS.COUNTDOWN_SEC;
    this.matchTimeSec = 0;
    this.airdropSpawned = false;
    this.finalDuel = false;
    this.crownHolderId = '';
    this.latestInput = null;
    this.safeZone = {
      centerX: 0,
      centerZ: 0,
      radius: GAME_CONSTANTS.PLAYABLE_RADIUS,
      targetRadius: SAFE_ZONE_PHASES[0].targetRadius,
      phase: 0,
      shrinking: false,
      phaseTimeRemaining: SAFE_ZONE_PHASES[0].waitSec,
      damagePerSec: 0,
    };

    this.pushSnapshot();
    store.pushNotification('Offline Mode — Playing vs 3 AI Bots (Saved locally)', 'info');
    store.pushNotification(`Match starting in ${this.countdownSec}...`, 'warning');

    this.countdownTimer = window.setInterval(() => {
      if (!this.active) return;
      this.countdownSec -= 1;
      if (this.countdownSec <= 0) {
        if (this.countdownTimer !== null) {
          window.clearInterval(this.countdownTimer);
          this.countdownTimer = null;
        }
        this.phase = 'playing';
        this.countdownSec = 0;
        this.lastTickMs = performance.now();
        this.pushSnapshot();
        useGameStore.getState().pushNotification('FIGHT! Last one standing wins!', 'info');
        this.tickTimer = window.setInterval(() => this.tick(), GAME_CONSTANTS.SERVER_TICK_MS);
      } else {
        this.pushSnapshot();
        useGameStore.getState().pushNotification(`Match starting in ${this.countdownSec}...`, 'warning');
      }
    }, 1000);

    return { roomCode: OFFLINE_ROOM_CODE };
  }

  playAgain(): void {
    this.startSoloMatch();
  }

  stop(): void {
    this.active = false;
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.countdownTimer !== null) {
      window.clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    this.latestInput = null;
  }

  handleInput(input: ClientInputMessage): void {
    if (!this.active || this.phase !== 'playing') return;
    this.latestInput = input;
  }

  handleShoot(msg: ShootMessage): void {
    if (!this.active || this.phase !== 'playing') return;
    const player = this.players[LOCAL_SESSION_ID];
    if (!player || !player.alive) return;
    player.yaw = msg.yaw;
    player.pitch = msg.pitch;
    this.executeShot(player, msg.weaponId);
  }

  handleReload(): void {
    if (!this.active || this.phase !== 'playing') return;
    const player = this.players[LOCAL_SESSION_ID];
    if (!player || !player.alive) return;
    this.startReload(player);
  }

  handleSwitchWeapon(weaponId: WeaponId): void {
    if (!this.active || this.phase !== 'playing') return;
    const player = this.players[LOCAL_SESSION_ID];
    if (!player || !player.alive) return;
    if (
      (weaponId === 'pistol' && player.hasPistol) ||
      (weaponId === 'rifle' && player.hasRifle) ||
      (weaponId === 'shotgun' && player.hasShotgun)
    ) {
      player.equippedWeapon = weaponId;
      player.isReloading = false;
    }
  }

  handleInteract(lootId?: string): void {
    if (!this.active || this.phase !== 'playing') return;
    const player = this.players[LOCAL_SESSION_ID];
    if (!player || !player.alive) return;
    this.tryPickupLoot(player, lootId);
  }

  private tick(): void {
    if (!this.active || this.phase !== 'playing') return;
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0.001, (now - this.lastTickMs) / 1000));
    this.lastTickMs = now;
    const wallNow = Date.now();

    this.matchTimeSec += dt;

    // Step reloads
    for (const p of Object.values(this.players)) {
      if (p.alive && p.isReloading && wallNow >= p.reloadEndTime) {
        this.finishReload(p);
      }
      if (p.alive) {
        p.survivalTime += dt;
      }
    }

    // Local player physics from latest input
    const local = this.players[LOCAL_SESSION_ID];
    if (local && local.alive && this.latestInput) {
      this.stepPlayerMovement(local, this.latestInput, dt);
      this.tryPickupLoot(local);
    }

    // Bot AI
    for (const p of Object.values(this.players)) {
      if (p.isBot && p.alive) {
        this.stepBot(p, dt, now);
      }
    }

    // Safe zone progression & damage
    this.stepSafeZone(dt);
    if (this.safeZone.damagePerSec > 0) {
      for (const p of Object.values(this.players)) {
        if (!p.alive) continue;
        const dist = Math.hypot(p.x - this.safeZone.centerX, p.z - this.safeZone.centerZ);
        if (dist > this.safeZone.radius) {
          this.applyPlayerDamage(p, this.safeZone.damagePerSec * dt, null, 'safe_zone');
        }
      }
    }

    // Golden airdrop at 45s
    if (!this.airdropSpawned && this.matchTimeSec >= 45) {
      this.airdropSpawned = true;
      const dropY = getTerrainHeight(0, 0) + 0.6;
      this.loot.golden_airdrop = {
        id: 'golden_airdrop',
        type: 'golden_airdrop',
        x: 0,
        y: dropY,
        z: 0,
        collected: false,
      };
      useGameStore.getState().pushNotification('GOLDEN AIRDROP landed in the center!', 'pickup');
    }

    // Crown holder (leader with >=1 kill)
    let topKiller: SimPlayer | null = null;
    for (const p of Object.values(this.players)) {
      if (p.alive && p.kills > 0 && (!topKiller || p.kills > topKiller.kills)) {
        topKiller = p;
      }
    }
    this.crownHolderId = topKiller ? topKiller.sessionId : '';

    const alivePlayers = Object.values(this.players).filter((p) => p.alive);
    if (!this.finalDuel && alivePlayers.length === 2) {
      this.finalDuel = true;
      useGameStore.getState().pushNotification('FINAL DUEL! 2 survivors remain!', 'kill');
    }

    this.pushSnapshot();
    this.checkMatchEnd(alivePlayers);
  }

  private stepPlayerMovement(p: SimPlayer, input: ClientInputMessage, dt: number): void {
    p.yaw = input.yaw;
    p.pitch = input.pitch;
    p.stance = input.crouch ? 'crouching' : 'standing';
    p.lastProcessedSeq = input.seq;

    const speed = input.crouch
      ? GAME_CONSTANTS.CROUCH_SPEED
      : input.sprint
        ? GAME_CONSTANTS.RUN_SPEED
        : GAME_CONSTANTS.WALK_SPEED;

    const sinY = Math.sin(input.yaw);
    const cosY = Math.cos(input.yaw);
    const worldX = -sinY * input.moveZ + cosY * input.moveX;
    const worldZ = -cosY * input.moveZ - sinY * input.moveX;
    const len = Math.hypot(worldX, worldZ);
    const nx = len > 0.001 ? worldX / len : 0;
    const nz = len > 0.001 ? worldZ / len : 0;

    p.vx = nx * speed;
    p.vz = nz * speed;

    if (input.jump && p.grounded) {
      p.vy = GAME_CONSTANTS.JUMP_VELOCITY;
      p.grounded = false;
    }

    p.vy -= GAME_CONSTANTS.GRAVITY * dt;
    const resolved = resolveObstacleCollisions(p.x + p.vx * dt, p.z + p.vz * dt);
    p.x = resolved.x;
    p.z = resolved.z;

    const groundY = getTerrainHeight(p.x, p.z);
    p.y += p.vy * dt;
    if (p.y <= groundY) {
      p.y = groundY;
      p.vy = 0;
      p.grounded = true;
    }

    const moving = len > 0.05;
    p.anim = !p.grounded
      ? 'jump'
      : input.crouch
        ? moving
          ? 'crouch_walk'
          : 'crouch_idle'
        : moving
          ? input.sprint
            ? 'run'
            : 'walk'
          : 'idle';
  }

  private stepBot(bot: SimPlayer, dt: number, now: number): void {
    // Find nearest living enemy
    let nearestEnemy: SimPlayer | null = null;
    let nearestEnemyDist = Infinity;
    for (const other of Object.values(this.players)) {
      if (!other.alive || other.sessionId === bot.sessionId) continue;
      const d = Math.hypot(other.x - bot.x, other.z - bot.z);
      if (d < nearestEnemyDist) {
        nearestEnemyDist = d;
        nearestEnemy = other;
      }
    }

    const distFromCenter = Math.hypot(
      bot.x - this.safeZone.centerX,
      bot.z - this.safeZone.centerZ
    );
    const outsideSafeZone = distFromCenter > this.safeZone.radius - 4;

    let moveX = 0;
    let moveZ = 0;
    let targetYaw = bot.yaw;

    if (outsideSafeZone) {
      // Head toward safe zone center
      const dx = this.safeZone.centerX - bot.x;
      const dz = this.safeZone.centerZ - bot.z;
      const d = Math.hypot(dx, dz) || 1;
      moveX = dx / d;
      moveZ = dz / d;
      targetYaw = Math.atan2(-moveX, -moveZ);
    } else if (nearestEnemy && nearestEnemyDist < 42) {
      const dx = nearestEnemy.x - bot.x;
      const dz = nearestEnemy.z - bot.z;
      targetYaw = Math.atan2(-dx, -dz);

      // Check line of sight
      const eyeOrigin: Vec3 = { x: bot.x, y: bot.y + GAME_CONSTANTS.PLAYER_EYE_STAND, z: bot.z };
      const targetCenter: Vec3 = { x: nearestEnemy.x, y: nearestEnemy.y + 1.1, z: nearestEnemy.z };
      const rdx = targetCenter.x - eyeOrigin.x;
      const rdy = targetCenter.y - eyeOrigin.y;
      const rdz = targetCenter.z - eyeOrigin.z;
      const rLen = Math.hypot(rdx, rdy, rdz) || 1;
      const dir: Vec3 = { x: rdx / rLen, y: rdy / rLen, z: rdz / rLen };
      const obsDist = raycastObstacles(eyeOrigin, dir, rLen, undefined, true);
      const hasLos = obsDist === null || obsDist >= rLen - 0.5;

      if (now > bot.botStrafeUntil) {
        bot.botStrafeDir = Math.random() > 0.5 ? 1 : -1;
        bot.botStrafeUntil = now + 900 + Math.random() * 1200;
      }

      if (hasLos && nearestEnemyDist < WEAPONS[bot.equippedWeapon].range * 0.9) {
        // Strafe and shoot
        const strafeX = -dir.z * bot.botStrafeDir;
        const strafeZ = dir.x * bot.botStrafeDir;
        const approach = nearestEnemyDist > 22 ? 0.5 : nearestEnemyDist < 8 ? -0.4 : 0;
        moveX = strafeX * 0.8 + dir.x * approach;
        moveZ = strafeZ * 0.8 + dir.z * approach;
        bot.yaw = targetYaw;
        bot.pitch = Math.asin(Math.max(-0.5, Math.min(0.5, dir.y)));
        this.botTryShoot(bot, now);
      } else {
        moveX = dir.x;
        moveZ = dir.z;
      }
    } else {
      // Roam toward nearest uncollected loot or center
      const lootItem = this.findNearestLoot(bot);
      const tx = lootItem ? lootItem.x : this.safeZone.centerX;
      const tz = lootItem ? lootItem.z : this.safeZone.centerZ;
      const dx = tx - bot.x;
      const dz = tz - bot.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > 1.5) {
        moveX = dx / d;
        moveZ = dz / d;
        targetYaw = Math.atan2(-moveX, -moveZ);
      }
    }

    const mLen = Math.hypot(moveX, moveZ);
    const speed = outsideSafeZone ? GAME_CONSTANTS.RUN_SPEED : GAME_CONSTANTS.WALK_SPEED;
    const vx = mLen > 0.01 ? (moveX / mLen) * speed : 0;
    const vz = mLen > 0.01 ? (moveZ / mLen) * speed : 0;

    bot.yaw = targetYaw;
    const resolved = resolveObstacleCollisions(bot.x + vx * dt, bot.z + vz * dt);
    bot.x = resolved.x;
    bot.z = resolved.z;
    bot.y = getTerrainHeight(bot.x, bot.z);
    bot.anim = mLen > 0.05 ? (outsideSafeZone ? 'run' : 'walk') : 'idle';
    this.tryPickupLoot(bot);
  }

  private findNearestLoot(bot: SimPlayer): ClientLootSnapshot | null {
    let best: ClientLootSnapshot | null = null;
    let bestDist = Infinity;
    for (const item of Object.values(this.loot)) {
      if (item.collected) continue;
      if (item.type.startsWith('health') && bot.health >= 90) continue;
      if (item.type === 'armour_vest' && bot.armour >= 90) continue;
      const d = Math.hypot(item.x - bot.x, item.z - bot.z);
      if (d < bestDist) {
        bestDist = d;
        best = item;
      }
    }
    return best;
  }

  private botTryShoot(bot: SimPlayer, now: number): void {
    const weapon = WEAPONS[bot.equippedWeapon];
    // Slightly slower bot reaction fire rate so solo mode is fun & fair
    if (now - bot.lastShotAt < weapon.fireRateMs * 1.6) return;
    if (this.getMagAmmo(bot, bot.equippedWeapon) <= 0) {
      this.startReload(bot);
      return;
    }
    // Add slight bot aim imperfection
    const origYaw = bot.yaw;
    const origPitch = bot.pitch;
    bot.yaw += (Math.random() - 0.5) * 0.14;
    bot.pitch += (Math.random() - 0.5) * 0.08;
    this.executeShot(bot, bot.equippedWeapon);
    bot.yaw = origYaw;
    bot.pitch = origPitch;
  }

  private executeShot(shooter: SimPlayer, weaponId: WeaponId): void {
    const weapon = WEAPONS[weaponId];
    const now = performance.now();
    if (shooter.isReloading) return;
    if (now - shooter.lastShotAt < weapon.fireRateMs - GAME_CONSTANTS.MAX_SHOOT_RATE_SLACK_MS) {
      return;
    }

    const mag = this.getMagAmmo(shooter, weaponId);
    if (mag <= 0) {
      this.startReload(shooter);
      return;
    }

    this.setMagAmmo(shooter, weaponId, mag - 1);
    shooter.lastShotAt = now;

    const eyeY =
      shooter.y +
      (shooter.stance === 'crouching'
        ? GAME_CONSTANTS.PLAYER_EYE_CROUCH
        : GAME_CONSTANTS.PLAYER_EYE_STAND);
    const origin: Vec3 = { x: shooter.x, y: eyeY, z: shooter.z };
    const store = useGameStore.getState();

    // Play gunshot audio
    const local = this.players[LOCAL_SESSION_ID];
    const dist = local ? Math.hypot(local.x - origin.x, local.z - origin.z) : 0;
    const scale = shooter.sessionId === LOCAL_SESSION_ID ? 1 : Math.max(0.1, 1 - dist / 65);
    soundEngine.playShot(weaponId, scale);

    let anyHit = false;
    let anyKill = false;
    const impacts: Array<{
      point: Vec3;
      hitPlayerId?: string;
      damage?: number;
      isKill?: boolean;
    }> = [];

    for (let i = 0; i < weapon.pellets; i++) {
      const spreadYaw = (Math.random() - 0.5) * 2 * weapon.spreadRad;
      const spreadPitch = (Math.random() - 0.5) * 2 * weapon.spreadRad;
      const d = directionFromYawPitch(shooter.yaw + spreadYaw, shooter.pitch + spreadPitch);
      const len = Math.hypot(d.x, d.y, d.z) || 1;
      const dir: Vec3 = { x: d.x / len, y: d.y / len, z: d.z / len };

      const obstacleDist = raycastObstacles(origin, dir, weapon.range, undefined, true);
      let closestDist = obstacleDist !== null ? obstacleDist : weapon.range;
      let hitTarget: SimPlayer | null = null;

      for (const target of Object.values(this.players)) {
        if (!target.alive || target.sessionId === shooter.sessionId) continue;
        const height =
          target.stance === 'crouching'
            ? GAME_CONSTANTS.PLAYER_HEIGHT_CROUCH
            : GAME_CONSTANTS.PLAYER_HEIGHT_STAND;
        const hitDist = rayIntersectCylinder(
          origin,
          dir,
          target.x,
          target.z,
          GAME_CONSTANTS.PLAYER_RADIUS + 0.14,
          target.y,
          target.y + height,
          closestDist
        );
        if (hitDist !== null && hitDist < closestDist) {
          closestDist = hitDist;
          hitTarget = target;
        }
      }

      const endPoint: Vec3 = {
        x: origin.x + dir.x * closestDist,
        y: origin.y + dir.y * closestDist,
        z: origin.z + dir.z * closestDist,
      };

      let killedThisPellet = false;
      if (hitTarget) {
        anyHit = true;
        killedThisPellet = this.applyPlayerDamage(hitTarget, weapon.damage, shooter, 'weapon');
        if (killedThisPellet) anyKill = true;
      }

      impacts.push({
        point: endPoint,
        hitPlayerId: hitTarget?.sessionId,
        damage: hitTarget ? weapon.damage : undefined,
        isKill: killedThisPellet || undefined,
      });
    }

    store.addShotEvent({
      shooterId: shooter.sessionId,
      weaponId,
      origin,
      impacts,
      timestamp: Date.now(),
    });

    if (anyHit && shooter.sessionId === LOCAL_SESSION_ID) {
      store.triggerHitMarker(anyKill);
      soundEngine.playHitMarker(anyKill);
    }
  }

  private applyPlayerDamage(
    victim: SimPlayer,
    rawDamage: number,
    killer: SimPlayer | null,
    cause: EliminationCause
  ): boolean {
    if (!victim.alive) return false;
    const res = applyDamage(victim.health, victim.armour, rawDamage);
    victim.health = res.health;
    victim.armour = res.armour;

    const store = useGameStore.getState();
    if (victim.sessionId === LOCAL_SESSION_ID) {
      store.triggerDamageFlash(rawDamage, cause === 'safe_zone' ? 'safe_zone' : 'weapon');
      if (cause === 'weapon') {
        store.addScreenShake(0.45);
      }
    }

    if (res.killed) {
      victim.alive = false;
      victim.deaths += 1;
      victim.eliminationCause = cause;
      if (killer && killer.sessionId !== victim.sessionId) {
        killer.kills += 1;
      }

      store.addKillEvent({
        killerId: killer?.sessionId ?? null,
        killerName: killer?.username ?? null,
        victimId: victim.sessionId,
        victimName: victim.username,
        cause,
        weaponId: killer ? killer.equippedWeapon : undefined,
        timestamp: Date.now(),
      });

      if (victim.sessionId === LOCAL_SESSION_ID) {
        soundEngine.playDefeat();
        store.pushNotification('You were eliminated! Entering spectator mode.', 'kill');
      } else if (killer?.sessionId === LOCAL_SESSION_ID) {
        const streak = store.incrementKillStreak();
        soundEngine.playKill(streak);
        const banner =
          streak >= 3
            ? `RAMPAGE! ${streak} KILLS!`
            : streak === 2
              ? `DOUBLE KILL! (${victim.username})`
              : `Eliminated ${victim.username}!`;
        store.pushNotification(banner, 'kill');
        store.addScreenShake(0.35);
      }
      return true;
    }
    return false;
  }

  private startReload(p: SimPlayer): void {
    if (p.isReloading) return;
    const w = p.equippedWeapon;
    const cfg = WEAPONS[w];
    if (this.getMagAmmo(p, w) >= cfg.magazineSize) return;
    if (this.getReserveAmmo(p, w) <= 0) return;
    p.isReloading = true;
    p.reloadEndTime = Date.now() + cfg.reloadTimeMs;
  }

  private finishReload(p: SimPlayer): void {
    p.isReloading = false;
    const w = p.equippedWeapon;
    const cfg = WEAPONS[w];
    const mag = this.getMagAmmo(p, w);
    const reserve = this.getReserveAmmo(p, w);
    const needed = Math.max(0, cfg.magazineSize - mag);
    const taken = Math.min(needed, reserve);
    this.setMagAmmo(p, w, mag + taken);
    this.setReserveAmmo(p, w, reserve - taken);
  }

  private tryPickupLoot(player: SimPlayer, specificId?: string): void {
    for (const item of Object.values(this.loot)) {
      if (item.collected) continue;
      if (specificId && item.id !== specificId) continue;
      const dist = Math.hypot(item.x - player.x, item.z - player.z);
      if (dist > GAME_CONSTANTS.PICKUP_RANGE) continue;

      if (!this.applyLoot(player, item.type)) continue;
      item.collected = true;

      if (player.sessionId === LOCAL_SESSION_ID) {
        useGameStore.getState().addPickupEvent({
          lootId: item.id,
          playerId: player.sessionId,
          type: item.type,
          amount: 0,
          timestamp: Date.now(),
        });
        soundEngine.playPickup();
      }
      if (specificId) break;
    }
  }

  private applyLoot(p: SimPlayer, type: LootType): boolean {
    switch (type) {
      case 'health_small':
        if (p.health >= GAME_CONSTANTS.MAX_HEALTH) return false;
        p.health = Math.min(GAME_CONSTANTS.MAX_HEALTH, p.health + GAME_CONSTANTS.SMALL_HEALTH_AMOUNT);
        return true;
      case 'health_large':
        if (p.health >= GAME_CONSTANTS.MAX_HEALTH) return false;
        p.health = Math.min(GAME_CONSTANTS.MAX_HEALTH, p.health + GAME_CONSTANTS.LARGE_HEALTH_AMOUNT);
        return true;
      case 'armour_vest':
        if (p.armour >= GAME_CONSTANTS.MAX_ARMOUR) return false;
        p.armour = Math.min(GAME_CONSTANTS.MAX_ARMOUR, p.armour + 50);
        return true;
      case 'golden_airdrop':
        p.health = GAME_CONSTANTS.MAX_HEALTH;
        p.armour = GAME_CONSTANTS.MAX_ARMOUR;
        p.hasRifle = true;
        p.ammoRifleMag = WEAPONS.rifle.magazineSize;
        p.ammoRifleReserve += 90;
        p.equippedWeapon = 'rifle';
        return true;
      case 'weapon_pistol':
        p.hasPistol = true;
        p.ammoPistolReserve += WEAPONS.pistol.magazineSize;
        return true;
      case 'weapon_rifle':
        if (!p.hasRifle) {
          p.hasRifle = true;
          p.ammoRifleMag = WEAPONS.rifle.magazineSize;
          p.ammoRifleReserve += WEAPONS.rifle.defaultReserveAmmo;
          p.equippedWeapon = 'rifle';
        } else {
          p.ammoRifleReserve += WEAPONS.rifle.magazineSize;
        }
        return true;
      case 'weapon_shotgun':
        if (!p.hasShotgun) {
          p.hasShotgun = true;
          p.ammoShotgunMag = WEAPONS.shotgun.magazineSize;
          p.ammoShotgunReserve += WEAPONS.shotgun.defaultReserveAmmo;
          p.equippedWeapon = 'shotgun';
        } else {
          p.ammoShotgunReserve += WEAPONS.shotgun.magazineSize;
        }
        return true;
      case 'ammo_pistol':
        p.ammoPistolReserve += 24;
        return true;
      case 'ammo_rifle':
        p.ammoRifleReserve += 30;
        return true;
      case 'ammo_shotgun':
        p.ammoShotgunReserve += 12;
        return true;
      default:
        return false;
    }
  }

  private stepSafeZone(dt: number): void {
    const sz = this.safeZone;
    if (sz.phase === 0) {
      sz.phase = 1;
      sz.shrinking = false;
      sz.targetRadius = SAFE_ZONE_PHASES[0].targetRadius;
      sz.phaseTimeRemaining = SAFE_ZONE_PHASES[0].waitSec;
      sz.damagePerSec = SAFE_ZONE_PHASES[0].damagePerSec;
      return;
    }

    const phaseIdx = Math.max(0, Math.min(sz.phase - 1, SAFE_ZONE_PHASES.length - 1));
    const currentDef = SAFE_ZONE_PHASES[phaseIdx];
    sz.phaseTimeRemaining = Math.max(0, sz.phaseTimeRemaining - dt);

    if (sz.shrinking) {
      const remaining = Math.max(sz.phaseTimeRemaining, 0.001);
      const diff = sz.radius - sz.targetRadius;
      if (diff > 0) {
        sz.radius = Math.max(sz.targetRadius, sz.radius - (diff / remaining) * dt);
      }
      if (sz.phaseTimeRemaining <= 0) {
        sz.radius = Math.max(4, sz.targetRadius);
        sz.shrinking = false;
        const nextPhase = SAFE_ZONE_PHASES[sz.phase];
        if (nextPhase) {
          sz.phase += 1;
          sz.targetRadius = nextPhase.targetRadius;
          sz.phaseTimeRemaining = nextPhase.waitSec;
          sz.damagePerSec = nextPhase.damagePerSec;
        } else {
          sz.phaseTimeRemaining = 0;
          sz.damagePerSec = currentDef.damagePerSec;
        }
      }
    } else if (sz.phaseTimeRemaining <= 0 && sz.radius > sz.targetRadius) {
      sz.shrinking = true;
      sz.phaseTimeRemaining = currentDef.shrinkSec;
      sz.damagePerSec = currentDef.damagePerSec;
    }
  }

  private checkMatchEnd(alivePlayers: SimPlayer[]): void {
    const timeExpired = this.matchTimeSec >= GAME_CONSTANTS.MAX_MATCH_DURATION_SEC;
    if (alivePlayers.length > 1 && !timeExpired) return;

    this.phase = 'ended';
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }

    const all = Object.values(this.players);
    const sorted = [...all].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (a.alive && b.alive) {
        if (b.health !== a.health) return b.health - a.health;
        return b.kills - a.kills;
      }
      if (b.survivalTime !== a.survivalTime) return b.survivalTime - a.survivalTime;
      return b.kills - a.kills;
    });

    const rankings: PlayerRanking[] = sorted.map((p, idx) => ({
      sessionId: p.sessionId,
      userId: p.userId,
      username: p.username,
      color: p.color,
      kills: p.kills,
      deaths: p.deaths,
      health: p.health,
      alive: p.alive,
      survivalTime: Math.round(p.survivalTime * 10) / 10,
      finalPosition: idx + 1,
      eliminationCause: (p.eliminationCause as EliminationCause) || null,
    }));

    const isDraw = alivePlayers.length === 0;
    const winner = !isDraw ? sorted[0] : null;
    const result: MatchResultPayload = {
      roomCode: OFFLINE_ROOM_CODE,
      winnerId: winner?.sessionId ?? null,
      winnerName: winner?.username ?? null,
      isDraw,
      reason: alivePlayers.length === 0 ? 'all_eliminated' : timeExpired ? 'time_expired' : 'last_standing',
      durationSec: Math.round(this.matchTimeSec * 10) / 10,
      rankings,
    };

    const store = useGameStore.getState();
    store.syncRoomState({ phase: 'ended', aliveCount: alivePlayers.length });
    store.setMatchResult(result);
    store.recordMatchIntoProfile(result);
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    if (!result.isDraw && result.winnerId === LOCAL_SESSION_ID) {
      soundEngine.playVictory();
    } else {
      soundEngine.playDefeat();
    }
  }

  private pushSnapshot(): void {
    const aliveCount = Object.values(this.players).filter((p) => p.alive).length;
    const playersCopy: Record<string, ClientPlayerSnapshot> = {};
    for (const [id, p] of Object.entries(this.players)) {
      playersCopy[id] = { ...p };
    }
    const lootCopy: Record<string, ClientLootSnapshot> = {};
    for (const [id, item] of Object.entries(this.loot)) {
      lootCopy[id] = { ...item };
    }

    useGameStore.getState().syncRoomState({
      phase: this.phase,
      countdownSec: this.countdownSec,
      matchTimeSec: this.matchTimeSec,
      maxMatchDurationSec: GAME_CONSTANTS.MAX_MATCH_DURATION_SEC,
      aliveCount,
      hostSessionId: LOCAL_SESSION_ID,
      chaosEvent: 'none',
      crownHolderId: this.crownHolderId,
      airdropSpawned: this.airdropSpawned,
      finalDuel: this.finalDuel,
      players: playersCopy,
      loot: lootCopy,
      safeZone: { ...this.safeZone },
    });
  }

  private getMagAmmo(p: SimPlayer, w: WeaponId): number {
    return w === 'pistol' ? p.ammoPistolMag : w === 'rifle' ? p.ammoRifleMag : p.ammoShotgunMag;
  }

  private setMagAmmo(p: SimPlayer, w: WeaponId, val: number): void {
    if (w === 'pistol') p.ammoPistolMag = val;
    else if (w === 'rifle') p.ammoRifleMag = val;
    else p.ammoShotgunMag = val;
  }

  private getReserveAmmo(p: SimPlayer, w: WeaponId): number {
    return w === 'pistol' ? p.ammoPistolReserve : w === 'rifle' ? p.ammoRifleReserve : p.ammoShotgunReserve;
  }

  private setReserveAmmo(p: SimPlayer, w: WeaponId, val: number): void {
    if (w === 'pistol') p.ammoPistolReserve = val;
    else if (w === 'rifle') p.ammoRifleReserve = val;
    else p.ammoShotgunReserve = val;
  }
}

export const offlineEngine = new OfflineSoloEngine();
