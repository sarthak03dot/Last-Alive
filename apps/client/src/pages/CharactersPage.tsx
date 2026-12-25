import { Link } from 'react-router-dom';
import { ArrowLeft, Play, Users } from 'lucide-react';
import { CHARACTER_COLOR_ORDER, CHARACTER_COLORS } from '@los/shared';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { soundEngine } from '../services/audio';

const CHARACTER_BIOS: Record<string, string> = {
  crimson: 'Balanced tactical operative built for aggressive mid-range engagements.',
  cobalt: 'Armoured frontline specialist tuned for holding central arena cover.',
  emerald: 'Agile scout who excels at flanking villages and securing early loot.',
  amber: 'Heavy cybernetic combatant engineered to dominate close-quarters duels.',
  violet: 'Adaptive island survivalist thriving in late-game safe zone rotations.',
};

export function CharactersPage() {
  useDocumentMeta({
    title: 'Playable 3D Characters — Last One Standing Battle Royale',
    description:
      'Explore all 5 playable 3D rigged characters in Last One Standing: Soldier, Vanguard, Striker, Titan Mech, and Nomad.',
  });

  return (
    <div className="flex h-screen w-screen flex-col overflow-y-auto overflow-x-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 text-white">
      <header className="flex items-center justify-between border-b border-white/10 px-5 py-4 sm:px-8">
        <Link
          to="/"
          onClick={() => soundEngine.playClick()}
          className="flex items-center gap-2 rounded-xl bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Menu
        </Link>

        <nav className="flex items-center gap-3 text-xs font-semibold text-slate-300">
          <Link to="/how-to-play" className="hover:text-amber-300">How to Play</Link>
          <Link to="/weapons" className="hover:text-amber-300">Weapons</Link>
        </nav>

        <Link
          to="/solo"
          onClick={() => soundEngine.playClick()}
          className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg transition hover:brightness-110"
        >
          <Play className="h-3.5 w-3.5 fill-slate-950" />
          Play Solo
        </Link>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 p-6 sm:p-10">
        <section>
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
            Combat Roster
          </p>
          <h1 className="font-display mt-2 text-3xl font-bold sm:text-5xl">
            5 Playable 3D Characters
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
            Pick your fighter in the Main Menu or inspect them in full 3D on the{' '}
            <Link to="/profile" className="font-semibold text-amber-300 underline">
              Profile &amp; Character
            </Link>{' '}
            page.
          </p>
        </section>

        <section>
          <h2 className="font-display mb-4 flex items-center gap-2 text-xl font-bold text-sky-300">
            <Users className="h-5 w-5" />
            Available Fighters
          </h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CHARACTER_COLOR_ORDER.map((cid) => {
              const cfg = CHARACTER_COLORS[cid];
              return (
                <article key={cid} className="glass-panel rounded-3xl p-6">
                  <div className="flex items-center gap-3">
                    <span
                      className="h-10 w-10 rounded-2xl shadow ring-2 ring-white/20"
                      style={{
                        background: `linear-gradient(135deg, ${cfg.primary}, ${cfg.secondary})`,
                      }}
                    />
                    <div>
                      <h3 className="font-display text-xl font-bold text-white">{cfg.label}</h3>
                      <p className="text-xs uppercase tracking-wider text-slate-400">{cfg.id}</p>
                    </div>
                  </div>
                  <p className="mt-4 text-sm text-slate-300">{CHARACTER_BIOS[cid]}</p>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
