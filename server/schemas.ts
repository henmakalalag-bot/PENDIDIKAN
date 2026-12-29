import { z } from 'zod';

export const presetSchema = z.enum(['cinematic', 'subtle', 'action', 'anime']);
export const cameraMotionSchema = z.enum([
  'static',
  'zoom-in',
  'zoom-out',
  'pan-left',
  'pan-right',
  'orbit',
  'dolly',
]);
export const durationSchema = z.union([z.literal(5), z.literal(10)]);
export const aspectRatioSchema = z.enum(['16:9', '9:16', '1:1']);
export const jobStatusSchema = z.enum(['queued', 'processing', 'completed', 'failed']);

export const uploadImageSchema = z.object({
  filename: z.string().trim().min(1).max(160),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  dataBase64: z.string().min(16).max(15_000_000),
});

export const generateVideoSchema = z.object({
  imageKey: z.string().trim().min(1).max(240).optional(),
  imageUrl: z.string().trim().min(1).max(2048),
  filename: z.string().trim().max(160).optional(),
  prompt: z
    .string()
    .trim()
    .min(5, 'Deskripsikan gerakan minimal 5 karakter.')
    .max(600, 'Prompt maksimal 600 karakter.'),
  preset: presetSchema.default('cinematic'),
  cameraMotion: cameraMotionSchema.default('zoom-in'),
  durationSec: durationSchema.default(5),
  aspectRatio: aspectRatioSchema.default('16:9'),
  motionStrength: z.number().int().min(1).max(10).default(6),
  audioEnabled: z.boolean().default(false),
  clientId: z.string().trim().min(3).max(80).default('local-studio'),
  simulateFailure: z.boolean().optional(),
});

export const webhookPayloadSchema = z.object({
  eventId: z.string().trim().min(3).max(120),
  jobId: z.string().trim().min(3).max(120),
  provider: z.enum(['mock', 'gemini-omni', 'runway', 'kling']),
  status: z.enum(['completed', 'failed']),
  outputVideoUrl: z.string().trim().max(2048).optional(),
  thumbnailUrl: z.string().trim().max(2048).optional(),
  errorMessage: z.string().trim().max(500).optional(),
});

export type GenerateVideoInput = z.infer<typeof generateVideoSchema>;
export type UploadImageInput = z.infer<typeof uploadImageSchema>;
export type WebhookPayload = z.infer<typeof webhookPayloadSchema>;
export type JobStatus = z.infer<typeof jobStatusSchema>;
export type PresetId = z.infer<typeof presetSchema>;
export type CameraMotionId = z.infer<typeof cameraMotionSchema>;
export type VideoDurationSec = z.infer<typeof durationSchema>;
export type VideoAspectRatio = z.infer<typeof aspectRatioSchema>;
