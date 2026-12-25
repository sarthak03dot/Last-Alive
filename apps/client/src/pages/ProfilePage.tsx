import { useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { ArrowLeft, Check, Play, Trophy, Skull, Clock, Target, Upload, Trash2, User } from 'lucide-react';
import type * as THREE from 'three';
import {
  CHARACTER_COLOR_ORDER,
  CHARACTER_COLORS,
  type PlayerColorId,
} from '@los/shared';
import { useGameStore } from '../stores/gameStore';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { soundEngine } from '../services/audio';
import { CharacterModel } from '../game/characters/CharacterModel';

function SpinningShowcaseCharacter({ color }: { color: PlayerColorId }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = Math.PI + Math.sin(clock.elapsedTime * 0.6) * 0.45;
    }
  });
  return (
    <group ref={ref} position={[0, -0.95, 0]}>
      <CharacterModel color={color} anim="idle" equippedWeapon="rifle" scale={1.18} />
    </group>
  );
}

function MiniCharacterPreview({ color }: { color: PlayerColorId }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = Math.PI + clock.elapsedTime * 0.65;
    }
  });
  return (
    <group ref={ref} position={[0, -0.92, 0]}>
      <CharacterModel color={color} anim="idle" equippedWeapon="pistol" scale={1.05} />
    </group>
  );
}

