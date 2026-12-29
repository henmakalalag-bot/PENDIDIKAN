import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  Download,
  FileText,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useAccess } from '../contexts/AccessContext';
import type { BookChapter, BookGenre, BookProject } from '../types/studio';
import { postJson } from '../utils/api';
import {
  countBookStats,
  downloadBookMarkdown,
  exportBookDocx,
} from '../utils/bookExporter';
import { ToolGuideBar } from './ToolGuideBar';

interface BookStudioViewProps {
  book: BookProject;
  setBook: React.Dispatch<React.SetStateAction<BookProject>>;
  isOffline: boolean;
}

const GENRE_OPTIONS: BookGenre[] = [
  'Buku Pelajaran / Modul',
  'Non-Fiksi & Referensi',
  'Panduan Praktis & SOP',
  'Fiksi / Novel Edukasi',
  'Buku Anak & Cerita',
];

export const BookStudioView: React.FC<BookStudioViewProps> = ({ book, setBook, isOffline }) => {
  const { consumeCommand } = useAccess();
  const [activeChapterId, setActiveChapterId] = useState<string>(book.chapters[0]?.id ?? '');
  const [paperLight, setPaperLight] = useState(false);
  const [loadingOutline, setLoadingOutline] = useState(false);
  const [loadingChapter, setLoadingChapter] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  const activeChapter = useMemo(
    () => book.chapters.find((c) => c.id === activeChapterId) ?? book.chapters[0] ?? null,
    [book.chapters, activeChapterId],
  );

  const stats = useMemo(() => countBookStats(book.chapters), [book.chapters]);

  const updateBook = (patch: Partial<BookProject>) => {
    setBook((prev) => ({ ...prev, ...patch, updatedAt: new Date().toISOString() }));
  };

  const updateChapter = (id: string, patch: Partial<BookChapter>) => {
    setBook((prev) => ({
      ...prev,
      chapters: prev.chapters.map((ch) => (ch.id === id ? { ...ch, ...patch } : ch)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleAddChapter = () => {
    const nextNum = book.chapters.length + 1;
    const ch: BookChapter = {
      id: `ch-${Date.now()}`,
      number: nextNum,
      title: `Bab Baru ${nextNum}`,
      summary: '',
      content: '',
      keyTakeaways: [],
      reflectionPrompt: '',
    };
    setBook((prev) => ({ ...prev, chapters: [...prev.chapters, ch], updatedAt: new Date().toISOString() }));
    setActiveChapterId(ch.id);
  };

  const handleDeleteChapter = (id: string) => {
    if (book.chapters.length <= 1) return;
    const remaining = book.chapters
      .filter((ch) => ch.id !== id)
      .map((ch, idx) => ({ ...ch, number: idx + 1 }));
    setBook((prev) => ({ ...prev, chapters: remaining, updatedAt: new Date().toISOString() }));
    setActiveChapterId(remaining[0].id);
  };

  const handleGenerateOutline = async () => {
    if (!book.title.trim()) {
      setFeedback({ type: 'error', text: 'Isi judul buku terlebih dahulu.' });
      return;
    }
    if (isOffline) {
      setFeedback({ type: 'error', text: 'Mode Offline aktif. Anda tetap bisa menulis bab dan ekspor .DOCX secara lokal.' });
      return;
    }
    const allowed = await consumeCommand('Susun Kerangka Buku AI');
    if (!allowed) return;
    setLoadingOutline(true);
    setFeedback(null);
    try {
      const res = await postJson<{
        data: {
          subtitle: string;
          synopsis: string;
          chapters: Array<{ title: string; summary: string }>;
        };
      }>('/api/ai/book', {
        action: 'outline',
        title: book.title,
        genre: book.genre,
        audience: book.audience,
        language: book.language,
        synopsis: book.synopsis,
      });

      const nextChapters: BookChapter[] = (res.data.chapters ?? []).map((c, idx) => ({
        id: `ch-${Date.now()}-${idx}`,
        number: idx + 1,
        title: c.title,
        summary: c.summary,
        content: '',
        keyTakeaways: [],
        reflectionPrompt: '',
      }));

      if (nextChapters.length === 0) {
        throw new Error('Kerangka bab tidak berhasil dibuat.');
      }

      updateBook({
        subtitle: res.data.subtitle || book.subtitle,
        synopsis: res.data.synopsis || book.synopsis,
        chapters: nextChapters,
      });
      setActiveChapterId(nextChapters[0].id);
      setFeedback({ type: 'info', text: `Berhasil menyusun kerangka ${nextChapters.length} bab siap tulis.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menyusun kerangka buku.' });
    } finally {
      setLoadingOutline(false);
    }
  };

  const handleDraftChapter = async () => {
    if (!activeChapter) return;
    if (isOffline) {
      setFeedback({ type: 'error', text: 'Mode Offline aktif. Anda tetap bisa mengetik isi bab dan ekspor .DOCX secara lokal.' });
      return;
    }
    const allowed = await consumeCommand('Tulis Bab Buku AI');
    if (!allowed) return;
    setLoadingChapter(true);
    setFeedback(null);
    try {
      const res = await postJson<{
        data: {
          content: string;
          keyTakeaways: string[];
          reflectionPrompt: string;
        };
      }>('/api/ai/book', {
        action: 'chapter',
        title: book.title,
        genre: book.genre,
        audience: book.audience,
        language: book.language,
        synopsis: book.synopsis,
        chapterTitle: `Bab ${activeChapter.number}: ${activeChapter.title}`,
        chapterGoal: activeChapter.summary,
      });

      updateChapter(activeChapter.id, {
        content: res.data.content || activeChapter.content,
        keyTakeaways: Array.isArray(res.data.keyTakeaways) ? res.data.keyTakeaways : [],
        reflectionPrompt: res.data.reflectionPrompt || '',
      });
      setFeedback({ type: 'info', text: `Draf Bab ${activeChapter.number} berhasil ditulis dan tersimpan otomatis.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menulis draf bab.' });
    } finally {
      setLoadingChapter(false);
    }
  };

  const handleExportDocx = async () => {
    setExporting(true);
    setFeedback(null);
    try {
      const filename = await exportBookDocx(book);
      setFeedback({ type: 'info', text: `Buku Word siap cetak berhasil diunduh: ${filename}` });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Gagal mengekspor .DOCX.' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 p-5 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Studio Penulisan Buku &amp; Modul</h1>
          <p className="mt-1 text-sm text-[#9ba1a6]">
            Susun buku pelajaran, modul ajar, non-fiksi, panduan praktis, atau cerita fiksi dari kerangka hingga ekspor Word (.docx) siap cetak.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const name = downloadBookMarkdown(book);
              setFeedback({ type: 'info', text: `Naskah Markdown diunduh: ${name}` });
            }}
            className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#15181c] px-3 py-2 text-xs font-medium text-white hover:bg-white/10"
          >
            <FileText className="h-3.5 w-3.5" />
            Unduh .MD
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportDocx()}
            className="flex items-center gap-1.5 rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c] disabled:opacity-60"
          >
            {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Unduh Buku (.docx)
          </button>
        </div>
      </div>

      <ToolGuideBar
        title="Studio Penulisan Buku"
        summary="Tulis buku utuh dengan halaman judul, daftar isi, poin penting tiap bab, dan latihan refleksi."
        steps={[
          'Isi judul buku, kategori/genre, dan target pembaca di panel atas.',
          'Klik Susun Kerangka Otomatis untuk membuat urutan bab, atau tambah bab manual.',
          'Pilih bab lalu klik Tulis Isi Bab (AI) dan sunting sesuka Anda sebelum mengunduh .DOCX.',
        ]}
        outputs={['DOCX Siap Cetak', 'Markdown (.MD)']}
      />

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

      {/* Book Metadata Panel */}
      <section className="space-y-4 rounded-lg border border-white/10 bg-[#15181c] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <BookMarked className="h-4 w-4 text-[#e5484d]" />
            <span>Identitas Buku</span>
            <span className="text-xs font-normal text-[#9ba1a6] tabular-nums">
              · {stats.words} kata · {stats.completedChapters}/{book.chapters.length} bab terisi · ±{stats.readingMinutes} mnt baca
            </span>
          </div>
          <button
            type="button"
            disabled={loadingOutline}
            onClick={() => void handleGenerateOutline()}
            className="flex items-center gap-1.5 rounded-md border border-[#e5484d]/50 bg-[#e5484d]/15 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#e5484d]/25 disabled:opacity-60 whitespace-nowrap"
          >
            {loadingOutline ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Susun Kerangka Otomatis
          </button>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <input
            value={book.title}
            onChange={(e) => updateBook({ title: e.target.value })}
            placeholder="Judul buku"
            className="rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white"
          />
          <input
            value={book.subtitle}
            onChange={(e) => updateBook({ subtitle: e.target.value })}
            placeholder="Subjudul"
            className="rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white"
          />
          <input
            value={book.author}
            onChange={(e) => updateBook({ author: e.target.value })}
            placeholder="Nama penulis"
            className="rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white"
          />
          <select
            value={book.genre}
            onChange={(e) => updateBook({ genre: e.target.value as BookGenre })}
            aria-label="Kategori buku"
            className="rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white"
          >
            {GENRE_OPTIONS.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <input
            value={book.publisher}
            onChange={(e) => updateBook({ publisher: e.target.value })}
            placeholder="Penerbit / Instansi"
            className="rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white"
          />
          <input
            value={book.audience}
            onChange={(e) => updateBook({ audience: e.target.value })}
            placeholder="Target pembaca"
            className="rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white"
          />
          <select
            value={book.language}
            onChange={(e) => updateBook({ language: e.target.value === 'en' ? 'en' : 'id' })}
            aria-label="Bahasa buku"
            className="rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white"
          >
            <option value="id">Bahasa Indonesia</option>
            <option value="en">English</option>
          </select>
        </div>

        <textarea
          value={book.synopsis}
          onChange={(e) => updateBook({ synopsis: e.target.value })}
          rows={2}
          placeholder="Sinopsis singkat buku..."
          className="w-full rounded-md border border-white/12 bg-[#0e1013] p-2.5 text-xs text-white"
        />
      </section>

      {/* Main Editor Grid */}
      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="space-y-3 rounded-lg border border-white/10 bg-[#15181c] p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9ba1a6]">Daftar Bab</h2>
            <button
              type="button"
              onClick={handleAddChapter}
              className="flex items-center gap-1 rounded border border-white/12 bg-white/5 px-2 py-1 text-[11px] text-white hover:bg-white/10"
            >
              <Plus className="h-3 w-3" />
              Tambah
            </button>
          </div>
          <div className="space-y-1.5">
            {book.chapters.map((ch) => {
              const active = ch.id === activeChapter?.id;
              const wc = ch.content.trim() ? ch.content.trim().split(/\s+/).length : 0;
              return (
                <div
                  key={ch.id}
                  className={`flex items-start justify-between gap-2 rounded-md border p-2.5 transition-colors ${
                    active ? 'border-[#e5484d]/60 bg-[#e5484d]/15' : 'border-white/8 bg-[#0e1013] hover:border-white/20'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveChapterId(ch.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="text-[11px] font-mono text-[#ffd28a]">Bab {ch.number}</p>
                    <p className="line-clamp-2 text-xs font-medium text-white">{ch.title}</p>
                    <p className="mt-1 text-[10px] text-[#787f85] tabular-nums">{wc} kata</p>
                  </button>
                  {book.chapters.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Hapus Bab ${ch.number}`}
                      onClick={() => handleDeleteChapter(ch.id)}
                      className="rounded p-1 text-[#787f85] hover:bg-white/10 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {activeChapter && (
          <section className="space-y-4 rounded-lg border border-white/10 bg-[#15181c] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  value={activeChapter.title}
                  onChange={(e) => updateChapter(activeChapter.id, { title: e.target.value })}
                  className="w-full rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-base font-semibold text-white"
                />
                <input
                  value={activeChapter.summary}
                  onChange={(e) => updateChapter(activeChapter.id, { summary: e.target.value })}
                  placeholder="Ringkasan atau tujuan singkat bab ini..."
                  className="w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-1.5 text-xs text-[#c7cdd4]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={loadingChapter}
                onClick={() => void handleDraftChapter()}
                className="flex items-center gap-1.5 rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c] disabled:opacity-60"
              >
                {loadingChapter ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                {loadingChapter ? 'Menulis Bab...' : 'Tulis Isi Bab dengan AI'}
              </button>
              <button
                type="button"
                onClick={() => setPaperLight((p) => !p)}
                className="rounded-md border border-white/12 bg-white/5 px-3 py-1.5 text-xs text-[#f4f5f7] hover:bg-white/10"
              >
                {paperLight ? 'Mode Gelap' : 'Mode Kertas Terang'}
              </button>
            </div>

            <textarea
              value={activeChapter.content}
              onChange={(e) => updateChapter(activeChapter.id, { content: e.target.value })}
              rows={14}
              placeholder="Mulai menulis isi bab di sini, atau klik Tulis Isi Bab dengan AI..."
              className={`w-full rounded-md border p-4 font-serif text-[15px] leading-relaxed focus:outline-none ${
                paperLight
                  ? 'border-[#d6d3d1] bg-[#fafaf9] text-[#1c1917] placeholder:text-[#78716c]'
                  : 'border-white/12 bg-[#0e1013] text-[#f4f5f7] placeholder:text-[#646b72]'
              }`}
            />

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 rounded-md border border-white/8 bg-[#0e1013] p-4">
                <h3 className="text-xs font-semibold text-[#ffd28a]">Poin Penting (1 per baris)</h3>
                <textarea
                  value={activeChapter.keyTakeaways.join('\n')}
                  onChange={(e) =>
                    updateChapter(activeChapter.id, {
                      keyTakeaways: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  rows={4}
                  placeholder="Ringkasan poin penting bab..."
                  className="w-full rounded border border-white/10 bg-[#15181c] p-2 text-xs text-[#e2e5ea]"
                />
              </div>

              <div className="space-y-2 rounded-md border border-white/8 bg-[#0e1013] p-4">
                <h3 className="text-xs font-semibold text-[#ffd28a]">Latihan &amp; Refleksi Pembaca</h3>
                <textarea
                  value={activeChapter.reflectionPrompt}
                  onChange={(e) => updateChapter(activeChapter.id, { reflectionPrompt: e.target.value })}
                  rows={4}
                  placeholder="Pertanyaan latihan atau renungan untuk pembaca..."
                  className="w-full rounded border border-white/10 bg-[#15181c] p-2 text-xs text-[#e2e5ea]"
                />
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
