import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Crosshair } from 'lucide-react';

export function LoadingScreen({ onComplete }: { onComplete: () => void }) {
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('Initializing 3D engine...');

  useEffect(() => {
    const steps = [
      { p: 28, msg: 'Generating Small Island terrain...' },
      { p: 58, msg: 'Loading weapons & loot tables...' },
      { p: 84, msg: 'Connecting multiplayer services...' },
      { p: 100, msg: 'Ready to drop!' },
    ];
    let idx = 0;
    const id = window.setInterval(() => {
      if (idx < steps.length) {
        setProgress(steps[idx].p);
        setStatus(steps[idx].msg);
        idx += 1;
      } else {
        window.clearInterval(id);
        onComplete();
      }
    }, 260);
    return () => window.clearInterval(id);
  }, [onComplete]);

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 p-6 text-white">
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="flex flex-col items-center"
      >
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-400 to-rose-500 shadow-2xl shadow-amber-500/20">
          <Crosshair className="h-10 w-10 text-slate-950" />
        </div>
        <h1 className="font-display mt-6 text-4xl font-bold tracking-tight sm:text-5xl">
          LAST ONE <span className="text-amber-400">STANDING</span>
        </h1>
        <p className="mt-2 text-sm text-slate-400">3D Multiplayer Battle Royale</p>

        <div className="mt-10 h-2.5 w-72 overflow-hidden rounded-full bg-slate-800/90 ring-1 ring-white/10">
          <motion.div
            className="h-full bg-gradient-to-r from-amber-400 via-orange-400 to-rose-500"
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.22 }}
          />
        </div>
        <p className="mt-3 text-xs font-medium text-slate-300">{status}</p>
      </motion.div>
    </div>
  );
}
