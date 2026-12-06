import type { SimEvent } from '../core/types';

const AUDIO_STORAGE_KEY = 'dr8p_audio_v1';

interface StoredAudioPrefs {
  volume: number;
  muted: boolean;
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private volume = 0.7;
  private lastNonZeroVolume = 0.7;
  private muted = false;
  private pulseTimer = 0;

  constructor() {
    const prefs = this.loadPrefs();
    this.volume = prefs.volume;
    if (this.volume > 0.001) {
      this.lastNonZeroVolume = this.volume;
    }
    this.muted = prefs.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.muted && this.volume <= 0.001) {
      this.volume = this.lastNonZeroVolume;
    }
    this.syncGain();
    this.savePrefs();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.muted && this.volume <= 0.001) {
      this.volume = this.lastNonZeroVolume;
    }
    this.syncGain();
    this.savePrefs();
    return this.muted;
  }

  public setVolume(vol: number): void {
    const clamped = Math.max(0, Math.min(1, vol));
    this.volume = clamped;
    if (clamped > 0.001) {
      this.lastNonZeroVolume = clamped;
    }
    if (clamped > 0 && this.muted) {
      this.muted = false;
    } else if (clamped === 0) {
      this.muted = true;
    }
    this.syncGain();
    this.savePrefs();
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.connect(this.ctx.destination);
        this.syncGain();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private syncGain(): void {
    if (!this.masterGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const effective = this.muted ? 0 : this.volume;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(effective, now, 0.015);
  }

  public handleEvents(events: SimEvent[]): void {
    if (this.muted || this.volume <= 0.001 || !this.ctx || this.ctx.state !== 'running') return;

    for (const ev of events) {
      if (ev.type === 'grab' && ev.isHuman) {
        this.playTone(170, 95, 0.09, 'triangle', 0.22);
      } else if (ev.type === 'launch' && ev.isHuman) {
        this.playTone(340, 680, 0.14, 'sine', 0.19);
      } else if (ev.type === 'regrab' && ev.isHuman) {
        this.playTone(220, 150, 0.07, 'square', 0.11);
      } else if (ev.type === 'emote') {
        this.playEmotePop(ev.isHuman);
      } else if (ev.type === 'eliminated' && ev.isHuman) {
        if (ev.reason === 'obstacle') {
          this.playTone(190, 65, 0.22, 'sawtooth', 0.28);
        } else {
          this.playTone(520, 120, 0.42, 'sine', 0.24);
        }
      } else if (ev.type === 'round_clear') {
        this.playChord([523.25, 659.25, 783.99], 0.22, 0.16);
      } else if (ev.type === 'victory') {
        this.playChord([523.25, 659.25, 783.99, 1046.5], 0.45, 0.18);
      }
    }
  }

  public playEmotePop(isHuman: boolean): void {
    if (this.muted || this.volume <= 0.001 || !this.ctx || this.ctx.state !== 'running') return;
    const base = isHuman ? 540 : 420;
    this.playTone(base, base * 1.45, 0.09, 'sine', isHuman ? 0.16 : 0.07);
  }

  public playUiClick(): void {
    if (this.muted || this.volume <= 0.001 || !this.ctx || this.ctx.state !== 'running') return;
    this.playTone(460, 620, 0.055, 'triangle', 0.12);
  }

  public updateArcadePulse(dt: number, active: boolean, round: number): void {
    if (!active || this.muted || this.volume <= 0.001 || !this.ctx || this.ctx.state !== 'running') {
      this.pulseTimer = 0;
      return;
    }

    const bpm = Math.min(165, 118 + (round - 1) * 6);
    const beatInterval = 60 / bpm;
    this.pulseTimer += dt;
    if (this.pulseTimer >= beatInterval) {
      this.pulseTimer -= beatInterval;
      this.playTone(95, 58, 0.07, 'triangle', 0.07);
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  private playChord(freqs: number[], duration: number, volume: number): void {
    freqs.forEach((f, idx) => {
      setTimeout(() => {
        if (!this.muted && this.ctx?.state === 'running') {
          this.playTone(f, f * 1.02, duration, 'triangle', volume);
        }
      }, idx * 55);
    });
  }

  private loadPrefs(): StoredAudioPrefs {
    try {
      if (typeof localStorage === 'undefined') return { volume: 0.7, muted: false };
      const raw = localStorage.getItem(AUDIO_STORAGE_KEY);
      if (!raw) return { volume: 0.7, muted: false };
      const parsed = JSON.parse(raw) as Partial<StoredAudioPrefs>;
      const vol = typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : 0.7;
      return {
        volume: vol,
        muted: Boolean(parsed.muted),
      };
    } catch {
      return { volume: 0.7, muted: false };
    }
  }

  private savePrefs(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(
          AUDIO_STORAGE_KEY,
          JSON.stringify({ volume: this.volume, muted: this.muted })
        );
      }
    } catch {
      // Ignore storage errors
    }
  }
}
