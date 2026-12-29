import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Loader2,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { ANIMATION_STYLES, BACKDROP_IMAGES, MUSIC_TRACKS } from '../data/seedData';
import type {
  AspectRatio,
  BackdropKey,
  CameraMotion,
  MotionIntensity,
  MusicMood,
  OverlayCorner,
  SceneTransition,
  SocialPlatform,
  SubtitleStyle,
  VideoProject,
  VideoScene,
} from '../types/studio';
import { useAccess } from '../contexts/AccessContext';
import { postJson } from '../utils/api';
import { audioEngine } from '../utils/audioEngine';
import { getCanvasDimensions, renderVideoFrame } from '../utils/canvasRenderer';
import {
  DURATION_PRESETS,
  MIN_VIDEO_DURATION_SEC,
  NATURAL_CAMERA_SEQUENCE,
  autoBalanceScenes,
  buildSubtitlesFromScenes,
  ensureMinimumDuration,
  exportSubtitlesToSrt,
  formatDurationLabel,
  formatTimecode,
  getSceneAtTime,
  getTotalDuration,
} from '../utils/studioLogic';
import { downloadTextFile, slugifyFilename } from '../utils/videoExporter';
import { ExportShareModal } from './ExportShareModal';
import { ToolGuideBar } from './ToolGuideBar';

interface VideoStudioViewProps {
  project: VideoProject;
  setProject: React.Dispatch<React.SetStateAction<VideoProject>>;
  isOffline: boolean;
  exportModalOpen: boolean;
  setExportModalOpen: (open: boolean) => void;
  onSendToSchedule: (payload: { title: string; platform: SocialPlatform; caption: string }) => void;
}

type InspectorTab = 'adegan' | 'subtitle' | 'musik' | 'merek';

const BACKDROP_OPTIONS: { key: BackdropKey; label: string }[] = [
  { key: 'jakarta', label: 'Kota Senja' },
  { key: 'documentary', label: 'Kopi Artisan' },
  { key: 'anime', label: 'Kafe Anime' },
  { key: 'isometric', label: 'Studio 3D' },
  { key: 'noir', label: 'Jalan Noir' },
  { key: 'editorial', label: 'Grid Editorial' },
];

const CORNER_OPTIONS: { value: OverlayCorner; label: string }[] = [
  { value: 'top-left', label: 'Kiri Atas' },
  { value: 'top-right', label: 'Kanan Atas' },
  { value: 'bottom-left', label: 'Kiri Bawah' },
  { value: 'bottom-right', label: 'Kanan Bawah' },
];

