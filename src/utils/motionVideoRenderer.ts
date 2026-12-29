import type {
  I2VAspectRatio,
  I2VCameraMotion,
  I2VDuration,
  I2VPresetId,
} from '../types/imageToVideo';
import { getI2VDimensions } from './i2vLogic';

export interface MotionRenderParams {
  imageUrl: string;
  prompt: string;
  preset: I2VPresetId;
  cameraMotion: I2VCameraMotion;
  durationSec: I2VDuration;
  aspectRatio: I2VAspectRatio;
  motionStrength: number; // 1-10
  audioEnabled: boolean;
  watermarkText?: string;
}

export interface RenderedVideoArtifact {
  blobUrl: string;
  mimeType: string;
  extension: 'mp4' | 'webm';
  sizeBytes: number;
}

function loadCorsImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar sumber untuk dirender menjadi video.'));
    img.src = url;
  });
}

function easeInOut(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function pickSupportedMimeType(): { mimeType: string; extension: 'mp4' | 'webm' } | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates: Array<{ mimeType: string; extension: 'mp4' | 'webm' }> = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return null;
}

export function drawMotionFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
  tNorm: number,
  tSec: number,
  params: MotionRenderParams,
): void {
  const p = easeInOut(tNorm);
  const strength = Math.max(1, Math.min(10, params.motionStrength)) / 10; // 0.1 - 1.0
  const amp = 0.45 + strength * 0.9; // 0.54 - 1.35

  // Cover-fit base dimensions
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const canvasRatio = width / Math.max(1, height);
  let drawW = width;
  let drawH = height;
  if (imgRatio > canvasRatio) {
    drawH = height;
    drawW = height * imgRatio;
  } else {
    drawW = width;
    drawH = width / imgRatio;
  }

  // Camera transform choreography
  let scale = 1.04 + 0.04 * amp;
  let tx = 0;
  let ty = 0;
  let rot = 0;

  switch (params.cameraMotion) {
    case 'zoom-in':
      scale = 1.02 + p * (0.14 * amp);
      ty = -Math.sin(tSec * 0.5) * 4 * amp;
      break;
    case 'zoom-out':
      scale = 1.02 + (1 - p) * (0.16 * amp);
      break;
    case 'pan-left':
      scale = 1.12 + 0.04 * amp;
      tx = (0.5 - p) * width * 0.09 * amp;
      break;
    case 'pan-right':
      scale = 1.12 + 0.04 * amp;
      tx = (p - 0.5) * width * 0.09 * amp;
      break;
    case 'orbit':
      scale = 1.14 + 0.05 * amp;
      tx = Math.sin(tNorm * Math.PI * 2) * width * 0.04 * amp;
      ty = Math.cos(tNorm * Math.PI * 2) * height * 0.022 * amp;
      rot = Math.sin(tNorm * Math.PI * 2) * 0.018 * amp;
      break;
    case 'dolly':
      scale = 1.04 + p * (0.2 * amp);
      tx = Math.sin(tSec * 0.7) * width * 0.012 * amp;
      ty = (0.5 - p) * height * 0.03 * amp;
      break;
    case 'static':
    default:
      scale = 1.02 + Math.sin(tSec * 0.9) * 0.009 * amp;
      break;
  }

  // Subtle natural handheld drift for action/cinematic presets
  if (params.preset === 'action') {
    tx += Math.sin(tSec * 5.2) * 3.5 * amp;
    ty += Math.cos(tSec * 4.7) * 2.5 * amp;
    rot += Math.sin(tSec * 3.1) * 0.006 * amp;
  } else if (params.preset === 'cinematic') {
    tx += Math.sin(tSec * 1.1) * 2 * amp;
    ty += Math.cos(tSec * 0.8) * 1.5 * amp;
  }

  ctx.save();
  ctx.fillStyle = '#090b0f';
  ctx.fillRect(0, 0, width, height);

  ctx.translate(width / 2 + tx, height / 2 + ty);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  // Subtle color mood filter by preset
  if (params.preset === 'cinematic') {
    ctx.filter = 'contrast(1.06) saturate(1.06)';
  } else if (params.preset === 'anime') {
    ctx.filter = 'contrast(1.04) saturate(1.18) brightness(1.03)';
  } else if (params.preset === 'action') {
    ctx.filter = 'contrast(1.12) saturate(1.1)';
  } else {
    ctx.filter = 'contrast(1.02)';
  }

  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.filter = 'none';
  ctx.restore();

  // Prompt-driven atmospheric particles (rain, mist, golden wind motes)
  const lowerPrompt = params.prompt.toLowerCase();
  const hasRain = /hujan|rain|gerimis|basah|tetes/i.test(lowerPrompt);
  const hasWind = /angin|rambut|kain|daun|awan|kabut|wind|mist|cloud|breeze/i.test(lowerPrompt);

  ctx.save();
  if (hasRain) {
    const streakCount = Math.round(40 + strength * 45);
    ctx.strokeStyle = 'rgba(220, 232, 255, 0.34)';
    ctx.lineWidth = Math.max(1, width / 900);
    for (let i = 0; i < streakCount; i++) {
      const seed = i * 97.3;
      const rx = ((seed * 13.7 + tSec * (110 + (i % 5) * 28) * amp) % (width + 120)) - 60;
      const ry = ((seed * 19.1 + tSec * (540 + (i % 4) * 140) * amp) % (height + 160)) - 80;
      const len = 14 + (i % 4) * 9;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - len * 0.16, ry + len);
      ctx.stroke();
    }
  } else {
    const moteCount = Math.round((hasWind ? 24 : 14) * (0.7 + strength * 0.6));
    for (let i = 0; i < moteCount; i++) {
      const speedX = hasWind ? (36 + (i % 5) * 14) * amp : (12 + (i % 4) * 6) * amp;
      const mx = ((i * 179 + tSec * speedX) % (width + 60)) - 30;
      const my =
        (((i * 131 - tSec * (10 + (i % 3) * 8) * amp) % (height + 60)) + (height + 60)) %
          (height + 60) -
        30;
      const r = (1.1 + (i % 3) * 0.9) * (width / 900);
      const alpha = 0.16 + 0.18 * Math.abs(Math.sin(tSec * 1.4 + i));
      ctx.fillStyle =
        params.preset === 'anime'
          ? `rgba(255, 255, 255, ${alpha})`
          : `rgba(255, 224, 175, ${alpha})`;
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(1, r), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft warm diagonal light sweep
  const sweepX = ((tNorm * 1.6) - 0.3) * width;
  const sweep = ctx.createLinearGradient(sweepX - width * 0.22, 0, sweepX + width * 0.22, height);
  sweep.addColorStop(0, 'rgba(255, 220, 170, 0)');
  sweep.addColorStop(0.5, `rgba(255, 220, 170, ${params.preset === 'cinematic' ? 0.1 : 0.055})`);
  sweep.addColorStop(1, 'rgba(255, 220, 170, 0)');
  ctx.fillStyle = sweep;
  ctx.fillRect(0, 0, width, height);

  // Subtle vignette for film depth
  const vig = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.34,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.72,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // Clean AI-generated disclosure watermark
  const label = params.watermarkText || 'AI-generated · HM Creatife Studio';
  const fontSize = Math.max(12, Math.round(Math.min(width, height) * 0.02));
  ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  const tw = ctx.measureText(label).width;
  const padX = Math.round(fontSize * 0.7);
  const padY = Math.round(fontSize * 0.42);
  const margin = Math.round(fontSize * 1.1);
  ctx.fillRect(width - margin - tw - padX * 2, height - margin - fontSize - padY * 2, tw + padX * 2, fontSize + padY * 2);
  ctx.fillStyle = 'rgba(244, 245, 247, 0.88)';
  ctx.fillText(label, width - margin - padX, height - margin - padY);
  ctx.restore();
}

function createAmbientAudioStream(
  durationSec: number,
  isRain: boolean,
): { stream: MediaStream; stop: () => void } | null {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    const dest = ctx.createMediaStreamDestination();

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 0.6);
    master.gain.setValueAtTime(0.16, ctx.currentTime + Math.max(0.8, durationSec - 0.8));
    master.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);
    master.connect(dest);

    const nodes: AudioNode[] = [master];
    if (isRain) {
      // Soft filtered noise for ambient rain/wind
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const out = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) out[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1100;
      source.connect(filter);
      filter.connect(master);
      source.start();
      nodes.push(source, filter);
    } else {
      // Warm gentle cinematic ambient chord
      const freqs = [174.61, 220.0, 261.63];
      freqs.forEach((f) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        const g = ctx.createGain();
        g.gain.value = 0.08;
        osc.connect(g);
        g.connect(master);
        osc.start();
        nodes.push(osc, g);
      });
    }

    return {
      stream: dest.stream,
      stop: () => {
        try {
          ctx.close();
        } catch {
          // ignore
        }
      },
    };
  } catch {
    return null;
  }
}

