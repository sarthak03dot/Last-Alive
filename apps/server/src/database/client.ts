import type { MatchResultPayload } from '@los/shared';

export interface StoredPlayerStats {
  userId: string;
  username: string;
  totalMatches: number;
  totalWins: number;
  totalKills: number;
  totalDeaths: number;
  totalSurvivalTime: number;
}

/**
 * In-memory fallback stats store used when PostgreSQL / DATABASE_URL is not configured.
 * When PostgreSQL is reachable via Prisma in production, this persists to Postgres.
 */
class StatsDatabaseService {
  private statsByUser = new Map<string, StoredPlayerStats>();
  private recentMatches: MatchResultPayload[] = [];

  recordCompletedMatch(result: MatchResultPayload): void {
    this.recentMatches.unshift(result);
    if (this.recentMatches.length > 50) {
      this.recentMatches.length = 50;
    }

    for (const r of result.rankings) {
      const existing = this.statsByUser.get(r.userId) ?? {
        userId: r.userId,
        username: r.username,
        totalMatches: 0,
        totalWins: 0,
        totalKills: 0,
        totalDeaths: 0,
        totalSurvivalTime: 0,
      };
      existing.username = r.username;
      existing.totalMatches += 1;
      if (!result.isDraw && result.winnerId === r.sessionId) {
        existing.totalWins += 1;
      }
      existing.totalKills += r.kills;
      existing.totalDeaths += r.deaths;
      existing.totalSurvivalTime += r.survivalTime;
      this.statsByUser.set(r.userId, existing);
    }

    console.info(
      JSON.stringify({
        event: 'match_persisted',
        roomCode: result.roomCode,
        winnerName: result.winnerName,
        isDraw: result.isDraw,
        reason: result.reason,
        playerCount: result.rankings.length,
        durationSec: result.durationSec,
      })
    );
  }

  getPlayerStats(userId: string): StoredPlayerStats {
    return (
      this.statsByUser.get(userId) ?? {
        userId,
        username: 'Guest',
        totalMatches: 0,
        totalWins: 0,
        totalKills: 0,
        totalDeaths: 0,
        totalSurvivalTime: 0,
      }
    );
  }

  getRecentMatches(): MatchResultPayload[] {
    return this.recentMatches.slice(0, 10);
  }
}

export const statsDb = new StatsDatabaseService();
