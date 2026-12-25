import { Link } from 'react-router-dom';
import { ArrowLeft, Play, Crosshair, Package } from 'lucide-react';
import { LOOT_LABELS, WEAPON_ORDER, WEAPONS } from '@los/shared';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { soundEngine } from '../services/audio';

export function WeaponsPage() {
  useDocumentMeta({
    title: 'Weapons & Loot Guide — Last One Standing 3D Battle Royale',
    description:
      'Compare Pistol, Assault Rifle, and Shotgun stats including damage, fire rate, range, and magazine size in Last One Standing.',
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
            Arsenal &amp; Supplies
          </p>
          <h1 className="font-display mt-2 text-3xl font-bold sm:text-5xl">
            Weapons &amp; Loot Guide
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
            Every weapon on Small Island has distinct ballistics, spread, and effective range. Choose
            the right tool for close-quarters village fights or open-arena duels.
          </p>
        </section>

        <section>
          <h2 className="font-display mb-4 flex items-center gap-2 text-xl font-bold text-amber-300">
            <Crosshair className="h-5 w-5" />
            Weapon Specifications
          </h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {WEAPON_ORDER.map((id) => {
              const w = WEAPONS[id];
              return (
                <article key={w.id} className="glass-panel rounded-3xl p-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-2xl font-bold text-white">{w.name}</h3>
                    <span
                      className="h-3.5 w-3.5 rounded-full ring-2 ring-white/20"
                      style={{ backgroundColor: w.color }}
                    />
                  </div>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-sky-300">
                    {w.automatic ? 'Full-Auto' : 'Semi-Auto'} · {w.pellets} {w.pellets > 1 ? 'Pellets' : 'Projectile'}
                  </p>
                  <dl className="mt-4 space-y-2 text-sm text-slate-300">
                    <div className="flex justify-between">
                      <dt>Damage</dt>
                      <dd className="font-semibold text-white">
                        {w.damage}{w.pellets > 1 ? ` × ${w.pellets}` : ''}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Magazine</dt>
                      <dd className="font-semibold text-white">{w.magazineSize} rounds</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Fire Rate</dt>
                      <dd className="font-semibold text-white">{w.fireRateMs} ms</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Reload Time</dt>
                      <dd className="font-semibold text-white">{(w.reloadTimeMs / 1000).toFixed(1)}s</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Effective Range</dt>
                      <dd className="font-semibold text-white">{w.range}m</dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>
        </section>

        <section className="glass-panel rounded-3xl p-6">
          <h2 className="font-display mb-4 flex items-center gap-2 text-xl font-bold text-emerald-300">
            <Package className="h-5 w-5" />
            Island Loot Items
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(LOOT_LABELS).map(([key, label]) => (
              <div key={key} className="rounded-2xl bg-slate-900/75 px-4 py-3 text-sm text-slate-200 ring-1 ring-white/10">
                <h3 className="font-semibold text-white">{label}</h3>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
