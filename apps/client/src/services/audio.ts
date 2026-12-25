import type { WeaponId } from '@los/shared';
import { useGameStore } from '../stores/gameStore';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicInterval: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    if (!this.noiseBuffer && this.ctx) {
      const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.5, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  private getVolume(kind: 'sfx' | 'music'): number {
    const s = useGameStore.getState().settings;
    if (s.muted) return 0;
    return s.masterVolume * (kind === 'music' ? s.musicVolume : s.sfxVolume);
  }

  playClick(): void {
    const vol = this.getVolume('sfx') * 0.15;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(340, ctx.currentTime + 0.045);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.055);
  }

  playShot(weaponId: WeaponId, distanceScale = 1): void {
    const vol = this.getVolume('sfx') * Math.max(0.08, Math.min(1, distanceScale));
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = weaponId === 'shotgun' ? 'lowpass' : 'bandpass';
    filter.frequency.setValueAtTime(
      weaponId === 'shotgun' ? 850 : weaponId === 'rifle' ? 1400 : 1900,
      now
    );

    const gain = ctx.createGain();
    const dur = weaponId === 'shotgun' ? 0.28 : weaponId === 'rifle' ? 0.12 : 0.14;
    gain.gain.setValueAtTime(vol * (weaponId === 'shotgun' ? 0.48 : 0.28), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + dur);

    // Punchy low thump
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(weaponId === 'shotgun' ? 130 : 190, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.08);
    oGain.gain.setValueAtTime(vol * 0.2, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(oGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playHitMarker(isKill = false): void {
    const vol = this.getVolume('sfx') * 0.22;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isKill ? 980 : 1320, now);
    if (isKill) {
      osc.frequency.setValueAtTime(1480, now + 0.055);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isKill ? 0.16 : 0.06));
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isKill ? 0.17 : 0.07));
  }

  playReload(): void {
    const vol = this.getVolume('sfx') * 0.16;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const [offset, freq] of [[0, 420], [0.16, 620]] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(vol * 0.4, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    }
  }

  playPickup(): void {
    const vol = this.getVolume('sfx') * 0.2;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523, now);
    osc.frequency.setValueAtTime(784, now + 0.06);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playJump(): void {
    const vol = this.getVolume('sfx') * 0.12;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playVictory(): void {
    this.playChord([523.25, 659.25, 783.99, 1046.5], 0.55);
  }

  playDefeat(): void {
    this.playChord([329.63, 293.66, 220.0], 0.6);
  }

  private playChord(freqs: number[], dur: number): void {
    const vol = this.getVolume('sfx') * 0.14;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.09);
      gain.gain.setValueAtTime(vol, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + dur + 0.05);
    });
  }

  startAmbientMusic(): void {
    if (this.musicInterval !== null) return;
    const notes = [196, 246.94, 293.66, 220];
    let step = 0;
    this.musicInterval = window.setInterval(() => {
      const vol = this.getVolume('music') * 0.06;
      if (vol <= 0.001) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[step % notes.length], ctx.currentTime);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.4);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 1.45);
      step += 1;
    }, 1800);
  }

  stopAmbientMusic(): void {
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }
}

export const soundEngine = new SoundEngine();
