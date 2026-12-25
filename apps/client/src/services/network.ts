import { Client, Room } from 'colyseus.js';
import {
  GAME_CONSTANTS,
  normalizeRoomCode,
  type ClientInputMessage,
  type KillEvent,
  type LootType,
  type MatchPhase,
  type MatchResultPayload,
  type PickupEvent,
  type PlayerColorId,
  type ShootMessage,
  type ShotEvent,
  type WeaponId,
} from '@los/shared';
import {
  useGameStore,
  type ClientLootSnapshot,
  type ClientPlayerSnapshot,
} from '../stores/gameStore';
import { soundEngine } from './audio';
import { offlineEngine } from './offlineEngine';

const WS_URL = import.meta.env.VITE_SERVER_URL || 'ws://localhost:2567';
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:2567';

interface RawStateShape {
  roomCode: string;
  phase: string;
  countdownSec: number;
  matchTimeSec: number;
  maxMatchDurationSec: number;
  aliveCount: number;
  hostSessionId: string;
  chaosEvent?: string;
  crownHolderId?: string;
  airdropSpawned?: boolean;
  finalDuel?: boolean;
  players: Map<string, Record<string, unknown>> | Record<string, Record<string, unknown>>;
  loot: Map<string, Record<string, unknown>> | Record<string, Record<string, unknown>>;
  safeZone: Record<string, unknown>;
}

function iterateSchemaMap(
  collection: Map<string, Record<string, unknown>> | Record<string, Record<string, unknown>> | undefined,
  fn: (key: string, val: Record<string, unknown>) => void
): void {
  if (!collection) return;
  if (typeof (collection as Map<string, Record<string, unknown>>).forEach === 'function') {
    (collection as Map<string, Record<string, unknown>>).forEach((val, key) => fn(key, val));
  } else {
    for (const [key, val] of Object.entries(collection)) {
      fn(key, val);
    }
  }
}

class NetworkService {
  private client: Client | null = null;
  private room: Room<RawStateShape> | null = null;
  private pingTimer: number | null = null;
  private isJoining = false;
  private createRoomPromise: Promise<{ roomCode: string }> | null = null;

  private getClient(): Client {
    if (!this.client) {
      this.client = new Client(WS_URL);
    }
    return this.client;
  }

  getActiveRoom(): Room<RawStateShape> | null {
    return this.room;
  }

