import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarPlus, Check, Copy, Download, Loader2, Wand2 } from 'lucide-react';
import type {
  AspectRatio,
  BackdropKey,
  CopyDraft,
  SocialPlatform,
  VisualPosterConfig,
} from '../types/studio';
import { useAccess } from '../contexts/AccessContext';
import { postJson } from '../utils/api';
import { getCanvasDimensions, preloadPosterAssets, renderPosterFrame } from '../utils/canvasRenderer';
import { downloadBlob, slugifyFilename } from '../utils/videoExporter';
import { ToolGuideBar } from './ToolGuideBar';

interface ContentStudioViewProps {
  posterConfig: VisualPosterConfig;
  setPosterConfig: React.Dispatch<React.SetStateAction<VisualPosterConfig>>;
  userLogoUrl: string | null;
  isOffline: boolean;
  onSendToSchedule: (payload: { title: string; platform: SocialPlatform; caption: string }) => void;
}

const PLATFORMS: SocialPlatform[] = ['TikTok', 'Instagram Reels', 'YouTube Shorts', 'X', 'Facebook'];
const TONES = ['Informatif', 'Santai & Akrab', 'Profesional', 'Persuasif', 'Storytelling'];
const FORMATS = ['Caption', 'Utas / Thread', 'Naskah Carousel', 'Deskripsi Video'];

