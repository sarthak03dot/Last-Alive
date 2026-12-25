import type {
  CharacterColorConfig,
  LootSpawnDef,
  LootType,
  MapObstacle,
  PlayerColorId,
  SafeZonePhaseDef,
  WeaponConfig,
  WeaponId,
} from '../types';

export const GAME_CONSTANTS = {
  ROOM_NAME: 'battle_royale',
  MAX_PLAYERS: 4,
  MIN_PLAYERS: 2,
  ROOM_CODE_LENGTH: 6,
  ROOM_CODE_CHARS: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
  SERVER_TICK_HZ: 30,
  SERVER_TICK_MS: Math.round(1000 / 30),
  COUNTDOWN_SEC: 3,
  MAX_MATCH_DURATION_SEC: 240,
  RECONNECT_WINDOW_SEC: 30,

  // Map
  ISLAND_RADIUS: 68,
  PLAYABLE_RADIUS: 62,
  MAP_ID: 'small_island',

  // Player physics
  PLAYER_RADIUS: 0.55,
  PLAYER_HEIGHT_STAND: 1.85,
  PLAYER_HEIGHT_CROUCH: 1.15,
  PLAYER_EYE_STAND: 1.55,
  PLAYER_EYE_CROUCH: 0.95,
  WALK_SPEED: 6.2,
  RUN_SPEED: 9.8,
  CROUCH_SPEED: 3.4,
  JUMP_VELOCITY: 8.6,
  GRAVITY: 22.0,
  MAX_STEP_HEIGHT: 0.9,

  // Health
  MAX_HEALTH: 100,
  MAX_ARMOUR: 100,
  START_HEALTH: 100,
  START_ARMOUR: 0,

  // Loot
  PICKUP_RANGE: 2.6,
  SMALL_HEALTH_AMOUNT: 25,
  LARGE_HEALTH_AMOUNT: 50,
  LOOT_RESPAWN_ENABLED: false,

  // Anti-cheat / rate limits
  MAX_INPUT_DT: 0.1,
  MAX_SPEED_TOLERANCE: 1.35,
  MAX_MESSAGES_PER_SEC: 90,
  MAX_SHOOT_RATE_SLACK_MS: 25,
} as const;

export const CHARACTER_COLORS: Record<PlayerColorId, CharacterColorConfig> = {
  crimson: {
    id: 'crimson',
    label: 'Soldier',
    primary: '#e11d48',
    secondary: '#881337',
    accent: '#fda4af',
    visor: '#38bdf8',
  },
  cobalt: {
    id: 'cobalt',
    label: 'Vanguard',
    primary: '#2563eb',
    secondary: '#1e3a8a',
    accent: '#93c5fd',
    visor: '#fbbf24',
  },
  emerald: {
    id: 'emerald',
    label: 'Striker',
    primary: '#10b981',
    secondary: '#065f46',
    accent: '#6ee7b7',
    visor: '#f43f5e',
  },
  amber: {
    id: 'amber',
    label: 'Titan Mech',
    primary: '#f59e0b',
    secondary: '#92400e',
    accent: '#fde68a',
    visor: '#a78bfa',
  },
  violet: {
    id: 'violet',
    label: 'Nomad',
    primary: '#8b5cf6',
    secondary: '#4c1d95',
    accent: '#c4b5fd',
    visor: '#34d399',
  },
};

export const CHARACTER_COLOR_ORDER: PlayerColorId[] = [
  'crimson',
  'cobalt',
  'emerald',
  'amber',
  'violet',
];

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  pistol: {
    id: 'pistol',
    name: 'Pistol',
    damage: 20,
    pellets: 1,
    magazineSize: 12,
    fireRateMs: 260,
    reloadTimeMs: 1200,
    range: 65,
    spreadRad: 0.018,
    recoil: 0.015,
    automatic: false,
    defaultReserveAmmo: 36,
    pickupAmmo: 18,
    color: '#94a3b8',
  },
  rifle: {
    id: 'rifle',
    name: 'Assault Rifle',
    damage: 15,
    pellets: 1,
    magazineSize: 30,
    fireRateMs: 115,
    reloadTimeMs: 1800,
    range: 90,
    spreadRad: 0.028,
    recoil: 0.02,
    automatic: true,
    defaultReserveAmmo: 60,
    pickupAmmo: 30,
    color: '#475569',
  },
  shotgun: {
    id: 'shotgun',
    name: 'Shotgun',
    damage: 12,
    pellets: 6,
    magazineSize: 6,
    fireRateMs: 780,
    reloadTimeMs: 2100,
    range: 26,
    spreadRad: 0.095,
    recoil: 0.055,
    automatic: false,
    defaultReserveAmmo: 18,
    pickupAmmo: 10,
    color: '#7c2d12',
  },
};

