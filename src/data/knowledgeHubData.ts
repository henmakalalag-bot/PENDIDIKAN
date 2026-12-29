import type { BookProject, StudyFlashcard } from '../types/studio';

export type KnowledgeCategory =
  | 'all'
  | 'encyclopedia'
  | 'courses'
  | 'scholar'
  | 'books'
  | 'indonesia'
  | 'skills';

export interface WorldLibraryResource {
  id: string;
  name: string;
  provider: string;
  category: Exclude<KnowledgeCategory, 'all'>;
  description: string;
  url: string;
  searchUrlTemplate?: string;
}

export const KNOWLEDGE_CATEGORIES: Array<{ id: KnowledgeCategory; label: string }> = [
  { id: 'all', label: 'Semua Sumber' },
  { id: 'indonesia', label: 'Perpustakaan RI' },
  { id: 'encyclopedia', label: 'Ensiklopedia' },
  { id: 'courses', label: 'Kursus & Video' },
  { id: 'scholar', label: 'Jurnal & Riset' },
  { id: 'books', label: 'Buku Gratis' },
  { id: 'skills', label: 'Koding & Kreatif' },
];

export const WORLD_LIBRARY_RESOURCES: WorldLibraryResource[] = [
  {
    id: 'perpusnas',
    name: 'Perpustakaan Nasional RI',
    provider: 'Perpusnas',
    category: 'indonesia',
    description: 'Akses e-resources nasional, koleksi buku digital, majalah ilmiah, dan naskah Nusantara.',
    url: 'https://www.perpusnas.go.id/',
  },
  {
    id: 'garuda',
    name: 'GARUDA Kemdiktisaintek',
    provider: 'Indonesia',
    category: 'indonesia',
    description: 'Portal rujukan digital jurnal ilmiah Indonesia untuk referensi skripsi, tesis, dan artikel.',
    url: 'https://garuda.kemdiktisaintek.go.id/',
    searchUrlTemplate: 'https://garuda.kemdiktisaintek.go.id/documents?q={q}',
  },
  {
    id: 'buku-kemdikbud',
    name: 'SIBI Buku Kemendikbud',
    provider: 'Kemendikbudristek',
    category: 'indonesia',
    description: 'Buku teks pelajaran resmi SD, SMP, SMA/SMK dalam format digital gratis.',
    url: 'https://buku.kemdikbud.go.id/',
  },
  {
    id: 'wikipedia-id',
    name: 'Wikipedia Indonesia',
    provider: 'Wikimedia',
    category: 'encyclopedia',
    description: 'Ensiklopedia bebas terbesar untuk gambaran cepat sejarah, sains, geografi, dan budaya.',
    url: 'https://id.wikipedia.org/',
    searchUrlTemplate: 'https://id.wikipedia.org/w/index.php?search={q}',
  },
  {
    id: 'britannica',
    name: 'Encyclopaedia Britannica',
    provider: 'Britannica',
    category: 'encyclopedia',
    description: 'Referensi ensiklopedia terkurasi untuk fakta akademik, tokoh dunia, dan konsep sains.',
    url: 'https://www.britannica.com/',
    searchUrlTemplate: 'https://www.britannica.com/search?query={q}',
  },
  {
    id: 'wolfram',
    name: 'Wolfram Alpha',
    provider: 'Wolfram',
    category: 'encyclopedia',
    description: 'Mesin komputasi ilmu pengetahuan untuk matematika, fisika, kimia, dan statistik.',
    url: 'https://www.wolframalpha.com/',
    searchUrlTemplate: 'https://www.wolframalpha.com/input?i={q}',
  },
  {
    id: 'khan',
    name: 'Khan Academy',
    provider: 'Nonprofit',
    category: 'courses',
    description: 'Pelajaran gratis interaktif untuk matematika, sains, ekonomi, dan sejarah dari dasar.',
    url: 'https://id.khanacademy.org/',
  },
  {
    id: 'mit-ocw',
    name: 'MIT OpenCourseWare',
    provider: 'MIT',
    category: 'courses',
    description: 'Materi kuliah terbuka langsung dari Massachusetts Institute of Technology.',
    url: 'https://ocw.mit.edu/',
  },
  {
    id: 'coursera',
    name: 'Coursera',
    provider: 'Global',
    category: 'courses',
    description: 'Kursus dari universitas top dunia lengkap dengan mode audit gratis dan sertifikat.',
    url: 'https://www.coursera.org/',
    searchUrlTemplate: 'https://www.coursera.org/search?query={q}',
  },
  {
    id: 'edx',
    name: 'edX',
    provider: 'Harvard / MIT',
    category: 'courses',
    description: 'Kelas online bidang sains data, teknik, humaniora, pendidikan, dan bisnis.',
    url: 'https://www.edx.org/',
  },
  {
    id: 'scholar',
    name: 'Google Scholar',
    provider: 'Google',
    category: 'scholar',
    description: 'Mesin pencari literatur ilmiah, tesis, jurnal peer-reviewed, dan sitasi dunia.',
    url: 'https://scholar.google.com/',
    searchUrlTemplate: 'https://scholar.google.com/scholar?q={q}',
  },
  {
    id: 'doaj',
    name: 'DOAJ Open Access',
    provider: 'DOAJ',
    category: 'scholar',
    description: 'Direktori jutaan artikel jurnal ilmiah akses terbuka dari seluruh negara.',
    url: 'https://doaj.org/',
  },
  {
    id: 'arxiv',
    name: 'arXiv.org',
    provider: 'Cornell Univ.',
    category: 'scholar',
    description: 'Arsip riset mutakhir bidang fisika, matematika, ilmu komputer, dan kecerdasan buatan.',
    url: 'https://arxiv.org/',
  },
  {
    id: 'pubmed',
    name: 'PubMed',
    provider: 'NIH / NLM',
    category: 'scholar',
    description: 'Basis data penelitian kedokteran, biologi, psikologi, dan kesehatan masyarakat.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/',
    searchUrlTemplate: 'https://pubmed.ncbi.nlm.nih.gov/?term={q}',
  },
  {
    id: 'openstax',
    name: 'OpenStax Textbooks',
    provider: 'Rice Univ.',
    category: 'books',
    description: 'Buku teks kuliah peer-reviewed gratis untuk fisika, kimia, biologi, sosiologi, dan kalkulus.',
    url: 'https://openstax.org/',
  },
  {
    id: 'gutenberg',
    name: 'Project Gutenberg',
    provider: 'Public Domain',
    category: 'books',
    description: 'Lebih dari 70.000 e-book klasik dunia gratis untuk sastra, filsafat, dan sejarah.',
    url: 'https://www.gutenberg.org/',
  },
  {
    id: 'archive',
    name: 'Internet Archive',
    provider: 'Nonprofit',
    category: 'books',
    description: 'Perpustakaan digital raksasa berisi buku, film dokumenter, audio, dan arsip web.',
    url: 'https://archive.org/',
    searchUrlTemplate: 'https://archive.org/search?query={q}',
  },
  {
    id: 'mdn',
    name: 'MDN Web Docs',
    provider: 'Mozilla',
    category: 'skills',
    description: 'Dokumentasi terbaik dunia untuk HTML, CSS, JavaScript, dan pengembangan aplikasi web.',
    url: 'https://developer.mozilla.org/id/',
  },
  {
    id: 'nasa-edu',
    name: 'NASA Learning Resources',
    provider: 'NASA',
    category: 'skills',
    description: 'Media visual luar angkasa, sains bumi, dan eksperimen STEM gratis untuk pelajar.',
    url: 'https://www.nasa.gov/learning-resources/',
  },
  {
    id: 'ted-ed',
    name: 'TED-Ed',
    provider: 'TED',
    category: 'skills',
    description: 'Video animasi edukasi singkat yang memikat tentang ide besar, sains, dan sejarah.',
    url: 'https://ed.ted.com/',
  },
];

