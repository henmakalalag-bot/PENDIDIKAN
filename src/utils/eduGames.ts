export interface QuizQuestion {
  id: string;
  subject: string;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export const EDU_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    subject: 'Sains',
    question: 'Planet manakah di Tata Surya yang dikenal sebagai "Planet Merah"?',
    options: ['Venus', 'Mars', 'Jupiter', 'Merkurius'],
    answerIndex: 1,
    explanation: 'Mars berwarna kemerahan karena kandungan oksida besi (karat) yang tinggi di permukaannya.',
  },
  {
    id: 'q2',
    subject: 'Teknik',
    question: 'Dalam AutoCAD dan desain 3D, format berkas yang umum digunakan untuk pertukaran gambar teknik adalah...',
    options: ['.MP3', '.DXF', '.WAV', '.SRT'],
    answerIndex: 1,
    explanation: 'DXF (Drawing Exchange Format) adalah format standar terbuka buatan Autodesk untuk gambar teknik CAD.',
  },
  {
    id: 'q3',
    subject: 'Kesehatan',
    question: 'Berapa kisaran detak jantung istirahat normal orang dewasa yang sehat per menit?',
    options: ['30–40 bpm', '60–100 bpm', '120–150 bpm', '160–190 bpm'],
    answerIndex: 1,
    explanation: 'Detak jantung istirahat dewasa sehat umumnya berada di kisaran 60 sampai 100 denyut per menit.',
  },
  {
    id: 'q4',
    subject: 'Pendidikan',
    question: 'Dalam teknik belajar Pomodoro, berapa lama durasi satu sesi fokus standar sebelum istirahat singkat?',
    options: ['10 menit', '25 menit', '60 menit', '90 menit'],
    answerIndex: 1,
    explanation: 'Teknik Pomodoro membagi fokus menjadi 25 menit bekerja penuh diikuti 5 menit istirahat.',
  },
  {
    id: 'q5',
    subject: 'Karya Ilmiah',
    question: 'Apa urutan bagian dalam struktur artikel jurnal ilmiah internasional IMRaD?',
    options: [
      'Intro, Method, Result, Discussion',
      'Index, Media, Review, Data',
      'Idea, Map, Research, Draft',
      'Intro, Model, Reference, Date',
    ],
    answerIndex: 0,
    explanation: 'IMRaD adalah singkatan dari Introduction, Methods, Results, and Discussion.',
  },
  {
    id: 'q6',
    subject: 'Video Editing',
    question: 'Istilah saat suara dari adegan berikutnya mulai terdengar sebelum gambarnya muncul disebut...',
    options: ['Jump Cut', 'J-Cut', 'Freeze Frame', 'Crop Factor'],
    answerIndex: 1,
    explanation: 'Pada J-Cut, audio adegan baru masuk mendahului visualnya sehingga transisi terasa lebih mengalir.',
  },
  {
    id: 'q7',
    subject: 'Matematika',
    question: 'Berapa hasil dari 15% × 200?',
    options: ['20', '25', '30', '35'],
    answerIndex: 2,
    explanation: '10% dari 200 adalah 20, dan 5% adalah 10, sehingga 20 + 10 = 30.',
  },
  {
    id: 'q8',
    subject: 'Teknologi',
    question: 'Protokol apa yang digunakan agar halaman web dan data terenkripsi aman di internet?',
    options: ['HTTP', 'FTP', 'HTTPS', 'SMTP'],
    answerIndex: 2,
    explanation: 'HTTPS (HTTP Secure) mengenkripsi komunikasi antara peramban dan server menggunakan TLS.',
  },
  {
    id: 'q9',
    subject: 'Kesehatan',
    question: 'Vitamin yang banyak disintesis kulit saat terpapar sinar matahari pagi adalah...',
    options: ['Vitamin A', 'Vitamin B1', 'Vitamin C', 'Vitamin D'],
    answerIndex: 3,
    explanation: 'Sinar UVB membantu tubuh membentuk Vitamin D yang penting bagi kesehatan tulang dan imun.',
  },
  {
    id: 'q10',
    subject: 'Pendidikan',
    question: 'Metode belajar dengan cara menjelaskan ulang konsep menggunakan bahasa sederhana disebut...',
    options: ['Teknik Feynman', 'Metode Acak', 'Skimming Cepat', 'Hafalan Tunggal'],
    answerIndex: 0,
    explanation: 'Teknik Feynman memastikan pemahaman sejati dengan menyederhanakan konsep seperti mengajari pemula.',
  },
];

export interface MemoryPair {
  pairId: string;
  left: string;
  right: string;
}

export const EDU_MEMORY_PAIRS: MemoryPair[] = [
  { pairId: 'p1', left: 'E = mc²', right: 'Energi & Massa' },
  { pairId: 'p2', left: 'APA 7', right: 'Gaya Sitasi' },
  { pairId: 'p3', left: '.DXF', right: 'AutoCAD 3D' },
  { pairId: 'p4', left: 'BPM', right: 'Tempo Musik' },
  { pairId: 'p5', left: 'IMRaD', right: 'Struktur Jurnal' },
  { pairId: 'p6', left: 'H₂O', right: 'Molekul Air' },
];

export interface MemoryCard {
  uid: string;
  pairId: string;
  label: string;
  matched: boolean;
}

export function buildMemoryDeck(pairs: MemoryPair[] = EDU_MEMORY_PAIRS): MemoryCard[] {
  const deck: MemoryCard[] = [];
  for (const p of pairs) {
    deck.push({ uid: `${p.pairId}-a`, pairId: p.pairId, label: p.left, matched: false });
    deck.push({ uid: `${p.pairId}-b`, pairId: p.pairId, label: p.right, matched: false });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export type MathDifficulty = 'easy' | 'medium' | 'hard';

export interface MathProblem {
  expression: string;
  answer: number;
}

export function generateMathProblem(difficulty: MathDifficulty = 'medium'): MathProblem {
  const max = difficulty === 'easy' ? 12 : difficulty === 'medium' ? 25 : 50;
  const ops = difficulty === 'easy' ? ['+', '-'] : ['+', '-', '×'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  const a = Math.floor(Math.random() * max) + 2;
  const b = Math.floor(Math.random() * (op === '×' ? Math.min(12, max) : max)) + 2;
  if (op === '+') return { expression: `${a} + ${b}`, answer: a + b };
  if (op === '-') {
    const hi = Math.max(a, b);
    const lo = Math.min(a, b);
    return { expression: `${hi} − ${lo}`, answer: hi - lo };
  }
  return { expression: `${a} × ${b}`, answer: a * b };
}

export function calculateQuizPoints(correct: boolean, streak: number): number {
  if (!correct) return 0;
  return 10 + Math.min(streak, 5) * 2;
}
