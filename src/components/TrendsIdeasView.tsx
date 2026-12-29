import React, { useMemo, useState } from 'react';
import { ArrowUpRight, CalendarPlus, ExternalLink, Loader2, RefreshCw, Search } from 'lucide-react';
import type { GroundedSource, SocialPlatform, TrendingTopic } from '../types/studio';
import { useAccess } from '../contexts/AccessContext';
import { postJson } from '../utils/api';
import { ToolGuideBar } from './ToolGuideBar';

interface TrendsIdeasViewProps {
  topics: TrendingTopic[];
  setTopics: React.Dispatch<React.SetStateAction<TrendingTopic[]>>;
  isOffline: boolean;
  onUseTopicInStudio: (topic: TrendingTopic) => void;
  onSendToSchedule: (payload: { title: string; platform: SocialPlatform; caption: string }) => void;
}

const PLATFORMS = ['Semua', 'TikTok', 'Instagram Reels', 'YouTube Shorts'] as const;
const CATEGORIES = ['Semua', 'Teknologi', 'Bisnis & UMKM', 'Edukasi', 'Kuliner', 'Gaya Hidup', 'Keuangan'] as const;

export const TrendsIdeasView: React.FC<TrendsIdeasViewProps> = ({
  topics,
  setTopics,
  isOffline,
  onUseTopicInStudio,
  onSendToSchedule,
}) => {
  const { consumeCommand } = useAccess();
  const [platformFilter, setPlatformFilter] = useState<string>('Semua');
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [sources, setSources] = useState<GroundedSource[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState<string>('Data kurasi siap pakai');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return topics.filter((t) => {
      if (platformFilter !== 'Semua' && t.platform !== platformFilter) return false;
      if (categoryFilter !== 'Semua' && t.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.summary.toLowerCase().includes(q) ||
        t.hashtags.some((h) => h.toLowerCase().includes(q))
      );
    });
  }, [topics, platformFilter, categoryFilter, query]);

  const handleAnalyzeLive = async () => {
    if (isOffline) {
      setError('Mode Offline aktif. Hubungkan internet untuk menarik analisis tren terbaru.');
      return;
    }
    const allowed = await consumeCommand('Analisis Tren Real-Time');
    if (!allowed) return;
    setLoading(true);
    setError(null);
    try {
      const res = await postJson<{
        topics: Array<Omit<TrendingTopic, 'id'>>;
        sources: GroundedSource[];
      }>('/api/ai/trends', {
        platform: platformFilter,
        category: categoryFilter,
        query: query.trim(),
      });

      if (!res.topics || res.topics.length === 0) {
        throw new Error('Tidak ditemukan topik tren baru untuk filter saat ini.');
      }

      const mapped: TrendingTopic[] = res.topics.map((t, idx) => ({
        id: `tr-live-${Date.now()}-${idx}`,
        title: t.title || 'Topik Tren',
        platform:
          t.platform === 'Instagram Reels' || t.platform === 'YouTube Shorts' ? t.platform : 'TikTok',
        category: t.category || 'Umum',
        summary: t.summary || '',
        hookIdea: t.hookIdea || '',
        format: t.format || 'Video pendek',
        bestTime: t.bestTime || '19:30 WIB',
        growthLabel: t.growthLabel || 'Sedang naik',
        hashtags: Array.isArray(t.hashtags) ? t.hashtags : [],
        videoPrompt: t.videoPrompt || t.title || '',
      }));

      setTopics(mapped);
      setSources(Array.isArray(res.sources) ? res.sources : []);
      setLastUpdatedLabel('Diperbarui dari pencarian web');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menganalisis tren terbaru.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 p-5 lg:p-8">
      <div className="flex flex-col gap-4 border-b border-white/8 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[#f4f5f7]">Tren &amp; Ide Konten</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#9ba1a6]">
            Pantau topik populer di media sosial Indonesia, pilih sudut cerita yang relevan, lalu kirim langsung menjadi storyboard di Studio Video.
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void handleAnalyzeLive()}
          className="flex items-center justify-center gap-2 rounded-md bg-[#e5484d] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#d1343c] disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
          {loading ? 'Menganalisis...' : 'Analisis Tren Terbaru'}
        </button>
      </div>

      <ToolGuideBar
        title="Tren & Ide Konten"
        summary="Cari topik populer lalu kirim jadi storyboard video dalam satu klik"
        steps={[
          'Pilih platform (TikTok, Reels, YouTube Shorts) dan kategori yang sesuai dengan audiens Anda.',
          'Tekan Analisis Tren Terbaru untuk memperbarui topik dari pencarian web terkini.',
          'Klik Gunakan di Studio pada topik pilihan agar otomatis menjadi alur adegan 1,5 menit.',
        ]}
        outputs={['Storyboard 8 Adegan', 'Hook Pembuka', 'Draf Jadwal Unggah']}
      />

      {/* Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-md border border-white/10 bg-[#15181c] p-1" role="group" aria-label="Filter platform">
          {PLATFORMS.map((plat) => (
            <button
              key={plat}
              type="button"
              onClick={() => setPlatformFilter(plat)}
              aria-pressed={platformFilter === plat}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                platformFilter === plat ? 'bg-white/14 text-white' : 'text-[#9ba1a6] hover:text-white'
              }`}
            >
              {plat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#787f85]" aria-hidden="true" />
            <input
              type="search"
              aria-label="Cari topik tren"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari topik atau hashtag..."
              className="w-full rounded-md border border-white/10 bg-[#15181c] py-2 pl-9 pr-3 text-xs text-[#f4f5f7] placeholder:text-[#787f85]"
            />
          </div>

          <select
            aria-label="Filter kategori"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-md border border-white/10 bg-[#15181c] px-3 py-2 text-xs text-[#f4f5f7]"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat === 'Semua' ? 'Semua Kategori' : cat}</option>
            ))}
          </select>
        </div>
      </div>

      <p className="text-xs text-[#787f85] tabular-nums">
        Menampilkan {filtered.length} dari {topics.length} topik · {lastUpdatedLabel}
      </p>

      {error && (
        <div role="alert" className="rounded-md border border-[#e5484d]/40 bg-[#e5484d]/10 px-4 py-3 text-xs text-[#ffb3b6]">
          {error}
        </div>
      )}

      {/* Topics Editorial Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-white/8 bg-[#15181c] p-10 text-center">
          <p className="text-sm font-medium text-[#f4f5f7]">Tidak ada topik yang cocok dengan filter ini.</p>
          <p className="mt-1 text-xs text-[#9ba1a6]">Ubah kata kunci pencarian atau tekan Analisis Tren Terbaru.</p>
          <button
            type="button"
            onClick={() => {
              setPlatformFilter('Semua');
              setCategoryFilter('Semua');
              setQuery('');
            }}
            className="mt-4 rounded-md border border-white/12 px-3.5 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-white/8"
          >
            Atur Ulang Filter
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2" data-testid="trends-list">
          {filtered.map((topic, idx) => (
            <article
              key={topic.id}
              className="flex flex-col justify-between rounded-lg border border-white/8 bg-[#15181c] p-5"
            >
              <div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9ba1a6]">
                  <span className="font-mono text-[#787f85] tabular-nums">{String(idx + 1).padStart(2, '0')}.</span>
                  <span className="font-medium text-[#f4f5f7]">{topic.platform}</span>
                  <span aria-hidden="true">·</span>
                  <span>{topic.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#30a46c] tabular-nums">{topic.growthLabel}</span>
                </div>

                <h2 className="mt-2.5 text-lg font-semibold leading-snug text-[#f4f5f7]">{topic.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#9ba1a6]">{topic.summary}</p>

                <div className="mt-4 border-t border-white/8 pt-3">
                  <p className="text-xs text-[#787f85]">Saran hook 3 detik pertama</p>
                  <p className="mt-1 font-serif text-sm italic text-[#f4f5f7]">“{topic.hookIdea}”</p>
                </div>

                <p className="mt-3 text-xs text-[#9ba1a6]">
                  {topic.format} · Jam optimal {topic.bestTime}
                </p>
                {topic.hashtags.length > 0 && (
                  <p className="mt-1.5 text-xs text-[#787f85]">{topic.hashtags.join(' ')}</p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/8 pt-4">
                <button
                  type="button"
                  onClick={() => onUseTopicInStudio(topic)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-white/10 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#e5484d] whitespace-nowrap"
                >
                  Gunakan Ide
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendToSchedule({
                      title: topic.title,
                      platform: topic.platform,
                      caption: `${topic.hookIdea}\n\n${topic.hashtags.join(' ')}`.trim(),
                    })
                  }
                  className="flex items-center gap-1.5 rounded-md border border-white/10 px-3 py-2 text-xs font-medium text-[#9ba1a6] transition-colors hover:bg-white/6 hover:text-white whitespace-nowrap"
                >
                  <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Jadwalkan
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Grounded Web Sources */}
      {sources.length > 0 && (
        <section className="border-t border-white/8 pt-5">
          <h3 className="text-xs font-semibold text-[#9ba1a6]">Sumber Pencarian Web</h3>
          <ul className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
            {sources.slice(0, 8).map((src) => (
              <li key={src.url} className="truncate">
                <a
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-[#9ba1a6] underline-offset-2 hover:text-white hover:underline"
                >
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{src.title}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