export async function renderMotionVideoBlob(
  params: MotionRenderParams,
  onProgress?: (pct: number) => void,
): Promise<RenderedVideoArtifact> {
  const codec = pickSupportedMimeType();
  if (!codec) {
    throw new Error('Browser ini tidak mendukung perekaman video otomatis.');
  }

  const img = await loadCorsImage(params.imageUrl);
  const { width, height } = getI2VDimensions(params.aspectRatio);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Gagal membuat konteks rendering grafis.');

  const fps = 24;
  const recordDurationMs = params.durationSec * 1000;
  const stream = canvas.captureStream(fps);

  const isRain = /hujan|rain|gerimis/i.test(params.prompt);
  const ambient = params.audioEnabled ? createAmbientAudioStream(params.durationSec, isRain) : null;
  if (ambient) {
    for (const track of ambient.stream.getAudioTracks()) {
      stream.addTrack(track);
    }
  }

  const recorder = new MediaRecorder(stream, {
    mimeType: codec.mimeType,
    videoBitsPerSecond: 3_500_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise<RenderedVideoArtifact>((resolve, reject) => {
    const startMs = performance.now();
    let rafId = 0;

    recorder.onerror = () => {
      window.cancelAnimationFrame(rafId);
      ambient?.stop();
      reject(new Error('Terjadi gangguan saat menyatukan bingkai video.'));
    };

    recorder.onstop = () => {
      window.cancelAnimationFrame(rafId);
      ambient?.stop();
      const blob = new Blob(chunks, { type: codec.mimeType });
      resolve({
        blobUrl: URL.createObjectURL(blob),
        mimeType: codec.mimeType,
        extension: codec.extension,
        sizeBytes: blob.size,
      });
    };

    recorder.start(200);

    const step = () => {
      const elapsedMs = performance.now() - startMs;
      const tNorm = Math.min(1, elapsedMs / recordDurationMs);
      drawMotionFrame(ctx, img, width, height, tNorm, elapsedMs / 1000, params);
      onProgress?.(Math.round(tNorm * 100));

      if (elapsedMs < recordDurationMs) {
        rafId = window.requestAnimationFrame(step);
      } else if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    };

    step();
  });
}
