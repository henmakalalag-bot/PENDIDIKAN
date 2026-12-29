import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  deleteJob,
  getCredits,
  getJob,
  listJobs,
  listTransactions,
  markWebhookProcessed,
  refundCredits,
  updateJob,
} from './server/jobStore.ts';
import { listAdaptersSummary } from './server/providers/videoAdapters.ts';
import { createRateLimiter } from './server/rateLimit.ts';
import {
  generateVideoSchema,
  uploadImageSchema,
  webhookPayloadSchema,
} from './server/schemas.ts';
import {
  getStorageConfigSummary,
  readStoredFile,
  storeUploadedImage,
  verifySignedStorageUrl,
} from './server/storage.ts';
import {
  enqueueVideoJob,
  getQueueStats,
  verifyWebhookSignature,
} from './server/videoQueue.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const MODEL_TEXT = 'gemini-helium';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status = typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: unknown }).status)
        : 0;
      const retryable = status === 429 || status === 500 || status === 503 || status === 504;
      if (!retryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 450 * attempt));
    }
  }
  throw lastError;
}

interface CitationSource {
  url: string;
  title: string;
}

function extractSources(interaction: unknown): CitationSource[] {
  const seen = new Map<string, string>();
  const steps =
    typeof interaction === 'object' && interaction !== null && 'steps' in interaction
      ? (interaction as { steps?: unknown[] }).steps ?? []
      : [];

  for (const step of steps) {
    if (typeof step !== 'object' || step === null) continue;
    const typedStep = step as { type?: string; content?: unknown[] };
    if (typedStep.type !== 'model_output' || !Array.isArray(typedStep.content)) continue;
    for (const block of typedStep.content) {
      if (typeof block !== 'object' || block === null) continue;
      const typedBlock = block as { type?: string; annotations?: unknown[] };
      if (typedBlock.type !== 'text' || !Array.isArray(typedBlock.annotations)) continue;
      for (const ann of typedBlock.annotations) {
        if (typeof ann !== 'object' || ann === null) continue;
        const typedAnn = ann as { type?: string; url?: string; title?: string };
        if (typedAnn.type === 'url_citation' && typedAnn.url && !seen.has(typedAnn.url)) {
          seen.set(typedAnn.url, typedAnn.title?.trim() || typedAnn.url);
        }
      }
    }
  }
  return Array.from(seen.entries()).map(([url, title]) => ({ url, title }));
}

function extractJsonBlock(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const firstBracket = trimmed.indexOf('[');
  const start =
    firstBrace === -1
      ? firstBracket
      : firstBracket === -1
        ? firstBrace
        : Math.min(firstBrace, firstBracket);
  if (start === -1) return trimmed;
  const opener = trimmed[start];
  const closer = opener === '{' ? '}' : ']';
  const end = trimmed.lastIndexOf(closer);
  return end > start ? trimmed.slice(start, end + 1) : trimmed;
}

function handleAiError(res: Response, err: unknown): void {
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : 500;
  const message = err instanceof Error ? err.message : 'Terjadi gangguan pada layanan AI.';

  if (status === 401 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
    res.status(403).json({
      error:
        'Kunci API tidak valid atau tidak memiliki izin. Periksa konfigurasi GEMINI_API_KEY di panel Settings > Secrets.',
      code: 'API_KEY_INVALID',
    });
    return;
  }
  if (status === 429 || /RESOURCE_EXHAUSTED/i.test(message)) {
    res.status(429).json({
      error: 'Kuota permintaan AI sedang penuh. Tunggu beberapa saat lalu coba lagi.',
      code: 'RESOURCE_EXHAUSTED',
    });
    return;
  }
  res.status(status >= 400 && status < 600 ? status : 500).json({
    error: `Gagal memproses permintaan AI: ${message}`,
    code: 'AI_REQUEST_FAILED',
  });
}

function requireAi(res: Response): GoogleGenAI | null {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'Layanan AI belum aktif karena GEMINI_API_KEY belum dikonfigurasi di Settings > Secrets. Anda tetap dapat mengedit secara manual atau mengaktifkan Mode Offline.',
      code: 'AI_NOT_CONFIGURED',
    });
    return null;
  }
  return ai;
}

function cleanString(value: unknown, maxLen = 1200): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

const app = express();
app.use((req, res, next) => {
  if (req.path === '/api/upload') {
    next();
    return;
  }
  express.json({
    limit: '2mb',
    verify: (rawReq, _res, buf) => {
      (rawReq as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
    },
  })(req, res, next);
});

const uploadLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
  keyPrefix: 'i2v-upload',
});
const generateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 15,
  keyPrefix: 'i2v-generate',
});

function isSafeImageUrl(url: string): boolean {
  if (url.includes('..')) return false;
  if (url.startsWith('/api/storage/files/') || url.startsWith('/src/assets/images/')) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, aiConfigured: Boolean(getAiClient()) });
});

