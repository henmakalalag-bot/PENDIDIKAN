import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatBpmLabel,
  getMoodPreset,
  midiToFreq,
  MUSIC_MOOD_PRESETS,
} from './musicEngine.ts';

test('midiToFreq maps concert A4 (69) to 440Hz accurately', () => {
  assert.equal(Math.round(midiToFreq(69)), 440);
  assert.equal(Math.round(midiToFreq(57)), 220);
  assert.equal(Math.round(midiToFreq(81)), 880);
});

test('MUSIC_MOOD_PRESETS includes Santai Edukasi and Kreatif Dinamis with valid progressions', () => {
  assert.ok(MUSIC_MOOD_PRESETS.length >= 6);
  for (const preset of MUSIC_MOOD_PRESETS) {
    assert.ok(preset.defaultBpm >= 60 && preset.defaultBpm <= 160);
    assert.ok(preset.progression.length >= 4);
    assert.ok(preset.scale.length >= 5);
  }
  assert.equal(getMoodPreset('santai-edukasi').name, 'Santai Edukasi');
  assert.equal(getMoodPreset('kreatif-dinamis').name, 'Kreatif Dinamis');
});

test('formatBpmLabel categorizes tempo cleanly in Indonesian', () => {
  assert.equal(formatBpmLabel(72), '72 BPM · Santai');
  assert.equal(formatBpmLabel(88), '88 BPM · Sedang');
  assert.equal(formatBpmLabel(116), '116 BPM · Dinamis');
});
