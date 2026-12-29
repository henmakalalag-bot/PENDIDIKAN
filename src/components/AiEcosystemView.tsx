import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Laptop,
  Monitor,
  Smartphone,
  Tablet,
  Tv,
  Wifi,
} from 'lucide-react';
import {
  AI_ECOSYSTEM_CATEGORIES,
  AI_ECOSYSTEM_LINKS,
  type AiEcosystemCategory,
} from '../data/ecosystemLinks';
import { ToolGuideBar } from './ToolGuideBar';

const SUPPORTED_DEVICES = [
  { label: 'Handphone', note: 'Android & iOS (PWA)', icon: Smartphone },
  { label: 'Tablet', note: 'iPad & Android Tab', icon: Tablet },
  { label: 'Laptop', note: 'Windows, macOS, Linux', icon: Laptop },
  { label: 'Komputer PC', note: 'Layar Lebar Studio', icon: Monitor },
  { label: 'Smart TV', note: 'Browser Media & Video', icon: Tv },
  { label: 'Internet & Offline', note: 'Sinkron + Lokal PWA', icon: Wifi },
];

export const AiEcosystemView: React.FC = () => {
  const [category, setCategory] = useState<AiEcosystemCategory>('all');
  const [bridgePrompt, setBridgePrompt] = useState(
    'Buat materi media edukasi kreatif tentang energi terbarukan lengkap dengan narasi video sinematik, ilustrasi modern, dan lagu santai inspiratif.',
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleLinks = useMemo(
    () =>
      category === 'all'
        ? AI_ECOSYSTEM_LINKS
        : AI_ECOSYSTEM_LINKS.filter((item) => item.category === category),
    [category],
  );

  const handleCopyPrompt = async (id = 'global') => {
    try {
      await navigator.clipboard.writeText(bridgePrompt.trim());
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-7 p-5 lg:p-8">
      <div className="border-b border-white/8 pb-5">
        <h1 className="text-2xl font-semibold text-[#f4f5f7]">Ekosistem AI Global &amp; Lintas Perangkat</h1>
        <p className="mt-1 text-sm text-[#9ba1a6]">
          Satu pusat kendali untuk menyambungkan alur kerja HM Creatife Studio dengan berbagai platform AI bahasa, gambar, video, musik, dan edukasi terbaik dunia.
        </p>
      </div>

      <ToolGuideBar
        title="Hub Ekosistem AI Global"
        summary="Tulis satu prompt di sini, salin cepat, lalu lanjutkan di platform AI mana pun"
        steps={[
          'Tulis ide proyek Anda di kotak Jembatan Prompt di bawah.',
          'Pilih kategori AI (Bahasa & Riset, Gambar & Desain, Video & Animasi, Musik & Audio, atau Office & Edukasi).',
          'Klik Salin & Buka pada sistem AI pilihan Anda untuk membuka layanan tersebut di tab baru.',
        ]}
        outputs={['Gemini Built-in (Server)', '26+ Tautan AI Global', 'Akses Multi-Perangkat']}
      />

      {/* Bridge Prompt Composer */}
      <section className="space-y-3 rounded-xl border border-white/10 bg-[#15181c] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="bridge-prompt" className="text-sm font-semibold text-[#f4f5f7]">
            Jembatan Prompt Lintas AI
          </label>
          <button
            type="button"
            onClick={() => void handleCopyPrompt('global')}
            className="flex items-center gap-1.5 rounded-md bg-[#e5484d] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#d1343c] whitespace-nowrap"
          >
            {copiedId === 'global' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedId === 'global' ? 'Prompt Disalin' : 'Salin Prompt Utama'}
          </button>
        </div>
        <textarea
          id="bridge-prompt"
          rows={3}
          value={bridgePrompt}
          onChange={(e) => setBridgePrompt(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-[#0e1013] px-3.5 py-2.5 text-xs leading-relaxed text-[#f4f5f7]"
        />
        <p className="text-[11px] text-[#9ba1a6]">
          AI bawaan <strong className="text-[#f4f5f7]">Google Gemini</strong> aktif langsung di dalam server HM Creatife Studio. Untuk platform lain di bawah, tombol <strong className="text-[#f4f5f7]">Salin &amp; Buka</strong> langsung menyalin prompt Anda dan membuka tab tujuan.
        </p>
      </section>

      {/* Filter Tabs + AI Directory */}
      <section className="space-y-4">
        <div className="flex flex-wrap gap-1.5 border-b border-white/8 pb-3" role="tablist">
          {AI_ECOSYSTEM_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id}
              onClick={() => setCategory(cat.id)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                category === cat.id
                  ? 'border-[#e5484d] bg-[#e5484d]/15 text-white'
                  : 'border-white/10 bg-[#15181c] text-[#9ba1a6] hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleLinks.map((ai) => (
            <article
              key={ai.id}
              className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#15181c] p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[#f4f5f7]">{ai.name}</h2>
                    <p className="text-[11px] text-[#787f85]">
                      {ai.maker} {ai.builtIn ? '· Aktif di Server' : '· Tautan Eksternal'}
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#9ba1a6]">{ai.strength}</p>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/8 pt-3">
                <button
                  type="button"
                  onClick={() => void handleCopyPrompt(ai.id)}
                  className="text-[11px] font-medium text-[#d4d8dd] hover:text-white"
                >
                  {copiedId === ai.id ? 'Prompt Disalin' : 'Salin Prompt'}
                </button>
                <a
                  href={ai.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#e5484d] hover:text-[#ff787c] whitespace-nowrap"
                >
                  Buka Layanan
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Multi-device Accessibility */}
      <section className="space-y-4">
        <div className="border-b border-white/8 pb-3">
          <h2 className="text-lg font-semibold text-[#f4f5f7]">Siap Diakses di Seluruh Media Elektronik</h2>
          <p className="mt-1 text-xs text-[#9ba1a6]">
            Mendukung tampilan responsif, tombol media perangkat keras (Media Session API), musik stereo .WAV, serta instalasi PWA offline.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
          {SUPPORTED_DEVICES.map((dev) => {
            const Icon = dev.icon;
            return (
              <div key={dev.label} className="rounded-lg border border-white/8 bg-[#15181c] p-4">
                <Icon className="h-4 w-4 text-[#e5484d]" aria-hidden="true" />
                <p className="mt-2.5 text-xs font-semibold text-[#f4f5f7]">{dev.label}</p>
                <p className="mt-0.5 text-[11px] text-[#9ba1a6]">{dev.note}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
