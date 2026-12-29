import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Circle,
  ClipboardList,
  Compass,
  Download,
  ExternalLink,
  Globe2,
  GraduationCap,
  Layers,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAccess } from '../contexts/AccessContext';
import {
  KNOWLEDGE_CATEGORIES,
  MASTER_HANDBOOK_SECTIONS,
  WORLD_LIBRARY_RESOURCES,
  type KnowledgeCategory,
} from '../data/knowledgeHubData';
import type {
  ActivityPlan,
  GroundedSource,
  StudyFlashcard,
  StudyNote,
} from '../types/studio';
import { postJson } from '../utils/api';
import { downloadTextFile, slugifyFilename } from '../utils/videoExporter';
import { ToolGuideBar } from './ToolGuideBar';

interface LearningCompanionViewProps {
  notes: StudyNote[];
  setNotes: React.Dispatch<React.SetStateAction<StudyNote[]>>;
  flashcards: StudyFlashcard[];
  setFlashcards: React.Dispatch<React.SetStateAction<StudyFlashcard[]>>;
  activityPlans: ActivityPlan[];
  setActivityPlans: React.Dispatch<React.SetStateAction<ActivityPlan[]>>;
  isOffline: boolean;
}

type LearnSubTab = 'tanya' | 'pedoman' | 'belajar' | 'perpustakaan';
type StudyMode = 'tanya' | 'rangkum' | 'kuis' | 'panduan';

const STUDY_MODES: Array<{ id: StudyMode; label: string }> = [
  { id: 'tanya', label: 'Tanya Guru AI' },
  { id: 'rangkum', label: 'Rangkum Materi' },
  { id: 'kuis', label: 'Buat Latihan & Kuis' },
  { id: 'panduan', label: 'Pedoman Aktivitas' },
];

const QUICK_PROMPTS = [
  'Jelaskan hukum Newton I, II, III dengan contoh kehidupan sehari-hari',
  'Bagaimana cara membuat video edukasi 1,5 menit yang menarik untuk pemula?',
  'Rumus dan langkah menyusun rumusan masalah skripsi yang kuat',
  'Cara menulis buku non-fiksi pertama dari nol hingga siap terbit',
];

function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.62);
  } catch {
    // ignore audio block
  }
}