export const WEAPON_ORDER: WeaponId[] = ['pistol', 'rifle', 'shotgun'];

export const SAFE_ZONE_PHASES: SafeZonePhaseDef[] = [
  { phase: 1, waitSec: 18, shrinkSec: 22, targetRadius: 42, damagePerSec: 3 },
  { phase: 2, waitSec: 14, shrinkSec: 20, targetRadius: 26, damagePerSec: 6 },
  { phase: 3, waitSec: 12, shrinkSec: 18, targetRadius: 13, damagePerSec: 10 },
  { phase: 4, waitSec: 10, shrinkSec: 15, targetRadius: 5, damagePerSec: 15 },
];

export const LOOT_LABELS: Record<LootType, string> = {
  health_small: 'Small Medkit (+25 HP)',
  health_large: 'Large Medkit (+50 HP)',
  armour_vest: 'Armour Vest (+50 Armour)',
  golden_airdrop: 'Golden Airdrop!',
  ammo_pistol: 'Pistol Ammo',
  ammo_rifle: 'Rifle Ammo',
  ammo_shotgun: 'Shotgun Shells',
  weapon_pistol: 'Pistol',
  weapon_rifle: 'Assault Rifle',
  weapon_shotgun: 'Shotgun',
};

export const CHAOS_EVENT_LABELS: Record<string, { title: string; subtitle: string }> = {
  none: { title: 'Clear Skies', subtitle: 'Classic Island Rules' },
  low_gravity: { title: 'LOW GRAVITY', subtitle: 'Moon jumps enabled!' },
  fog_of_war: { title: 'DENSE FOG', subtitle: 'Watch your corners!' },
  night_mode: { title: 'NIGHT RAID', subtitle: 'Darkness falls on the island!' },
  speed_blitz: { title: 'SPEED BLITZ', subtitle: '+25% movement speed!' },
};

/** Four balanced starting spawn points around the island ring */
export const SPAWN_POINTS: ReadonlyArray<{ x: number; z: number; yaw: number }> = [
  { x: 0, z: 36, yaw: 0 },
  { x: 36, z: 0, yaw: Math.PI / 2 },
  { x: 0, z: -36, yaw: Math.PI },
  { x: -36, z: 0, yaw: -Math.PI / 2 },
];

/**
 * Deterministic Small Island obstacle layout shared by server collision/LOS and client 3D rendering.
 */
