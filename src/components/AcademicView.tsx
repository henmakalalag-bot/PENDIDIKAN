import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Plus,
  Search,
  Trash2,
  Wand2,
} from 'lucide-react';
import { createAcademicSections } from '../data/seedData';
import type {
  AcademicCitation,
  AcademicDocument,
  AcademicMode,
  CitationStyle,
  GroundedSource,
  LiteratureEntry,
} from '../types/studio';
import { useAccess } from '../contexts/AccessContext';
import { postJson } from '../utils/api';
import { countAcademicStats, formatCitation } from '../utils/studioLogic';
import { exportAcademicDocx } from '../utils/officeExporters';
import { downloadTextFile, slugifyFilename } from '../utils/videoExporter';
import { ToolGuideBar } from './ToolGuideBar';

interface AcademicViewProps {
  doc: AcademicDocument;
  setDoc: React.Dispatch<React.SetStateAction<AcademicDocument>>;
  isOffline: boolean;
}

type AcademicTab = 'naskah' | 'literatur' | 'referensi';

export const AcademicView: React.FC<AcademicViewProps> = ({ doc, setDoc, isOffline }) => {
  const { consumeCommand } = useAccess();
  const [activeSectionId, setActiveSectionId] = useState<string>(doc.sections[1]?.id ?? doc.sections[0]?.id ?? '');
  const [activeTab, setActiveTab] = useState<AcademicTab>('naskah');
  const [paperLight, setPaperLight] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sources, setSources] = useState<GroundedSource[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Manual citation form
  const [citAuthor, setCitAuthor] = useState('');
  const [citYear, setCitYear] = useState('2025');
  const [citTitle, setCitTitle] = useState('');
  const [citJournal, setCitJournal] = useState('');

  const activeSection = useMemo(
    () => doc.sections.find((s) => s.id === activeSectionId) ?? doc.sections[0] ?? null,
    [doc.sections, activeSectionId],
  );

  const totalStats = useMemo(
    () => countAcademicStats(doc.sections.map((s) => s.content)),
    [doc.sections],
  );

  const updateDoc = (patch: Partial<AcademicDocument>) => {
    setDoc((prev) => ({ ...prev, ...patch, updatedAt: new Date().toISOString() }));
  };

  const handleSwitchMode = (nextMode: AcademicMode) => {
    if (nextMode === doc.mode) return;
    const nextSections = createAcademicSections(nextMode);
    updateDoc({ mode: nextMode, sections: nextSections });
    setActiveSectionId(nextSections[0].id);
    setFeedback({
      type: 'info',
      text: `Beralih ke struktur ${nextMode === 'skripsi' ? 'Skripsi (Bab I–V)' : 'Jurnal Ilmiah (IMRaD)'}.`,
    });
  };

  const handleAiDraftSection = async () => {
    if (!activeSection) return;
    if (!doc.title.trim()) {
      setFeedback({ type: 'error', text: 'Isi judul penelitian terlebih dahulu.' });
      return;
    }
    if (isOffline) {
      setFeedback({ type: 'error', text: 'Mode Offline aktif. Anda tetap dapat menulis dan mengekspor naskah secara manual.' });
      return;
    }
    const allowed = await consumeCommand('Susun Draf Akademik AI');
    if (!allowed) return;
    setLoading(true);
    setFeedback(null);
    try {
      const res = await postJson<{
        content: string;
        citations: Array<Omit<AcademicCitation, 'id'>>;
        sources: GroundedSource[];
      }>('/api/ai/academic', {
        action: 'draft',
        mode: doc.mode,
        section: `${activeSection.code} ${activeSection.title}`,
        title: doc.title,
        field: doc.field,
        problemStatement: doc.problemStatement,
        citationStyle: doc.citationStyle,
        language: doc.language,
      });

      if (!res.content.trim()) {
        throw new Error('Respons AI tidak menghasilkan teks naskah.');
      }

      const nextSections = doc.sections.map((s) =>
        s.id === activeSection.id ? { ...s, content: res.content.trim() } : s,
      );

      const newCitations: AcademicCitation[] = (res.citations ?? [])
        .filter((c) => c.title && !doc.citations.some((ex) => ex.title.toLowerCase() === c.title.toLowerCase()))
        .map((c, idx) => ({
          id: `cit-${Date.now()}-${idx}`,
          authors: c.authors || 'Penulis tidak tercantum',
          year: Number(c.year) || 2024,
          title: c.title,
          journal: c.journal || 'Publikasi Ilmiah',
          url: c.url,
        }));

      updateDoc({
        sections: nextSections,
        citations: [...doc.citations, ...newCitations],
      });
      setSources(res.sources ?? []);
      setFeedback({
        type: 'info',
        text: `Draf "${activeSection.title}" selesai dibuat${newCitations.length > 0 ? ` beserta ${newCitations.length} referensi baru` : ''}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyusun draf akademik.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSearchLiterature = async () => {
    if (!doc.title.trim()) {
      setFeedback({ type: 'error', text: 'Isi judul penelitian terlebih dahulu untuk mencari literatur.' });
      return;
    }
    if (isOffline) {
      setFeedback({ type: 'error', text: 'Mode Offline aktif. Hubungkan internet untuk mencari penelitian terdahulu.' });
      return;
    }
    const allowed = await consumeCommand('Cari Penelitian Terdahulu');
    if (!allowed) return;
    setLoading(true);
    setFeedback(null);
    try {
      const res = await postJson<{
        literature: Array<Omit<LiteratureEntry, 'id'>>;
        sources: GroundedSource[];
      }>('/api/ai/academic', {
        action: 'literature',
        mode: doc.mode,
        title: doc.title,
        field: doc.field,
        problemStatement: doc.problemStatement,
        citationStyle: doc.citationStyle,
        language: doc.language,
      });

      const mapped: LiteratureEntry[] = (res.literature ?? []).map((item, idx) => ({
        id: `lit-${Date.now()}-${idx}`,
        authors: item.authors || 'Penulis',
        year: Number(item.year) || 2024,
        title: item.title || 'Tanpa judul',
        journal: item.journal || 'Jurnal Ilmiah',
        method: item.method || '—',
        finding: item.finding || '—',
        relevance: item.relevance || '—',
        url: item.url,
      }));

      if (mapped.length === 0) {
        throw new Error('Tidak ditemukan penelitian terdahulu baru untuk topik tersebut.');
      }

      updateDoc({ literature: mapped });
      setSources(res.sources ?? []);
      setActiveTab('literatur');
      setFeedback({ type: 'info', text: `Ditemukan ${mapped.length} referensi penelitian terdahulu.` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mencari penelitian terdahulu.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddCitationFromLiterature = (entry: LiteratureEntry) => {
    if (doc.citations.some((c) => c.title.toLowerCase() === entry.title.toLowerCase())) {
      setFeedback({ type: 'info', text: 'Referensi ini sudah ada di Daftar Pustaka.' });
      return;
    }
    const citation: AcademicCitation = {
      id: `cit-${Date.now()}`,
      authors: entry.authors,
      year: entry.year,
      title: entry.title,
      journal: entry.journal,
      url: entry.url,
    };
    updateDoc({ citations: [...doc.citations, citation] });
    setFeedback({ type: 'info', text: `"${entry.title.slice(0, 48)}..." ditambahkan ke Daftar Pustaka.` });
  };

  const handleAddManualCitation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!citAuthor.trim() || !citTitle.trim()) return;
    const item: AcademicCitation = {
      id: `cit-${Date.now()}`,
      authors: citAuthor.trim(),
      year: Number(citYear) || 2025,
      title: citTitle.trim(),
      journal: citJournal.trim() || 'Penerbit Akademik',
    };
    updateDoc({ citations: [...doc.citations, item] });
    setCitAuthor('');
    setCitTitle('');
    setCitJournal('');
  };

  const handleExportMarkdown = () => {
    const lines: string[] = [
      `# ${doc.title}`,
      '',
      `**Jenis:** ${doc.mode === 'skripsi' ? 'Skripsi' : 'Jurnal Ilmiah'}  `,
      `**Penulis:** ${doc.author}  `,
      `**Institusi:** ${doc.institution}  `,
      `**Bidang Ilmu:** ${doc.field}`,
      '',
    ];
    for (const sec of doc.sections) {
      lines.push(`## ${sec.code}. ${sec.title}`, '', sec.content.trim() || '*(Belum diisi)*', '');
    }
    lines.push('## Daftar Pustaka', '');
    doc.citations.forEach((cit, idx) => {
      lines.push(`- ${formatCitation(cit, doc.citationStyle, idx + 1)}`);
    });
    downloadTextFile(lines.join('\n'), `${slugifyFilename(doc.title, 'naskah-ilmiah')}.md`, 'text/markdown;charset=utf-8');
    setFeedback({ type: 'info', text: 'Naskah berhasil diunduh sebagai berkas Markdown (.md).' });
  };

  const handleExportDocx = async () => {
    try {
      const filename = await exportAcademicDocx(doc);
      setFeedback({ type: 'info', text: `Naskah Microsoft Word berhasil diunduh: ${filename}` });
    } catch {
      setFeedback({ type: 'error', text: 'Gagal membuat berkas .docx.' });
    }
  };

  const handleCopyCitation = async (cit: AcademicCitation, idx: number) => {
    try {
      await navigator.clipboard.writeText(formatCitation(cit, doc.citationStyle, idx + 1));
      setCopiedId(cit.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 p-5 lg:p-8">
      <div className="flex flex-col gap-4 border-b border-white/8 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[#f4f5f7]">Skripsi &amp; Jurnal Ilmiah</h1>
          <p className="mt-1 text-sm text-[#9ba1a6] tabular-nums">
            Susun draf akademik terstruktur berbasis penelitian terdahulu · {totalStats.words.toLocaleString('id-ID')} kata · {doc.citations.length} referensi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-md border border-white/10 bg-[#15181c] p-0.5" role="group" aria-label="Jenis karya ilmiah">
            <button
              type="button"
              onClick={() => handleSwitchMode('skripsi')}
              aria-pressed={doc.mode === 'skripsi'}
              className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                doc.mode === 'skripsi' ? 'bg-white/14 text-white' : 'text-[#9ba1a6] hover:text-white'
              }`}
            >
              Skripsi
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('jurnal')}
              aria-pressed={doc.mode === 'jurnal'}
              className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                doc.mode === 'jurnal' ? 'bg-white/14 text-white' : 'text-[#9ba1a6] hover:text-white'
              }`}
            >
              Jurnal Ilmiah
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportMarkdown}
            className="flex items-center gap-1.5 rounded-md border border-white/10 bg-[#1c2026] px-3 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Unduh .MD
          </button>
          <button
            type="button"
            onClick={() => void handleExportDocx()}
            className="flex items-center gap-1.5 rounded-md bg-[#e5484d] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#d1343c] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Unduh .DOCX
          </button>
        </div>
      </div>

      <ToolGuideBar
        title="Skripsi & Jurnal Ilmiah"
        summary="Tulis karya ilmiah terstruktur dengan penelitian terdahulu & ekspor Word asli"
        steps={[
          'Pilih mode Skripsi (Bab I–V) atau Jurnal Ilmiah (IMRaD) lalu isi judul, bidang ilmu, dan rumusan masalah.',
          'Gunakan tombol Cari Penelitian Terdahulu dan Susun Draf AI untuk memperkaya argumen berbasis sumber.',
          'Klik Unduh .DOCX untuk membuka dan menyunting langsung di Microsoft Word atau LibreOffice.',
        ]}
        outputs={['Word Asli (.docx)', 'Markdown (.md)', 'Sitasi APA 7 / IEEE / Chicago']}
      />

      {/* Research Metadata Bar */}
      <section className="grid gap-3 rounded-lg border border-white/8 bg-[#15181c] p-5 md:grid-cols-2 lg:grid-cols-4">
        <div className="md:col-span-2 lg:col-span-3">
          <label htmlFor="acad-title" className="block text-xs text-[#9ba1a6]">Judul Penelitian</label>
          <input
            id="acad-title"
            type="text"
            value={doc.title}
            onChange={(e) => updateDoc({ title: e.target.value })}
            className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-sm font-medium text-[#f4f5f7]"
          />
        </div>
        <div>
          <label htmlFor="acad-citation" className="block text-xs text-[#9ba1a6]">Gaya Sitasi</label>
          <select
            id="acad-citation"
            value={doc.citationStyle}
            onChange={(e) => updateDoc({ citationStyle: e.target.value as CitationStyle })}
            className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
          >
            <option value="APA 7">APA 7th Edition</option>
            <option value="IEEE">IEEE</option>
            <option value="Chicago">Chicago</option>
          </select>
        </div>
        <div>
          <label htmlFor="acad-field" className="block text-xs text-[#9ba1a6]">Bidang Ilmu</label>
          <input
            id="acad-field"
            type="text"
            value={doc.field}
            onChange={(e) => updateDoc({ field: e.target.value })}
            className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
          />
        </div>
        <div>
          <label htmlFor="acad-author" className="block text-xs text-[#9ba1a6]">Penulis</label>
          <input
            id="acad-author"
            type="text"
            value={doc.author}
            onChange={(e) => updateDoc({ author: e.target.value })}
            className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
          />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="acad-problem" className="block text-xs text-[#9ba1a6]">Rumusan Masalah</label>
          <input
            id="acad-problem"
            type="text"
            value={doc.problemStatement}
            onChange={(e) => updateDoc({ problemStatement: e.target.value })}
            className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
          />
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`rounded-md border px-4 py-2.5 text-xs ${
            feedback.type === 'error'
              ? 'border-[#e5484d]/40 bg-[#e5484d]/10 text-[#ffb3b6]'
              : 'border-white/10 bg-[#15181c] text-[#f4f5f7]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* Outline Sidebar */}
        <aside className="space-y-4">
          <div className="rounded-lg border border-white/8 bg-[#15181c] p-2">
            <p className="px-2.5 py-2 text-xs font-medium text-[#9ba1a6]">
              Kerangka {doc.mode === 'skripsi' ? 'Skripsi' : 'Jurnal'}
            </p>
            <nav className="space-y-0.5" aria-label="Bagian karya ilmiah">
              {doc.sections.map((sec) => {
                const words = countAcademicStats([sec.content]).words;
                const active = activeTab === 'naskah' && sec.id === activeSection?.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
                      setActiveSectionId(sec.id);
                      setActiveTab('naskah');
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                      active ? 'bg-white/12 font-medium text-white' : 'text-[#9ba1a6] hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-mono text-[#787f85]">{sec.code}</span> · {sec.title}
                    </span>
                    <span className="font-mono text-[11px] text-[#787f85] tabular-nums">{words}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleSearchLiterature()}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-white/12 bg-[#15181c] px-3 py-2.5 text-xs font-medium text-[#f4f5f7] hover:bg-white/8 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            Cari Penelitian Terdahulu
          </button>
        </aside>

        {/* Main Writing / Literature / Reference Pane */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8">
            <div className="flex" role="tablist">
              {(
                [
                  { id: 'naskah', label: 'Naskah' },
                  { id: 'literatur', label: `Penelitian Terdahulu (${doc.literature.length})` },
                  { id: 'referensi', label: `Daftar Pustaka (${doc.citations.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`border-b-2 px-4 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    activeTab === t.id
                      ? 'border-[#e5484d] text-white'
                      : 'border-transparent text-[#9ba1a6] hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === 'naskah' && (
              <div className="flex items-center gap-2 pb-1.5">
                <button
                  type="button"
                  onClick={() => setPaperLight((l) => !l)}
                  className="flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 text-xs text-[#9ba1a6] hover:text-white whitespace-nowrap"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  {paperLight ? 'Kertas Gelap' : 'Kertas Terang'}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleAiDraftSection()}
                  className="flex items-center gap-1.5 rounded-md bg-[#e5484d] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#d1343c] disabled:opacity-60 whitespace-nowrap"
                >
                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                  {loading ? 'Menyusun...' : 'Susun Draf AI'}
                </button>
              </div>
            )}
          </div>

          {activeTab === 'naskah' && activeSection && (
            <div
              className={`rounded-lg border p-6 ${
                paperLight
                  ? 'border-stone-300 bg-stone-50 text-stone-900'
                  : 'border-white/8 bg-[#15181c] text-[#f4f5f7]'
              }`}
            >
              <div className={`border-b pb-4 ${paperLight ? 'border-stone-200' : 'border-white/8'}`}>
                <h2 className={`text-xl font-semibold ${paperLight ? 'text-stone-900' : 'text-[#f4f5f7]'}`}>
                  {activeSection.code}. {activeSection.title}
                </h2>
                <p className={`mt-1 text-xs ${paperLight ? 'text-stone-600' : 'text-[#9ba1a6]'}`}>
                  {activeSection.guidance}
                </p>
              </div>
              <textarea
                aria-label={`Isi ${activeSection.title}`}
                rows={16}
                value={activeSection.content}
                onChange={(e) => {
                  const val = e.target.value;
                  updateDoc({
                    sections: doc.sections.map((s) =>
                      s.id === activeSection.id ? { ...s, content: val } : s,
                    ),
                  });
                }}
                placeholder="Mulai mengetik naskah akademik Anda di sini, atau tekan tombol Susun Draf AI untuk menghasilkan draf awal yang didukung sumber pencarian web..."
                className={`mt-4 w-full resize-y bg-transparent font-serif text-base leading-[1.85] focus:outline-none ${
                  paperLight
                    ? 'text-stone-900 placeholder:text-stone-400'
                    : 'text-[#f4f5f7] placeholder:text-[#666d75]'
                }`}
              />
              <div className={`mt-2 flex items-center justify-between border-t pt-3 text-xs tabular-nums ${paperLight ? 'border-stone-200 text-stone-600' : 'border-white/8 text-[#9ba1a6]'}`} data-testid="academic-word-count">
                <span>
                  {countAcademicStats([activeSection.content]).words} kata · {countAcademicStats([activeSection.content]).paragraphs} paragraf
                </span>
                <span>Total naskah: {totalStats.words} kata</span>
              </div>
            </div>
          )}

          {activeTab === 'literatur' && (
            <div className="divide-y divide-white/8 rounded-lg border border-white/8 bg-[#15181c]">
              {doc.literature.length === 0 ? (
                <div className="p-10 text-center text-xs text-[#9ba1a6]">
                  Belum ada matriks penelitian terdahulu. Tekan <strong className="text-[#f4f5f7]">Cari Penelitian Terdahulu</strong> di sebelah kiri.
                </div>
              ) : (
                doc.literature.map((entry) => (
                  <article key={entry.id} className="space-y-2.5 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#9ba1a6] tabular-nums">
                          {entry.authors} · {entry.year} · {entry.journal}
                        </p>
                        <h3 className="mt-1 text-sm font-semibold text-[#f4f5f7]">{entry.title}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddCitationFromLiterature(entry)}
                        className="flex items-center gap-1 rounded-md border border-white/12 bg-[#1c2026] px-2.5 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Masukkan Sitasi
                      </button>
                    </div>
                    <dl className="grid gap-2 text-xs sm:grid-cols-3">
                      <div>
                        <dt className="text-[#787f85]">Metode</dt>
                        <dd className="mt-0.5 text-[#f4f5f7]">{entry.method}</dd>
                      </div>
                      <div>
                        <dt className="text-[#787f85]">Temuan Utama</dt>
                        <dd className="mt-0.5 text-[#9ba1a6]">{entry.finding}</dd>
                      </div>
                      <div>
                        <dt className="text-[#787f85]">Relevansi</dt>
                        <dd className="mt-0.5 text-[#9ba1a6]">{entry.relevance}</dd>
                      </div>
                    </dl>
                    {entry.url && (
                      <a
                        href={entry.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#9ba1a6] hover:text-white hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        Buka sumber
                      </a>
                    )}
                  </article>
                ))
              )}
            </div>
          )}

          {activeTab === 'referensi' && (
            <div className="space-y-4">
              <form
                onSubmit={handleAddManualCitation}
                className="grid gap-3 rounded-lg border border-white/8 bg-[#15181c] p-4 sm:grid-cols-2 lg:grid-cols-[1fr_90px_1.2fr_1fr_auto]"
              >
                <input
                  type="text"
                  required
                  aria-label="Penulis referensi"
                  placeholder="Penulis (mis. Santoso, B.)"
                  value={citAuthor}
                  onChange={(e) => setCitAuthor(e.target.value)}
                  className="rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
                />
                <input
                  type="number"
                  aria-label="Tahun terbit"
                  placeholder="Tahun"
                  value={citYear}
                  onChange={(e) => setCitYear(e.target.value)}
                  className="rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7] tabular-nums"
                />
                <input
                  type="text"
                  required
                  aria-label="Judul artikel atau buku"
                  placeholder="Judul karya ilmiah"
                  value={citTitle}
                  onChange={(e) => setCitTitle(e.target.value)}
                  className="rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
                />
                <input
                  type="text"
                  aria-label="Nama jurnal atau penerbit"
                  placeholder="Jurnal / Penerbit"
                  value={citJournal}
                  onChange={(e) => setCitJournal(e.target.value)}
                  className="rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
                />
                <button
                  type="submit"
                  className="rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c]"
                >
                  Tambah
                </button>
              </form>

              <div className="divide-y divide-white/8 rounded-lg border border-white/8 bg-[#15181c]" data-testid="citation-list">
                {doc.citations.map((cit, idx) => (
                  <div key={cit.id} className="flex items-start justify-between gap-3 p-4">
                    <p className="font-serif text-sm leading-relaxed text-[#f4f5f7]">
                      {formatCitation(cit, doc.citationStyle, idx + 1)}
                    </p>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopyCitation(cit, idx)}
                        aria-label={`Salin sitasi ${cit.authors}`}
                        className="rounded p-1.5 text-[#9ba1a6] hover:bg-white/8 hover:text-white"
                      >
                        {copiedId === cit.id ? <Check className="h-3.5 w-3.5 text-[#30a46c]" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateDoc({ citations: doc.citations.filter((c) => c.id !== cit.id) })
                        }
                        aria-label={`Hapus sitasi ${cit.authors}`}
                        className="rounded p-1.5 text-[#9ba1a6] hover:bg-[#e5484d]/15 hover:text-[#ff8a8e]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sources.length > 0 && (
            <section className="border-t border-white/8 pt-4">
              <h3 className="text-xs font-semibold text-[#9ba1a6]">Sumber Pencarian Terverifikasi</h3>
              <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {sources.slice(0, 8).map((s) => (
                  <li key={s.url} className="truncate">
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[#9ba1a6] hover:text-white hover:underline"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{s.title}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
