import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  Film,
  ImagePlus,
  Loader2,
  Play,
  RefreshCw,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  I2V_CAMERA_OPTIONS,
  I2V_GALLERY_SAMPLES,
  I2V_PRESETS,
} from '../data/i2vPresets';
import type {
  I2VAdapterSummary,
  I2VAspectRatio,
  I2VCameraMotion,
  I2VCreditAccount,
  I2VDuration,
  I2VGallerySample,
  I2VJob,
  I2VJobStatus,
  I2VPresetId,
} from '../types/imageToVideo';
import {
  computeI2VCreditCost,
  formatFileSize,
  formatI2VStatusLabel,
  getOrCreateClientId,
  validateImageFileClient,
} from '../utils/i2vLogic';
import {
  drawMotionFrame,
  renderMotionVideoBlob,
  type RenderedVideoArtifact,
} from '../utils/motionVideoRenderer';
import { ToolGuideBar } from './ToolGuideBar';

const HISTORY_STORAGE_KEY = 'hm_i2v_history_v1';

const ARCHITECTURE_SQL = `CREATE TABLE users (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT DEFAULT 'creator'
);

CREATE TABLE credits (
  user_id UUID PRIMARY KEY REFERENCES users(id),
  balance INTEGER NOT NULL DEFAULT 20,
  lifetime_used INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE jobs (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  provider TEXT NOT NULL, -- mock | gemini-omni | runway | kling
  status TEXT NOT NULL,   -- queued | processing | completed | failed
  progress INTEGER DEFAULT 0,
  attempts INTEGER DEFAULT 0,
  source_image_url TEXT NOT NULL,
  prompt TEXT NOT NULL,
  camera_motion TEXT NOT NULL,
  duration_sec INTEGER CHECK (duration_sec IN (5, 10)),
  aspect_ratio TEXT CHECK (aspect_ratio IN ('16:9', '9:16', '1:1')),
  motion_strength INTEGER CHECK (motion_strength BETWEEN 1 AND 10),
  output_video_url TEXT,
  thumbnail_url TEXT
);`;

const ENV_TEMPLATE = `VIDEO_PROVIDER="mock"              # mock | gemini-omni | runway | kling
GEMINI_API_KEY="diatur-di-secrets" # kunci server-side
RUNWAY_API_KEY=""                  # opsional
KLING_API_KEY=""                   # opsional
STORAGE_BACKEND="local"            # local | s3-r2
S3_ENDPOINT=""
S3_BUCKET=""
S3_ACCESS_KEY_ID=""
S3_SECRET_ACCESS_KEY=""
VIDEO_WEBHOOK_SECRET=""            # HMAC-SHA256 webhook
STORAGE_SIGNING_SECRET=""          # URL signed sementara
REDIS_URL=""                       # opsional BullMQ
DATABASE_URL=""                    # opsional PostgreSQL`;

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.readAsDataURL(file);
  });
}

