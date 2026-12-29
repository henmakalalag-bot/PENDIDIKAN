export type I2VPresetId = 'cinematic' | 'subtle' | 'action' | 'anime';
export type I2VCameraMotion =
  | 'static'
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'orbit'
  | 'dolly';
export type I2VDuration = 5 | 10;
export type I2VAspectRatio = '16:9' | '9:16' | '1:1';
export type I2VJobStatus = 'queued' | 'processing' | 'completed' | 'failed';
export type I2VProviderId = 'mock' | 'gemini-omni' | 'runway' | 'kling';

export interface I2VPreset {
  id: I2VPresetId;
  label: string;
  description: string;
  defaultCamera: I2VCameraMotion;
  defaultStrength: number;
  promptSuffix: string;
}

export interface I2VGallerySample {
  id: string;
  title: string;
  category: string;
  imageUrl: string;
  prompt: string;
  preset: I2VPresetId;
  cameraMotion: I2VCameraMotion;
  durationSec: I2VDuration;
  aspectRatio: I2VAspectRatio;
  motionStrength: number;
  audioEnabled: boolean;
}

export interface I2VJob {
  id: string;
  clientId: string;
  provider: I2VProviderId;
  providerJobId: string | null;
  status: I2VJobStatus;
  stage: string;
  progress: number;
  attempts: number;
  maxAttempts: number;
  sourceImageKey: string;
  sourceImageUrl: string;
  filename: string;
  prompt: string;
  preset: I2VPresetId;
  cameraMotion: I2VCameraMotion;
  durationSec: I2VDuration;
  aspectRatio: I2VAspectRatio;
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

export interface I2VAdapterSummary {
  id: I2VProviderId;
  displayName: string;
  configured: boolean;
  active: boolean;
}

export interface I2VCreditAccount {
  clientId: string;
  balance: number;
  lifetimeUsed: number;
  transactions: Array<{
    id: string;
    jobId: string | null;
    delta: number;
    reason: 'grant' | 'reserve' | 'refund' | 'purchase';
    createdAt: string;
  }>;
}
