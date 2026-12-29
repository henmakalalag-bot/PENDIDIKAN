import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Music2,
  Pause,
  Play,
  Volume2,
  Wand2,
} from 'lucide-react';
import { useAccess } from '../contexts/AccessContext';
import { useMusic } from '../contexts/MusicContext';
import { MUSIC_PLATFORM_LINKS } from '../data/ecosystemLinks';
import { postJson } from '../utils/api';
import {
  formatBpmLabel,
  getMoodPreset,
  MUSIC_MOOD_PRESETS,
  renderMusicTrackToWav,
  type MusicalKey,
} from '../utils/musicEngine';
import { downloadTextFile, slugifyFilename } from '../utils/videoExporter';
import { ToolGuideBar } from './ToolGuideBar';

interface GeneratedSong {
  title: string;
  mood: string;
  bpm: number;
  musicalKey: string;
  chords: string;
  instruments: string[];
  lyrics: string;
  educationalTakeaway: string;
  productionNotes: string;
}

const DEFAULT_SONG: GeneratedSong = {
  title: 'Langkah Cahaya Ilmu',
  mood: 'Santai Edukasi',
  bpm: 88,
  musicalKey: 'C',
  chords: 'Cmaj7 – Am7 – Fmaj7 – Gadd9',
  instruments: ['Piano Rhodes Hangat', 'Gitar Akustik Petik', 'Pad Atmosfer Lembut', 'Marimba Kayu'],
  lyrics: `[Intro]
(Akor piano hangat mengalun lembut, hembusan pagi tenang)

[Verse 1]
Di setiap halaman yang kita buka pelan
Ada dunia baru menunggu untuk ditemukan
Satu tanya kecil, satu langkah berani
Menyalakan cahaya dalam hati sendiri

[Chorus]
Mari belajar dengan jiwa yang tenang
Ilmu mengalir seperti angin pagi yang lapang
Karya tak harus sempurna di hari pertama
Cukup jujur berkarya, terus tumbuh bersama

[Verse 2]
Catat setiap ide yang singgah di pikiran
Gambar, suara, dan cerita kita satukan
Dari layar kecil hingga panggung yang luas
Semangat berkreasi tak pernah mengenal batas

[Bridge]
Pelan-pelan saja, nikmati setiap proses
Kreativitas lahir saat hati terasa bebas

[Chorus]
Mari belajar dengan jiwa yang tenang
Ilmu mengalir seperti angin pagi yang lapang
Karya tak harus sempurna di hari pertama
Cukup jujur berkarya, terus tumbuh bersama

[Outro]
Langkah cahaya ilmu, terus menyala selalu.`,
  educationalTakeaway: 'Belajar menjadi lebih menyenangkan ketika dilakukan dengan tenang, bertahap, dan kreatif.',
  productionNotes: 'Cocok untuk pembuka video pembelajaran, presentasi kelas, maupun latar belajar santai.',
};

const MUSICAL_KEYS: MusicalKey[] = ['C', 'F', 'G', 'Am', 'Dm'];

