export type TvCategory = 'all' | 'nasional' | 'edukasi' | 'internasional' | 'sains';

export interface TvChannelItem {
  id: string;
  name: string;
  network: string;
  category: Exclude<TvCategory, 'all'>;
  description: string;
  watchUrl: string;
  embedYoutubeUrl?: string;
  language: string;
}

export const TV_CATEGORIES: Array<{ id: TvCategory; label: string }> = [
  { id: 'all', label: 'Semua Channel' },
  { id: 'nasional', label: 'Nasional & Berita' },
  { id: 'edukasi', label: 'Pendidikan & Edukasi' },
  { id: 'sains', label: 'Sains & Teknologi' },
  { id: 'internasional', label: 'Internasional' },
];

export const TV_CHANNELS: TvChannelItem[] = [
  {
    id: 'tvri-nasional',
    name: 'TVRI Nasional',
    network: 'LPP TVRI',
    category: 'nasional',
    description: 'Televisi publik Indonesia: berita nasional, budaya Nusantara, dan program pendidikan.',
    watchUrl: 'https://klik.tvri.go.id/',
    language: 'Indonesia',
  },
  {
    id: 'tvri-world',
    name: 'TVRI World',
    network: 'LPP TVRI',
    category: 'edukasi',
    description: 'Siaran internasional Indonesia menampilkan budaya, wisata edukatif, dan berita.',
    watchUrl: 'https://klik.tvri.go.id/detailchannel/TVRI_CH_02',
    language: 'English / ID',
  },
  {
    id: 'tvedukasi',
    name: 'TV Edukasi Kemendikbud',
    network: 'Kemendikbudristek',
    category: 'edukasi',
    description: 'Kanal video pembelajaran resmi untuk guru, pelajar SD–SMA/SMK, dan orang tua.',
    watchUrl: 'https://www.youtube.com/@TelevisiEdukasi',
    language: 'Indonesia',
  },
  {
    id: 'kompas-tv',
    name: 'Kompas TV Live',
    network: 'KG Media',
    category: 'nasional',
    description: 'Liputan berita independen, talkshow edukatif, dan laporan investigasi Indonesia.',
    watchUrl: 'https://www.kompas.tv/live',
    language: 'Indonesia',
  },
  {
    id: 'cnn-id',
    name: 'CNN Indonesia TV',
    network: 'Transmedia',
    category: 'nasional',
    description: 'Siaran berita 24 jam nasional, ekonomi, teknologi, dan peristiwa global.',
    watchUrl: 'https://www.cnnindonesia.com/tv',
    language: 'Indonesia',
  },
  {
    id: 'metro-tv',
    name: 'Metro TV',
    network: 'Media Group',
    category: 'nasional',
    description: 'Berita aktual, diskusi kebijakan publik, dan liputan wawasan kebangsaan.',
    watchUrl: 'https://www.metrotvnews.com/live',
    language: 'Indonesia',
  },
  {
    id: 'cnbc-id',
    name: 'CNBC Indonesia',
    network: 'Transmedia',
    category: 'nasional',
    description: 'Informasi pasar modal, bisnis UMKM, ekonomi makro, dan literasi keuangan.',
    watchUrl: 'https://www.cnbcindonesia.com/tv',
    language: 'Indonesia',
  },
  {
    id: 'nasa-plus',
    name: 'NASA+ Live TV',
    network: 'NASA',
    category: 'sains',
    description: 'Siaran langsung luar angkasa, peluncuran roket, ISS, dan dokumenter astronomi gratis.',
    watchUrl: 'https://plus.nasa.gov/scheduled-video/nasa-tv-live/',
    language: 'English',
  },
  {
    id: 'ted-ed-tv',
    name: 'TED-Ed Channel',
    network: 'TED',
    category: 'edukasi',
    description: 'Animasi edukasi berkualitas tinggi tentang sains, sejarah, logika, dan kreativitas.',
    watchUrl: 'https://www.youtube.com/@TEDEd',
    language: 'English / Sub ID',
  },
  {
    id: 'natgeo',
    name: 'National Geographic',
    network: 'NatGeo',
    category: 'sains',
    description: 'Dokumenter alam, geografi dunia, satwa liar, dan penemuan ilmu pengetahuan.',
    watchUrl: 'https://www.youtube.com/@NatGeo',
    language: 'English',
  },
  {
    id: 'dw-news',
    name: 'DW News Live',
    network: 'Deutsche Welle',
    category: 'internasional',
    description: 'Berita dunia berbahasa Inggris dengan fokus sains, teknologi, dan inovasi Eropa.',
    watchUrl: 'https://www.dw.com/en/live-tv/channel-english',
    language: 'English',
  },
  {
    id: 'aljazeera',
    name: 'Al Jazeera English',
    network: 'Al Jazeera',
    category: 'internasional',
    description: 'Siaran langsung berita global, dokumenter mendalam, dan isu kemanusiaan.',
    watchUrl: 'https://www.aljazeera.com/live',
    language: 'English',
  },
  {
    id: 'france24',
    name: 'France 24 English',
    network: 'France Médias Monde',
    category: 'internasional',
    description: 'Kabar internasional, budaya, dan debat isu global 24 jam nonstop.',
    watchUrl: 'https://www.france24.com/en/live',
    language: 'English',
  },
  {
    id: 'nhk-world',
    name: 'NHK World-Japan',
    network: 'NHK',
    category: 'sains',
    description: 'Teknologi Jepang, dokumenter pendidikan, sains terapan, dan berita Asia.',
    watchUrl: 'https://www3.nhk.or.jp/nhkworld/en/live/',
    language: 'English',
  },
];

