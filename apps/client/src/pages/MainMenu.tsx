import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Canvas, useFrame } from '@react-three/fiber';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Plus,
  LogIn,
  Settings,
  HelpCircle,
  User,
  Trophy,
  Crosshair,
  X,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CHARACTER_COLOR_ORDER,
  CHARACTER_COLORS,
  type GraphicsQuality,
  type PlayerColorId,
} from '@los/shared';
import { useGameStore } from '../stores/gameStore';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { networkService } from '../services/network';
import { soundEngine } from '../services/audio';
import { IslandEnvironment } from '../game/environment/IslandEnvironment';
import { CharacterModel } from '../game/characters/CharacterModel';

function MenuHeroCharacter({ color, username }: { color: PlayerColorId; username: string }) {
  const ref = useRef<THREE.Group | null>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      // Face toward the camera with a subtle confident turn
      ref.current.rotation.y = Math.PI + Math.sin(clock.elapsedTime * 0.55) * 0.42;
    }
  });
  return (
    <group ref={ref as never} position={[1.8, 0.25, 34]}>
      <CharacterModel color={color} username={username} anim="idle" equippedWeapon="rifle" scale={1.18} />
    </group>
  );
}

// Re-declare minimal THREE.Group type alias for MenuHeroCharacter without extra import
import type * as THREE from 'three';

type ModalType = 'settings' | 'howto' | 'profile' | null;

