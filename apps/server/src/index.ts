import 'dotenv/config';
import http from 'http';
import express from 'express';
import cors from 'cors';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { GAME_CONSTANTS } from '@los/shared';
import { BattleRoyaleRoom } from './rooms/BattleRoyaleRoom';
import { roomRegistry } from './game/roomRegistry';
import { statsDb } from './database/client';

const PORT = Number(process.env.PORT || 2567);
const HOST = process.env.HOST || '0.0.0.0';
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';

const app = express();
app.use(
  cors({
    origin: CLIENT_ORIGIN === '*' ? true : CLIENT_ORIGIN.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json());

// Health check endpoint
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'last-one-standing-server',
    activeRooms: roomRegistry.listActive().length,
    uptimeSec: Math.round(process.uptime()),
  });
});

// Validate a 6-character room code before joining via WebSocket
app.get('/api/rooms/:code', (req, res) => {
  const result = roomRegistry.validateForJoin(req.params.code);
  if (!result.ok) {
    res.status(result.code === 'INVALID_CODE' ? 400 : result.code === 'NOT_FOUND' ? 404 : 409).json(result);
    return;
  }
  res.json({
    ok: true,
    roomId: result.entry.roomId,
    code: result.entry.code,
    playerCount: result.entry.playerCount,
    maxPlayers: result.entry.maxPlayers,
    phase: result.entry.phase,
  });
});

// Player stats endpoint
app.get('/api/stats/:userId', (req, res) => {
  const userId = String(req.params.userId || '').slice(0, 64);
  res.json(statsDb.getPlayerStats(userId));
});

app.get('/api/matches/recent', (_req, res) => {
  res.json(statsDb.getRecentMatches());
});

const httpServer = http.createServer(app);

const gameServer = new Server({
  transport: new WebSocketTransport({
    server: httpServer,
  }),
});

gameServer.define(GAME_CONSTANTS.ROOM_NAME, BattleRoyaleRoom);

export async function startServer(port = PORT): Promise<Server> {
  await gameServer.listen(port, HOST);
  console.info(
    JSON.stringify({
      event: 'server_started',
      host: HOST,
      port,
      room: GAME_CONSTANTS.ROOM_NAME,
    })
  );
  return gameServer;
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });

  const shutdown = async (signal: string) => {
    console.info(`Received ${signal}, shutting down gracefully...`);
    await gameServer.gracefullyShutdown(false);
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}
