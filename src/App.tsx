import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookMarked,
  BookOpenText,
  Box,
  Clapperboard,
  CreditCard,
  Download,
  Film,
  Gamepad2,
  Globe2,
  GraduationCap,
  Home,
  Image as ImageIcon,
  Library,
  Menu,
  Music2,
  Pause,
  Play,
  ShieldCheck,
  ShoppingBag,
  SkipForward,
  TrendingUp,
  Tv,
  WifiOff,
  X,
} from 'lucide-react';
import { AcademicView } from './components/AcademicView';
import { AccessOwnerView } from './components/AccessOwnerView';
import { AiEcosystemView } from './components/AiEcosystemView';
import { AnalyticsScheduleView } from './components/AnalyticsScheduleView';
import { BookStudioView } from './components/BookStudioView';
import { ContentStudioView } from './components/ContentStudioView';
import { DailyLifeHubView } from './components/DailyLifeHubView';
import { EduGamesView } from './components/EduGamesView';
import { HomeWelcomeView } from './components/HomeWelcomeView';
import { ImageToVideoView } from './components/ImageToVideoView';
import { IntegrationsHubView } from './components/IntegrationsHubView';
import { JournalLibraryView } from './components/JournalLibraryView';
import { LearningCompanionView } from './components/LearningCompanionView';
import { MusicStudioView } from './components/MusicStudioView';
import { PaymentModal } from './components/PaymentModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TrendsIdeasView } from './components/TrendsIdeasView';
import { TvChannelsView } from './components/TvChannelsView';
import { VideoStudioView } from './components/VideoStudioView';
import { FREE_COMMAND_LIMIT } from './constants/payment';
import { useAccess } from './contexts/AccessContext';
import { useMusic } from './contexts/MusicContext';
import {
  INITIAL_ACADEMIC_DOC,
  INITIAL_ANALYTICS_ROWS,
  INITIAL_NOTIFICATIONS,
  INITIAL_POSTER_CONFIG,
  INITIAL_SCHEDULED_POSTS,
  INITIAL_TRENDING_TOPICS,
  INITIAL_VIDEO_PROJECT,
} from './data/seedData';
import { INITIAL_BOOK_PROJECT, INITIAL_FLASHCARDS } from './data/knowledgeHubData';
import type { SavedJournalPdf } from './data/tvAndJournalsData';
import {
  INITIAL_BUDGET_ENTRIES,
  INITIAL_DAILY_TASKS,
  INITIAL_SHOPPING_LIST,
  type BudgetEntry,
  type DailyTask,
  type ShoppingItem,
} from './utils/dailyHubLogic';
import { AUTOSAVE_EVENT, useLocalStorage } from './hooks/useLocalStorage';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import type {
  AcademicCitation,
  AcademicDocument,
  ActivityPlan,
  AnalyticsVideoRow,
  BookProject,
  CadProjectSettings,
  ScheduledPost,
  SmartNotification,
  SocialPlatform,
  StudyFlashcard,
  StudyNote,
  TrendingTopic,
  VideoProject,
  VisualPosterConfig,
  WorkspaceTab,
} from './types/studio';
import { createBackupBundle, formatSavedClock, parseBackupBundle } from './utils/backupUtils';
import { getMoodPreset } from './utils/musicEngine';
import { autoBalanceScenes, buildSubtitlesFromScenes } from './utils/studioLogic';
import { downloadTextFile, slugifyFilename } from './utils/videoExporter';