export function ProfilePage() {
  useDocumentMeta({
    title: 'Profile & 3D Character Customization — Last One Standing',
    description:
      'Customize your player name, upload a custom avatar, inspect all 5 3D characters, and track your career Battle Royale stats.',
  });

  const navigate = useNavigate();
  const profile = useGameStore((s) => s.profile);
  const recentMatches = useGameStore((s) => s.recentMatches);
  const customAvatarImage = useGameStore((s) => s.customAvatarImage);
  const updateProfile = useGameStore((s) => s.updateProfile);
  const setCustomAvatarImage = useGameStore((s) => s.setCustomAvatarImage);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [nameInput, setNameInput] = useState(profile.username);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/webp', 0.85);
        setCustomAvatarImage(compressed);
        soundEngine.playClick();
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const selectedColor = profile.avatar;
  const selectedMeta = CHARACTER_COLORS[selectedColor] ?? CHARACTER_COLORS.crimson;

  const winRate =
    profile.totalMatches > 0
      ? Math.round((profile.totalWins / profile.totalMatches) * 100)
      : 0;
  const avgSurvival =
    profile.totalMatches > 0
      ? Math.round(profile.totalSurvivalTime / profile.totalMatches)
      : 0;

  const handleSaveName = () => {
    const trimmed = nameInput.trim();
    if (trimmed.length < 2) return;
    updateProfile({ username: trimmed });
    soundEngine.playClick();
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  const handleSelectCharacter = (cid: PlayerColorId) => {
    soundEngine.playClick();
    updateProfile({ avatar: cid });
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-y-auto overflow-x-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 text-white">
      {/* Top header */}
      <header className="flex items-center justify-between border-b border-white/10 px-5 py-4 sm:px-8">
        <button
          onClick={() => {
            soundEngine.playClick();
            navigate('/');
          }}
          className="flex items-center gap-2 rounded-xl bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Menu
        </button>

        <h1 className="font-display text-lg font-bold tracking-wide sm:text-2xl">
          PROFILE &amp; <span className="text-amber-400">CHARACTER</span>
        </h1>

        <button
          onClick={() => {
            soundEngine.playClick();
            navigate('/solo');
          }}
          className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg transition hover:brightness-110"
        >
          <Play className="h-3.5 w-3.5 fill-slate-950" />
          Play Solo
        </button>
      </header>

      {/* Main Content */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-6 p-5 lg:grid-cols-12 lg:p-8">
        {/* Left: Big Interactive 3D Character Stage */}
        <section className="glass-panel relative flex min-h-[380px] flex-col overflow-hidden rounded-3xl lg:col-span-6 lg:min-h-[520px]">
          <div className="pointer-events-none absolute left-5 top-5 z-10">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white shadow"
              style={{ backgroundColor: selectedMeta.primary }}
            >
              {selectedMeta.label}
            </span>
            <p className="mt-1.5 font-display text-2xl font-bold text-white drop-shadow">
              {profile.username}
            </p>
            <p className="text-[11px] text-slate-400">Drag to rotate character</p>
          </div>

          <Canvas
            shadows
            camera={{ position: [0, 0.35, 3.3], fov: 44 }}
            className="h-full w-full flex-1"
          >
            <color attach="background" args={['#0b1220']} />
            <ambientLight intensity={0.75} />
            <hemisphereLight args={['#dbeafe', '#1e293b', 0.8]} />
            <directionalLight position={[4, 6, 5]} intensity={2.0} castShadow />
            <directionalLight position={[-4, 3, -3]} intensity={0.6} color="#93c5fd" />

            {/* Pedestal */}
            <mesh position={[0, -1.0, 0]} receiveShadow>
              <cylinderGeometry args={[1.15, 1.35, 0.14, 48]} />
              <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.4} />
            </mesh>
            <mesh position={[0, -0.925, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[1.02, 1.12, 48]} />
              <meshBasicMaterial color={selectedMeta.primary} />
            </mesh>

            <SpinningShowcaseCharacter color={selectedColor} />
            <OrbitControls enablePan={false} enableZoom={false} minPolarAngle={1.1} maxPolarAngle={1.55} />
          </Canvas>
        </section>

        {/* Right: Name, Small 3D Character Picker Grid, Stats */}
        <section className="flex flex-col gap-5 lg:col-span-6">
          {/* Display Name & Avatar Image */}
          <div className="glass-panel rounded-3xl p-5">
            <h2 className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Player Name &amp; Avatar
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              {customAvatarImage ? (
                <img
                  src={customAvatarImage}
                  alt={profile.username}
                  className="h-12 w-12 rounded-2xl object-cover ring-2 ring-amber-400/70"
                />
              ) : (
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow ring-2 ring-white/20"
                  style={{
                    background: `linear-gradient(135deg, ${selectedMeta.primary}, ${selectedMeta.secondary})`,
                  }}
                >
                  <User className="h-6 w-6" />
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
              >
                <Upload className="h-3.5 w-3.5 text-sky-400" />
                Upload Image
              </button>
              {customAvatarImage && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setCustomAvatarImage(null);
                  }}
                  className="flex items-center gap-1 rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Use Character Avatar
                </button>
              )}
            </div>
            <div className="mt-3 flex gap-2.5">
              <input
                value={nameInput}
                maxLength={18}
                onChange={(e) => setNameInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                placeholder="Enter your name..."
                className="flex-1 rounded-xl bg-slate-900/90 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              <button
                onClick={handleSaveName}
                className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
              >
                {savedNotice ? <Check className="h-4 w-4" /> : null}
                {savedNotice ? 'Saved!' : 'Save'}
              </button>
            </div>
          </div>

          {/* Small Clickable 3D Character Cards */}
          <div className="glass-panel rounded-3xl p-5">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Choose Your Character
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {CHARACTER_COLOR_ORDER.map((cid) => {
                const cfg = CHARACTER_COLORS[cid];
                const active = selectedColor === cid;
                return (
                  <button
                    key={cid}
                    onClick={() => handleSelectCharacter(cid)}
                    className={`group relative flex flex-col overflow-hidden rounded-2xl text-left transition ${
                      active
                        ? 'bg-slate-800/90 ring-2 ring-amber-400 shadow-lg shadow-amber-500/20'
                        : 'bg-slate-900/70 ring-1 ring-white/10 hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="relative h-36 w-full bg-slate-950/60">
                      <Canvas dpr={1} camera={{ position: [0, 0.2, 3.05], fov: 44 }}>
                        <ambientLight intensity={0.85} />
                        <directionalLight position={[3, 5, 4]} intensity={1.7} />
                        <MiniCharacterPreview color={cid} />
                      </Canvas>
                      {active && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow">
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between border-t border-white/5 bg-slate-950/60 px-3 py-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: cfg.primary }}
                        />
                        <span className="truncate font-display text-sm font-bold text-white">
                          {cfg.label}
                        </span>
                      </div>
                      {active && (
                        <span className="shrink-0 text-[10px] font-bold uppercase text-amber-300">
                          Selected
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Level & XP Bar */}
          <div className="glass-panel rounded-3xl p-5">
            <div className="mb-2 flex items-center justify-between text-xs font-bold">
              <span className="text-amber-300">Level {profile.level ?? 1}</span>
              <span className="text-slate-400">{(profile.xp ?? 0) % 250} / 250 XP</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900/90">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-300"
                style={{ width: `${(((profile.xp ?? 0) % 250) / 250) * 100}%` }}
              />
            </div>
          </div>

          {/* Career Stats */}
          <div className="glass-panel grid grid-cols-2 gap-3 rounded-3xl p-5 sm:grid-cols-4">
            <div className="rounded-2xl bg-slate-900/70 p-3 text-center">
              <Trophy className="mx-auto mb-1 h-4 w-4 text-amber-400" />
              <p className="font-display text-xl font-bold text-white">{profile.totalWins}</p>
              <p className="text-[10px] uppercase text-slate-400">Wins</p>
            </div>
            <div className="rounded-2xl bg-slate-900/70 p-3 text-center">
              <Target className="mx-auto mb-1 h-4 w-4 text-emerald-400" />
              <p className="font-display text-xl font-bold text-white">{winRate}%</p>
              <p className="text-[10px] uppercase text-slate-400">Win Rate</p>
            </div>
            <div className="rounded-2xl bg-slate-900/70 p-3 text-center">
              <Skull className="mx-auto mb-1 h-4 w-4 text-rose-400" />
              <p className="font-display text-xl font-bold text-white">{profile.totalKills}</p>
              <p className="text-[10px] uppercase text-slate-400">Kills</p>
            </div>
            <div className="rounded-2xl bg-slate-900/70 p-3 text-center">
              <Clock className="mx-auto mb-1 h-4 w-4 text-sky-400" />
              <p className="font-display text-xl font-bold text-white">{avgSurvival}s</p>
              <p className="text-[10px] uppercase text-slate-400">Avg Time</p>
            </div>
          </div>

          {/* Local Match History (saved in localStorage) */}
          {recentMatches.length > 0 && (
            <div className="glass-panel rounded-3xl p-5">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Recent Matches (Saved Locally)
              </h2>
              <div className="space-y-2">
                {recentMatches.slice(0, 5).map((m, idx) => {
                  const me = m.rankings.find((r) => r.userId === profile.id);
                  const won = !m.isDraw && me && m.winnerId === me.sessionId;
                  return (
                    <div
                      key={`${m.roomCode}_${idx}`}
                      className="flex items-center justify-between rounded-xl bg-slate-900/70 px-3.5 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                            won
                              ? 'bg-amber-400/20 text-amber-300'
                              : m.isDraw
                                ? 'bg-sky-400/20 text-sky-300'
                                : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {won ? 'WIN' : m.isDraw ? 'DRAW' : `#${me?.finalPosition ?? '-'}`}
                        </span>
                        <span className="font-semibold text-slate-200">
                          {m.roomCode === 'SOLO-AI' ? 'Offline Solo' : `Room ${m.roomCode}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-slate-400">
                        <span>{me?.kills ?? 0} K</span>
                        <span>{Math.round(m.durationSec)}s</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
