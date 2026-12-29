export interface MusicPlatformLink {
  id: string;
  name: string;
  description: string;
  buildUrl: (query: string) => string;
}

export const MUSIC_PLATFORM_LINKS: MusicPlatformLink[] = [
  {
    id: 'youtube-music',
    name: 'YouTube Music',
    description: 'Cari lagu, playlist belajar, dan audio edukasi langsung di YouTube Music.',
    buildUrl: (q) => `https://music.youtube.com/search?q=${encodeURIComponent(q || 'musik santai edukasi')}`,
  },
  {
    id: 'spotify',
    name: 'Spotify',
    description: 'Temukan playlist fokus, lo-fi akademik, dan inspirasi aransemen.',
    buildUrl: (q) => `https://open.spotify.com/search/${encodeURIComponent(q || 'musik fokus belajar')}`,
  },
  {
    id: 'apple-music',
    name: 'Apple Music',
    description: 'Terhubung ke katalog musik lossless di iPhone, iPad, dan Mac.',
    buildUrl: (q) => `https://music.apple.com/us/search?term=${encodeURIComponent(q || 'study ambient music')}`,
  },
  {
    id: 'soundcloud',
    name: 'SoundCloud',
    description: 'Bagikan karya audio independen dan eksplorasi produser kreatif.',
    buildUrl: (q) => `https://soundcloud.com/search?q=${encodeURIComponent(q || 'creative chill music')}`,
  },
  {
    id: 'deezer',
    name: 'Deezer',
    description: 'Putar trek santai dan referensi instrumen lintas perangkat.',
    buildUrl: (q) => `https://www.deezer.com/search/${encodeURIComponent(q || 'relaxing instrumental')}`,
  },
  {
    id: 'bandlab',
    name: 'BandLab',
    description: 'Kolaborasi rekaman lagu, mixing vokal, dan mastering online gratis.',
    buildUrl: () => 'https://www.bandlab.com/',
  },
];

export type AiEcosystemCategory = 'all' | 'language' | 'image' | 'video' | 'music' | 'productivity';

export interface AiPlatformLink {
  id: string;
  name: string;
  maker: string;
  category: Exclude<AiEcosystemCategory, 'all'>;
  strength: string;
  url: string;
  builtIn?: boolean;
}

export const AI_ECOSYSTEM_CATEGORIES: Array<{ id: AiEcosystemCategory; label: string }> = [
  { id: 'all', label: 'Semua AI' },
  { id: 'language', label: 'Bahasa & Riset' },
  { id: 'image', label: 'Gambar & Desain' },
  { id: 'video', label: 'Video & Animasi' },
  { id: 'music', label: 'Musik & Audio' },
  { id: 'productivity', label: 'Office & Edukasi' },
];

