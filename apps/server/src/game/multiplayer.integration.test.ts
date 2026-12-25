import { describe, expect, it, afterAll, beforeAll } from 'vitest';
import { Client } from 'colyseus.js';
import { startServer } from '../index';
import type { Server } from '@colyseus/core';
import { GAME_CONSTANTS } from '@los/shared';

const TEST_PORT = 2599;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

describe('4-Player Multiplayer Integration', () => {
  let server: Server;

  beforeAll(async () => {
    server = await startServer(TEST_PORT);
  });

  afterAll(async () => {
    await server.gracefullyShutdown(false);
  });

  it('allows 4 players to create, join by code, ready up, start, and sync state', async () => {
    const cA = new Client(`ws://127.0.0.1:${TEST_PORT}`);
    const cB = new Client(`ws://127.0.0.1:${TEST_PORT}`);
    const cC = new Client(`ws://127.0.0.1:${TEST_PORT}`);
    const cD = new Client(`ws://127.0.0.1:${TEST_PORT}`);

    const roomA = await cA.create(GAME_CONSTANTS.ROOM_NAME, { username: 'Alpha', color: 'crimson' });
    let roomCode = '';
    roomA.onMessage('room:joined', (m: { roomCode: string }) => {
      roomCode = m.roomCode;
    });
    await sleep(120);
    expect(roomCode).toMatch(/^[A-Z0-9]{6}$/);

    // Validate room code via HTTP endpoint
    const validateRes = await fetch(`http://127.0.0.1:${TEST_PORT}/api/rooms/${roomCode}`);
    const validateBody = (await validateRes.json()) as { ok: boolean; roomId: string };
    expect(validateBody.ok).toBe(true);

    const roomB = await cB.joinById(validateBody.roomId, { username: 'Bravo', color: 'cobalt' });
    const roomC = await cC.joinById(validateBody.roomId, { username: 'Charlie', color: 'emerald' });
    const roomD = await cD.joinById(validateBody.roomId, { username: 'Delta', color: 'amber' });

    await sleep(150);
    expect((roomA.state as { players: Map<string, unknown> }).players.size).toBe(4);

    // 5th player must be rejected (full)
    const fullCheck = await fetch(`http://127.0.0.1:${TEST_PORT}/api/rooms/${roomCode}`);
    expect(fullCheck.status).toBe(409);

    // Ready up all 4 players
    roomA.send('lobby:ready', { ready: true });
    roomB.send('lobby:ready', { ready: true });
    roomC.send('lobby:ready', { ready: true });
    roomD.send('lobby:ready', { ready: true });
    await sleep(120);

    // Host starts match
    roomA.send('lobby:start', {});
    await sleep(200);
    expect((roomA.state as { phase: string }).phase).toBe('countdown');

    // Wait for match countdown to complete
    await sleep(3200);
    expect((roomA.state as { phase: string }).phase).toBe('playing');

    // Move Player A and verify authoritative position updates
    const beforeX = (roomA.state as { players: Map<string, { x: number }> }).players.get(roomA.sessionId)?.x ?? 0;
    roomA.send('input', {
      seq: 1,
      moveX: 1,
      moveZ: 0,
      yaw: 0,
      pitch: 0,
      sprint: true,
      crouch: false,
      jump: false,
      dt: 0.1,
    });
    await sleep(120);
    const afterX = (roomA.state as { players: Map<string, { x: number }> }).players.get(roomA.sessionId)?.x ?? 0;
    expect(afterX).not.toBe(beforeX);

    await Promise.all([
      roomA.leave(true),
      roomB.leave(true),
      roomC.leave(true),
      roomD.leave(true),
    ]);
  }, 12000);

  it('launches a solo match with 3 AI bots that move and fight', async () => {
    const client = new Client(`ws://127.0.0.1:${TEST_PORT}`);
    const room = await client.create(GAME_CONSTANTS.ROOM_NAME, {
      username: 'SoloHero',
      color: 'crimson',
      isSolo: true,
    });
    await sleep(200);
    const players = (room.state as { players: Map<string, { isBot: boolean; x: number; z: number }> }).players;
    expect(players.size).toBe(4);
    expect((room.state as { phase: string }).phase).toBe('countdown');

    const bot1Start = players.get('bot_1');
    const startX = bot1Start?.x ?? 0;
    const startZ = bot1Start?.z ?? 0;

    // Wait for countdown + ~0.8s of AI gameplay
    await sleep(3900);
    expect((room.state as { phase: string }).phase).toBe('playing');
    const bot1Now = players.get('bot_1');
    const moved = Math.hypot((bot1Now?.x ?? 0) - startX, (bot1Now?.z ?? 0) - startZ);
    expect(moved).toBeGreaterThan(0.5);

    await room.leave(true);
  }, 12000);
});