export interface HandbookSection {
  id: string;
  domain: string;
  title: string;
  summary: string;
  steps: Array<{ heading: string; detail: string }>;
  checklist: string[];
}

export const MASTER_HANDBOOK_SECTIONS: HandbookSection[] = [
  {
    id: 'video-editing',
    domain: 'Video & Media',
    title: 'Pedoman Dasar Video Editing & Sinematografi',
    summary: 'Standar produksi video edukasi & kreator minimal 1,5 menit agar terlihat profesional, alami, dan enak ditonton.',
    steps: [
      {
        heading: '1. Hook 3 Detik Pertama',
        detail: 'Mulai langsung dengan pertanyaan tajam, visual paling kuat, atau fakta mengejutkan agar penonton bertahan.',
      },
      {
        heading: '2. Variasi Gerak Kamera & Komposisi',
        detail: 'Gunakan aturan sepertiga (rule of thirds) dan selang-seling gerakan zoom-in, pan lembut, serta handheld natural.',
      },
      {
        heading: '3. Teknik Transisi J-Cut & L-Cut',
        detail: 'Biarkan suara adegan berikutnya masuk sedikit lebih awal (J-Cut) agar perpindahan antar adegan terasa mulus alami.',
      },
      {
        heading: '4. Keseimbangan Audio & Musik Latar',
        detail: 'Jaga suara narasi utama paling jelas, turunkan volume musik latar di bawah narasi (-18 hingga -24 dB relatif).',
      },
      {
        heading: '5. Subtitle & Identitas Visual',
        detail: 'Tambahkan subtitle akurat berke kontras tinggi serta watermark/logo sendiri di sudut aman layar (safe area).',
      },
    ],
    checklist: [
      'Hook pembuka langsung menangkap perhatian di 3 detik pertama',
      'Durasi sesuai target (minimal 1,5 menit untuk materi edukasi mendalam)',
      'Gerakan kamera antar adegan bervariasi dan tidak monoton',
      'Audio narasi jernih dan musik latar tidak menenggelamkan suara',
      'Subtitle bebas salah ketik dan mudah dibaca di layar HP',
    ],
  },
  {
    id: 'belajar-efektif',
    domain: 'Pembelajaran',
    title: 'Pedoman Metode Belajar Efektif untuk Pelajar',
    summary: 'Gabungan teknik ilmiah terbukti agar materi cepat dipahami dan bertahan lama di ingatan.',
    steps: [
      {
        heading: '1. Teknik Feynman (Jelaskan Ulang)',
        detail: 'Pelajari satu konsep, lalu jelaskan dengan bahasa sederhana seolah mengajari teman yang belum tahu sama sekali.',
      },
      {
        heading: '2. Active Recall (Uji Diri Tanpa Melihat)',
        detail: 'Tutup buku lalu tuliskan semua poin yang diingat, atau gunakan kartu belajar (flashcard) daripada sekadar membaca ulang.',
      },
      {
        heading: '3. Ritme Fokus Pomodoro (25/5)',
        detail: 'Belajar penuh fokus 25 menit tanpa gangguan notifikasi, lalu istirahat 5 menit untuk meregangkan tubuh dan minum air.',
      },
      {
        heading: '4. Catatan Cornell',
        detail: 'Bagi halaman menjadi tiga area: kata kunci/pertanyaan di kiri, catatan inti di kanan, dan ringkasan 2 kalimat di bawah.',
      },
      {
        heading: '5. Pengulangan Berjarak (Spaced Repetition)',
        detail: 'Ulangi materi pada hari ke-1, ke-3, ke-7, dan ke-14 agar berpindah ke memori jangka panjang.',
      },
    ],
    checklist: [
      'Target belajar hari ini ditulis jelas dalam satu kalimat',
      'Ponsel mode hening selama satu siklus fokus 25 menit',
      'Membuat ringkasan sendiri tanpa menyalin kata per kata',
      'Menguji pemahaman minimal dengan 3 kartu tanya-jawab',
      'Istirahat cukup agar otak mengolah dan menyimpan informasi',
    ],
  },
  {
    id: 'skripsi-jurnal',
    domain: 'Karya Ilmiah',
    title: 'Pedoman Penyusunan Skripsi & Jurnal Ilmiah',
    summary: 'Peta kerja terstruktur mulai dari merumuskan masalah hingga siap daftar ujian/publikasi jurnal.',
    steps: [
      {
        heading: '1. Tentukan Masalah & Kesenjangan Riset',
        detail: 'Pastikan judul spesifik, terukur, memiliki objek jelas, serta didukung minimal 5 penelitian terdahulu terverifikasi.',
      },
      {
        heading: '2. Struktur Skripsi (Bab I–V) vs Jurnal (IMRaD)',
        detail: 'Skripsi memuat Pendahuluan, Tinjauan Pustaka, Metodologi, Hasil & Pembahasan, dan Penutup. Jurnal memakai Pendahuluan, Metode, Hasil, Diskusi.',
      },
      {
        heading: '3. Konsistensi Sitasi (APA 7 / IEEE / Chicago)',
        detail: 'Setiap kutipan dalam teks harus muncul di daftar pustaka, dan setiap sumber wajib berasal dari publikasi nyata.',
      },
      {
        heading: '4. Etika Akademik & Anti-Plagiarisme',
        detail: 'Selalu lakukan parafrase bermakna menggunakan kalimat sendiri dan cantumkan kredit penulis asli.',
      },
    ],
    checklist: [
      'Rumusan masalah, tujuan, dan kesimpulan saling menjawab',
      'Matriks penelitian terdahulu membandingkan metode & temuan',
      'Semua sumber sitasi nyata dan sesuai gaya penulisan kampus',
      'Naskah sudah dibaca ulang dari ejaan, tanda baca, dan tata letak .DOCX',
    ],
  },
  {
    id: 'penulisan-buku',
    domain: 'Penulisan Buku',
    title: 'Pedoman Menulis Buku dari Ide hingga Terbit',
    summary: 'Alur lengkap menulis buku pelajaran, modul ajar, non-fiksi praktis, maupun cerita fiksi yang enak dibaca.',
    steps: [
      {
        heading: '1. Tetapkan Pembaca & Janji Buku',
        detail: 'Tuliskan satu kalimat: siapa pembaca Anda dan perubahan apa yang mereka dapatkan setelah selesai membaca.',
      },
      {
        heading: '2. Buat Kerangka 6–10 Bab',
        detail: 'Susun urutan bab dari pemahaman dasar menuju penerapan lanjutan agar alur tidak melompat.',
      },
      {
        heading: '3. Tulis Draf Pertama Tanpa Perfeksionisme',
        detail: 'Kejar kelancaran ide per bab dulu. Penyuntingan bahasa dan detail fakta dilakukan pada tahap kedua.',
      },
      {
        heading: '4. Tambahkan Contoh, Poin Penting & Latihan',
        detail: 'Setiap bab buku edukasi sebaiknya ditutup dengan ringkasan inti dan pertanyaan refleksi atau praktik.',
      },
      {
        heading: '5. Tata Letak, Ekspor .DOCX & Persiapan Cetak/Digital',
        detail: 'Rapikan halaman judul, daftar isi, font nyaman dibaca, lalu simpan cadangan dan ekspor berkas Word siap cetak.',
      },
    ],
    checklist: [
      'Judul, subjudul, dan sinopsis menarik perhatian pembaca',
      'Alur antar bab konsisten dan saling membangun',
      'Tersedia ringkasan atau latihan di tiap akhir bab',
      'Telah melalui penyuntingan ejaan serta diekspor ke format .DOCX',
    ],
  },
  {
    id: 'aktivitas-sop',
    domain: 'Manajemen Aktivitas',
    title: 'Pedoman Perencanaan Semua Aktivitas & Produktivitas',
    summary: 'Kerangka dasar mengatur kegiatan belajar, proyek kreatif, acara sekolah, maupun pekerjaan kantor.',
    steps: [
      {
        heading: '1. Rumuskan Tujuan SMART',
        detail: 'Spesifik, Terukur, Dapat Dicapai, Relevan, dan Memiliki Batas Waktu yang jelas.',
      },
      {
        heading: '2. Pilih Prioritas dengan Matriks Eisenhower',
        detail: 'Kerjakan segera hal Penting & Mendesak, jadwalkan Penting namun Tidak Mendesak, hindari distraksi tak penting.',
      },
      {
        heading: '3. Pecah Menjadi Tugas Kecil 30–60 Menit',
        detail: 'Pekerjaan besar terasa ringan jika dibagi ke langkah konkret yang masing-masing menghasilkan output nyata.',
      },
      {
        heading: '4. Evaluasi & Simpan Dokumentasi',
        detail: 'Catat apa yang berjalan baik, kendala yang muncul, lalu simpan cadangan dokumen agar bisa digunakan kembali.',
      },
    ],
    checklist: [
      'Tujuan utama dan tenggat waktu sudah ditetapkan',
      'Tiga prioritas teratas hari ini sudah dipilih',
      'Alat, bahan, dan referensi pendukung sudah siap',
      'Hasil kegiatan dievaluasi dan dicadangkan otomatis',
    ],
  },
];

