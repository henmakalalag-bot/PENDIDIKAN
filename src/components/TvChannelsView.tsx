import React, { useMemo, useState } from 'react';
import { ExternalLink, Search, Star, Tv } from 'lucide-react';
import { TV_CATEGORIES, TV_CHANNELS, type TvCategory } from '../data/tvAndJournalsData';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { ToolGuideBar } from './ToolGuideBar';

export const TvChannelsView: React.FC = () => {
  const [category, setCategory] = useState<TvCategory>('all');
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useLocalStorage<string[]>('hm_tv_favorites_v1', ['tvri-nasional', 'nasa-plus']);
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const filteredChannels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TV_CHANNELS.filter((ch) => {
      const catOk = category === 'all' || ch.category === category;
      const favOk = !onlyFavorites || favorites.includes(ch.id);
      const textOk =
        !q ||
        ch.name.toLowerCase().includes(q) ||
        ch.network.toLowerCase().includes(q) ||
        ch.description.toLowerCase().includes(q);
      return catOk && favOk && textOk;
    });
  }, [category, query, favorites, onlyFavorites]);

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 p-5 lg:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Channel TV &amp; Siaran Edukasi</h1>
        <p className="mt-1 text-sm text-[#9ba1a6]">
          Akses cepat siaran televisi publik resmi Indonesia, kanal pendidikan, sains luar angkasa, dan berita dunia dari HP, tablet, laptop, maupun Smart TV.
        </p>
      </div>

      <ToolGuideBar
        title="Channel TV & Siaran Edukasi"
        summary="Tautan resmi ke 14 stasiun TV & kanal edukasi bebas akses tanpa pemutar tidak resmi."
        steps={[
          'Saring berdasarkan kategori (Nasional, Pendidikan, Sains & Teknologi, Internasional).',
          'Klik bintang untuk menyimpan channel favorit Anda di perangkat.',
          'Klik Tonton Siaran Resmi untuk membuka live stream langsung di situs stasiun resmi.',
        ]}
        outputs={['Lintas Perangkat', 'Favorit Lokal']}
      />

      <div className="flex flex-col gap-3 rounded-lg border border-white/10 bg-[#15181c] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {TV_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                category === cat.id
                  ? 'border-[#e5484d]/60 bg-[#e5484d]/20 text-white'
                  : 'border-white/10 bg-[#0e1013] text-[#9ba1a6] hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              onlyFavorites
                ? 'border-[#ffd28a]/60 bg-[#ffd28a]/15 text-[#ffd28a]'
                : 'border-white/10 bg-[#0e1013] text-[#9ba1a6] hover:text-white'
            }`}
          >
            <Star className="h-3.5 w-3.5" />
            Favorit ({favorites.length})
          </button>
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#787f85]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari stasiun TV..."
            className="w-full rounded-md border border-white/12 bg-[#0e1013] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-[#646b72]"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredChannels.map((ch) => {
          const isFav = favorites.includes(ch.id);
          return (
            <article
              key={ch.id}
              className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#15181c] p-5 hover:border-white/20"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white/8 text-[#ffd28a]">
                      <Tv className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-white">{ch.name}</h2>
                      <p className="text-[11px] text-[#787f85]">{ch.network} · {ch.language}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={isFav ? 'Hapus dari favorit' : 'Tambah ke favorit'}
                    onClick={() => toggleFavorite(ch.id)}
                    className={`rounded p-1.5 transition-colors ${
                      isFav ? 'text-[#ffd28a]' : 'text-[#646b72] hover:text-white'
                    }`}
                  >
                    <Star className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#9ba1a6]">{ch.description}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/8 pt-3">
                <a
                  href={ch.watchUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#e5484d] hover:text-[#ff787c]"
                >
                  Tonton Siaran Resmi
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