export type JournalFieldId =
  | 'semua'
  | 'teknik'
  | 'kesehatan'
  | 'pendidikan'
  | 'komputer'
  | 'ekonomi'
  | 'hukum'
  | 'pertanian';

export interface JournalFieldOption {
  id: JournalFieldId;
  label: string;
  sampleQuery: string;
}

export const JOURNAL_FIELDS: JournalFieldOption[] = [
  { id: 'semua', label: 'Semua Bidang', sampleQuery: 'digital learning education' },
  { id: 'teknik', label: 'Teknik', sampleQuery: 'civil structural engineering concrete' },
  { id: 'kesehatan', label: 'Kesehatan', sampleQuery: 'public health nursing clinical care' },
  { id: 'pendidikan', label: 'Pendidikan', sampleQuery: 'interactive video learning motivation' },
  { id: 'komputer', label: 'Komputer & AI', sampleQuery: 'machine learning computer vision' },
  { id: 'ekonomi', label: 'Ekonomi & Bisnis', sampleQuery: 'SME digital marketing indonesia' },
  { id: 'hukum', label: 'Sosial & Hukum', sampleQuery: 'digital privacy regulation law' },
  { id: 'pertanian', label: 'Pertanian & Alam', sampleQuery: 'sustainable agriculture smart farming' },
];

export interface JournalPortalItem {
  id: string;
  name: string;
  fields: string;
  description: string;
  url: string;
  pdfBadge: string;
}

export const JOURNAL_PORTALS: JournalPortalItem[] = [
  {
    id: 'garuda',
    name: 'GARUDA Kemdiktisaintek',
    fields: 'Teknik · Kesehatan · Pendidikan · Semua',
    description: 'Indeks resmi artikel & PDF jurnal ilmiah perguruan tinggi seluruh Indonesia.',
    url: 'https://garuda.kemdiktisaintek.go.id/',
    pdfBadge: 'PDF Akses Terbuka',
  },
  {
    id: 'neliti',
    name: 'Neliti Indonesia',
    fields: 'Pendidikan · Ekonomi · Hukum · Teknik',
    description: 'Repositori riset Indonesia berisi ribuan makalah, skripsi, dan PDF jurnal lokal.',
    url: 'https://www.neliti.com/',
    pdfBadge: 'PDF Gratis',
  },
  {
    id: 'sinta',
    name: 'SINTA Science & Tech Index',
    fields: 'Semua Bidang Nasional',
    description: 'Direktori peringkat jurnal terakreditasi nasional SINTA 1–6 untuk rujukan kampus.',
    url: 'https://sinta.kemdiktisaintek.go.id/',
    pdfBadge: 'Indeks Akreditasi',
  },
  {
    id: 'pubmed-central',
    name: 'PubMed Central (PMC)',
    fields: 'Kesehatan · Kedokteran · Keperawatan',
    description: 'Arsip teks penuh & PDF jurnal biomedis dan kesehatan dunia dari NIH.',
    url: 'https://pmc.ncbi.nlm.nih.gov/',
    pdfBadge: 'PDF Full-Text',
  },
  {
    id: 'doaj',
    name: 'DOAJ Directory',
    fields: 'Teknik · Kesehatan · Pendidikan · Sosial',
    description: 'Lebih dari 20.000 jurnal ilmiah internasional open-access terverifikasi peer-review.',
    url: 'https://doaj.org/',
    pdfBadge: 'PDF Peer-Reviewed',
  },
  {
    id: 'arxiv',
    name: 'arXiv.org PDF',
    fields: 'Teknik · Fisika · Matematika · AI',
    description: 'Unduh PDF pra-publikasi riset mutakhir ilmu komputer, teknik elektro, dan sains.',
    url: 'https://arxiv.org/',
    pdfBadge: 'PDF Langsung',
  },
  {
    id: 'semantic',
    name: 'Semantic Scholar',
    fields: 'Semua Bidang Global',
    description: 'Pencari literatur cerdas dengan ringkasan otomatis, grafik sitasi, dan tautan PDF.',
    url: 'https://www.semanticscholar.org/',
    pdfBadge: 'Tautan PDF',
  },
  {
    id: 'scielo',
    name: 'SciELO Open Library',
    fields: 'Kesehatan · Pendidikan · Pertanian',
    description: 'Koleksi jurnal ilmiah akses terbuka internasional dengan unduhan PDF gratis.',
    url: 'https://www.scielo.org/',
    pdfBadge: 'PDF Terbuka',
  },
];

export interface SavedJournalPdf {
  id: string;
  title: string;
  authors: string;
  year: number | null;
  journal: string;
  field: string;
  doi?: string | null;
  pdfUrl?: string | null;
  landingUrl?: string | null;
  localFileName?: string;
  savedAt: string;
}