app.get('/api/i2v/meta', (_req: Request, res: Response) => {
  res.json({
    adapters: listAdaptersSummary(),
    storage: getStorageConfigSummary(),
    queue: getQueueStats(),
  });
});

app.get('/api/credits', (req: Request, res: Response) => {
  const clientId = cleanString(req.query.clientId, 80) || 'local-studio';
  const account = getCredits(clientId);
  res.json({
    clientId,
    balance: account.balance,
    lifetimeUsed: account.lifetimeUsed,
    transactions: listTransactions(clientId),
  });
});

app.post('/api/upload', uploadLimiter, express.json({ limit: '16mb' }), (req: Request, res: Response) => {
  const parsed = uploadImageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Payload unggahan tidak valid.',
      code: 'VALIDATION_ERROR',
    });
    return;
  }

  try {
    const stored = storeUploadedImage({
      dataBase64: parsed.data.dataBase64,
      declaredMime: parsed.data.mimeType,
    });
    res.status(201).json({
      key: stored.key,
      signedUrl: stored.signedUrl,
      expiresAt: stored.expiresAt,
      sizeBytes: stored.sizeBytes,
      mimeType: stored.mimeType,
      backend: stored.backend,
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal menyimpan gambar.',
      code: 'UPLOAD_FAILED',
    });
  }
});

app.get('/api/storage/files/:key', (req: Request, res: Response) => {
  const key = String(req.params.key || '');
  const exp = String(req.query.exp || '');
  const sig = String(req.query.sig || '');
  if (!verifySignedStorageUrl(key, exp, sig)) {
    res.status(403).json({ error: 'URL gambar tidak valid atau sudah kedaluwarsa.', code: 'FORBIDDEN' });
    return;
  }
  const file = readStoredFile(key);
  if (!file) {
    res.status(404).json({ error: 'Berkas tidak ditemukan.', code: 'NOT_FOUND' });
    return;
  }
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Cache-Control', 'private, max-age=1800');
  res.sendFile(file.path);
});

app.post('/api/generate-video', generateLimiter, async (req: Request, res: Response) => {
  const parsed = generateVideoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Parameter video tidak valid.',
      code: 'VALIDATION_ERROR',
      issues: parsed.error.issues,
    });
    return;
  }

  if (!isSafeImageUrl(parsed.data.imageUrl)) {
    res.status(400).json({
      error: 'URL gambar sumber tidak diizinkan.',
      code: 'INVALID_IMAGE_URL',
    });
    return;
  }

  const result = await enqueueVideoJob(parsed.data);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error, code: result.code });
    return;
  }

  const account = getCredits(parsed.data.clientId);
  res.status(202).json({
    jobId: result.job.id,
    job: result.job,
    creditsBalance: account.balance,
  });
});

app.get('/api/status/:jobId', (req: Request, res: Response) => {
  const jobId = cleanString(req.params.jobId, 120);
  const job = getJob(jobId);
  if (!job) {
    res.status(404).json({ error: 'Job generasi video tidak ditemukan.', code: 'JOB_NOT_FOUND' });
    return;
  }
  const account = getCredits(job.clientId);
  res.json({ job, creditsBalance: account.balance });
});

app.get('/api/jobs', (req: Request, res: Response) => {
  const clientId = cleanString(req.query.clientId, 80) || undefined;
  res.json({ jobs: listJobs(clientId) });
});

app.delete('/api/jobs/:jobId', (req: Request, res: Response) => {
  const jobId = cleanString(req.params.jobId, 120);
  const removed = deleteJob(jobId);
  if (!removed) {
    res.status(404).json({ error: 'Riwayat job tidak ditemukan.', code: 'JOB_NOT_FOUND' });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/webhooks/video', (req: Request, res: Response) => {
  const rawBody =
    (req as Request & { rawBody?: string }).rawBody ?? JSON.stringify(req.body ?? {});
  const signature = typeof req.headers['x-video-signature'] === 'string'
    ? req.headers['x-video-signature']
    : undefined;

  if (!verifyWebhookSignature(rawBody, signature)) {
    res.status(401).json({ error: 'Tanda tangan webhook tidak valid.', code: 'INVALID_SIGNATURE' });
    return;
  }

  const parsed = webhookPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Payload webhook tidak valid.', code: 'VALIDATION_ERROR' });
    return;
  }

  if (!markWebhookProcessed(parsed.data.eventId)) {
    res.json({ ok: true, duplicate: true });
    return;
  }

  const job = getJob(parsed.data.jobId);
  if (!job) {
    res.status(404).json({ error: 'Job terkait webhook tidak ditemukan.', code: 'JOB_NOT_FOUND' });
    return;
  }

  if (parsed.data.status === 'completed') {
    updateJob(job.id, {
      status: 'completed',
      progress: 100,
      stage: 'Selesai — diterima melalui webhook provider',
      outputVideoUrl: parsed.data.outputVideoUrl ?? null,
      thumbnailUrl: parsed.data.thumbnailUrl ?? job.sourceImageUrl,
      completedAt: new Date().toISOString(),
    });
  } else {
    updateJob(job.id, {
      status: 'failed',
      progress: 100,
      stage: 'Gagal di provider eksternal',
      errorMessage: parsed.data.errorMessage || 'Provider melaporkan kegagalan render.',
    });
    refundCredits(job.clientId, job.creditsCharged, job.id);
  }

  res.json({ ok: true });
});

