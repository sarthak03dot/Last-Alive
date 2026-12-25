import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, AlertCircle } from 'lucide-react';
import { networkService } from '../services/network';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function CreateRoomPage({ solo = false }: { solo?: boolean }) {
  useDocumentMeta({
    title: solo ? 'Play Solo — Last One Standing' : 'Create Room — Last One Standing',
    description: solo
      ? 'Start a Solo Battle Royale match against 3 AI bots on Small Island.'
      : 'Create a private 4-player multiplayer Battle Royale room.',
  });
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    networkService
      .createRoom(solo)
      .then(({ roomCode }) => {
        if (active) {
          navigate(solo ? '/game' : `/lobby/${roomCode}`, { replace: true });
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to create room.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [navigate, solo]);

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 p-6 text-white">
      <div className="glass-panel w-full max-w-md rounded-3xl p-8 text-center shadow-2xl">
        {loading ? (
          <>
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-amber-400" />
            <h1 className="font-display mt-4 text-2xl font-bold">
              {solo ? 'Launching Solo Match' : 'Creating Private Room'}
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              {solo
                ? 'Spawning 3 AI opponents on Small Island...'
                : 'Generating unique room code on the multiplayer server...'}
            </p>
          </>
        ) : (
          <>
            <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
            <h1 className="font-display mt-4 text-2xl font-bold">Connection Failed</h1>
            <p className="mt-2 text-sm text-rose-300">{error}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                onClick={() => navigate('/')}
                className="flex items-center gap-1.5 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-semibold hover:bg-slate-700"
              >
                <ArrowLeft className="h-4 w-4" /> Main Menu
              </button>
              <button
                onClick={() => navigate('/solo', { replace: true })}
                className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400"
              >
                Play Solo Offline
              </button>
              <button
                onClick={() => window.location.reload()}
                className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300"
              >
                Retry
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
