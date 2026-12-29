import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canExecuteCommand,
  createSafeDocId,
  formatRupiah,
  getAccessStatusLabel,
  getRemainingCommands,
  hasUnlimitedAccess,
  validatePaymentSubmission,
} from './accessLogic.ts';

test('hasUnlimitedAccess grants full access only to active users or owner', () => {
  assert.equal(hasUnlimitedAccess('active', false), true);
  assert.equal(hasUnlimitedAccess('trial', true), true);
  assert.equal(hasUnlimitedAccess('pending', true), true);
  assert.equal(hasUnlimitedAccess('trial', false), false);
  assert.equal(hasUnlimitedAccess('pending', false), false);
  assert.equal(hasUnlimitedAccess('rejected', false), false);
});

test('canExecuteCommand enforces strict 3-command trial cap until owner confirms', () => {
  assert.equal(canExecuteCommand(0, 'trial', false), true);
  assert.equal(canExecuteCommand(1, 'trial', false), true);
  assert.equal(canExecuteCommand(2, 'trial', false), true);
  assert.equal(canExecuteCommand(3, 'trial', false), false);
  assert.equal(canExecuteCommand(4, 'trial', false), false);
  assert.equal(canExecuteCommand(3, 'pending', false), false);
  assert.equal(canExecuteCommand(3, 'rejected', false), false);
  assert.equal(canExecuteCommand(3, 'active', false), true);
  assert.equal(canExecuteCommand(99, 'active', false), true);
  assert.equal(canExecuteCommand(99, 'trial', true), true);
});

test('getRemainingCommands computes accurate remaining quota', () => {
  assert.equal(getRemainingCommands(0, 'trial', false), 3);
  assert.equal(getRemainingCommands(2, 'trial', false), 1);
  assert.equal(getRemainingCommands(3, 'pending', false), 0);
  assert.equal(getRemainingCommands(7, 'trial', false), 0);
  assert.equal(getRemainingCommands(3, 'active', false), Number.POSITIVE_INFINITY);
  assert.equal(getRemainingCommands(3, 'trial', true), Number.POSITIVE_INFINITY);
});

test('validatePaymentSubmission checks senderName, senderRef, and forces Rp 20.000', () => {
  const shortName = validatePaymentSubmission({ method: 'DANA', senderName: 'A', senderRef: '08123456' });
  assert.equal(shortName.ok, false);

  const shortRef = validatePaymentSubmission({ method: 'QRIS', senderName: 'Budi Santoso', senderRef: '12' });
  assert.equal(shortRef.ok, false);

  const valid = validatePaymentSubmission({
    method: 'QRIS',
    senderName: '  Budi Santoso  ',
    senderRef: '  REF-99182  ',
    note: 'Sudah bayar lewat BCA',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.value.amountIdr, 20000);
    assert.equal(valid.value.senderName, 'Budi Santoso');
    assert.equal(valid.value.senderRef, 'REF-99182');
    assert.equal(valid.value.method, 'QRIS');
  }
});

test('formatRupiah and createSafeDocId format cleanly and safely', () => {
  assert.match(formatRupiah(20000), /^Rp 20[.,]000$/);
  const id = createSafeDocId('pay/user@x', 'abc-123$%');
  assert.match(id, /^[a-zA-Z0-9_-]+$/);
  assert.equal(getAccessStatusLabel('active', false), 'Akses Penuh Aktif');
  assert.equal(getAccessStatusLabel('pending', false), 'Menunggu Konfirmasi Owner');
  assert.equal(getAccessStatusLabel('trial', true), 'Owner (Akses Penuh)');
});