export const LearningCompanionView: React.FC<LearningCompanionViewProps> = ({
  notes,
  setNotes,
  flashcards,
  setFlashcards,
  activityPlans,
  setActivityPlans,
  isOffline,
}) => {
  const { consumeCommand } = useAccess();
  const [subTab, setSubTab] = useState<LearnSubTab>('tanya');

  // Q&A state
  const [question, setQuestion] = useState('');
  const [mode, setMode] = useState<StudyMode>('tanya');
  const [level, setLevel] = useState('Pelajar / Mahasiswa');
  const [loadingStudy, setLoadingStudy] = useState(false);
  const [currentAnswer, setCurrentAnswer] = useState<{
    question: string;
    mode: StudyMode;
    answer: string;
    sources: GroundedSource[];
  } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  // Handbook & Activity Planner state
  const [activeHandbookId, setActiveHandbookId] = useState(MASTER_HANDBOOK_SECTIONS[0].id);
  const [checkedGuideItems, setCheckedGuideItems] = useState<Record<string, boolean>>({});
  const [goalInput, setGoalInput] = useState('');
  const [timeframeInput, setTimeframeInput] = useState('1 Minggu');
  const [loadingPlan, setLoadingPlan] = useState(false);

  // Flashcards & Pomodoro state
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [newSubject, setNewSubject] = useState('Umum');
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');
  const [pomoMode, setPomoMode] = useState<'focus' | 'break'>('focus');
  const [pomoSec, setPomoSec] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);

  // Library search state
  const [libCategory, setLibCategory] = useState<KnowledgeCategory>('all');
  const [libQuery, setLibQuery] = useState('');

  useEffect(() => {
    if (!pomoRunning) return;
    const id = window.setInterval(() => {
      setPomoSec((prev) => {
        if (prev <= 1) {
          playSoftChime();
          const nextMode = pomoMode === 'focus' ? 'break' : 'focus';
          setPomoMode(nextMode);
          setPomoRunning(false);
          return nextMode === 'focus' ? 25 * 60 : 5 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomoRunning, pomoMode]);

  const activeHandbook = useMemo(
    () => MASTER_HANDBOOK_SECTIONS.find((s) => s.id === activeHandbookId) ?? MASTER_HANDBOOK_SECTIONS[0],
    [activeHandbookId],
  );

  const filteredLibraries = useMemo(() => {
    const q = libQuery.trim().toLowerCase();
    return WORLD_LIBRARY_RESOURCES.filter((item) => {
      const catOk = libCategory === 'all' || item.category === libCategory;
      const textOk =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.provider.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [libCategory, libQuery]);

  const activeCard = flashcards[cardIndex % Math.max(1, flashcards.length)] ?? null;
  const masteredCount = useMemo(() => flashcards.filter((c) => c.mastered).length, [flashcards]);

  const handleAskStudyAi = async (customPrompt?: string) => {
    const finalQuestion = (customPrompt ?? question).trim();
    if (!finalQuestion) {
      setFeedback({ type: 'error', text: 'Tuliskan pertanyaan atau materi yang ingin dipelajari.' });
      return;
    }
    if (isOffline) {
      setFeedback({
        type: 'error',
        text: 'Mode Offline aktif. Buka tab Pedoman Aktivitas atau Catatan & Kartu Belajar untuk belajar tanpa internet.',
      });
      return;
    }
    const allowed = await consumeCommand('Tanya Teman Belajar AI');
    if (!allowed) return;

    setLoadingStudy(true);
    setFeedback(null);
    if (customPrompt) setQuestion(customPrompt);
    try {
      const res = await postJson<{ answer: string; sources: GroundedSource[] }>('/api/ai/study', {
        question: finalQuestion,
        mode,
        level,
      });
      setCurrentAnswer({
        question: finalQuestion,
        mode,
        answer: res.answer,
        sources: res.sources ?? [],
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menghubungi Teman Belajar AI.',
      });
    } finally {
      setLoadingStudy(false);
    }
  };

  const handleSaveCurrentNote = () => {
    if (!currentAnswer) return;
    const entry: StudyNote = {
      id: `note-${Date.now()}`,
      question: currentAnswer.question,
      mode: currentAnswer.mode,
      answer: currentAnswer.answer,
      sources: currentAnswer.sources,
      createdAt: new Date().toISOString(),
    };
    setNotes((prev) => [entry, ...prev].slice(0, 40));
    setFeedback({ type: 'info', text: 'Catatan belajar otomatis tersimpan di perangkat Anda.' });
  };

  const handleCreateActivityPlan = async () => {
    const goal = goalInput.trim();
    if (!goal) {
      setFeedback({ type: 'error', text: 'Tuliskan tujuan aktivitas atau belajar Anda terlebih dahulu.' });
      return;
    }
    if (isOffline) {
      setFeedback({ type: 'error', text: 'Mode Offline aktif. Pedoman dasar tetap bisa Anda baca dan centang di samping.' });
      return;
    }
    const allowed = await consumeCommand('Buat Pedoman Aktivitas AI');
    if (!allowed) return;
    setLoadingPlan(true);
    setFeedback(null);
    try {
      const res = await postJson<{
        data: {
          title: string;
          strategy: string;
          steps: Array<{ phase: string; action: string; duration: string; output: string }>;
        };
      }>('/api/ai/activity-plan', { goal, timeframe: timeframeInput });
      const plan: ActivityPlan = {
        id: `plan-${Date.now()}`,
        goal,
        timeframe: timeframeInput,
        title: res.data.title,
        strategy: res.data.strategy,
        steps: res.data.steps ?? [],
        completedIndices: [],
        createdAt: new Date().toISOString(),
      };
      setActivityPlans((prev) => [plan, ...prev].slice(0, 12));
      setGoalInput('');
      setFeedback({ type: 'info', text: `Pedoman aktivitas "${plan.title}" siap dijalankan.` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyusun rencana aktivitas.',
      });
    } finally {
      setLoadingPlan(false);
    }
  };

  const togglePlanStep = (planId: string, stepIdx: number) => {
    setActivityPlans((prev) =>
      prev.map((p) => {
        if (p.id !== planId) return p;
        const exists = p.completedIndices.includes(stepIdx);
        return {
          ...p,
          completedIndices: exists
            ? p.completedIndices.filter((i) => i !== stepIdx)
            : [...p.completedIndices, stepIdx],
        };
      }),
    );
  };

  const handleAddFlashcard = () => {
    if (!newFront.trim() || !newBack.trim()) return;
    const card: StudyFlashcard = {
      id: `fc-${Date.now()}`,
      subject: newSubject.trim() || 'Umum',
      front: newFront.trim(),
      back: newBack.trim(),
      mastered: false,
    };
    setFlashcards((prev) => [...prev, card]);
    setNewFront('');
    setNewBack('');
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const exportHandbookTxt = () => {
    const text = [
      `PEDOMAN: ${activeHandbook.title.toUpperCase()}`,
      activeHandbook.summary,
      '',
      ...activeHandbook.steps.map((st) => `${st.heading}\n${st.detail}`),
      '',
      'CHECKLIST KUALITAS:',
      ...activeHandbook.checklist.map((c) => `[ ] ${c}`),
    ].join('\n\n');
    downloadTextFile(text, `pedoman-${slugifyFilename(activeHandbook.title, 'hm')}.txt`);
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 p-5 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Teman Belajar &amp; Ilmu Dunia</h1>
          <p className="mt-1 text-sm text-[#9ba1a6]">
            Tanya apa saja dengan rujukan web langsung, baca pedoman semua aktivitas, latih ingatan dengan flashcard &amp; Pomodoro, dan akses 20 perpustakaan gratis dunia.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#9ba1a6] tabular-nums shrink-0">
          <GraduationCap className="h-4 w-4 text-[#e5484d]" aria-hidden="true" />
          <span>{notes.length} catatan · {masteredCount}/{flashcards.length} kartu paham</span>
        </div>
      </div>

      <ToolGuideBar
        title="Teman Belajar & Pedoman Aktivitas"
        summary="Pendamping belajar lengkap untuk pelajar, mahasiswa, guru, dan kreator di semua bidang ilmu."
        steps={[
          'Gunakan tab Tanya & Cari Dunia untuk menanyakan pelajaran, video editing, skripsi, atau keterampilan apa pun dengan sumber web langsung.',
          'Buka Pedoman Aktivitas untuk panduan langkah demi langkah atau buat rencana belajar/kegiatan pribadi.',
          'Simpan poin penting ke Catatan & Kartu Belajar, lalu gunakan timer Pomodoro untuk belajar tenang dan fokus.',
        ]}
        outputs={['Catatan lokal', 'Checklist .TXT', 'Sumber Web']}
      />

      {/* Sub-tab navigation */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {(
          [
            { id: 'tanya', label: 'Tanya & Cari Dunia', icon: Sparkles },
            { id: 'pedoman', label: 'Pedoman Aktivitas', icon: Compass },
            { id: 'belajar', label: 'Catatan & Kartu Belajar', icon: Layers },
            { id: 'perpustakaan', label: 'Perpustakaan Dunia', icon: Globe2 },
          ] as Array<{ id: LearnSubTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'border-[#e5484d]/60 bg-[#e5484d]/15 text-white'
                  : 'border-white/10 bg-[#15181c] text-[#9ba1a6] hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-md border px-4 py-2.5 text-xs ${
            feedback.type === 'error'
              ? 'border-[#e5484d]/40 bg-[#e5484d]/10 text-[#ff9fa2]'
              : 'border-[#30a46c]/40 bg-[#30a46c]/10 text-[#8ee3b7]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 1: TANYA & CARI DUNIA */}
      {subTab === 'tanya' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            <div className="space-y-3 rounded-lg border border-white/10 bg-[#15181c] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">Tanyakan Ilmu Apa Pun</span>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  aria-label="Tingkat belajar"
                  className="rounded-md border border-white/12 bg-[#0e1013] px-2.5 py-1 text-xs text-[#f4f5f7]"
                >
                  <option value="SD / Pemula">SD / Pemula</option>
                  <option value="SMP / SMA">SMP / SMA</option>
                  <option value="Pelajar / Mahasiswa">Pelajar / Mahasiswa</option>
                  <option value="Guru / Dosen / Praktisi">Guru / Dosen / Praktisi</option>
                  <option value="Umum / Kreator">Umum / Kreator</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {STUDY_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      mode === m.id
                        ? 'border-[#e5484d]/60 bg-[#e5484d]/20 text-white'
                        : 'border-white/10 bg-[#0e1013] text-[#9ba1a6] hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                rows={4}
                placeholder="Contoh: Jelaskan fotosintesis secara mudah, atau langkah mengedit video agar sinematik, atau cara menyusun Bab II skripsi..."
                className="w-full rounded-md border border-white/12 bg-[#0e1013] p-3 text-sm text-[#f4f5f7] placeholder:text-[#646b72] focus:border-[#e5484d]/70 focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] text-[#787f85]">
                  Terhubung pencarian web langsung untuk fakta &amp; referensi akurat.
                </p>
                <button
                  type="button"
                  disabled={loadingStudy}
                  onClick={() => void handleAskStudyAi()}
                  className="flex items-center gap-2 rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#d1343c] disabled:opacity-60"
                >
                  {loadingStudy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  {loadingStudy ? 'Mencari & Menjelaskan...' : 'Tanya Sekarang'}
                </button>
              </div>
            </div>

            {currentAnswer && (
              <article className="space-y-4 rounded-lg border border-white/10 bg-[#15181c] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-3">
                  <div>
                    <p className="text-[11px] text-[#ffd28a]">Jawaban Teman Belajar · {level}</p>
                    <h2 className="mt-0.5 text-sm font-semibold text-white">{currentAnswer.question}</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveCurrentNote}
                      className="flex items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-white/10"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      Simpan Catatan
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          `${currentAnswer.question}\n\n${currentAnswer.answer}`,
                          `catatan-${slugifyFilename(currentAnswer.question, 'belajar')}.txt`,
                        )
                      }
                      className="flex items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-white/10"
                    >
                      <Download className="h-3.5 w-3.5" />
                      .TXT
                    </button>
                  </div>
                </div>

                <div className="whitespace-pre-wrap text-sm leading-relaxed text-[#e2e5ea]">
                  {currentAnswer.answer}
                </div>

                {currentAnswer.sources.length > 0 && (
                  <div className="border-t border-white/8 pt-3">
                    <p className="mb-2 text-[11px] font-medium text-[#9ba1a6]">Sumber Rujukan Web:</p>
                    <div className="flex flex-wrap gap-2">
                      {currentAnswer.sources.map((src, idx) => (
                        <a
                          key={`${src.url}-${idx}`}
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-white/10 bg-[#0e1013] px-2.5 py-1 text-[11px] text-[#ffd28a] hover:border-white/25 hover:text-white"
                        >
                          <span className="max-w-[220px] truncate">{src.title || src.url}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            )}
          </div>

          <aside className="space-y-4">
            <div className="rounded-lg border border-white/10 bg-[#15181c] p-4 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9ba1a6]">Contoh Pertanyaan Cepat</h2>
              <div className="space-y-2">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    onClick={() => void handleAskStudyAi(qp)}
                    className="w-full rounded-md border border-white/8 bg-[#0e1013] px-3 py-2.5 text-left text-xs leading-relaxed text-[#c7cdd4] transition-colors hover:border-white/20 hover:text-white"
                  >
                    {qp}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-white/10 bg-[#15181c] p-4 space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9ba1a6]">Catatan Terakhir ({notes.length})</h2>
              {notes.length === 0 ? (
                <p className="text-xs text-[#787f85]">Belum ada catatan tersimpan. Klik "Simpan Catatan" setelah bertanya.</p>
              ) : (
                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {notes.slice(0, 6).map((note) => (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() =>
                        setCurrentAnswer({
                          question: note.question,
                          mode: note.mode,
                          answer: note.answer,
                          sources: note.sources,
                        })
                      }
                      className="w-full rounded-md border border-white/8 bg-[#0e1013] p-2.5 text-left hover:border-white/20"
                    >
                      <p className="line-clamp-2 text-xs font-medium text-[#f4f5f7]">{note.question}</p>
                      <p className="mt-1 text-[10px] text-[#787f85]">
                        {new Date(note.createdAt).toLocaleDateString('id-ID')}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* TAB 2: PEDOMAN AKTIVITAS */}
      {subTab === 'pedoman' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {MASTER_HANDBOOK_SECTIONS.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveHandbookId(sec.id)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                    activeHandbookId === sec.id
                      ? 'border-[#e5484d]/60 bg-[#e5484d]/15 text-white'
                      : 'border-white/10 bg-[#15181c] text-[#9ba1a6] hover:text-white'
                  }`}
                >
                  {sec.domain}
                </button>
              ))}
            </div>

            <article className="space-y-5 rounded-lg border border-white/10 bg-[#15181c] p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-4">
                <div>
                  <p className="text-xs text-[#ffd28a]">Pedoman Dasar · {activeHandbook.domain}</p>
                  <h2 className="mt-1 text-xl font-semibold text-white">{activeHandbook.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#9ba1a6]">{activeHandbook.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={exportHandbookTxt}
                  className="flex items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh Pedoman (.txt)
                </button>
              </div>

              <div className="space-y-3">
                {activeHandbook.steps.map((st) => (
                  <div key={st.heading} className="rounded-md border border-white/8 bg-[#0e1013] p-4">
                    <h3 className="text-sm font-semibold text-[#f4f5f7]">{st.heading}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#c7cdd4]">{st.detail}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2 border-t border-white/8 pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9ba1a6]">Checklist Pelaksanaan</h3>
                {activeHandbook.checklist.map((item, idx) => {
                  const key = `${activeHandbook.id}-${idx}`;
                  const checked = !!checkedGuideItems[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setCheckedGuideItems((prev) => ({ ...prev, [key]: !prev[key] }))}
                      className="flex w-full items-center gap-2.5 rounded-md border border-white/8 bg-[#0e1013] px-3 py-2 text-left text-xs text-[#e2e5ea] hover:border-white/20"
                    >
                      {checked ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#30a46c]" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-[#646b72]" />
                      )}
                      <span className={checked ? 'line-through text-[#787f85]' : ''}>{item}</span>
                    </button>
                  );
                })}
              </div>
            </article>
          </div>

          {/* Perencana Aktivitas Otomatis */}
          <aside className="space-y-4">
            <div className="space-y-3 rounded-lg border border-white/10 bg-[#15181c] p-5">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-[#e5484d]" />
                <h2 className="text-sm font-semibold text-white">Rancang Pedoman Aktivitas AI</h2>
              </div>
              <p className="text-xs text-[#9ba1a6]">
                Tuliskan tujuan apa pun — ujian, acara kampus, produksi video, atau proyek buku — agar tersusun langkah terukur.
              </p>
              <textarea
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                rows={3}
                placeholder="Misal: Lulus sidang skripsi dalam 2 minggu atau membuat 5 video edukasi..."
                className="w-full rounded-md border border-white/12 bg-[#0e1013] p-2.5 text-xs text-[#f4f5f7] placeholder:text-[#646b72] focus:border-[#e5484d]/70 focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <select
                  value={timeframeInput}
                  onChange={(e) => setTimeframeInput(e.target.value)}
                  aria-label="Rentang waktu rencana"
                  className="flex-1 rounded-md border border-white/12 bg-[#0e1013] px-2.5 py-2 text-xs text-[#f4f5f7]"
                >
                  <option value="1 Hari">1 Hari</option>
                  <option value="3 Hari">3 Hari</option>
                  <option value="1 Minggu">1 Minggu</option>
                  <option value="2 Minggu">2 Minggu</option>
                  <option value="1 Bulan">1 Bulan</option>
                </select>
                <button
                  type="button"
                  disabled={loadingPlan}
                  onClick={() => void handleCreateActivityPlan()}
                  className="flex items-center gap-1.5 rounded-md bg-[#e5484d] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#d1343c] disabled:opacity-60 whitespace-nowrap"
                >
                  {loadingPlan ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  Buat Rencana
                </button>
              </div>
            </div>

            {activityPlans.map((plan) => (
              <div key={plan.id} className="space-y-3 rounded-lg border border-white/10 bg-[#15181c] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-[#ffd28a]">{plan.timeframe}</p>
                    <h3 className="text-sm font-semibold text-white">{plan.title}</h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Hapus rencana"
                    onClick={() => setActivityPlans((prev) => prev.filter((p) => p.id !== plan.id))}
                    className="rounded p-1 text-[#787f85] hover:bg-white/10 hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-[#9ba1a6]">{plan.strategy}</p>
                <div className="space-y-1.5">
                  {plan.steps.map((st, idx) => {
                    const done = plan.completedIndices.includes(idx);
                    return (
                      <button
                        key={`${plan.id}-${idx}`}
                        type="button"
                        onClick={() => togglePlanStep(plan.id, idx)}
                        className="flex w-full items-start gap-2 rounded-md border border-white/8 bg-[#0e1013] p-2.5 text-left hover:border-white/20"
                      >
                        {done ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#30a46c]" />
                        ) : (
                          <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#646b72]" />
                        )}
                        <div className="min-w-0">
                          <p className={`text-xs font-medium ${done ? 'line-through text-[#787f85]' : 'text-[#f4f5f7]'}`}>
                            {st.phase} · <span className="text-[#9ba1a6]">{st.duration}</span>
                          </p>
                          <p className="text-[11px] text-[#9ba1a6]">{st.action}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </aside>
        </div>
      )}

      {/* TAB 3: CATATAN & KARTU BELAJAR + POMODORO */}
      {subTab === 'belajar' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            {activeCard && (
              <div className="space-y-4 rounded-lg border border-white/10 bg-[#15181c] p-6">
                <div className="flex items-center justify-between text-xs text-[#9ba1a6] tabular-nums">
                  <span>Kartu { (cardIndex % flashcards.length) + 1 } dari {flashcards.length} · {activeCard.subject}</span>
                  <span className={activeCard.mastered ? 'text-[#8ee3b7]' : 'text-[#ffd28a]'}>
                    {activeCard.mastered ? 'Sudah Paham' : 'Sedang Dipelajari'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setCardFlipped((f) => !f)}
                  className="flex min-h-[190px] w-full flex-col items-center justify-center rounded-lg border border-white/12 bg-[#0e1013] p-6 text-center transition-colors hover:border-white/25"
                >
                  <p className="mb-2 text-[11px] uppercase tracking-wider text-[#9ba1a6]">
                    {cardFlipped ? 'Jawaban' : 'Pertanyaan (Klik untuk Balik)'}
                  </p>
                  <p className="max-w-lg text-base font-medium leading-relaxed text-white">
                    {cardFlipped ? activeCard.back : activeCard.front}
                  </p>
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCardFlipped(false);
                      setCardIndex((i) => (i + 1) % flashcards.length);
                    }}
                    className="rounded-md border border-white/12 bg-white/5 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10"
                  >
                    Kartu Berikutnya
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setFlashcards((prev) =>
                          prev.map((c) => (c.id === activeCard.id ? { ...c, mastered: !c.mastered } : c)),
                        );
                      }}
                      className="flex items-center gap-1.5 rounded-md bg-[#30a46c]/20 px-3.5 py-2 text-xs font-medium text-[#8ee3b7] hover:bg-[#30a46c]/30"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {activeCard.mastered ? 'Tandai Ulangi' : 'Sudah Paham'}
                    </button>
                    {flashcards.length > 1 && (
                      <button
                        type="button"
                        aria-label="Hapus kartu"
                        onClick={() => {
                          setFlashcards((prev) => prev.filter((c) => c.id !== activeCard.id));
                          setCardFlipped(false);
                          setCardIndex(0);
                        }}
                        className="rounded-md border border-white/10 p-2 text-[#9ba1a6] hover:bg-white/10 hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-3 rounded-lg border border-white/10 bg-[#15181c] p-5">
              <h2 className="text-sm font-semibold text-white">Tambah Kartu Belajar Baru</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="Mata pelajaran / topik"
                  className="rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white placeholder:text-[#646b72]"
                />
                <input
                  value={newFront}
                  onChange={(e) => setNewFront(e.target.value)}
                  placeholder="Pertanyaan di sisi depan"
                  className="rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white placeholder:text-[#646b72]"
                />
              </div>
              <textarea
                value={newBack}
                onChange={(e) => setNewBack(e.target.value)}
                rows={2}
                placeholder="Jawaban singkat & jelas di sisi belakang"
                className="w-full rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white placeholder:text-[#646b72]"
              />
              <button
                type="button"
                onClick={handleAddFlashcard}
                className="flex items-center gap-1.5 rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c]"
              >
                <Plus className="h-3.5 w-3.5" />
                Simpan Kartu
              </button>
            </div>
          </div>

          <aside className="space-y-4">
            {/* Pomodoro Focus Timer */}
            <div className="space-y-4 rounded-lg border border-white/10 bg-[#15181c] p-5 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#ffd28a]">
                {pomoMode === 'focus' ? 'Sesi Fokus Belajar' : 'Istirahat Singkat'}
              </p>
              <p className="font-mono text-5xl font-bold tracking-tight text-white tabular-nums">
                {formatTimer(pomoSec)}
              </p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setPomoRunning((r) => !r)}
                  className="flex items-center gap-1.5 rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c]"
                >
                  {pomoRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {pomoRunning ? 'Jeda' : 'Mulai'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPomoRunning(false);
                    setPomoSec(pomoMode === 'focus' ? 25 * 60 : 5 * 60);
                  }}
                  className="flex items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-3 py-2 text-xs text-[#f4f5f7] hover:bg-white/10"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Ulang
                </button>
              </div>
              <div className="flex justify-center gap-2 border-t border-white/8 pt-3 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setPomoRunning(false);
                    setPomoMode('focus');
                    setPomoSec(25 * 60);
                  }}
                  className={`rounded px-2.5 py-1 ${pomoMode === 'focus' ? 'bg-white/15 text-white' : 'text-[#9ba1a6]'}`}
                >
                  Fokus 25m
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPomoRunning(false);
                    setPomoMode('break');
                    setPomoSec(5 * 60);
                  }}
                  className={`rounded px-2.5 py-1 ${pomoMode === 'break' ? 'bg-white/15 text-white' : 'text-[#9ba1a6]'}`}
                >
                  Istirahat 5m
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-white/10 bg-[#15181c] p-4 space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9ba1a6]">Riwayat Catatan ({notes.length})</h2>
              {notes.length === 0 ? (
                <p className="text-xs text-[#787f85]">Simpan jawaban dari Teman Belajar untuk membacanya kembali di sini secara offline.</p>
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {notes.map((n) => (
                    <div key={n.id} className="rounded-md border border-white/8 bg-[#0e1013] p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-medium text-white">{n.question}</p>
                        <button
                          type="button"
                          aria-label="Hapus catatan"
                          onClick={() => setNotes((prev) => prev.filter((item) => item.id !== n.id))}
                          className="text-[#787f85] hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-1.5 line-clamp-3 text-[11px] text-[#9ba1a6]">{n.answer}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* TAB 4: PERPUSTAKAAN DUNIA */}
      {subTab === 'perpustakaan' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-lg border border-white/10 bg-[#15181c] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {KNOWLEDGE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setLibCategory(cat.id)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                    libCategory === cat.id
                      ? 'border-[#e5484d]/60 bg-[#e5484d]/20 text-white'
                      : 'border-white/10 bg-[#0e1013] text-[#9ba1a6] hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#787f85]" />
              <input
                value={libQuery}
                onChange={(e) => setLibQuery(e.target.value)}
                placeholder="Cari sumber ilmu..."
                className="w-full rounded-md border border-white/12 bg-[#0e1013] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-[#646b72]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredLibraries.map((res) => {
              const targetUrl =
                libQuery.trim() && res.searchUrlTemplate
                  ? res.searchUrlTemplate.replace('{q}', encodeURIComponent(libQuery.trim()))
                  : res.url;
              return (
                <article
                  key={res.id}
                  className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#15181c] p-4 hover:border-white/20"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-white">{res.name}</h3>
                        <p className="text-[11px] text-[#787f85]">{res.provider}</p>
                      </div>
                      <BookOpen className="h-4 w-4 shrink-0 text-[#787f85]" aria-hidden="true" />
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#9ba1a6]">{res.description}</p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-white/8 pt-3">
                    <a
                      href={targetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#e5484d] hover:text-[#ff787c]"
                    >
                      {libQuery.trim() && res.searchUrlTemplate ? 'Cari Langsung' : 'Buka Perpustakaan'}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