export const MAP_OBSTACLES: readonly MapObstacle[] = [
  // Central Arena Watchtower / Sheds
  { id: 'bldg_center_n', kind: 'building', x: -7, z: -9, hx: 3.2, hz: 2.6, height: 3.8, roofColor: '#b45309', wallColor: '#fef3c7', blocksBullets: true },
  { id: 'bldg_center_s', kind: 'building', x: 8, z: 8, hx: 3.0, hz: 2.6, height: 3.6, roofColor: '#991b1b', wallColor: '#f5f5f4', blocksBullets: true },

  // North Village
  { id: 'bldg_n1', kind: 'building', x: -16, z: -24, hx: 4.0, hz: 3.0, height: 4.2, roofColor: '#c2410c', wallColor: '#ffedd5', blocksBullets: true },
  { id: 'bldg_n2', kind: 'building', x: 12, z: -26, hx: 3.5, hz: 2.8, height: 3.8, roofColor: '#1d4ed8', wallColor: '#f1f5f9', blocksBullets: true },

  // South Village
  { id: 'bldg_s1', kind: 'building', x: -14, z: 24, hx: 3.6, hz: 3.0, height: 4.0, roofColor: '#047857', wallColor: '#ecfdf5', blocksBullets: true },
  { id: 'bldg_s2', kind: 'building', x: 18, z: 21, hx: 3.8, hz: 2.8, height: 3.8, roofColor: '#9a3412', wallColor: '#fef9c3', blocksBullets: true },

  // East & West Outposts
  { id: 'bldg_e1', kind: 'building', x: 25, z: -8, hx: 3.0, hz: 3.6, height: 3.8, roofColor: '#b91c1c', wallColor: '#f8fafc', blocksBullets: true },
  { id: 'bldg_w1', kind: 'building', x: -26, z: 6, hx: 3.2, hz: 3.4, height: 4.0, roofColor: '#0f766e', wallColor: '#f0fdfa', blocksBullets: true },

  // Cover walls & crates in central arena
  { id: 'wall_c1', kind: 'wall', x: 0, z: -3, hx: 2.6, hz: 0.45, height: 1.5, wallColor: '#94a3b8', blocksBullets: true },
  { id: 'wall_c2', kind: 'wall', x: 3.8, z: 0, hx: 0.45, hz: 2.4, height: 1.5, wallColor: '#94a3b8', blocksBullets: true },
  { id: 'wall_c3', kind: 'wall', x: -4.2, z: 2.5, hx: 2.2, hz: 0.45, height: 1.4, wallColor: '#94a3b8', blocksBullets: true },

  { id: 'crate_1', kind: 'crate', x: 1.8, z: 5.2, hx: 0.9, hz: 0.9, height: 1.4, wallColor: '#a16207', blocksBullets: true },
  { id: 'crate_2', kind: 'crate', x: -11, z: -3, hx: 1.0, hz: 1.0, height: 1.5, wallColor: '#854d0e', blocksBullets: true },
  { id: 'crate_3', kind: 'crate', x: 14, z: -14, hx: 1.0, hz: 1.0, height: 1.4, wallColor: '#a16207', blocksBullets: true },
  { id: 'crate_4', kind: 'crate', x: -15, z: 14, hx: 1.0, hz: 1.0, height: 1.4, wallColor: '#854d0e', blocksBullets: true },
  { id: 'crate_5', kind: 'crate', x: 12, z: 14, hx: 0.95, hz: 0.95, height: 1.45, wallColor: '#a16207', blocksBullets: true },
  { id: 'crate_6', kind: 'crate', x: 2, z: -19, hx: 1.1, hz: 1.1, height: 1.5, wallColor: '#854d0e', blocksBullets: true },
  { id: 'crate_7', kind: 'crate', x: -2, z: 21, hx: 1.0, hz: 1.0, height: 1.4, wallColor: '#a16207', blocksBullets: true },

  // Large Rocks
  { id: 'rock_1', kind: 'rock', x: -22, z: -12, hx: 2.3, hz: 2.3, height: 2.6, isCylinder: true, blocksBullets: true },
  { id: 'rock_2', kind: 'rock', x: 22, z: 10, hx: 2.1, hz: 2.1, height: 2.3, isCylinder: true, blocksBullets: true },
  { id: 'rock_3', kind: 'rock', x: 0, z: -31, hx: 2.0, hz: 2.0, height: 2.2, isCylinder: true, blocksBullets: true },
  { id: 'rock_4', kind: 'rock', x: 31, z: -22, hx: 2.5, hz: 2.5, height: 2.8, isCylinder: true, blocksBullets: true },
  { id: 'rock_5', kind: 'rock', x: -34, z: -18, hx: 2.4, hz: 2.4, height: 2.7, isCylinder: true, blocksBullets: true },
  { id: 'rock_6', kind: 'rock', x: -30, z: 24, hx: 2.2, hz: 2.2, height: 2.4, isCylinder: true, blocksBullets: true },
  { id: 'rock_7', kind: 'rock', x: 29, z: 28, hx: 2.3, hz: 2.3, height: 2.5, isCylinder: true, blocksBullets: true },
  { id: 'rock_8', kind: 'rock', x: 42, z: 6, hx: 2.1, hz: 2.1, height: 2.2, isCylinder: true, blocksBullets: true },

  // Stylized Trees (trunk collision radius)
  { id: 'tree_1', kind: 'tree', x: -9, z: 13, hx: 0.7, hz: 0.7, height: 5.5, isCylinder: true, blocksBullets: true },
  { id: 'tree_2', kind: 'tree', x: 9, z: -12, hx: 0.7, hz: 0.7, height: 5.8, isCylinder: true, blocksBullets: true },
  { id: 'tree_3', kind: 'tree', x: -20, z: -1, hx: 0.7, hz: 0.7, height: 5.2, isCylinder: true, blocksBullets: true },
  { id: 'tree_4', kind: 'tree', x: 18, z: 2, hx: 0.7, hz: 0.7, height: 5.6, isCylinder: true, blocksBullets: true },
  { id: 'tree_5', kind: 'tree', x: -6, z: -31, hx: 0.7, hz: 0.7, height: 6.0, isCylinder: true, blocksBullets: true },
  { id: 'tree_6', kind: 'tree', x: 7, z: 31, hx: 0.7, hz: 0.7, height: 5.4, isCylinder: true, blocksBullets: true },
  { id: 'tree_7', kind: 'tree', x: -27, z: -28, hx: 0.7, hz: 0.7, height: 5.8, isCylinder: true, blocksBullets: true },
  { id: 'tree_8', kind: 'tree', x: 24, z: -28, hx: 0.7, hz: 0.7, height: 6.2, isCylinder: true, blocksBullets: true },
  { id: 'tree_9', kind: 'tree', x: -24, z: 30, hx: 0.7, hz: 0.7, height: 5.5, isCylinder: true, blocksBullets: true },
  { id: 'tree_10', kind: 'tree', x: 22, z: 32, hx: 0.7, hz: 0.7, height: 5.9, isCylinder: true, blocksBullets: true },
  { id: 'tree_11', kind: 'tree', x: 38, z: -13, hx: 0.7, hz: 0.7, height: 5.6, isCylinder: true, blocksBullets: true },
  { id: 'tree_12', kind: 'tree', x: 39, z: 16, hx: 0.7, hz: 0.7, height: 5.3, isCylinder: true, blocksBullets: true },
  { id: 'tree_13', kind: 'tree', x: -40, z: -8, hx: 0.7, hz: 0.7, height: 5.7, isCylinder: true, blocksBullets: true },
  { id: 'tree_14', kind: 'tree', x: -39, z: 16, hx: 0.7, hz: 0.7, height: 6.1, isCylinder: true, blocksBullets: true },
  { id: 'tree_15', kind: 'tree', x: 14, z: -40, hx: 0.7, hz: 0.7, height: 5.4, isCylinder: true, blocksBullets: true },
  { id: 'tree_16', kind: 'tree', x: -14, z: -40, hx: 0.7, hz: 0.7, height: 5.8, isCylinder: true, blocksBullets: true },
  { id: 'tree_17', kind: 'tree', x: 14, z: 40, hx: 0.7, hz: 0.7, height: 5.6, isCylinder: true, blocksBullets: true },
  { id: 'tree_18', kind: 'tree', x: -14, z: 40, hx: 0.7, hz: 0.7, height: 5.5, isCylinder: true, blocksBullets: true },
  { id: 'tree_19', kind: 'tree', x: -45, z: -26, hx: 0.7, hz: 0.7, height: 6.0, isCylinder: true, blocksBullets: true },
  { id: 'tree_20', kind: 'tree', x: 45, z: -24, hx: 0.7, hz: 0.7, height: 5.9, isCylinder: true, blocksBullets: true },
];