export const MusicStudioView: React.FC<{ isOffline: boolean }> = ({ isOffline }) => {
  const { consumeCommand } = useAccess();
  const { isPlaying, mood, bpm, rootKey, volume, togglePlay, setMood, setBpm, setRootKey, setVolume } = useMusic();

  const [idea, setIdea] = useState('Lagu santai edukatif tentang semangat belajar, berkarya kreatif dengan teknologi, dan menjaga harapan masa depan');
  const [audience, setAudience] = useState('Pelajar, Mahasiswa & Kreator');
  const [language, setLanguage] = useState<'id' | 'en'>('id');
  const [song, setSong] = useState<GeneratedSong>(DEFAULT_SONG);
  const [loadingSong, setLoadingSong] = useState(false);
  const [copiedLyrics, setCopiedLyrics] = useState(false);
  const [notice, setNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  const [exportDuration, setExportDuration] = useState<15 | 30 | 60>(30);
  const [renderingWav, setRenderingWav] = useState(false);
  const [wavUrl, setWavUrl] = useState<string | null>(null);
  const [wavSizeKb, setWavSizeKb] = useState<number>(0);

  const activePreset = getMoodPreset(mood);
  const platformSearchQuery = song.title || activePreset.name;

  const handleGenerateSong = async () => {
    if (!idea.trim()) {
      setNotice({ type: 'error', text: 'Tuliskan ide atau tema lagu terlebih dahulu.' });
      return;
    }
    if (isOffline) {
      setNotice({ type: 'error', text: 'Mode Offline aktif. Hubungkan internet untuk menciptakan lirik lagu baru dengan AI, atau tetap unduh musik instrumental .WAV secara offline.' });
      return;
    }
    const allowed = await consumeCommand('Buat Lagu & Lirik AI');
    if (!allowed) return;

    setLoadingSong(true);
    setNotice(null);
    try {
      const res = await postJson<{ data: GeneratedSong }>('/api/ai/song', {
        idea: idea.trim(),
        genre: activePreset.name,
        audience,
        language,
      });
      if (!res.data?.lyrics) throw new Error('Respons AI tidak menghasilkan lirik lagu.');
      setSong(res.data);
      if (typeof res.data.bpm === 'number' && res.data.bpm >= 60 && res.data.bpm <= 160) {
        setBpm(Math.round(res.data.bpm));
      }
      const nextKey = res.data.musicalKey as MusicalKey;
      if (MUSICAL_KEYS.includes(nextKey)) {
        setRootKey(nextKey);
      }
      setNotice({ type: 'info', text: `Lagu "${res.data.title}" selesai diciptakan. Tempo dan tangga nada telah disinkronkan ke pemutar studio.` });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Gagal membuat lagu dengan AI.' });
    } finally {
      setLoadingSong(false);
    }
  };

  const handleRenderWav = async () => {
    setRenderingWav(true);
    setNotice(null);
    try {
      const result = await renderMusicTrackToWav({
        mood,
        bpm,
        rootKey,
        durationSec: exportDuration,
      });
      if (wavUrl) URL.revokeObjectURL(wavUrl);
      setWavUrl(result.url);
      setWavSizeKb(Math.round(result.sizeBytes / 1024));
      setNotice({
        type: 'info',
        text: `Audio stereo .WAV (${exportDuration} detik) siap diputar dan diunduh untuk HP, laptop, TV, maupun editor video.`,
      });
    } catch {
      setNotice({ type: 'error', text: 'Gagal merender berkas audio .WAV.' });
    } finally {
      setRenderingWav(false);
    }
  };

  const handleDownloadWav = () => {
    if (!wavUrl) return;
    const a = document.createElement('a');
    a.href = wavUrl;
    a.download = `${slugifyFilename(song.title || activePreset.name, 'hm-musik')}-${bpm}bpm.wav`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleCopyLyrics = async () => {
    try {
      const text = `${song.title} (${song.mood} · ${song.bpm} BPM · Kunci ${song.musicalKey})\nAkor: ${song.chords}\n\n${song.lyrics}`;
      await navigator.clipboard.writeText(text);
      setCopiedLyrics(true);
      window.setTimeout(() => setCopiedLyrics(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadLyrics = () => {
    const text = [
      `# ${song.title}`,
      `Gaya: ${song.mood} | Tempo: ${song.bpm} BPM | Kunci: ${song.musicalKey}`,
      `Progresi Akor: ${song.chords}`,
      `Instrumen: ${(song.instruments ?? []).join(', ')}`,
      '',
      song.lyrics,
      '',
      `Pesan Edukasi: ${song.educationalTakeaway}`,
      `Catatan Produksi: ${song.productionNotes}`,
      '',
      'Dibuat dengan HM Creatife Studio',
    ].join('\n');
    downloadTextFile(text, `${slugifyFilename(song.title, 'lirik-hm-studio')}.txt`, 'text/plain;charset=utf-8');
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-7 p-5 lg:p-8">
      <div className="flex flex-col gap-4 border-b border-white/8 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[#f4f5f7]">Studio Musik &amp; Lagu AI</h1>
          <p className="mt-1 text-sm text-[#9ba1a6]">
            Putar musik santai kependidikan lintas perangkat, ciptakan lagu lengkap dari ide Anda, unduh file .WAV asli, dan terhubung ke YouTube Music serta platform musik lainnya.
          </p>
        </div>
        <button
          type="button"
          onClick={togglePlay}
          data-testid="music-studio-toggle-btn"
          className="flex h-10 items-center gap-2 rounded-md bg-[#e5484d] px-4 text-xs font-medium text-white hover:bg-[#d1343c] whitespace-nowrap self-start sm:self-auto"
        >
          {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
          <span>{isPlaying ? 'Jeda Musik Studio' : 'Putar Musik Studio'}</span>
        </button>
      </div>

      <ToolGuideBar
        title="Studio Musik & Lagu AI"
        summary="Pilih suasana musik edukatif, tulis lagu dari ide, lalu unduh audio stereo .WAV"
        steps={[
          'Pilih salah satu suasana musik di bawah (Santai Edukasi, Kreatif Dinamis, Fokus Belajar, dan lainnya) lalu tekan Putar.',
          'Tulis ide lagu untuk menghasilkan lirik terstruktur, akor, dan rekomendasi instrumen dengan AI.',
          'Klik Render & Unduh .WAV untuk menyimpan audio berkualitas tinggi yang bisa diputar di HP, tablet, laptop, TV, atau editor video.',
        ]}
        outputs={['Audio Stereo .WAV (44.1 kHz)', 'Lirik & Akor (.TXT)', 'Tautan YouTube Music & Spotify']}
      />

      {notice && (
        <div
          role="status"
          className={`rounded-md border px-4 py-2.5 text-xs ${
            notice.type === 'error'
              ? 'border-[#e5484d]/40 bg-[#e5484d]/10 text-[#ffb3b6]'
              : 'border-[#30a46c]/35 bg-[#30a46c]/10 text-[#b7f2d2]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Mood Deck & WAV Renderer */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="space-y-4 rounded-xl border border-white/10 bg-[#15181c] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#f4f5f7]">Pilih Suasana Musik</h2>
            <span className="font-mono text-[11px] text-[#9ba1a6] tabular-nums">
              {activePreset.name} · {formatBpmLabel(bpm)} · Kunci {rootKey}
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {MUSIC_MOOD_PRESETS.map((item) => {
              const active = mood === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMood(item.id)}
                  className={`rounded-lg border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-[#e5484d] bg-[#e5484d]/12 text-white'
                      : 'border-white/8 bg-[#0e1013] text-[#d4d8dd] hover:border-white/25'
                  }`}
                >
                  <p className="text-xs font-semibold text-[#f4f5f7]">{item.name}</p>
                  <p className="mt-0.5 text-[11px] text-[#9ba1a6]">{item.tagline}</p>
                  <p className="mt-1.5 font-mono text-[10px] text-[#787f85] tabular-nums">
                    {item.defaultBpm} BPM · Kunci {item.defaultKey}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid gap-4 border-t border-white/8 pt-4 sm:grid-cols-3 text-xs">
            <div>
              <label htmlFor="music-bpm" className="flex justify-between text-[#9ba1a6]">
                <span>Tempo (BPM)</span>
                <span className="font-mono text-[#f4f5f7] tabular-nums">{bpm}</span>
              </label>
              <input
                id="music-bpm"
                type="range"
                min={65}
                max={140}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="studio-range mt-2 w-full"
              />
            </div>

            <div>
              <span className="block text-[#9ba1a6]">Tangga Nada</span>
              <div className="mt-1.5 flex gap-1">
                {MUSICAL_KEYS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setRootKey(k)}
                    className={`flex-1 rounded border py-1 text-[11px] font-medium ${
                      rootKey === k
                        ? 'border-[#e5484d] bg-[#e5484d]/15 text-white'
                        : 'border-white/10 bg-[#0e1013] text-[#9ba1a6] hover:text-white'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="music-vol" className="flex justify-between text-[#9ba1a6]">
                <span className="flex items-center gap-1">
                  <Volume2 className="h-3 w-3" aria-hidden="true" />
                  Volume
                </span>
                <span className="font-mono text-[#f4f5f7] tabular-nums">{Math.round(volume * 100)}%</span>
              </label>
              <input
                id="music-vol"
                type="range"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                onChange={(e) => setVolume(Number(e.target.value) / 100)}
                className="studio-range mt-2 w-full"
              />
            </div>
          </div>
        </section>

        {/* Export Stereo WAV Box */}
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#15181c] p-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Music2 className="h-4 w-4 text-[#e5484d]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#f4f5f7]">Unduh Musik Stereo (.WAV)</h2>
            </div>
            <p className="text-xs leading-relaxed text-[#9ba1a6]">
              Rakit trek audio 44.1 kHz asli bebas hak cipta dari preset, tempo, dan kunci pilihan Anda — berjalan penuh bahkan saat offline.
            </p>
            <div>
              <span className="block text-[11px] text-[#9ba1a6]">Durasi Ekspor</span>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {([15, 30, 60] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setExportDuration(sec)}
                    className={`rounded-md border py-1.5 text-xs font-medium tabular-nums ${
                      exportDuration === sec
                        ? 'border-[#e5484d] bg-[#e5484d]/15 text-white'
                        : 'border-white/10 bg-[#0e1013] text-[#9ba1a6] hover:text-white'
                    }`}
                  >
                    {sec} detik
                  </button>
                ))}
              </div>
            </div>
            {wavUrl && (
              <div className="space-y-1.5 rounded-lg border border-white/8 bg-[#0e1013] p-3">
                <audio controls src={wavUrl} className="w-full h-9" />
                <p className="text-[11px] text-[#787f85] tabular-nums">
                  Audio siap · {exportDuration}s · {wavSizeKb.toLocaleString('id-ID')} KB
                </p>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={renderingWav}
              onClick={() => void handleRenderWav()}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#e5484d] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#d1343c] disabled:opacity-60"
            >
              {renderingWav ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Music2 className="h-3.5 w-3.5" />}
              {renderingWav ? 'Merakit Audio .WAV...' : 'Rakit Trek Audio .WAV'}
            </button>
            <button
              type="button"
              disabled={!wavUrl}
              onClick={handleDownloadWav}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-white/12 bg-[#1c2026] px-4 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Unduh .WAV
            </button>
          </div>
        </section>
      </div>

      {/* AI Song & Lyrics Composer */}
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <section className="space-y-4 rounded-xl border border-white/10 bg-[#15181c] p-5">
          <h2 className="text-sm font-semibold text-[#f4f5f7]">Buat Lagu dari Ide Anda (AI)</h2>
          <div className="space-y-3 text-xs">
            <div>
              <label htmlFor="song-idea" className="block text-[#9ba1a6]">Ide / Tema Lagu</label>
              <textarea
                id="song-idea"
                rows={4}
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                placeholder="Mis. lagu ceria tentang menjaga lingkungan sekolah, atau lagu motivasi belajar sains..."
                className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs leading-relaxed text-[#f4f5f7]"
              />
            </div>
            <div>
              <label htmlFor="song-audience" className="block text-[#9ba1a6]">Audiens / Tujuan</label>
              <input
                id="song-audience"
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
              />
            </div>
            <div>
              <span className="block text-[#9ba1a6]">Bahasa Lirik</span>
              <div className="mt-1 grid grid-cols-2 gap-2">
                {(['id', 'en'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`rounded-md border py-1.5 text-xs font-medium ${
                      language === lang
                        ? 'border-[#e5484d] bg-[#e5484d]/15 text-white'
                        : 'border-white/10 bg-[#0e1013] text-[#9ba1a6] hover:text-white'
                    }`}
                  >
                    {lang === 'id' ? 'Bahasa Indonesia' : 'English'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={loadingSong}
            onClick={() => void handleGenerateSong()}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#e5484d] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#d1343c] disabled:opacity-60"
          >
            {loadingSong ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
            {loadingSong ? 'Menciptakan Lagu...' : 'Ciptakan Lagu & Lirik AI'}
          </button>
        </section>

        <section className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#15181c] p-5">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-3">
              <div>
                <h3 className="text-lg font-semibold text-[#f4f5f7]">{song.title}</h3>
                <p className="mt-0.5 text-xs text-[#9ba1a6] tabular-nums">
                  {song.mood} · {song.bpm} BPM · Kunci {song.musicalKey} · Akor: {song.chords}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyLyrics()}
                  className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#1c2026] px-3 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 whitespace-nowrap"
                >
                  {copiedLyrics ? <Check className="h-3.5 w-3.5 text-[#30a46c]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedLyrics ? 'Disalin' : 'Salin Lirik'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadLyrics}
                  className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#1c2026] px-3 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Unduh .TXT
                </button>
              </div>
            </div>

            <pre className="mt-4 max-h-72 overflow-y-auto whitespace-pre-wrap font-serif text-sm leading-relaxed text-[#e8eaee]">
              {song.lyrics}
            </pre>
          </div>

          <div className="grid gap-3 border-t border-white/8 pt-3 text-xs sm:grid-cols-2">
            <div>
              <p className="text-[#787f85]">Pesan Edukasi</p>
              <p className="mt-0.5 text-[#d4d8dd]">{song.educationalTakeaway}</p>
            </div>
            <div>
              <p className="text-[#787f85]">Instrumen yang Disarankan</p>
              <p className="mt-0.5 text-[#d4d8dd]">{(song.instruments ?? []).join(' · ')}</p>
            </div>
          </div>
        </section>
      </div>

      {/* Music Streaming & App Connections */}
      <section className="space-y-4">
        <div className="border-b border-white/8 pb-3">
          <h2 className="text-lg font-semibold text-[#f4f5f7]">Terhubung ke YouTube Music &amp; Aplikasi Musik Lainnya</h2>
          <p className="mt-1 text-xs text-[#9ba1a6]">
            Buka langsung di platform musik favorit Anda menggunakan kata kunci <strong className="text-[#f4f5f7]">“{platformSearchQuery}”</strong> lintas HP, tablet, laptop, maupun TV.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MUSIC_PLATFORM_LINKS.map((platform) => (
            <a
              key={platform.id}
              href={platform.buildUrl(platformSearchQuery)}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col justify-between rounded-lg border border-white/10 bg-[#15181c] p-4 transition-colors hover:border-white/25 hover:bg-[#191d23]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#f4f5f7]">{platform.name}</span>
                  <ExternalLink className="h-3.5 w-3.5 text-[#787f85] group-hover:text-[#e5484d]" aria-hidden="true" />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#9ba1a6]">{platform.description}</p>
              </div>
              <span className="mt-3 text-[11px] font-medium text-[#e5484d]">Buka {platform.name}</span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
};
