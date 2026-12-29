import type { MusicMood } from '../types/studio';

const CHORD_PROGRESSIONS: Record<Exclude<MusicMood, 'none' | 'custom'>, { bpm: number; chords: number[][]; wave: OscillatorType }> = {
  epic: {
    bpm: 84,
    wave: 'sawtooth',
    chords: [
      [130.81, 196.0, 261.63, 329.63],
      [110.0, 164.81, 220.0, 261.63],
      [87.31, 130.81, 174.61, 220.0],
      [98.0, 146.83, 196.0, 246.94],
    ],
  },
  lofi: {
    bpm: 78,
    wave: 'triangle',
    chords: [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0, 246.94],
    ],
  },
  upbeat: {
    bpm: 118,
    wave: 'triangle',
    chords: [
      [196.0, 246.94, 293.66, 392.0],
      [146.83, 185.0, 220.0, 293.66],
      [164.81, 196.0, 246.94, 329.63],
      [130.81, 164.81, 196.0, 261.63],
    ],
  },
  warm: {
    bpm: 92,
    wave: 'sine',
    chords: [
      [146.83, 220.0, 293.66, 349.23],
      [116.54, 174.61, 233.08, 293.66],
      [130.81, 196.0, 261.63, 329.63],
      [110.0, 164.81, 220.0, 277.18],
    ],
  },
  minimal: {
    bpm: 96,
    wave: 'sine',
    chords: [
      [164.81, 246.94, 329.63],
      [146.83, 220.0, 293.66],
      [130.81, 196.0, 261.63],
      [123.47, 196.0, 246.94],
    ],
  },
  tech: {
    bpm: 112,
    wave: 'triangle',
    chords: [
      [110.0, 220.0, 261.63, 329.63],
      [130.81, 261.63, 311.13, 392.0],
      [98.0, 196.0, 246.94, 293.66],
      [110.0, 220.0, 246.94, 329.63],
    ],
  },
};

class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private customAudio: HTMLAudioElement | null = null;
  private customUrl: string | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.25;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setCustomAudioUrl(url: string | null): void {
    this.stopCustom();
    this.customUrl = url;
  }

  setVolume(volume: number): void {
    const safe = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(safe * 0.28, this.ctx.currentTime, 0.05);
    }
    if (this.customAudio) {
      this.customAudio.volume = safe;
    }
  }

  start(mood: MusicMood, volume: number): void {
    this.stop();
    if (mood === 'none') return;

    if (mood === 'custom' && this.customUrl) {
      this.customAudio = new Audio(this.customUrl);
      this.customAudio.loop = true;
      this.customAudio.volume = Math.max(0, Math.min(1, volume));
      void this.customAudio.play().catch(() => {});
      return;
    }

    const preset = CHORD_PROGRESSIONS[mood === 'custom' ? 'warm' : mood];
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.setVolume(volume);
    this.step = 0;
    const barMs = (60 / preset.bpm) * 1000 * 4;

    const triggerChord = () => {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const dur = barMs / 1000;
      const chord = preset.chords[this.step % preset.chords.length];
      this.step += 1;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(mood === 'epic' ? 920 : mood === 'tech' ? 1200 : 780, now);
      filter.connect(this.masterGain);

      chord.forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = preset.wave;
        osc.frequency.setValueAtTime(freq, now);

        const peak = 0.22 / chord.length;
        const delay = mood === 'upbeat' || mood === 'tech' ? idx * 0.08 : idx * 0.03;
        env.gain.setValueAtTime(0.0001, now + delay);
        env.gain.linearRampToValueAtTime(peak, now + delay + 0.18);
        env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

        osc.connect(env);
        env.connect(filter);
        osc.start(now + delay);
        osc.stop(now + dur + 0.05);
      });
    };

    triggerChord();
    this.timerId = window.setInterval(triggerChord, barMs);
  }

  private stopCustom(): void {
    if (this.customAudio) {
      this.customAudio.pause();
      this.customAudio.currentTime = 0;
      this.customAudio = null;
    }
  }

  stop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.stopCustom();
  }
}

export const audioEngine = new StudioAudioEngine();
