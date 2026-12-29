import React, { useRef, useState } from 'react';
import { CalendarPlus, Check, Copy, Download, FileText, Image as ImageIcon, Share2, X } from 'lucide-react';
import type { SocialPlatform, VideoProject } from '../types/studio';
import { useAccess } from '../contexts/AccessContext';
import { getCanvasDimensions, preloadProjectAssets, renderVideoFrame } from '../utils/canvasRenderer';
import { exportSubtitlesToSrt, formatDurationLabel, getTotalDuration } from '../utils/studioLogic';
import {
  downloadBlob,
  downloadTextFile,
  exportProjectToWebm,
  slugifyFilename,
} from '../utils/videoExporter';

interface ExportShareModalProps {
  open: boolean;
  onClose: () => void;
  project: VideoProject;
  currentTime: number;
  onUpdateProject: (patch: Partial<VideoProject>) => void;
  onSendToSchedule: (payload: { title: string; platform: SocialPlatform; caption: string }) => void;
}

const SHARE_PLATFORMS: SocialPlatform[] = ['TikTok', 'Instagram Reels', 'YouTube Shorts', 'Facebook'];

export const ExportShareModal: React.FC<ExportShareModalProps> = ({
  open,
  onClose,
  project,
  currentTime,
  onUpdateProject,
  onSendToSchedule,
}) => {
  const { consumeCommand } = useAccess();
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const cancelRef = useRef({ cancelled: false });

  if (!open) return null;

  const dims = getCanvasDimensions(project.aspectRatio, project.resolution, false);
  const totalSec = getTotalDuration(project.scenes);
  const fullCaption = `${project.caption.trim()}\n\n${project.hashtags.join(' ')}`.trim();

  const handleRenderVideo = async () => {
    const allowed = await consumeCommand('Render & Ekspor Video HD');
    if (!allowed) {
      onClose();
      return;
    }
    setRendering(true);
    setProgress(0);
    setErrorMessage(null);
    setStatusMessage('Menyiapkan kanvas render HD...');
    cancelRef.current = { cancelled: false };

    try {
      const blob = await exportProjectToWebm(
        project,
        (pct, detail) => {
          setProgress(pct);
          setStatusMessage(
            pct < 100
              ? detail
                ? `Merender ${project.resolution} (${pct}%) · ${detail}`
                : `Merender frame ${project.resolution} (${pct}%)...`
              : 'Menyelesaikan berkas video...',
          );
        },
        cancelRef.current,
      );
      const filename = `${slugifyFilename(project.title)}-${project.resolution}.webm`;
      downloadBlob(blob, filename);
      setStatusMessage(`Video berhasil diunduh: ${filename}`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal mengekspor video.');
      setStatusMessage(null);
    } finally {
      setRendering(false);
    }
  };

  const handleCancelRender = () => {
    cancelRef.current.cancelled = true;
  };

  const handleDownloadFrame = async () => {
    setStatusMessage('Menyiapkan frame PNG resolusi tinggi...');
    await preloadProjectAssets(project);
    const canvas = document.createElement('canvas');
    canvas.width = dims.width;
    canvas.height = dims.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderVideoFrame(ctx, project, currentTime);
    canvas.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, `${slugifyFilename(project.title)}-frame.png`);
        setStatusMessage(`Frame thumbnail PNG (${dims.width}×${dims.height}) berhasil diunduh.`);
      }
    }, 'image/png');
  };

  const handleDownloadSrt = () => {
    const srt = exportSubtitlesToSrt(project.subtitles);
    downloadTextFile(srt, `${slugifyFilename(project.title)}.srt`, 'text/plain;charset=utf-8');
    setStatusMessage('Berkas subtitle .SRT berhasil diunduh.');
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(fullCaption);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMessage('Tidak dapat menyalin otomatis. Salin teks dari kotak caption secara manual.');
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: project.title,
          text: fullCaption,
        });
        setStatusMessage('Berhasil membuka menu berbagi perangkat.');
      } catch {
        // User cancelled share sheet
      }
    } else {
      await handleCopyCaption();
      setStatusMessage('Caption disalin. Tempel langsung saat mengunggah ke platform pilihan Anda.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-white/12 bg-[#15181c]">
        <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
          <div>
            <h2 id="export-modal-title" className="text-lg font-semibold text-[#f4f5f7]">
              Ekspor Video &amp; Bagikan
            </h2>
            <p className="mt-0.5 text-xs text-[#9ba1a6] tabular-nums">
              {dims.width} × {dims.height} ({project.resolution} HD) · {project.aspectRatio} · {formatDurationLabel(totalSec)} ·{' '}
              {project.branding.watermarkEnabled ? 'Watermark kustom aktif' : 'Bebas watermark'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (rendering) handleCancelRender();
              onClose();
            }}
            aria-label="Tutup dialog ekspor"
            className="rounded-md p-2 text-[#9ba1a6] transition-colors hover:bg-white/8 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-6 p-6 md:grid-cols-2">
          {/* Left: Render Controls */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-[#f4f5f7]">Pengaturan Render</h3>

            <div>
              <label htmlFor="export-res" className="block text-xs text-[#9ba1a6]">
                Resolusi Keluaran
              </label>
              <div id="export-res" className="mt-1.5 grid grid-cols-2 gap-2">
                {(['720p', '1080p'] as const).map((res) => (
                  <button
                    key={res}
                    type="button"
                    disabled={rendering}
                    onClick={() => onUpdateProject({ resolution: res })}
                    className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                      project.resolution === res
                        ? 'border-[#e5484d] bg-[#e5484d]/12 text-white'
                        : 'border-white/10 bg-[#1c2026] text-[#9ba1a6] hover:text-white'
                    }`}
                  >
                    {res === '1080p' ? '1080p Full HD' : '720p HD'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 border-y border-white/8 py-3 text-xs text-[#9ba1a6]">
              <div className="flex items-center justify-between">
                <span>Format berkas</span>
                <span className="font-mono text-[#f4f5f7]">WebM (VP9/VP8)</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Watermark bawaan</span>
                <span className="text-[#30a46c]">Tidak ada (Gratis)</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Subtitle terbakar</span>
                <span className="text-[#f4f5f7]">
                  {project.subtitleConfig.enabled ? `${project.subtitles.length} baris` : 'Nonaktif'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Durasi render</span>
                <span className="text-[#f4f5f7] tabular-nums">{formatDurationLabel(totalSec)}</span>
              </div>
            </div>

            {rendering ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#9ba1a6]">{statusMessage}</span>
                  <span className="font-mono text-[#f4f5f7] tabular-nums">{progress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-sm bg-white/10">
                  <div
                    className="h-full bg-[#e5484d] transition-[width] duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleCancelRender}
                  className="w-full rounded-md border border-white/12 px-4 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/8"
                >
                  Batalkan Render
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleRenderVideo()}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#e5484d] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#d1343c]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Render &amp; Unduh Video HD
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={rendering}
                onClick={() => void handleDownloadFrame()}
                className="flex items-center justify-center gap-1.5 rounded-md border border-white/10 bg-[#1c2026] px-3 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 whitespace-nowrap"
              >
                <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Frame PNG
              </button>
              <button
                type="button"
                disabled={rendering}
                onClick={handleDownloadSrt}
                className="flex items-center justify-center gap-1.5 rounded-md border border-white/10 bg-[#1c2026] px-3 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 whitespace-nowrap"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Subtitle .SRT
              </button>
            </div>
          </div>

          {/* Right: Instant Share & Schedule */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-[#f4f5f7]">Bagikan &amp; Jadwalkan</h3>

            <div>
              <span className="block text-xs text-[#9ba1a6]">Platform Tujuan</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {SHARE_PLATFORMS.map((plat) => (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => onUpdateProject({ platform: plat })}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      project.platform === plat
                        ? 'border-white/30 bg-white/12 text-white'
                        : 'border-white/8 text-[#9ba1a6] hover:text-white'
                    }`}
                  >
                    {plat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="export-caption" className="block text-xs text-[#9ba1a6]">
                Caption &amp; Hashtag Siap Unggah
              </label>
              <textarea
                id="export-caption"
                rows={4}
                value={project.caption}
                onChange={(e) => onUpdateProject({ caption: e.target.value })}
                className="mt-1.5 w-full rounded-md border border-white/10 bg-[#1c2026] px-3 py-2 text-xs leading-relaxed text-[#f4f5f7] placeholder:text-[#787f85]"
              />
              <p className="mt-1 text-xs text-[#9ba1a6]">{project.hashtags.join(' ')}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopyCaption()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-white/10 bg-[#1c2026] px-3 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 whitespace-nowrap"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#30a46c]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Tersalin' : 'Salin Caption'}
              </button>
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-white/10 bg-[#1c2026] px-3 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 whitespace-nowrap"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Bagikan
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onSendToSchedule({
                  title: project.title,
                  platform: project.platform,
                  caption: fullCaption,
                });
                onClose();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-[#e5484d]/50 bg-[#e5484d]/10 px-4 py-2 text-xs font-medium text-[#f4f5f7] transition-colors hover:bg-[#e5484d]/20 whitespace-nowrap"
            >
              <CalendarPlus className="h-3.5 w-3.5 text-[#e5484d]" aria-hidden="true" />
              Kirim ke Penjadwalan Otomatis
            </button>
          </div>
        </div>

        {(statusMessage || errorMessage) && !rendering && (
          <div
            className={`border-t px-6 py-3 text-xs ${
              errorMessage
                ? 'border-[#e5484d]/30 bg-[#e5484d]/10 text-[#ffb3b6]'
                : 'border-white/8 bg-white/4 text-[#f4f5f7]'
            }`}
            role="status"
          >
            {errorMessage ?? statusMessage}
          </div>
        )}
      </div>
    </div>
  );
};