export const AI_ECOSYSTEM_LINKS: AiPlatformLink[] = [
  // Language & Research
  {
    id: 'gemini',
    name: 'Google Gemini',
    maker: 'Google',
    category: 'language',
    strength: 'Terhubung langsung di server HM Creatife Studio untuk naskah, riset, lagu & tren.',
    url: 'https://gemini.google.com/',
    builtIn: true,
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    maker: 'OpenAI',
    category: 'language',
    strength: 'Brainstorming ide kreatif, penjelasan konsep, dan penyuntingan tulisan.',
    url: 'https://chatgpt.com/',
  },
  {
    id: 'claude',
    name: 'Claude',
    maker: 'Anthropic',
    category: 'language',
    strength: 'Penulisan mendalam, analisis dokumen panjang, dan penataan struktur akademik.',
    url: 'https://claude.ai/',
  },
  {
    id: 'perplexity',
    name: 'Perplexity AI',
    maker: 'Perplexity',
    category: 'language',
    strength: 'Pencarian ilmiah cepat lengkap dengan sitasi sumber web terbaru.',
    url: 'https://www.perplexity.ai/',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    maker: 'DeepSeek',
    category: 'language',
    strength: 'Penalaran analitis, pemrograman, dan pemecahan soal matematika.',
    url: 'https://chat.deepseek.com/',
  },
  {
    id: 'copilot',
    name: 'Microsoft Copilot',
    maker: 'Microsoft',
    category: 'productivity',
    strength: 'Integrasi langsung untuk Word, Excel, PowerPoint, dan presentasi kelas.',
    url: 'https://copilot.microsoft.com/',
  },
  {
    id: 'meta-ai',
    name: 'Meta AI',
    maker: 'Meta',
    category: 'language',
    strength: 'Asisten cepat untuk konten media sosial dan ide diskusi harian.',
    url: 'https://www.meta.ai/',
  },
  {
    id: 'grok',
    name: 'Grok',
    maker: 'xAI',
    category: 'language',
    strength: 'Pemantauan isu hangat dan analisis diskusi media sosial global.',
    url: 'https://grok.com/',
  },
  // Image & Design
  {
    id: 'midjourney',
    name: 'Midjourney',
    maker: 'Midjourney',
    category: 'image',
    strength: 'Seni visual konseptual dan ilustrasi artistik berkualitas sinema.',
    url: 'https://www.midjourney.com/',
  },
  {
    id: 'adobe-firefly',
    name: 'Adobe Firefly',
    maker: 'Adobe',
    category: 'image',
    strength: 'Desain grafis komersial aman untuk poster, presentasi, dan materi edukasi.',
    url: 'https://firefly.adobe.com/',
  },
  {
    id: 'canva-ai',
    name: 'Canva Magic Studio',
    maker: 'Canva',
    category: 'image',
    strength: 'Template slide pembelajaran, infografis, dan poster cepat lintas perangkat.',
    url: 'https://www.canva.com/magic/',
  },
  {
    id: 'ideogram',
    name: 'Ideogram',
    maker: 'Ideogram',
    category: 'image',
    strength: 'Pembuatan gambar dengan tipografi poster dan judul yang presisi.',
    url: 'https://ideogram.ai/',
  },
  {
    id: 'leonardo',
    name: 'Leonardo AI',
    maker: 'Leonardo',
    category: 'image',
    strength: 'Aset visual kreatif, tekstur 3D, dan storyboard bergaya film.',
    url: 'https://leonardo.ai/',
  },
  // Video & Animation
  {
    id: 'google-flow',
    name: 'Google Veo / Flow',
    maker: 'Google',
    category: 'video',
    strength: 'Pembuatan video sinematik dari teks maupun foto dengan pencahayaan realistis.',
    url: 'https://labs.google/fx/tools/flow',
  },
  {
    id: 'runway',
    name: 'Runway',
    maker: 'Runway',
    category: 'video',
    strength: 'Image-to-Video dan kontrol kamera kreatif untuk kreator film.',
    url: 'https://runwayml.com/',
  },
  {
    id: 'kling',
    name: 'Kling AI',
    maker: 'Kuaishou',
    category: 'video',
    strength: 'Animasi gerak subjek realistis dari satu foto statis.',
    url: 'https://klingai.com/',
  },
  {
    id: 'sora',
    name: 'Sora',
    maker: 'OpenAI',
    category: 'video',
    strength: 'Visualisasi naratif sinematik beresolusi tinggi.',
    url: 'https://sora.com/',
  },
  {
    id: 'luma',
    name: 'Luma Dream Machine',
    maker: 'Luma AI',
    category: 'video',
    strength: 'Transisi kamera 3D halus dari foto maupun keyframe.',
    url: 'https://lumalabs.ai/dream-machine',
  },
  {
    id: 'pika',
    name: 'Pika',
    maker: 'Pika Labs',
    category: 'video',
    strength: 'Klip animasi pendek dan efek gerak kreatif untuk Reels & TikTok.',
    url: 'https://pika.art/',
  },
  // Music & Audio
  {
    id: 'suno',
    name: 'Suno',
    maker: 'Suno',
    category: 'music',
    strength: 'Ubah lirik dari HM Creatife Studio menjadi lagu lengkap dengan vokal.',
    url: 'https://suno.com/',
  },
  {
    id: 'udio',
    name: 'Udio',
    maker: 'Udio',
    category: 'music',
    strength: 'Aransemen musik berbagai genre dengan kualitas produksi tinggi.',
    url: 'https://www.udio.com/',
  },
  {
    id: 'elevenlabs',
    name: 'ElevenLabs',
    maker: 'ElevenLabs',
    category: 'music',
    strength: 'Sulih suara natural, narasi edukasi, dan efek suara sinematik.',
    url: 'https://elevenlabs.io/',
  },
  {
    id: 'mubert',
    name: 'Mubert',
    maker: 'Mubert',
    category: 'music',
    strength: 'Musik latar streaming tanpa henti untuk presentasi dan video edukasi.',
    url: 'https://mubert.com/',
  },
  // Productivity & Education
  {
    id: 'notebooklm',
    name: 'NotebookLM',
    maker: 'Google',
    category: 'productivity',
    strength: 'Ringkas jurnal ilmiah, materi kuliah, dan buat podcast belajar otomatis.',
    url: 'https://notebooklm.google/',
  },
  {
    id: 'wolfram',
    name: 'Wolfram Alpha',
    maker: 'Wolfram',
    category: 'productivity',
    strength: 'Komputasi matematika, fisika, teknik, dan verifikasi rumus ilmiah.',
    url: 'https://www.wolframalpha.com/',
  },
  {
    id: 'google-scholar',
    name: 'Google Scholar',
    maker: 'Google',
    category: 'productivity',
    strength: 'Penelusuran jurnal dan penelitian terdahulu terverifikasi.',
    url: 'https://scholar.google.com/',
  },
];
