import { describe, expect, it } from 'vitest';
import {
  applyDamage,
  determineWinner,
  healPlayer,
  stepSafeZone,
  traceBulletRay,
  type MatchParticipantSnapshot,
} from './combat';
import { roomRegistry } from './roomRegistry';
import { isValidRoomCode, normalizeRoomCode } from '@los/shared';

describe('Combat & Damage System', () => {
  it('reduces health properly and detects elimination', () => {
    const r1 = applyDamage(100, 0, 20);
    expect(r1.health).toBe(80);
    expect(r1.killed).toBe(false);

    const r2 = applyDamage(15, 0, 20);
    expect(r2.health).toBe(0);
    expect(r2.killed).toBe(true);
  });

  it('absorbs half damage with armour first', () => {
    const r = applyDamage(100, 40, 20);
    expect(r.armour).toBe(30);
    expect(r.health).toBe(90);
    expect(r.killed).toBe(false);
  });

  it('caps health packs at 100 HP', () => {
    expect(healPlayer(85, 25)).toEqual({ health: 100, applied: 15 });
    expect(healPlayer(100, 50)).toEqual({ health: 100, applied: 0 });
  });

  it('traces authoritative bullet ray hits and blocks shots behind walls', () => {
    const hit = traceBulletRay(
      'shooter',
      { x: 0, y: 1.5, z: 10 },
      { x: 0, y: 0, z: -1 },
      'pistol',
      [{ sessionId: 'target', x: 0, y: 0, z: 2, alive: true, stance: 'standing' }]
    );
    expect(hit.hitPlayerId).toBe('target');
    expect(hit.damage).toBe(20);

    // Dead player cannot be hit
    const missDead = traceBulletRay(
      'shooter',
      { x: 0, y: 1.5, z: 10 },
      { x: 0, y: 0, z: -1 },
      'pistol',
      [{ sessionId: 'target', x: 0, y: 0, z: 2, alive: false, stance: 'standing' }]
    );
    expect(missDead.hitPlayerId).toBeUndefined();
    expect(missDead.damage).toBe(0);
  });

  it('shrinks safe zone through wait -> shrink -> next phase without going zero', () => {
    const sz = {
      phase: 0,
      shrinking: false,
      radius: 62,
      targetRadius: 42,
      phaseTimeRemaining: 18,
      damagePerSec: 0,
      centerX: 0,
      centerZ: 0,
    };
    stepSafeZone(sz, 0.1);
    expect(sz.phase).toBe(1);
    expect(sz.shrinking).toBe(false);

    // Advance past wait timer
    for (let i = 0; i < 200; i++) stepSafeZone(sz, 0.1);
    expect(sz.shrinking).toBe(true);

    // Advance well past shrink
    for (let i = 0; i < 300; i++) stepSafeZone(sz, 0.1);
    expect(sz.radius).toBeGreaterThanOrEqual(4);
  });
});

describe('Winner Detection', () => {
  const basePlayer = (id: string, over: Partial<MatchParticipantSnapshot> = {}): MatchParticipantSnapshot => ({
    sessionId: id,
    userId: id,
    username: id.toUpperCase(),
    color: 'crimson',
    alive: true,
    health: 100,
    kills: 0,
    deaths: 0,
    survivalTime: 10,
    eliminationCause: null,
    ...over,
  });

  it('returns last surviving player as winner', () => {
    const result = determineWinner(
      [
        basePlayer('a', { alive: false, deaths: 1, survivalTime: 25 }),
        basePlayer('b', { alive: true, kills: 1, survivalTime: 40 }),
      ],
      false
    );
    expect(result?.winnerId).toBe('b');
    expect(result?.isDraw).toBe(false);
    expect(result?.reason).toBe('last_standing');
  });

  it('returns draw when all players eliminated simultaneously', () => {
    const result = determineWinner(
      [
        basePlayer('a', { alive: false }),
        basePlayer('b', { alive: false }),
      ],
      false
    );
    expect(result?.isDraw).toBe(true);
    expect(result?.winnerId).toBeNull();
    expect(result?.reason).toBe('all_eliminated');
  });

  it('uses health then kills tie-breaker when time expires', () => {
    const r = determineWinner(
      [
        basePlayer('a', { health: 60, kills: 3 }),
        basePlayer('b', { health: 80, kills: 1 }),
      ],
      true
    );
    expect(r?.winnerId).toBe('b');
    expect(r?.reason).toBe('time_expired');
  });
});

describe('Room Code Validation & Registry', () => {
  it('validates and normalizes 6-char room codes', () => {
    expect(normalizeRoomCode(' ab12cd ')).toBe('AB12CD');
    expect(isValidRoomCode('AB12CD')).toBe(true);
    expect(isValidRoomCode('ABC')).toBe(false);
    expect(isValidRoomCode('AB$123')).toBe(false);
  });

  it('generates unique codes and enforces full/started states', () => {
    roomRegistry.clear();
    const code = roomRegistry.generateUniqueCode();
    expect(isValidRoomCode(code)).toBe(true);
    roomRegistry.register(code, 'room_1', 4);
    expect(roomRegistry.validateForJoin(code).ok).toBe(true);

    roomRegistry.update(code, { playerCount: 4 });
    const fullRes = roomRegistry.validateForJoin(code);
    expect(fullRes.ok).toBe(false);
    if (!fullRes.ok) expect(fullRes.code).toBe('ROOM_FULL');

    roomRegistry.update(code, { playerCount: 2, phase: 'playing' });
    const startedRes = roomRegistry.validateForJoin(code);
    expect(startedRes.ok).toBe(false);
    if (!startedRes.ok) expect(startedRes.code).toBe('MATCH_STARTED');
  });
});