const INITIAL_CAD_SETTINGS: CadProjectSettings = {
  modelId: 'campus-pavilion',
  projectName: 'Paviliun Belajar Modern',
  materialPreset: 'aluminum',
  scalePct: 100,
  heightPct: 100,
  explodedPct: 0,
  wireframe: false,
  showGrid: true,
  unit: 'mm',
};

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Beranda', icon: Home },
  { id: 'learning', label: 'Teman Belajar', icon: GraduationCap },
  { id: 'journals', label: 'Jurnal PDF', icon: Library },
  { id: 'academic', label: 'Skripsi & Jurnal', icon: BookOpenText },
  { id: 'books', label: 'Studio Buku', icon: BookMarked },
  { id: 'i2v', label: 'Foto ke Video', icon: Clapperboard },
  { id: 'video', label: 'Studio Video', icon: Film },
  { id: 'music', label: 'Studio Musik', icon: Music2 },
  { id: 'trends', label: 'Tren & Ide', icon: TrendingUp },
  { id: 'content', label: 'Studio Konten', icon: ImageIcon },
  { id: 'analytics', label: 'Analitik & Jadwal', icon: BarChart3 },
  { id: 'games', label: 'Game Edukasi', icon: Gamepad2 },
  { id: 'tv', label: 'Channel TV', icon: Tv },
  { id: 'daily', label: 'Keseharian & Belanja', icon: ShoppingBag },
  { id: 'integrations', label: 'Office & CAD 3D', icon: Box },
  { id: 'ai-hub', label: 'Ekosistem AI', icon: Globe2 },
  { id: 'payment', label: 'Akses & Bayar', icon: CreditCard },
];

