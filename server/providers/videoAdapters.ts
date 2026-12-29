import type {
  CameraMotionId,
  PresetId,
  VideoAspectRatio,
  VideoDurationSec,
} from '../schemas.ts';

export type ProviderId = 'mock' | 'gemini-omni' | 'runway' | 'kling';

export interface AdapterSubmitRequest {
  jobId: string;
  imageUrl: string;
  prompt: string;
  preset: PresetId;
  cameraMotion: CameraMotionId;
  durationSec: VideoDurationSec;
  aspectRatio: VideoAspectRatio;
  motionStrength: number;
  audioEnabled: boolean;
}

export interface AdapterSubmitResult {
  provider: ProviderId;
  providerJobId: string;
  mode: 'mock' | 'live';
  estimatedMs: number;
}

export interface AdapterPollResult {
  status: 'processing' | 'completed' | 'failed';
  progress: number;
  stage: string;
  outputVideoUrl?: string;
  thumbnailUrl?: string;
  errorMessage?: string;
}

export interface VideoProviderAdapter {
  id: ProviderId;
  displayName: string;
  isConfigured(): boolean;
  submit(req: AdapterSubmitRequest): Promise<AdapterSubmitResult>;
  poll(providerJobId: string, elapsedMs: number, estimatedMs: number): Promise<AdapterPollResult>;
}

const mockAdapter: VideoProviderAdapter = {
  id: 'mock',
  displayName: 'Mock Studio Engine (Uji Coba)',
  isConfigured: () => true,
  async submit(req) {
    const estimatedMs = req.durationSec === 10 ? 5200 : 3800;
    return {
      provider: 'mock',
      providerJobId: `mock_${req.jobId}`,
      mode: 'mock',
      estimatedMs,
    };
  },
  async poll(_providerJobId, elapsedMs, estimatedMs) {
    const ratio = Math.min(1, elapsedMs / Math.max(estimatedMs, 1000));
    if (ratio < 0.28) {
      return {
        status: 'processing',
        progress: Math.round(12 + ratio * 90),
        stage: 'Menganalisis komposisi foto & kedalaman bidang',
      };
    }
    if (ratio < 0.65) {
      return {
        status: 'processing',
        progress: Math.round(35 + (ratio - 0.28) * 95),
        stage: 'Mensintesis gerak kamera & dinamika pencahayaan',
      };
    }
    if (ratio < 1) {
      return {
        status: 'processing',
        progress: Math.round(70 + (ratio - 0.65) * 80),
        stage: 'Menyatukan bingkai akhir & metadata AI-generated',
      };
    }
    return {
      status: 'completed',
      progress: 100,
      stage: 'Selesai — video siap diputar dan diunduh',
    };
  },
};

const geminiOmniAdapter: VideoProviderAdapter = {
  id: 'gemini-omni',
  displayName: 'Gemini Omni Flash Video',
  isConfigured: () => {
    const key = process.env.GEMINI_API_KEY?.trim();
    return Boolean(key && key !== 'MY_GEMINI_API_KEY');
  },
  async submit(req) {
    if (!this.isConfigured()) {
      throw new Error('GEMINI_API_KEY belum tersedia di environment server.');
    }
    // Ready hook for server-side @google/genai mediaBetaAi (gemini-omni-1.2-flash)
    // Kept explicit so mock mode stays default until VIDEO_PROVIDER=gemini-omni is opted in.
    return {
      provider: 'gemini-omni',
      providerJobId: `omni_${req.jobId}`,
      mode: 'live',
      estimatedMs: 6000,
    };
  },
  async poll(_providerJobId, _elapsedMs, _estimatedMs) {
    return {
      status: 'failed',
      progress: 100,
      stage: 'Gagal menghubungkan ke provider',
      errorMessage:
        'Mode live Gemini Omni Flash memerlukan aktivasi kunci berbayar dan pengaturan VIDEO_PROVIDER=gemini-omni.',
    };
  },
};

const runwayAdapter: VideoProviderAdapter = {
  id: 'runway',
  displayName: 'Runway Gen Adapter',
  isConfigured: () => Boolean(process.env.RUNWAY_API_KEY?.trim()),
  async submit(req) {
    if (!this.isConfigured()) {
      throw new Error('RUNWAY_API_KEY belum diatur di environment server.');
    }
    return {
      provider: 'runway',
      providerJobId: `rwy_${req.jobId}`,
      mode: 'live',
      estimatedMs: 12000,
    };
  },
  async poll() {
    return {
      status: 'failed',
      progress: 100,
      stage: 'Webhook belum diterima',
      errorMessage: 'Endpoint webhook eksternal Runway belum dihubungkan.',
    };
  },
};

const klingAdapter: VideoProviderAdapter = {
  id: 'kling',
  displayName: 'Kling AI Adapter',
  isConfigured: () => Boolean(process.env.KLING_API_KEY?.trim()),
  async submit(req) {
    if (!this.isConfigured()) {
      throw new Error('KLING_API_KEY belum diatur di environment server.');
    }
    return {
      provider: 'kling',
      providerJobId: `kling_${req.jobId}`,
      mode: 'live',
      estimatedMs: 15000,
    };
  },
  async poll() {
    return {
      status: 'failed',
      progress: 100,
      stage: 'Webhook belum diterima',
      errorMessage: 'Endpoint webhook eksternal Kling AI belum dihubungkan.',
    };
  },
};

const ADAPTER_REGISTRY: Record<ProviderId, VideoProviderAdapter> = {
  mock: mockAdapter,
  'gemini-omni': geminiOmniAdapter,
  runway: runwayAdapter,
  kling: klingAdapter,
};

export function getActiveVideoAdapter(): VideoProviderAdapter {
  const configured = (process.env.VIDEO_PROVIDER?.trim() || 'mock') as ProviderId;
  const candidate = ADAPTER_REGISTRY[configured];
  if (candidate && candidate.isConfigured()) {
    return candidate;
  }
  return mockAdapter;
}

export function listAdaptersSummary() {
  const active = getActiveVideoAdapter();
  return (Object.values(ADAPTER_REGISTRY) as VideoProviderAdapter[]).map((a) => ({
    id: a.id,
    displayName: a.displayName,
    configured: a.isConfigured(),
    active: a.id === active.id,
  }));
}
