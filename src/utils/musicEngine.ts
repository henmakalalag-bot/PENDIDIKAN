export type MusicMoodId =
  | 'santai-edukasi'
  | 'kreatif-dinamis'
  | 'fokus-belajar'
  | 'inspirasi-pagi'
  | 'lofi-akustik'
  | 'sinematik-epik';

export type MusicalKey = 'C' | 'F' | 'G' | 'Am' | 'Dm';

export interface MusicMoodPreset {
  id: MusicMoodId;
  name: string;
  tagline: string;
  defaultBpm: number;
  defaultKey: MusicalKey;
  description: string;
  /** Semitone offsets from root for each bar's triad */
  progression: number[][];
  /** Scale intervals for pleasant melodic motifs */
  scale: number[];
  padGain: number;
  pluckGain: number;
  bassGain: number;
  pulseGain: number;
  filterHz: number;
}

export const MUSIC_MOOD_PRESETS: MusicMoodPreset[] = [
  {
    id: 'santai-edukasi',
    name: 'Santai Edukasi',
    tagline: 'Hangat · Menenangkan · Fokus Belajar',
    defaultBpm: 88,
    defaultKey: 'C',
    description: 'Pad lembut dengan petikan pentatonik hangat untuk suasana belajar, membaca, dan berkarya santai.',
    progression: [
      [0, 4, 7, 11], // Imaj7
      [-3, 0, 4, 7], // vim7
      [-7, -3, 0, 4], // IVmaj7
      [-5, -1, 2, 7], // Vadd9
    ],
    scale: [0, 2, 4, 7, 9, 12, 14, 16],
    padGain: 0.16,
    pluckGain: 0.12,
    bassGain: 0.14,
    pulseGain: 0.045,
    filterHz: 1850,
  },
  {
    id: 'kreatif-dinamis',
    name: 'Kreatif Dinamis',
    tagline: 'Segar · Berenergi · Ide Mengalir',
    defaultBpm: 112,
    defaultKey: 'G',
    description: 'Irama ringan berpadu melodi ceria untuk memicu ide kreatif, brainstorming, dan produksi konten.',
    progression: [
      [0, 4, 7, 12],
      [7, 11, 14, 16],
      [-3, 0, 4, 7],
      [5, 9, 12, 16],
    ],
    scale: [0, 2, 4, 7, 9, 12, 14, 16, 19],
    padGain: 0.13,
    pluckGain: 0.15,
    bassGain: 0.16,
    pulseGain: 0.085,
    filterHz: 2600,
  },
  {
    id: 'fokus-belajar',
    name: 'Fokus Belajar',
    tagline: 'Tenang · Minimalis · Bebas Distraksi',
    defaultBpm: 72,
    defaultKey: 'F',
    description: 'Harmoni atmosferik halus dengan lonceng lembut yang jarang, ideal untuk menulis skripsi atau jurnal.',
    progression: [
      [0, 4, 7, 11],
      [2, 5, 9, 12],
      [-3, 0, 4, 7],
      [5, 9, 12, 14],
    ],
    scale: [0, 2, 4, 7, 9, 12, 16],
    padGain: 0.19,
    pluckGain: 0.075,
    bassGain: 0.11,
    pulseGain: 0.0,
    filterHz: 1350,
  },
  {
    id: 'inspirasi-pagi',
    name: 'Inspirasi Pagi',
    tagline: 'Cerah · Optimis · Penuh Harapan',
    defaultBpm: 100,
    defaultKey: 'C',
    description: 'Akor terbuka yang terang dan melodi mengalir ringan seperti udara pagi di ruang kelas modern.',
    progression: [
      [0, 4, 7, 14],
      [5, 9, 12, 16],
      [7, 11, 14, 19],
      [0, 4, 7, 11],
    ],
    scale: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16],
    padGain: 0.15,
    pluckGain: 0.14,
    bassGain: 0.13,
    pulseGain: 0.06,
    filterHz: 2400,
  },
  {
    id: 'lofi-akustik',
    name: 'Lo-Fi Akustik',
    tagline: 'Hangat · Nostalgia · Ruang Studio',
    defaultBpm: 80,
    defaultKey: 'Dm',
    description: 'Tekstur lo-fi lembut dengan akor minor hangat untuk menemani editing video dan riset malam.',
    progression: [
      [0, 3, 7, 10],
      [5, 8, 12, 15],
      [-2, 2, 5, 9],
      [3, 7, 10, 14],
    ],
    scale: [0, 3, 5, 7, 10, 12, 15],
    padGain: 0.15,
    pluckGain: 0.11,
    bassGain: 0.15,
    pulseGain: 0.055,
    filterHz: 1200,
  },
  {
    id: 'sinematik-epik',
    name: 'Sinematik Epik',
    tagline: 'Luas · Emosional · Film Dokumenter',
    defaultBpm: 94,
    defaultKey: 'Am',
    description: 'Lapisan string sintetis lebar dan dentuman halus untuk latar video presentasi maupun dokumenter.',
    progression: [
      [0, 3, 7, 12],
      [-4, 0, 3, 7],
      [-9, -5, -2, 3],
      [-2, 2, 5, 10],
    ],
    scale: [0, 2, 3, 7, 8, 12, 14, 15],
    padGain: 0.21,
    pluckGain: 0.11,
    bassGain: 0.19,
    pulseGain: 0.075,
    filterHz: 2050,
  },
];

