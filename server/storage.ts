import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
const STORAGE_ROOT = path.resolve('/tmp/hm-motionframe-storage');
const SIGNING_SECRET =
  process.env.STORAGE_SIGNING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const EXT_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export interface StoredObject {
  key: string;
  signedUrl: string;
  expiresAt: string;
  sizeBytes: number;
  mimeType: string;
  backend: 'local-signed' | 's3-r2';
}

function ensureStorageDir(): void {
  if (!fs.existsSync(STORAGE_ROOT)) {
    fs.mkdirSync(STORAGE_ROOT, { recursive: true });
  }
}

export function detectImageMime(buffer: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function sanitizeKey(rawKey: string): string | null {
  const base = path.basename(rawKey).replace(/[^a-zA-Z0-9._-]/g, '');
  if (!base || base !== rawKey || base.includes('..')) return null;
  return base;
}

function computeSignature(key: string, expMs: number): string {
  return crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(`${key}:${expMs}`)
    .digest('hex')
    .slice(0, 32);
}

export function verifySignedStorageUrl(key: string, expRaw: string, sigRaw: string): boolean {
  const safeKey = sanitizeKey(key);
  if (!safeKey) return false;
  const expMs = Number(expRaw);
  if (!Number.isFinite(expMs) || expMs < Date.now()) return false;
  const expected = computeSignature(safeKey, expMs);
  const sigBuf = Buffer.from(sigRaw, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export function getSignedStorageUrl(key: string, ttlSeconds = 3600): { signedUrl: string; expiresAt: string } {
  const expMs = Date.now() + ttlSeconds * 1000;
  const sig = computeSignature(key, expMs);
  return {
    signedUrl: `/api/storage/files/${encodeURIComponent(key)}?exp=${expMs}&sig=${sig}`,
    expiresAt: new Date(expMs).toISOString(),
  };
}

export function storeUploadedImage(params: {
  dataBase64: string;
  declaredMime: 'image/jpeg' | 'image/png' | 'image/webp';
}): StoredObject {
  const cleaned = params.dataBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
  const buffer = Buffer.from(cleaned, 'base64');

  if (buffer.length === 0) {
    throw new Error('Berkas gambar kosong atau rusak.');
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Ukuran berkas melebihi batas maksimal 10MB.');
  }

  const detectedMime = detectImageMime(buffer);
  if (!detectedMime) {
    throw new Error('Format isi berkas bukan gambar JPG, PNG, atau WEBP yang valid.');
  }

  ensureStorageDir();
  const ext = MIME_EXT[detectedMime] || MIME_EXT[params.declaredMime] || '.jpg';
  const key = `img-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const targetPath = path.resolve(STORAGE_ROOT, key);
  if (!targetPath.startsWith(STORAGE_ROOT + path.sep)) {
    throw new Error('Lokasi penyimpanan tidak valid.');
  }

  fs.writeFileSync(targetPath, buffer);
  const { signedUrl, expiresAt } = getSignedStorageUrl(key, 60 * 60 * 2);

  return {
    key,
    signedUrl,
    expiresAt,
    sizeBytes: buffer.length,
    mimeType: detectedMime,
    backend: 'local-signed',
  };
}

export function readStoredFile(key: string): { path: string; mimeType: string } | null {
  const safeKey = sanitizeKey(key);
  if (!safeKey) return null;
  const resolved = path.resolve(STORAGE_ROOT, safeKey);
  if (!resolved.startsWith(STORAGE_ROOT + path.sep)) return null;
  if (!fs.existsSync(resolved)) return null;
  const ext = path.extname(resolved).toLowerCase();
  const mimeType = EXT_MIME[ext] ?? 'application/octet-stream';
  return { path: resolved, mimeType };
}

export function getStorageConfigSummary(): {
  backend: 'local-signed' | 's3-r2';
  s3Configured: boolean;
} {
  const s3Configured = Boolean(
    process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY,
  );
  const backend =
    process.env.STORAGE_BACKEND === 's3-r2' && s3Configured ? 's3-r2' : 'local-signed';
  return { backend, s3Configured };
}