export const ImageToVideoView: React.FC = () => {
  const clientId = useMemo(() => getOrCreateClientId(), []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewImgRef = useRef<HTMLImageElement | null>(null);
  const renderedBlobsRef = useRef<Map<string, RenderedVideoArtifact>>(new Map());

  // Studio form state
  const [sourceImageUrl, setSourceImageUrl] = useState<string>(I2V_GALLERY_SAMPLES[0].imageUrl);
  const [sourceImageKey, setSourceImageKey] = useState<string>('sample-cliff');
  const [sourceFilename, setSourceFilename] = useState<string>('senja-tebing-pesisir.jpg');
  const [sourceSizeLabel, setSourceSizeLabel] = useState<string>('Contoh Studio');
  const [prompt, setPrompt] = useState<string>(I2V_GALLERY_SAMPLES[0].prompt);
  const [preset, setPreset] = useState<I2VPresetId>(I2V_GALLERY_SAMPLES[0].preset);
  const [cameraMotion, setCameraMotion] = useState<I2VCameraMotion>(I2V_GALLERY_SAMPLES[0].cameraMotion);
  const [durationSec, setDurationSec] = useState<I2VDuration>(I2V_GALLERY_SAMPLES[0].durationSec);
  const [aspectRatio, setAspectRatio] = useState<I2VAspectRatio>(I2V_GALLERY_SAMPLES[0].aspectRatio);
  const [motionStrength, setMotionStrength] = useState<number>(I2V_GALLERY_SAMPLES[0].motionStrength);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(I2V_GALLERY_SAMPLES[0].audioEnabled);

  // Interaction & backend status state
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [renderingVideo, setRenderingVideo] = useState(false);
  const [renderPct, setRenderPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'all' | I2VJobStatus>('all');
  const [showArchPanel, setShowArchPanel] = useState(false);

  // Backend metadata & job queue state
  const [adapters, setAdapters] = useState<I2VAdapterSummary[]>([]);
  const [storageBackend, setStorageBackend] = useState<string>('local-signed');
  const [credits, setCredits] = useState<I2VCreditAccount | null>(null);
  const [jobs, setJobs] = useState<I2VJob[]>(() => {
    try {
      const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as I2VJob[]) : [];
    } catch {
      return [];
    }
  });
  const [activeJob, setActiveJob] = useState<I2VJob | null>(null);
  const [activeVideoArtifact, setActiveVideoArtifact] = useState<RenderedVideoArtifact | null>(null);

  const creditCost = computeI2VCreditCost(durationSec, audioEnabled);
  const activeAdapter = adapters.find((a) => a.active);
  const isMockMode = !activeAdapter || activeAdapter.id === 'mock';

  // Persist history mirror to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(jobs.slice(0, 30)));
    } catch {
      // ignore storage errors
    }
  }, [jobs]);

  // Fetch backend metadata, credits, and jobs on mount
  const syncBackend = useCallback(async () => {
    try {
      const [metaRes, creditsRes, jobsRes] = await Promise.all([
        fetch('/api/i2v/meta'),
        fetch(`/api/credits?clientId=${encodeURIComponent(clientId)}`),
        fetch(`/api/jobs?clientId=${encodeURIComponent(clientId)}`),
      ]);
      if (metaRes.ok) {
        const meta = (await metaRes.json()) as {
          adapters: I2VAdapterSummary[];
          storage: { backend: string };
        };
        setAdapters(meta.adapters ?? []);
        setStorageBackend(meta.storage?.backend ?? 'local-signed');
      }
      if (creditsRes.ok) {
        const c = (await creditsRes.json()) as I2VCreditAccount;
        setCredits(c);
      }
      if (jobsRes.ok) {
        const j = (await jobsRes.json()) as { jobs: I2VJob[] };
        if (Array.isArray(j.jobs) && j.jobs.length > 0) {
          setJobs(j.jobs);
        }
      }
    } catch {
      // stay graceful offline
    }
  }, [clientId]);

  useEffect(() => {
    void syncBackend();
  }, [syncBackend]);

  // Load current source image for live preview canvas
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      previewImgRef.current = img;
    };
    img.src = sourceImageUrl;
  }, [sourceImageUrl]);

  // Gentle live motion preview on canvas when no rendered video is active
  useEffect(() => {
    if (activeVideoArtifact) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const startMs = performance.now();
    const cycleMs = durationSec * 1000;

    const tick = () => {
      const img = previewImgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(320, Math.round(rect.width * Math.min(window.devicePixelRatio || 1, 1.5)));
        const h = Math.max(180, Math.round(rect.height * Math.min(window.devicePixelRatio || 1, 1.5)));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const elapsed = performance.now() - startMs;
        const tNorm = (elapsed % cycleMs) / cycleMs;
        drawMotionFrame(ctx, img, w, h, tNorm, elapsed / 1000, {
          imageUrl: sourceImageUrl,
          prompt,
          preset,
          cameraMotion,
          durationSec,
          aspectRatio,
          motionStrength,
          audioEnabled,
        });
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    activeVideoArtifact,
    sourceImageUrl,
    prompt,
    preset,
    cameraMotion,
    durationSec,
    aspectRatio,
    motionStrength,
    audioEnabled,
  ]);

  // Poll active job status from backend until terminal state
  useEffect(() => {
    if (!activeJob) return;
    if (activeJob.status === 'completed' || activeJob.status === 'failed') return;

    const interval = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/status/${encodeURIComponent(activeJob.id)}`);
        if (!res.ok) return;
        const data = (await res.json()) as { job: I2VJob; creditsBalance: number };
        setActiveJob(data.job);
        setJobs((prev) => [data.job, ...prev.filter((item) => item.id !== data.job.id)]);
        setCredits((prev) =>
          prev ? { ...prev, balance: data.creditsBalance } : prev,
        );

        if (data.job.status === 'completed') {
          window.clearInterval(interval);
          if (data.job.provider === 'mock' && !data.job.outputVideoUrl) {
            setRenderingVideo(true);
            setRenderPct(0);
            try {
              const artifact = await renderMotionVideoBlob(
                {
                  imageUrl: data.job.sourceImageUrl,
                  prompt: data.job.prompt,
                  preset: data.job.preset,
                  cameraMotion: data.job.cameraMotion,
                  durationSec: data.job.durationSec,
                  aspectRatio: data.job.aspectRatio,
                  motionStrength: data.job.motionStrength,
                  audioEnabled: data.job.audioEnabled,
                  watermarkText: data.job.aiGeneratedLabel,
                },
                (pct) => setRenderPct(pct),
              );
              renderedBlobsRef.current.set(data.job.id, artifact);
              setActiveVideoArtifact(artifact);
              setNoticeMsg(
                `Video selesai dibuat (${data.job.durationSec} detik, siap diputar dan diunduh).`,
              );
            } catch (err) {
              setErrorMsg(
                err instanceof Error ? err.message : 'Gagal menyusun file video di browser.',
              );
            } finally {
              setRenderingVideo(false);
            }
          } else {
            setNoticeMsg('Video selesai diproses oleh provider eksternal.');
          }
        } else if (data.job.status === 'failed') {
          window.clearInterval(interval);
          setErrorMsg(data.job.errorMessage || 'Job gagal diproses.');
        }
      } catch {
        // transient poll error; keep retrying
      }
    }, 650);

    return () => window.clearInterval(interval);
  }, [activeJob?.id, activeJob?.status]);

  const handleFileUpload = async (file: File) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    const check = validateImageFileClient(file);
    if (!check.ok) {
      setErrorMsg(check.error || 'Berkas gambar tidak valid.');
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type,
          dataBase64: dataUrl,
        }),
      });
      const json = (await res.json()) as {
        key?: string;
        signedUrl?: string;
        sizeBytes?: number;
        error?: string;
      };
      if (!res.ok || !json.signedUrl) {
        throw new Error(json.error || 'Gagal mengunggah gambar ke server.');
      }

      setActiveVideoArtifact(null);
      setSourceImageUrl(json.signedUrl);
      setSourceImageKey(json.key || 'uploaded');
      setSourceFilename(file.name);
      setSourceSizeLabel(formatFileSize(json.sizeBytes || file.size));
      setNoticeMsg(`Foto "${file.name}" berhasil diunggah dengan signed URL aman.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploading(false);
    }
  };

  const handleApplyPreset = (presetId: I2VPresetId) => {
    const found = I2V_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setPreset(found.id);
    setCameraMotion(found.defaultCamera);
    setMotionStrength(found.defaultStrength);
    setActiveVideoArtifact(null);
    setPrompt((prev) => {
      const base = prev.trim();
      if (!base) return found.promptSuffix;
      if (base.toLowerCase().includes(found.label.toLowerCase())) return base;
      return `${base.replace(/[.,;]+$/, '')}, ${found.promptSuffix}.`;
    });
  };

  const handleUseSample = (sample: I2VGallerySample) => {
    setSourceImageUrl(sample.imageUrl);
    setSourceImageKey(sample.id);
    setSourceFilename(`${sample.id}.jpg`);
    setSourceSizeLabel('Contoh Studio');
    setPrompt(sample.prompt);
    setPreset(sample.preset);
    setCameraMotion(sample.cameraMotion);
    setDurationSec(sample.durationSec);
    setAspectRatio(sample.aspectRatio);
    setMotionStrength(sample.motionStrength);
    setAudioEnabled(sample.audioEnabled);
    setActiveVideoArtifact(null);
    setErrorMsg(null);
    setNoticeMsg(`Contoh "${sample.title}" dimuat ke studio.`);
  };

  const handleGenerate = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    if (prompt.trim().length < 5) {
      setErrorMsg('Tuliskan ide gerakan minimal 5 karakter sebelum memulai.');
      return;
    }

    setSubmitting(true);
    setActiveVideoArtifact(null);
    try {
      const res = await fetch('/api/generate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageKey: sourceImageKey,
          imageUrl: sourceImageUrl,
          filename: sourceFilename,
          prompt: prompt.trim(),
          preset,
          cameraMotion,
          durationSec,
          aspectRatio,
          motionStrength,
          audioEnabled,
          clientId,
        }),
      });
      const data = (await res.json()) as {
        job?: I2VJob;
        creditsBalance?: number;
        error?: string;
      };
      if (!res.ok || !data.job) {
        throw new Error(data.error || 'Gagal memulai generasi video.');
      }

      setActiveJob(data.job);
      setJobs((prev) => [data.job!, ...prev.filter((item) => item.id !== data.job!.id)]);
      if (typeof data.creditsBalance === 'number') {
        setCredits((prev) =>
          prev ? { ...prev, balance: data.creditsBalance! } : prev,
        );
      }
      setNoticeMsg('Job berhasil dikirim ke antrean render.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim permintaan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadActiveVideo = () => {
    if (activeVideoArtifact) {
      const a = document.createElement('a');
      a.href = activeVideoArtifact.blobUrl;
      a.download = `hm-creatife-${activeJob?.id || 'video'}.${activeVideoArtifact.extension}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    if (activeJob?.outputVideoUrl) {
      const a = document.createElement('a');
      a.href = activeJob.outputVideoUrl;
      a.download = `hm-creatife-${activeJob.id}.mp4`;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  };

  const handleReplayHistoryJob = async (job: I2VJob) => {
    setActiveJob(job);
    setSourceImageUrl(job.sourceImageUrl);
    setSourceImageKey(job.sourceImageKey);
    setSourceFilename(job.filename);
    setPrompt(job.prompt);
    setPreset(job.preset);
    setCameraMotion(job.cameraMotion);
    setDurationSec(job.durationSec);
    setAspectRatio(job.aspectRatio);
    setMotionStrength(job.motionStrength);
    setAudioEnabled(job.audioEnabled);
    setErrorMsg(null);

    const cached = renderedBlobsRef.current.get(job.id);
    if (cached) {
      setActiveVideoArtifact(cached);
      return;
    }
    setActiveVideoArtifact(null);

    if (job.status === 'completed' && !job.outputVideoUrl) {
      setRenderingVideo(true);
      setRenderPct(0);
      try {
        const artifact = await renderMotionVideoBlob(
          {
            imageUrl: job.sourceImageUrl,
            prompt: job.prompt,
            preset: job.preset,
            cameraMotion: job.cameraMotion,
            durationSec: job.durationSec,
            aspectRatio: job.aspectRatio,
            motionStrength: job.motionStrength,
            audioEnabled: job.audioEnabled,
            watermarkText: job.aiGeneratedLabel,
          },
          (pct) => setRenderPct(pct),
        );
        renderedBlobsRef.current.set(job.id, artifact);
        setActiveVideoArtifact(artifact);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal memutar ulang video.');
      } finally {
        setRenderingVideo(false);
      }
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
    renderedBlobsRef.current.delete(jobId);
    if (activeJob?.id === jobId) {
      setActiveJob(null);
      setActiveVideoArtifact(null);
    }
    try {
      await fetch(`/api/jobs/${encodeURIComponent(jobId)}`, { method: 'DELETE' });
    } catch {
      // ignore network delete failure in offline mode
    }
  };

  const filteredJobs = useMemo(
    () => (historyFilter === 'all' ? jobs : jobs.filter((j) => j.status === historyFilter)),
    [jobs, historyFilter],
  );

  const stageRatioClass =
    aspectRatio === '9:16'
      ? 'aspect-[9/16] max-h-[520px] mx-auto'
      : aspectRatio === '1:1'
        ? 'aspect-square max-h-[480px] mx-auto'
        : 'aspect-video w-full';

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 p-5 lg:p-7">
      {/* Header Row */}
      <div className="flex flex-col gap-3 border-b border-white/8 pb-4">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-baseline lg:justify-between">
          <h1 className="text-2xl font-semibold text-[#f4f5f7]">Foto ke Video Studio</h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9ba1a6] tabular-nums whitespace-nowrap">
            <span>
              Mesin: <strong className="font-medium text-[#f4f5f7]">{isMockMode ? 'Mock Mode' : activeAdapter?.displayName}</strong>
            </span>
            <span aria-hidden="true" className="text-white/20">·</span>
            <span>
              Penyimpanan: <strong className="font-medium text-[#f4f5f7]">{storageBackend === 's3-r2' ? 'S3 / R2' : 'Signed URL'}</strong>
            </span>
            <span aria-hidden="true" className="text-white/20">·</span>
            <span data-testid="i2v-credits-balance">
              Kredit: <strong className="font-medium text-white">{credits?.balance ?? 25}</strong>
            </span>
          </div>
        </div>
        <p className="text-sm text-[#9ba1a6]">
          Ubah satu foto statis menjadi video bergerak sinematik lengkap dengan kontrol kamera, antrean render, dan riwayat tersimpan.
        </p>
      </div>

      <ToolGuideBar
        title="Foto ke Video (Image-to-Video)"
        summary="Unggah 1 foto, arahkan gerak kamera & preset, lalu unduh video animasinya"
        steps={[
          'Tarik & lepas foto JPG, PNG, atau WEBP (maks. 10MB), atau pilih salah satu foto di Galeri Contoh Hasil di bawah.',
          'Pilih preset cepat (Cinematic, Subtle Motion, Action, Anime), arah kamera, durasi 5/10 detik, dan kekuatan gerak (1–10).',
          'Klik Buat Video Sekarang. Sistem memproses melalui antrean server, memutar hasilnya di pemutar HTML5, dan menyiapkan tombol unduh.',
        ]}
        outputs={['Video WebM/MP4', 'Audio SFX Opsional', 'Signed URL', 'Label AI-generated']}
      />

      {/* Error / Status Notification Bar */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-[#e5484d]/40 bg-[#e5484d]/10 px-4 py-3 text-xs text-[#ffc0c2]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}
      {noticeMsg && !errorMsg && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-white/12 bg-[#15181c] px-4 py-3 text-xs text-[#d4d8dd]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#30a46c]" aria-hidden="true" />
          <span>{noticeMsg}</span>
        </div>
      )}

      {/* Main 2-Column Studio Split */}
      <div className="grid items-stretch gap-5 lg:grid-cols-[460px_minmax(0,1fr)]">
        {/* Left Control Column */}
        <section className="flex flex-col gap-4 rounded-xl border border-white/10 bg-[#15181c] p-4 sm:p-5">
          {/* 1. Upload Foto */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="i2v-file-input" className="font-semibold text-[#f4f5f7]">
                1. Upload Foto Sumber
              </label>
              <span className="text-[#787f85] tabular-nums">JPG / PNG / WEBP · maks 10MB</span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void handleFileUpload(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`group flex cursor-pointer items-center gap-3 rounded-lg border border-dashed p-2.5 transition-colors ${
                isDragging
                  ? 'border-[#e5484d] bg-[#e5484d]/10'
                  : 'border-white/15 bg-[#0e1013] hover:border-white/30'
              }`}
            >
              <input
                ref={fileInputRef}
                id="i2v-file-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileUpload(file);
                  e.target.value = '';
                }}
              />
              <div className="h-12 w-18 shrink-0 overflow-hidden rounded-md bg-[#1c2026]">
                <img
                  src={sourceImageUrl}
                  alt={sourceFilename}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-[#f4f5f7]">{sourceFilename}</p>
                <p className="mt-0.5 text-[11px] text-[#9ba1a6] tabular-nums">
                  {uploading ? 'Mengunggah & menandatangani URL...' : `${sourceSizeLabel} · Klik atau seret foto baru`}
                </p>
              </div>
              {uploading ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#e5484d]" aria-hidden="true" />
              ) : (
                <ImagePlus className="h-4 w-4 shrink-0 text-[#787f85] group-hover:text-white" aria-hidden="true" />
              )}
            </div>
          </div>

          {/* 2. Prompt Studio & Presets */}
          <div className="space-y-2 border-t border-white/8 pt-3.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="i2v-prompt" className="font-semibold text-[#f4f5f7]">
                2. Prompt Gerakan &amp; Mood
              </label>
              <span className="font-mono text-[11px] text-[#787f85] tabular-nums">{prompt.length}/600</span>
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Preset cepat">
              {I2V_PRESETS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleApplyPreset(item.id)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    preset === item.id
                      ? 'border-[#e5484d] bg-[#e5484d]/15 text-white'
                      : 'border-white/10 bg-[#0e1013] text-[#9ba1a6] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <textarea
              id="i2v-prompt"
              rows={2}
              maxLength={600}
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                setActiveVideoArtifact(null);
              }}
              placeholder="Contoh: angin menggerakkan rambut perlahan, cahaya senja hangat, kamera perlahan zoom in..."
              className="w-full resize-none rounded-lg border border-white/10 bg-[#0e1013] px-3 py-2 text-xs leading-relaxed text-[#f4f5f7] placeholder:text-[#666d75]"
            />

            <div>
              <span className="mb-1.5 flex items-center gap-1.5 text-[11px] text-[#9ba1a6]">
                <Camera className="h-3 w-3" aria-hidden="true" />
                Arah Kamera
              </span>
              <div className="flex flex-wrap gap-1.5">
                {I2V_CAMERA_OPTIONS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => {
                      setCameraMotion(cam.id);
                      setActiveVideoArtifact(null);
                    }}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      cameraMotion === cam.id
                        ? 'border-white/40 bg-white/12 text-white'
                        : 'border-white/8 bg-[#0e1013] text-[#9ba1a6] hover:text-white'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3. Kontrol Teknis */}
          <div className="space-y-2.5 border-t border-white/8 pt-3.5">
            <p className="text-xs font-semibold text-[#f4f5f7]">3. Kontrol Teknis</p>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="block text-[11px] text-[#9ba1a6]">Durasi Video</span>
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  {([5, 10] as const).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        setDurationSec(sec);
                        setActiveVideoArtifact(null);
                      }}
                      className={`rounded-md border py-1.5 text-xs font-medium tabular-nums ${
                        durationSec === sec
                          ? 'border-[#e5484d] bg-[#e5484d]/15 text-white'
                          : 'border-white/10 bg-[#0e1013] text-[#9ba1a6] hover:text-white'
                      }`}
                    >
                      {sec} detik
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[11px] text-[#9ba1a6]">Rasio Aspek</span>
                <div className="mt-1 grid grid-cols-3 gap-1.5">
                  {(['16:9', '9:16', '1:1'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => {
                        setAspectRatio(ratio);
                        setActiveVideoArtifact(null);
                      }}
                      className={`rounded-md border py-1.5 text-[11px] font-medium tabular-nums ${
                        aspectRatio === ratio
                          ? 'border-[#e5484d] bg-[#e5484d]/15 text-white'
                          : 'border-white/10 bg-[#0e1013] text-[#9ba1a6] hover:text-white'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="i2v-strength" className="flex items-center justify-between text-[11px] text-[#9ba1a6]">
                <span>Kekuatan Gerak &amp; Kreativitas</span>
                <span className="font-mono text-[#f4f5f7] tabular-nums">{motionStrength} / 10</span>
              </label>
              <input
                id="i2v-strength"
                type="range"
                min={1}
                max={10}
                value={motionStrength}
                onChange={(e) => {
                  setMotionStrength(Number(e.target.value));
                  setActiveVideoArtifact(null);
                }}
                className="studio-range mt-2 w-full"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-md border border-white/8 bg-[#0e1013] px-3 py-2 text-xs text-[#d4d8dd]">
              <span className="flex items-center gap-2">
                {audioEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-[#e5484d]" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-[#787f85]" aria-hidden="true" />
                )}
                Tambahkan Audio / SFX Atmosfer
              </span>
              <input
                type="checkbox"
                checked={audioEnabled}
                onChange={(e) => {
                  setAudioEnabled(e.target.checked);
                  setActiveVideoArtifact(null);
                }}
                className="h-4 w-4 accent-[#e5484d]"
              />
            </label>
          </div>

          {/* Primary CTA */}
          <button
            type="button"
            data-testid="i2v-generate-btn"
            disabled={submitting || uploading || renderingVideo || (activeJob?.status === 'processing')}
            onClick={() => void handleGenerate()}
            className="mt-auto flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#e5484d] px-4 text-sm font-medium text-white transition-colors hover:bg-[#d1343c] disabled:opacity-60"
          >
            {submitting || activeJob?.status === 'processing' || renderingVideo ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>
                  {renderingVideo
                    ? `Menyatukan video ${renderPct}%...`
                    : activeJob?.stage || 'Mengirim ke antrean...'}
                </span>
              </>
            ) : (
              <>
                <Film className="h-4 w-4" aria-hidden="true" />
                <span className="tabular-nums">Buat Video · {creditCost} Kredit</span>
              </>
            )}
          </button>
        </section>

        {/* Right Preview & Output Player Column */}
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#15181c] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#9ba1a6]">
              <span className="font-semibold text-[#f4f5f7]">
                {activeVideoArtifact || activeJob?.outputVideoUrl
                  ? 'Hasil Video Siap Diputar'
                  : 'Pratinjau Gerak Kamera Langsung'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{aspectRatio}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{durationSec}s</span>
            </div>
            <span className="text-[11px] text-[#787f85]">AI-generated · HM Creatife Studio</span>
          </div>

          {/* Stage Container */}
          <div className="flex flex-1 items-center justify-center rounded-lg bg-[#090b0f] p-3">
            {activeVideoArtifact ? (
              <video
                key={activeVideoArtifact.blobUrl}
                src={activeVideoArtifact.blobUrl}
                controls
                autoPlay
                loop
                playsInline
                data-testid="i2v-result-video"
                className={`${stageRatioClass} rounded-md object-contain bg-black`}
              />
            ) : activeJob?.outputVideoUrl ? (
              <video
                key={activeJob.outputVideoUrl}
                src={activeJob.outputVideoUrl}
                controls
                autoPlay
                loop
                playsInline
                data-testid="i2v-result-video"
                className={`${stageRatioClass} rounded-md object-contain bg-black`}
              />
            ) : (
              <canvas
                ref={previewCanvasRef}
                data-testid="i2v-preview-canvas"
                aria-label="Pratinjau animasi kamera dari foto sumber"
                className={`${stageRatioClass} rounded-md object-cover`}
              />
            )}
          </div>

          {/* Real-time Job Status Bar */}
          {activeJob && (
            <div
              data-testid="i2v-job-progress"
              className="space-y-2 rounded-lg border border-white/8 bg-[#0e1013] p-3.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-[#f4f5f7]">
                  Status: {formatI2VStatusLabel(activeJob.status)} · {activeJob.stage}
                </span>
                <span className="font-mono text-[#9ba1a6] tabular-nums">
                  {renderingVideo ? renderPct : activeJob.progress}% · Percobaan {activeJob.attempts}/{activeJob.maxAttempts}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full transition-all duration-300 ${
                    activeJob.status === 'failed'
                      ? 'bg-[#e5484d]'
                      : activeJob.status === 'completed' && !renderingVideo
                        ? 'bg-[#30a46c]'
                        : 'bg-[#f5a623]'
                  }`}
                  style={{ width: `${renderingVideo ? renderPct : activeJob.progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-3.5">
            <p className="text-[11px] text-[#787f85] tabular-nums">
              {activeVideoArtifact
                ? `Format ${activeVideoArtifact.extension.toUpperCase()} · ${formatFileSize(activeVideoArtifact.sizeBytes)}`
                : 'Pratinjau bergerak diperbarui seketika saat Anda mengganti arah kamera atau preset.'}
            </p>
            <div className="flex items-center gap-2">
              {activeJob?.status === 'failed' && (
                <button
                  type="button"
                  onClick={() => void handleGenerate()}
                  className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#1c2026] px-3 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Ulangi
                </button>
              )}
              <button
                type="button"
                data-testid="i2v-download-btn"
                disabled={!activeVideoArtifact && !activeJob?.outputVideoUrl}
                onClick={handleDownloadActiveVideo}
                className="flex items-center gap-1.5 rounded-md bg-white/12 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Unduh Video {activeVideoArtifact ? `(.${activeVideoArtifact.extension.toUpperCase()})` : ''}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Gallery Showcase */}
      <section className="space-y-4">
        <div className="border-b border-white/8 pb-3">
          <h2 className="text-lg font-semibold text-[#f4f5f7]">Galeri Contoh Hasil</h2>
          <p className="mt-1 text-xs text-[#9ba1a6]">
            Pilih salah satu foto di bawah untuk langsung mencoba alur Foto ke Video beserta rekomendasi prompt dan arah kameranya.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {I2V_GALLERY_SAMPLES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => handleUseSample(sample)}
              className="group flex flex-col overflow-hidden rounded-lg border border-white/10 bg-[#15181c] text-left transition-colors hover:border-white/25"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0e1013]">
                <img
                  src={sample.imageUrl}
                  alt={sample.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] text-white/90">
                  <span>{sample.category}</span>
                  <span className="tabular-nums">{sample.durationSec}s · {sample.aspectRatio}</span>
                </div>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
                <div>
                  <h3 className="text-xs font-semibold text-[#f4f5f7]">{sample.title}</h3>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#9ba1a6]">
                    {sample.prompt}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#e5484d]">
                  <Play className="h-3 w-3" aria-hidden="true" />
                  Gunakan di Studio
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Generation History */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-[#f4f5f7]">Riwayat Generasi</h2>
            <p className="mt-0.5 text-xs text-[#9ba1a6] tabular-nums">
              {jobs.length} proyek tersimpan otomatis di browser dan server
            </p>
          </div>
          <div className="flex flex-wrap gap-1 rounded-md border border-white/10 bg-[#15181c] p-0.5" role="group" aria-label="Filter status riwayat">
            {(['all', 'completed', 'processing', 'queued', 'failed'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setHistoryFilter(status)}
                className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                  historyFilter === status ? 'bg-white/14 text-white' : 'text-[#9ba1a6] hover:text-white'
                }`}
              >
                {status === 'all' ? 'Semua' : formatI2VStatusLabel(status)}
              </button>
            ))}
          </div>
        </div>

        {filteredJobs.length === 0 ? (
          <div className="rounded-lg border border-white/8 bg-[#15181c] p-8 text-center text-xs text-[#9ba1a6]">
            Belum ada riwayat generasi untuk filter ini. Unggah foto dan tekan <strong className="text-[#f4f5f7]">Buat Video</strong> untuk memulai.
          </div>
        ) : (
          <div className="divide-y divide-white/8 rounded-lg border border-white/10 bg-[#15181c]">
            {filteredJobs.map((job) => (
              <div key={job.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="h-12 w-16 shrink-0 overflow-hidden rounded bg-[#0e1013]">
                    <img
                      src={job.thumbnailUrl || job.sourceImageUrl}
                      alt={job.filename}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[#f4f5f7]">{job.prompt}</p>
                    <p className="mt-1 text-[11px] text-[#9ba1a6] tabular-nums">
                      {formatI2VStatusLabel(job.status)} · {job.durationSec}s · {job.aspectRatio} · {job.cameraMotion} · {job.provider}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleReplayHistoryJob(job)}
                    className="rounded-md border border-white/12 bg-[#1c2026] px-3 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 whitespace-nowrap"
                  >
                    Putar
                  </button>
                  <button
                    type="button"
                    aria-label={`Hapus riwayat ${job.id}`}
                    onClick={() => void handleDeleteJob(job.id)}
                    className="rounded-md p-1.5 text-[#9ba1a6] hover:bg-[#e5484d]/15 hover:text-[#ff8a8e]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Collapsible Backend Architecture, DB Schema & Setup Reference */}
      <section className="rounded-xl border border-white/10 bg-[#15181c]">
        <button
          type="button"
          onClick={() => setShowArchPanel((s) => !s)}
          aria-expanded={showArchPanel}
          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
        >
          <span className="flex items-center gap-2.5 text-sm font-semibold text-[#f4f5f7]">
            <Database className="h-4 w-4 text-[#e5484d]" aria-hidden="true" />
            Arsitektur Backend, Skema Database &amp; Panduan Setup
          </span>
          {showArchPanel ? (
            <ChevronUp className="h-4 w-4 text-[#9ba1a6]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#9ba1a6]" aria-hidden="true" />
          )}
        </button>

        {showArchPanel && (
          <div className="space-y-5 border-t border-white/8 p-5 text-xs">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <h3 className="font-semibold text-[#f4f5f7]">Endpoint &amp; Alur Antrean Server</h3>
                <ul className="space-y-1.5 leading-relaxed text-[#9ba1a6]">
                  <li>1. <code className="font-mono text-[#d4d8dd]">POST /api/upload</code> — Validasi JPG/PNG/WEBP (≤10MB + cek magic bytes), simpan aman, kembalikan signed URL sementara.</li>
                  <li>2. <code className="font-mono text-[#d4d8dd]">POST /api/generate-video</code> — Validasi Zod, rate limit sliding window, potong kredit sementara, masukkan ke queue retry/backoff.</li>
                  <li>3. <code className="font-mono text-[#d4d8dd]">GET /api/status/:jobId</code> — Pantau progres real-time (<code className="font-mono">queued → processing → completed / failed</code>) dan refund kredit otomatis jika gagal.</li>
                  <li>4. <code className="font-mono text-[#d4d8dd]">POST /api/webhooks/video</code> — Verifikasi tanda tangan HMAC-SHA256 &amp; idempotensi <code className="font-mono">eventId</code> untuk menyimpan hasil MP4 &amp; thumbnail.</li>
                </ul>
              </div>
              <div className="space-y-2">
                <h3 className="font-semibold text-[#f4f5f7]">Panduan Environment (.env.example)</h3>
                <pre className="overflow-x-auto rounded-md border border-white/8 bg-[#0e1013] p-3 font-mono text-[11px] leading-relaxed text-[#c7cdd4]">
                  {ENV_TEMPLATE}
                </pre>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-semibold text-[#f4f5f7]">Skema PostgreSQL (<code className="font-mono text-xs">db/schema.sql</code>)</h3>
              <pre className="overflow-x-auto rounded-md border border-white/8 bg-[#0e1013] p-3 font-mono text-[11px] leading-relaxed text-[#c7cdd4]">
                {ARCHITECTURE_SQL}
              </pre>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