export function App() {
  const {
    isOwner,
    hasFullAccess,
    accessStatus,
    remainingCommands,
    pendingOwnerCount,
    lastCommandNotice,
    clearCommandNotice,
    consumeCommand,
    openPaymentModal,
  } = useAccess();
  const { isPlaying: musicPlaying, mood: musicMood, togglePlay: toggleMusicPlay, nextMood } = useMusic();
  const activeMoodPreset = getMoodPreset(musicMood);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [analyticsSubTab, setAnalyticsSubTab] = useState<'analytics' | 'schedule'>('analytics');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(() => new Date().toISOString());
  const [backupFeedback, setBackupFeedback] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const [draftSchedule, setDraftSchedule] = useState<{
    title: string;
    platform: SocialPlatform;
    caption: string;
  } | null>(null);

  const browserOnline = useOnlineStatus();
  const [manualOffline, setManualOffline] = useLocalStorage<boolean>('hm_manual_offline', false);
  const isOffline = !browserOnline || manualOffline;

  const [project, setProject] = useLocalStorage<VideoProject>('hm_video_project_v2', INITIAL_VIDEO_PROJECT);
  const [topics, setTopics] = useLocalStorage<TrendingTopic[]>('hm_trends_v1', INITIAL_TRENDING_TOPICS);
  const [posterConfig, setPosterConfig] = useLocalStorage<VisualPosterConfig>('hm_poster_v1', INITIAL_POSTER_CONFIG);
  const [analyticsRows, setAnalyticsRows] = useLocalStorage<AnalyticsVideoRow[]>('hm_analytics_v1', INITIAL_ANALYTICS_ROWS);
  const [scheduledPosts, setScheduledPosts] = useLocalStorage<ScheduledPost[]>('hm_schedule_v1', INITIAL_SCHEDULED_POSTS);
  const [notifications, setNotifications] = useLocalStorage<SmartNotification[]>('hm_notifs_v1', INITIAL_NOTIFICATIONS);
  const [academicDoc, setAcademicDoc] = useLocalStorage<AcademicDocument>('hm_academic_v1', INITIAL_ACADEMIC_DOC);
  const [cadSettings, setCadSettings] = useLocalStorage<CadProjectSettings>('hm_cad_settings_v1', INITIAL_CAD_SETTINGS);
  const [bookProject, setBookProject] = useLocalStorage<BookProject>('hm_book_project_v1', INITIAL_BOOK_PROJECT);
  const [studyNotes, setStudyNotes] = useLocalStorage<StudyNote[]>('hm_study_notes_v1', []);
  const [flashcards, setFlashcards] = useLocalStorage<StudyFlashcard[]>('hm_flashcards_v1', INITIAL_FLASHCARDS);
  const [activityPlans, setActivityPlans] = useLocalStorage<ActivityPlan[]>('hm_activity_plans_v1', []);
  const [savedJournals, setSavedJournals] = useLocalStorage<SavedJournalPdf[]>('hm_saved_journals_v1', []);
  const [dailyTasks, setDailyTasks] = useLocalStorage<DailyTask[]>('hm_daily_tasks_v1', INITIAL_DAILY_TASKS);
  const [shoppingList, setShoppingList] = useLocalStorage<ShoppingItem[]>('hm_shopping_list_v1', INITIAL_SHOPPING_LIST);
  const [budgetEntries, setBudgetEntries] = useLocalStorage<BudgetEntry[]>('hm_budget_v1', INITIAL_BUDGET_ENTRIES);

  const handleAddCitationFromLibrary = (citation: Omit<AcademicCitation, 'id'>) => {
    setAcademicDoc((prev) => {
      if (prev.citations.some((c) => c.title.toLowerCase() === citation.title.toLowerCase())) {
        return prev;
      }
      return {
        ...prev,
        citations: [
          ...prev.citations,
          { id: `cit-lib-${Date.now()}`, ...citation },
        ],
        updatedAt: new Date().toISOString(),
      };
    });
  };

  useEffect(() => {
    const handleAutosave = (event: Event) => {
      const detail = (event as CustomEvent<{ savedAt?: string }>).detail;
      setLastSavedAt(detail?.savedAt ?? new Date().toISOString());
    };
    window.addEventListener(AUTOSAVE_EVENT, handleAutosave);
    return () => window.removeEventListener(AUTOSAVE_EVENT, handleAutosave);
  }, []);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);
  const activeNavLabel =
    activeTab === 'payment' && isOwner
      ? 'Panel Owner'
      : (NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Beranda');

  const handleDownloadBackup = () => {
    const bundle = createBackupBundle({
      project,
      posterConfig,
      academicDoc,
      analyticsRows,
      scheduledPosts,
      topics,
      cadSettings,
    });
    const filename = `cadangan-${slugifyFilename(project.title, 'hm-studio')}-${new Date().toISOString().slice(0, 10)}.json`;
    downloadTextFile(JSON.stringify(bundle, null, 2), filename, 'application/json;charset=utf-8');
    setBackupFeedback({ type: 'info', text: `Cadangan berhasil diunduh: ${filename}` });
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      const result = parseBackupBundle(raw);
      if (!result.ok) {
        setBackupFeedback({ type: 'error', text: result.error });
        return;
      }
      setProject(result.data.project);
      setPosterConfig(result.data.posterConfig);
      setAcademicDoc(result.data.academicDoc);
      if (Array.isArray(result.data.analyticsRows)) setAnalyticsRows(result.data.analyticsRows);
      if (Array.isArray(result.data.scheduledPosts)) setScheduledPosts(result.data.scheduledPosts);
      if (Array.isArray(result.data.topics)) setTopics(result.data.topics);
      if (result.data.cadSettings) setCadSettings(result.data.cadSettings);
      setLastSavedAt(new Date().toISOString());
      setBackupFeedback({ type: 'info', text: `Proyek berhasil dipulihkan dari ${file.name}.` });
    };
    reader.onerror = () => {
      setBackupFeedback({ type: 'error', text: 'Gagal membaca berkas cadangan.' });
    };
    reader.readAsText(file);
  };

  const handleUseTopicInStudio = async (topic: TrendingTopic) => {
    const allowed = await consumeCommand('Gunakan Topik di Studio');
    if (!allowed) return;
    const baseId = Date.now();
    const scenes = autoBalanceScenes(
      [
        {
          id: `scene-${baseId}-1`,
          label: 'Adegan 1 · Hook',
          narration: topic.hookIdea,
          visualPrompt: topic.videoPrompt,
          durationSec: 9,
          cameraMotion: 'ken-burns',
          transition: 'fade',
          backdropKey: 'jakarta',
        },
        {
          id: `scene-${baseId}-2`,
          label: 'Adegan 2 · Konteks',
          narration: topic.summary,
          visualPrompt: `Visual utama untuk ${topic.title}`,
          durationSec: 12,
          cameraMotion: 'handheld-natural',
          transition: 'dissolve',
          backdropKey: 'documentary',
        },
        {
          id: `scene-${baseId}-3`,
          label: 'Adegan 3 · Fenomena',
          narration: `Di ${topic.platform}, topik ${topic.category.toLowerCase()} ini ramai dibahas karena langsung relevan dengan keseharian audiens.`,
          visualPrompt: 'Suasana dinamis yang merepresentasikan tren terbaru',
          durationSec: 12,
          cameraMotion: 'drift-diagonal',
          transition: 'slide',
          backdropKey: 'anime',
        },
        {
          id: `scene-${baseId}-4`,
          label: 'Adegan 4 · Perspektif',
          narration: 'Kunci utamanya ada pada penyampaian cerita yang jujur, dekat, dan visual bergerak yang terasa alami.',
          visualPrompt: 'Komposisi editorial berirama dengan kedalaman ruang',
          durationSec: 12,
          cameraMotion: 'pan-right',
          transition: 'wipe',
          backdropKey: 'isometric',
        },
        {
          id: `scene-${baseId}-5`,
          label: 'Adegan 5 · Strategi',
          narration: 'Mulailah dengan satu sudut pandang kuat di awal, lalu bangun alur emosi secara bertahap di pertengahan video.',
          visualPrompt: 'Pergerakan kamera halus mengikuti alur narasi',
          durationSec: 12,
          cameraMotion: 'orbit-gentle',
          transition: 'dissolve',
          backdropKey: 'noir',
        },
        {
          id: `scene-${baseId}-6`,
          label: 'Adegan 6 · Eksekusi',
          narration: 'Padukan warna sinematik, musik latar yang seimbang, dan subtitle jelas agar penonton betah sampai akhir.',
          visualPrompt: 'Detail visual dengan pencahayaan atmosferik hangat',
          durationSec: 12,
          cameraMotion: 'pan-left',
          transition: 'zoom',
          backdropKey: 'jakarta',
        },
        {
          id: `scene-${baseId}-7`,
          label: 'Adegan 7 · Dampak',
          narration: `Dengan waktu unggah optimal sekitar ${topic.bestTime}, peluang interaksi dan simpan konten meningkat signifikan.`,
          visualPrompt: 'Transisi dinamis menuju klimaks visual',
          durationSec: 11,
          cameraMotion: 'zoom-out',
          transition: 'fade',
          backdropKey: 'editorial',
        },
        {
          id: `scene-${baseId}-8`,
          label: 'Adegan 8 · Penutup',
          narration: 'Simpan video ini sebagai referensi dan bagikan pendapatmu di kolom komentar sekarang.',
          visualPrompt: 'Penutup minimalis sinematik siap unggah',
          durationSec: 10,
          cameraMotion: 'zoom-in',
          transition: 'dissolve',
          backdropKey: 'documentary',
        },
      ],
      90,
      true,
    );

    setProject((prev) => ({
      ...prev,
      title: topic.title,
      prompt: topic.videoPrompt,
      platform: topic.platform,
      scenes,
      subtitles: buildSubtitlesFromScenes(scenes),
      caption: `${topic.hookIdea}\n\n${topic.summary}`,
      hashtags: topic.hashtags.length > 0 ? topic.hashtags : prev.hashtags,
      updatedAt: new Date().toISOString(),
    }));
    setActiveTab('video');
  };

  const handleSendToSchedule = (payload: { title: string; platform: SocialPlatform; caption: string }) => {
    setDraftSchedule(payload);
    setAnalyticsSubTab('schedule');
    setActiveTab('analytics');
  };

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-[#111317]">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/8 px-5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('home');
              setMobileMenuOpen(false);
            }}
            className="text-left text-sm font-bold tracking-tight text-[#f4f5f7] whitespace-nowrap shrink-0"
          >
            HM Creatife Studio
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu navigasi"
            className="rounded p-1.5 text-[#9ba1a6] hover:bg-white/8 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const isPayTab = item.id === 'payment';
            const Icon = isPayTab && isOwner ? ShieldCheck : item.icon;
            const label = isPayTab && isOwner ? 'Panel Owner' : item.label;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white/10 text-white'
                    : 'text-[#9ba1a6] hover:bg-white/5 hover:text-[#f4f5f7]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#e5484d]' : 'text-[#787f85]'}`} aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </span>
                {isPayTab && isOwner && pendingOwnerCount > 0 && (
                  <span className="font-mono text-[11px] font-semibold text-[#f5a623] tabular-nums">
                    {pendingOwnerCount}
                  </span>
                )}
                {isPayTab && !isOwner && !hasFullAccess && (
                  <span className="font-mono text-[11px] text-[#9ba1a6] tabular-nums">
                    {remainingCommands}/{FREE_COMMAND_LIMIT}
                  </span>
                )}
                {isPayTab && !isOwner && hasFullAccess && (
                  <span className="text-[11px] font-medium text-[#30a46c]">Aktif</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-white/8 p-4">
        <div
          data-testid="sidebar-mini-player"
          className="flex items-center justify-between gap-2 rounded-md border border-white/10 bg-[#15181c] px-2.5 py-2"
        >
          <button
            type="button"
            onClick={() => {
              setActiveTab('music');
              setMobileMenuOpen(false);
            }}
            className="min-w-0 flex-1 text-left"
          >
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#f4f5f7]">
              <Music2 className={`h-3 w-3 shrink-0 ${musicPlaying ? 'text-[#e5484d]' : 'text-[#9ba1a6]'}`} aria-hidden="true" />
              <span className="truncate">{activeMoodPreset.name}</span>
            </p>
            <p className="truncate text-[10px] text-[#787f85]">
              {musicPlaying ? 'Sedang diputar' : 'Musik Latar'}
            </p>
          </button>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleMusicPlay}
              aria-label={musicPlaying ? 'Jeda musik latar' : 'Putar musik latar'}
              className="flex h-7 w-7 items-center justify-center rounded bg-white/10 text-white hover:bg-[#e5484d] transition-colors"
            >
              {musicPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={nextMood}
              aria-label="Ganti suasana musik berikutnya"
              className="flex h-7 w-7 items-center justify-center rounded bg-white/5 text-[#9ba1a6] hover:bg-white/10 hover:text-white transition-colors"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[#9ba1a6]">
          <span className="flex items-center gap-2">
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            Mode Offline
          </span>
          <input
            type="checkbox"
            checked={manualOffline}
            onChange={(e) => setManualOffline(e.target.checked)}
            className="h-4 w-4 accent-[#e5484d]"
          />
        </label>
        <PWAInstallButton />
        <p className="text-[11px] leading-snug text-[#787f85] tabular-nums" data-testid="sidebar-autosave-status">
          Tersimpan otomatis · {formatSavedClock(lastSavedAt)}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0e1013] text-[#f4f5f7] lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      {/* Desktop Sidebar */}
      <aside className="hidden border-r border-white/8 lg:sticky lg:top-0 lg:block lg:h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi">
          <div className="w-64 border-r border-white/10 shadow-2xl">{renderSidebarContent()}</div>
          <button
            type="button"
            aria-label="Tutup latar menu"
            className="flex-1 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-col">
        {/* Contextual Top Header Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-white/8 bg-[#0e1013]/95 px-4 backdrop-blur lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="flex h-10 w-10 items-center justify-center rounded-md text-[#9ba1a6] hover:bg-white/8 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
              <span className="truncate font-semibold text-[#f4f5f7] whitespace-nowrap lg:hidden">
                HM Creatife Studio
              </span>
              <span className="hidden text-[#787f85] whitespace-nowrap lg:inline">
                HM Creatife Studio
              </span>
              <span className="hidden text-[#787f85] sm:inline" aria-hidden="true">/</span>
              <span className="hidden truncate font-medium text-[#f4f5f7] sm:inline">{activeNavLabel}</span>
            </div>
          </div>

          <div className="relative flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="access-status-button"
              onClick={() => (isOwner ? setActiveTab('payment') : openPaymentModal())}
              className={`hidden h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap sm:flex ${
                hasFullAccess
                  ? 'border-[#30a46c]/35 bg-[#30a46c]/10 text-[#8ee3b7] hover:bg-[#30a46c]/15'
                  : accessStatus === 'pending'
                    ? 'border-[#f5a623]/35 bg-[#f5a623]/10 text-[#ffd28a] hover:bg-[#f5a623]/15'
                    : 'border-white/12 bg-[#15181c] text-[#f4f5f7] hover:bg-white/10'
              }`}
            >
              {isOwner ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Owner{pendingOwnerCount > 0 ? ` (${pendingOwnerCount})` : ''}</span>
                </>
              ) : hasFullAccess ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Akses Penuh</span>
                </>
              ) : accessStatus === 'pending' ? (
                <span>Menunggu Konfirmasi</span>
              ) : (
                <span className="tabular-nums">
                  Sisa {remainingCommands}/{FREE_COMMAND_LIMIT} · Aktivasi
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              aria-expanded={notifOpen}
              aria-label={`Notifikasi pintar${unreadCount > 0 ? `, ${unreadCount} belum dibaca` : ''}`}
              className="flex h-9 items-center gap-1.5 rounded-md border border-white/10 bg-[#15181c] px-2.5 text-xs font-medium text-[#f4f5f7] transition-colors hover:bg-white/10 whitespace-nowrap"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 && <span className="font-mono text-[#e5484d] tabular-nums">{unreadCount}</span>}
            </button>

            {activeTab === 'video' && (
              <button
                type="button"
                onClick={() => setExportModalOpen(true)}
                className="flex h-9 items-center gap-1.5 rounded-md bg-[#e5484d] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#d1343c] whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Ekspor HD
              </button>
            )}

            {notifOpen && (
              <div
                role="region"
                aria-label="Daftar notifikasi pintar"
                className="absolute right-0 top-11 z-40 w-80 rounded-lg border border-white/12 bg-[#15181c] shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
                  <span className="text-xs font-semibold text-[#f4f5f7]">Notifikasi Pintar</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="text-[11px] text-[#9ba1a6] hover:text-white"
                    >
                      Tandai dibaca
                    </button>
                  )}
                </div>
                <div className="max-h-72 divide-y divide-white/8 overflow-y-auto">
                  {notifications.map((n) => (
                    <div key={n.id} className={`p-3.5 ${n.read ? 'opacity-70' : 'bg-white/[0.02]'}`}>
                      <p className="text-[11px] text-[#9ba1a6]">
                        {n.platform} · {n.timeLabel}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-[#f4f5f7]">{n.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#9ba1a6]">{n.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Offline Banner (only shown when actually offline) */}
        {isOffline && (
          <div
            role="status"
            data-testid="offline-banner"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f5a623]/25 bg-[#f5a623]/10 px-4 py-2 text-xs text-[#ffd28a] lg:px-6"
          >
            <span>
              Mode Offline aktif — semua proyek tersimpan lokal. Fitur editor video, poster manual, jadwal, dan penulisan naskah tetap berjalan penuh.
            </span>
            {manualOffline && browserOnline && (
              <button
                type="button"
                onClick={() => setManualOffline(false)}
                className="font-medium text-white underline underline-offset-2 whitespace-nowrap"
              >
                Kembali Online
              </button>
            )}
          </div>
        )}

        {/* Command quota feedback banner */}
        {lastCommandNotice && !hasFullAccess && (
          <div
            role="status"
            data-testid="command-quota-banner"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#15181c] px-4 py-2 text-xs text-[#d4d8dd] lg:px-6"
          >
            <span>{lastCommandNotice}</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => openPaymentModal()}
                className="font-medium text-[#e5484d] underline underline-offset-2 hover:text-[#ff787c] whitespace-nowrap"
              >
                Aktivasi Rp 20.000
              </button>
              <button
                type="button"
                aria-label="Tutup pemberitahuan kuota"
                onClick={clearCommandNotice}
                className="text-[#9ba1a6] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active Workspace */}
        <main className="flex-1">
          {activeTab === 'home' && (
            <HomeWelcomeView
              onNavigate={setActiveTab}
              lastSavedAt={lastSavedAt}
              projectTitle={project.title}
              academicTitle={academicDoc.title}
              sceneCount={project.scenes.length}
              citationCount={academicDoc.citations.length}
              onDownloadBackup={handleDownloadBackup}
              onImportBackup={handleImportBackup}
              backupFeedback={backupFeedback}
            />
          )}
          {activeTab === 'i2v' && <ImageToVideoView />}
          {activeTab === 'video' && (
            <VideoStudioView
              project={project}
              setProject={setProject}
              isOffline={isOffline}
              exportModalOpen={exportModalOpen}
              setExportModalOpen={setExportModalOpen}
              onSendToSchedule={handleSendToSchedule}
            />
          )}
          {activeTab === 'trends' && (
            <TrendsIdeasView
              topics={topics}
              setTopics={setTopics}
              isOffline={isOffline}
              onUseTopicInStudio={(topic) => void handleUseTopicInStudio(topic)}
              onSendToSchedule={handleSendToSchedule}
            />
          )}
          {activeTab === 'content' && (
            <ContentStudioView
              posterConfig={posterConfig}
              setPosterConfig={setPosterConfig}
              userLogoUrl={project.branding.logoDataUrl}
              isOffline={isOffline}
              onSendToSchedule={handleSendToSchedule}
            />
          )}
          {activeTab === 'analytics' && (
            <AnalyticsScheduleView
              analyticsRows={analyticsRows}
              setAnalyticsRows={setAnalyticsRows}
              scheduledPosts={scheduledPosts}
              setScheduledPosts={setScheduledPosts}
              initialSubTab={analyticsSubTab}
              draftSchedule={draftSchedule}
              onClearDraftSchedule={() => setDraftSchedule(null)}
            />
          )}
          {activeTab === 'academic' && (
            <AcademicView doc={academicDoc} setDoc={setAcademicDoc} isOffline={isOffline} />
          )}
          {activeTab === 'books' && (
            <BookStudioView book={bookProject} setBook={setBookProject} isOffline={isOffline} />
          )}
          {activeTab === 'learning' && (
            <LearningCompanionView
              notes={studyNotes}
              setNotes={setStudyNotes}
              flashcards={flashcards}
              setFlashcards={setFlashcards}
              activityPlans={activityPlans}
              setActivityPlans={setActivityPlans}
              isOffline={isOffline}
            />
          )}
          {activeTab === 'journals' && (
            <JournalLibraryView
              savedJournals={savedJournals}
              setSavedJournals={setSavedJournals}
              onAddCitationToAcademic={handleAddCitationFromLibrary}
              isOffline={isOffline}
            />
          )}
          {activeTab === 'games' && <EduGamesView />}
          {activeTab === 'tv' && <TvChannelsView />}
          {activeTab === 'daily' && (
            <DailyLifeHubView
              tasks={dailyTasks}
              setTasks={setDailyTasks}
              shopping={shoppingList}
              setShopping={setShoppingList}
              budget={budgetEntries}
              setBudget={setBudgetEntries}
            />
          )}
          {activeTab === 'integrations' && (
            <IntegrationsHubView
              project={project}
              academicDoc={academicDoc}
              analyticsRows={analyticsRows}
              scheduledPosts={scheduledPosts}
              cadSettings={cadSettings}
              setCadSettings={setCadSettings}
            />
          )}
          {activeTab === 'music' && <MusicStudioView isOffline={isOffline} />}
          {activeTab === 'ai-hub' && <AiEcosystemView />}
          {activeTab === 'payment' && <AccessOwnerView />}
        </main>
      </div>

      <PaymentModal />
    </div>
  );
}

export default App;