/** Predetermined loot spawn locations across the island */
export const LOOT_SPAWNS: readonly LootSpawnDef[] = [
  // Central arena
  { id: 'loot_c_rifle', type: 'weapon_rifle', x: 0, z: 0 },
  { id: 'loot_c_hp', type: 'health_large', x: -2.2, z: -6.2 },
  { id: 'loot_c_shotgun', type: 'weapon_shotgun', x: 5.5, z: 4.5 },

  // Near North spawn
  { id: 'loot_n_rifle', type: 'weapon_rifle', x: -6, z: -26 },
  { id: 'loot_n_hp', type: 'health_small', x: 6, z: -28 },
  { id: 'loot_n_ammo', type: 'ammo_rifle', x: 12, z: -20 },

  // Near South spawn
  { id: 'loot_s_rifle', type: 'weapon_rifle', x: 6, z: 27 },
  { id: 'loot_s_hp', type: 'health_small', x: -6, z: 26 },
  { id: 'loot_s_ammo', type: 'ammo_shotgun', x: -12, z: 18 },

  // Near East spawn
  { id: 'loot_e_shotgun', type: 'weapon_shotgun', x: 26, z: -2 },
  { id: 'loot_e_hp', type: 'health_large', x: 28, z: 7 },
  { id: 'loot_e_ammo', type: 'ammo_rifle', x: 22, z: -16 },

  // Near West spawn
  { id: 'loot_w_shotgun', type: 'weapon_shotgun', x: -27, z: -2 },
  { id: 'loot_w_hp', type: 'health_large', x: -29, z: 12 },
  { id: 'loot_w_ammo', type: 'ammo_pistol', x: -21, z: 14 },

  // Extra health, armour & ammo scattered
  { id: 'loot_x1', type: 'health_small', x: 17, z: -7 },
  { id: 'loot_x2', type: 'health_small', x: -17, z: 8 },
  { id: 'loot_armour_1', type: 'armour_vest', x: 3.5, z: -12 },
  { id: 'loot_armour_2', type: 'armour_vest', x: -12, z: 6 },
  { id: 'loot_armour_3', type: 'armour_vest', x: 16, z: 4 },
  { id: 'loot_x3', type: 'ammo_shotgun', x: 16, z: 15 },
  { id: 'loot_x4', type: 'ammo_rifle', x: -18, z: -17 },
  { id: 'loot_x5', type: 'weapon_pistol', x: 0, z: 14 },
];
