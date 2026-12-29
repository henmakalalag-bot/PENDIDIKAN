import type {
  AcademicCitation,
  CameraMotion,
  CitationStyle,
  SceneTransition,
  SocialPlatform,
  SubtitleCue,
  VideoScene,
} from '../types/studio';

export const MIN_VIDEO_DURATION_SEC = 90;

export const DURATION_PRESETS: Array<{ seconds: number; label: string }> = [
  { seconds: 90, label: '1,5 menit (90 detik)' },
  { seconds: 120, label: '2 menit (120 detik)' },
  { seconds: 180, label: '3 menit (180 detik)' },
  { seconds: 300, label: '5 menit (300 detik)' },
];

export const NATURAL_CAMERA_SEQUENCE: CameraMotion[] = [
  'ken-burns',
  'pan-right',
  'drift-diagonal',
  'handheld-natural',
  'zoom-out',
  'orbit-gentle',
  'pan-left',
  'zoom-in',
];

export const NATURAL_TRANSITION_SEQUENCE: SceneTransition[] = [
  'fade',
  'dissolve',
  'slide',
  'wipe',
  'zoom',
  'fade',
];

export function getTotalDuration(scenes: VideoScene[]): number {
  const sum = scenes.reduce((acc, s) => acc + Math.max(0.5, Number(s.durationSec) || 0), 0);
  return Math.round(sum * 10) / 10;
}

