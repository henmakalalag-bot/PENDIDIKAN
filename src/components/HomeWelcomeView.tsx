import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookMarked,
  BookOpenText,
  Box,
  Download,
  Film,
  Gamepad2,
  Globe2,
  GraduationCap,
  Image as ImageIcon,
  Library,
  Music2,
  Pause,
  Play,
  ShoppingBag,
  TrendingUp,
  Tv,
  Upload,
  Volume2,
} from 'lucide-react';
import { useMusic } from '../contexts/MusicContext';
import type { WorkspaceTab } from '../types/studio';
import { formatSavedClock } from '../utils/backupUtils';
import { getMoodPreset, MUSIC_MOOD_PRESETS, type MusicMoodId } from '../utils/musicEngine';

interface HomeWelcomeViewProps {
  onNavigate: (tab: WorkspaceTab) => void;
  lastSavedAt: string | null;
  projectTitle: string;
  academicTitle: string;
  sceneCount: number;
  citationCount: number;
  onDownloadBackup: () => void;
  onImportBackup: (file: File) => void;
  backupFeedback: { type: 'info' | 'error'; text: string } | null;
}

const HERO_IMG = '/src/assets/images/hero_edu_media_1798523852157.jpg';
const OFFICE_IMG = '/src/assets/images/guide_office_studio_1798523850776.jpg';
const CAD_IMG = '/src/assets/images/guide_cad_architecture_1798523852770.jpg';

const STUDIO_MODULES: Array<{
  tab: WorkspaceTab;
  index: string;
  title: string;
  subtitle: string;
  output: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    tab: 'video',
    index: '01',
    title: 'Studio Video AI',
    subtitle: 'Ubah ide teks menjadi video animasi sinematik minimal 1,5 menit dengan subtitle otomatis & musik latar.',
    output: 'WebM Full HD · PNG · SRT',
    icon: Film,
  },
  {
    tab: 'content',
    index: '02',
    title: 'Poster & Gambar 2K',
    subtitle: 'Desain poster edukasi, thumbnail kelas, serta caption media sosial dengan kualitas grafis tinggi.',
    output: 'PNG HD & 2K',
    icon: ImageIcon,
  },
  {
    tab: 'academic',
    index: '03',
    title: 'Skripsi & Jurnal',
    subtitle: 'Susun Bab I–V atau format jurnal ilmiah lengkap dengan matriks penelitian terdahulu dan sitasi rapi.',
    output: 'DOCX · MD',
    icon: BookOpenText,
  },
  {
    tab: 'integrations',
    index: '04',
    title: 'Office & AutoCAD 3D',
    subtitle: 'Ekspor ke Word, PowerPoint, Excel serta tinjau dan unduh model 3D langsung ke format AutoCAD.',
    output: 'DOCX · PPTX · XLSX · DXF · OBJ · STL',
    icon: Box,
  },
  {
    tab: 'trends',
    index: '05',
    title: 'Tren & Ide Edukasi',
    subtitle: 'Temukan topik pembelajaran dan media yang sedang ramai dibahas untuk bahan video berikutnya.',
    output: 'Skrip & Hook Siap Pakai',
    icon: TrendingUp,
  },
  {
    tab: 'analytics',
    index: '06',
    title: 'Analitik & Jadwal',
    subtitle: 'Pantau tayangan, interaksi, dan susun jadwal unggah pintar untuk TikTok, Reels, atau YouTube.',
    output: 'Grafik · XLSX',
    icon: BarChart3,
  },
  {
    tab: 'music',
    index: '07',
    title: 'Studio Musik & Lagu AI',
    subtitle: 'Putar musik santai edukasi, buat lirik & lagu AI, ekspor audio stereo WAV, dan buka YouTube Music.',
    output: 'WAV 44.1kHz · TXT · Link',
    icon: Music2,
  },
  {
    tab: 'ai-hub',
    index: '08',
    title: 'Ekosistem AI Global',
    subtitle: 'Terhubung dengan Gemini bawaan plus jembatan prompt cepat ke 26 platform AI dunia di semua perangkat.',
    output: 'Multi-Device · Salin Prompt',
    icon: Globe2,
  },
  {
    tab: 'learning',
    index: '09',
    title: 'Teman Belajar & Pedoman',
    subtitle: 'Tanya pelajaran dengan rujukan web langsung, pedoman aktivitas, flashcard, Pomodoro & 20 pustaka dunia.',
    output: 'Catatan · Checklist .TXT',
    icon: GraduationCap,
  },
  {
    tab: 'journals',
    index: '10',
    title: 'Perpustakaan Jurnal PDF',
    subtitle: 'Cari & unduh PDF jurnal Teknik, Kesehatan, Pendidikan, Komputer, Hukum & unggah PDF lokal ke skripsi.',
    output: 'PDF · Sitasi Otomatis',
    icon: Library,
  },
  {
    tab: 'books',
    index: '11',
    title: 'Studio Penulisan Buku',
    subtitle: 'Susun kerangka dan tulis bab buku pelajaran, modul, non-fiksi, atau fiksi siap cetak ke Word.',
    output: 'DOCX · Markdown',
    icon: BookMarked,
  },
  {
    tab: 'games',
    index: '12',
    title: 'Game Edukasi & TV',
    subtitle: 'Asah otak lewat Kuis Cerdas, Memori Konsep, Hitung Cepat offline & akses siaran TV edukasi resmi.',
    output: 'Offline Games · 14 TV',
    icon: Gamepad2,
  },
];

