import React, { useEffect, useState } from 'react';
import {
  Brain,
  Calculator,
  Gamepad2,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { useLocalStorage } from '../hooks/useLocalStorage';
import {
  buildMemoryDeck,
  calculateQuizPoints,
  EDU_QUIZ_QUESTIONS,
  generateMathProblem,
  type MathDifficulty,
  type MathProblem,
  type MemoryCard,
} from '../utils/eduGames';
import { ToolGuideBar } from './ToolGuideBar';

type GameTab = 'quiz' | 'memory' | 'math';

interface GameHighScores {
  quizBest: number;
  memoryBestMoves: number | null;
  mathBest: number;
}

export const EduGamesView: React.FC = () => {
  const [tab, setTab] = useState<GameTab>('quiz');
  const [scores, setScores] = useLocalStorage<GameHighScores>('hm_edu_games_best_v1', {
    quizBest: 0,
    memoryBestMoves: null,
    mathBest: 0,
  });

  // Quiz state
  const [qIdx, setQIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizStreak, setQuizStreak] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  // Memory state
  const [deck, setDeck] = useState<MemoryCard[]>(() => buildMemoryDeck());
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [memoryLocked, setMemoryLocked] = useState(false);

  // Math Sprint state
  const [difficulty, setDifficulty] = useState<MathDifficulty>('medium');
  const [mathActive, setMathActive] = useState(false);
  const [mathTimeLeft, setMathTimeLeft] = useState(60);
  const [mathScore, setMathScore] = useState(0);
  const [mathProblem, setMathProblem] = useState<MathProblem>(() => generateMathProblem('medium'));
  const [mathInput, setMathInput] = useState('');
  const [mathFeedback, setMathFeedback] = useState<string | null>(null);

  const memoryWon = deck.length > 0 && deck.every((c) => c.matched);

  useEffect(() => {
    if (!mathActive) return;
    const id = window.setInterval(() => {
      setMathTimeLeft((prev) => {
        if (prev <= 1) {
          setMathActive(false);
          setScores((s) => ({ ...s, mathBest: Math.max(s.mathBest, mathScore) }));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mathActive, mathScore, setScores]);

  const currentQuestion = EDU_QUIZ_QUESTIONS[qIdx];

  const handleAnswerQuiz = (optIdx: number) => {
    if (selectedOpt !== null) return;
    setSelectedOpt(optIdx);
    const correct = optIdx === currentQuestion.answerIndex;
    const nextStreak = correct ? quizStreak + 1 : 0;
    const pts = calculateQuizPoints(correct, quizStreak);
    const nextScore = quizScore + pts;
    setQuizStreak(nextStreak);
    setQuizScore(nextScore);
    if (nextScore > scores.quizBest) {
      setScores((s) => ({ ...s, quizBest: nextScore }));
    }
  };

  const handleNextQuestion = () => {
    if (qIdx + 1 >= EDU_QUIZ_QUESTIONS.length) {
      setQuizFinished(true);
    } else {
      setQIdx((i) => i + 1);
      setSelectedOpt(null);
    }
  };

  const restartQuiz = () => {
    setQIdx(0);
    setSelectedOpt(null);
    setQuizScore(0);
    setQuizStreak(0);
    setQuizFinished(false);
  };

  const handleFlipMemory = (idx: number) => {
    if (memoryLocked || deck[idx].matched || flippedIndices.includes(idx)) return;
    const nextFlipped = [...flippedIndices, idx];
    setFlippedIndices(nextFlipped);
    if (nextFlipped.length === 2) {
      const [a, b] = nextFlipped;
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      if (deck[a].pairId === deck[b].pairId) {
        const updated = deck.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
        setDeck(updated);
        setFlippedIndices([]);
        if (updated.every((c) => c.matched)) {
          setScores((s) => ({
            ...s,
            memoryBestMoves: s.memoryBestMoves === null ? nextMoves : Math.min(s.memoryBestMoves, nextMoves),
          }));
        }
      } else {
        setMemoryLocked(true);
        window.setTimeout(() => {
          setFlippedIndices([]);
          setMemoryLocked(false);
        }, 650);
      }
    }
  };

  const resetMemory = () => {
    setDeck(buildMemoryDeck());
    setFlippedIndices([]);
    setMoves(0);
    setMemoryLocked(false);
  };

  const startMathSprint = () => {
    setMathScore(0);
    setMathTimeLeft(60);
    setMathProblem(generateMathProblem(difficulty));
    setMathInput('');
    setMathFeedback(null);
    setMathActive(true);
  };

  const submitMathAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mathActive) return;
    const val = Number(mathInput.trim());
    if (val === mathProblem.answer) {
      const next = mathScore + 1;
      setMathScore(next);
      setMathFeedback('Benar! Lanjut.');
      if (next > scores.mathBest) {
        setScores((s) => ({ ...s, mathBest: next }));
      }
    } else {
      setMathFeedback(`Kurang tepat (jawaban: ${mathProblem.answer}).`);
    }
    setMathInput('');
    setMathProblem(generateMathProblem(difficulty));
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 p-5 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Game Edukasi &amp; Asah Otak</h1>
          <p className="mt-1 text-sm text-[#9ba1a6]">
            Belajar sambil bermain di sela mengerjakan tugas, skripsi, atau editing video. Seluruh skor tertinggi tersimpan otomatis di perangkat Anda.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-white/10 bg-[#15181c] px-3 py-2 text-xs text-[#ffd28a] tabular-nums shrink-0">
          <Trophy className="h-4 w-4" />
          <span>Kuis: {scores.quizBest} · Memori: {scores.memoryBestMoves ?? '-'} langkah · Hitung: {scores.mathBest}</span>
        </div>
      </div>

      <ToolGuideBar
        title="Game Edukasi HM Creatife Studio"
        summary="Tiga permainan ringan yang bisa dimainkan penuh secara offline tanpa iklan."
        steps={[
          'Pilih Kuis Cerdas untuk menguji wawasan Sains, Teknik, Kesehatan, Pendidikan, dan Video Editing.',
          'Pilih Memori Konsep untuk mencocokkan istilah penting secara cepat.',
          'Pilih Hitung Cepat 60 detik untuk melatih fokus dan kecepatan berhitung.',
        ]}
        outputs={['Offline Penuh', 'Skor Lokal']}
      />

      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {(
          [
            { id: 'quiz', label: 'Kuis Cerdas Lintas Ilmu', icon: Gamepad2 },
            { id: 'memory', label: 'Memori Pasangan Konsep', icon: Brain },
            { id: 'math', label: 'Hitung Cepat 60 Detik', icon: Calculator },
          ] as Array<{ id: GameTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'border-[#e5484d]/60 bg-[#e5484d]/15 text-white'
                  : 'border-white/10 bg-[#15181c] text-[#9ba1a6] hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* GAME 1: KUIS CERDAS */}
      {tab === 'quiz' && (
        <section className="mx-auto max-w-2xl space-y-5 rounded-lg border border-white/10 bg-[#15181c] p-6">
          {!quizFinished ? (
            <>
              <div className="flex items-center justify-between text-xs text-[#9ba1a6] tabular-nums">
                <span>Soal {qIdx + 1} / {EDU_QUIZ_QUESTIONS.length} · <strong className="text-[#ffd28a]">{currentQuestion.subject}</strong></span>
                <span>Skor: <strong className="text-white">{quizScore}</strong> · Beruntun: {quizStreak}</span>
              </div>
              <h2 className="text-lg font-semibold leading-snug text-white">{currentQuestion.question}</h2>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {currentQuestion.options.map((opt, idx) => {
                  const isPicked = selectedOpt === idx;
                  const isCorrect = idx === currentQuestion.answerIndex;
                  let cls = 'border-white/12 bg-[#0e1013] text-[#e2e5ea] hover:border-white/30';
                  if (selectedOpt !== null) {
                    if (isCorrect) cls = 'border-[#30a46c] bg-[#30a46c]/20 text-[#8ee3b7]';
                    else if (isPicked) cls = 'border-[#e5484d] bg-[#e5484d]/20 text-[#ff9fa2]';
                    else cls = 'border-white/8 bg-[#0e1013] text-[#787f85]';
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={selectedOpt !== null}
                      onClick={() => handleAnswerQuiz(idx)}
                      className={`rounded-md border p-3 text-left text-xs font-medium transition-colors ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {selectedOpt !== null && (
                <div className="space-y-3 rounded-md border border-white/10 bg-[#0e1013] p-4">
                  <p className="text-xs leading-relaxed text-[#e2e5ea]">
                    <strong className={selectedOpt === currentQuestion.answerIndex ? 'text-[#8ee3b7]' : 'text-[#ff9fa2]'}>
                      {selectedOpt === currentQuestion.answerIndex ? 'Tepat sekali! ' : 'Belum tepat. '}
                    </strong>
                    {currentQuestion.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c]"
                  >
                    {qIdx + 1 >= EDU_QUIZ_QUESTIONS.length ? 'Lihat Hasil Akhir' : 'Soal Berikutnya'}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4 py-6 text-center">
              <Trophy className="mx-auto h-10 w-10 text-[#ffd28a]" />
              <h2 className="text-xl font-bold text-white">Kuis Selesai!</h2>
              <p className="text-sm text-[#c7cdd4] tabular-nums">
                Skor Anda: <strong className="text-white">{quizScore}</strong> · Rekor Terbaik: <strong className="text-[#ffd28a]">{scores.quizBest}</strong>
              </p>
              <button
                type="button"
                onClick={restartQuiz}
                className="inline-flex items-center gap-2 rounded-md bg-[#e5484d] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#d1343c]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Main Lagi
              </button>
            </div>
          )}
        </section>
      )}

      {/* GAME 2: MEMORI KONSEP */}
      {tab === 'memory' && (
        <section className="mx-auto max-w-2xl space-y-4 rounded-lg border border-white/10 bg-[#15181c] p-6">
          <div className="flex items-center justify-between text-xs text-[#9ba1a6] tabular-nums">
            <span>Langkah: <strong className="text-white">{moves}</strong> {memoryWon ? '· Semua pasangan cocok!' : ''}</span>
            <button
              type="button"
              onClick={resetMemory}
              className="inline-flex items-center gap-1 rounded border border-white/12 bg-white/5 px-3 py-1 text-white hover:bg-white/10"
            >
              <RotateCcw className="h-3 w-3" />
              Acak Ulang
            </button>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {deck.map((card, idx) => {
              const revealed = card.matched || flippedIndices.includes(idx);
              return (
                <button
                  key={card.uid}
                  type="button"
                  onClick={() => handleFlipMemory(idx)}
                  className={`flex min-h-[84px] items-center justify-center rounded-md border p-2 text-center text-xs font-semibold transition-colors ${
                    card.matched
                      ? 'border-[#30a46c]/60 bg-[#30a46c]/20 text-[#8ee3b7]'
                      : revealed
                        ? 'border-[#e5484d]/70 bg-[#e5484d]/15 text-white'
                        : 'border-white/10 bg-[#0e1013] text-[#787f85] hover:border-white/25'
                  }`}
                >
                  {revealed ? card.label : '?'}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* GAME 3: HITUNG CEPAT */}
      {tab === 'math' && (
        <section className="mx-auto max-w-lg space-y-5 rounded-lg border border-white/10 bg-[#15181c] p-6 text-center">
          <div className="flex items-center justify-center gap-2 text-xs">
            {(['easy', 'medium', 'hard'] as MathDifficulty[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                disabled={mathActive}
                onClick={() => setDifficulty(lvl)}
                className={`rounded border px-3 py-1 ${
                  difficulty === lvl
                    ? 'border-[#e5484d]/60 bg-[#e5484d]/20 text-white'
                    : 'border-white/10 bg-[#0e1013] text-[#9ba1a6]'
                }`}
              >
                {lvl === 'easy' ? 'Pemula' : lvl === 'medium' ? 'Menengah' : 'Cepat'}
              </button>
            ))}
          </div>

          <div className="flex justify-center gap-8 text-xs text-[#9ba1a6] tabular-nums">
            <span>Waktu: <strong className="font-mono text-lg text-[#ffd28a]">{mathTimeLeft}s</strong></span>
            <span>Skor: <strong className="font-mono text-lg text-white">{mathScore}</strong></span>
          </div>

          {mathActive ? (
            <form onSubmit={submitMathAnswer} className="space-y-4">
              <p className="font-mono text-4xl font-bold text-white">{mathProblem.expression} = ?</p>
              <div className="flex justify-center gap-2">
                <input
                  autoFocus
                  type="number"
                  value={mathInput}
                  onChange={(e) => setMathInput(e.target.value)}
                  className="w-28 rounded-md border border-white/20 bg-[#0e1013] px-3 py-2 text-center font-mono text-lg text-white focus:border-[#e5484d] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c]"
                >
                  Jawab
                </button>
              </div>
              {mathFeedback && <p className="text-xs text-[#c7cdd4]">{mathFeedback}</p>}
            </form>
          ) : (
            <div className="space-y-3 py-4">
              {mathTimeLeft === 0 && (
                <p className="text-sm text-[#8ee3b7]">Waktu habis! Anda menjawab benar {mathScore} soal.</p>
              )}
              <button
                type="button"
                onClick={startMathSprint}
                className="rounded-md bg-[#e5484d] px-6 py-2.5 text-xs font-medium text-white hover:bg-[#d1343c]"
              >
                {mathTimeLeft === 0 ? 'Main Lagi' : 'Mulai Tantangan 60 Detik'}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
