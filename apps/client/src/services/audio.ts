import type { WeaponId } from '@los/shared';
import { useGameStore } from '../stores/gameStore';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmRequested = false;
  private settingsUnsub: (() => void) | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      compressor.knee.setValueAtTime(12, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.15, this.ctx.currentTime);

      const master = this.ctx.createGain();
      master.gain.setValueAtTime(1, this.ctx.currentTime);
      master.connect(compressor);
      compressor.connect(this.ctx.destination);
      this.masterBus = master;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }

    if (!this.noiseBuffer && this.ctx) {
      const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.6, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  private getOutput(): AudioNode | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    return this.masterBus ?? ctx.destination;
  }

  unlock(): void {
    this.ensureContext();
    if (this.bgmRequested && this.bgmAudio && this.bgmAudio.paused) {
      this.syncBgmVolume(true);
      void this.bgmAudio.play().catch(() => undefined);
    }
  }

  private getVolume(kind: 'sfx' | 'music'): number {
    const s = useGameStore.getState().settings;
    if (s.muted) return 0;
    return s.masterVolume * (kind === 'music' ? s.musicVolume : s.sfxVolume);
  }

  playClick(): void {
    const vol = this.getVolume('sfx') * 0.14;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    const out = this.getOutput();
    if (!ctx || !out) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.04);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain).connect(out);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playFootstep(sprint = false, crouch = false): void {
    const vol = this.getVolume('sfx') * (crouch ? 0.08 : sprint ? 0.18 : 0.13);
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    const out = this.getOutput();
    if (!ctx || !out || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const pitchJitter = 0.88 + Math.random() * 0.24;

    // Soft grass/dirt crunch
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.setValueAtTime(pitchJitter, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime((sprint ? 750 : 600) * pitchJitter, now);
    filter.Q.setValueAtTime(1.1, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(vol * 0.75, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    src.connect(filter).connect(nGain).connect(out);
    src.start(now);
    src.stop(now + 0.085);

    // Subtle heel thump
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95 * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.06);
    oGain.gain.setValueAtTime(vol * 0.55, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(oGain).connect(out);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playJump(): void {
    const vol = this.getVolume('sfx') * 0.2;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    const out = this.getOutput();
    if (!ctx || !out || !this.noiseBuffer) return;

    const now = ctx.currentTime;

    // Cloth/air push-off whoosh
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 0.11);
    filter.Q.setValueAtTime(1.4, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(vol * 0.45, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(filter).connect(nGain).connect(out);
    src.start(now);
    src.stop(now + 0.13);

    // Low boot push thump
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.08);
    oGain.gain.setValueAtTime(vol * 0.45, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(oGain).connect(out);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  playLand(): void {
    const vol = this.getVolume('sfx') * 0.22;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    const out = this.getOutput();
    if (!ctx || !out || !this.noiseBuffer) return;

    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.09);
    oGain.gain.setValueAtTime(vol * 0.85, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(oGain).connect(out);
    osc.start(now);
    osc.stop(now + 0.11);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(vol * 0.45, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    src.connect(filter).connect(nGain).connect(out);
    src.start(now);
    src.stop(now + 0.09);
  }

  playShot(weaponId: WeaponId, distanceScale = 1): void {
    const vol = this.getVolume('sfx') * Math.max(0.08, Math.min(1, distanceScale));
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    const out = this.getOutput();
    if (!ctx || !out || !this.noiseBuffer) return;

    const now = ctx.currentTime;

    // 1. Sharp transient crack
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(weaponId === 'shotgun' ? 900 : 1800, now);
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(vol * 0.34, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    crack.connect(hp).connect(cGain).connect(out);
    crack.start(now);
    crack.stop(now + 0.04);

    // 2. Resonant weapon body tail
    const body = ctx.createBufferSource();
    body.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = weaponId === 'shotgun' ? 'lowpass' : 'bandpass';
    filter.frequency.setValueAtTime(
      weaponId === 'shotgun' ? 920 : weaponId === 'rifle' ? 1450 : 1750,
      now
    );
    filter.frequency.exponentialRampToValueAtTime(
      weaponId === 'shotgun' ? 240 : 420,
      now + (weaponId === 'shotgun' ? 0.26 : 0.14)
    );
    filter.Q.setValueAtTime(weaponId === 'shotgun' ? 0.8 : 1.2, now);

    const dur = weaponId === 'shotgun' ? 0.3 : weaponId === 'rifle' ? 0.14 : 0.16;
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(vol * (weaponId === 'shotgun' ? 0.56 : 0.34), now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    body.connect(filter).connect(bGain).connect(out);
    body.start(now);
    body.stop(now + dur + 0.02);

    // 3. Punchy low-end kick
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(weaponId === 'shotgun' ? 150 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.09);
    oGain.gain.setValueAtTime(vol * (weaponId === 'shotgun' ? 0.42 : 0.26), now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(oGain).connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playHitMarker(isKill = false): void {
    const vol = this.getVolume('sfx') * 0.22;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    const out = this.getOutput();
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isKill ? 1100 : 1450, now);
    osc.frequency.exponentialRampToValueAtTime(isKill ? 1650 : 980, now + 0.055);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain).connect(out);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playKill(streak = 1): void {
    const vol = this.getVolume('sfx') * 0.26;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    const out = this.getOutput();
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    const notes = streak >= 3 ? [659.25, 880, 1174.66] : streak === 2 ? [587.33, 880] : [523.25, 783.99];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(vol * 0.85, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain).connect(out);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  playReload(): void {
    const vol = this.getVolume('sfx') * 0.18;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    const out = this.getOutput();
    if (!ctx || !out || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    for (const [offset, freq, dur] of [
      [0, 520, 0.05],
      [0.18, 860, 0.065],
    ] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.6, now + offset + dur);
      gain.gain.setValueAtTime(vol * 0.5, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      osc.connect(gain).connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.01);

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, now + offset);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vol * 0.35, now + offset);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      src.connect(bp).connect(nGain).connect(out);
      src.start(now + offset);
      src.stop(now + offset + dur + 0.01);
    }
  }

  playPickup(): void {
    const vol = this.getVolume('sfx') * 0.18;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    const out = this.getOutput();
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    for (const [offset, freq] of [
      [0, 587.33],
      [0.06, 880],
    ] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(vol, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
      osc.connect(gain).connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    }
  }

  playVictory(): void {
    this.playChord([523.25, 659.25, 783.99, 1046.5], 0.65);
  }

  playDefeat(): void {
    this.playChord([329.63, 293.66, 220.0], 0.65);
  }

  private playChord(freqs: number[], dur: number): void {
    const vol = this.getVolume('sfx') * 0.14;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    const out = this.getOutput();
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.09);
      gain.gain.setValueAtTime(vol, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + dur);
      osc.connect(gain).connect(out);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + dur + 0.05);
    });
  }

  private syncBgmVolume(fadeIn = false): void {
    if (!this.bgmAudio) return;
    const target = Math.max(0, Math.min(1, this.getVolume('music')));
    this.bgmAudio.muted = target <= 0.001;
    if (!fadeIn || target <= 0.001) {
      this.bgmAudio.volume = target;
      return;
    }
    this.bgmAudio.volume = 0;
    const start = performance.now();
    const duration = 800;
    const step = () => {
      if (!this.bgmAudio || !this.bgmRequested) return;
      const t = Math.min(1, (performance.now() - start) / duration);
      const currentTarget = Math.max(0, Math.min(1, this.getVolume('music')));
      this.bgmAudio.volume = currentTarget * t;
      if (t < 1) {
        window.requestAnimationFrame(step);
      }
    };
    window.requestAnimationFrame(step);
  }

  startAmbientMusic(): void {
    this.bgmRequested = true;
    if (typeof window === 'undefined') return;

    if (!this.bgmAudio) {
      const audio = new Audio(`${import.meta.env.BASE_URL}audio/bgm.mp3`);
      audio.loop = true;
      audio.preload = 'auto';
      this.bgmAudio = audio;
    }

    if (!this.settingsUnsub) {
      this.settingsUnsub = useGameStore.subscribe(() => {
        this.syncBgmVolume(false);
      });
    }

    if (this.bgmAudio.paused) {
      this.syncBgmVolume(true);
      void this.bgmAudio.play().catch(() => undefined);
    } else {
      this.syncBgmVolume(false);
    }
  }

  stopAmbientMusic(): void {
    this.bgmRequested = false;
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.currentTime = 0;
    }
  }
}

export const soundEngine = new SoundEngine();