const HOME_QUICK_MOODS: MusicMoodId[] = [
  'santai-edukasi',
  'kreatif-dinamis',
  'fokus-belajar',
  'inspirasi-pagi',
];

export const HomeWelcomeView: React.FC<HomeWelcomeViewProps> = ({
  onNavigate,
  lastSavedAt,
  projectTitle,
  academicTitle,
  sceneCount,
  citationCount,
  onDownloadBackup,
  onImportBackup,
  backupFeedback,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [motionPlaying, setMotionPlaying] = useState(true);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const { isPlaying: musicPlaying, mood: musicMood, volume: musicVolume, togglePlay, setMood, setVolume } = useMusic();
  const activeMoodPreset = getMoodPreset(musicMood);

  // Living Media, Pendidikan & Edukasi motion-graphics overlay canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const startMs = performance.now();

    const draw = (tSec: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.round(rect.width * dpr));
      const h = Math.max(220, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      ctx.clearRect(0, 0, w, h);

      // Subtle architectural blueprint grid drifting gently
      ctx.save();
      const gridStep = Math.round(52 * dpr);
      const ox = ((tSec * 14 * dpr) % gridStep);
      const oy = ((tSec * 8 * dpr) % gridStep);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.lineWidth = Math.max(1, dpr * 0.75);
      for (let x = -gridStep; x < w + gridStep; x += gridStep) {
        ctx.beginPath();
        ctx.moveTo(x + ox, 0);
        ctx.lineTo(x + ox, h);
        ctx.stroke();
      }
      for (let y = -gridStep; y < h + gridStep; y += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, y + oy);
        ctx.lineTo(w, y + oy);
        ctx.stroke();
      }

      // Orbiting geometric rings (Media & Pendidikan focal motif)
      const cx = w * 0.78;
      const cy = h * 0.48;
      const baseR = Math.min(w, h) * 0.31;

      ctx.strokeStyle = 'rgba(229, 72, 77, 0.35)';
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR, tSec * 0.32, tSec * 0.32 + Math.PI * 1.25);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(244, 245, 247, 0.2)';
      ctx.lineWidth = 1.2 * dpr;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 0.74, -tSec * 0.44, -tSec * 0.44 + Math.PI * 1.4);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(245, 166, 35, 0.24)';
      ctx.lineWidth = 1 * dpr;
      ctx.setLineDash([6 * dpr, 8 * dpr]);
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.18, tSec * 0.14, tSec * 0.14 + Math.PI * 1.85);
      ctx.stroke();
      ctx.setLineDash([]);

      // Orbiting nodes representing Media, Edukasi, Riset, CAD 3D
      const nodes = ['Media', 'Edukasi', 'Office', 'CAD 3D'];
      ctx.font = `600 ${Math.round(10.5 * dpr)}px "JetBrains Mono", monospace`;
      ctx.textBaseline = 'middle';
      nodes.forEach((label, idx) => {
        const angle = tSec * 0.24 + (idx * Math.PI * 2) / nodes.length;
        const r = idx % 2 === 0 ? baseR : baseR * 0.74;
        const nx = cx + Math.cos(angle) * r;
        const ny = cy + Math.sin(angle) * r;

        ctx.fillStyle = idx === 0 ? '#e5484d' : idx === 2 ? '#f5a623' : '#f4f5f7';
        ctx.beginPath();
        ctx.arc(nx, ny, 3.8 * dpr, 0, Math.PI * 2);
        ctx.fill();

        if (w >= 640 * dpr) {
          ctx.fillStyle = 'rgba(244, 245, 247, 0.85)';
          ctx.fillText(label, nx + 9 * dpr, ny);
        }
      });

      // Moving cinematic frame bracket on the right
      const frameW = baseR * 1.08;
      const frameH = frameW * 0.62;
      const fy = cy + Math.sin(tSec * 0.55) * 6 * dpr;
      const fx = cx - frameW / 2;
      const br = 14 * dpr;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.lineWidth = 1.6 * dpr;
      const corners: Array<[number, number, number, number]> = [
        [fx, fy - frameH / 2, 1, 1],
        [fx + frameW, fy - frameH / 2, -1, 1],
        [fx, fy + frameH / 2, 1, -1],
        [fx + frameW, fy + frameH / 2, -1, -1],
      ];
      corners.forEach(([px, py, dx, dy]) => {
        ctx.beginPath();
        ctx.moveTo(px + dx * br, py);
        ctx.lineTo(px, py);
        ctx.lineTo(px, py + dy * br);
        ctx.stroke();
      });

      // Animated audio / timeline equalizer strip tucked cleanly on lower-right edge
      const barCount = 28;
      const barW = Math.max(2 * dpr, (w * 0.24) / barCount - 3 * dpr);
      const barStartX = w - w * 0.26 - 24 * dpr;
      const barBaseY = h - 10 * dpr;
      for (let i = 0; i < barCount; i++) {
        const wave =
          Math.abs(Math.sin(tSec * 2.1 + i * 0.38)) * 0.6 +
          Math.abs(Math.cos(tSec * 1.15 - i * 0.22)) * 0.4;
        const bh = (3 + wave * 16) * dpr;
        ctx.fillStyle = i % 7 === 0 ? 'rgba(229, 72, 77, 0.45)' : 'rgba(244, 245, 247, 0.16)';
        ctx.fillRect(barStartX + i * (barW + 3 * dpr), barBaseY - bh, barW, bh);
      }

      // Soft warm dust motes rising across the stage
      for (let i = 0; i < 16; i++) {
        const px = ((i * 173 + tSec * (12 + (i % 4) * 4) * dpr) % (w + 40)) - 20;
        const py =
          (((i * 137 - tSec * (8 + (i % 3) * 3) * dpr) % (h + 40)) + (h + 40)) % (h + 40) - 20;
        const pr = (1.2 + (i % 3) * 0.9) * dpr;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 206, 138, 0.38)' : 'rgba(255, 255, 255, 0.22)';
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm diagonal light sweep
      const sweepPos = ((tSec * 0.16) % 1.8) - 0.4;
      const sweepGrad = ctx.createLinearGradient(
        w * (sweepPos - 0.2),
        0,
        w * (sweepPos + 0.2),
        h,
      );
      sweepGrad.addColorStop(0, 'rgba(255, 210, 145, 0)');
      sweepGrad.addColorStop(0.5, 'rgba(255, 210, 145, 0.08)');
      sweepGrad.addColorStop(1, 'rgba(255, 210, 145, 0)');
      ctx.fillStyle = sweepGrad;
      ctx.fillRect(0, 0, w, h);

      ctx.restore();
    };

    const tick = () => {
      const elapsed = (performance.now() - startMs) / 1000;
      draw(elapsed);
      if (motionPlaying && !prefersReduced) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    draw(motionPlaying && !prefersReduced ? 0 : 1.4);
    if (motionPlaying && !prefersReduced) {
      rafId = window.requestAnimationFrame(tick);
    }

    const handleResize = () => draw((performance.now() - startMs) / 1000);
    window.addEventListener('resize', handleResize);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [motionPlaying]);

  return (
    <div className="mx-auto max-w-[1320px] space-y-10 p-5 lg:p-8">
      {/* Hero Motion-Graphic Showcase */}
      <section className="relative overflow-hidden rounded-xl border border-white/10 bg-[#12151a]">
        <div className="relative min-h-[420px] lg:min-h-[460px]">
          {!heroImgFailed ? (
            <img
              src={HERO_IMG}
              alt="Studio produksi video media dan pendidikan modern dengan kamera sinema dan rak buku"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover object-center opacity-55 transition-transform duration-1000"
              style={{ transform: motionPlaying ? 'scale(1.04)' : 'scale(1)' }}
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#171b22] via-[#12151a] to-[#261618]" />
          )}

          {/* Measured high-contrast scrim */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0e1013]/95 via-[#0e1013]/80 to-[#0e1013]/38" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0e1013]/90 via-transparent to-[#0e1013]/30" />

          {/* Living motion-graphics canvas */}
          <canvas
            ref={canvasRef}
            data-testid="home-motion-canvas"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          />

          {/* Foreground greeting & focal action */}
          <div className="relative z-10 flex min-h-[420px] flex-col justify-between p-7 sm:p-10 lg:min-h-[460px] lg:p-12">
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs font-medium tracking-wide text-[#ffd28a]">
                Media · Pendidikan · Edukasi · Karya Ilmiah · Desain 3D
              </p>
              <button
                type="button"
                onClick={() => setMotionPlaying((p) => !p)}
                className="flex h-8 items-center gap-1.5 rounded-md border border-white/15 bg-[#0e1013]/75 px-3 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                {motionPlaying ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{motionPlaying ? 'Jeda Animasi' : 'Putar Animasi'}</span>
              </button>
            </div>

            <div className="my-8 max-w-2xl space-y-4">
              <h1
                data-testid="welcome-greeting"
                className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl"
                style={{ textWrap: 'balance' }}
              >
                DEGA NION DON
              </h1>
              <p className="font-serif text-lg italic text-[#e2e5ea] sm:text-xl">
                Selamat datang di HM Creatife Studio — ruang berkarya terpadu untuk media pembelajaran, video sinematik, riset ilmiah, Microsoft Office, dan AutoCAD 3D.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('i2v')}
                  className="flex items-center gap-2 rounded-md bg-[#e5484d] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#d1343c] whitespace-nowrap"
                >
                  <Film className="h-4 w-4" aria-hidden="true" />
                  Foto ke Video AI
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('video')}
                  className="flex items-center gap-2 rounded-md border border-white/20 bg-[#15181c]/85 px-4 py-2.5 text-sm font-medium text-[#f4f5f7] transition-colors hover:bg-white/10 whitespace-nowrap"
                >
                  Studio Video 1,5 Menit
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('learning')}
                  className="flex items-center gap-2 rounded-md border border-white/20 bg-[#15181c]/85 px-4 py-2.5 text-sm font-medium text-[#ffd28a] transition-colors hover:bg-white/10 whitespace-nowrap"
                >
                  <GraduationCap className="h-4 w-4" aria-hidden="true" />
                  Teman Belajar
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('tv')}
                  className="flex items-center gap-2 rounded-md border border-white/20 bg-[#15181c]/85 px-4 py-2.5 text-sm font-medium text-[#f4f5f7] transition-colors hover:bg-white/10 whitespace-nowrap"
                >
                  <Tv className="h-4 w-4" aria-hidden="true" />
                  TV &amp; Jurnal
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('daily')}
                  className="flex items-center gap-2 rounded-md border border-white/20 bg-[#15181c]/85 px-4 py-2.5 text-sm font-medium text-[#f4f5f7] transition-colors hover:bg-white/10 whitespace-nowrap"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  Belanja &amp; Harian
                </button>
              </div>
            </div>

            {/* Suara Musik Beranda Bar */}
            <div
              data-testid="home-music-bar"
              className="mt-4 flex flex-col gap-3 rounded-lg border border-white/12 bg-[#0e1013]/82 p-3 backdrop-blur-sm lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  data-testid="home-music-toggle"
                  onClick={togglePlay}
                  className={`flex h-9 items-center gap-2 rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    musicPlaying
                      ? 'bg-[#e5484d] text-white hover:bg-[#d1343c]'
                      : 'bg-white/12 text-white hover:bg-white/20'
                  }`}
                >
                  {musicPlaying ? (
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{musicPlaying ? 'Jeda Musik' : 'Putar Musik'}</span>
                </button>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#f4f5f7]">
                    <Music2 className="h-3.5 w-3.5 shrink-0 text-[#ffd28a]" aria-hidden="true" />
                    <span className="truncate">{activeMoodPreset.name}</span>
                  </div>
                  <p className="truncate text-[11px] text-[#9ba1a6]">{activeMoodPreset.tagline}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {HOME_QUICK_MOODS.map((moodId) => {
                    const preset = MUSIC_MOOD_PRESETS.find((m) => m.id === moodId);
                    if (!preset) return null;
                    const active = musicMood === moodId;
                    return (
                      <button
                        key={moodId}
                        type="button"
                        onClick={() => setMood(moodId)}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'border-[#e5484d]/60 bg-[#e5484d]/20 text-white'
                            : 'border-white/10 bg-white/5 text-[#c7cdd4] hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {preset.name}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 pl-1">
                  <Volume2 className="h-3.5 w-3.5 text-[#9ba1a6]" aria-hidden="true" />
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={musicVolume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    aria-label="Volume musik beranda"
                    className="h-1.5 w-16 cursor-pointer accent-[#e5484d]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('music')}
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-[#ffd28a] hover:bg-white/10 whitespace-nowrap"
                >
                  Studio Musik
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-4 text-xs text-[#c7cdd4] tabular-nums">
              <span>Proyek aktif: <strong className="font-medium text-white">{projectTitle}</strong> ({sceneCount} adegan)</span>
              <span aria-hidden="true" className="hidden text-white/25 sm:inline">·</span>
              <span>Naskah: <strong className="font-medium text-white">{citationCount} referensi</strong></span>
              <span aria-hidden="true" className="hidden text-white/25 sm:inline">·</span>
              <span data-testid="home-autosave-status">
                Tersimpan otomatis · {formatSavedClock(lastSavedAt)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Auto-Save & Download Center */}
      <section className="flex flex-col gap-4 rounded-lg border border-white/10 bg-[#15181c] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[#f4f5f7]">Penyimpanan Otomatis &amp; Cadangan Proyek</h2>
          <p className="mt-1 text-xs leading-relaxed text-[#9ba1a6]">
            Setiap perubahan di video, poster, skripsi, jadwal, maupun CAD 3D otomatis tersimpan di perangkat Anda. Unduh berkas cadangan kapan saja agar karya mudah dipindahkan.
          </p>
          {backupFeedback && (
            <p
              role="status"
              className={`mt-2 text-xs ${
                backupFeedback.type === 'error' ? 'text-[#ff8a8e]' : 'text-[#8ee3b7]'
              }`}
            >
              {backupFeedback.text}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportBackup(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#1c2026] px-3.5 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Pulihkan Proyek
          </button>
          <button
            type="button"
            onClick={onDownloadBackup}
            className="flex items-center gap-1.5 rounded-md bg-white/12 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Unduh Cadangan (.json)
          </button>
        </div>
      </section>

      {/* Feature Showcase: Microsoft Office & AutoCAD 3D */}
      <section className="grid gap-6 md:grid-cols-2">
        <article className="flex flex-col overflow-hidden rounded-lg border border-white/10 bg-[#15181c]">
          <div className="aspect-[4/3] max-h-56 w-full overflow-hidden bg-[#0e1013]">
            <img
              src={OFFICE_IMG}
              alt="Meja kerja akademik modern dengan presentasi slide digital dan buku naskah skripsi"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-1 flex-col justify-between gap-4 p-5">
            <div>
              <p className="text-xs text-[#9ba1a6]">Konektivitas Microsoft Office</p>
              <h2 className="mt-1 text-lg font-semibold text-[#f4f5f7]">
                Word, PowerPoint &amp; Excel Langsung Siap Pakai
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9ba1a6]">
                Konversi naskah <strong className="text-[#d4d8dd]">{academicTitle.slice(0, 46)}{academicTitle.length > 46 ? '…' : ''}</strong> ke berkas Word (.docx), ubah storyboard menjadi slide PowerPoint (.pptx), dan ekspor data analitik/jadwal ke Excel (.xlsx).
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('integrations')}
              className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-[#e5484d] hover:text-[#ff787c] whitespace-nowrap"
            >
              Buka Ekspor Office
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>

        <article className="flex flex-col overflow-hidden rounded-lg border border-white/10 bg-[#15181c]">
          <div className="aspect-[4/3] max-h-56 w-full overflow-hidden bg-[#0e1013]">
            <img
              src={CAD_IMG}
              alt="Model arsitektur paviliun 3D presisi di atas papan gambar teknik gelap"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-1 flex-col justify-between gap-4 p-5">
            <div>
              <p className="text-xs text-[#9ba1a6]">Konektivitas AutoCAD 3D</p>
              <h2 className="mt-1 text-lg font-semibold text-[#f4f5f7]">
                Pratinjau 3D Interaktif &amp; Ekspor .DXF / .OBJ / .STL
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9ba1a6]">
                Pelajari struktur bangunan, kamera produksi, roda gigi, dan jembatan rangka dalam ruang 3D nyata. Unduh langsung ke format AutoCAD (.dxf), OBJ, STL, atau unggah berkas .obj Anda sendiri.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('integrations')}
              className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-[#e5484d] hover:text-[#ff787c] whitespace-nowrap"
            >
              Buka Ruang AutoCAD 3D
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>
      </section>

      {/* Peta Belajar & Arah Semua Tools */}
      <section className="space-y-4">
        <div className="border-b border-white/8 pb-3">
          <h2 className="text-lg font-semibold text-[#f4f5f7]">Peta Penggunaan Semua Alat</h2>
          <p className="mt-1 text-xs text-[#9ba1a6]">
            Pilih ruang kerja di bawah sesuai kebutuhan Anda. Setiap alat dilengkapi panduan langkah mudah dan hasil unduhan siap pakai.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STUDIO_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.tab}
                type="button"
                onClick={() => onNavigate(mod.tab)}
                className="group flex flex-col justify-between rounded-lg border border-white/8 bg-[#15181c] p-5 text-left transition-colors hover:border-white/20 hover:bg-[#191d23]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-[#e5484d] tabular-nums">{mod.index}.</span>
                    <Icon className="h-4 w-4 text-[#787f85] transition-colors group-hover:text-[#f4f5f7]" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-[#f4f5f7]">{mod.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#9ba1a6]">{mod.subtitle}</p>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/8 pt-3 text-[11px] text-[#787f85]">
                  <span className="truncate">{mod.output}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#9ba1a6] transition-transform group-hover:translate-x-0.5 group-hover:text-white" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
