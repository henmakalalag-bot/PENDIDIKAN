import { ANIMATION_STYLES, BACKDROP_IMAGES } from '../data/seedData';
import type {
  AnimationStylePreset,
  AspectRatio,
  BackdropKey,
  MotionIntensity,
  OverlayCorner,
  VideoProject,
  VideoResolution,
  VideoScene,
  VisualPosterConfig,
} from '../types/studio';
import { getSceneAtTime, getTotalDuration } from './studioLogic';

const imageCache = new Map<string, HTMLImageElement>();

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function getMotionMultiplier(intensity?: MotionIntensity): number {
  if (intensity === 'subtle') return 0.6;
  if (intensity === 'dynamic') return 1.45;
  return 1.0;
}

export function getCachedImage(src: string | null | undefined, onLoad?: () => void): HTMLImageElement | null {
  if (!src) return null;
  const existing = imageCache.get(src);
  if (existing) {
    if (existing.complete && existing.naturalWidth > 0) return existing;
    if (onLoad) existing.addEventListener('load', onLoad, { once: true });
    return null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.referrerPolicy = 'no-referrer';
  if (onLoad) img.addEventListener('load', onLoad, { once: true });
  img.src = src;
  imageCache.set(src, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function waitForImage(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const existing = imageCache.get(src);
  if (existing && existing.complete) {
    return Promise.resolve(existing.naturalWidth > 0 ? existing : null);
  }
  return new Promise((resolve) => {
    const img = existing ?? new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    const done = () => {
      resolve(img.naturalWidth > 0 ? img : null);
    };
    const fail = () => {
      resolve(null);
    };
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', fail, { once: true });
    if (!existing) {
      img.src = src;
      imageCache.set(src, img);
    }
    window.setTimeout(fail, 6000);
  });
}

export async function preloadProjectAssets(project: VideoProject): Promise<void> {
  const urls = new Set<string>();
  const style = ANIMATION_STYLES.find((s) => s.id === project.styleId);
  const styleBackdrop = style ? BACKDROP_IMAGES[style.backdropKey] : null;
  if (styleBackdrop) {
    urls.add(styleBackdrop);
  }
  for (const scene of project.scenes) {
    const src = BACKDROP_IMAGES[scene.backdropKey];
    if (src) urls.add(src);
  }
  if (project.branding.logoEnabled && project.branding.logoDataUrl) {
    urls.add(project.branding.logoDataUrl);
  }
  await Promise.all(Array.from(urls).map((u) => waitForImage(u)));
}

export async function preloadPosterAssets(config: VisualPosterConfig, logoDataUrl?: string | null): Promise<void> {
  const tasks: Array<Promise<HTMLImageElement | null>> = [];
  if (config.backdropKey !== 'none' && BACKDROP_IMAGES[config.backdropKey]) {
    tasks.push(waitForImage(BACKDROP_IMAGES[config.backdropKey]));
  }
  if (config.showLogo && logoDataUrl) {
    tasks.push(waitForImage(logoDataUrl));
  }
  await Promise.all(tasks);
}

export function getCanvasDimensions(
  aspectRatio: AspectRatio,
  resolution: VideoResolution,
  preview = true,
): { width: number; height: number } {
  if (preview) {
    if (aspectRatio === '9:16') return { width: 540, height: 960 };
    if (aspectRatio === '1:1') return { width: 720, height: 720 };
    return { width: 960, height: 540 };
  }
  const full = resolution === '1080p';
  if (aspectRatio === '9:16') return full ? { width: 1080, height: 1920 } : { width: 720, height: 1280 };
  if (aspectRatio === '1:1') return full ? { width: 1080, height: 1080 } : { width: 720, height: 720 };
  return full ? { width: 1920, height: 1080 } : { width: 1280, height: 720 };
}

function drawEditorialBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  accent = '#e5484d',
  intensityMult = 1,
): void {
  const shift = Math.sin(timeSec * 0.25) * 0.12 * intensityMult;
  const grad = ctx.createLinearGradient(w * (0.1 + shift), 0, w * (0.9 - shift), h);
  grad.addColorStop(0, '#0f131a');
  grad.addColorStop(0.52, '#18202b');
  grad.addColorStop(1, '#28181b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Kinetic perspective architectural grid
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = Math.max(1, w / 920);
  const step = Math.round(Math.min(w, h) / 9);
  const offsetX = (timeSec * 18 * intensityMult) % step;
  const offsetY = (timeSec * 9 * intensityMult) % step;
  for (let x = -step; x < w + step; x += step) {
    ctx.beginPath();
    ctx.moveTo(x + offsetX, 0);
    ctx.lineTo(x + offsetX, h);
    ctx.stroke();
  }
  for (let y = -step; y < h + step; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y + offsetY);
    ctx.lineTo(w, y + offsetY);
    ctx.stroke();
  }

  // Rotating concentric editorial arcs
  const cx = w * (0.72 + Math.sin(timeSec * 0.35) * 0.04 * intensityMult);
  const cy = h * (0.32 + Math.cos(timeSec * 0.28) * 0.03 * intensityMult);
  const baseR = Math.min(w, h) * 0.3;

  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = Math.max(2, w / 360);
  ctx.beginPath();
  ctx.arc(cx, cy, baseR, timeSec * 0.22 * intensityMult, timeSec * 0.22 * intensityMult + Math.PI * 1.35);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(244,245,247,0.18)';
  ctx.lineWidth = Math.max(1, w / 680);
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * 0.72, -timeSec * 0.3 * intensityMult, -timeSec * 0.3 * intensityMult + Math.PI * 1.1);
  ctx.stroke();

  // Soft travelling sheen
  const sweepX = ((timeSec * 95 * intensityMult) % (w * 1.6)) - w * 0.3;
  const sheen = ctx.createLinearGradient(sweepX - w * 0.2, 0, sweepX + w * 0.2, h);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.05)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawSceneBackdrop(
  ctx: CanvasRenderingContext2D,
  scene: VideoScene,
  style: AnimationStylePreset,
  w: number,
  h: number,
  progress: number,
  timeSec: number,
  intensityMult: number,
  onAssetLoad?: () => void,
): void {
  const key: BackdropKey = scene.backdropKey || style.backdropKey;
  const src = BACKDROP_IMAGES[key];

  if (key === 'editorial' || !src) {
    drawEditorialBackdrop(ctx, w, h, timeSec, '#e5484d', intensityMult);
    return;
  }

  const img = getCachedImage(src, onAssetLoad);
  if (!img) {
    drawEditorialBackdrop(ctx, w, h, timeSec, '#e5484d', intensityMult);
    return;
  }

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = w / h;
  let drawW = w;
  let drawH = h;
  if (imgRatio > canvasRatio) {
    drawH = h;
    drawW = h * imgRatio;
  } else {
    drawW = w;
    drawH = w / imgRatio;
  }

  const p = easeInOutCubic(progress);
  const maxPanX = Math.min(w * 0.065, 64) * intensityMult;
  const maxPanY = Math.min(h * 0.045, 42) * intensityMult;

  // Baseline overscan guarantees borders never show even during tilt/sway
  let scale = 1.12;
  let tx = 0;
  let ty = 0;
  let rot = 0;

  switch (scene.cameraMotion) {
    case 'zoom-in':
      scale = 1.06 + p * 0.16 * intensityMult;
      ty = Math.sin(timeSec * 0.55) * h * 0.008 * intensityMult;
      break;
    case 'zoom-out':
      scale = 1.24 - p * 0.15 * intensityMult;
      ty = Math.cos(timeSec * 0.5) * h * 0.008 * intensityMult;
      break;
    case 'pan-left':
      scale = 1.18 + Math.sin(p * Math.PI) * 0.03 * intensityMult;
      tx = maxPanX * (1 - p * 2);
      ty = Math.sin(timeSec * 0.65) * 6 * intensityMult;
      break;
    case 'pan-right':
      scale = 1.18 + Math.sin(p * Math.PI) * 0.03 * intensityMult;
      tx = maxPanX * (-1 + p * 2);
      ty = Math.cos(timeSec * 0.6) * 6 * intensityMult;
      break;
    case 'ken-burns':
      scale = 1.08 + p * 0.17 * intensityMult;
      tx = maxPanX * (-0.7 + p * 1.4);
      ty = maxPanY * (0.45 - p * 0.9);
      rot = (p - 0.5) * 0.022 * intensityMult;
      break;
    case 'drift-diagonal':
      scale = 1.2 + Math.sin(p * Math.PI) * 0.04 * intensityMult;
      tx = maxPanX * (0.85 - p * 1.7);
      ty = maxPanY * (-0.7 + p * 1.4);
      rot = Math.sin(timeSec * 0.45) * 0.012 * intensityMult;
      break;
    case 'orbit-gentle':
      scale = 1.19 + Math.sin(timeSec * 0.5) * 0.03 * intensityMult;
      tx = Math.sin(timeSec * 0.42 + p * 1.6) * maxPanX * 0.72;
      ty = Math.cos(timeSec * 0.36 + p * 1.4) * maxPanY * 0.68;
      rot = Math.sin(timeSec * 0.33) * 0.018 * intensityMult;
      break;
    case 'handheld-natural':
      scale = 1.16 + Math.sin(timeSec * 0.75) * 0.025 * intensityMult;
      tx =
        (Math.sin(timeSec * 1.28) * 0.55 + Math.sin(timeSec * 2.35) * 0.25) *
        Math.min(w * 0.018, 16) *
        intensityMult;
      ty =
        (Math.cos(timeSec * 0.94) * 0.6 + Math.sin(timeSec * 1.9) * 0.2) *
        Math.min(h * 0.016, 14) *
        intensityMult;
      rot = Math.sin(timeSec * 0.88) * 0.012 * intensityMult;
      break;
    case 'static':
      // Even static mode maintains gentle living breathing micro-scale
      scale = 1.05 + Math.sin(timeSec * 0.45) * 0.008 * intensityMult;
      break;
  }

  ctx.save();
  ctx.filter = style.canvasFilter;
  ctx.translate(w / 2 + tx, h / 2 + ty);
  if (rot !== 0) ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

function drawStyleAtmosphere(
  ctx: CanvasRenderingContext2D,
  style: AnimationStylePreset,
  w: number,
  h: number,
  timeSec: number,
  localTime: number,
  intensityMult: number,
  scaleFactor: number,
): void {
  ctx.save();

  switch (style.id) {
    case 'cinematic': {
      // Moving diagonal golden-hour volumetric light shafts
      const shaftOffset = Math.sin(timeSec * 0.28) * w * 0.14 * intensityMult;
      const shaftGrad = ctx.createLinearGradient(w * 0.1 + shaftOffset, 0, w * 0.62 + shaftOffset, h);
      shaftGrad.addColorStop(0, 'rgba(255, 206, 138, 0.16)');
      shaftGrad.addColorStop(0.45, 'rgba(255, 174, 96, 0.05)');
      shaftGrad.addColorStop(1, 'rgba(255, 174, 96, 0)');
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = shaftGrad;
      ctx.beginPath();
      ctx.moveTo(w * 0.08 + shaftOffset, 0);
      ctx.lineTo(w * 0.42 + shaftOffset, 0);
      ctx.lineTo(w * 0.78 + shaftOffset, h);
      ctx.lineTo(w * 0.25 + shaftOffset, h);
      ctx.closePath();
      ctx.fill();

      // Pulsing anamorphic horizontal lens streak
      const flareAlpha = 0.08 + (Math.sin(timeSec * 1.15) * 0.5 + 0.5) * 0.09 * intensityMult;
      const flareY = h * (0.28 + Math.sin(timeSec * 0.35) * 0.03);
      const flare = ctx.createLinearGradient(0, flareY, w, flareY);
      flare.addColorStop(0, 'rgba(255, 198, 128, 0)');
      flare.addColorStop(0.5, `rgba(255, 224, 176, ${flareAlpha.toFixed(3)})`);
      flare.addColorStop(1, 'rgba(255, 198, 128, 0)');
      ctx.fillStyle = flare;
      ctx.fillRect(0, flareY - 12 * scaleFactor, w, 24 * scaleFactor);

      // Multi-layer drifting warm bokeh orbs
      for (let i = 0; i < 10; i++) {
        const bx = ((i * 197 + timeSec * (14 + (i % 4) * 7) * intensityMult) % (w + 140)) - 70;
        const by =
          ((i * 149 + Math.sin(timeSec * 0.6 + i) * 32 - timeSec * (4 + (i % 3) * 3) * intensityMult) % (h + 120) +
            h +
            120) %
            (h + 120) -
          60;
        const br = (12 + (i % 4) * 9) * Math.min(scaleFactor, 1.8);
        const orb = ctx.createRadialGradient(bx, by, 0, bx, by, br);
        orb.addColorStop(0, i % 2 === 0 ? 'rgba(255, 214, 152, 0.16)' : 'rgba(255, 146, 108, 0.12)');
        orb.addColorStop(1, 'rgba(255, 180, 120, 0)');
        ctx.fillStyle = orb;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle 35mm film gate flicker
      const flicker = 0.015 + Math.abs(Math.sin(timeSec * 19.7)) * 0.018;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(255, 232, 198, ${flicker.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      break;
    }

    case 'anime': {
      // Angled falling rain streaks across glass
      ctx.strokeStyle = 'rgba(210, 228, 255, 0.24)';
      ctx.lineWidth = Math.max(1, scaleFactor * 0.85);
      const rainCount = Math.round(28 * Math.min(intensityMult, 1.3));
      for (let i = 0; i < rainCount; i++) {
        const speed = 260 + (i % 5) * 48;
        const rx = ((i * 89 + timeSec * speed * 0.28) % (w + 120)) - 60;
        const ry = ((i * 137 + timeSec * speed) % (h + 120)) - 60;
        const len = (18 + (i % 4) * 10) * Math.min(scaleFactor, 1.6);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - len * 0.25, ry + len);
        ctx.stroke();
      }

      // Gently pulsing tungsten warm glow from upper corner
      ctx.globalCompositeOperation = 'screen';
      const glowAlpha = 0.13 + (Math.sin(timeSec * 1.4) * 0.5 + 0.5) * 0.08 * intensityMult;
      const tungsten = ctx.createRadialGradient(w * 0.78, h * 0.24, 0, w * 0.78, h * 0.24, Math.max(w, h) * 0.45);
      tungsten.addColorStop(0, `rgba(255, 192, 118, ${glowAlpha.toFixed(3)})`);
      tungsten.addColorStop(1, 'rgba(255, 160, 80, 0)');
      ctx.fillStyle = tungsten;
      ctx.fillRect(0, 0, w, h);

      // Rising curling warm steam wisps
      ctx.strokeStyle = 'rgba(255, 244, 230, 0.13)';
      ctx.lineWidth = Math.max(2, scaleFactor * 6);
      ctx.lineCap = 'round';
      for (let s = 0; s < 3; s++) {
        const baseX = w * (0.28 + s * 0.2);
        const phase = (timeSec * 0.35 + s * 0.33) % 1;
        ctx.beginPath();
        for (let step = 0; step <= 8; step++) {
          const f = step / 8;
          const sy = h * (0.85 - ((phase + f * 0.55) % 0.8));
          const sx = baseX + Math.sin(timeSec * 1.6 + step * 0.8 + s) * 18 * scaleFactor * intensityMult;
          if (step === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }

      // Luminous drifting pollen / light motes
      ctx.fillStyle = 'rgba(255, 238, 196, 0.45)';
      for (let i = 0; i < 12; i++) {
        const mx = ((i * 151 + timeSec * (11 + (i % 4) * 5)) % (w + 30)) - 15;
        const my = ((i * 211 - timeSec * (9 + (i % 3) * 4)) % (h + 30) + h + 30) % (h + 30) - 15;
        const mr = (1.3 + (i % 3) * 0.8) * Math.min(scaleFactor, 1.5);
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'isometric': {
      // Subtle animated 30° isometric grid overlay
      ctx.strokeStyle = 'rgba(130, 178, 255, 0.08)';
      ctx.lineWidth = Math.max(1, w / 900);
      const spacing = Math.max(36, Math.round(w / 14));
      const drift = (timeSec * 16 * intensityMult) % spacing;
      for (let x = -h; x < w + h; x += spacing) {
        ctx.beginPath();
        ctx.moveTo(x + drift, 0);
        ctx.lineTo(x + drift + h * 0.58, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - drift, 0);
        ctx.lineTo(x - drift - h * 0.58, h);
        ctx.stroke();
      }

      // Sweeping studio rim light band
      ctx.globalCompositeOperation = 'screen';
      const sweep = ((timeSec * 0.22 * intensityMult) % 1.6) - 0.3;
      const rim = ctx.createLinearGradient(w * (sweep - 0.25), 0, w * (sweep + 0.25), h);
      rim.addColorStop(0, 'rgba(108, 168, 255, 0)');
      rim.addColorStop(0.5, 'rgba(148, 198, 255, 0.14)');
      rim.addColorStop(1, 'rgba(108, 168, 255, 0)');
      ctx.fillStyle = rim;
      ctx.fillRect(0, 0, w, h);

      // Depth particles moving along isometric vector
      ctx.fillStyle = 'rgba(182, 214, 255, 0.36)';
      for (let i = 0; i < 14; i++) {
        const px = ((i * 139 + timeSec * (22 + (i % 4) * 6) * intensityMult) % (w + 40)) - 20;
        const py = ((i * 97 + timeSec * (11 + (i % 4) * 3) * intensityMult) % (h + 40)) - 20;
        const pr = (1.2 + (i % 3) * 0.75) * Math.min(scaleFactor, 1.5);
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'documentary': {
      // Diagonal morning sunbeam with floating dust motes
      ctx.globalCompositeOperation = 'screen';
      const beamX = w * (0.26 + Math.sin(timeSec * 0.2) * 0.05 * intensityMult);
      const beam = ctx.createLinearGradient(beamX, 0, beamX + w * 0.32, h);
      beam.addColorStop(0, 'rgba(255, 240, 212, 0.13)');
      beam.addColorStop(1, 'rgba(255, 240, 212, 0)');
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, w, h);

      // Curling organic steam plume
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.12)';
      ctx.lineWidth = Math.max(3, scaleFactor * 10);
      ctx.lineCap = 'round';
      for (let s = 0; s < 2; s++) {
        const startX = w * (0.44 + s * 0.12);
        ctx.beginPath();
        for (let k = 0; k <= 7; k++) {
          const f = k / 7;
          const sy = h * (0.82 - f * 0.45 - ((timeSec * 0.12 + s * 0.4) % 0.18));
          const sx = startX + Math.sin(timeSec * 1.1 + f * 4 + s) * 20 * scaleFactor * intensityMult;
          if (k === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }

      // Floating organic dust motes
      ctx.fillStyle = 'rgba(255, 244, 224, 0.32)';
      for (let i = 0; i < 16; i++) {
        const px = ((i * 127 + timeSec * (7 + (i % 5) * 3) * intensityMult) % (w + 30)) - 15;
        const py =
          ((i * 181 - timeSec * (4 + (i % 3) * 2.5) * intensityMult + Math.sin(timeSec + i) * 14) % (h + 30) +
            h +
            30) %
            (h + 30) -
          15;
        const r = (1 + (i % 3) * 0.65) * Math.min(scaleFactor, 1.5);
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'noir': {
      // Drifting parallax mist / fog bands
      for (let band = 0; band < 2; band++) {
        const bx = ((timeSec * (18 + band * 14) * intensityMult) % (w * 1.4)) - w * 0.2;
        const by = h * (band === 0 ? 0.68 : 0.8);
        const fog = ctx.createRadialGradient(bx, by, 10, bx, by, w * 0.42);
        fog.addColorStop(0, 'rgba(220, 224, 232, 0.14)');
        fog.addColorStop(1, 'rgba(220, 224, 232, 0)');
        ctx.fillStyle = fog;
        ctx.fillRect(0, h * 0.4, w, h * 0.6);
      }

      // Glistening angled noir rain streaks
      ctx.strokeStyle = 'rgba(235, 238, 245, 0.22)';
      ctx.lineWidth = Math.max(1, scaleFactor * 0.7);
      const streaks = Math.round(32 * Math.min(intensityMult, 1.3));
      for (let i = 0; i < streaks; i++) {
        const spd = 340 + (i % 6) * 55;
        const rx = ((i * 73 + timeSec * spd * 0.18) % (w + 100)) - 50;
        const ry = ((i * 113 + timeSec * spd) % (h + 100)) - 50;
        const len = (20 + (i % 5) * 9) * Math.min(scaleFactor, 1.5);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - len * 0.16, ry + len);
        ctx.stroke();
      }

      // Classic 16mm projector flicker & faint vertical scratch
      const flick = Math.abs(Math.sin(timeSec * 23.3)) * 0.04;
      ctx.fillStyle = `rgba(255, 255, 255, ${flick.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);

      if (Math.sin(timeSec * 7.2) > 0.45) {
        const sx = ((Math.floor(timeSec * 12) * 193) % w);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + 2, h);
        ctx.stroke();
      }
      break;
    }

    case 'editorial': {
      // Subtle animated accent scanline pulse on scene entry
      const entry = Math.min(1, localTime / 1.4);
      ctx.strokeStyle = 'rgba(229, 72, 77, 0.35)';
      ctx.lineWidth = Math.max(1.5, scaleFactor * 1.3);
      ctx.beginPath();
      ctx.moveTo(w * 0.06, h * 0.14);
      ctx.lineTo(w * (0.06 + 0.18 * easeOutCubic(entry)), h * 0.14);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function getCornerCoords(
  corner: OverlayCorner,
  w: number,
  h: number,
  itemW: number,
  itemH: number,
  pad: number,
): { x: number; y: number } {
  switch (corner) {
    case 'top-left':
      return { x: pad, y: pad };
    case 'top-right':
      return { x: w - itemW - pad, y: pad };
    case 'bottom-left':
      return { x: pad, y: h - itemH - pad };
    case 'bottom-right':
      return { x: w - itemW - pad, y: h - itemH - pad };
  }
}

export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  project: VideoProject,
  timeSec: number,
  onAssetLoad?: () => void,
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const scaleFactor = w / 540;
  const intensityMult = getMotionMultiplier(project.motionIntensity);

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0e1013';
  ctx.fillRect(0, 0, w, h);

  const style = ANIMATION_STYLES.find((s) => s.id === project.styleId) ?? ANIMATION_STYLES[0];
  const { scene, index, localTime, progress } = getSceneAtTime(project.scenes, timeSec);
  const totalDur = Math.max(0.1, getTotalDuration(project.scenes));

  if (!scene) {
    drawEditorialBackdrop(ctx, w, h, timeSec, '#e5484d', intensityMult);
    ctx.fillStyle = '#f4f5f7';
    ctx.font = `600 ${Math.round(20 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('Tambahkan adegan untuk memulai pratinjau', w / 2, h / 2);
    return;
  }

  const transitionDur = 0.7;
  const inTransition = index > 0 && localTime < transitionDur && scene.transition !== 'cut';
  const prevScene = inTransition ? project.scenes[index - 1] : null;
  const rawT = inTransition ? Math.min(1, localTime / transitionDur) : 1;
  const t = easeInOutCubic(rawT);

  if (prevScene) {
    drawSceneBackdrop(ctx, prevScene, style, w, h, 1, timeSec, intensityMult, onAssetLoad);
  }

  ctx.save();
  if (inTransition) {
    if (scene.transition === 'fade') {
      ctx.globalAlpha = t;
    } else if (scene.transition === 'dissolve') {
      ctx.globalAlpha = t;
    } else if (scene.transition === 'slide') {
      const offsetX = (1 - t) * w;
      ctx.translate(offsetX, 0);
      // Soft edge shadow separating pushed scenes
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 24 * scaleFactor;
    } else if (scene.transition === 'wipe') {
      ctx.beginPath();
      ctx.rect(0, 0, w * t, h);
      ctx.clip();
    } else if (scene.transition === 'zoom') {
      const z = 1.14 - t * 0.14;
      ctx.translate(w / 2, h / 2);
      ctx.scale(z, z);
      ctx.translate(-w / 2, -h / 2);
      ctx.globalAlpha = t;
    }
  }
  drawSceneBackdrop(ctx, scene, style, w, h, progress, timeSec, intensityMult, onAssetLoad);
  ctx.restore();

  // Warm soft brightness swell during dissolve
  if (inTransition && scene.transition === 'dissolve') {
    const swell = Math.sin(rawT * Math.PI) * 0.16;
    ctx.fillStyle = `rgba(255, 232, 206, ${swell.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Subtle style color tint
  ctx.fillStyle = style.tintColor;
  ctx.fillRect(0, 0, w, h);

  // Living style-specific atmospheric animation layer
  drawStyleAtmosphere(ctx, style, w, h, timeSec, localTime, intensityMult, scaleFactor);

  // Vignette
  const vignette = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.28,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.75,
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, `rgba(0,0,0,${style.vignetteStrength})`);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  // Measured bottom gradient scrim for legible subtitles
  const scrim = ctx.createLinearGradient(0, h * 0.56, 0, h);
  scrim.addColorStop(0, 'rgba(0,0,0,0)');
  scrim.addColorStop(1, 'rgba(0,0,0,0.82)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, h * 0.56, w, h * 0.44);

  // Animated chapter lower-third kicker on first 2.6s of scene in editorial / documentary styles
  if (localTime < 2.6 && (project.styleId === 'editorial' || project.styleId === 'documentary')) {
    const fadeIn = Math.min(1, localTime / 0.35);
    const fadeOut = localTime > 2.0 ? Math.max(0, 1 - (localTime - 2.0) / 0.6) : 1;
    const alpha = easeOutCubic(fadeIn) * fadeOut;
    const slideOffset = (1 - easeOutCubic(fadeIn)) * 18 * scaleFactor;
    ctx.save();
    ctx.globalAlpha = alpha * 0.92;
    const lx = Math.round(28 * scaleFactor - slideOffset);
    const ly = Math.round(32 * scaleFactor);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(lx, ly + 2 * scaleFactor, 3 * scaleFactor, 24 * scaleFactor);
    ctx.fillStyle = 'rgba(244,245,247,0.72)';
    ctx.font = `600 ${Math.round(9.5 * scaleFactor)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(scene.label.toUpperCase().slice(0, 32), lx + 10 * scaleFactor, ly);
    ctx.fillStyle = '#f4f5f7';
    ctx.font = `600 ${Math.round(12 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(project.title.slice(0, 42), lx + 10 * scaleFactor, ly + 12 * scaleFactor);
    ctx.restore();
  }

  // Active subtitle cue with slide-up entrance and progressive karaoke word highlight
  if (project.subtitleConfig.enabled) {
    const activeCue = project.subtitles.find((c) => timeSec >= c.startSec && timeSec <= c.endSec);
    if (activeCue && activeCue.text.trim()) {
      const cueAge = Math.max(0, timeSec - activeCue.startSec);
      const cueDur = Math.max(0.25, activeCue.endSec - activeCue.startSec);
      const enterProgress = easeOutCubic(Math.min(1, cueAge / 0.25));
      const exitAlpha = timeSec > activeCue.endSec - 0.18 ? Math.max(0, (activeCue.endSec - timeSec) / 0.18) : 1;
      const cueAlpha = enterProgress * exitAlpha;
      const slideUpY = (1 - enterProgress) * 14 * scaleFactor;

      const baseSize = project.subtitleConfig.fontSize * (w / 620);
      const isEditorial = project.subtitleConfig.style === 'editorial';
      const isDynamic = project.subtitleConfig.style === 'dynamic';
      const cueProgress = Math.max(0, Math.min(1, cueAge / cueDur));

      ctx.save();
      ctx.globalAlpha = cueAlpha;
      ctx.font = `${isDynamic ? 700 : 600} ${Math.round(baseSize)}px ${isEditorial ? '"Lora", Georgia, serif' : '"Plus Jakarta Sans", sans-serif'}`;
      ctx.textBaseline = 'middle';

      const maxTextW = w * 0.82;
      const lines = wrapText(ctx, activeCue.text, maxTextW);
      const totalWords = lines.reduce((sum, l) => sum + l.split(/\s+/).filter(Boolean).length, 0) || 1;
      const activeWordIdx = Math.min(totalWords - 1, Math.floor(cueProgress * totalWords));
      const lineHeight = baseSize * 1.32;
      const totalH = lines.length * lineHeight;
      const anchorY = (isDynamic ? h * 0.56 : h * 0.8) + slideUpY;
      const startY = anchorY - totalH / 2 + lineHeight / 2;

      let runningWordIdx = 0;
      lines.forEach((line, i) => {
        const y = startY + i * lineHeight;
        const fullWidth = ctx.measureText(line).width;
        if (project.subtitleConfig.style === 'classic') {
          const padX = baseSize * 0.44;
          const padY = baseSize * 0.16;
          ctx.fillStyle = 'rgba(10, 12, 16, 0.74)';
          ctx.fillRect(
            w / 2 - fullWidth / 2 - padX,
            y - lineHeight / 2 + padY * 0.2,
            fullWidth + padX * 2,
            lineHeight - padY * 0.2,
          );
        }

        const words = line.split(/\s+/).filter(Boolean);
        let cursorX = w / 2 - fullWidth / 2;
        ctx.textAlign = 'left';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
        ctx.shadowBlur = isDynamic ? 14 : 6;
        ctx.shadowOffsetY = 2;

        words.forEach((word, wi) => {
          const piece = wi < words.length - 1 ? `${word} ` : word;
          const pieceW = ctx.measureText(piece).width;
          const isCurrent = runningWordIdx === activeWordIdx;
          const isSpoken = runningWordIdx < activeWordIdx;

          if (isDynamic) {
            ctx.fillStyle = isCurrent ? '#ffd166' : isSpoken ? '#ffffff' : 'rgba(244, 245, 247, 0.72)';
          } else {
            ctx.fillStyle = isCurrent || isSpoken ? '#f8f9fa' : 'rgba(244, 245, 247, 0.68)';
          }
          ctx.fillText(piece, cursorX, y);
          cursorX += pieceW;
          runningWordIdx += 1;
        });
      });
      ctx.restore();
    }
  }

  // Optional custom logo
  const pad = Math.round(Math.min(w, h) * 0.045);
  if (project.branding.logoEnabled && project.branding.logoDataUrl) {
    const logoImg = getCachedImage(project.branding.logoDataUrl, onAssetLoad);
    if (logoImg) {
      const targetW = (w * project.branding.logoSizePct) / 100;
      const targetH = targetW * (logoImg.naturalHeight / logoImg.naturalWidth);
      const pos = getCornerCoords(project.branding.logoCorner, w, h, targetW, targetH, pad);
      ctx.save();
      ctx.globalAlpha = project.branding.logoOpacity;
      ctx.drawImage(logoImg, pos.x, pos.y, targetW, targetH);
      ctx.restore();
    }
  }

  // Optional custom text watermark (off by default — bebas watermark!)
  if (project.branding.watermarkEnabled && project.branding.watermarkText.trim()) {
    const text = project.branding.watermarkText.trim();
    const fontSize = Math.round(Math.max(12, Math.min(w, h) * 0.028));
    ctx.save();
    ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    const metrics = ctx.measureText(text);
    const pos = getCornerCoords(project.branding.watermarkCorner, w, h, metrics.width, fontSize, pad);
    ctx.globalAlpha = project.branding.watermarkOpacity;
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(text, pos.x, pos.y);
    ctx.restore();
  }

  // Hairline playback progress bar along bottom edge
  const overallProgress = Math.max(0, Math.min(1, timeSec / totalDur));
  const barH = Math.max(2, Math.round(h * 0.005));
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(0, h - barH, w, barH);
  ctx.fillStyle = '#e5484d';
  ctx.fillRect(0, h - barH, w * overallProgress, barH);
}

export function renderPosterFrame(
  ctx: CanvasRenderingContext2D,
  config: VisualPosterConfig,
  logoDataUrl?: string | null,
  onAssetLoad?: () => void,
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const pad = Math.round(Math.min(w, h) * 0.085);

  ctx.fillStyle = config.bgColor || '#12151a';
  ctx.fillRect(0, 0, w, h);

  if (config.backdropKey !== 'none') {
    const src = BACKDROP_IMAGES[config.backdropKey];
    if (src) {
      const img = getCachedImage(src, onAssetLoad);
      if (img) {
        const imgRatio = img.naturalWidth / img.naturalHeight;
        const targetH = config.layout === 'split-frame' ? h * 0.56 : h;
        const targetRatio = w / targetH;
        let dw = w;
        let dh = targetH;
        if (imgRatio > targetRatio) {
          dh = targetH;
          dw = targetH * imgRatio;
        } else {
          dw = w;
          dh = w / imgRatio;
        }
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, w, targetH);
        ctx.clip();
        ctx.drawImage(img, (w - dw) / 2, (targetH - dh) / 2, dw, dh);
        ctx.restore();
      }
    } else {
      drawEditorialBackdrop(ctx, w, h, 0.25, config.accentColor);
    }
  } else {
    drawEditorialBackdrop(ctx, w, h, 0.15, config.accentColor);
  }

  // Contrast scrim
  if (config.layout === 'center-minimal') {
    ctx.fillStyle = 'rgba(10, 12, 16, 0.62)';
    ctx.fillRect(0, 0, w, h);
  } else if (config.layout === 'bottom-editorial') {
    const scrim = ctx.createLinearGradient(0, h * 0.25, 0, h);
    scrim.addColorStop(0, 'rgba(10, 12, 16, 0.12)');
    scrim.addColorStop(1, 'rgba(10, 12, 16, 0.92)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);
  }

  // Hairline outer frame
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = Math.max(1, w / 600);
  ctx.strokeRect(pad * 0.5, pad * 0.5, w - pad, h - pad);

  const isCenter = config.layout === 'center-minimal';
  const align: CanvasTextAlign = isCenter ? 'center' : 'left';
  const anchorX = isCenter ? w / 2 : pad;
  const maxW = isCenter ? w * 0.78 : w - pad * 2;

  const kickerSize = Math.round(Math.min(w, h) * 0.024);
  const headSize = Math.round(Math.min(w, h) * 0.072);
  const subSize = Math.round(Math.min(w, h) * 0.03);

  ctx.textAlign = align;
  ctx.textBaseline = 'top';

  const headLines = wrapTextForFont(ctx, config.headline, maxW, `700 ${headSize}px "Plus Jakarta Sans", sans-serif`).slice(0, 4);
  const subLines = wrapTextForFont(ctx, config.subheadline, maxW, `400 ${subSize}px "Plus Jakarta Sans", sans-serif`).slice(0, 3);

  const blockH =
    kickerSize +
    headSize * 0.35 +
    headLines.length * headSize * 1.12 +
    subSize * 0.6 +
    subLines.length * subSize * 1.4;

  let cursorY =
    config.layout === 'center-minimal'
      ? (h - blockH) / 2
      : config.layout === 'split-frame'
        ? h * 0.61
        : h - pad * 1.35 - blockH;

  // Kicker
  if (config.kicker.trim()) {
    ctx.fillStyle = config.accentColor || '#e5484d';
    ctx.font = `600 ${kickerSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(config.kicker.trim(), anchorX, cursorY);
    cursorY += kickerSize + headSize * 0.35;
  }

  // Headline
  ctx.fillStyle = config.textColor || '#f4f5f7';
  ctx.font = `700 ${headSize}px "Plus Jakarta Sans", sans-serif`;
  headLines.forEach((line) => {
    ctx.fillText(line, anchorX, cursorY);
    cursorY += headSize * 1.12;
  });

  cursorY += subSize * 0.55;

  // Subheadline
  ctx.fillStyle = 'rgba(244, 245, 247, 0.84)';
  ctx.font = `400 ${subSize}px "Plus Jakarta Sans", sans-serif`;
  subLines.forEach((line) => {
    ctx.fillText(line, anchorX, cursorY);
    cursorY += subSize * 1.4;
  });

  // Footer note
  if (config.footerNote.trim()) {
    ctx.fillStyle = 'rgba(244, 245, 247, 0.64)';
    ctx.font = `500 ${Math.round(kickerSize * 0.9)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.fillText(config.footerNote.trim(), pad, h - pad * 0.85);
  }

  if (config.showLogo && logoDataUrl) {
    const logoImg = getCachedImage(logoDataUrl, onAssetLoad);
    if (logoImg) {
      const lw = w * 0.14;
      const lh = lw * (logoImg.naturalHeight / logoImg.naturalWidth);
      ctx.drawImage(logoImg, w - pad - lw, pad * 0.78, lw, lh);
    }
  }
}

function wrapTextForFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  font: string,
): string[] {
  ctx.font = font;
  return wrapText(ctx, text, maxWidth);
}