export function MainMenu() {
  useDocumentMeta({
    title: 'Last One Standing — Free 3D Multiplayer & Solo Battle Royale Web Game',
    description:
      'Play Last One Standing, a free browser-based 3D Battle Royale game. Battle up to 4 players online or play Solo vs 3 AI bots offline on Small Island.',
  });

  const navigate = useNavigate();
  const profile = useGameStore((s) => s.profile);
  const customAvatarImage = useGameStore((s) => s.customAvatarImage);
  const updateProfile = useGameStore((s) => s.updateProfile);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);

  const [modal, setModal] = useState<ModalType>(null);
  const [nameInput, setNameInput] = useState(profile.username);
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    networkService.isServerReachable(1200).then((ok) => {
      if (active) setServerOnline(ok);
    });

    soundEngine.startAmbientMusic();
    const unlockOnInteract = () => {
      soundEngine.unlock();
      soundEngine.startAmbientMusic();
    };
    window.addEventListener('pointerdown', unlockOnInteract, { once: true });
    window.addEventListener('keydown', unlockOnInteract, { once: true });

    return () => {
      active = false;
      window.removeEventListener('pointerdown', unlockOnInteract);
      window.removeEventListener('keydown', unlockOnInteract);
    };
  }, []);

  const winRate =
    profile.totalMatches > 0
      ? Math.round((profile.totalWins / profile.totalMatches) * 100)
      : 0;
  const avgSurvival =
    profile.totalMatches > 0
      ? Math.round(profile.totalSurvivalTime / profile.totalMatches)
      : 0;

  const handleAction = (path: string) => {
    soundEngine.unlock();
    soundEngine.playClick();
    soundEngine.startAmbientMusic();
    navigate(path);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950 text-white">
      {/* Live 3D animated background */}
      <div className="absolute inset-0">
        <Canvas shadows camera={{ position: [-1.2, 3.2, 39.5], fov: 50 }}>
          <IslandEnvironment shadows={settings.graphicsQuality !== 'low'} />
          <MenuHeroCharacter color={profile.avatar} username={profile.username} />
        </Canvas>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/55 to-transparent" />
      </div>

      {/* Foreground UI */}
      <div className="relative z-10 flex h-full flex-col justify-between p-6 sm:p-10">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 shadow-lg">
              <Crosshair className="h-6 w-6 text-slate-950" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight sm:text-2xl">
                LAST ONE <span className="text-amber-400">STANDING</span>
              </h1>
              <div className="flex items-center gap-2">
                <p className="text-[11px] font-medium uppercase tracking-widest text-slate-300">
                  4-Player Battle Royale
                </p>
                {serverOnline !== null && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      serverOnline
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                    title={
                      serverOnline
                        ? 'Multiplayer server connected'
                        : 'Server offline — Solo Mode & localStorage save work automatically'
                    }
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        serverOnline ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                    />
                    {serverOnline ? 'Online' : 'Offline Solo Ready'}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={() => { soundEngine.playClick(); navigate('/profile'); }}
            className="glass-panel flex items-center gap-2.5 rounded-2xl px-3.5 py-2 text-left transition hover:bg-slate-800/80"
          >
            {customAvatarImage ? (
              <img
                src={customAvatarImage}
                alt={profile.username}
                className="h-9 w-9 rounded-xl object-cover ring-2 ring-amber-400/70"
              />
            ) : (
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow ring-2 ring-white/25"
                style={{
                  background: `linear-gradient(135deg, ${CHARACTER_COLORS[profile.avatar]?.primary}, ${CHARACTER_COLORS[profile.avatar]?.secondary})`,
                }}
              >
                <User className="h-5 w-5" />
              </div>
            )}
            <div className="hidden sm:block">
              <p className="text-xs font-bold text-white">{profile.username}</p>
              <p className="text-[10px] font-semibold text-sky-300">
                {CHARACTER_COLORS[profile.avatar]?.label}
              </p>
              <p className="text-[10px] text-amber-300">
                {profile.totalWins} Wins · {profile.totalKills} Kills
              </p>
            </div>
          </button>
        </div>

        {/* Left Menu Column */}
        <div className="max-w-md">
          <motion.h2
            initial={{ y: 18, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="font-display text-4xl font-bold leading-tight sm:text-5xl"
          >
            Drop In. Loot Up.{' '}
            <span className="bg-gradient-to-r from-amber-300 to-rose-400 bg-clip-text text-transparent">
              Survive.
            </span>
          </motion.h2>
          <p className="mt-3 text-sm text-slate-300">
            Battle up to 3 friends on Small Island. Outlast the shrinking danger zone with
            server-authoritative combat.
          </p>

          <div className="mt-7 flex flex-col gap-3">
            <button
              onClick={() => handleAction('/solo')}
              className="flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-3.5 text-base font-bold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 active:scale-[0.99]"
            >
              <Play className="h-5 w-5 fill-slate-950" />
              Play Solo (vs 3 Bots)
            </button>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => handleAction('/create')}
                className="glass-panel flex items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold transition hover:bg-slate-800/80"
              >
                <Plus className="h-4 w-4 text-emerald-400" />
                Create Room
              </button>
              <button
                onClick={() => handleAction('/join')}
                className="glass-panel flex items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold transition hover:bg-slate-800/80"
              >
                <LogIn className="h-4 w-4 text-sky-400" />
                Join Room
              </button>
            </div>
          </div>

          {/* Character Color Selector */}
          <div className="mt-6">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Select Character
            </p>
            <div className="flex flex-wrap gap-2">
              {CHARACTER_COLOR_ORDER.map((cid) => {
                const cfg = CHARACTER_COLORS[cid];
                const active = profile.avatar === cid;
                return (
                  <button
                    key={cid}
                    onClick={() => {
                      soundEngine.playClick();
                      updateProfile({ avatar: cid });
                    }}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? 'bg-white text-slate-950 shadow-lg'
                        : 'glass-panel text-slate-200 hover:bg-slate-800/80'
                    }`}
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: cfg.primary }}
                    />
                    <span>{cfg.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom quick actions & stats */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => { soundEngine.playClick(); setModal('howto'); }}
              className="glass-panel flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
            >
              <HelpCircle className="h-4 w-4 text-sky-400" />
              How to Play
            </button>
            <button
              onClick={() => { soundEngine.playClick(); setModal('settings'); }}
              className="glass-panel flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
            >
              <Settings className="h-4 w-4 text-amber-400" />
              Settings
            </button>
            <button
              onClick={() => { soundEngine.playClick(); navigate('/profile'); }}
              className="glass-panel flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
            >
              <User className="h-4 w-4 text-emerald-400" />
              Profile
            </button>
            <nav aria-label="Game Guides" className="hidden items-center gap-2 pl-1 text-xs font-semibold text-slate-300 lg:flex">
              <Link to="/how-to-play" className="rounded-lg px-2 py-1 hover:text-amber-300">Guide</Link>
              <Link to="/weapons" className="rounded-lg px-2 py-1 hover:text-amber-300">Weapons</Link>
              <Link to="/characters" className="rounded-lg px-2 py-1 hover:text-amber-300">Characters</Link>
            </nav>
          </div>

          <div className="glass-panel hidden items-center gap-4 rounded-xl px-4 py-2 text-xs text-slate-300 md:flex">
            <span className="flex items-center gap-1.5">
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              Win Rate: <strong className="text-white">{winRate}%</strong>
            </span>
            <span>Matches: <strong className="text-white">{profile.totalMatches}</strong></span>
            <span>Kills: <strong className="text-white">{profile.totalKills}</strong></span>
          </div>
        </div>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {modal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
            onClick={() => setModal(null)}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel w-full max-w-md rounded-3xl p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold capitalize">
                  {modal === 'howto' ? 'How to Play' : modal}
                </h2>
                <button
                  onClick={() => setModal(null)}
                  className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {modal === 'howto' && (
                <div className="mt-4 space-y-2.5 text-sm text-slate-300">
                  <p>Four players spawn on Small Island. Be the <strong className="text-amber-300">last one standing</strong> to win.</p>
                  <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-900/70 p-3 text-xs">
                    <div><strong>WASD</strong> — Move</div>
                    <div><strong>Shift</strong> — Sprint</div>
                    <div><strong>Space</strong> — Jump</div>
                    <div><strong>C</strong> — Crouch</div>
                    <div><strong>Left Click</strong> — Fire</div>
                    <div><strong>Right Click</strong> — Aim</div>
                    <div><strong>R</strong> — Reload</div>
                    <div><strong>1 / 2 / 3</strong> — Weapons</div>
                    <div><strong>E</strong> — Pick up loot</div>
                    <div><strong>ESC</strong> — Pause</div>
                  </div>
                  <p className="text-xs text-slate-400">
                    Stay inside the shrinking blue/red safe zone or you will take continuous damage.
                  </p>
                </div>
              )}

              {modal === 'settings' && (
                <div className="mt-4 space-y-4 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">Audio Mute</span>
                    <button
                      onClick={() => updateSettings({ muted: !settings.muted })}
                      className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold"
                    >
                      {settings.muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
                      {settings.muted ? 'Muted' : 'Enabled'}
                    </button>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-xs text-slate-300">
                      <span>Mouse Sensitivity</span>
                      <span>{settings.mouseSensitivity.toFixed(1)}x</span>
                    </div>
                    <input
                      type="range" min={0.3} max={2.5} step={0.1}
                      value={settings.mouseSensitivity}
                      onChange={(e) => updateSettings({ mouseSensitivity: Number(e.target.value) })}
                      className="w-full accent-amber-400"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-xs text-slate-300">
                      <span>Master Volume</span>
                      <span>{Math.round(settings.masterVolume * 100)}%</span>
                    </div>
                    <input
                      type="range" min={0} max={1} step={0.05}
                      value={settings.masterVolume}
                      onChange={(e) => updateSettings({ masterVolume: Number(e.target.value) })}
                      className="w-full accent-amber-400"
                    />
                  </div>
                  <div>
                    <span className="mb-1.5 block text-xs text-slate-300">Graphics Quality</span>
                    <div className="grid grid-cols-3 gap-2">
                      {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                        <button
                          key={q}
                          onClick={() => updateSettings({ graphicsQuality: q })}
                          className={`rounded-xl py-2 text-xs font-semibold capitalize ${
                            settings.graphicsQuality === q
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {modal === 'profile' && (
                <div className="mt-4 space-y-4">
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">Display Name</label>
                    <div className="flex gap-2">
                      <input
                        value={nameInput}
                        maxLength={18}
                        onChange={(e) => setNameInput(e.target.value)}
                        className="flex-1 rounded-xl bg-slate-900 px-3 py-2 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-amber-400"
                      />
                      <button
                        onClick={() => {
                          const trimmed = nameInput.trim();
                          if (trimmed.length >= 2) {
                            updateProfile({ username: trimmed });
                            soundEngine.playClick();
                          }
                        }}
                        className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs text-slate-400">Select Character</label>
                    <div className="grid grid-cols-2 gap-2">
                      {CHARACTER_COLOR_ORDER.map((cid) => {
                        const cfg = CHARACTER_COLORS[cid];
                        const active = profile.avatar === cid;
                        return (
                          <button
                            key={cid}
                            onClick={() => {
                              soundEngine.playClick();
                              updateProfile({ avatar: cid });
                            }}
                            className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                              active
                                ? 'bg-amber-400 text-slate-950 shadow-lg'
                                : 'bg-slate-900/80 text-slate-200 ring-1 ring-white/10 hover:bg-slate-800'
                            }`}
                          >
                            <span
                              className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-black/20"
                              style={{ backgroundColor: cfg.primary }}
                            />
                            <span className="truncate">{cfg.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 text-center">
                    <div className="rounded-2xl bg-slate-900/70 p-3">
                      <p className="font-display text-2xl font-bold text-amber-400">{profile.totalWins}</p>
                      <p className="text-[11px] text-slate-400">Wins</p>
                    </div>
                    <div className="rounded-2xl bg-slate-900/70 p-3">
                      <p className="font-display text-2xl font-bold text-emerald-400">{winRate}%</p>
                      <p className="text-[11px] text-slate-400">Win Rate</p>
                    </div>
                    <div className="rounded-2xl bg-slate-900/70 p-3">
                      <p className="font-display text-2xl font-bold text-rose-400">{profile.totalKills}</p>
                      <p className="text-[11px] text-slate-400">Total Kills</p>
                    </div>
                    <div className="rounded-2xl bg-slate-900/70 p-3">
                      <p className="font-display text-2xl font-bold text-sky-400">{avgSurvival}s</p>
                      <p className="text-[11px] text-slate-400">Avg Survival</p>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
