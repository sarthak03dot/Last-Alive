import {
  GAME_CONSTANTS,
  SAFE_ZONE_PHASES,
  WEAPONS,
  directionFromYawPitch,
  rayIntersectCylinder,
  raycastObstacles,
  type EliminationCause,
  type PlayerColorId,
  type PlayerRanking,
  type Vec3,
  type WeaponId,
} from '@los/shared';

export interface CombatTarget {
  sessionId: string;
  x: number;
  y: number;
  z: number;
  alive: boolean;
  stance: string;
}

export interface PelletHitResult {
  point: Vec3;
  hitPlayerId?: string;
  distance: number;
  damage: number;
}

/**
 * Compute authoritative shot direction with spread applied.
 */
export function computePelletDirection(
  yaw: number,
  pitch: number,
  spreadRad: number,
  rng: () => number = Math.random
): Vec3 {
  const spreadYaw = (rng() - 0.5) * 2 * spreadRad;
  const spreadPitch = (rng() - 0.5) * 2 * spreadRad;
  const d = directionFromYawPitch(yaw + spreadYaw, pitch + spreadPitch);
  const len = Math.hypot(d.x, d.y, d.z) || 1;
  return { x: d.x / len, y: d.y / len, z: d.z / len };
}

/**
 * Cast a single authoritative bullet ray against map obstacles (LOS) and living enemy cylinders.
 */
export function traceBulletRay(
  shooterId: string,
  origin: Vec3,
  dir: Vec3,
  weaponId: WeaponId,
  targets: readonly CombatTarget[]
): PelletHitResult {
  const weapon = WEAPONS[weaponId];
  const obstacleDist = raycastObstacles(origin, dir, weapon.range, undefined, true);
  const maxAllowedDist = obstacleDist !== null ? obstacleDist : weapon.range;

  let closestPlayerId: string | undefined;
  let closestDist = maxAllowedDist;

  for (const target of targets) {
    if (!target.alive || target.sessionId === shooterId) continue;
    const height =
      target.stance === 'crouching'
        ? GAME_CONSTANTS.PLAYER_HEIGHT_CROUCH
        : GAME_CONSTANTS.PLAYER_HEIGHT_STAND;
    const hitDist = rayIntersectCylinder(
      origin,
      dir,
      target.x,
      target.z,
      GAME_CONSTANTS.PLAYER_RADIUS + 0.14, // generous fair hitbox
      target.y,
      target.y + height,
      closestDist
    );
    if (hitDist !== null && hitDist < closestDist) {
      closestDist = hitDist;
      closestPlayerId = target.sessionId;
    }
  }

  return {
    point: {
      x: origin.x + dir.x * closestDist,
      y: origin.y + dir.y * closestDist,
      z: origin.z + dir.z * closestDist,
    },
    hitPlayerId: closestPlayerId,
    distance: closestDist,
    damage: closestPlayerId ? weapon.damage : 0,
  };
}

/**
 * Apply damage clamping health at 0 and absorbing with armour first if present.
 */
