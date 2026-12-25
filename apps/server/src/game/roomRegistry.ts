import { GAME_CONSTANTS } from '@los/shared';

interface RoomEntry {
  roomId: string;
  code: string;
  phase: string;
  playerCount: number;
  maxPlayers: number;
  createdAt: number;
}

class RoomRegistry {
  private byCode = new Map<string, RoomEntry>();

  generateUniqueCode(): string {
    const chars = GAME_CONSTANTS.ROOM_CODE_CHARS;
    for (let attempt = 0; attempt < 200; attempt++) {
      let code = '';
      for (let i = 0; i < GAME_CONSTANTS.ROOM_CODE_LENGTH; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      if (!this.byCode.has(code)) {
        return code;
      }
    }
    throw new Error('Unable to generate a unique room code');
  }

  register(code: string, roomId: string, maxPlayers: number = GAME_CONSTANTS.MAX_PLAYERS): void {
    const normalized = code.trim().toUpperCase();
    this.byCode.set(normalized, {
      roomId,
      code: normalized,
      phase: 'lobby',
      playerCount: 0,
      maxPlayers,
      createdAt: Date.now(),
    });
  }

  update(code: string, patch: Partial<Pick<RoomEntry, 'phase' | 'playerCount'>>): void {
    const normalized = code.trim().toUpperCase();
    const entry = this.byCode.get(normalized);
    if (entry) {
      Object.assign(entry, patch);
    }
  }

  unregister(code: string): void {
    this.byCode.delete(code.trim().toUpperCase());
  }

  getByCode(code: string): RoomEntry | undefined {
    return this.byCode.get(code.trim().toUpperCase());
  }

  validateForJoin(code: string):
    | { ok: true; entry: RoomEntry }
    | { ok: false; error: string; code: 'INVALID_CODE' | 'NOT_FOUND' | 'ROOM_FULL' | 'MATCH_STARTED' } {
    const normalized = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(normalized)) {
      return { ok: false, error: 'Room code must be exactly 6 alphanumeric characters.', code: 'INVALID_CODE' };
    }
    const entry = this.byCode.get(normalized);
    if (!entry) {
      return { ok: false, error: 'Room not found or expired.', code: 'NOT_FOUND' };
    }
    if (entry.phase !== 'lobby') {
      return { ok: false, error: 'Match has already started.', code: 'MATCH_STARTED' };
    }
    if (entry.playerCount >= entry.maxPlayers) {
      return { ok: false, error: 'Room is full (4/4 players).', code: 'ROOM_FULL' };
    }
    return { ok: true, entry };
  }

  listActive(): RoomEntry[] {
    return Array.from(this.byCode.values());
  }

  clear(): void {
    this.byCode.clear();
  }
}

export const roomRegistry = new RoomRegistry();