const KEY_ROOT_MIDI: Record<MusicalKey, number> = {
  C: 60, // C4
  F: 53, // F3
  G: 55, // G3
  Am: 57, // A3
  Dm: 62, // D4
};

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function getMoodPreset(id: MusicMoodId): MusicMoodPreset {
  return MUSIC_MOOD_PRESETS.find((m) => m.id === id) ?? MUSIC_MOOD_PRESETS[0];
}

export function formatBpmLabel(bpm: number): string {
  if (bpm < 80) return `${bpm} BPM · Santai`;
  if (bpm < 105) return `${bpm} BPM · Sedang`;
  return `${bpm} BPM · Dinamis`;
}

function scheduleBar(
  ctx: BaseAudioContext,
  master: AudioNode,
  preset: MusicMoodPreset,
  rootMidi: number,
  barStart: number,
  beatSec: number,
  barIdx: number,
): void {
  const barDur = beatSec * 4;
  const chord = preset.progression[barIdx % preset.progression.length];

  // Warm harmonic pad
  const padFilter = ctx.createBiquadFilter();
  padFilter.type = 'lowpass';
  padFilter.frequency.setValueAtTime(preset.filterHz * 0.72, barStart);
  const padBus = ctx.createGain();
  padBus.gain.setValueAtTime(0.0001, barStart);
  padBus.gain.linearRampToValueAtTime(preset.padGain / Math.max(1, chord.length * 0.65), barStart + Math.min(0.45, beatSec));
  padBus.gain.setValueAtTime(preset.padGain / Math.max(1, chord.length * 0.65), barStart + barDur - 0.55);
  padBus.gain.linearRampToValueAtTime(0.0001, barStart + barDur + 0.25);
  padFilter.connect(padBus);
  padBus.connect(master);

  chord.forEach((semi, idx) => {
    const osc = ctx.createOscillator();
    osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(midiToFreq(rootMidi + semi), barStart);
    osc.detune.setValueAtTime(idx % 2 === 0 ? -4 : 4, barStart);
    osc.connect(padFilter);
    osc.start(barStart);
    osc.stop(barStart + barDur + 0.35);
  });

  // Soft warm bass root note
  const bassOsc = ctx.createOscillator();
  bassOsc.type = 'sine';
  bassOsc.frequency.setValueAtTime(midiToFreq(rootMidi + chord[0] - 12), barStart);
  const bassGain = ctx.createGain();
  bassGain.gain.setValueAtTime(0.0001, barStart);
  bassGain.gain.linearRampToValueAtTime(preset.bassGain, barStart + 0.08);
  bassGain.gain.exponentialRampToValueAtTime(0.001, barStart + barDur * 0.94);
  bassOsc.connect(bassGain);
  bassGain.connect(master);
  bassOsc.start(barStart);
  bassOsc.stop(barStart + barDur);

  // Creative educational marimba/Rhodes-like arpeggio motif
  const pattern = [0, 2, 1, 3, 4, 2, 5, 3];
  const eighth = beatSec / 2;
  pattern.forEach((scaleIdx, step) => {
    const shouldPlay =
      preset.id === 'fokus-belajar'
        ? step % 2 === 0 && (step + barIdx) % 3 !== 1
        : preset.id === 'kreatif-dinamis'
          ? true
          : step % 2 === 0 || step === 5;
    if (!shouldPlay) return;

    const noteStart = barStart + step * eighth;
    const deg = preset.scale[(scaleIdx + barIdx) % preset.scale.length];
    const osc = ctx.createOscillator();
    osc.type = preset.id === 'lofi-akustik' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(rootMidi + deg + (step % 4 === 0 ? 12 : 0)), noteStart);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, noteStart);
    g.gain.linearRampToValueAtTime(preset.pluckGain * (step % 2 === 0 ? 1 : 0.68), noteStart + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0008, noteStart + Math.max(0.28, beatSec * 1.15));

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(preset.filterHz * 1.35, noteStart);

    osc.connect(lp);
    lp.connect(g);
    g.connect(master);
    osc.start(noteStart);
    osc.stop(noteStart + Math.max(0.32, beatSec * 1.25));
  });

  // Gentle organic soft pulse (kick + subtle brushed tick) when mood includes rhythm
  if (preset.pulseGain > 0) {
    for (let beat = 0; beat < 4; beat++) {
      const bt = barStart + beat * beatSec;
      if (beat === 0 || beat === 2) {
        const kick = ctx.createOscillator();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(108, bt);
        kick.frequency.exponentialRampToValueAtTime(44, bt + 0.14);
        const kg = ctx.createGain();
        kg.gain.setValueAtTime(preset.pulseGain * 1.15, bt);
        kg.gain.exponentialRampToValueAtTime(0.0008, bt + 0.22);
        kick.connect(kg);
        kg.connect(master);
        kick.start(bt);
        kick.stop(bt + 0.24);
      } else if (preset.id === 'kreatif-dinamis' || preset.id === 'inspirasi-pagi') {
        // Soft rim-like wood tap
        const tap = ctx.createOscillator();
        tap.type = 'triangle';
        tap.frequency.setValueAtTime(620, bt);
        tap.frequency.exponentialRampToValueAtTime(280, bt + 0.04);
        const tg = ctx.createGain();
        tg.gain.setValueAtTime(preset.pulseGain * 0.35, bt);
        tg.gain.exponentialRampToValueAtTime(0.0008, bt + 0.06);
        tap.connect(tg);
        tg.connect(master);
        tap.start(bt);
        tap.stop(bt + 0.07);
      }
    }
  }
}

