import React, { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  JOURNAL_FIELDS,
  JOURNAL_PORTALS,
  type JournalFieldId,
  type SavedJournalPdf,
} from '../data/tvAndJournalsData';
import type { AcademicCitation } from '../types/studio';
import { ToolGuideBar } from './ToolGuideBar';

interface OpenAlexArticle {
  id: string;
  title: string;
  authors: string;
  year: number | null;
  journal: string;
  citedBy: number;
  doi: string | null;
  pdfUrl: string | null;
  landingUrl: string | null;
  abstract: string;
}

interface JournalLibraryViewProps {
  savedJournals: SavedJournalPdf[];
  setSavedJournals: React.Dispatch<React.SetStateAction<SavedJournalPdf[]>>;
  onAddCitationToAcademic: (citation: Omit<AcademicCitation, 'id'>) => void;
  isOffline: boolean;
}

export const JournalLibraryView: React.FC<JournalLibraryViewProps> = ({
  savedJournals,
  setSavedJournals,
  onAddCitationToAcademic,
  isOffline,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [selectedField, setSelectedField] = useState<JournalFieldId>('teknik');
  const [query, setQuery] = useState('');
  const [onlyOpenPdf, setOnlyOpenPdf] = useState(true);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<OpenAlexArticle[]>([]);
  const [totalHits, setTotalHits] = useState<number | null>(null);
  const [localPdfUrls, setLocalPdfUrls] = useState<Record<string, string>>({});
  const [previewPdfUrl, setPreviewPdfUrl] = useState<{ title: string; url: string } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  const savedIdSet = useMemo(() => new Set(savedJournals.map((j) => j.id)), [savedJournals]);

  const runSearch = async (overrideField?: JournalFieldId, overrideQuery?: string) => {
    const field = overrideField ?? selectedField;
    const finalQ = (overrideQuery ?? query).trim();
    if (isOffline) {
      setFeedback({
        type: 'error',
        text: 'Mode Offline aktif. Anda tetap dapat membuka Rak Jurnal Tersimpan atau mengunggah PDF dari perangkat.',
      });
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      const params = new URLSearchParams({
        field,
        q: finalQ,
        onlyPdf: String(onlyOpenPdf),
        limit: '12',
      });
      const resp = await fetch(`/api/journals/search?${params.toString()}`);
      const json = (await resp.json()) as {
        total?: number;
        articles?: OpenAlexArticle[];
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(json.error || 'Gagal memuat daftar jurnal.');
      }
      setResults(json.articles ?? []);
      setTotalHits(typeof json.total === 'number' ? json.total : null);
      if ((json.articles ?? []).length === 0) {
        setFeedback({ type: 'info', text: 'Tidak ditemukan jurnal yang cocok. Coba kata kunci bahasa Inggris atau lebih singkat.' });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menghubungi indeks jurnal ilmiah.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveArticle = (art: OpenAlexArticle) => {
    if (savedIdSet.has(art.id)) return;
    const item: SavedJournalPdf = {
      id: art.id,
      title: art.title,
      authors: art.authors,
      year: art.year,
      journal: art.journal,
      field: JOURNAL_FIELDS.find((f) => f.id === selectedField)?.label ?? 'Umum',
      doi: art.doi,
      pdfUrl: art.pdfUrl,
      landingUrl: art.landingUrl,
      savedAt: new Date().toISOString(),
    };
    setSavedJournals((prev) => [item, ...prev]);
    setFeedback({ type: 'info', text: `Disimpan ke Rak Jurnal: ${art.title.slice(0, 60)}` });
  };

  const handleUploadLocalPdf = (file: File) => {
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setFeedback({ type: 'error', text: 'Pilih berkas berformat PDF (.pdf).' });
      return;
    }
    const id = `local-pdf-${Date.now()}`;
    const objectUrl = URL.createObjectURL(file);
    setLocalPdfUrls((prev) => ({ ...prev, [id]: objectUrl }));
    const item: SavedJournalPdf = {
      id,
      title: file.name.replace(/\.pdf$/i, ''),
      authors: 'Berkas Lokal Pengguna',
      year: new Date().getFullYear(),
      journal: 'Koleksi Pribadi PDF',
      field: JOURNAL_FIELDS.find((f) => f.id === selectedField)?.label ?? 'Lokal',
      localFileName: file.name,
      savedAt: new Date().toISOString(),
    };
    setSavedJournals((prev) => [item, ...prev]);
    setPreviewPdfUrl({ title: item.title, url: objectUrl });
    setFeedback({ type: 'info', text: `PDF "${file.name}" dimuat ke Rak Jurnal dan siap dibaca.` });
  };

  const sendToThesis = (title: string, authors: string, year: number | null, journal: string, url?: string | null) => {
    onAddCitationToAcademic({
      authors: authors || 'Anonim',
      year: year ?? new Date().getFullYear(),
      title,
      journal: journal || 'Jurnal Ilmiah',
      url: url || undefined,
    });
    setFeedback({ type: 'info', text: `Referensi "${title.slice(0, 50)}" dikirim ke Daftar Pustaka Skripsi & Jurnal.` });
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 p-5 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Perpustakaan Jurnal PDF</h1>
          <p className="mt-1 text-sm text-[#9ba1a6]">
            Cari dan muat jutaan referensi jurnal ilmiah akses terbuka (Teknik, Kesehatan, Pendidikan, Komputer/AI, Ekonomi, Hukum, Pertanian) lengkap dengan tautan PDF dan kirim langsung ke daftar pustaka skripsi.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUploadLocalPdf(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 rounded-md bg-white/12 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            Muat PDF dari Perangkat
          </button>
        </div>
      </div>

      <ToolGuideBar
        title="Perpustakaan Jurnal PDF"
        summary="Indeks jurnal dunia langsung (OpenAlex) ditambah rak baca PDF lokal & portal resmi Indonesia."
        steps={[
          'Pilih bidang jurnal (Teknik, Kesehatan, Pendidikan, dll.) lalu ketik kata kunci pencarian.',
          'Klik Buka / Unduh PDF untuk membaca artikel asli, atau Simpan ke Rak Jurnal.',
          'Klik Kirim ke Skripsi untuk memasukkan referensi otomatis ke Daftar Pustaka.',
        ]}
        outputs={['PDF Akses Terbuka', 'Sitasi Skripsi']}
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

      {/* Search & Field Filter Bar */}
      <section className="space-y-4 rounded-lg border border-white/10 bg-[#15181c] p-5">
        <div className="flex flex-wrap gap-1.5">
          {JOURNAL_FIELDS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setSelectedField(f.id);
                if (!query.trim()) setQuery(f.sampleQuery);
              }}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                selectedField === f.id
                  ? 'border-[#e5484d]/60 bg-[#e5484d]/20 text-white'
                  : 'border-white/10 bg-[#0e1013] text-[#9ba1a6] hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch();
          }}
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#787f85]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Contoh: struktur beton bertulang, keperawatan komunitas, media pembelajaran..."
              className="w-full rounded-md border border-white/12 bg-[#0e1013] py-2 pl-9 pr-3 text-sm text-white placeholder:text-[#646b72] focus:border-[#e5484d]/70 focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#c7cdd4] whitespace-nowrap">
            <input
              type="checkbox"
              checked={onlyOpenPdf}
              onChange={(e) => setOnlyOpenPdf(e.target.checked)}
              className="h-4 w-4 accent-[#e5484d]"
            />
            Hanya Akses Terbuka
          </label>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-md bg-[#e5484d] px-5 py-2 text-xs font-medium text-white hover:bg-[#d1343c] disabled:opacity-60 whitespace-nowrap"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            {loading ? 'Mencari Jurnal...' : 'Cari Jurnal PDF'}
          </button>
        </form>
        {totalHits !== null && (
          <p className="text-[11px] text-[#787f85] tabular-nums">
            Ditemukan sekitar {totalHits.toLocaleString('id-ID')} publikasi relevan (menampilkan {results.length} teratas berdasarkan sitasi).
          </p>
        )}
      </section>

      {/* Local PDF Viewer Preview (when a local PDF is opened) */}
      {previewPdfUrl && (
        <section className="space-y-3 rounded-lg border border-white/15 bg-[#15181c] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="h-4 w-4 shrink-0 text-[#e5484d]" />
              <h2 className="truncate text-sm font-semibold text-white">Pembaca PDF: {previewPdfUrl.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => setPreviewPdfUrl(null)}
              className="rounded border border-white/12 px-2.5 py-1 text-xs text-[#c7cdd4] hover:bg-white/10"
            >
              Tutup Pembaca
            </button>
          </div>
          <iframe
            src={previewPdfUrl.url}
            title={previewPdfUrl.title}
            className="h-[460px] w-full rounded border border-white/10 bg-white"
          />
        </section>
      )}

      {/* Search Results */}
      {results.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-white">Hasil Pencarian Jurnal Ilmiah</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {results.map((art) => {
              const isSaved = savedIdSet.has(art.id);
              return (
                <article
                  key={art.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-white/10 bg-[#15181c] p-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold leading-snug text-white">{art.title}</h3>
                      {art.year && (
                        <span className="shrink-0 font-mono text-[11px] text-[#ffd28a] tabular-nums">{art.year}</span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#9ba1a6]">
                      {art.authors} · <span className="text-[#c7cdd4]">{art.journal}</span>
                    </p>
                    {art.abstract && (
                      <p className="line-clamp-3 text-xs leading-relaxed text-[#9ba1a6]">{art.abstract}</p>
                    )}
                    <p className="text-[10px] text-[#787f85] tabular-nums">
                      Dikutip {art.citedBy.toLocaleString('id-ID')} kali{art.doi ? ` · DOI tersedia` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-white/8 pt-3">
                    {art.pdfUrl ? (
                      <a
                        href={art.pdfUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded bg-[#e5484d] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#d1343c]"
                      >
                        <Download className="h-3 w-3" />
                        Unduh / Baca PDF
                      </a>
                    ) : art.landingUrl ? (
                      <a
                        href={art.landingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded bg-white/10 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-white/20"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Halaman Jurnal
                      </a>
                    ) : null}

                    <button
                      type="button"
                      disabled={isSaved}
                      onClick={() => handleSaveArticle(art)}
                      className="inline-flex items-center gap-1 rounded border border-white/12 bg-white/5 px-2.5 py-1.5 text-[11px] text-[#f4f5f7] hover:bg-white/10 disabled:opacity-50"
                    >
                      <Bookmark className="h-3 w-3" />
                      {isSaved ? 'Tersimpan' : 'Simpan'}
                    </button>

                    <button
                      type="button"
                      onClick={() => sendToThesis(art.title, art.authors, art.year, art.journal, art.pdfUrl || art.landingUrl)}
                      className="inline-flex items-center gap-1 rounded border border-white/12 bg-white/5 px-2.5 py-1.5 text-[11px] text-[#ffd28a] hover:bg-white/10"
                    >
                      <Plus className="h-3 w-3" />
                      Kirim ke Skripsi
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Saved Journal Shelf */}
      <section className="space-y-3 rounded-lg border border-white/10 bg-[#15181c] p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#ffd28a]" />
            <h2 className="text-sm font-semibold text-white">Rak Jurnal PDF Tersimpan ({savedJournals.length})</h2>
          </div>
        </div>
        {savedJournals.length === 0 ? (
          <p className="text-xs text-[#787f85]">
            Belum ada jurnal tersimpan. Cari jurnal di atas lalu klik <strong>Simpan</strong>, atau unggah PDF langsung dari komputer/HP Anda.
          </p>
        ) : (
          <div className="divide-y divide-white/8">
            {savedJournals.map((j) => {
              const localUrl = localPdfUrls[j.id];
              return (
                <div key={j.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">{j.title}</p>
                    <p className="text-[11px] text-[#9ba1a6]">
                      {j.field} · {j.authors} ({j.year ?? '-'}) · {j.journal}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {localUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewPdfUrl({ title: j.title, url: localUrl })}
                        className="rounded border border-white/12 bg-white/10 px-2.5 py-1 text-[11px] text-white hover:bg-white/20"
                      >
                        Baca di Sini
                      </button>
                    )}
                    {j.pdfUrl && (
                      <a
                        href={j.pdfUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded border border-white/12 bg-white/10 px-2.5 py-1 text-[11px] text-white hover:bg-white/20"
                      >
                        Buka PDF
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => sendToThesis(j.title, j.authors, j.year, j.journal, j.pdfUrl || j.landingUrl)}
                      className="rounded border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] text-[#ffd28a] hover:bg-white/10"
                    >
                      + Sitasi
                    </button>
                    <button
                      type="button"
                      aria-label="Hapus jurnal"
                      onClick={() => setSavedJournals((prev) => prev.filter((item) => item.id !== j.id))}
                      className="rounded p-1 text-[#787f85] hover:bg-white/10 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Curated National & Global PDF Portals */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-white">Portal Resmi Jurnal PDF Nasional &amp; Dunia</h2>
          <p className="text-xs text-[#9ba1a6]">
            Kumpulan sumber rujukan resmi untuk Teknik, Kesehatan, Pendidikan, Sosial, Hukum, Pertanian, dan lainnya.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {JOURNAL_PORTALS.map((portal) => (
            <article
              key={portal.id}
              className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#15181c] p-4 hover:border-white/20"
            >
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-[#ffd28a]">{portal.pdfBadge}</p>
                <h3 className="mt-1 text-sm font-semibold text-white">{portal.name}</h3>
                <p className="mt-1 text-[11px] text-[#787f85]">{portal.fields}</p>
                <p className="mt-2 text-xs leading-relaxed text-[#9ba1a6]">{portal.description}</p>
              </div>
              <a
                href={portal.url}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 border-t border-white/8 pt-3 text-xs font-medium text-[#e5484d] hover:text-[#ff787c]"
              >
                Kunjungi Portal
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
