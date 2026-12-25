import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Copy,
  Check,
  Crown,
  Play,
  LogOut,
  Users,
  ShieldCheck,
} from 'lucide-react';
import {
  CHARACTER_COLOR_ORDER,
  CHARACTER_COLORS,
  GAME_CONSTANTS,
} from '@los/shared';
import { useGameStore } from '../stores/gameStore';
import { networkService } from '../services/network';
import { soundEngine } from '../services/audio';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function LobbyPage() {
  useDocumentMeta({
    title: 'Multiplayer Lobby — Last One Standing',
    description: 'Wait for players, pick your character color, and ready up for the Battle Royale match.',
  });
  const { roomCode: paramCode } = useParams();
  const navigate = useNavigate();
  const roomCode = useGameStore((s) => s.roomCode) || paramCode || '';
  const sessionId = useGameStore((s) => s.sessionId);
  const players = useGameStore((s) => s.players);
  const phase = useGameStore((s) => s.phase);
  const lobbyError = useGameStore((s) => s.lobbyError);

  const [copied, setCopied] = useState(false);

  const playerList = Object.values(players);
  const localPlayer = sessionId ? players[sessionId] : null;
  const allReady =
    playerList.length >= GAME_CONSTANTS.MIN_PLAYERS &&
    playerList.every((p) => p.ready);
  const takenColors = new Set(
    playerList
      .filter((p) => p.sessionId !== sessionId)
      .map((p) => p.color)
  );

  useEffect(() => {
    if (phase === 'countdown' || phase === 'playing') {
      navigate('/game', { replace: true });
    }
  }, [phase, navigate]);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      soundEngine.playClick();
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleLeave = async () => {
    soundEngine.playClick();
    await networkService.leaveRoom();
    useGameStore.getState().leaveRoomReset();
    navigate('/');
  };

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center overflow-y-auto overflow-x-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 p-4 text-white sm:p-8">
      <div className="glass-panel w-full max-w-3xl rounded-3xl p-6 shadow-2xl sm:p-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
              Private Lobby · Small Island
            </p>
            <h1 className="font-display mt-1 text-2xl font-bold sm:text-3xl">
              Room{' '}
              <span className="tracking-[0.2em] text-amber-300">{roomCode}</span>
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={copyCode}
              className="flex items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-700"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied!' : 'Copy Code'}
            </button>
            <div className="flex items-center gap-1.5 rounded-xl bg-slate-900/90 px-3 py-2 text-xs font-semibold text-slate-300">
              <Users className="h-4 w-4 text-emerald-400" />
              {playerList.length}/{GAME_CONSTANTS.MAX_PLAYERS}
            </div>
          </div>
        </div>

        {/* 4 Player Slots */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[0, 1, 2, 3].map((slotIdx) => {
            const p = playerList[slotIdx];
            if (!p) {
              return (
                <div
                  key={slotIdx}
                  className="flex h-28 items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 text-sm text-slate-500"
                >
                  Waiting for player {slotIdx + 1}...
                </div>
              );
            }
            const c = CHARACTER_COLORS[p.color] ?? CHARACTER_COLORS.crimson;
            return (
              <div
                key={p.sessionId}
                className={`flex items-center gap-4 rounded-2xl p-4 ring-1 transition ${
                  p.ready
                    ? 'bg-emerald-950/35 ring-emerald-500/40'
                    : 'bg-slate-900/70 ring-white/10'
                }`}
              >
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-display text-xl font-bold text-white shadow-lg"
                  style={{ backgroundColor: c.primary }}
                >
                  {p.username.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate font-bold text-white">{p.username}</p>
                    {p.isHost && (
                      <Crown className="h-4 w-4 shrink-0 text-amber-400" />
                    )}
                    {p.sessionId === sessionId && (
                      <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold">
                        YOU
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">{c.label}</p>
                  <p
                    className={`mt-1 text-xs font-semibold ${
                      p.ready ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {p.ready ? 'Ready' : 'Not Ready'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Color picker for local player */}
        {localPlayer && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900/50 p-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Your Outfit Color
            </span>
            <div className="flex gap-2">
              {CHARACTER_COLOR_ORDER.map((cid) => {
                const taken = takenColors.has(cid);
                const selected = localPlayer.color === cid;
                return (
                  <button
                    key={cid}
                    disabled={taken}
                    onClick={() => {
                      soundEngine.playClick();
                      networkService.sendColor(cid);
                    }}
                    className={`h-8 w-8 rounded-xl transition ${
                      selected
                        ? 'scale-110 ring-2 ring-white'
                        : taken
                          ? 'cursor-not-allowed opacity-25'
                          : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: CHARACTER_COLORS[cid].primary }}
                    title={taken ? 'Taken' : CHARACTER_COLORS[cid].label}
                  />
                );
              })}
            </div>
          </div>
        )}

        {lobbyError && (
          <div className="mt-4 rounded-xl bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/40">
            {lobbyError}
          </div>
        )}

        {/* Footer buttons */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={handleLeave}
            className="flex items-center gap-1.5 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700"
          >
            <LogOut className="h-4 w-4" /> Leave Room
          </button>

          <div className="flex items-center gap-2.5">
            {localPlayer && (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  networkService.sendReady(!localPlayer.ready);
                }}
                className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition ${
                  localPlayer.ready
                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                    : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                {localPlayer.ready ? 'Ready!' : 'Mark Ready'}
              </button>
            )}

            {localPlayer?.isHost && (
              <button
                disabled={!allReady}
                onClick={() => {
                  soundEngine.playClick();
                  networkService.sendStartMatch();
                }}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Play className="h-4 w-4 fill-slate-950" /> Start Match
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
