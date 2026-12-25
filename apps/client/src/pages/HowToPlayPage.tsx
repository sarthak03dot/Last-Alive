import { Link } from 'react-router-dom';
import { ArrowLeft, Play, Crosshair, Shield, Compass, Keyboard, Smartphone } from 'lucide-react';
import { SAFE_ZONE_PHASES } from '@los/shared';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { soundEngine } from '../services/audio';

export function HowToPlayPage() {
  useDocumentMeta({
    title: 'How to Play — Last One Standing 3D Battle Royale Guide',
    description:
      'Learn controls, safe zone phases, loot pickups, Golden Airdrops, and survival tactics for Last One Standing 3D Battle Royale.',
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
          <Link to="/weapons" className="hover:text-amber-300">Weapons</Link>
          <Link to="/characters" className="hover:text-amber-300">Characters</Link>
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
            Field Manual · Small Island
          </p>
          <h1 className="font-display mt-2 text-3xl font-bold sm:text-5xl">
            How to Play Last One Standing
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
            Outlast up to 3 opponents on Small Island. Scavenge weapons, armour, and medkits while
            staying inside the shrinking energy barrier—online with friends or offline against AI bots.
          </p>
        </section>

        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <article className="glass-panel rounded-3xl p-6">
            <h2 className="font-display flex items-center gap-2 text-xl font-bold text-amber-300">
              <Keyboard className="h-5 w-5" />
              Desktop Controls
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              <li><strong className="text-white">W / A / S / D</strong> — Move across the island</li>
              <li><strong className="text-white">Mouse Move</strong> — Aim camera (click canvas to lock pointer)</li>
              <li><strong className="text-white">Left Click</strong> — Fire equipped weapon</li>
              <li><strong className="text-white">Right Click</strong> — Aim down sights</li>
              <li><strong className="text-white">Shift / Space / C</strong> — Sprint, Jump, and Crouch</li>
              <li><strong className="text-white">1 / 2 / 3</strong> — Switch Pistol, Assault Rifle, or Shotgun</li>
              <li><strong className="text-white">R / E / Esc</strong> — Reload, Pick up loot, Pause menu</li>
            </ul>
          </article>

          <article className="glass-panel rounded-3xl p-6">
            <h2 className="font-display flex items-center gap-2 text-xl font-bold text-sky-300">
              <Smartphone className="h-5 w-5" />
              Mobile &amp; Touch Controls
            </h2>
            <p className="mt-3 text-sm text-slate-300">
              Rotate your device to landscape mode for the best view. Use the left virtual thumbstick
              to move, drag the right side of the screen to aim, and tap the on-screen Fire, Jump,
              and Crouch buttons.
            </p>
            <h3 className="font-display mt-5 text-base font-bold text-white">
              Offline Solo &amp; Local Saving
            </h3>
            <p className="mt-1.5 text-sm text-slate-300">
              No server required for Solo Mode—your wins, kills, XP, level, custom avatar, and match
              history are automatically saved in your browser&apos;s localStorage.
            </p>
          </article>
        </section>

        <section className="glass-panel rounded-3xl p-6">
          <h2 className="font-display flex items-center gap-2 text-xl font-bold text-rose-300">
            <Compass className="h-5 w-5" />
            Shrinking Safe Zone Phases
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Stay inside the glowing energy ring. Standing outside deals increasing damage per second:
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SAFE_ZONE_PHASES.map((p) => (
              <article key={p.phase} className="rounded-2xl bg-slate-900/75 p-4 ring-1 ring-white/10">
                <h3 className="font-display text-base font-bold text-white">Phase {p.phase}</h3>
                <p className="mt-1 text-xs text-slate-400">Wait: {p.waitSec}s · Shrink: {p.shrinkSec}s</p>
                <p className="mt-2 text-sm font-semibold text-sky-300">Target Radius: {p.targetRadius}m</p>
                <p className="text-xs font-semibold text-rose-400">{p.damagePerSec} DPS outside</p>
              </article>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <article className="glass-panel rounded-3xl p-6">
            <h2 className="font-display flex items-center gap-2 text-xl font-bold text-emerald-300">
              <Shield className="h-5 w-5" />
              Loot &amp; Golden Airdrop
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Walk over Medkits (+25 / +50 HP), Armour Vests (+50 Armour), Weapons, and Ammo crates to
              collect them. At 45 seconds, a <strong className="text-amber-300">Golden Airdrop</strong>{' '}
              lands in the center arena—granting full Health, full Armour, and a loaded Assault Rifle.
            </p>
          </article>

          <article className="glass-panel rounded-3xl p-6">
            <h2 className="font-display flex items-center gap-2 text-xl font-bold text-amber-300">
              <Crosshair className="h-5 w-5" />
              Combat &amp; Winning
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Every shot uses line-of-sight raycasting around buildings, rocks, and trees. Eliminate all
              rivals to claim Victory—or hold the highest health and kills if the match timer expires.
            </p>
          </article>
        </section>
      </main>
    </div>
  );
}
