import type { VideoProject } from '../types/studio';
import { getCanvasDimensions, preloadProjectAssets, renderVideoFrame } from './canvasRenderer';
import { getTotalDuration } from './studioLogic';

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadTextFile(content: string, filename: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  downloadBlob(blob, filename);
}

export function slugifyFilename(input: string, fallback = 'hm-creatife-project'): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

export async function exportProjectToWebm(
  project: VideoProject,
  onProgress: (pct: number, detail?: string) => void,
  signal: { cancelled: boolean },
): Promise<Blob> {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    throw new Error('Peramban ini belum mendukung perekaman video WebM secara langsung.');
  }

  const totalSec = getTotalDuration(project.scenes);
  if (totalSec <= 0) {
    throw new Error('Tambahkan minimal satu adegan sebelum mengekspor video.');
  }

  onProgress(0, 'Memuat aset visual HD...');
  await preloadProjectAssets(project);

  const dims = getCanvasDimensions(project.aspectRatio, project.resolution, false);
  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Gagal menyiapkan konteks kanvas ekspor.');
  }

  const fps = 24;
  const stream = canvas.captureStream(fps);
  const mimeCandidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

  const recorder = new MediaRecorder(stream, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: project.resolution === '1080p' ? 5_200_000 : 2_800_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stopped = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      if (signal.cancelled) {
        reject(new Error('Ekspor dibatalkan oleh pengguna.'));
      } else {
        resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
      }
    };
    recorder.onerror = () => reject(new Error('Terjadi kesalahan saat merender video.'));
  });

  recorder.start(400);
  const totalFrames = Math.ceil(totalSec * fps);
  let lastReportPct = -1;
  const startMs = performance.now();

  for (let frame = 0; frame <= totalFrames; frame++) {
    if (signal.cancelled) {
      recorder.stop();
      break;
    }
    const t = Math.min(totalSec, frame / fps);
    renderVideoFrame(ctx, project, t);

    const pct = Math.min(99, Math.round((frame / totalFrames) * 100));
    if (pct !== lastReportPct) {
      lastReportPct = pct;
      const elapsedSec = (performance.now() - startMs) / 1000;
      const etaSec = frame > 24 && pct > 0 ? Math.max(1, Math.round((elapsedSec / pct) * (100 - pct))) : null;
      const detail = etaSec !== null ? `Frame ${frame}/${totalFrames} · ±${etaSec} dtk tersisa` : `Frame ${frame}/${totalFrames}`;
      onProgress(pct, detail);
    }

    // Yield periodically to keep browser UI responsive on 90s-300s exports
    if (frame % 2 === 0) {
      await new Promise((r) => window.setTimeout(r, 4));
    }
  }

  if (recorder.state !== 'inactive') {
    recorder.stop();
  }
  const blob = await stopped;
  onProgress(100, 'Selesai');
  return blob;
}
