import { useEffect, useState } from 'react';
import {
  Crosshair,
  Heart,
  Shield,
  Users,
  Clock,
  Wifi,
  AlertTriangle,
  Volume2,
  VolumeX,
  Pause,
  Play,
  LogOut,
  Eye,
  RotateCcw,
} from 'lucide-react';
import {
  CHARACTER_COLORS,
  CHAOS_EVENT_LABELS,
  GAME_CONSTANTS,
  WEAPONS,
  type WeaponId,
} from '@los/shared';
import { useGameStore } from '../stores/gameStore';
import { networkService } from '../services/network';
import { mobileControlsRef } from '../game/GameScene';

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export function HUD({ onLeave }: { onLeave: () => void }) {
  const sessionId = useGameStore((s) => s.sessionId);
  const players = useGameStore((s) => s.players);
  const loot = useGameStore((s) => s.loot);
  const safeZone = useGameStore((s) => s.safeZone);
  const aliveCount = useGameStore((s) => s.aliveCount);
  const matchTimeSec = useGameStore((s) => s.matchTimeSec);
  const latencyMs = useGameStore((s) => s.latencyMs);
  const offlineMode = useGameStore((s) => s.offlineMode);
  const killFeed = useGameStore((s) => s.killFeed);
  const notifications = useGameStore((s) => s.notifications);
  const hitMarker = useGameStore((s) => s.hitMarker);
  const damageFlash = useGameStore((s) => s.damageFlash);
  const paused = useGameStore((s) => s.paused);
  const setPaused = useGameStore((s) => s.setPaused);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const spectateTargetId = useGameStore((s) => s.spectateTargetId);
  const setSpectateTargetId = useGameStore((s) => s.setSpectateTargetId);
  const pointerLocked = useGameStore((s) => s.pointerLocked);
  const phase = useGameStore((s) => s.phase);
  const countdownSec = useGameStore((s) => s.countdownSec);
  const chaosEvent = useGameStore((s) => s.chaosEvent);
  const crownHolderId = useGameStore((s) => s.crownHolderId);
  const finalDuel = useGameStore((s) => s.finalDuel);

  const [now, setNow] = useState(Date.now());
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    setIsTouch('ontouchstart' in window || navigator.maxTouchPoints > 0);
    const id = window.setInterval(() => setNow(Date.now()), 120);
    return () => window.clearInterval(id);
  }, []);

  const localPlayer = sessionId ? players[sessionId] : null;
  if (!localPlayer) return null;

  const isOutsideZone =
    localPlayer.alive &&
    Math.hypot(localPlayer.x - safeZone.centerX, localPlayer.z - safeZone.centerZ) >
      safeZone.radius;

  const equipped = localPlayer.equippedWeapon as WeaponId;
  const weaponCfg = WEAPONS[equipped];
  const magAmmo =
    equipped === 'pistol'
      ? localPlayer.ammoPistolMag
      : equipped === 'rifle'
        ? localPlayer.ammoRifleMag
        : localPlayer.ammoShotgunMag;
  const reserveAmmo =
    equipped === 'pistol'
      ? localPlayer.ammoPistolReserve
      : equipped === 'rifle'
        ? localPlayer.ammoRifleReserve
        : localPlayer.ammoShotgunReserve;

  const showHitMarker = hitMarker && now - hitMarker.timestamp < 220;
  const showDamageFlash = damageFlash && now - damageFlash.timestamp < 320;
  const activeNotes = notifications.filter((n) => n.expiresAt > now);

  const livingOthers = Object.values(players).filter((p) => p.alive);
  const spectatingPlayer = !localPlayer.alive
    ? livingOthers.find((p) => p.sessionId === spectateTargetId) ?? livingOthers[0]
    : null;

  // Mini-map coordinate transform
  const mapRadiusPx = 56;
  const mapScale = mapRadiusPx / GAME_CONSTANTS.ISLAND_RADIUS;

  const cycleSpectator = (dir: 1 | -1) => {
    if (livingOthers.length === 0) return;
    const idx = livingOthers.findIndex((p) => p.sessionId === spectatingPlayer?.sessionId);
    const next = (idx + dir + livingOthers.length) % livingOthers.length;
    setSpectateTargetId(livingOthers[next].sessionId);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Damage flash vignette */}
      {showDamageFlash && (
        <div
          className="pointer-events-none fixed inset-0 transition-opacity duration-150"
          style={{
            background:
              damageFlash.cause === 'safe_zone'
                ? 'radial-gradient(circle, transparent 50%, rgba(56,189,248,0.45) 100%)'
                : 'radial-gradient(circle, transparent 52%, rgba(239,68,68,0.5) 100%)',
          }}
        />
      )}

      {/* Portrait mode suggestion for phones */}
      <div className="portrait-warning-overlay pointer-events-none fixed inset-x-4 top-20 z-50 hidden items-center justify-center rounded-xl bg-amber-500/90 px-4 py-2 text-center text-xs font-semibold text-slate-950 shadow-lg">
        Rotate your phone to landscape for the best battle royale experience!
      </div>

      {/* Countdown overlay */}
      {phase === 'countdown' && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-slate-950/35 backdrop-blur-[2px]">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-amber-300">
            Match Starting
          </p>
          <p className="font-display mt-2 text-8xl font-bold text-white drop-shadow-2xl">
            {countdownSec > 0 ? countdownSec : 'GO!'}
          </p>
        </div>
      )}

      {/* Top Bar */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="glass-panel flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-semibold">
            <Users className="h-4 w-4 text-emerald-400" />
            <span>{aliveCount}</span>
            <span className="text-xs text-slate-400">Alive</span>
          </div>
          <div className="glass-panel flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-semibold">
            <Clock className="h-4 w-4 text-amber-400" />
            <span>{formatTime(matchTimeSec)}</span>
          </div>
          <div
            className={`glass-panel flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
              safeZone.shrinking ? 'text-rose-300 ring-1 ring-rose-500/50' : 'text-sky-300'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>
              Zone {safeZone.phase || 1}{' '}
              {safeZone.shrinking ? 'Shrinking' : `in ${Math.ceil(safeZone.phaseTimeRemaining)}s`}
            </span>
          </div>
          <div className="glass-panel hidden items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs text-slate-300 sm:flex">
            <Wifi
              className={`h-3.5 w-3.5 ${
                offlineMode
                  ? 'text-amber-400'
                  : latencyMs < 90
                    ? 'text-emerald-400'
                    : latencyMs < 180
                      ? 'text-amber-400'
                      : 'text-rose-400'
              }`}
            />
            <span>{offlineMode ? 'OFFLINE' : `${latencyMs}ms`}</span>
          </div>
          {chaosEvent !== 'none' && (
            <div className="glass-panel rounded-xl px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-purple-300 ring-1 ring-purple-500/40">
              {CHAOS_EVENT_LABELS[chaosEvent]?.title ?? chaosEvent}
            </div>
          )}
          {finalDuel && phase === 'playing' && (
            <div className="rounded-xl bg-rose-600/85 px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-white shadow">
              FINAL DUEL
            </div>
          )}
        </div>

        {/* Minimap + Kill Feed */}
        <div className="flex flex-col items-end gap-2">
          <div
            className="glass-panel relative overflow-hidden rounded-full border-2 border-slate-400/30 shadow-xl"
            style={{ width: mapRadiusPx * 2, height: mapRadiusPx * 2 }}
          >
            {/* Island circle */}
            <div
              className="absolute rounded-full bg-emerald-800/75"
              style={{
                width: mapRadiusPx * 1.85,
                height: mapRadiusPx * 1.85,
                left: '50%',
                top: '50%',
                transform: 'translate(-50%, -50%)',
              }}
            />
            {/* Safe zone circle */}
            <div
              className={`absolute rounded-full border-2 ${
                safeZone.shrinking ? 'border-rose-400' : 'border-sky-300'
              }`}
              style={{
                width: safeZone.radius * mapScale * 2,
                height: safeZone.radius * mapScale * 2,
                left: mapRadiusPx + safeZone.centerX * mapScale,
                top: mapRadiusPx + safeZone.centerZ * mapScale,
                transform: 'translate(-50%, -50%)',
              }}
            />
            {/* Uncollected loot dots */}
            {Object.values(loot)
              .filter((l) => !l.collected)
              .map((l) => (
                <div
                  key={l.id}
                  className="absolute h-1 w-1 rounded-full bg-amber-300/80"
                  style={{
                    left: mapRadiusPx + l.x * mapScale,
                    top: mapRadiusPx + l.z * mapScale,
                    transform: 'translate(-50%, -50%)',
                  }}
                />
              ))}
            {/* Bounty Crown leader dot on minimap */}
            {crownHolderId && players[crownHolderId]?.alive && (
              <div
                className="absolute h-2.5 w-2.5 rounded-full bg-amber-300 ring-2 ring-amber-500 shadow"
                style={{
                  left: mapRadiusPx + players[crownHolderId].x * mapScale,
                  top: mapRadiusPx + players[crownHolderId].z * mapScale,
                  transform: 'translate(-50%, -50%)',
                }}
                title="Bounty Crown Leader"
              />
            )}
            {/* Local player dot */}
            {localPlayer.alive && (
              <div
                className="absolute h-2.5 w-2.5 rounded-full bg-white ring-2 ring-emerald-400"
                style={{
                  left: mapRadiusPx + localPlayer.x * mapScale,
                  top: mapRadiusPx + localPlayer.z * mapScale,
                  transform: 'translate(-50%, -50%)',
                }}
              />
            )}
          </div>

          <div className="flex flex-col items-end gap-1">
            {killFeed.slice(-4).map((k, i) => (
              <div
                key={`${k.timestamp}_${i}`}
                className="rounded-lg bg-slate-950/75 px-2.5 py-1 text-[11px] font-medium text-slate-100 backdrop-blur"
              >
                {k.cause === 'safe_zone' ? (
                  <span className="text-sky-300">{k.victimName} eliminated by Zone</span>
                ) : k.cause === 'disconnect' ? (
                  <span className="text-slate-400">{k.victimName} disconnected</span>
                ) : (
                  <>
                    <span className="text-amber-300">{k.killerName || 'Unknown'}</span>
                    <span className="mx-1 text-slate-400">eliminated</span>
                    <span className="text-rose-300">{k.victimName}</span>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Outside zone warning */}
      {isOutsideZone && (
        <div className="pointer-events-none fixed left-1/2 top-20 -translate-x-1/2 rounded-xl bg-rose-600/85 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white shadow-lg">
          Outside Safe Zone! Taking {safeZone.damagePerSec} DPS
        </div>
      )}

      {/* Center Crosshair & Hit Marker */}
      {localPlayer.alive && phase === 'playing' && !paused && (
        <div className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="relative flex items-center justify-center">
            <Crosshair
              className={`h-6 w-6 drop-shadow ${
                showHitMarker
                  ? hitMarker.isKill
                    ? 'scale-125 text-rose-500'
                    : 'scale-110 text-amber-300'
                  : 'text-white/85'
              } transition-transform duration-75`}
            />
          </div>
          {!pointerLocked && !isTouch && (
            <p className="mt-8 whitespace-nowrap rounded-lg bg-slate-950/70 px-3 py-1 text-center text-[11px] text-slate-200">
              Click anywhere to lock mouse & aim
            </p>
          )}
        </div>
      )}

      {/* Notifications */}
      <div className="pointer-events-none fixed left-1/2 top-32 flex -translate-x-1/2 flex-col items-center gap-1.5">
        {activeNotes.map((n) => (
          <div
            key={n.id}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold shadow-lg backdrop-blur ${
              n.tone === 'pickup'
                ? 'bg-emerald-600/85 text-white'
                : n.tone === 'warning'
                  ? 'bg-amber-500/90 text-slate-950'
                  : n.tone === 'kill'
                    ? 'bg-rose-600/90 text-white'
                    : 'bg-slate-900/80 text-white'
            }`}
          >
            {n.text}
          </div>
        ))}
      </div>

      {/* Spectator Banner */}
      {!localPlayer.alive && phase === 'playing' && (
        <div className="pointer-events-auto fixed bottom-24 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-2xl bg-slate-950/85 px-5 py-3 text-white shadow-2xl ring-1 ring-white/15 backdrop-blur">
          <Eye className="h-4 w-4 text-sky-400" />
          <div className="text-xs">
            <p className="font-semibold text-sky-300">Spectating</p>
            <p className="text-sm font-bold">
              {spectatingPlayer ? spectatingPlayer.username : 'No survivors'}
            </p>
          </div>
          {livingOthers.length > 1 && (
            <div className="flex gap-1.5">
              <button
                onClick={() => cycleSpectator(-1)}
                className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs hover:bg-slate-700"
              >
                Prev
              </button>
              <button
                onClick={() => cycleSpectator(1)}
                className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs hover:bg-slate-700"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* Bottom Bar */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-left: Health & Armour */}
        <div className="glass-panel pointer-events-auto flex w-56 flex-col gap-1.5 rounded-2xl p-3 sm:w-64">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-rose-400">
              <Heart className="h-3.5 w-3.5" />
              {Math.ceil(localPlayer.health)} / 100
            </span>
            <span className="flex items-center gap-1 text-sky-300">
              <Shield className="h-3.5 w-3.5" />
              {Math.ceil(localPlayer.armour)}
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-900/90">
            <div
              className="h-full transition-all duration-150"
              style={{
                width: `${Math.max(0, Math.min(100, localPlayer.health))}%`,
                background:
                  localPlayer.health > 50
                    ? 'linear-gradient(90deg, #10b981, #22c55e)'
                    : localPlayer.health > 25
                      ? 'linear-gradient(90deg, #f59e0b, #eab308)'
                      : 'linear-gradient(90deg, #dc2626, #f43f5e)',
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>{CHARACTER_COLORS[localPlayer.color]?.label}</span>
            <span className="capitalize">
              {localPlayer.alive ? localPlayer.stance : 'Eliminated'}
            </span>
          </div>
        </div>

        {/* Bottom-right: Weapon & Ammo */}
        <div className="glass-panel pointer-events-auto flex flex-col items-end gap-1.5 rounded-2xl p-3">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-2xl font-bold text-white">
              {magAmmo}
            </span>
            <span className="text-sm text-slate-400">/ {reserveAmmo}</span>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <span>{localPlayer.isReloading ? 'Reloading...' : weaponCfg.name}</span>
          </div>
          <div className="flex gap-1.5">
            {(['pistol', 'rifle', 'shotgun'] as WeaponId[]).map((wId, idx) => {
              const owned =
                wId === 'pistol'
                  ? localPlayer.hasPistol
                  : wId === 'rifle'
                    ? localPlayer.hasRifle
                    : localPlayer.hasShotgun;
              return (
                <button
                  key={wId}
                  disabled={!owned || !localPlayer.alive}
                  onClick={() => networkService.sendSwitchWeapon(wId)}
                  className={`rounded-lg px-2 py-1 text-[10px] font-bold uppercase transition ${
                    equipped === wId
                      ? 'bg-amber-400 text-slate-950'
                      : owned
                        ? 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                        : 'bg-slate-900/50 text-slate-600'
                  }`}
                >
                  {idx + 1}:{wId.slice(0, 3)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile Touch Controls */}
      {isTouch && localPlayer.alive && phase === 'playing' && !paused && (
        <div className="pointer-events-none fixed inset-x-4 bottom-24 z-30 flex items-end justify-between">
          {/* D-Pad / Joystick */}
          <div className="pointer-events-auto grid grid-cols-3 gap-1.5">
            <div />
            <button
              onTouchStart={() => { mobileControlsRef.moveZ = 1; }}
              onTouchEnd={() => { mobileControlsRef.moveZ = 0; }}
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900/70 text-sm font-bold text-white ring-1 ring-white/20"
            >
              ▲
            </button>
            <div />
            <button
              onTouchStart={() => { mobileControlsRef.moveX = -1; }}
              onTouchEnd={() => { mobileControlsRef.moveX = 0; }}
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900/70 text-sm font-bold text-white ring-1 ring-white/20"
            >
              ◄
            </button>
            <button
              onTouchStart={() => { mobileControlsRef.moveZ = -1; }}
              onTouchEnd={() => { mobileControlsRef.moveZ = 0; }}
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900/70 text-sm font-bold text-white ring-1 ring-white/20"
            >
              ▼
            </button>
            <button
              onTouchStart={() => { mobileControlsRef.moveX = 1; }}
              onTouchEnd={() => { mobileControlsRef.moveX = 0; }}
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900/70 text-sm font-bold text-white ring-1 ring-white/20"
            >
              ►
            </button>
          </div>

          {/* Action buttons */}
          <div className="pointer-events-auto flex flex-col gap-2">
            <div className="flex gap-2">
              <button
                onTouchStart={() => { mobileControlsRef.jumpRequested = true; }}
                className="rounded-xl bg-sky-500/80 px-3.5 py-2 text-xs font-bold text-white"
              >
                JUMP
              </button>
              <button
                onClick={() => networkService.sendReload()}
                className="rounded-xl bg-slate-800/80 px-3 py-2 text-xs font-bold text-white"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                onClick={() => networkService.sendInteract()}
                className="rounded-xl bg-emerald-500/80 px-3 py-2 text-xs font-bold text-white"
              >
                USE
              </button>
            </div>
            <button
              onTouchStart={() => { mobileControlsRef.firing = true; }}
              onTouchEnd={() => { mobileControlsRef.firing = false; }}
              className="rounded-2xl bg-rose-500/90 px-8 py-4 text-sm font-black uppercase tracking-wider text-white shadow-lg"
            >
              FIRE
            </button>
          </div>
        </div>
      )}

      {/* Pause button */}
      <button
        onClick={() => setPaused(!paused)}
        className="glass-panel pointer-events-auto fixed left-1/2 top-3 -translate-x-1/2 rounded-xl p-2 text-slate-200 hover:bg-slate-800/80"
        title="Pause (ESC)"
      >
        {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
      </button>

      {/* Pause Modal */}
      {paused && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-sm rounded-3xl p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white">Paused</h2>
            <div className="mt-5 space-y-3 text-left text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Audio</span>
                <button
                  onClick={() => updateSettings({ muted: !settings.muted })}
                  className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {settings.muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
                  {settings.muted ? 'Muted' : 'On'}
                </button>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs text-slate-300">
                  <span>Mouse Sensitivity</span>
                  <span>{settings.mouseSensitivity.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={2.5}
                  step={0.1}
                  value={settings.mouseSensitivity}
                  onChange={(e) => updateSettings({ mouseSensitivity: Number(e.target.value) })}
                  className="w-full accent-amber-400"
                />
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                onClick={() => setPaused(false)}
                className="flex items-center justify-center gap-2 rounded-xl bg-amber-400 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300"
              >
                <Play className="h-4 w-4" /> Resume
              </button>
              <button
                onClick={onLeave}
                className="flex items-center justify-center gap-2 rounded-xl bg-rose-500/20 py-2.5 text-sm font-semibold text-rose-300 ring-1 ring-rose-500/40 hover:bg-rose-500/30"
              >
                <LogOut className="h-4 w-4" /> Leave Match
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