export function applyDamage(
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

export function healPlayer(currentHealth: number, amount: number): { health: number; applied: number } {
  const capped = Math.min(GAME_CONSTANTS.MAX_HEALTH, currentHealth + Math.max(0, amount));
  return {
    health: capped,
    applied: Math.max(0, capped - currentHealth),
  };
}

export interface SafeZoneTickState {
  phase: number;
  shrinking: boolean;
  radius: number;
  targetRadius: number;
  phaseTimeRemaining: number;
  damagePerSec: number;
  centerX: number;
  centerZ: number;
}

export function stepSafeZone(state: SafeZoneTickState, dt: number): void {
  const clampedDt = Math.max(0, Math.min(0.25, dt));
  const phaseIndex = Math.max(0, state.phase - 1);
  const currentPhaseDef = SAFE_ZONE_PHASES[Math.min(phaseIndex, SAFE_ZONE_PHASES.length - 1)];

  if (state.phase === 0) {
    state.phase = 1;
    state.shrinking = false;
    state.targetRadius = SAFE_ZONE_PHASES[0].targetRadius;
    state.phaseTimeRemaining = SAFE_ZONE_PHASES[0].waitSec;
    state.damagePerSec = SAFE_ZONE_PHASES[0].damagePerSec;
    return;
  }

  state.phaseTimeRemaining = Math.max(0, state.phaseTimeRemaining - clampedDt);

  if (state.shrinking) {
    const remaining = Math.max(state.phaseTimeRemaining, 0.001);
    const diff = state.radius - state.targetRadius;
    if (diff > 0) {
      const shrinkAmount = (diff / remaining) * clampedDt;
      state.radius = Math.max(state.targetRadius, state.radius - shrinkAmount);
    }

    if (state.phaseTimeRemaining <= 0) {
      state.radius = Math.max(4, state.targetRadius);
      state.shrinking = false;
      const nextPhase = SAFE_ZONE_PHASES[state.phase]; // phase is 1-based, so [phase] is next
      if (nextPhase) {
        state.phase += 1;
        state.targetRadius = nextPhase.targetRadius;
        state.phaseTimeRemaining = nextPhase.waitSec;
        state.damagePerSec = nextPhase.damagePerSec;
      } else {
        // Stay at final minimum safe zone radius
        state.phaseTimeRemaining = 0;
        state.damagePerSec = currentPhaseDef.damagePerSec;
      }
    }
  } else if (state.phaseTimeRemaining <= 0 && state.radius > state.targetRadius) {
    state.shrinking = true;
    state.phaseTimeRemaining = currentPhaseDef.shrinkSec;
    state.damagePerSec = currentPhaseDef.damagePerSec;
  }
}

export interface MatchParticipantSnapshot {
  sessionId: string;
  userId: string;
  username: string;
  color: PlayerColorId;
  alive: boolean;
  health: number;
  kills: number;
  deaths: number;
  survivalTime: number;
  eliminationCause: EliminationCause | null;
}

export function determineWinner(
  players: readonly MatchParticipantSnapshot[],
  timeExpired: boolean
): {
  ended: boolean;
  winnerId: string | null;
  winnerName: string | null;
  isDraw: boolean;
  reason: 'last_standing' | 'all_eliminated' | 'time_expired';
  rankings: PlayerRanking[];
} | null {
  if (players.length === 0) return null;

  const living = players.filter((p) => p.alive);

  if (living.length === 0) {
    return {
      ended: true,
      winnerId: null,
      winnerName: null,
      isDraw: true,
      reason: 'all_eliminated',
      rankings: rankPlayers(players),
    };
  }

  if (living.length === 1) {
    const winner = living[0];
    return {
      ended: true,
      winnerId: winner.sessionId,
      winnerName: winner.username,
      isDraw: false,
      reason: 'last_standing',
      rankings: rankPlayers(players),
    };
  }

  if (timeExpired) {
    // Tie-breaker: 1) highest remaining health, 2) highest kills, 3) draw
    const sortedLiving = [...living].sort((a, b) => {
      if (b.health !== a.health) return b.health - a.health;
      return b.kills - a.kills;
    });
    const top = sortedLiving[0];
    const second = sortedLiving[1];
    const isDraw = top.health === second.health && top.kills === second.kills;
    return {
      ended: true,
      winnerId: isDraw ? null : top.sessionId,
      winnerName: isDraw ? null : top.username,
      isDraw,
      reason: 'time_expired',
      rankings: rankPlayers(players),
    };
  }

  return null;
}

export function rankPlayers(players: readonly MatchParticipantSnapshot[]): PlayerRanking[] {
  const sorted = [...players].sort((a, b) => {
    if (a.alive !== b.alive) return a.alive ? -1 : 1;
    if (a.alive && b.alive) {
      if (b.health !== a.health) return b.health - a.health;
      return b.kills - a.kills;
    }
    if (b.survivalTime !== a.survivalTime) return b.survivalTime - a.survivalTime;
    return b.kills - a.kills;
  });

  return sorted.map((p, idx) => ({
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
    eliminationCause: p.eliminationCause,
  }));
}