app.post('/api/ai/storyboard', async (req: Request, res: Response) => {
  const ai = requireAi(res);
  if (!ai) return;

  const prompt = cleanString(req.body?.prompt, 1500);
  if (!prompt) {
    res.status(400).json({ error: 'Masukkan deskripsi ide video terlebih dahulu.', code: 'VALIDATION_ERROR' });
    return;
  }

  const style = cleanString(req.body?.style, 80) || 'Sinematik Film';
  const aspectRatio = cleanString(req.body?.aspectRatio, 16) || '9:16';
  const platform = cleanString(req.body?.platform, 40) || 'TikTok';
  const durationSec = Math.min(300, Math.max(90, Number(req.body?.durationSec) || 90));
  const sceneCount = durationSec <= 105 ? 9 : durationSec <= 140 ? 11 : durationSec <= 210 ? 14 : 16;

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: MODEL_TEXT,
        store: false,
        system_instruction:
          'Kamu adalah sutradara video pendek dan penulis skrip profesional Indonesia. Buat skrip dan storyboard sinematik yang langsung siap diproduksi, padat, kuat di 3 detik pertama (hook), hidup dengan koreografi kamera alami, dan mengalir dalam Bahasa Indonesia.',
        input: `Buat storyboard video berdurasi total minimal 90 detik (${durationSec} detik, ${sceneCount} adegan) untuk platform ${platform} rasio ${aspectRatio} dengan gaya visual "${style}".\nIde pengguna: ${prompt}\n\nPastikan total durationSec semua adegan mendekati ${durationSec} detik dan tidak kurang dari 90 detik. Variasikan cameraMotion dari: "ken-burns", "drift-diagonal", "orbit-gentle", "handheld-natural", "zoom-in", "zoom-out", "pan-left", "pan-right", "static". Variasikan transition dari: "fade", "dissolve", "slide", "wipe", "zoom", "cut". Pilih musicMood dari: "epic", "lofi", "upbeat", "warm", "minimal", "tech". Pilih backdropKey dari: "jakarta", "anime", "isometric", "documentary", "noir", "editorial".`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              hook: { type: 'string' },
              caption: { type: 'string' },
              hashtags: { type: 'array', items: { type: 'string' } },
              musicMood: { type: 'string' },
              scenes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    narration: { type: 'string' },
                    visualPrompt: { type: 'string' },
                    cameraMotion: { type: 'string' },
                    transition: { type: 'string' },
                    durationSec: { type: 'number' },
                    backdropKey: { type: 'string' },
                  },
                  required: ['label', 'narration', 'visualPrompt', 'cameraMotion', 'transition', 'durationSec', 'backdropKey'],
                },
              },
            },
            required: ['title', 'hook', 'caption', 'hashtags', 'musicMood', 'scenes'],
          },
        },
      }),
    );

    const parsed = JSON.parse(extractJsonBlock(interaction.output_text ?? ''));
    res.json({ data: parsed });
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/ai/trends', async (req: Request, res: Response) => {
  const ai = requireAi(res);
  if (!ai) return;

  const platform = cleanString(req.body?.platform, 40) || 'Semua';
  const category = cleanString(req.body?.category, 60) || 'Semua';
  const query = cleanString(req.body?.query, 200);

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: MODEL_TEXT,
        store: false,
        tools: [{ type: 'google_search' }],
        system_instruction:
          'Kamu adalah analis tren media sosial Indonesia. Gunakan pencarian web terbaru untuk merangkum topik yang benar-benar sedang ramai dibicarakan kreator dan audiens Indonesia. Kembalikan HANYA JSON valid dalam format yang diminta tanpa teks pengantar.',
        input: `Analisis 5 topik media sosial yang sedang tren saat ini di Indonesia.\nFilter platform: ${platform}\nFilter kategori: ${category}\nKata kunci fokus: ${query || 'umum kreator digital'}\n\nKembalikan JSON dengan bentuk:\n{"topics":[{"title":"...","platform":"TikTok"|"Instagram Reels"|"YouTube Shorts","category":"Teknologi"|"Bisnis & UMKM"|"Edukasi"|"Kuliner"|"Gaya Hidup"|"Keuangan","summary":"2 kalimat ringkas","hookIdea":"kalimat pembuka 3 detik pertama","format":"Video pendek / Story / Tutorial","bestTime":"mis. 19:30 WIB","growthLabel":"mis. Naik cepat minggu ini","hashtags":["#tag1","#tag2","#tag3"],"videoPrompt":"prompt lengkap text-to-video"}]}`,
        generation_config: { thinking_level: 'low' },
      }),
    );

    const sources = extractSources(interaction);
    const parsed = JSON.parse(extractJsonBlock(interaction.output_text ?? ''));
    res.json({ topics: Array.isArray(parsed.topics) ? parsed.topics : [], sources });
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/ai/copy', async (req: Request, res: Response) => {
  const ai = requireAi(res);
  if (!ai) return;

  const topic = cleanString(req.body?.topic, 1000);
  if (!topic) {
    res.status(400).json({ error: 'Masukkan topik konten terlebih dahulu.', code: 'VALIDATION_ERROR' });
    return;
  }

  const platform = cleanString(req.body?.platform, 40) || 'Instagram Reels';
  const tone = cleanString(req.body?.tone, 40) || 'Informatif';
  const format = cleanString(req.body?.format, 40) || 'Caption';

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: MODEL_TEXT,
        store: false,
        system_instruction:
          'Kamu adalah copywriter media sosial Indonesia yang tajam, ringkas, dan tidak klise. Tulis naskah siap unggah dalam Bahasa Indonesia.',
        input: `Tulis ${format} untuk platform ${platform} dengan nada ${tone} tentang: ${topic}. Sertakan 3 variasi hook pembuka, teks utama siap unggah, ajakan aksi (CTA), dan 6 hashtag relevan.`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              hooks: { type: 'array', items: { type: 'string' } },
              body: { type: 'string' },
              cta: { type: 'string' },
              hashtags: { type: 'array', items: { type: 'string' } },
            },
            required: ['headline', 'hooks', 'body', 'cta', 'hashtags'],
          },
        },
      }),
    );

    const parsed = JSON.parse(extractJsonBlock(interaction.output_text ?? ''));
    res.json({ data: parsed });
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/ai/visual', async (req: Request, res: Response) => {
  const ai = requireAi(res);
  if (!ai) return;

  const prompt = cleanString(req.body?.prompt, 1000);
  if (!prompt) {
    res.status(400).json({ error: 'Masukkan deskripsi visual atau poster terlebih dahulu.', code: 'VALIDATION_ERROR' });
    return;
  }

  const aspectRatio = cleanString(req.body?.aspectRatio, 16) || '1:1';
  const style = cleanString(req.body?.style, 60) || 'Editorial';

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: MODEL_TEXT,
        store: false,
        system_instruction:
          'Kamu adalah art director desain grafis editorial. Buat arahan poster/thumbnail media sosial yang elegan dengan kontras warna aman WCAG AA. Jangan gunakan warna neon norak.',
        input: `Buat arahan desain poster rasio ${aspectRatio} bergaya ${style} untuk: ${prompt}. Pilih backdropKey dari: "jakarta", "anime", "isometric", "documentary", "noir", "none". Pilih layout dari: "bottom-editorial", "center-minimal", "split-frame". Kembalikan kode warna hex 6 digit yang kontras.`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              kicker: { type: 'string' },
              headline: { type: 'string' },
              subheadline: { type: 'string' },
              footerNote: { type: 'string' },
              bgColor: { type: 'string' },
              accentColor: { type: 'string' },
              textColor: { type: 'string' },
              backdropKey: { type: 'string' },
              layout: { type: 'string' },
            },
            required: ['kicker', 'headline', 'subheadline', 'footerNote', 'bgColor', 'accentColor', 'textColor', 'backdropKey', 'layout'],
          },
        },
      }),
    );

    const parsed = JSON.parse(extractJsonBlock(interaction.output_text ?? ''));
    res.json({ data: parsed });
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/ai/academic', async (req: Request, res: Response) => {
  const ai = requireAi(res);
  if (!ai) return;

  const title = cleanString(req.body?.title, 400);
  if (!title) {
    res.status(400).json({ error: 'Masukkan judul penelitian terlebih dahulu.', code: 'VALIDATION_ERROR' });
    return;
  }

  const mode = req.body?.mode === 'jurnal' ? 'Jurnal Ilmiah' : 'Skripsi';
  const section = cleanString(req.body?.section, 100) || 'Pendahuluan';
  const field = cleanString(req.body?.field, 120) || 'Umum';
  const problemStatement = cleanString(req.body?.problemStatement, 800);
  const citationStyle = cleanString(req.body?.citationStyle, 20) || 'APA 7';
  const language = req.body?.language === 'en' ? 'Bahasa Inggris akademik' : 'Bahasa Indonesia akademik baku (PUEBI/EYD V)';
  const action = req.body?.action === 'literature' ? 'literature' : 'draft';

  try {
    const promptText =
      action === 'literature'
        ? `Cari 5 penelitian terdahulu yang NYATA dan terverifikasi melalui pencarian web yang relevan dengan judul ${mode}: "${title}" (bidang: ${field}).\nRumusan masalah: ${problemStatement || 'Tidak disebutkan'}.\nJangan mengarang penulis, tahun, atau DOI. Hanya cantumkan sumber yang benar-benar ditemukan.\nKembalikan HANYA JSON valid:\n{"literature":[{"authors":"...","year":2024,"title":"...","journal":"...","method":"...","finding":"ringkasan temuan utama 1-2 kalimat","relevance":"kaitan dengan penelitian ini 1 kalimat","url":"https://..."}]}`
        : `Susun draf akademik mendalam untuk bagian "${section}" dari ${mode} berjudul "${title}" (bidang: ${field}).\nRumusan masalah: ${problemStatement || 'Fokus pada analisis komprehensif topik tersebut'}.\nBahasa: ${language}.\nGaya sitasi: ${citationStyle}.\nGunakan pencarian web untuk menyertakan sitasi in-text dari penelitian terdahulu yang NYATA (minimal 3 sumber bila tersedia). Jangan mengarang referensi fiktif.\nKembalikan HANYA JSON valid:\n{"content":"teks akademik terstruktur dengan subjudul bila perlu, pisahkan paragraf dengan \\n\\n","citations":[{"authors":"...","year":2024,"title":"...","journal":"...","url":"https://..."}]}`;

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: MODEL_TEXT,
        store: false,
        tools: [{ type: 'google_search' }],
        system_instruction:
          'Kamu adalah pembimbing dan editor karya ilmiah senior yang menjunjung tinggi integritas akademik. Setiap sitasi dan penelitian terdahulu harus bersumber dari hasil pencarian web nyata, tidak boleh mengarang referensi atau data statistik palsu. Kembalikan HANYA JSON valid.',
        input: promptText,
        generation_config: { thinking_level: 'medium' },
      }),
    );

    const sources = extractSources(interaction);
    const parsed = JSON.parse(extractJsonBlock(interaction.output_text ?? ''));
    res.json({
      content: typeof parsed.content === 'string' ? parsed.content : '',
      citations: Array.isArray(parsed.citations) ? parsed.citations : [],
      literature: Array.isArray(parsed.literature) ? parsed.literature : [],
      sources,
    });
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/ai/song', async (req: Request, res: Response) => {
  const ai = requireAi(res);
  if (!ai) return;

  const idea = cleanString(req.body?.idea, 1000);
  if (!idea) {
    res.status(400).json({ error: 'Masukkan ide atau tema lagu terlebih dahulu.', code: 'VALIDATION_ERROR' });
    return;
  }

  const genre = cleanString(req.body?.genre, 80) || 'Santai Edukasi';
  const language = req.body?.language === 'en' ? 'Bahasa Inggris' : 'Bahasa Indonesia';
  const audience = cleanString(req.body?.audience, 80) || 'Pelajar & Kreator Umum';

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: MODEL_TEXT,
        store: false,
        system_instruction:
          'Kamu adalah penulis lagu, komposer, dan pendidik kreatif Indonesia. Ciptakan lirik lagu yang hangat, santai, inspiratif, mudah dinyanyikan, bernilai edukasi, dan bebas plagiarisme. Sertakan progresi akor nyata dan saran instrumen.',
        input: `Buat rancangan lagu lengkap dalam ${language} dengan gaya musik "${genre}" untuk audiens "${audience}" berdasarkan ide: "${idea}". Sertakan judul puitis, tempo BPM (70–135), tangga nada (C/F/G/Am/Dm), progresi akor, daftar instrumen, lirik lengkap terstruktur ([Intro], [Verse 1], [Chorus], [Verse 2], [Bridge], [Chorus], [Outro]), pesan edukatif utama, dan catatan produksi agar bisa langsung dipakai di video atau dinyanyikan.`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              mood: { type: 'string' },
              bpm: { type: 'number' },
              musicalKey: { type: 'string' },
              chords: { type: 'string' },
              instruments: { type: 'array', items: { type: 'string' } },
              lyrics: { type: 'string' },
              educationalTakeaway: { type: 'string' },
              productionNotes: { type: 'string' },
            },
            required: [
              'title',
              'mood',
              'bpm',
              'musicalKey',
              'chords',
              'instruments',
              'lyrics',
              'educationalTakeaway',
              'productionNotes',
            ],
          },
        },
      }),
    );

    const parsed = JSON.parse(extractJsonBlock(interaction.output_text ?? ''));
    res.json({ data: parsed });
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/ai/study', async (req: Request, res: Response) => {
  const ai = requireAi(res);
  if (!ai) return;

  const question = cleanString(req.body?.question, 1500);
  if (!question) {
    res.status(400).json({ error: 'Tuliskan pertanyaan atau materi belajar terlebih dahulu.', code: 'VALIDATION_ERROR' });
    return;
  }

  const mode = cleanString(req.body?.mode, 30) || 'tanya';
  const level = cleanString(req.body?.level, 60) || 'Umum / Pelajar';

  const modeInstruction: Record<string, string> = {
    tanya: 'Jawab pertanyaan secara sangat jelas, hangat seperti guru/teman belajar yang sabar, bertahap, mudah dipahami, disertai contoh nyata di kehidupan sehari-hari.',
    rangkum: 'Buatkan rangkuman inti materi yang terstruktur rapi (poin utama, istilah penting, ringkasan 1 paragraf, dan peta belajar cepat).',
    kuis: 'Buatkan penjelasan singkat lalu 4 pertanyaan latihan (dengan kunci jawaban singkat & pembahasan jelas) serta 3 konsep kunci untuk kartu hafalan (flashcard).',
    panduan: 'Susun pedoman langkah demi langkah (SOP/blueprint aktivitas) yang praktis, realistis, lengkap dengan persiapan, urutan pelaksanaan, tips kualitas, dan hasil akhir.',
  };

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: MODEL_TEXT,
        store: false,
        tools: [{ type: 'google_search' }],
        system_instruction:
          'Kamu adalah Teman Belajar dan Guru Besar ramah dari HM Creatife Studio yang membantu pelajar, mahasiswa, kreator, guru, dan pekerja memahami ilmu apa pun dari seluruh dunia (sains, matematika, sejarah, teknologi, video editing, skripsi, jurnal, penulisan buku, dan keterampilan hidup). Gunakan pencarian web terbaru untuk memastikan akurasi fakta. Jawab dalam Bahasa Indonesia yang jernih, terstruktur, dan tanpa markdown berantakan.',
        input: `Tingkat audiens: ${level}\nMode bantuan: ${modeInstruction[mode] ?? modeInstruction.tanya}\nPertanyaan/Materi: ${question}\n\nSertakan bagian:\n1. Ringkasan Singkat\n2. Penjelasan / Langkah Lengkap\n3. Contoh Nyata atau Penerapan\n4. Saran Belajar / Tips Praktis`,
        generation_config: { thinking_level: 'low' },
      }),
    );

    const sources = extractSources(interaction);
    const answer = (interaction.output_text ?? '').trim();
    if (!answer) {
      res.status(502).json({ error: 'Respons AI kosong. Silakan ulangi pertanyaan.', code: 'EMPTY_OUTPUT' });
      return;
    }

    res.json({ answer, sources });
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/ai/book', async (req: Request, res: Response) => {
  const ai = requireAi(res);
  if (!ai) return;

  const title = cleanString(req.body?.title, 300);
  if (!title) {
    res.status(400).json({ error: 'Masukkan judul buku terlebih dahulu.', code: 'VALIDATION_ERROR' });
    return;
  }

  const action = req.body?.action === 'outline' ? 'outline' : 'chapter';
  const genre = cleanString(req.body?.genre, 80) || 'Buku Edukasi / Modul';
  const audience = cleanString(req.body?.audience, 120) || 'Pelajar & Pembaca Umum';
  const language = req.body?.language === 'en' ? 'Bahasa Inggris' : 'Bahasa Indonesia baku yang hangat dan mengalir';
  const chapterTitle = cleanString(req.body?.chapterTitle, 200) || 'Bab 1';
  const chapterGoal = cleanString(req.body?.chapterGoal, 600);
  const synopsis = cleanString(req.body?.synopsis, 1000);

  try {
    if (action === 'outline') {
      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: MODEL_TEXT,
          store: false,
          system_instruction:
            'Kamu adalah editor penerbitan buku profesional. Susun kerangka buku lengkap yang logis, memikat pembaca, bernilai edukatif tinggi, dan siap dikembangkan menjadi buku terbit.',
          input: `Buat kerangka buku berjudul "${title}" (genre: ${genre}, target pembaca: ${audience}, bahasa: ${language}). Sinopsis/gagasan: ${synopsis || 'Tidak disebutkan'}.\nHasilkan 6 hingga 8 bab berurutan dari pengantar hingga penutup beserta tujuan singkat setiap bab.`,
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                subtitle: { type: 'string' },
                synopsis: { type: 'string' },
                chapters: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      title: { type: 'string' },
                      summary: { type: 'string' },
                    },
                    required: ['title', 'summary'],
                  },
                },
              },
              required: ['subtitle', 'synopsis', 'chapters'],
            },
          },
        }),
      );
      const parsed = JSON.parse(extractJsonBlock(interaction.output_text ?? ''));
      res.json({ data: parsed });
      return;
    }

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: MODEL_TEXT,
        store: false,
        system_instruction:
          'Kamu adalah penulis buku profesional dan pendidik yang mampu menulis bab buku mendalam, kaya contoh nyata, mudah dicerna, bebas plagiarisme, dan berstandar penerbitan.',
        input: `Tulis isi bab lengkap untuk buku "${title}" (${genre}, pembaca: ${audience}, bahasa: ${language}).\nSinopsis buku: ${synopsis || 'Umum'}\nJudul bab: ${chapterTitle}\nFokus/tujuan bab: ${chapterGoal || 'Jelaskan topik secara komprehensif dengan subjudul dan contoh'}\n\nTulis 5–7 paragraf panjang berkualitas (pisahkan paragraf dengan \\n\\n), disertai 3 poin penting dan 2 pertanyaan latihan/refleksi di akhir bab.`,
        generation_config: { thinking_level: 'medium' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              content: { type: 'string' },
              keyTakeaways: { type: 'array', items: { type: 'string' } },
              reflectionPrompt: { type: 'string' },
            },
            required: ['content', 'keyTakeaways', 'reflectionPrompt'],
          },
        },
      }),
    );

    const parsed = JSON.parse(extractJsonBlock(interaction.output_text ?? ''));
    res.json({ data: parsed });
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/ai/activity-plan', async (req: Request, res: Response) => {
  const ai = requireAi(res);
  if (!ai) return;

  const goal = cleanString(req.body?.goal, 800);
  if (!goal) {
    res.status(400).json({ error: 'Tuliskan tujuan aktivitas atau belajar Anda.', code: 'VALIDATION_ERROR' });
    return;
  }

  const timeframe = cleanString(req.body?.timeframe, 60) || '1 Minggu';

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: MODEL_TEXT,
        store: false,
        system_instruction:
          'Kamu adalah mentor produktivitas dan perancang kurikulum. Ubah tujuan apa pun menjadi rencana aksi bertahap yang jelas, terukur, ramah pemula, dan siap langsung dikerjakan.',
        input: `Buat rencana pedoman aktivitas untuk tujuan: "${goal}" dalam rentang waktu "${timeframe}". Berikan judul rencana, ringkasan strategi, dan 5 hingga 7 langkah konkret lengkap dengan estimasi durasi serta hasil nyata (output) per langkah.`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              strategy: { type: 'string' },
              steps: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    phase: { type: 'string' },
                    action: { type: 'string' },
                    duration: { type: 'string' },
                    output: { type: 'string' },
                  },
                  required: ['phase', 'action', 'duration', 'output'],
                },
              },
            },
            required: ['title', 'strategy', 'steps'],
          },
        },
      }),
    );

    const parsed = JSON.parse(extractJsonBlock(interaction.output_text ?? ''));
    res.json({ data: parsed });
  } catch (err) {
    handleAiError(res, err);
  }
});