export function formatDurationLabel(seconds: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs} detik`;
  if (secs === 0) return `${mins} menit`;
  return `${mins} mnt ${secs} dtk`;
}

export function ensureMinimumDuration(
  scenes: VideoScene[],
  minSec = MIN_VIDEO_DURATION_SEC,
): VideoScene[] {
  if (scenes.length === 0) return [];
  const current = getTotalDuration(scenes);
  if (current >= minSec) return scenes;
  const factor = current > 0 ? minSec / current : 1;
  const scaled = scenes.map((scene) => ({
    ...scene,
    durationSec: Math.max(3, Math.round(Math.max(0.5, scene.durationSec) * factor * 10) / 10),
  }));
  const newSum = getTotalDuration(scaled);
  if (newSum < minSec) {
    const diff = Math.round((minSec - newSum) * 10) / 10;
    const lastIdx = scaled.length - 1;
    scaled[lastIdx] = {
      ...scaled[lastIdx],
      durationSec: Math.round((scaled[lastIdx].durationSec + diff) * 10) / 10,
    };
  }
  return scaled;
}

export function getSceneAtTime(
  scenes: VideoScene[],
  timeSec: number,
): { scene: VideoScene | null; index: number; localTime: number; progress: number } {
  if (scenes.length === 0) {
    return { scene: null, index: -1, localTime: 0, progress: 0 };
  }
  const clamped = Math.max(0, timeSec);
  let cursor = 0;
  for (let i = 0; i < scenes.length; i++) {
    const dur = Math.max(0.5, scenes[i].durationSec);
    if (clamped < cursor + dur || i === scenes.length - 1) {
      const localTime = Math.min(dur, clamped - cursor);
      return {
        scene: scenes[i],
        index: i,
        localTime,
        progress: dur > 0 ? localTime / dur : 0,
      };
    }
    cursor += dur;
  }
  const last = scenes[scenes.length - 1];
  return { scene: last, index: scenes.length - 1, localTime: last.durationSec, progress: 1 };
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalMs = Math.round(safe * 1000);
  const hours = Math.floor(totalMs / 3600000);
  const mins = Math.floor((totalMs % 3600000) / 60000);
  const secs = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function buildSubtitlesFromScenes(scenes: VideoScene[], maxWordsPerCue = 7): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  let cursor = 0;

  for (const scene of scenes) {
    const dur = Math.max(0.5, scene.durationSec);
    const words = scene.narration.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      cursor += dur;
      continue;
    }

    const chunkCount = Math.max(1, Math.ceil(words.length / Math.max(2, maxWordsPerCue)));
    const wordsPerChunk = Math.ceil(words.length / chunkCount);
    const chunks: string[] = [];
    for (let i = 0; i < words.length; i += wordsPerChunk) {
      chunks.push(words.slice(i, i + wordsPerChunk).join(' '));
    }

    const totalChars = chunks.reduce((sum, c) => sum + c.length, 0) || 1;
    let localCursor = cursor;
    chunks.forEach((text, idx) => {
      const share = (text.length / totalChars) * dur;
      const startSec = Math.round(localCursor * 100) / 100;
      const endSec =
        idx === chunks.length - 1
          ? Math.round((cursor + dur - 0.05) * 100) / 100
          : Math.round((localCursor + share) * 100) / 100;
      cues.push({
        id: `sub-${scene.id}-${idx + 1}`,
        sceneId: scene.id,
        startSec,
        endSec: Math.max(startSec + 0.3, endSec),
        text,
      });
      localCursor += share;
    });

    cursor += dur;
  }

  return cues;
}

export function exportSubtitlesToSrt(cues: SubtitleCue[]): string {
  return cues
    .map((cue, index) => {
      return `${index + 1}\n${formatSrtTimestamp(cue.startSec)} --> ${formatSrtTimestamp(cue.endSec)}\n${cue.text}`;
    })
    .join('\n\n');
}

export function autoBalanceScenes(
  scenes: VideoScene[],
  targetTotalSec?: number,
  enforceMin = true,
): VideoScene[] {
  if (scenes.length === 0) return [];

  // Estimate natural narration duration (~2.4 words/sec), keeping cinematic breathing room
  const rawDurations = scenes.map((scene, idx) => {
    const words = scene.narration.trim().split(/\s+/).filter(Boolean).length;
    const base = Math.max(4.5, words / 2.4 + 2.0);
    return idx === 0 ? Math.min(8.5, base) : base;
  });

  const rawSum = rawDurations.reduce((a, b) => a + b, 0) || 1;
  const desired =
    targetTotalSec && targetTotalSec > 0
      ? enforceMin
        ? Math.max(MIN_VIDEO_DURATION_SEC, targetTotalSec)
        : targetTotalSec
      : enforceMin
        ? Math.max(MIN_VIDEO_DURATION_SEC, rawSum)
        : rawSum;
  const scale = desired / rawSum;

  const balanced = scenes.map((scene, idx) => ({
    ...scene,
    durationSec: Math.max(3, Math.round(rawDurations[idx] * scale * 10) / 10),
    cameraMotion: NATURAL_CAMERA_SEQUENCE[idx % NATURAL_CAMERA_SEQUENCE.length],
    transition: NATURAL_TRANSITION_SEQUENCE[idx % NATURAL_TRANSITION_SEQUENCE.length],
  }));

  return enforceMin ? ensureMinimumDuration(balanced, desired) : balanced;
}

export interface OptimalSlot {
  time: string;
  label: string;
  reason: string;
}

export function getOptimalSlots(platform: SocialPlatform): OptimalSlot[] {
  switch (platform) {
    case 'TikTok':
      return [
        { time: '12:00', label: '12:00 WIB', reason: 'Istirahat siang' },
        { time: '19:30', label: '19:30 WIB', reason: 'Puncak interaksi malam' },
        { time: '21:00', label: '21:00 WIB', reason: 'Waktu santai sebelum tidur' },
      ];
    case 'Instagram Reels':
      return [
        { time: '12:15', label: '12:15 WIB', reason: 'Aktivitas makan siang' },
        { time: '18:30', label: '18:30 WIB', reason: 'Pulang kerja & kuliah' },
        { time: '20:00', label: '20:00 WIB', reason: 'Simpan & bagikan tertinggi' },
      ];
    case 'YouTube Shorts':
      return [
        { time: '07:00', label: '07:00 WIB', reason: 'Rutinitas pagi' },
        { time: '17:00', label: '17:00 WIB', reason: 'Sore menjelang malam' },
        { time: '20:30', label: '20:30 WIB', reason: 'Tontonan ulang tinggi' },
      ];
    case 'X':
      return [
        { time: '08:30', label: '08:30 WIB', reason: 'Diskusi berita pagi' },
        { time: '13:00', label: '13:00 WIB', reason: 'Jeda siang' },
        { time: '19:00', label: '19:00 WIB', reason: 'Topik tren sore-malam' },
      ];
    case 'Facebook':
      return [
        { time: '09:00', label: '09:00 WIB', reason: 'Aktivitas komunitas pagi' },
        { time: '15:00', label: '15:00 WIB', reason: 'Jeda sore' },
        { time: '20:00', label: '20:00 WIB', reason: 'Interaksi keluarga malam' },
      ];
  }
}

export function validateScheduleInput(input: {
  title: string;
  date: string;
  time: string;
}): string | null {
  if (!input.title.trim()) {
    return 'Judul konten wajib diisi sebelum menjadwalkan.';
  }
  if (!input.date.trim()) {
    return 'Pilih tanggal unggah terlebih dahulu.';
  }
  if (!/^\d{2}:\d{2}$/.test(input.time.trim())) {
    return 'Format jam unggah harus JJ:MM (contoh 19:30).';
  }
  return null;
}

export function countAcademicStats(texts: string[]): {
  words: number;
  paragraphs: number;
  readingMinutes: number;
} {
  const joined = texts.map((t) => t.trim()).filter(Boolean).join('\n\n');
  if (!joined) {
    return { words: 0, paragraphs: 0, readingMinutes: 0 };
  }
  const words = joined.split(/\s+/).filter(Boolean).length;
  const paragraphs = joined.split(/\n{2,}/).filter((p) => p.trim().length > 0).length;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));
  return { words, paragraphs, readingMinutes };
}

export function formatCitation(
  citation: AcademicCitation,
  style: CitationStyle,
  index = 1,
): string {
  const urlSuffix = citation.url ? ` ${citation.url}` : '';
  if (style === 'IEEE') {
    return `[${index}] ${citation.authors}, "${citation.title}," ${citation.journal}, ${citation.year}.${urlSuffix}`;
  }
  if (style === 'Chicago') {
    return `${citation.authors}. ${citation.year}. "${citation.title}." ${citation.journal}.${urlSuffix}`;
  }
  return `${citation.authors} (${citation.year}). ${citation.title}. ${citation.journal}.${urlSuffix}`;
}

export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')} jt`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')} rb`;
  }
  return String(value);
}
