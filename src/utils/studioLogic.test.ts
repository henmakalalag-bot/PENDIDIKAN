import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoBalanceScenes,
  buildSubtitlesFromScenes,
  countAcademicStats,
  ensureMinimumDuration,
  exportSubtitlesToSrt,
  formatCitation,
  formatDurationLabel,
  formatSrtTimestamp,
  formatTimecode,
  getOptimalSlots,
  getSceneAtTime,
  getTotalDuration,
  MIN_VIDEO_DURATION_SEC,
  validateScheduleInput,
} from './studioLogic';
import type { VideoScene } from '../types/studio';

const sampleScenes: VideoScene[] = [
  {
    id: 's1',
    label: 'Hook',
    narration: 'Ini adalah kalimat pembuka yang sangat menarik untuk penonton.',
    visualPrompt: 'Kota Jakarta',
    durationSec: 4,
    cameraMotion: 'static',
    transition: 'cut',
    backdropKey: 'jakarta',
  },
  {
    id: 's2',
    label: 'Isi',
    narration: 'Kita bahas tiga langkah utama produksi video cepat hari ini.',
    visualPrompt: 'Studio',
    durationSec: 6,
    cameraMotion: 'static',
    transition: 'cut',
    backdropKey: 'isometric',
  },
];

test('getTotalDuration sums scene durations safely', () => {
  assert.equal(getTotalDuration(sampleScenes), 10);
  assert.equal(getTotalDuration([]), 0);
});

test('getSceneAtTime returns correct scene index and local progress', () => {
  const first = getSceneAtTime(sampleScenes, 2);
  assert.equal(first.index, 0);
  assert.equal(first.progress, 0.5);

  const second = getSceneAtTime(sampleScenes, 7);
  assert.equal(second.index, 1);
  assert.equal(second.localTime, 3);
  assert.equal(second.progress, 0.5);

  const empty = getSceneAtTime([], 3);
  assert.equal(empty.scene, null);
});

test('formatTimecode and formatSrtTimestamp format reliably', () => {
  assert.equal(formatTimecode(0), '00:00.0');
  assert.equal(formatTimecode(65.4), '01:05.4');
  assert.equal(formatSrtTimestamp(0), '00:00:00,000');
  assert.equal(formatSrtTimestamp(3661.25), '01:01:01,250');
});

test('buildSubtitlesFromScenes splits long narrations and exports valid SRT', () => {
  const cues = buildSubtitlesFromScenes(sampleScenes, 5);
  assert.ok(cues.length >= 4);
  assert.equal(cues[0].startSec, 0);
  assert.ok(cues[0].endSec > cues[0].startSec);
  const srt = exportSubtitlesToSrt(cues);
  assert.ok(srt.includes('00:00:00,000 --> '));
  assert.ok(srt.includes('\n\n2\n'));
});

test('autoBalanceScenes enforces minimum 90 seconds by default and assigns natural camera motions', () => {
  const balancedDefault = autoBalanceScenes(sampleScenes);
  assert.equal(balancedDefault.length, 2);
  const totalDefault = getTotalDuration(balancedDefault);
  assert.ok(totalDefault >= MIN_VIDEO_DURATION_SEC, `Expected >= ${MIN_VIDEO_DURATION_SEC}s, got ${totalDefault}`);
  assert.notEqual(balancedDefault[0].cameraMotion, balancedDefault[1].cameraMotion);

  const balancedTarget = autoBalanceScenes(sampleScenes, 120);
  const totalTarget = getTotalDuration(balancedTarget);
  assert.ok(Math.abs(totalTarget - 120) <= 0.5, `Expected ~120s, got ${totalTarget}`);

  const unforced = autoBalanceScenes(sampleScenes, 15, false);
  const totalUnforced = getTotalDuration(unforced);
  assert.ok(Math.abs(totalUnforced - 15) <= 0.3, `Expected ~15s, got ${totalUnforced}`);
});

test('ensureMinimumDuration scales short timelines to >= 90 seconds and leaves long ones untouched', () => {
  const extended = ensureMinimumDuration(sampleScenes);
  assert.ok(getTotalDuration(extended) >= 90);

  const alreadyLong: VideoScene[] = sampleScenes.map((s) => ({ ...s, durationSec: 50 }));
  assert.equal(getTotalDuration(ensureMinimumDuration(alreadyLong)), 100);
});

test('formatDurationLabel formats seconds and minutes cleanly in Indonesian', () => {
  assert.equal(formatDurationLabel(45), '45 detik');
  assert.equal(formatDurationLabel(90), '1 mnt 30 dtk');
  assert.equal(formatDurationLabel(120), '2 menit');
});

test('getOptimalSlots returns 3 WIB slots per platform', () => {
  const tiktok = getOptimalSlots('TikTok');
  assert.equal(tiktok.length, 3);
  assert.ok(tiktok.some((s) => s.time === '19:30'));
});

test('validateScheduleInput rejects empty title and malformed time', () => {
  assert.ok(validateScheduleInput({ title: '  ', date: '2026-12-30', time: '19:30' }));
  assert.ok(validateScheduleInput({ title: 'Video', date: '', time: '19:30' }));
  assert.ok(validateScheduleInput({ title: 'Video', date: '2026-12-30', time: '9am' }));
  assert.equal(validateScheduleInput({ title: 'Video', date: '2026-12-30', time: '19:30' }), null);
});

test('countAcademicStats counts words, paragraphs, and reading time', () => {
  const stats = countAcademicStats(['Satu dua tiga empat lima.\n\nEnam tujuh delapan.', 'Sembilan sepuluh.']);
  assert.equal(stats.words, 10);
  assert.equal(stats.paragraphs, 3);
  assert.equal(stats.readingMinutes, 1);
  assert.deepEqual(countAcademicStats(['', '   ']), { words: 0, paragraphs: 0, readingMinutes: 0 });
});

test('formatCitation supports APA 7, IEEE, and Chicago formats', () => {
  const cit = {
    id: 'c1',
    authors: 'Santoso, B.',
    year: 2025,
    title: 'Analisis Video Pendek',
    journal: 'Jurnal Komunikasi Nusantara',
  };
  assert.ok(formatCitation(cit, 'APA 7').startsWith('Santoso, B. (2025).'));
  assert.ok(formatCitation(cit, 'IEEE', 2).startsWith('[2] Santoso, B., "Analisis Video Pendek,"'));
  assert.ok(formatCitation(cit, 'Chicago').startsWith('Santoso, B.. 2025.'));
});
