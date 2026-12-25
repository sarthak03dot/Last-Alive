import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, LogIn, Loader2 } from 'lucide-react';
import { normalizeRoomCode } from '@los/shared';
import { networkService } from '../services/network';
import { soundEngine } from '../services/audio';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function JoinRoomPage() {
  useDocumentMeta({
    title: 'Join Room — Last One Standing 3D Battle Royale',
    description: 'Enter a 6-character room code to join a live 4-player Battle Royale match.',
  });
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const normalized = normalizeRoomCode(code);
    if (!/^[A-Z0-9]{6}$/.test(normalized)) {
      setError('Enter a valid 6-character alphanumeric room code.');
      return;
    }

    setError(null);
    setLoading(true);
    soundEngine.playClick();
    try {
      const res = await networkService.joinRoomByCode(normalized);
      navigate(`/lobby/${res.roomCode}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join room.');
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 p-6 text-white">
      <div className="glass-panel w-full max-w-md rounded-3xl p-8 shadow-2xl">
        <button
          onClick={() => navigate('/')}
          className="mb-4 flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Menu
        </button>

        <h1 className="font-display text-3xl font-bold">Join Room</h1>
        <p className="mt-1 text-sm text-slate-400">
          Enter the 6-character room code shared by the host.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
            placeholder="ABC123"
            autoFocus
            className="w-full rounded-2xl bg-slate-900/90 px-4 py-4 text-center font-display text-3xl font-bold tracking-[0.35em] text-amber-300 ring-1 ring-white/15 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-400"
          />

          {error && (
            <div className="space-y-2.5 rounded-xl bg-rose-500/20 px-3.5 py-2.5 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/40">
              <p>{error}</p>
              <button
                type="button"
                onClick={() => navigate('/solo')}
                className="w-full rounded-lg bg-emerald-500 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                Play Solo Offline (vs 3 Bots)
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || code.trim().length !== 6}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 py-3.5 text-sm font-bold text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Joining...
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4" /> Join Match
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
