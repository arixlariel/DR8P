import type { SimEvent } from '../core/types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private pulseTimer = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public handleEvents(events: SimEvent[]): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;

    for (const ev of events) {
      if (ev.type === 'grab' && ev.isHuman) {
        this.playTone(170, 95, 0.09, 'triangle', 0.16);
      } else if (ev.type === 'launch' && ev.isHuman) {
        this.playTone(340, 680, 0.14, 'sine', 0.14);
      } else if (ev.type === 'regrab' && ev.isHuman) {
        this.playTone(220, 150, 0.07, 'square', 0.08);
      } else if (ev.type === 'eliminated') {
        if (ev.isHuman) {
          if (ev.reason === 'obstacle') {
            this.playTone(190, 65, 0.22, 'sawtooth', 0.22);
          } else {
            this.playTone(520, 120, 0.42, 'sine', 0.18);
          }
        }
      } else if (ev.type === 'round_clear') {
        this.playChord([523.25, 659.25, 783.99], 0.22, 0.12);
      } else if (ev.type === 'victory') {
        this.playChord([523.25, 659.25, 783.99, 1046.5], 0.45, 0.14);
      }
    }
  }

  public updateArcadePulse(dt: number, active: boolean, round: number): void {
    if (!active || this.muted || !this.ctx || this.ctx.state !== 'running') {
      this.pulseTimer = 0;
      return;
    }

    const bpm = Math.min(165, 118 + (round - 1) * 6);
    const beatInterval = 60 / bpm;
    this.pulseTimer += dt;
    if (this.pulseTimer >= beatInterval) {
      this.pulseTimer -= beatInterval;
      this.playTone(95, 58, 0.07, 'triangle', 0.05);
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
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
}