// Live real Open-Access PDF Journal Search powered by OpenAlex (no API key required)
app.get('/api/journals/search', async (req: Request, res: Response) => {
  const q = cleanString(req.query.q, 180);
  const field = cleanString(req.query.field, 80);
  const onlyPdf = req.query.onlyPdf !== 'false';
  const perPage = Math.min(20, Math.max(5, Number(req.query.limit) || 12));

  const fieldKeywords: Record<string, string> = {
    teknik: 'engineering civil mechanical electrical',
    kesehatan: 'health medicine clinical nursing',
    pendidikan: 'education learning teaching curriculum',
    komputer: 'computer science artificial intelligence software',
    ekonomi: 'economics business management finance',
    hukum: 'law policy social science',
    pertanian: 'agriculture environment biology ecology',
    semua: '',
  };

  const searchQuery = [q, fieldKeywords[field.toLowerCase()] ?? ''].filter(Boolean).join(' ').trim();
  if (!searchQuery) {
    res.status(400).json({ error: 'Masukkan kata kunci atau pilih bidang jurnal terlebih dahulu.', code: 'VALIDATION_ERROR' });
    return;
  }

  try {
    const params = new URLSearchParams({
      search: searchQuery,
      'per-page': String(perPage),
      sort: 'cited_by_count:desc',
    });
    if (onlyPdf) {
      params.set('filter', 'is_oa:true');
    }

    const apiUrl = `https://api.openalex.org/works?${params.toString()}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const upstream = await fetch(apiUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'HMCreatifeStudio/1.0 (https://openalex.org)',
        Accept: 'application/json',
      },
    }).finally(() => clearTimeout(timer));

    if (upstream.ok) {
      const json = (await upstream.json()) as {
        meta?: { count?: number };
        results?: Array<{
          id?: string;
          doi?: string | null;
          title?: string | null;
          publication_year?: number | null;
          cited_by_count?: number;
          authorships?: Array<{ author?: { display_name?: string } }>;
          primary_location?: {
            pdf_url?: string | null;
            landing_page_url?: string | null;
            source?: { display_name?: string | null } | null;
          } | null;
          open_access?: { oa_url?: string | null } | null;
          abstract_inverted_index?: Record<string, number[]> | null;
        }>;
      };

      const rebuildAbstract = (idx?: Record<string, number[]> | null): string => {
        if (!idx) return '';
        const words: string[] = [];
        for (const [word, positions] of Object.entries(idx)) {
          for (const pos of positions) {
            if (pos < 120) words[pos] = word;
          }
        }
        const joined = words.filter(Boolean).join(' ');
        return joined.length > 320 ? `${joined.slice(0, 320)}…` : joined;
      };

      const articles = (json.results ?? [])
        .filter((w) => w.title)
        .map((w) => {
          const authors = (w.authorships ?? [])
            .slice(0, 4)
            .map((a) => a.author?.display_name)
            .filter(Boolean)
            .join(', ');
          const pdfUrl = w.primary_location?.pdf_url || w.open_access?.oa_url || null;
          const landingUrl = w.primary_location?.landing_page_url || w.doi || w.id || null;
          return {
            id: w.id || w.doi || w.title || String(Math.random()),
            title: w.title || 'Tanpa Judul',
            authors: authors || 'Penulis tidak tercantum',
            year: w.publication_year ?? null,
            journal: w.primary_location?.source?.display_name || 'Jurnal Ilmiah Terbuka',
            citedBy: w.cited_by_count ?? 0,
            doi: w.doi || null,
            pdfUrl,
            landingUrl,
            abstract: rebuildAbstract(w.abstract_inverted_index),
          };
        });

      res.json({
        total: json.meta?.count ?? articles.length,
        articles,
      });
      return;
    }

    // Automatic fallback to Crossref public scholarly index when OpenAlex rate-limits
    const crossParams = new URLSearchParams({
      query: searchQuery,
      rows: String(perPage),
      sort: 'is-referenced-by-count',
      order: 'desc',
    });
    const crossController = new AbortController();
    const crossTimer = setTimeout(() => crossController.abort(), 12000);
    const crossRes = await fetch(`https://api.crossref.org/works?${crossParams.toString()}`, {
      signal: crossController.signal,
      headers: {
        'User-Agent': 'HMCreatifeStudio/1.0 (mailto:henmakalalag@gmail.com)',
        Accept: 'application/json',
      },
    }).finally(() => clearTimeout(crossTimer));

    if (!crossRes.ok) {
      res.status(502).json({
        error: `Indeks jurnal sedang sibuk (${upstream.status}/${crossRes.status}). Silakan coba lagi sebentar.`,
        code: 'UPSTREAM_ERROR',
      });
      return;
    }

    const crossJson = (await crossRes.json()) as {
      message?: {
        'total-results'?: number;
        items?: Array<{
          DOI?: string;
          title?: string[];
          author?: Array<{ given?: string; family?: string }>;
          'container-title'?: string[];
          published?: { 'date-parts'?: number[][] };
          'is-referenced-by-count'?: number;
          URL?: string;
          link?: Array<{ URL?: string; 'content-type'?: string }>;
          abstract?: string;
        }>;
      };
    };

    const stripTags = (raw?: string) => (raw ? raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 320) : '');
    const articles = (crossJson.message?.items ?? [])
      .filter((item) => item.title?.[0])
      .map((item) => {
        const authors = (item.author ?? [])
          .slice(0, 4)
          .map((a) => [a.given, a.family].filter(Boolean).join(' '))
          .filter(Boolean)
          .join(', ');
        const pdfLink = item.link?.find((l) => l['content-type']?.includes('pdf'))?.URL || null;
        const doiUrl = item.DOI ? `https://doi.org/${item.DOI}` : null;
        return {
          id: item.DOI || item.URL || item.title?.[0] || String(Math.random()),
          title: item.title?.[0] || 'Tanpa Judul',
          authors: authors || 'Penulis tidak tercantum',
          year: item.published?.['date-parts']?.[0]?.[0] ?? null,
          journal: item['container-title']?.[0] || 'Jurnal Ilmiah Internasional',
          citedBy: item['is-referenced-by-count'] ?? 0,
          doi: doiUrl,
          pdfUrl: pdfLink,
          landingUrl: item.URL || doiUrl,
          abstract: stripTags(item.abstract),
        };
      });

    res.json({
      total: crossJson.message?.['total-results'] ?? articles.length,
      articles,
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    res.status(502).json({
      error: isTimeout
        ? 'Koneksi ke indeks jurnal internasional habis waktu. Periksa jaringan lalu coba lagi.'
        : 'Gagal mencari jurnal PDF saat ini. Silakan coba lagi.',
      code: 'JOURNAL_SEARCH_FAILED',
    });
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      plugins: [
        {
          name: 'disable-dead-hmr-socket',
          enforce: 'post',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return {
                code: code
                  .replace(
                    'await wsTransport.connect(handlers);',
                    'return /* HMR WebSocket disabled in proxy middleware mode */;',
                  )
                  .replace('wsTransport.send(data);', '/* no-op when HMR WebSocket disabled */')
                  .replace('await wsTransport.disconnect();', '/* no-op when HMR WebSocket disabled */'),
                map: null,
              };
            }
            return null;
          },
        },
      ],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HM Creatife Studio server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
