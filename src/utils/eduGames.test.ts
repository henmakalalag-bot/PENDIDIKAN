import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMemoryDeck,
  calculateQuizPoints,
  EDU_MEMORY_PAIRS,
  EDU_QUIZ_QUESTIONS,
  generateMathProblem,
} from './eduGames.ts';

test('buildMemoryDeck generates balanced matched pairs', () => {
  const deck = buildMemoryDeck(EDU_MEMORY_PAIRS);
  assert.equal(deck.length, EDU_MEMORY_PAIRS.length * 2);
  for (const pair of EDU_MEMORY_PAIRS) {
    const matches = deck.filter((c) => c.pairId === pair.pairId);
    assert.equal(matches.length, 2);
  }
});

test('calculateQuizPoints rewards streaks and gives 0 for incorrect answers', () => {
  assert.equal(calculateQuizPoints(false, 4), 0);
  assert.equal(calculateQuizPoints(true, 0), 10);
  assert.equal(calculateQuizPoints(true, 3), 16);
  assert.equal(calculateQuizPoints(true, 10), 20);
});

test('generateMathProblem produces consistent expressions and valid answers', () => {
  for (let i = 0; i < 20; i++) {
    const p = generateMathProblem('medium');
    assert.ok(typeof p.answer === 'number' && Number.isFinite(p.answer));
    assert.ok(p.expression.length > 0);
  }
  assert.ok(EDU_QUIZ_QUESTIONS.length >= 10);
});
