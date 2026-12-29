import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeI2VCreditCost,
  formatFileSize,
  formatI2VStatusLabel,
  getI2VDimensions,
  validateImageFileClient,
} from './i2vLogic.ts';

test('validateImageFileClient accepts valid JPG/PNG/WEBP under 10MB and rejects oversized or invalid MIME', () => {
  assert.equal(validateImageFileClient({ type: 'image/jpeg', size: 1024 * 500 }).ok, true);
  assert.equal(validateImageFileClient({ type: 'image/png', size: 10 * 1024 * 1024 }).ok, true);
  assert.equal(validateImageFileClient({ type: 'image/webp', size: 2048 }).ok, true);
  assert.equal(validateImageFileClient({ type: 'image/gif', size: 2048 }).ok, false);
  assert.equal(validateImageFileClient({ type: 'application/pdf', size: 2048 }).ok, false);
  assert.equal(validateImageFileClient({ type: 'image/jpeg', size: 10 * 1024 * 1024 + 1 }).ok, false);
  assert.equal(validateImageFileClient({ type: 'image/jpeg', size: 0 }).ok, false);
});

test('computeI2VCreditCost charges accurately for duration and audio/SFX', () => {
  assert.equal(computeI2VCreditCost(5, false), 1);
  assert.equal(computeI2VCreditCost(5, true), 2);
  assert.equal(computeI2VCreditCost(10, false), 2);
  assert.equal(computeI2VCreditCost(10, true), 3);
});

test('getI2VDimensions maps aspect ratios to crisp studio resolutions', () => {
  assert.deepEqual(getI2VDimensions('16:9'), { width: 1280, height: 720 });
  assert.deepEqual(getI2VDimensions('9:16'), { width: 720, height: 1280 });
  assert.deepEqual(getI2VDimensions('1:1'), { width: 960, height: 960 });
});

test('formatI2VStatusLabel and formatFileSize format cleanly in Indonesian', () => {
  assert.equal(formatI2VStatusLabel('queued'), 'Antrean');
  assert.equal(formatI2VStatusLabel('processing'), 'Memproses');
  assert.equal(formatI2VStatusLabel('completed'), 'Selesai');
  assert.equal(formatI2VStatusLabel('failed'), 'Gagal');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.00 MB');
});
