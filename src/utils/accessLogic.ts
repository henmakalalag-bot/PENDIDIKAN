import {
  APP_PRICE_IDR,
  FREE_COMMAND_LIMIT,
  ID_PATTERN,
  MAX_PAYMENT_NOTE_LEN,
  MAX_SENDER_NAME_LEN,
  MAX_SENDER_REF_LEN,
  MIN_SENDER_NAME_LEN,
  MIN_SENDER_REF_LEN,
} from '../constants/payment';

export type AccessStatus = 'trial' | 'pending' | 'active' | 'rejected';
export type PaymentMethod = 'DANA' | 'QRIS';
export type PaymentRequestStatus = 'pending' | 'confirmed' | 'rejected';

export function hasUnlimitedAccess(accessStatus: AccessStatus, isOwner: boolean): boolean {
  return isOwner || accessStatus === 'active';
}

export function getRemainingCommands(
  commandsUsed: number,
  accessStatus: AccessStatus,
  isOwner: boolean,
  limit = FREE_COMMAND_LIMIT,
): number {
  if (hasUnlimitedAccess(accessStatus, isOwner)) return Number.POSITIVE_INFINITY;
  const safeUsed = Math.max(0, Math.floor(Number.isFinite(commandsUsed) ? commandsUsed : 0));
  return Math.max(0, limit - safeUsed);
}

export function canExecuteCommand(
  commandsUsed: number,
  accessStatus: AccessStatus,
  isOwner: boolean,
  limit = FREE_COMMAND_LIMIT,
): boolean {
  if (hasUnlimitedAccess(accessStatus, isOwner)) return true;
  return Math.max(0, Math.floor(commandsUsed)) < limit;
}

export function formatRupiah(amount: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
  return `Rp ${safe.toLocaleString('id-ID')}`;
}

export interface PaymentSubmissionInput {
  method: PaymentMethod;
  senderName: string;
  senderRef: string;
  note?: string;
}

export interface ValidatedPaymentSubmission {
  method: PaymentMethod;
  senderName: string;
  senderRef: string;
  note: string;
  amountIdr: number;
}

export function validatePaymentSubmission(
  input: PaymentSubmissionInput,
): { ok: true; value: ValidatedPaymentSubmission } | { ok: false; error: string } {
  const method: PaymentMethod = input.method === 'QRIS' ? 'QRIS' : 'DANA';
  const senderName = (input.senderName ?? '').trim().slice(0, MAX_SENDER_NAME_LEN);
  const senderRef = (input.senderRef ?? '').trim().slice(0, MAX_SENDER_REF_LEN);
  const note = (input.note ?? '').trim().slice(0, MAX_PAYMENT_NOTE_LEN);

  if (senderName.length < MIN_SENDER_NAME_LEN) {
    return { ok: false, error: 'Masukkan nama pengirim minimal 2 karakter.' };
  }
  if (senderRef.length < MIN_SENDER_REF_LEN) {
    return {
      ok: false,
      error:
        method === 'DANA'
          ? 'Masukkan nomor DANA pengirim atau nomor referensi transfer (minimal 3 karakter).'
          : 'Masukkan kode referensi QRIS / 4 digit terakhir transaksi (minimal 3 karakter).',
    };
  }
  return {
    ok: true,
    value: {
      method,
      senderName,
      senderRef,
      note,
      amountIdr: APP_PRICE_IDR,
    },
  };
}

export function createSafeDocId(prefix: string, uniquePart?: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'doc';
  const rand = (uniquePart ?? `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`)
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
  const combined = `${cleanPrefix}_${rand}`.slice(0, 128);
  return ID_PATTERN.test(combined) ? combined : `pay_${Date.now()}`;
}

export function getAccessStatusLabel(status: AccessStatus, isOwner: boolean): string {
  if (isOwner) return 'Owner (Akses Penuh)';
  switch (status) {
    case 'active':
      return 'Akses Penuh Aktif';
    case 'pending':
      return 'Menunggu Konfirmasi Owner';
    case 'rejected':
      return 'Pembayaran Ditolak';
    default:
      return 'Uji Coba (Maks. 3 Perintah)';
  }
}
