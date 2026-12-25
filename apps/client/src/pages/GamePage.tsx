import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trophy, Skull, RotateCcw, Home } from 'lucide-react';
import { CHARACTER_COLORS } from '@los/shared';
import { useGameStore } from '../stores/gameStore';
import { networkService } from '../services/network';
import { GameScene } from '../game/GameScene';
import { HUD } from '../components/HUD';

export function GamePage() {
  const navigate = useNavigate();
  const roomCode = useGameStore((s) => s.roomCode);
  const sessionId = useGameStore((s) => s.sessionId);
  const phase = useGameStore((s) => s.phase);
  const matchResult = useGameStore((s) => s.matchResult);
  const players = useGameStore((s) => s.players);
  const localPlayer = sessionId ? players[sessionId] : null;

  useEffect(() => {
    if (!roomCode) {
      navigate('/', { replace: true });
    }
  }, [roomCode, navigate]);

  useEffect(() => {
    if (phase === 'lobby' && roomCode) {
      navigate(`/lobby/${roomCode}`, { replace: true });
    }
  }, [phase, roomCode, navigate]);

  const handleLeave = async () => {
    if (document.pointerLockElement) document.exitPointerLock();
    await networkService.leaveRoom();
    useGameStore.getState().leaveRoomReset();
    navigate('/');
  };

  const isWinner =
    matchResult && !matchResult.isDraw && matchResult.winnerId === sessionId;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950">
      <GameScene />
      <HUD onLeave={handleLeave} />

      {/* Victory / Defeat / Draw Overlay */}
      {matchResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md">
          <div className="glass-panel w-full max-w-lg rounded-3xl p-6 text-center text-white shadow-2xl sm:p-8">
            <div
              className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
                isWinner
                  ? 'bg-amber-400 text-slate-950'
                  : matchResult.isDraw
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-rose-500/25 text-rose-400 ring-1 ring-rose-500/40'
              }`}
            >
              {isWinner ? <Trophy className="h-9 w-9" /> : <Skull className="h-9 w-9" />}
            </div>

            <h2 className="font-display mt-4 text-3xl font-bold">
              {matchResult.isDraw
                ? 'DRAW!'
                : isWinner
                  ? 'VICTORY!'
                  : 'ELIMINATED'}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              {matchResult.isDraw
                ? 'No single survivor remained.'
                : `${matchResult.winnerName} is the Last One Standing!`}
            </p>

            {/* Rankings Table */}
            <div className="mt-6 space-y-2 text-left">
              {matchResult.rankings.map((r) => (
                <div
                  key={r.sessionId}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm ${
                    r.sessionId === sessionId
                      ? 'bg-amber-400/20 ring-1 ring-amber-400/50'
                      : 'bg-slate-900/70'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-display w-5 text-center font-bold text-slate-400">
                      #{r.finalPosition}
                    </span>
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: CHARACTER_COLORS[r.color]?.primary }}
                    />
                    <span className="font-semibold text-white">{r.username}</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-300">
                    <span>{r.kills} K</span>
                    <span>{Math.round(r.survivalTime)}s</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {localPlayer?.isHost && (
                <button
                  onClick={() => networkService.sendPlayAgain()}
                  className="flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300"
                >
                  <RotateCcw className="h-4 w-4" /> Play Again
                </button>
              )}
              <button
                onClick={handleLeave}
                className="flex items-center gap-2 rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
              >
                <Home className="h-4 w-4" /> Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