export const INITIAL_BOOK_PROJECT: BookProject = {
  id: 'book-hm-1',
  title: 'Panduan Kreatif Belajar di Era Digital',
  subtitle: 'Cara Cerdas Memadukan Video, Riset Ilmiah, dan Catatan Terstruktur',
  author: 'HM Creatife Studio',
  publisher: 'Pustaka Belajar Mandiri',
  genre: 'Buku Pelajaran / Modul',
  audience: 'Pelajar, Mahasiswa, Guru & Kreator Pemula',
  language: 'id',
  synopsis:
    'Buku ini menjadi teman praktis bagi siapa pun yang ingin belajar lebih cepat, menghasilkan karya tulis maupun video edukasi bermutu tinggi, dan merencanakan aktivitas sehari-hari dengan penuh keyakinan.',
  chapters: [
    {
      id: 'ch-1',
      number: 1,
      title: 'Mengapa Belajar Aktif Lebih Kuat dari Menghafal',
      summary: 'Mengenal perbedaan membaca pasif dengan memahami konsep lewat praktik nyata.',
      content:
        'Banyak pelajar menghabiskan berjam-jam menatap halaman buku, namun hanya sedikit yang benar-benar melekat keesokan harinya. Penyebab utamanya bukan kurangnya kecerdasan, melainkan cara belajar yang terlalu pasif.\n\nKetika kita mengubah materi menjadi sebuah pertanyaan, ringkasan singkat, atau video penjelasan sederhana, otak dipaksa menyusun ulang informasi. Proses inilah yang membangun pemahaman mendalam dan tahan lama.\n\nMulailah setiap sesi belajar dengan satu pertanyaan sederhana: "Bagaimana saya menjelaskan topik ini kepada seorang teman dalam dua menit?" Dari sana, pengetahuan tidak lagi terasa berat, melainkan hidup dan menyenangkan.',
      keyTakeaways: [
        'Membaca ulang saja memberi rasa kenal semu, bukan penguasaan.',
        'Menjelaskan ulang dengan bahasa sendiri menguji pemahaman asli.',
        'Mengubah materi menjadi karya visual atau tulisan memperkuat ingatan.',
      ],
      reflectionPrompt:
        'Pilih satu topik yang sedang Anda pelajari hari ini. Tuliskan inti materinya dalam 3 kalimat sederhana tanpa melihat catatan.',
    },
    {
      id: 'ch-2',
      number: 2,
      title: 'Merancang Media Video Edukasi yang Memikat',
      summary: 'Prinsip hook, alur cerita, audio jernih, dan subtitle untuk video pembelajaran.',
      content:
        'Video pembelajaran yang baik tidak harus menggunakan peralatan mahal. Kuncinya terletak pada struktur cerita yang jelas: pembuka yang menarik di tiga detik pertama, penjelasan inti yang bertahap, serta penutup yang mengajak penonton mempraktikkan ilmu tersebut.\n\nGunakan variasi sudut dan gerak kamera yang lembut agar mata penonton tetap nyaman. Pastikan suara narasi terdengar lebih dominan daripada musik latar, dan lengkapi selalu dengan subtitle yang mudah dibaca.',
      keyTakeaways: [
        'Struktur 3 bagian: Hook, Inti, dan Ajakan Praktik.',
        'Audio jernih lebih menentukan kenyamanan daripada efek berlebihan.',
        'Subtitle memperluas jangkauan belajar di berbagai kondisi.',
      ],
      reflectionPrompt:
        'Tuliskan satu kalimat hook pembuka untuk video edukasi berdurasi 1,5 menit tentang bidang yang paling Anda kuasai.',
    },
    {
      id: 'ch-3',
      number: 3,
      title: 'Menulis Naskah Ilmiah dan Buku dengan Jujur',
      summary: 'Menjaga konsistensi argumen, sitasi terpercaya, dan kebiasaan menyunting.',
      content: '',
      keyTakeaways: [],
      reflectionPrompt: '',
    },
  ],
  updatedAt: new Date().toISOString(),
};

