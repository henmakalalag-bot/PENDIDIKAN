import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_BOOK_PROJECT, MASTER_HANDBOOK_SECTIONS, WORLD_LIBRARY_RESOURCES } from '../data/knowledgeHubData.ts';
import { countBookStats, formatBookMarkdown } from './bookExporter.ts';

test('countBookStats accurately sums chapter words and completed chapters', () => {
  const stats = countBookStats(INITIAL_BOOK_PROJECT.chapters);
  assert.ok(stats.words > 100);
  assert.equal(stats.completedChapters, 2);
  assert.ok(stats.readingMinutes >= 1);
});

test('formatBookMarkdown outputs title, table of contents, chapters, and takeaways', () => {
  const md = formatBookMarkdown(INITIAL_BOOK_PROJECT);
  assert.ok(md.includes(`# ${INITIAL_BOOK_PROJECT.title}`));
  assert.ok(md.includes('## Daftar Isi'));
  assert.ok(md.includes('### Poin Penting'));
  assert.ok(md.includes('### Latihan & Refleksi'));
});

test('WORLD_LIBRARY_RESOURCES and MASTER_HANDBOOK_SECTIONS cover key global domains', () => {
  assert.ok(WORLD_LIBRARY_RESOURCES.length >= 18);
  assert.ok(WORLD_LIBRARY_RESOURCES.some((r) => r.name.includes('Perpustakaan Nasional')));
  assert.ok(WORLD_LIBRARY_RESOURCES.some((r) => r.name.includes('Google Scholar')));
  assert.ok(WORLD_LIBRARY_RESOURCES.some((r) => r.name.includes('Wikipedia')));
  assert.ok(MASTER_HANDBOOK_SECTIONS.length >= 5);
});
