import { create } from 'zustand';
import type {
  KillEvent,
  LootType,
  MatchPhase,
  MatchResultPayload,
  PickupEvent,
  PlayerColorId,
  PlayerProfile,
  PlayerSettings,
  ShotEvent,
  WeaponId,
} from '@los/shared';

export interface ClientPlayerSnapshot {
  sessionId: string;
  userId: string;
  username: string;
  color: PlayerColorId;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
  alive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  grounded: boolean;
  stance: 'standing' | 'crouching';
  anim: string;
  health: number;
  armour: number;
  equippedWeapon: WeaponId;
  hasPistol: boolean;
  hasRifle: boolean;
  hasShotgun: boolean;
  ammoPistolMag: number;
  ammoPistolReserve: number;
  ammoRifleMag: number;
  ammoRifleReserve: number;
  ammoShotgunMag: number;
  ammoShotgunReserve: number;
  isReloading: boolean;
  reloadEndTime: number;
  kills: number;
  deaths: number;
  survivalTime: number;
  eliminationCause: string;
  lastProcessedSeq: number;
}

export interface ClientLootSnapshot {
  id: string;
  type: LootType;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface ClientSafeZoneSnapshot {
  centerX: number;
  centerZ: number;
  radius: number;
  targetRadius: number;
  phase: number;
  shrinking: boolean;
  phaseTimeRemaining: number;
  damagePerSec: number;
}

export interface NotificationItem {
  id: string;
  text: string;
  tone: 'info' | 'pickup' | 'warning' | 'kill';
  expiresAt: number;
}

export interface DamageFlash {
  amount: number;
  cause: 'weapon' | 'safe_zone';
  timestamp: number;
}

const SETTINGS_KEY = 'los_settings_v1';
const PROFILE_KEY = 'los_profile_v1';
const RECENT_MATCHES_KEY = 'los_recent_matches_v1';
const AVATAR_IMAGE_KEY = 'los_avatar_image_v1';

const DEFAULT_SETTINGS: PlayerSettings = {
  mouseSensitivity: 1.0,
  mobileSensitivity: 1.2,
  graphicsQuality: 'high',
  masterVolume: 0.7,
  musicVolume: 0.35,
  sfxVolume: 0.85,
  muted: false,
};

function loadSettings(): PlayerSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_SETTINGS;
}

function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlayerProfile;
      if (/^Scout-\d{3}$/.test(parsed.username)) {
        parsed.username = 's3dot';
        localStorage.setItem(PROFILE_KEY, JSON.stringify(parsed));
      }
      if (!['crimson', 'cobalt', 'emerald', 'amber', 'violet'].includes(parsed.avatar)) {
        parsed.avatar = 'crimson';
        localStorage.setItem(PROFILE_KEY, JSON.stringify(parsed));
      }
      if (typeof parsed.xp !== 'number') parsed.xp = 0;
      if (typeof parsed.level !== 'number') parsed.level = 1;
      return parsed;
    }
  } catch {
    // ignore
  }
  const randomId = `p_${Math.random().toString(36).slice(2, 10)}`;
  const profile: PlayerProfile = {
    id: randomId,
    username: 's3dot',
    avatar: 'crimson',
    totalMatches: 0,
    totalWins: 0,
    totalKills: 0,
    totalDeaths: 0,
    totalSurvivalTime: 0,
    xp: 0,
    level: 1,
  };
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
  return profile;
}

