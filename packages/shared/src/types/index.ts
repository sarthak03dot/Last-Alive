export type WeaponId = 'pistol' | 'rifle' | 'shotgun';

export type LootType =
  | 'health_small'
  | 'health_large'
  | 'armour_vest'
  | 'golden_airdrop'
  | 'ammo_pistol'
  | 'ammo_rifle'
  | 'ammo_shotgun'
  | 'weapon_pistol'
  | 'weapon_rifle'
  | 'weapon_shotgun';

export type ChaosEventId = 'none' | 'low_gravity' | 'fog_of_war' | 'night_mode' | 'speed_blitz';

export type PlayerColorId = 'crimson' | 'cobalt' | 'emerald' | 'amber' | 'violet';

export type MatchPhase = 'lobby' | 'countdown' | 'playing' | 'ended';

export type Stance = 'standing' | 'crouching';

export type AnimationState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'crouch'
  | 'crouch_walk'
  | 'shoot'
  | 'reload'
  | 'dead';

export type EliminationCause = 'weapon' | 'safe_zone' | 'disconnect' | 'unknown';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  damage: number;
  pellets: number;
  magazineSize: number;
  fireRateMs: number;
  reloadTimeMs: number;
  range: number;
  spreadRad: number;
  recoil: number;
  automatic: boolean;
  defaultReserveAmmo: number;
  pickupAmmo: number;
  color: string;
}

export interface CharacterColorConfig {
  id: PlayerColorId;
  label: string;
  primary: string;
  secondary: string;
  accent: string;
  visor: string;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface MapObstacle {
  id: string;
  kind: 'building' | 'wall' | 'crate' | 'rock' | 'tree';
  x: number;
  z: number;
  /** Half-extents for box colliders */
  hx: number;
  hz: number;
  height: number;
  /** Optional base Y offset relative to terrain */
  yOffset?: number;
  /** Visual rotation in radians around Y (colliders kept axis-aligned for box, or cylindrical for rock/tree) */
  rotationY?: number;
  /** If true, use circular/cylinder collision with radius = hx */
  isCylinder?: boolean;
  /** Optional roof color for buildings */
  roofColor?: string;
  wallColor?: string;
  blocksBullets: boolean;
}

export interface LootSpawnDef {
  id: string;
  type: LootType;
  x: number;
  z: number;
}

export interface SafeZonePhaseDef {
  phase: number;
  waitSec: number;
  shrinkSec: number;
  targetRadius: number;
  damagePerSec: number;
}

export interface ClientInputMessage {
  seq: number;
  moveX: number; // -1..1
  moveZ: number; // -1..1 (forward positive or negative handled consistently: -1 forward, +1 backward)
  yaw: number;
  pitch: number;
  sprint: boolean;
  crouch: boolean;
  jump: boolean;
  dt: number; // clamped server-side
}

export interface ShootMessage {
  weaponId: WeaponId;
  yaw: number;
  pitch: number;
  originYOffset?: number;
  seq?: number;
}

export interface ShotEvent {
  shooterId: string;
  weaponId: WeaponId;
  origin: Vec3;
  impacts: Array<{
    point: Vec3;
    hitPlayerId?: string;
    damage?: number;
    isKill?: boolean;
  }>;
  timestamp: number;
}

export interface KillEvent {
  victimId: string;
  victimName: string;
  killerId: string | null;
  killerName: string | null;
  cause: EliminationCause;
  weaponId?: WeaponId;
  timestamp: number;
}

export interface PickupEvent {
  playerId: string;
  lootId: string;
  type: LootType;
  amount: number;
  timestamp: number;
}

export interface PlayerRanking {
  sessionId: string;
  userId: string;
  username: string;
  color: PlayerColorId;
  kills: number;
  deaths: number;
  health: number;
  alive: boolean;
  survivalTime: number;
  finalPosition: number;
  eliminationCause: EliminationCause | null;
}

export interface MatchResultPayload {
  roomCode: string;
  winnerId: string | null;
  winnerName: string | null;
  isDraw: boolean;
  reason: 'last_standing' | 'all_eliminated' | 'time_expired';
  durationSec: number;
  rankings: PlayerRanking[];
}

export interface PlayerSettings {
  mouseSensitivity: number;
  mobileSensitivity: number;
  graphicsQuality: GraphicsQuality;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

export interface PlayerProfile {
  id: string;
  username: string;
  avatar: PlayerColorId;
  totalMatches: number;
  totalWins: number;
  totalKills: number;
  totalDeaths: number;
  totalSurvivalTime: number;
  xp: number;
  level: number;
}
