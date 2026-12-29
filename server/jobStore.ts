import fs from 'node:fs';
import path from 'node:path';
import type {
  CameraMotionId,
  JobStatus,
  PresetId,
  VideoAspectRatio,
  VideoDurationSec,
} from './schemas.ts';
import type { ProviderId } from './providers/videoAdapters.ts';

export interface VideoJobRecord {
  id: string;
  clientId: string;
  provider: ProviderId;
  providerJobId: string | null;
  status: JobStatus;
  stage: string;
  progress: number;
  attempts: number;
  maxAttempts: number;
  sourceImageKey: string;
  sourceImageUrl: string;
  filename: string;
  prompt: string;
  preset: PresetId;
  cameraMotion: CameraMotionId;
  durationSec: VideoDurationSec;
  aspectRatio: VideoAspectRatio;
  motionStrength: number;
  audioEnabled: boolean;
  creditsCharged: number;
  outputVideoUrl: string | null;
  thumbnailUrl: string | null;
  errorMessage: string | null;
  aiGeneratedLabel: string;
  estimatedMs: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface CreditTransactionRecord {
  id: string;
  clientId: string;
  jobId: string | null;
  delta: number;
  reason: 'grant' | 'reserve' | 'refund' | 'purchase';
  createdAt: string;
}

interface PersistedState {
  jobs: VideoJobRecord[];
  creditsByClient: Record<string, { balance: number; lifetimeUsed: number }>;
  transactions: CreditTransactionRecord[];
  processedWebhookIds: string[];
}

const STATE_FILE = path.resolve('/tmp/hm-motionframe-state.json');
const INITIAL_CREDITS = 25;

let state: PersistedState = loadState();

function loadState(): PersistedState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Partial<PersistedState>;
      return {
        jobs: Array.isArray(raw.jobs) ? raw.jobs : [],
        creditsByClient: raw.creditsByClient && typeof raw.creditsByClient === 'object' ? raw.creditsByClient : {},
        transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
        processedWebhookIds: Array.isArray(raw.processedWebhookIds) ? raw.processedWebhookIds : [],
      };
    }
  } catch {
    // ignore corrupt state file and start fresh
  }
  return {
    jobs: [],
    creditsByClient: {},
    transactions: [],
    processedWebhookIds: [],
  };
}

function saveState(): void {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch {
    // ignore write failures in restricted environments
  }
}

export function getCredits(clientId: string): { balance: number; lifetimeUsed: number } {
  const safeId = clientId || 'local-studio';
  if (!state.creditsByClient[safeId]) {
    state.creditsByClient[safeId] = { balance: INITIAL_CREDITS, lifetimeUsed: 0 };
    state.transactions.unshift({
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      clientId: safeId,
      jobId: null,
      delta: INITIAL_CREDITS,
      reason: 'grant',
      createdAt: new Date().toISOString(),
    });
    saveState();
  }
  return state.creditsByClient[safeId];
}

export function reserveCredits(clientId: string, amount: number, jobId: string): boolean {
  const acct = getCredits(clientId);
  if (acct.balance < amount) return false;
  acct.balance -= amount;
  acct.lifetimeUsed += amount;
  state.transactions.unshift({
    id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    clientId,
    jobId,
    delta: -amount,
    reason: 'reserve',
    createdAt: new Date().toISOString(),
  });
  state.transactions = state.transactions.slice(0, 100);
  saveState();
  return true;
}

export function refundCredits(clientId: string, amount: number, jobId: string): void {
  const acct = getCredits(clientId);
  acct.balance += amount;
  acct.lifetimeUsed = Math.max(0, acct.lifetimeUsed - amount);
  state.transactions.unshift({
    id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    clientId,
    jobId,
    delta: amount,
    reason: 'refund',
    createdAt: new Date().toISOString(),
  });
  state.transactions = state.transactions.slice(0, 100);
  saveState();
}

export function listTransactions(clientId: string): CreditTransactionRecord[] {
  return state.transactions.filter((t) => t.clientId === clientId).slice(0, 15);
}

export function insertJob(job: VideoJobRecord): VideoJobRecord {
  state.jobs.unshift(job);
  state.jobs = state.jobs.slice(0, 60);
  saveState();
  return job;
}

export function getJob(jobId: string): VideoJobRecord | null {
  return state.jobs.find((j) => j.id === jobId) ?? null;
}

export function listJobs(clientId?: string): VideoJobRecord[] {
  if (!clientId) return state.jobs;
  return state.jobs.filter((j) => j.clientId === clientId);
}

export function updateJob(jobId: string, patch: Partial<VideoJobRecord>): VideoJobRecord | null {
  const idx = state.jobs.findIndex((j) => j.id === jobId);
  if (idx === -1) return null;
  state.jobs[idx] = {
    ...state.jobs[idx],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  saveState();
  return state.jobs[idx];
}

export function deleteJob(jobId: string): boolean {
  const before = state.jobs.length;
  state.jobs = state.jobs.filter((j) => j.id !== jobId);
  if (state.jobs.length === before) return false;
  saveState();
  return true;
}

export function markWebhookProcessed(eventId: string): boolean {
  if (state.processedWebhookIds.includes(eventId)) {
    return false;
  }
  state.processedWebhookIds.unshift(eventId);
  state.processedWebhookIds = state.processedWebhookIds.slice(0, 200);
  saveState();
  return true;
}