function loadRecentMatches(): MatchResultPayload[] {
  try {
    const raw = localStorage.getItem(RECENT_MATCHES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function loadAvatarImage(): string | null {
  try {
    return localStorage.getItem(AVATAR_IMAGE_KEY);
  } catch {
    return null;
  }
}

interface GameStoreState {
  // Connection & room
  connected: boolean;
  connecting: boolean;
  offlineMode: boolean;
  connectionError: string | null;
  roomCode: string | null;
  sessionId: string | null;
  latencyMs: number;
  phase: MatchPhase;
  countdownSec: number;
  matchTimeSec: number;
  maxMatchDurationSec: number;
  aliveCount: number;
  hostSessionId: string;
  chaosEvent: string;
  crownHolderId: string;
  airdropSpawned: boolean;
  finalDuel: boolean;
  screenShake: number;
  killStreak: number;

  // Entities
  players: Record<string, ClientPlayerSnapshot>;
  loot: Record<string, ClientLootSnapshot>;
  safeZone: ClientSafeZoneSnapshot;
  killFeed: KillEvent[];

  // Transient combat feedback
  recentShots: ShotEvent[];
  notifications: NotificationItem[];
  hitMarker: { timestamp: number; isKill: boolean } | null;
  damageFlash: DamageFlash | null;
  matchResult: MatchResultPayload | null;
  spectateTargetId: string | null;
  paused: boolean;
  pointerLocked: boolean;
  isAiming: boolean;
  lobbyError: string | null;

  // Persistent user data
  settings: PlayerSettings;
  profile: PlayerProfile;
  recentMatches: MatchResultPayload[];
  customAvatarImage: string | null;

  // Actions
  setConnected: (connected: boolean, error?: string | null) => void;
  setConnecting: (connecting: boolean) => void;
  setOfflineMode: (offline: boolean) => void;
  setRoomInfo: (roomCode: string | null, sessionId: string | null) => void;
  setLatencyMs: (ms: number) => void;
  syncRoomState: (patch: Partial<Pick<GameStoreState, 'phase' | 'countdownSec' | 'matchTimeSec' | 'maxMatchDurationSec' | 'aliveCount' | 'hostSessionId' | 'chaosEvent' | 'crownHolderId' | 'airdropSpawned' | 'finalDuel' | 'players' | 'loot' | 'safeZone'>>) => void;
  addScreenShake: (amount: number) => void;
  incrementKillStreak: () => number;
  addShotEvent: (shot: ShotEvent) => void;
  addKillEvent: (kill: KillEvent) => void;
  addPickupEvent: (pickup: PickupEvent) => void;
  pushNotification: (text: string, tone?: NotificationItem['tone']) => void;
  triggerHitMarker: (isKill: boolean) => void;
  triggerDamageFlash: (amount: number, cause: 'weapon' | 'safe_zone') => void;
  setMatchResult: (result: MatchResultPayload | null) => void;
  setSpectateTargetId: (id: string | null) => void;
  setPaused: (paused: boolean) => void;
  setPointerLocked: (locked: boolean) => void;
  setIsAiming: (aiming: boolean) => void;
  setLobbyError: (msg: string | null) => void;
  resetMatchTransient: () => void;
  leaveRoomReset: () => void;
  updateSettings: (patch: Partial<PlayerSettings>) => void;
  updateProfile: (patch: Partial<PlayerProfile>) => void;
  setCustomAvatarImage: (dataUrl: string | null) => void;
  recordMatchIntoProfile: (result: MatchResultPayload) => void;
}

const DEFAULT_SAFE_ZONE: ClientSafeZoneSnapshot = {
  centerX: 0,
  centerZ: 0,
  radius: 62,
  targetRadius: 42,
  phase: 0,
  shrinking: false,
  phaseTimeRemaining: 18,
  damagePerSec: 0,
};

export const useGameStore = create<GameStoreState>((set, get) => ({
  connected: false,
  connecting: false,
  offlineMode: false,
  connectionError: null,
  roomCode: null,
  sessionId: null,
  latencyMs: 0,
  phase: 'lobby',
  countdownSec: 0,
  matchTimeSec: 0,
  maxMatchDurationSec: 300,
  aliveCount: 0,
  hostSessionId: '',
  chaosEvent: 'none',
  crownHolderId: '',
  airdropSpawned: false,
  finalDuel: false,
  screenShake: 0,
  killStreak: 0,

  players: {},
  loot: {},
  safeZone: DEFAULT_SAFE_ZONE,
  killFeed: [],

  recentShots: [],
  notifications: [],
  hitMarker: null,
  damageFlash: null,
  matchResult: null,
  spectateTargetId: null,
  paused: false,
  pointerLocked: false,
  isAiming: false,
  lobbyError: null,

  settings: loadSettings(),
  profile: loadProfile(),
  recentMatches: loadRecentMatches(),
  customAvatarImage: loadAvatarImage(),

  setConnected: (connected, error = null) => set({ connected, connectionError: error }),
  setConnecting: (connecting) => set({ connecting }),
  setOfflineMode: (offlineMode) => set({ offlineMode }),
  setRoomInfo: (roomCode, sessionId) => set({ roomCode, sessionId }),
  setLatencyMs: (latencyMs) => set({ latencyMs }),
  addScreenShake: (amount) =>
    set((state) => ({ screenShake: Math.min(1, Math.max(state.screenShake, amount)) })),
  incrementKillStreak: () => {
    const next = get().killStreak + 1;
    set({ killStreak: next });
    return next;
  },

  syncRoomState: (patch) => set((state) => ({ ...state, ...patch })),

  addShotEvent: (shot) =>
    set((state) => ({
      recentShots: [...state.recentShots.slice(-24), shot],
    })),

  addKillEvent: (kill) =>
    set((state) => ({
      killFeed: [...state.killFeed.slice(-7), kill],
    })),

  addPickupEvent: (pickup) => {
    const labelMap: Record<LootType, string> = {
      health_small: '+25 HP Medkit',
      health_large: '+50 HP Medkit',
      armour_vest: '+50 Armour Vest',
      golden_airdrop: 'GOLDEN AIRDROP! Full HP + Armour + Rifle!',
      ammo_pistol: `+${pickup.amount} Pistol Ammo`,
      ammo_rifle: `+${pickup.amount} Rifle Ammo`,
      ammo_shotgun: `+${pickup.amount} Shotgun Shells`,
      weapon_pistol: 'Picked up Pistol',
      weapon_rifle: 'Picked up Assault Rifle',
      weapon_shotgun: 'Picked up Shotgun',
    };
    if (pickup.playerId === get().sessionId) {
      get().pushNotification(labelMap[pickup.type] ?? 'Picked up item', 'pickup');
    }
  },

  pushNotification: (text, tone = 'info') => {
    const id = `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const expiresAt = Date.now() + 3400;
    set((state) => ({
      notifications: [
        ...state.notifications.filter((n) => n.expiresAt > Date.now()).slice(-3),
        { id, text, tone, expiresAt },
      ],
    }));
  },

  triggerHitMarker: (isKill) => set({ hitMarker: { timestamp: Date.now(), isKill } }),

  triggerDamageFlash: (amount, cause) =>
    set({ damageFlash: { amount, cause, timestamp: Date.now() } }),

  setMatchResult: (matchResult) => set({ matchResult }),
  setSpectateTargetId: (spectateTargetId) => set({ spectateTargetId }),
  setPaused: (paused) => set({ paused }),
  setPointerLocked: (pointerLocked) => set({ pointerLocked }),
  setIsAiming: (isAiming) => set({ isAiming }),
  setLobbyError: (lobbyError) => set({ lobbyError }),

  resetMatchTransient: () =>
    set({
      killFeed: [],
      recentShots: [],
      notifications: [],
      hitMarker: null,
      damageFlash: null,
      matchResult: null,
      spectateTargetId: null,
      paused: false,
      lobbyError: null,
      killStreak: 0,
      screenShake: 0,
    }),

  leaveRoomReset: () =>
    set({
      connected: false,
      connecting: false,
      offlineMode: false,
      roomCode: null,
      sessionId: null,
      phase: 'lobby',
      countdownSec: 0,
      matchTimeSec: 0,
      aliveCount: 0,
      hostSessionId: '',
      players: {},
      loot: {},
      safeZone: DEFAULT_SAFE_ZONE,
      killFeed: [],
      recentShots: [],
      notifications: [],
      hitMarker: null,
      damageFlash: null,
      matchResult: null,
      spectateTargetId: null,
      paused: false,
      pointerLocked: false,
      isAiming: false,
      lobbyError: null,
    }),

  updateSettings: (patch) => {
    const next = { ...get().settings, ...patch };
    set({ settings: next });
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  },

  updateProfile: (patch) => {
    const next = { ...get().profile, ...patch };
    set({ profile: next });
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  },

  setCustomAvatarImage: (dataUrl) => {
    set({ customAvatarImage: dataUrl });
    try {
      if (dataUrl) {
        localStorage.setItem(AVATAR_IMAGE_KEY, dataUrl);
      } else {
        localStorage.removeItem(AVATAR_IMAGE_KEY);
      }
    } catch {
      // ignore
    }
  },

  recordMatchIntoProfile: (result) => {
    const sid = get().sessionId;
    const myRank = result.rankings.find((r) => r.sessionId === sid);
    if (!myRank) return;
    const p = get().profile;
    const won = !result.isDraw && result.winnerId === sid;
    const earnedXp = 40 + myRank.kills * 50 + (won ? 150 : 0);
    const totalXp = (p.xp || 0) + earnedXp;
    const newLevel = Math.floor(totalXp / 250) + 1;
    const next: PlayerProfile = {
      ...p,
      totalMatches: p.totalMatches + 1,
      totalWins: p.totalWins + (won ? 1 : 0),
      totalKills: p.totalKills + myRank.kills,
      totalDeaths: p.totalDeaths + myRank.deaths,
      totalSurvivalTime: p.totalSurvivalTime + myRank.survivalTime,
      xp: totalXp,
      level: newLevel,
    };
    const nextRecent = [result, ...get().recentMatches].slice(0, 15);
    set({ profile: next, recentMatches: nextRecent });
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
      localStorage.setItem(RECENT_MATCHES_KEY, JSON.stringify(nextRecent));
    } catch {
      // ignore
    }
  },
}));
