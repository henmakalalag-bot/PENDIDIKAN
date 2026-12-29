import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMarketplaceSearchUrl,
  DAILY_APP_LINKS,
  sumBudgetTotals,
  sumShoppingTotal,
} from './dailyHubLogic.ts';

test('buildMarketplaceSearchUrl encodes Indonesian product keywords safely', () => {
  const url = buildMarketplaceSearchUrl('https://shopee.co.id/search?keyword={q}', 'buku tulis A5');
  assert.equal(url, 'https://shopee.co.id/search?keyword=buku%20tulis%20A5');
});

test('sumShoppingTotal computes full and remaining shopping estimates', () => {
  const totals = sumShoppingTotal([
    { id: '1', name: 'Pulpen', qty: 2, estimatedPrice: 10000, bought: false },
    { id: '2', name: 'Buku', qty: 1, estimatedPrice: 30000, bought: true },
  ]);
  assert.equal(totals.totalAll, 50000);
  assert.equal(totals.totalRemaining, 20000);
});

test('sumBudgetTotals computes income, expense, and remaining balance', () => {
  const b = sumBudgetTotals([
    { id: '1', type: 'income', label: 'Gaji', amount: 1000000, date: '2026-12-28' },
    { id: '2', type: 'expense', label: 'Belanja', amount: 250000, date: '2026-12-28' },
  ]);
  assert.equal(b.income, 1000000);
  assert.equal(b.expense, 250000);
  assert.equal(b.balance, 750000);
  assert.ok(DAILY_APP_LINKS.some((l) => l.id === 'shopee'));
  assert.ok(DAILY_APP_LINKS.some((l) => l.id === 'tokopedia'));
});
