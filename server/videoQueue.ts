import crypto from 'node:crypto';
import type { GenerateVideoInput } from './schemas.ts';
import { getActiveVideoAdapter } from './providers/videoAdapters.ts';
import {
  getJob,
  insertJob,
  refundCredits,
  reserveCredits,
  updateJob,
  type VideoJobRecord,
} from './jobStore.ts';

const WEBHOOK_SECRET =
  process.env.VIDEO_WEBHOOK_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const activeTimers = new Map<string, NodeJS.Timeout>();
const MAX_CONCURRENCY = 4;
let runningCount = 0;

export function calculateCreditCost(durationSec: 5 | 10, audioEnabled: boolean): number {
  const base = durationSec === 10 ? 2 : 1;
  return base + (audioEnabled ? 1 : 0);
}

export function signWebhookPayload(rawBody: string): string {
  return crypto.createHmac('sha256', WEBHOOK_SECRET).update(rawBody).digest('hex');
}

export function verifyWebhookSignature(rawBody: string, headerSig: string | undefined): boolean {
  if (!headerSig) return false;
  const expected = signWebhookPayload(rawBody);
  const a = Buffer.from(headerSig.replace(/^sha256=/, ''), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function clearJobTimer(jobId: string): void {
  const t = activeTimers.get(jobId);
  if (t) {
    clearTimeout(t);
    activeTimers.delete(jobId);
  }
}

function scheduleWorkerTick(jobId: string, startedAtMs: number, simulateFailure = false): void {
  clearJobTimer(jobId);

  const timer = setTimeout(async () => {
    const current = getJob(jobId);
    if (!current || current.status === 'completed' || current.status === 'failed') {
      activeTimers.delete(jobId);
      return;
    }

    const adapter = getActiveVideoAdapter();
    try {
      if (simulateFailure && current.attempts < current.maxAttempts) {
        const nextAttempt = current.attempts + 1;
        updateJob(jobId, {
          status: 'queued',
          attempts: nextAttempt,
          stage: `Gangguan sementara, mencoba ulang (${nextAttempt}/${current.maxAttempts})`,
          progress: 10,
        });
        setTimeout(() => scheduleWorkerTick(jobId, Date.now(), nextAttempt < current.maxAttempts), 900);
        return;
      }

      if (simulateFailure && current.attempts >= current.maxAttempts) {
        updateJob(jobId, {
          status: 'failed',
          stage: 'Gagal diproses setelah percobaan ulang',
          progress: 100,
          errorMessage: 'Simulasi kegagalan worker setelah 3 kali percobaan. Kredit dikembalikan otomatis.',
        });
        refundCredits(current.clientId, current.creditsCharged, jobId);
        activeTimers.delete(jobId);
        return;
      }

      const elapsedMs = Date.now() - startedAtMs;
      const poll = await adapter.poll(
        current.providerJobId ?? current.id,
        elapsedMs,
        current.estimatedMs,
      );

      if (poll.status === 'processing') {
        updateJob(jobId, {
          status: 'processing',
          progress: Math.max(current.progress, poll.progress),
          stage: poll.stage,
        });
        scheduleWorkerTick(jobId, startedAtMs, false);
        return;
      }

      if (poll.status === 'completed') {
        updateJob(jobId, {
          status: 'completed',
          progress: 100,
          stage: poll.stage,
          outputVideoUrl: poll.outputVideoUrl ?? null,
          thumbnailUrl: poll.thumbnailUrl ?? current.sourceImageUrl,
          completedAt: new Date().toISOString(),
        });
        activeTimers.delete(jobId);
        return;
      }

      updateJob(jobId, {
        status: 'failed',
        progress: 100,
        stage: poll.stage,
        errorMessage: poll.errorMessage ?? 'Provider gagal memproses video.',
      });
      refundCredits(current.clientId, current.creditsCharged, jobId);
      activeTimers.delete(jobId);
    } catch (err) {
      const nextAttempt = current.attempts + 1;
      if (nextAttempt <= current.maxAttempts) {
        const delayMs = 600 * Math.pow(2, nextAttempt - 1);
        updateJob(jobId, {
          status: 'queued',
          attempts: nextAttempt,
          stage: `Mencoba ulang otomatis (${nextAttempt}/${current.maxAttempts})`,
        });
        setTimeout(() => scheduleWorkerTick(jobId, Date.now(), false), delayMs);
      } else {
        updateJob(jobId, {
          status: 'failed',
          progress: 100,
          stage: 'Gagal diproses',
          errorMessage: err instanceof Error ? err.message : 'Kesalahan worker internal.',
        });
        refundCredits(current.clientId, current.creditsCharged, jobId);
        activeTimers.delete(jobId);
      }
    }
  }, 550);

  activeTimers.set(jobId, timer);
}

export async function enqueueVideoJob(input: GenerateVideoInput): Promise<
  | { ok: true; job: VideoJobRecord }
  | { ok: false; status: number; code: string; error: string }
> {
  if (runningCount >= MAX_CONCURRENCY) {
    return {
      ok: false,
      status: 429,
      code: 'QUEUE_BUSY',
      error: 'Antrean render sedang penuh. Tunggu beberapa saat lalu coba lagi.',
    };
  }

  const jobId = `mf-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const cost = calculateCreditCost(input.durationSec, input.audioEnabled);

  const reserved = reserveCredits(input.clientId, cost, jobId);
  if (!reserved) {
    return {
      ok: false,
      status: 402,
      code: 'INSUFFICIENT_CREDITS',
      error: `Kredit tidak cukup (memerlukan ${cost} kredit).`,
    };
  }

  const adapter = getActiveVideoAdapter();
  const nowIso = new Date().toISOString();

  const initialJob: VideoJobRecord = {
    id: jobId,
    clientId: input.clientId,
    provider: adapter.id,
    providerJobId: null,
    status: 'queued',
    stage: 'Masuk antrean produksi',
    progress: 5,
    attempts: 1,
    maxAttempts: 3,
    sourceImageKey: input.imageKey || 'sample-asset',
    sourceImageUrl: input.imageUrl,
    filename: input.filename || 'foto-studio.jpg',
    prompt: input.prompt,
    preset: input.preset,
    cameraMotion: input.cameraMotion,
    durationSec: input.durationSec,
    aspectRatio: input.aspectRatio,
    motionStrength: input.motionStrength,
    audioEnabled: input.audioEnabled,
    creditsCharged: cost,
    outputVideoUrl: null,
    thumbnailUrl: input.imageUrl,
    errorMessage: null,
    aiGeneratedLabel: 'AI-generated · HM Creatife Studio',
    estimatedMs: input.durationSec === 10 ? 5200 : 3800,
    createdAt: nowIso,
    updatedAt: nowIso,
    completedAt: null,
  };

  insertJob(initialJob);
  runningCount += 1;

  // Dispatch asynchronously to adapter (BullMQ-style worker transition)
  setImmediate(async () => {
    try {
      const submitted = await adapter.submit({
        jobId,
        imageUrl: input.imageUrl,
        prompt: input.prompt,
        preset: input.preset,
        cameraMotion: input.cameraMotion,
        durationSec: input.durationSec,
        aspectRatio: input.aspectRatio,
        motionStrength: input.motionStrength,
        audioEnabled: input.audioEnabled,
      });

      updateJob(jobId, {
        providerJobId: submitted.providerJobId,
        status: 'processing',
        stage: 'Menyiapkan bingkai awal & parameter kamera',
        progress: 12,
        estimatedMs: submitted.estimatedMs,
      });

      scheduleWorkerTick(jobId, Date.now(), Boolean(input.simulateFailure));
    } catch (err) {
      updateJob(jobId, {
        status: 'failed',
        progress: 100,
        stage: 'Gagal mengirim ke provider',
        errorMessage: err instanceof Error ? err.message : 'Gagal mengirim job.',
      });
      refundCredits(input.clientId, cost, jobId);
    } finally {
      runningCount = Math.max(0, runningCount - 1);
    }
  });

  return { ok: true, job: initialJob };
}

export function getQueueStats() {
  return {
    runningCount,
    maxConcurrency: MAX_CONCURRENCY,
    activeWorkers: activeTimers.size,
  };
}