export class AmbientMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timer: number | null = null;
  private playing = false;
  private mood: MusicMoodId = 'santai-edukasi';
  private bpm = 88;
  private rootKey: MusicalKey = 'C';
  private volume = 0.55;
  private barIndex = 0;
  private nextBarTime = 0;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        throw new Error('Browser ini belum mendukung pemutar audio web.');
      }
      this.ctx = new AudioCtx();
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(3.2, this.ctx.currentTime);
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume * 0.5, this.ctx.currentTime);
      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public start(config?: { mood?: MusicMoodId; bpm?: number; rootKey?: MusicalKey; volume?: number }): void {
    if (config?.mood) this.mood = config.mood;
    if (config?.bpm) this.bpm = config.bpm;
    if (config?.rootKey) this.rootKey = config.rootKey;
    if (typeof config?.volume === 'number') this.volume = config.volume;

    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.5, ctx.currentTime, 0.08);
    }
    if (this.playing) return;

    this.playing = true;
    this.nextBarTime = ctx.currentTime + 0.05;
    this.tick();
    this.timer = window.setInterval(() => this.tick(), 300);
  }

  private tick(): void {
    if (!this.playing || !this.ctx || !this.masterGain) return;
    const preset = getMoodPreset(this.mood);
    const beatSec = 60 / Math.max(60, Math.min(160, this.bpm));
    const barDur = beatSec * 4;
    const rootMidi = KEY_ROOT_MIDI[this.rootKey] ?? 60;

    while (this.nextBarTime < this.ctx.currentTime + 1.2) {
      scheduleBar(
        this.ctx,
        this.masterGain,
        preset,
        rootMidi,
        this.nextBarTime,
        beatSec,
        this.barIndex,
      );
      this.barIndex += 1;
      this.nextBarTime += barDur;
    }
  }

  public stop(): void {
    this.playing = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
    }
  }

  public update(patch: { mood?: MusicMoodId; bpm?: number; rootKey?: MusicalKey; volume?: number }): void {
    if (patch.mood) this.mood = patch.mood;
    if (patch.bpm) this.bpm = patch.bpm;
    if (patch.rootKey) this.rootKey = patch.rootKey;
    if (typeof patch.volume === 'number') {
      this.volume = Math.max(0, Math.min(1, patch.volume));
      if (this.ctx && this.masterGain && this.playing) {
        this.masterGain.gain.setTargetAtTime(this.volume * 0.5, this.ctx.currentTime, 0.06);
      }
    }
  }

  public isPlaying(): boolean {
    return this.playing;
  }
}

export function encodeAudioBufferToWav(buffer: AudioBuffer): ArrayBuffer {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return out;
}

export async function renderMusicTrackToWav(params: {
  mood: MusicMoodId;
  bpm: number;
  rootKey: MusicalKey;
  durationSec: 15 | 30 | 60;
}): Promise<{ blob: Blob; url: string; sizeBytes: number; durationSec: number }> {
  const sampleRate = 44100;
  const totalSamples = Math.round(sampleRate * params.durationSec);
  const offline = new OfflineAudioContext(2, totalSamples, sampleRate);

  const compressor = offline.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-14, 0);
  compressor.ratio.setValueAtTime(3.0, 0);
  const master = offline.createGain();
  master.gain.setValueAtTime(0.001, 0);
  master.gain.linearRampToValueAtTime(0.62, 0.8);
  master.gain.setValueAtTime(0.62, Math.max(1, params.durationSec - 1.8));
  master.gain.linearRampToValueAtTime(0.001, params.durationSec);
  master.connect(compressor);
  compressor.connect(offline.destination);

  const preset = getMoodPreset(params.mood);
  const beatSec = 60 / Math.max(60, Math.min(160, params.bpm));
  const barDur = beatSec * 4;
  const rootMidi = KEY_ROOT_MIDI[params.rootKey] ?? 60;

  let barStart = 0;
  let barIdx = 0;
  while (barStart < params.durationSec) {
    scheduleBar(offline, master, preset, rootMidi, barStart, beatSec, barIdx);
    barStart += barDur;
    barIdx += 1;
  }

  const rendered = await offline.startRendering();
  const wavBytes = encodeAudioBufferToWav(rendered);
  const blob = new Blob([wavBytes], { type: 'audio/wav' });
  return {
    blob,
    url: URL.createObjectURL(blob),
    sizeBytes: blob.size,
    durationSec: params.durationSec,
  };
}