export const ContentStudioView: React.FC<ContentStudioViewProps> = ({
  posterConfig,
  setPosterConfig,
  userLogoUrl,
  isOffline,
  onSendToSchedule,
}) => {
  const { consumeCommand } = useAccess();
  const [mode, setMode] = useState<'poster' | 'copy'>('poster');

  // Copywriter state
  const [copyTopic, setCopyTopic] = useState('');
  const [copyPlatform, setCopyPlatform] = useState<SocialPlatform>('Instagram Reels');
  const [copyTone, setCopyTone] = useState('Informatif');
  const [copyFormat, setCopyFormat] = useState('Caption');
  const [copyLoading, setCopyLoading] = useState(false);
  const [copyDraft, setCopyDraft] = useState<CopyDraft | null>(null);
  const [copied, setCopied] = useState(false);

  // Poster AI state
  const [visualPrompt, setVisualPrompt] = useState('');
  const [visualStyle, setVisualStyle] = useState('Editorial');
  const [visualLoading, setVisualLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const posterRef = useRef(posterConfig);
  posterRef.current = posterConfig;

  const drawPoster = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderPosterFrame(ctx, posterRef.current, userLogoUrl, () => {
      const c = canvasRef.current?.getContext('2d');
      if (c) renderPosterFrame(c, posterRef.current, userLogoUrl);
    });
  }, [userLogoUrl]);

  useEffect(() => {
    if (mode === 'poster') {
      drawPoster();
    }
  }, [mode, posterConfig, drawPoster]);

  const previewDims = getCanvasDimensions(posterConfig.aspectRatio, '720p', true);

  const handleGenerateCopy = async () => {
    if (!copyTopic.trim()) {
      setMessage({ type: 'error', text: 'Masukkan topik konten terlebih dahulu.' });
      return;
    }
    if (isOffline) {
      setMessage({ type: 'error', text: 'Mode Offline aktif. Matikan Mode Offline untuk menulis caption dengan AI.' });
      return;
    }
    const allowed = await consumeCommand('Buat Copywriting AI');
    if (!allowed) return;
    setCopyLoading(true);
    setMessage(null);
    try {
      const res = await postJson<{ data: CopyDraft }>('/api/ai/copy', {
        topic: copyTopic.trim(),
        platform: copyPlatform,
        tone: copyTone,
        format: copyFormat,
      });
      setCopyDraft(res.data);
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Gagal membuat teks AI.' });
    } finally {
      setCopyLoading(false);
    }
  };

  const handleGenerateVisualDirection = async () => {
    if (!visualPrompt.trim()) {
      setMessage({ type: 'error', text: 'Masukkan deskripsi poster atau thumbnail terlebih dahulu.' });
      return;
    }
    if (isOffline) {
      setMessage({ type: 'error', text: 'Mode Offline aktif. Anda tetap dapat menyunting teks dan desain poster secara manual.' });
      return;
    }
    const allowed = await consumeCommand('Arahan Poster AI');
    if (!allowed) return;
    setVisualLoading(true);
    setMessage(null);
    try {
      const res = await postJson<{
        data: Partial<VisualPosterConfig>;
      }>('/api/ai/visual', {
        prompt: visualPrompt.trim(),
        aspectRatio: posterConfig.aspectRatio,
        style: visualStyle,
      });
      setPosterConfig((prev) => ({
        ...prev,
        kicker: res.data.kicker ?? prev.kicker,
        headline: res.data.headline ?? prev.headline,
        subheadline: res.data.subheadline ?? prev.subheadline,
        footerNote: res.data.footerNote ?? prev.footerNote,
        bgColor: /^#[0-9a-fA-F]{6}$/.test(res.data.bgColor ?? '') ? String(res.data.bgColor) : prev.bgColor,
        accentColor: /^#[0-9a-fA-F]{6}$/.test(res.data.accentColor ?? '') ? String(res.data.accentColor) : prev.accentColor,
        textColor: /^#[0-9a-fA-F]{6}$/.test(res.data.textColor ?? '') ? String(res.data.textColor) : prev.textColor,
        backdropKey: (res.data.backdropKey as BackdropKey | 'none') ?? prev.backdropKey,
        layout:
          res.data.layout === 'center-minimal' || res.data.layout === 'split-frame'
            ? res.data.layout
            : 'bottom-editorial',
      }));
      setMessage({ type: 'info', text: 'Komposisi poster diperbarui dari arahan AI.' });
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Gagal membuat arahan visual AI.' });
    } finally {
      setVisualLoading(false);
    }
  };

  const handleDownloadPoster = async (quality: 'hd' | 'ultra' = 'hd') => {
    const allowed = await consumeCommand(quality === 'ultra' ? 'Unduh Poster 2K Grafis Tinggi' : 'Unduh Poster HD');
    if (!allowed) return;
    await preloadPosterAssets(posterConfig, userLogoUrl);
    const baseDims = getCanvasDimensions(posterConfig.aspectRatio, '1080p', false);
    const mult = quality === 'ultra' ? 2 : 1;
    const canvas = document.createElement('canvas');
    canvas.width = baseDims.width * mult;
    canvas.height = baseDims.height * mult;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderPosterFrame(ctx, posterConfig, userLogoUrl);
    canvas.toBlob((blob) => {
      if (blob) {
        const suffix = quality === 'ultra' ? '2k' : 'hd';
        downloadBlob(blob, `${slugifyFilename(posterConfig.headline, 'poster-hm')}-${suffix}.png`);
        setMessage({
          type: 'info',
          text: `Poster ${quality === 'ultra' ? '2K Grafis Tinggi' : 'HD'} ${canvas.width}×${canvas.height} PNG berhasil diunduh.`,
        });
      }
    }, 'image/png');
  };

  const handleCopyText = async () => {
    if (!copyDraft) return;
    const full = `${copyDraft.headline}\n\n${copyDraft.body}\n\n${copyDraft.cta}\n\n${copyDraft.hashtags.join(' ')}`.trim();
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setMessage({ type: 'error', text: 'Gagal menyalin ke papan klip.' });
    }
  };

  const aspectClass =
    posterConfig.aspectRatio === '9:16'
      ? 'max-h-[480px] w-auto aspect-[9/16]'
      : posterConfig.aspectRatio === '1:1'
        ? 'max-h-[460px] w-auto aspect-square'
        : 'w-full max-w-[640px] aspect-video';

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 p-5 lg:p-8">
      <div className="flex flex-col gap-4 border-b border-white/8 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[#f4f5f7]">Studio Konten</h1>
          <p className="mt-1 text-sm text-[#9ba1a6]">
            Rancang poster atau thumbnail HD siap unggah dan susun caption media sosial terarah dengan bantuan AI.
          </p>
        </div>

        <div className="flex rounded-md border border-white/10 bg-[#15181c] p-1 self-start sm:self-auto" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'poster'}
            onClick={() => {
              setMode('poster');
              setMessage(null);
            }}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'poster' ? 'bg-white/14 text-white' : 'text-[#9ba1a6] hover:text-white'
            }`}
          >
            Poster &amp; Gambar HD
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'copy'}
            onClick={() => {
              setMode('copy');
              setMessage(null);
            }}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'copy' ? 'bg-white/14 text-white' : 'text-[#9ba1a6] hover:text-white'
            }`}
          >
            Teks &amp; Caption AI
          </button>
        </div>
      </div>

      <ToolGuideBar
        title="Studio Konten & Gambar 2K"
        summary="Rancang poster edukasi HD/2K dan caption siap unggah"
        steps={[
          'Pilih tab Poster & Gambar HD untuk mendesain sampul materi, thumbnail video, atau flyer kegiatan.',
          'Ubah teks, warna aksen, rasio, dan latar foto — perubahan langsung tampil pada pratinjau kanvas.',
          'Klik Unduh PNG HD atau Unduh 2K Tinggi untuk kualitas cetak dan grafis tajam.',
        ]}
        outputs={['Poster PNG HD (1080p)', 'Poster PNG 2K (Grafis Tinggi)', 'Caption & Hook']}
      />

      {message && (
        <div
          role="status"
          className={`rounded-md border px-4 py-2.5 text-xs ${
            message.type === 'error'
              ? 'border-[#e5484d]/40 bg-[#e5484d]/10 text-[#ffb3b6]'
              : 'border-white/10 bg-[#15181c] text-[#f4f5f7]'
          }`}
        >
          {message.text}
        </div>
      )}

      {mode === 'poster' ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex min-h-[380px] flex-col items-center justify-center rounded-lg border border-white/8 bg-[#121418] p-6">
            <canvas
              ref={canvasRef}
              width={previewDims.width}
              height={previewDims.height}
              data-testid="poster-preview-canvas"
              className={`${aspectClass} rounded-md border border-white/10 bg-black shadow-2xl`}
            />
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleDownloadPoster('hd')}
                className="flex items-center gap-2 rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Unduh PNG HD
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadPoster('ultra')}
                className="flex items-center gap-1.5 rounded-md border border-[#e5484d]/50 bg-[#e5484d]/10 px-3.5 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-[#e5484d]/20 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-[#e5484d]" aria-hidden="true" />
                Unduh 2K Tinggi
              </button>
              <button
                type="button"
                onClick={() =>
                  onSendToSchedule({
                    title: posterConfig.headline,
                    platform: 'Instagram Reels',
                    caption: `${posterConfig.headline}\n${posterConfig.subheadline}`,
                  })
                }
                className="flex items-center gap-1.5 rounded-md border border-white/10 bg-[#1c2026] px-3.5 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 whitespace-nowrap"
              >
                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Jadwalkan
              </button>
            </div>
          </div>

          <div className="space-y-4 rounded-lg border border-white/8 bg-[#15181c] p-5">
            <div className="space-y-2 border-b border-white/8 pb-4">
              <label htmlFor="visual-prompt" className="block text-xs font-medium text-[#f4f5f7]">
                Arahan Desain Otomatis (AI)
              </label>
              <textarea
                id="visual-prompt"
                rows={2}
                value={visualPrompt}
                onChange={(e) => setVisualPrompt(e.target.value)}
                placeholder="Contoh: Poster pengumuman webinar fotografi produk UMKM, nuansa hangat dan profesional..."
                className="w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7] placeholder:text-[#787f85]"
              />
              <div className="flex gap-2">
                <select
                  aria-label="Gaya poster"
                  value={visualStyle}
                  onChange={(e) => setVisualStyle(e.target.value)}
                  className="rounded-md border border-white/10 bg-[#0e1013] px-2.5 py-2 text-xs text-[#f4f5f7]"
                >
                  <option value="Editorial">Editorial</option>
                  <option value="Minimalis">Minimalis</option>
                  <option value="Sinematik">Sinematik</option>
                  <option value="Monokrom">Monokrom</option>
                </select>
                <button
                  type="button"
                  disabled={visualLoading}
                  onClick={() => void handleGenerateVisualDirection()}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-white/12 bg-[#1c2026] px-3 py-2 text-xs font-medium text-white hover:bg-white/10 disabled:opacity-60"
                >
                  {visualLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                  Terapkan AI
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="poster-ratio" className="block text-xs text-[#9ba1a6]">Rasio</label>
                  <select
                    id="poster-ratio"
                    value={posterConfig.aspectRatio}
                    onChange={(e) =>
                      setPosterConfig((p) => ({ ...p, aspectRatio: e.target.value as AspectRatio }))
                    }
                    className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-2.5 py-2 text-xs text-[#f4f5f7]"
                  >
                    <option value="1:1">1:1 (Feed)</option>
                    <option value="9:16">9:16 (Story / Reels)</option>
                    <option value="16:9">16:9 (Thumbnail)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="poster-layout" className="block text-xs text-[#9ba1a6]">Tata Letak</label>
                  <select
                    id="poster-layout"
                    value={posterConfig.layout}
                    onChange={(e) =>
                      setPosterConfig((p) => ({
                        ...p,
                        layout: e.target.value as VisualPosterConfig['layout'],
                      }))
                    }
                    className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-2.5 py-2 text-xs text-[#f4f5f7]"
                  >
                    <option value="bottom-editorial">Editorial Bawah</option>
                    <option value="center-minimal">Minimalis Tengah</option>
                    <option value="split-frame">Bingkai Belah</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="poster-kicker" className="block text-xs text-[#9ba1a6]">Label Atas</label>
                <input
                  id="poster-kicker"
                  type="text"
                  value={posterConfig.kicker}
                  onChange={(e) => setPosterConfig((p) => ({ ...p, kicker: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
                />
              </div>

              <div>
                <label htmlFor="poster-headline" className="block text-xs text-[#9ba1a6]">Judul Utama</label>
                <input
                  id="poster-headline"
                  type="text"
                  value={posterConfig.headline}
                  onChange={(e) => setPosterConfig((p) => ({ ...p, headline: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
                />
              </div>

              <div>
                <label htmlFor="poster-sub" className="block text-xs text-[#9ba1a6]">Subjudul</label>
                <textarea
                  id="poster-sub"
                  rows={2}
                  value={posterConfig.subheadline}
                  onChange={(e) => setPosterConfig((p) => ({ ...p, subheadline: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="poster-backdrop" className="block text-xs text-[#9ba1a6]">Latar Foto</label>
                  <select
                    id="poster-backdrop"
                    value={posterConfig.backdropKey}
                    onChange={(e) =>
                      setPosterConfig((p) => ({ ...p, backdropKey: e.target.value as BackdropKey | 'none' }))
                    }
                    className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-2.5 py-2 text-xs text-[#f4f5f7]"
                  >
                    <option value="jakarta">Kota Senja</option>
                    <option value="documentary">Kopi Artisan</option>
                    <option value="anime">Kafe Anime</option>
                    <option value="isometric">Studio 3D</option>
                    <option value="noir">Jalan Noir</option>
                    <option value="none">Tanpa Foto (Grid)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="poster-accent" className="block text-xs text-[#9ba1a6]">Warna Aksen</label>
                  <div className="mt-1 flex items-center gap-2 rounded-md border border-white/10 bg-[#0e1013] px-2 py-1">
                    <input
                      id="poster-accent"
                      type="color"
                      value={posterConfig.accentColor}
                      onChange={(e) => setPosterConfig((p) => ({ ...p, accentColor: e.target.value }))}
                      className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <span className="font-mono text-xs text-[#9ba1a6]">{posterConfig.accentColor}</span>
                  </div>
                </div>
              </div>

              {userLogoUrl && (
                <label className="flex items-center gap-2 pt-1 text-xs text-[#f4f5f7]">
                  <input
                    type="checkbox"
                    checked={posterConfig.showLogo}
                    onChange={(e) => setPosterConfig((p) => ({ ...p, showLogo: e.target.checked }))}
                    className="h-4 w-4 accent-[#e5484d]"
                  />
                  Tampilkan logo merek saya
                </label>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
          <div className="space-y-4 rounded-lg border border-white/8 bg-[#15181c] p-5">
            <div>
              <label htmlFor="copy-topic" className="block text-xs font-medium text-[#f4f5f7]">
                Topik atau Poin Utama
              </label>
              <textarea
                id="copy-topic"
                rows={4}
                value={copyTopic}
                onChange={(e) => setCopyTopic(e.target.value)}
                placeholder="Contoh: Tips memilih pencahayaan murah di kamar untuk merekam video edukasi TikTok agar terlihat sinematik..."
                className="mt-1.5 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-sm text-[#f4f5f7] placeholder:text-[#787f85]"
              />
            </div>

            <div>
              <label htmlFor="copy-platform" className="block text-xs text-[#9ba1a6]">Platform</label>
              <select
                id="copy-platform"
                value={copyPlatform}
                onChange={(e) => setCopyPlatform(e.target.value as SocialPlatform)}
                className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="copy-format" className="block text-xs text-[#9ba1a6]">Format</label>
                <select
                  id="copy-format"
                  value={copyFormat}
                  onChange={(e) => setCopyFormat(e.target.value)}
                  className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-2.5 py-2 text-xs text-[#f4f5f7]"
                >
                  {FORMATS.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="copy-tone" className="block text-xs text-[#9ba1a6]">Nada Bahasa</label>
                <select
                  id="copy-tone"
                  value={copyTone}
                  onChange={(e) => setCopyTone(e.target.value)}
                  className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-2.5 py-2 text-xs text-[#f4f5f7]"
                >
                  {TONES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={copyLoading}
              onClick={() => void handleGenerateCopy()}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#e5484d] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#d1343c] disabled:opacity-60"
            >
              {copyLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              {copyLoading ? 'Menulis...' : 'Hasilkan Teks AI'}
            </button>
          </div>

          <div className="rounded-lg border border-white/8 bg-[#15181c] p-6">
            {!copyDraft ? (
              <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center">
                <p className="text-sm font-medium text-[#f4f5f7]">Belum ada draf teks</p>
                <p className="mt-1 max-w-sm text-xs text-[#9ba1a6]">
                  Isi topik di sisi kiri lalu tekan Hasilkan Teks AI untuk mendapatkan variasi hook, badan caption, CTA, dan hashtag.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
                  <h2 className="text-base font-semibold text-[#f4f5f7]">{copyDraft.headline}</h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyText()}
                      className="flex items-center gap-1.5 rounded-md border border-white/10 bg-[#1c2026] px-3 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-white/10"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-[#30a46c]" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? 'Tersalin' : 'Salin Semua'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSendToSchedule({
                          title: copyDraft.headline,
                          platform: copyPlatform,
                          caption: `${copyDraft.body}\n\n${copyDraft.cta}\n\n${copyDraft.hashtags.join(' ')}`,
                        })
                      }
                      className="flex items-center gap-1.5 rounded-md bg-[#e5484d] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#d1343c]"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Jadwalkan
                    </button>
                  </div>
                </div>

                {copyDraft.hooks.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-[#9ba1a6]">Pilihan Hook Pembuka</p>
                    <ul className="mt-2 space-y-1.5 text-sm text-[#f4f5f7]">
                      {copyDraft.hooks.map((hook, i) => (
                        <li key={i} className="font-serif italic">
                          {i + 1}. “{hook}”
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div>
                  <label htmlFor="copy-body-edit" className="block text-xs font-medium text-[#9ba1a6]">
                    Naskah Utama
                  </label>
                  <textarea
                    id="copy-body-edit"
                    rows={7}
                    value={copyDraft.body}
                    onChange={(e) => setCopyDraft((d) => (d ? { ...d, body: e.target.value } : d))}
                    className="mt-1.5 w-full rounded-md border border-white/10 bg-[#0e1013] p-3 text-sm leading-relaxed text-[#f4f5f7]"
                  />
                </div>

                <div className="space-y-1 border-t border-white/8 pt-3 text-xs">
                  <p className="text-[#f4f5f7]">
                    <span className="text-[#9ba1a6]">Ajakan aksi: </span>
                    {copyDraft.cta}
                  </p>
                  <p className="text-[#9ba1a6]">{copyDraft.hashtags.join(' ')}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