export const VideoStudioView: React.FC<VideoStudioViewProps> = ({
  project,
  setProject,
  isOffline,
  exportModalOpen,
  setExportModalOpen,
  onSendToSchedule,
}) => {
  const { consumeCommand } = useAccess();
  const [selectedSceneId, setSelectedSceneId] = useState<string>(project.scenes[0]?.id ?? '');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('adegan');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [previewingTrack, setPreviewingTrack] = useState<MusicMood | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [targetDuration, setTargetDuration] = useState<number>(MIN_VIDEO_DURATION_SEC);
  const [generating, setGenerating] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const projectRef = useRef(project);
  projectRef.current = project;
  const playTimeRef = useRef(currentTime);
  const lastFrameRef = useRef<number | null>(null);
  const lastUiSyncRef = useRef<number>(0);

  const totalDuration = useMemo(() => getTotalDuration(project.scenes), [project.scenes]);
  const selectedScene = useMemo(
    () => project.scenes.find((s) => s.id === selectedSceneId) ?? project.scenes[0] ?? null,
    [project.scenes, selectedSceneId],
  );
  const dims = useMemo(
    () => getCanvasDimensions(project.aspectRatio, project.resolution, true),
    [project.aspectRatio, project.resolution],
  );

  useEffect(() => {
    if (project.scenes.length > 0 && !project.scenes.some((s) => s.id === selectedSceneId)) {
      setSelectedSceneId(project.scenes[0].id);
    }
  }, [project.scenes, selectedSceneId]);

  const drawAt = useCallback((timeSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderVideoFrame(ctx, projectRef.current, timeSec, () => {
      const c = canvasRef.current?.getContext('2d');
      if (c) renderVideoFrame(c, projectRef.current, playTimeRef.current);
    });
  }, []);

  useEffect(() => {
    playTimeRef.current = currentTime;
    drawAt(currentTime);
  }, [currentTime, project, dims.width, dims.height, drawAt]);

  useEffect(() => {
    if (!isPlaying) {
      lastFrameRef.current = null;
      if (!previewingTrack) audioEngine.stop();
      return;
    }

    if (!isMuted && project.musicMood !== 'none') {
      audioEngine.start(project.musicMood, project.musicVolume);
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dt = Math.min(0.1, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      const maxDur = getTotalDuration(projectRef.current.scenes);
      const next = playTimeRef.current + dt;
      if (maxDur <= 0 || next >= maxDur) {
        playTimeRef.current = 0;
        drawAt(0);
        setCurrentTime(0);
        setIsPlaying(false);
        audioEngine.stop();
        return;
      }

      playTimeRef.current = next;
      drawAt(next);

      if (now - lastUiSyncRef.current > 80) {
        lastUiSyncRef.current = now;
        setCurrentTime(next);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      audioEngine.stop();
    };
  }, [isPlaying, isMuted, project.musicMood, project.musicVolume, previewingTrack, drawAt]);

  useEffect(() => {
    audioEngine.setVolume(isMuted ? 0 : project.musicVolume);
  }, [isMuted, project.musicVolume]);

  useEffect(() => () => audioEngine.stop(), []);

  const updateProject = (patch: Partial<VideoProject>) => {
    setProject((prev) => ({ ...prev, ...patch, updatedAt: new Date().toISOString() }));
  };

  const updateScene = (sceneId: string, patch: Partial<VideoScene>, resyncSubs = false) => {
    setProject((prev) => {
      const nextScenes = prev.scenes.map((s) => (s.id === sceneId ? { ...s, ...patch } : s));
      return {
        ...prev,
        scenes: nextScenes,
        subtitles: resyncSubs ? buildSubtitlesFromScenes(nextScenes) : prev.subtitles,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleAddScene = () => {
    const style = ANIMATION_STYLES.find((s) => s.id === project.styleId) ?? ANIMATION_STYLES[0];
    const nextIdx = project.scenes.length + 1;
    const newScene: VideoScene = {
      id: `scene-${Date.now()}`,
      label: `Adegan ${nextIdx}`,
      narration: 'Tambahkan narasi alami yang menguatkan alur cerita utama videomu.',
      visualPrompt: `Komposisi visual bergerak bergaya ${style.name}.`,
      durationSec: 9.0,
      cameraMotion: NATURAL_CAMERA_SEQUENCE[(nextIdx - 1) % NATURAL_CAMERA_SEQUENCE.length],
      transition: nextIdx % 2 === 0 ? 'dissolve' : 'fade',
      backdropKey: style.backdropKey,
    };
    const nextScenes = [...project.scenes, newScene];
    updateProject({ scenes: nextScenes, subtitles: buildSubtitlesFromScenes(nextScenes) });
    setSelectedSceneId(newScene.id);
    setFeedback({ type: 'info', text: `Adegan ${nextIdx} (9,0 dtk) ditambahkan ke timeline.` });
  };

  const handleDeleteScene = (sceneId: string) => {
    if (project.scenes.length <= 1) {
      setFeedback({ type: 'error', text: 'Minimal harus tersisa satu adegan di timeline.' });
      return;
    }
    const nextScenes = project.scenes.filter((s) => s.id !== sceneId);
    updateProject({ scenes: nextScenes, subtitles: buildSubtitlesFromScenes(nextScenes) });
    setCurrentTime(0);
  };

  const handleMoveScene = (sceneId: string, direction: -1 | 1) => {
    const idx = project.scenes.findIndex((s) => s.id === sceneId);
    const target = idx + direction;
    if (idx < 0 || target < 0 || target >= project.scenes.length) return;
    const nextScenes = [...project.scenes];
    const [item] = nextScenes.splice(idx, 1);
    nextScenes.splice(target, 0, item);
    updateProject({ scenes: nextScenes, subtitles: buildSubtitlesFromScenes(nextScenes) });
  };

  const handleAutoEdit = async () => {
    const allowed = await consumeCommand('Edit Otomatis');
    if (!allowed) return;
    const balanced = autoBalanceScenes(project.scenes, undefined, true);
    const subs = buildSubtitlesFromScenes(balanced);
    const newTotal = getTotalDuration(balanced);
    updateProject({ scenes: balanced, subtitles: subs });
    setCurrentTime(0);
    setFeedback({
      type: 'info',
      text: `Edit otomatis selesai: ${balanced.length} adegan (${formatDurationLabel(newTotal)}), gerak kamera alami, transisi, dan ${subs.length} baris subtitle diselaraskan.`,
    });
  };

  const handleEnforceMinDuration = () => {
    const extended = ensureMinimumDuration(project.scenes, MIN_VIDEO_DURATION_SEC);
    const subs = buildSubtitlesFromScenes(extended);
    updateProject({ scenes: extended, subtitles: subs });
    setFeedback({
      type: 'info',
      text: `Durasi video digenapkan menjadi ${formatDurationLabel(getTotalDuration(extended))} sesuai standar minimal 1,5 menit.`,
    });
  };

  const handleGenerateOfflineTemplate = async () => {
    const trimmed = project.prompt.trim();
    if (!trimmed) {
      setFeedback({ type: 'error', text: 'Masukkan ide atau deskripsi video terlebih dahulu.' });
      return;
    }
    const allowed = await consumeCommand('Susun Template Offline');
    if (!allowed) return;
    const style = ANIMATION_STYLES.find((s) => s.id === project.styleId) ?? ANIMATION_STYLES[0];
    const shortTopic = trimmed.split(/[.!?]/)[0].slice(0, 68);
    const baseId = Date.now();
    const backdrops: BackdropKey[] = [
      style.backdropKey,
      'documentary',
      'anime',
      'isometric',
      'noir',
      'jakarta',
      'editorial',
      style.backdropKey,
    ];
    const rawScenes: VideoScene[] = [
      {
        id: `scene-${baseId}-1`,
        label: 'Adegan 1 · Hook',
        narration: `Pernah penasaran bagaimana ${shortTopic.toLowerCase()} bisa terasa hidup? Simak kisahnya sampai akhir.`,
        visualPrompt: trimmed,
        durationSec: 9,
        cameraMotion: 'ken-burns',
        transition: 'fade',
        backdropKey: backdrops[0],
      },
      {
        id: `scene-${baseId}-2`,
        label: 'Adegan 2 · Latar',
        narration: 'Semua berawal dari pengamatan kecil sehari-hari yang sering kita lewatkan begitu saja.',
        visualPrompt: `Atmosfer pembuka untuk ${shortTopic}`,
        durationSec: 12,
        cameraMotion: 'handheld-natural',
        transition: 'dissolve',
        backdropKey: backdrops[1],
      },
      {
        id: `scene-${baseId}-3`,
        label: 'Adegan 3 · Konflik',
        narration: 'Visual yang terlalu diam membuat cerita terasa kaku dan cepat kehilangan perhatian penonton.',
        visualPrompt: `Detail kontras sinematik untuk ${shortTopic}`,
        durationSec: 12,
        cameraMotion: 'drift-diagonal',
        transition: 'slide',
        backdropKey: backdrops[2],
      },
      {
        id: `scene-${baseId}-4`,
        label: 'Adegan 4 · Gerak Alami',
        narration: 'Dengan pergerakan kamera halus dan pencahayaan atmosferik, setiap frame terasa mengalir secara alami.',
        visualPrompt: `Komposisi ruang dalam untuk ${shortTopic}`,
        durationSec: 12,
        cameraMotion: 'pan-right',
        transition: 'wipe',
        backdropKey: backdrops[3],
      },
      {
        id: `scene-${baseId}-5`,
        label: 'Adegan 5 · Suasana',
        narration: 'Padukan ritme potongan adegan dengan lapisan bokeh, uap hangat, atau efek hujan sesuai mood cerita.',
        visualPrompt: `Nuansa atmosferik mendalam mendukung ${shortTopic}`,
        durationSec: 12,
        cameraMotion: 'orbit-gentle',
        transition: 'dissolve',
        backdropKey: backdrops[4],
      },
      {
        id: `scene-${baseId}-6`,
        label: 'Adegan 6 · Musik & Tempo',
        narration: 'Musik latar yang lembut dan transisi terukur menjaga emosi penonton tetap utuh sepanjang durasi.',
        visualPrompt: `Shot lebar dramatis untuk ${shortTopic}`,
        durationSec: 12,
        cameraMotion: 'pan-left',
        transition: 'zoom',
        backdropKey: backdrops[5],
      },
      {
        id: `scene-${baseId}-7`,
        label: 'Adegan 7 · Inti Pesan',
        narration: 'Kualitas video bukan hanya soal resolusi tinggi, tetapi juga bagaimana cerita bernapas di layar.',
        visualPrompt: `Visual klimaks editorial untuk ${shortTopic}`,
        durationSec: 11,
        cameraMotion: 'zoom-out',
        transition: 'fade',
        backdropKey: backdrops[6],
      },
      {
        id: `scene-${baseId}-8`,
        label: 'Adegan 8 · Penutup',
        narration: 'Simpan video ini sebagai inspirasi dan bagikan pendapatmu di kolom komentar.',
        visualPrompt: 'Penutup minimalis sinematik siap unggah',
        durationSec: 10,
        cameraMotion: 'zoom-in',
        transition: 'dissolve',
        backdropKey: backdrops[7],
      },
    ];
    const desired = Math.max(MIN_VIDEO_DURATION_SEC, targetDuration);
    const balanced = autoBalanceScenes(rawScenes, desired, true);
    updateProject({
      title: shortTopic,
      scenes: balanced,
      subtitles: buildSubtitlesFromScenes(balanced),
    });
    setSelectedSceneId(balanced[0].id);
    setCurrentTime(0);
    setFeedback({
      type: 'info',
      text: `Storyboard 8 adegan (${formatDurationLabel(getTotalDuration(balanced))}) disusun dengan template lokal (Mode Offline).`,
    });
  };

  const handleGenerateAiStoryboard = async () => {
    const trimmed = project.prompt.trim();
    if (!trimmed) {
      setFeedback({ type: 'error', text: 'Masukkan ide atau deskripsi video terlebih dahulu.' });
      return;
    }
    if (isOffline) {
      setFeedback({
        type: 'error',
        text: 'Anda sedang dalam Mode Offline. Matikan Mode Offline untuk memakai AI atau gunakan tombol Template Offline.',
      });
      return;
    }

    const allowed = await consumeCommand('Buat Storyboard AI');
    if (!allowed) return;

    setGenerating(true);
    setFeedback(null);
    const style = ANIMATION_STYLES.find((s) => s.id === project.styleId) ?? ANIMATION_STYLES[0];

    try {
      const result = await postJson<{
        data: {
          title: string;
          caption: string;
          hashtags: string[];
          musicMood: MusicMood;
          scenes: Array<{
            label: string;
            narration: string;
            visualPrompt: string;
            cameraMotion: CameraMotion;
            transition: SceneTransition;
            durationSec: number;
            backdropKey: BackdropKey;
          }>;
        };
      }>('/api/ai/storyboard', {
        prompt: trimmed,
        style: style.name,
        aspectRatio: project.aspectRatio,
        durationSec: targetDuration,
        platform: project.platform,
      });

      const validMotions: CameraMotion[] = [
        'ken-burns',
        'drift-diagonal',
        'orbit-gentle',
        'handheld-natural',
        'zoom-in',
        'zoom-out',
        'pan-left',
        'pan-right',
        'static',
      ];
      const validTransitions: SceneTransition[] = ['fade', 'dissolve', 'slide', 'wipe', 'zoom', 'cut'];
      const validBackdrops: BackdropKey[] = ['jakarta', 'anime', 'isometric', 'documentary', 'noir', 'editorial'];
      const validMoods: MusicMood[] = ['epic', 'lofi', 'upbeat', 'warm', 'minimal', 'tech'];

      const mappedScenes: VideoScene[] = (result.data.scenes ?? []).map((s, idx) => ({
        id: `scene-${Date.now()}-${idx + 1}`,
        label: s.label || `Adegan ${idx + 1}`,
        narration: s.narration || '',
        visualPrompt: s.visualPrompt || '',
        durationSec: Math.max(4, Math.min(30, Number(s.durationSec) || 10)),
        cameraMotion: validMotions.includes(s.cameraMotion)
          ? s.cameraMotion
          : NATURAL_CAMERA_SEQUENCE[idx % NATURAL_CAMERA_SEQUENCE.length],
        transition: validTransitions.includes(s.transition) ? s.transition : 'dissolve',
        backdropKey: validBackdrops.includes(s.backdropKey) ? s.backdropKey : style.backdropKey,
      }));

      if (mappedScenes.length === 0) {
        throw new Error('Respons AI tidak menyertakan daftar adegan.');
      }

      const finalScenes = ensureMinimumDuration(mappedScenes, Math.max(MIN_VIDEO_DURATION_SEC, targetDuration));

      updateProject({
        title: result.data.title || project.title,
        caption: result.data.caption || project.caption,
        hashtags: Array.isArray(result.data.hashtags) && result.data.hashtags.length > 0 ? result.data.hashtags : project.hashtags,
        musicMood: validMoods.includes(result.data.musicMood) ? result.data.musicMood : project.musicMood,
        scenes: finalScenes,
        subtitles: buildSubtitlesFromScenes(finalScenes),
      });
      setSelectedSceneId(finalScenes[0].id);
      setCurrentTime(0);
      setFeedback({
        type: 'info',
        text: `Storyboard AI selesai: ${finalScenes.length} adegan (${formatDurationLabel(getTotalDuration(finalScenes))}) siap disunting.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal membuat storyboard AI.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleTrackPreview = (mood: MusicMood) => {
    setIsPlaying(false);
    if (previewingTrack === mood || mood === 'none') {
      audioEngine.stop();
      setPreviewingTrack(null);
      return;
    }
    audioEngine.start(mood, project.musicVolume);
    setPreviewingTrack(mood);
  };

  const handleUploadLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFeedback({ type: 'error', text: 'Unggah berkas gambar (PNG, JPG, atau SVG) untuk logo.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateProject({
          branding: { ...project.branding, logoDataUrl: reader.result, logoEnabled: true },
        });
        setFeedback({ type: 'info', text: `Logo "${file.name}" berhasil diterapkan.` });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    audioEngine.setCustomAudioUrl(url);
    updateProject({ musicMood: 'custom', customAudioName: file.name });
    setFeedback({ type: 'info', text: `Audio kustom "${file.name}" siap diputar.` });
  };

  const jumpToScene = (sceneId: string) => {
    let cursor = 0;
    for (const s of project.scenes) {
      if (s.id === sceneId) {
        setSelectedSceneId(sceneId);
        setCurrentTime(cursor + 0.05);
        return;
      }
      cursor += Math.max(0.5, s.durationSec);
    }
  };

  const activeSceneIndex = getSceneAtTime(project.scenes, currentTime).index;

  const canvasMaxClass =
    project.aspectRatio === '9:16'
      ? 'max-h-[360px] w-auto aspect-[9/16]'
      : project.aspectRatio === '1:1'
        ? 'max-h-[340px] w-auto aspect-square'
        : 'w-full max-w-[600px] aspect-video';

  return (
    <div className="flex min-w-0 flex-col">
      <div className="border-b border-white/8 bg-[#0e1013] px-5 py-2 lg:px-6">
        <ToolGuideBar
          title="Studio Video AI"
          summary="Tulis ide video, pilih gaya animasi hidup, lalu ekspor HD bebas watermark"
          steps={[
            'Tulis ide video (contoh: materi pelajaran 1,5 menit), lalu pilih rasio, durasi, dan intensitas gerak.',
            'Pilih gaya animasi sinematik dan klik Buat Storyboard AI atau Edit Otomatis untuk menyeimbangkan adegan.',
            'Atur subtitle, musik latar, atau logo pribadi di panel kanan, lalu klik Ekspor HD di pojok kanan atas.',
          ]}
          outputs={['Video WebM Full HD (1080p)', 'Thumbnail PNG', 'Subtitle .SRT']}
        />
      </div>
      {/* Top Text-to-Video Composer Bar */}
      <section className="min-w-0 border-b border-white/8 bg-[#15181c] px-5 py-3.5 lg:px-6">
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-end">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="video-prompt" className="text-xs font-medium text-[#9ba1a6] whitespace-nowrap">
                Prompt Text-to-Video
              </label>
              <input
                type="text"
                aria-label="Judul proyek video"
                value={project.title}
                onChange={(e) => updateProject({ title: e.target.value })}
                className="w-full border-b border-white/12 bg-transparent pb-0.5 text-left text-xs font-medium text-[#f4f5f7] focus:border-[#e5484d] focus:outline-none sm:w-64 sm:text-right md:w-72"
                placeholder="Judul proyek"
              />
            </div>
            <textarea
              id="video-prompt"
              rows={3}
              value={project.prompt}
              onChange={(e) => updateProject({ prompt: e.target.value })}
              placeholder="Contoh: Video sinematik 1,5 menit tentang perjalanan kopi Nusantara dari kebun hingga cangkir untuk TikTok..."
              className="min-h-[76px] w-full resize-none rounded-md border border-white/10 bg-[#0e1013] px-3.5 py-2 text-sm leading-snug text-[#f4f5f7] placeholder:text-[#787f85]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-md border border-white/10 bg-[#0e1013] p-0.5" role="group" aria-label="Rasio aspek video">
              {(['9:16', '16:9', '1:1'] as AspectRatio[]).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => updateProject({ aspectRatio: ratio })}
                  className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    project.aspectRatio === ratio ? 'bg-white/14 text-white' : 'text-[#9ba1a6] hover:text-white'
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>

            <select
              aria-label="Target durasi video"
              value={targetDuration}
              onChange={(e) => setTargetDuration(Number(e.target.value))}
              className="rounded-md border border-white/10 bg-[#0e1013] px-2.5 py-2 text-xs text-[#f4f5f7] tabular-nums"
            >
              {DURATION_PRESETS.map((preset) => (
                <option key={preset.seconds} value={preset.seconds}>
                  {preset.label}
                </option>
              ))}
            </select>

            <div
              className="flex items-center rounded-md border border-white/10 bg-[#0e1013] p-0.5"
              role="group"
              aria-label="Intensitas gerak animasi"
            >
              {(
                [
                  { id: 'subtle', label: 'Halus' },
                  { id: 'natural', label: 'Alami' },
                  { id: 'dynamic', label: 'Dinamis' },
                ] as { id: MotionIntensity; label: string }[]
              ).map((mode) => {
                const active = (project.motionIntensity ?? 'natural') === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateProject({ motionIntensity: mode.id })}
                    className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      active ? 'bg-white/14 text-white' : 'text-[#9ba1a6] hover:text-white'
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>

            {isOffline ? (
              <button
                type="button"
                onClick={handleGenerateOfflineTemplate}
                className="flex items-center gap-2 rounded-md bg-[#e5484d] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#d1343c] whitespace-nowrap"
              >
                <Wand2 className="h-4 w-4" aria-hidden="true" />
                Susun Template Offline
              </button>
            ) : (
              <button
                type="button"
                disabled={generating}
                onClick={() => void handleGenerateAiStoryboard()}
                className="flex items-center gap-2 rounded-md bg-[#e5484d] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#d1343c] disabled:opacity-60 whitespace-nowrap"
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Wand2 className="h-4 w-4" aria-hidden="true" />
                )}
                {generating ? 'Menyusun...' : 'Buat Storyboard AI'}
              </button>
            )}
          </div>
        </div>

        {/* 6 Cinematic Animation Styles Strip */}
        <div className="mt-3">
          <p className="mb-1.5 text-xs font-medium text-[#9ba1a6]">Gaya Animasi Sinematik</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {ANIMATION_STYLES.map((style) => {
              const active = project.styleId === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => {
                    updateProject({ styleId: style.id });
                  }}
                  aria-pressed={active}
                  className={`group relative flex h-14 min-w-0 flex-col justify-end overflow-hidden rounded-md border p-2 text-left transition-colors ${
                    active ? 'border-[#e5484d]' : 'border-white/10 hover:border-white/25'
                  }`}
                  style={{ background: style.gradient }}
                >
                  {style.imageUrl && (
                    <img
                      src={style.imageUrl}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 h-full w-full object-cover opacity-75 transition-opacity group-hover:opacity-90"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                  <span className="relative text-xs font-semibold text-white leading-tight">{style.name}</span>
                  <span className="relative truncate text-[11px] text-white/70">{style.shortDesc}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-[#9ba1a6]" data-testid="active-motion-effect">
            Efek animasi aktif:{' '}
            <span className="text-[#e2e5ea]">
              {(ANIMATION_STYLES.find((s) => s.id === project.styleId) ?? ANIMATION_STYLES[0]).motionEffectLabel}
            </span>
          </p>
        </div>

        {feedback && (
          <div
            role="status"
            className={`mt-3 rounded-md border px-3 py-2 text-xs ${
              feedback.type === 'error'
                ? 'border-[#e5484d]/40 bg-[#e5484d]/10 text-[#ffb3b6]'
                : 'border-white/10 bg-[#0e1013] text-[#f4f5f7]'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </section>

      {/* Main Editor Stage: Preview Canvas + Right Inspector */}
      <div className="grid min-w-0 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Center Canvas Stage */}
        <div className="flex min-w-0 flex-col border-b border-white/8 bg-[#0e1013] lg:border-b-0 lg:border-r">
          <div className="flex min-h-[300px] flex-1 items-center justify-center p-4 lg:min-h-[390px] lg:p-5">
            <canvas
              ref={canvasRef}
              width={dims.width}
              height={dims.height}
              data-testid="video-preview-canvas"
              data-playing={isPlaying ? 'true' : 'false'}
              data-style={project.styleId}
              data-duration-sec={totalDuration}
              data-motion-intensity={project.motionIntensity ?? 'natural'}
              className={`${canvasMaxClass} rounded-md border border-white/10 bg-black shadow-2xl`}
            />
          </div>

          {/* Transport Bar */}
          <div className="border-t border-white/8 bg-[#15181c] px-5 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewingTrack(null);
                    setIsPlaying((p) => !p);
                  }}
                  aria-label={isPlaying ? 'Jeda pratinjau' : 'Putar pratinjau'}
                  className="flex h-9 w-9 items-center justify-center rounded-md bg-[#e5484d] text-white transition-colors hover:bg-[#d1343c]"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentTime(0);
                  }}
                  aria-label="Kembali ke awal"
                  className="flex h-9 w-9 items-center justify-center rounded-md border border-white/10 bg-[#1c2026] text-[#f4f5f7] hover:bg-white/10"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  aria-label={isMuted ? 'Aktifkan suara' : 'Bisukan suara'}
                  className="flex h-9 w-9 items-center justify-center rounded-md border border-white/10 bg-[#1c2026] text-[#f4f5f7] hover:bg-white/10"
                >
                  {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              </div>

              <span className="font-mono text-xs text-[#f4f5f7] tabular-nums whitespace-nowrap" data-testid="video-timecode">
                {formatTimecode(currentTime)} <span className="text-[#787f85]">/ {formatTimecode(totalDuration)}</span>
              </span>

              <input
                type="range"
                aria-label="Geser posisi waktu video"
                min={0}
                max={Math.max(0.1, totalDuration)}
                step={0.1}
                value={Math.min(currentTime, totalDuration)}
                onChange={(e) => {
                  setIsPlaying(false);
                  setCurrentTime(Number(e.target.value));
                }}
                className="studio-range min-w-[140px] flex-1"
              />

              <button
                type="button"
                onClick={handleAutoEdit}
                className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#1c2026] px-3 py-2 text-xs font-medium text-[#f4f5f7] transition-colors hover:bg-white/10 whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Edit Otomatis
              </button>
            </div>
          </div>

          {/* Bottom Timeline Strip */}
          <div className="min-w-0 border-t border-white/8 bg-[#121418] px-5 py-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-medium text-[#9ba1a6] tabular-nums" data-testid="timeline-summary">
                  Timeline · {project.scenes.length} adegan · {formatDurationLabel(totalDuration)}
                </span>
                {totalDuration < MIN_VIDEO_DURATION_SEC && (
                  <span className="flex items-center gap-2 text-xs text-[#ffd28a]">
                    <span>Di bawah minimal 1,5 menit</span>
                    <button
                      type="button"
                      onClick={handleEnforceMinDuration}
                      className="font-medium text-white underline underline-offset-2 hover:text-[#ffd28a] whitespace-nowrap"
                    >
                      Genapkan ke 1,5 menit
                    </button>
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleAddScene}
                className="flex items-center gap-1 rounded-md border border-white/10 px-2.5 py-1 text-xs font-medium text-[#f4f5f7] hover:bg-white/8 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Tambah Adegan
              </button>
            </div>
            <div className="flex w-full gap-2 overflow-x-auto pb-1">
              {project.scenes.map((scene, idx) => {
                const isSelected = scene.id === selectedScene?.id;
                const isActivePlay = idx === activeSceneIndex;
                const thumb = BACKDROP_IMAGES[scene.backdropKey];
                const blockWidth = Math.max(140, Math.min(220, Math.round(scene.durationSec * 17)));
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => jumpToScene(scene.id)}
                    style={{ width: `${blockWidth}px`, minWidth: `${blockWidth}px` }}
                    className={`relative flex h-16 shrink-0 flex-col justify-between overflow-hidden rounded-md border p-2 text-left transition-colors ${
                      isSelected
                        ? 'border-[#e5484d] bg-[#1c2026]'
                        : isActivePlay
                          ? 'border-white/30 bg-[#1a1d23]'
                          : 'border-white/10 bg-[#15181c] hover:border-white/25'
                    }`}
                  >
                    {thumb && (
                      <img
                        src={thumb}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 h-full w-full object-cover opacity-30"
                      />
                    )}
                    <div className="relative flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate font-medium text-[#f4f5f7]">{scene.label}</span>
                      <span className="font-mono text-[#9ba1a6] tabular-nums">{scene.durationSec.toFixed(1)}d</span>
                    </div>
                    <p className="relative truncate text-[11px] text-white/75">{scene.narration}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Inspector Panel */}
        <aside className="flex flex-col bg-[#15181c]" aria-label="Inspektor editor video">
          <div className="grid grid-cols-4 border-b border-white/8" role="tablist">
            {(
              [
                { id: 'adegan', label: 'Adegan' },
                { id: 'subtitle', label: 'Subtitle' },
                { id: 'musik', label: 'Musik' },
                { id: 'merek', label: 'Merek' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={inspectorTab === tab.id}
                onClick={() => setInspectorTab(tab.id)}
                className={`border-b-2 py-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  inspectorTab === tab.id
                    ? 'border-[#e5484d] text-white'
                    : 'border-transparent text-[#9ba1a6] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-5 lg:max-h-[600px]">
            {inspectorTab === 'adegan' && selectedScene && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#f4f5f7]">Sunting Adegan</h3>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleMoveScene(selectedScene.id, -1)}
                      aria-label={`Pindahkan ${selectedScene.label} ke kiri`}
                      className="rounded p-1.5 text-[#9ba1a6] hover:bg-white/8 hover:text-white"
                    >
                      <ArrowUp className="h-3.5 w-3.5 -rotate-90" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveScene(selectedScene.id, 1)}
                      aria-label={`Pindahkan ${selectedScene.label} ke kanan`}
                      className="rounded p-1.5 text-[#9ba1a6] hover:bg-white/8 hover:text-white"
                    >
                      <ArrowDown className="h-3.5 w-3.5 -rotate-90" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteScene(selectedScene.id)}
                      aria-label={`Hapus ${selectedScene.label}`}
                      className="rounded p-1.5 text-[#9ba1a6] hover:bg-[#e5484d]/15 hover:text-[#ff8a8e]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="scene-label" className="block text-xs text-[#9ba1a6]">Label Adegan</label>
                  <input
                    id="scene-label"
                    type="text"
                    value={selectedScene.label}
                    onChange={(e) => updateScene(selectedScene.id, { label: e.target.value })}
                    className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
                  />
                </div>

                <div>
                  <label htmlFor="scene-narration" className="block text-xs text-[#9ba1a6]">
                    Narasi &amp; Teks Subtitle
                  </label>
                  <textarea
                    id="scene-narration"
                    rows={3}
                    value={selectedScene.narration}
                    onChange={(e) => updateScene(selectedScene.id, { narration: e.target.value }, true)}
                    className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs leading-relaxed text-[#f4f5f7]"
                  />
                </div>

                <div>
                  <label htmlFor="scene-visual" className="block text-xs text-[#9ba1a6]">Catatan Visual / Shot</label>
                  <textarea
                    id="scene-visual"
                    rows={3}
                    value={selectedScene.visualPrompt}
                    onChange={(e) => updateScene(selectedScene.id, { visualPrompt: e.target.value })}
                    className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs leading-relaxed text-[#f4f5f7]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="scene-dur" className="text-[#9ba1a6]">Durasi</label>
                    <span className="font-mono text-[#f4f5f7] tabular-nums">{selectedScene.durationSec.toFixed(1)} detik</span>
                  </div>
                  <input
                    id="scene-dur"
                    type="range"
                    min={3}
                    max={25}
                    step={0.5}
                    value={selectedScene.durationSec}
                    onChange={(e) => updateScene(selectedScene.id, { durationSec: Number(e.target.value) }, true)}
                    className="studio-range mt-2 w-full"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="scene-motion" className="block text-xs text-[#9ba1a6]">Gerak Kamera</label>
                    <select
                      id="scene-motion"
                      value={selectedScene.cameraMotion}
                      onChange={(e) => updateScene(selectedScene.id, { cameraMotion: e.target.value as CameraMotion })}
                      className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-2.5 py-2 text-xs text-[#f4f5f7]"
                    >
                      <option value="ken-burns">Ken Burns (Zoom + Geser)</option>
                      <option value="handheld-natural">Handheld Alami</option>
                      <option value="drift-diagonal">Drift Diagonal</option>
                      <option value="orbit-gentle">Orbit Halus</option>
                      <option value="zoom-in">Zoom Masuk</option>
                      <option value="zoom-out">Zoom Keluar</option>
                      <option value="pan-left">Geser Kiri</option>
                      <option value="pan-right">Geser Kanan</option>
                      <option value="static">Statis Bernapas</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="scene-transition" className="block text-xs text-[#9ba1a6]">Transisi</label>
                    <select
                      id="scene-transition"
                      value={selectedScene.transition}
                      onChange={(e) => updateScene(selectedScene.id, { transition: e.target.value as SceneTransition })}
                      className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-2.5 py-2 text-xs text-[#f4f5f7]"
                    >
                      <option value="fade">Pudar Halus</option>
                      <option value="dissolve">Cross Dissolve Hangat</option>
                      <option value="slide">Geser Sinematik</option>
                      <option value="wipe">Shutter Wipe</option>
                      <option value="zoom">Zoom</option>
                      <option value="cut">Potong Langsung</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="scene-backdrop" className="block text-xs text-[#9ba1a6]">Latar Adegan</label>
                  <select
                    id="scene-backdrop"
                    value={selectedScene.backdropKey}
                    onChange={(e) => updateScene(selectedScene.id, { backdropKey: e.target.value as BackdropKey })}
                    className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-2.5 py-2 text-xs text-[#f4f5f7]"
                  >
                    {BACKDROP_OPTIONS.map((b) => (
                      <option key={b.key} value={b.key}>{b.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {inspectorTab === 'subtitle' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#f4f5f7]">Subtitle Otomatis</h3>
                  <label className="flex items-center gap-2 text-xs text-[#9ba1a6]">
                    <input
                      type="checkbox"
                      checked={project.subtitleConfig.enabled}
                      onChange={(e) =>
                        updateProject({
                          subtitleConfig: { ...project.subtitleConfig, enabled: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-[#e5484d]"
                    />
                    Tampilkan
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'classic', label: 'Klasik' },
                      { id: 'dynamic', label: 'Dinamis' },
                      { id: 'editorial', label: 'Editorial' },
                    ] as { id: SubtitleStyle; label: string }[]
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() =>
                        updateProject({ subtitleConfig: { ...project.subtitleConfig, style: st.id } })
                      }
                      className={`rounded-md border px-2 py-1.5 text-xs font-medium ${
                        project.subtitleConfig.style === st.id
                          ? 'border-[#e5484d] bg-[#e5484d]/12 text-white'
                          : 'border-white/10 text-[#9ba1a6] hover:text-white'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="sub-size" className="text-[#9ba1a6]">Ukuran Huruf</label>
                    <span className="font-mono text-[#f4f5f7] tabular-nums">{project.subtitleConfig.fontSize}px</span>
                  </div>
                  <input
                    id="sub-size"
                    type="range"
                    min={18}
                    max={42}
                    value={project.subtitleConfig.fontSize}
                    onChange={(e) =>
                      updateProject({
                        subtitleConfig: { ...project.subtitleConfig, fontSize: Number(e.target.value) },
                      })
                    }
                    className="studio-range mt-2 w-full"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateProject({ subtitles: buildSubtitlesFromScenes(project.scenes) })
                    }
                    className="flex-1 rounded-md border border-white/10 bg-[#1c2026] px-3 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-white/10"
                  >
                    Sinkron Otomatis
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        exportSubtitlesToSrt(project.subtitles),
                        `${slugifyFilename(project.title)}.srt`,
                      )
                    }
                    className="flex items-center gap-1 rounded-md border border-white/10 bg-[#1c2026] px-3 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-white/10"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    .SRT
                  </button>
                </div>

                <div className="divide-y divide-white/8 border-t border-white/8 pt-1">
                  {project.subtitles.map((cue, idx) => (
                    <div key={cue.id} className="space-y-1.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => setCurrentTime(cue.startSec + 0.05)}
                        className="font-mono text-[11px] text-[#9ba1a6] hover:text-white tabular-nums"
                      >
                        #{idx + 1} · {formatTimecode(cue.startSec)} – {formatTimecode(cue.endSec)}
                      </button>
                      <input
                        type="text"
                        aria-label={`Teks subtitle baris ${idx + 1}`}
                        value={cue.text}
                        onChange={(e) => {
                          const next = project.subtitles.map((c) =>
                            c.id === cue.id ? { ...c, text: e.target.value } : c,
                          );
                          updateProject({ subtitles: next });
                        }}
                        className="w-full rounded border border-white/10 bg-[#0e1013] px-2.5 py-1.5 text-xs text-[#f4f5f7]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {inspectorTab === 'musik' && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-[#f4f5f7]">Musik Latar Belakang</h3>

                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="music-vol" className="text-[#9ba1a6]">Volume Musik</label>
                    <span className="font-mono text-[#f4f5f7] tabular-nums">{Math.round(project.musicVolume * 100)}%</span>
                  </div>
                  <input
                    id="music-vol"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={project.musicVolume}
                    onChange={(e) => updateProject({ musicVolume: Number(e.target.value) })}
                    className="studio-range mt-2 w-full"
                  />
                </div>

                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-white/15 bg-[#0e1013] px-3 py-2.5 text-xs font-medium text-[#f4f5f7] hover:border-white/30">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {project.customAudioName ? `Audio: ${project.customAudioName}` : 'Unggah Audio Sendiri (MP3/WAV)'}
                  <input type="file" accept="audio/*" onChange={handleUploadAudio} className="sr-only" />
                </label>

                <div className="divide-y divide-white/8 border-t border-white/8">
                  {MUSIC_TRACKS.map((track) => {
                    const selected = project.musicMood === track.id;
                    const playingThis = previewingTrack === track.id;
                    return (
                      <div key={track.id} className="flex items-center justify-between gap-2 py-2.5">
                        <button
                          type="button"
                          onClick={() => updateProject({ musicMood: track.id })}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className={`truncate text-xs font-medium ${selected ? 'text-[#e5484d]' : 'text-[#f4f5f7]'}`}>
                            {track.name}
                          </p>
                          <p className="text-[11px] text-[#9ba1a6] tabular-nums">
                            {track.moodLabel}{track.bpm > 0 ? ` · ${track.bpm} BPM` : ''}
                          </p>
                        </button>
                        {track.id !== 'none' && (
                          <button
                            type="button"
                            onClick={() => handleToggleTrackPreview(track.id)}
                            aria-label={`${playingThis ? 'Hentikan' : 'Dengarkan'} ${track.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-[#1c2026] text-[#f4f5f7] hover:bg-white/10"
                          >
                            {playingThis ? <Pause className="h-3.5 w-3.5" /> : <Music className="h-3.5 w-3.5" />}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {inspectorTab === 'merek' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-[#f4f5f7]">Watermark &amp; Logo Sendiri</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#9ba1a6]">
                    Secara bawaan seluruh ekspor HD bebas watermark. Aktifkan opsi di bawah hanya jika Anda ingin menampilkan identitas merek sendiri.
                  </p>
                </div>

                {/* Custom Watermark */}
                <div className="space-y-3 border-t border-white/8 pt-4">
                  <label className="flex items-center justify-between text-xs font-medium text-[#f4f5f7]">
                    <span>Teks Watermark Kustom</span>
                    <input
                      type="checkbox"
                      checked={project.branding.watermarkEnabled}
                      onChange={(e) =>
                        updateProject({
                          branding: { ...project.branding, watermarkEnabled: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-[#e5484d]"
                    />
                  </label>

                  <div>
                    <label htmlFor="wm-text" className="block text-xs text-[#9ba1a6]">Teks</label>
                    <input
                      id="wm-text"
                      type="text"
                      value={project.branding.watermarkText}
                      onChange={(e) =>
                        updateProject({
                          branding: { ...project.branding, watermarkText: e.target.value },
                        })
                      }
                      placeholder="@akunanda"
                      className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="wm-corner" className="block text-xs text-[#9ba1a6]">Posisi</label>
                      <select
                        id="wm-corner"
                        value={project.branding.watermarkCorner}
                        onChange={(e) =>
                          updateProject({
                            branding: { ...project.branding, watermarkCorner: e.target.value as OverlayCorner },
                          })
                        }
                        className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-2.5 py-2 text-xs text-[#f4f5f7]"
                      >
                        {CORNER_OPTIONS.map((c) => (
                          <option key={c.value} value={c.value}>{c.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs text-[#9ba1a6]">
                        <label htmlFor="wm-op">Opasitas</label>
                        <span className="font-mono tabular-nums">{Math.round(project.branding.watermarkOpacity * 100)}%</span>
                      </div>
                      <input
                        id="wm-op"
                        type="range"
                        min={0.15}
                        max={1}
                        step={0.05}
                        value={project.branding.watermarkOpacity}
                        onChange={(e) =>
                          updateProject({
                            branding: { ...project.branding, watermarkOpacity: Number(e.target.value) },
                          })
                        }
                        className="studio-range mt-3 w-full"
                      />
                    </div>
                  </div>
                </div>

                {/* Custom Logo */}
                <div className="space-y-3 border-t border-white/8 pt-4">
                  <label className="flex items-center justify-between text-xs font-medium text-[#f4f5f7]">
                    <span>Logo Merek Sendiri</span>
                    <input
                      type="checkbox"
                      checked={project.branding.logoEnabled}
                      onChange={(e) =>
                        updateProject({
                          branding: { ...project.branding, logoEnabled: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-[#e5484d]"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-white/15 bg-[#0e1013] px-3 py-2.5 text-xs font-medium text-[#f4f5f7] hover:border-white/30">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {project.branding.logoDataUrl ? 'Ganti Berkas Logo' : 'Unggah Logo (PNG / SVG)'}
                    <input type="file" accept="image/*" onChange={handleUploadLogo} className="sr-only" />
                  </label>

                  {project.branding.logoDataUrl && (
                    <div className="flex items-center justify-between rounded-md border border-white/8 bg-[#0e1013] p-2">
                      <img
                        src={project.branding.logoDataUrl}
                        alt="Pratinjau logo merek"
                        className="h-8 max-w-[120px] object-contain"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateProject({
                            branding: { ...project.branding, logoDataUrl: null, logoEnabled: false },
                          })
                        }
                        className="text-xs text-[#9ba1a6] hover:text-[#ff8a8e]"
                      >
                        Hapus
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="logo-corner" className="block text-xs text-[#9ba1a6]">Posisi</label>
                      <select
                        id="logo-corner"
                        value={project.branding.logoCorner}
                        onChange={(e) =>
                          updateProject({
                            branding: { ...project.branding, logoCorner: e.target.value as OverlayCorner },
                          })
                        }
                        className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-2.5 py-2 text-xs text-[#f4f5f7]"
                      >
                        {CORNER_OPTIONS.map((c) => (
                          <option key={c.value} value={c.value}>{c.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs text-[#9ba1a6]">
                        <label htmlFor="logo-size">Ukuran</label>
                        <span className="font-mono tabular-nums">{project.branding.logoSizePct}%</span>
                      </div>
                      <input
                        id="logo-size"
                        type="range"
                        min={6}
                        max={28}
                        value={project.branding.logoSizePct}
                        onChange={(e) =>
                          updateProject({
                            branding: { ...project.branding, logoSizePct: Number(e.target.value) },
                          })
                        }
                        className="studio-range mt-3 w-full"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      <ExportShareModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        project={project}
        currentTime={currentTime}
        onUpdateProject={updateProject}
        onSendToSchedule={onSendToSchedule}
      />
    </div>
  );
};
