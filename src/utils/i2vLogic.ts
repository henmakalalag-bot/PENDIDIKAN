import type {
  I2VAspectRatio,
  I2VDuration,
  I2VJobStatus,
} from '../types/imageToVideo';

export const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB

export function validateImageFileClient(file: { type: string; size: number }): {
  ok: boolean;
  error?: string;
} {
  if (!ALLOWED_IMAGE_MIMES.includes(file.type as (typeof ALLOWED_IMAGE_MIMES)[number])) {
    return { ok: false, error: 'Format harus JPG, PNG, atau WEBP.' };
  }
  if (file.size <= 0) {
    return { ok: false, error: 'Berkas gambar kosong.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'Ukuran berkas melebihi batas maksimal 10MB.' };
  }
  return { ok: true };
}

export function computeI2VCreditCost(durationSec: I2VDuration, audioEnabled: boolean): number {
  const base = durationSec === 10 ? 2 : 1;
  return base + (audioEnabled ? 1 : 0);
}

export function getI2VDimensions(aspectRatio: I2VAspectRatio): { width: number; height: number } {
  if (aspectRatio === '9:16') return { width: 720, height: 1280 };
  if (aspectRatio === '1:1') return { width: 960, height: 960 };
  return { width: 1280, height: 720 };
}

export function formatI2VStatusLabel(status: I2VJobStatus): string {
  switch (status) {
    case 'queued':
      return 'Antrean';
    case 'processing':
      return 'Memproses';
    case 'completed':
      return 'Selesai';
    case 'failed':
      return 'Gagal';
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getOrCreateClientId(): string {
  if (typeof window === 'undefined') return 'local-studio';
  const key = 'hm_i2v_client_id';
  try {
    const existing = window.localStorage.getItem(key);
    if (existing && existing.length >= 6) return existing;
    const generated = `studio-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage.setItem(key, generated);
    return generated;
  } catch {
    return 'local-studio';
  }
}