  async isServerReachable(timeoutMs = 1200): Promise<boolean> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${API_URL}/health`, { signal: controller.signal });
      return res.ok;
    } catch {
      return false;
    } finally {
      window.clearTimeout(timer);
    }
  }

  async createRoom(isSolo = false): Promise<{ roomCode: string }> {
    if (this.createRoomPromise) {
      return this.createRoomPromise;
    }
    if (this.isJoining) {
      throw new Error('Already connecting to a room...');
    }
    this.isJoining = true;
    const store = useGameStore.getState();
    store.setConnecting(true);
    store.setLobbyError(null);
    store.setConnected(false, null);
    store.setOfflineMode(false);

    this.createRoomPromise = (async () => {
      try {
        await this.leaveRoom();

        if (isSolo) {
          const online = await this.isServerReachable(1200);
          if (!online) {
            return offlineEngine.startSoloMatch();
          }
        }

        const { profile } = store;
        const room = await this.getClient().create<RawStateShape>(GAME_CONSTANTS.ROOM_NAME, {
          username: profile.username,
          color: profile.avatar,
          userId: profile.id,
          isPrivate: !isSolo,
          isCreate: true,
          isSolo,
        });

        this.attachRoomListeners(room);

        const roomCode = await new Promise<string>((resolve, reject) => {
          const timer = window.setTimeout(() => reject(new Error('Timed out waiting for room code')), 6000);
          const check = (msg: { roomCode: string }) => {
            window.clearTimeout(timer);
            resolve(msg.roomCode);
          };
          room.onMessage('room:joined', check);
          if (room.state?.roomCode) {
            window.clearTimeout(timer);
            resolve(room.state.roomCode);
          }
        });

        store.setRoomInfo(roomCode, room.sessionId);
        store.setConnected(true, null);
        store.setConnecting(false);
        return { roomCode };
      } catch (err) {
        if (isSolo) {
          return offlineEngine.startSoloMatch();
        }
        const msg = err instanceof Error ? err.message : 'Unable to create room. Is the server running?';
        store.setConnected(false, msg);
        store.setConnecting(false);
        throw new Error(msg);
      } finally {
        this.isJoining = false;
        this.createRoomPromise = null;
      }
    })();

    return this.createRoomPromise;
  }

  async joinRoomByCode(rawCode: string): Promise<{ roomCode: string }> {
    if (this.isJoining) {
      throw new Error('Already joining a room...');
    }
    const code = normalizeRoomCode(rawCode);
    if (!/^[A-Z0-9]{6}$/.test(code)) {
      throw new Error('Room code must be exactly 6 alphanumeric characters.');
    }

    this.isJoining = true;
    const store = useGameStore.getState();
    store.setConnecting(true);
    store.setConnected(false, null);
    store.setLobbyError(null);

    try {
      // Validate room code with HTTP API first for clear user-facing errors
      const res = await fetch(`${API_URL}/api/rooms/${encodeURIComponent(code)}`);
      const body = (await res.json()) as {
        ok: boolean;
        roomId?: string;
        error?: string;
        code?: string;
      };
      if (!res.ok || !body.ok || !body.roomId) {
        throw new Error(body.error || 'Invalid or expired room code.');
      }

      await this.leaveRoom();
      const { profile } = store;
      const room = await this.getClient().joinById<RawStateShape>(body.roomId, {
        username: profile.username,
        color: profile.avatar,
        userId: profile.id,
        roomCode: code,
      });

      this.attachRoomListeners(room);
      store.setRoomInfo(code, room.sessionId);
      store.setConnected(true, null);
      store.setConnecting(false);
      return { roomCode: code };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message.includes('Failed to fetch')
            ? 'Cannot reach game server. Please ensure the server is running.'
            : err.message
          : 'Failed to join room.';
      store.setConnected(false, msg);
      store.setConnecting(false);
      throw new Error(msg);
    } finally {
      this.isJoining = false;
    }
  }

  private attachRoomListeners(room: Room<RawStateShape>): void {
    this.room = room;

    const pushStateToStore = (state: RawStateShape) => {
      if (!state) return;
      const players: Record<string, ClientPlayerSnapshot> = {};
      iterateSchemaMap(state.players, (key, p) => {
        players[key] = {
          sessionId: String(p.sessionId ?? key),
          userId: String(p.userId ?? ''),
          username: String(p.username ?? 'Player'),
          color: (p.color as PlayerColorId) ?? 'crimson',
          isHost: Boolean(p.isHost),
          ready: Boolean(p.ready),
          connected: Boolean(p.connected),
          alive: Boolean(p.alive),
          x: Number(p.x ?? 0),
          y: Number(p.y ?? 0),
          z: Number(p.z ?? 0),
          vx: Number(p.vx ?? 0),
          vy: Number(p.vy ?? 0),
          vz: Number(p.vz ?? 0),
          yaw: Number(p.yaw ?? 0),
          pitch: Number(p.pitch ?? 0),
          grounded: Boolean(p.grounded ?? true),
          stance: p.stance === 'crouching' ? 'crouching' : 'standing',
          anim: String(p.anim ?? 'idle'),
          health: Number(p.health ?? 100),
          armour: Number(p.armour ?? 0),
          equippedWeapon: (p.equippedWeapon as WeaponId) ?? 'pistol',
          hasPistol: Boolean(p.hasPistol ?? true),
          hasRifle: Boolean(p.hasRifle ?? false),
          hasShotgun: Boolean(p.hasShotgun ?? false),
          ammoPistolMag: Number(p.ammoPistolMag ?? 0),
          ammoPistolReserve: Number(p.ammoPistolReserve ?? 0),
          ammoRifleMag: Number(p.ammoRifleMag ?? 0),
          ammoRifleReserve: Number(p.ammoRifleReserve ?? 0),
          ammoShotgunMag: Number(p.ammoShotgunMag ?? 0),
          ammoShotgunReserve: Number(p.ammoShotgunReserve ?? 0),
          isReloading: Boolean(p.isReloading),
          reloadEndTime: Number(p.reloadEndTime ?? 0),
          kills: Number(p.kills ?? 0),
          deaths: Number(p.deaths ?? 0),
          survivalTime: Number(p.survivalTime ?? 0),
          eliminationCause: String(p.eliminationCause ?? ''),
          lastProcessedSeq: Number(p.lastProcessedSeq ?? 0),
        };
      });

      const loot: Record<string, ClientLootSnapshot> = {};
      iterateSchemaMap(state.loot, (key, item) => {
        loot[key] = {
          id: String(item.id ?? key),
          type: (item.type as LootType) ?? 'health_small',
          x: Number(item.x ?? 0),
          y: Number(item.y ?? 0),
          z: Number(item.z ?? 0),
          collected: Boolean(item.collected),
        };
      });

      const sz = state.safeZone ?? {};
      useGameStore.getState().syncRoomState({
        phase: (state.phase as MatchPhase) ?? 'lobby',
        countdownSec: Number(state.countdownSec ?? 0),
        matchTimeSec: Number(state.matchTimeSec ?? 0),
        maxMatchDurationSec: Number(state.maxMatchDurationSec ?? 300),
        aliveCount: Number(state.aliveCount ?? 0),
        hostSessionId: String(state.hostSessionId ?? ''),
        chaosEvent: String(state.chaosEvent ?? 'none'),
        crownHolderId: String(state.crownHolderId ?? ''),
        airdropSpawned: Boolean(state.airdropSpawned),
        finalDuel: Boolean(state.finalDuel),
        players,
        loot,
        safeZone: {
          centerX: Number(sz.centerX ?? 0),
          centerZ: Number(sz.centerZ ?? 0),
          radius: Number(sz.radius ?? 62),
          targetRadius: Number(sz.targetRadius ?? 42),
          phase: Number(sz.phase ?? 0),
          shrinking: Boolean(sz.shrinking),
          phaseTimeRemaining: Number(sz.phaseTimeRemaining ?? 18),
          damagePerSec: Number(sz.damagePerSec ?? 0),
        },
      });
    };

    room.onStateChange((state) => {
      pushStateToStore(state);
    });

    room.onMessage('room:joined', (msg: { roomCode: string; sessionId: string }) => {
      useGameStore.getState().setRoomInfo(msg.roomCode, msg.sessionId);
    });

    room.onMessage('lobby:error', (msg: { message: string }) => {
      useGameStore.getState().setLobbyError(msg.message);
      useGameStore.getState().pushNotification(msg.message, 'warning');
    });

    room.onMessage('lobby:reset', () => {
      useGameStore.getState().resetMatchTransient();
    });

    room.onMessage('match:countdown', (msg: { seconds: number }) => {
      useGameStore.getState().resetMatchTransient();
      useGameStore.getState().pushNotification(`Match starting in ${msg.seconds}...`, 'warning');
    });

    room.onMessage('match:started', () => {
      useGameStore.getState().pushNotification('FIGHT! Last one standing wins!', 'info');
    });

    room.onMessage('combat:shot', (shot: ShotEvent) => {
      const store = useGameStore.getState();
      store.addShotEvent(shot);
      const local = store.sessionId ? store.players[store.sessionId] : null;
      const dist = local
        ? Math.hypot(local.x - shot.origin.x, local.z - shot.origin.z)
        : 0;
      const scale = shot.shooterId === store.sessionId ? 1 : Math.max(0.1, 1 - dist / 65);
      soundEngine.playShot(shot.weaponId, scale);
    });

    room.onMessage('combat:hit_marker', (msg: { isKill: boolean }) => {
      useGameStore.getState().triggerHitMarker(msg.isKill);
      soundEngine.playHitMarker(msg.isKill);
    });

    room.onMessage('match:airdrop', () => {
      useGameStore.getState().pushNotification('GOLDEN AIRDROP landed in the center!', 'pickup');
    });

    room.onMessage('match:final_duel', () => {
      useGameStore.getState().pushNotification('FINAL DUEL! 2 survivors remain!', 'kill');
    });

    room.onMessage('combat:damaged', (msg: { amount: number; cause: 'weapon' | 'safe_zone' }) => {
      useGameStore.getState().triggerDamageFlash(msg.amount, msg.cause);
      if (msg.cause === 'weapon') {
        useGameStore.getState().addScreenShake(0.45);
      }
    });

    room.onMessage('combat:eliminated', (kill: KillEvent) => {
      const store = useGameStore.getState();
      store.addKillEvent(kill);
      if (kill.victimId === store.sessionId) {
        soundEngine.playDefeat();
        store.pushNotification('You were eliminated! Entering spectator mode.', 'kill');
      } else if (kill.killerId === store.sessionId) {
        const streak = store.incrementKillStreak();
        soundEngine.playKill(streak);
        const banner =
          streak >= 3
            ? `RAMPAGE! ${streak} KILLS!`
            : streak === 2
              ? `DOUBLE KILL! (${kill.victimName})`
              : `Eliminated ${kill.victimName}!`;
        store.pushNotification(banner, 'kill');
        store.addScreenShake(0.35);
      }
    });

    room.onMessage('loot:picked', (pickup: PickupEvent) => {
      useGameStore.getState().addPickupEvent(pickup);
      if (pickup.playerId === useGameStore.getState().sessionId) {
        soundEngine.playPickup();
      }
    });

    room.onMessage('match:ended', (result: MatchResultPayload) => {
      const store = useGameStore.getState();
      store.setMatchResult(result);
      store.recordMatchIntoProfile(result);
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
      if (!result.isDraw && result.winnerId === store.sessionId) {
        soundEngine.playVictory();
      } else {
        soundEngine.playDefeat();
      }
    });

    room.onMessage('pong', (msg: { t: number }) => {
      const rtt = Math.max(1, Date.now() - (msg.t || Date.now()));
      useGameStore.getState().setLatencyMs(rtt);
    });

    room.onLeave(() => {
      this.stopHeartbeat();
      useGameStore.getState().setConnected(false, null);
    });

    room.onError((_code, message) => {
      useGameStore.getState().pushNotification(message || 'Network error occurred', 'warning');
    });

    this.startHeartbeat();
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.pingTimer = window.setInterval(() => {
      this.room?.send('ping', { t: Date.now() });
    }, 2000);
  }

  private stopHeartbeat(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  sendReady(ready: boolean): void {
    this.room?.send('lobby:ready', { ready });
  }

  sendColor(color: PlayerColorId): void {
    this.room?.send('lobby:color', { color });
  }

  sendStartMatch(): void {
    this.room?.send('lobby:start', {});
  }

  sendPlayAgain(): void {
    if (offlineEngine.isActive()) {
      offlineEngine.playAgain();
      return;
    }
    this.room?.send('match:play_again', {});
  }

  sendInput(input: ClientInputMessage): void {
    if (offlineEngine.isActive()) {
      offlineEngine.handleInput(input);
      return;
    }
    this.room?.send('input', input);
  }

  sendShoot(msg: ShootMessage): void {
    if (offlineEngine.isActive()) {
      offlineEngine.handleShoot(msg);
      return;
    }
    this.room?.send('combat:shoot', msg);
  }

  sendReload(): void {
    if (offlineEngine.isActive()) {
      offlineEngine.handleReload();
      return;
    }
    this.room?.send('combat:reload', {});
  }

  sendSwitchWeapon(weaponId: WeaponId): void {
    if (offlineEngine.isActive()) {
      offlineEngine.handleSwitchWeapon(weaponId);
      return;
    }
    this.room?.send('combat:switch', { weaponId });
  }

  sendInteract(lootId?: string): void {
    if (offlineEngine.isActive()) {
      offlineEngine.handleInteract(lootId);
      return;
    }
    this.room?.send('loot:interact', lootId ? { lootId } : {});
  }

  async leaveRoom(): Promise<void> {
    this.stopHeartbeat();
    if (offlineEngine.isActive()) {
      offlineEngine.stop();
    }
    if (this.room) {
      try {
        await this.room.leave(true);
      } catch {
        // ignore
      }
      this.room = null;
    }
  }
}

export const networkService = new NetworkService();