export const INITIAL_FLASHCARDS: StudyFlashcard[] = [
  {
    id: 'fc-1',
    subject: 'Metode Belajar',
    front: 'Apa itu Teknik Feynman dalam belajar?',
    back: 'Memahami suatu konsep secara mendalam dengan cara menjelaskannya kembali memakai bahasa sederhana seolah mengajari orang awam.',
    mastered: false,
  },
  {
    id: 'fc-2',
    subject: 'Video Editing',
    front: 'Apa perbedaan J-Cut dan L-Cut?',
    back: 'J-Cut: audio adegan berikutnya masuk lebih dulu sebelum gambarnya. L-Cut: audio adegan sebelumnya tetap berlanjut saat gambar sudah berpindah.',
    mastered: false,
  },
  {
    id: 'fc-3',
    subject: 'Skripsi & Jurnal',
    front: 'Apa kepanjangan struktur jurnal IMRaD?',
    back: 'Introduction (Pendahuluan), Methods (Metode), Results (Hasil), and Discussion (Pembahasan).',
    mastered: false,
  },
  {
    id: 'fc-4',
    subject: 'Penulisan Buku',
    front: 'Mengapa draf pertama sebaiknya tidak langsung diedit terlalu ketat?',
    back: 'Agar alur ide mengalir utuh sampai selesai; penyuntingan bahasa dan struktur lebih efektif dilakukan setelah draf rampung.',
    mastered: false,
  },
];
