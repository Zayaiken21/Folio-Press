/**
 * Automatic client-side print-quality image enhancer.
 * Every photo or illustration added anywhere in FolioPress passes through here
 * automatically (zero clicks required) to boost resolution, contrast, clarity,
 * and ink/paper crispness for 300 DPI Amazon KDP printing.
 */

export interface EnhancedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  enhanced: boolean;
  wasUpscaled: boolean;
  isLineArt: boolean;
  hasAlpha: boolean;
  cleanName: string;
}

const MAX_OUTPUT_EDGE = 2600;
const MIN_PRINT_TARGET_EDGE = 1800;
const MAX_UPSCALE_FACTOR = 2.0;

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Computes conservative pixel statistics on a downsampled pass to distinguish
 * crisp line-art / coloring pages from full-color photos/illustrations and
 * determine safe auto-levels stretch bounds without clipping moody art.
 */
function analyzePixels(data: Uint8ClampedArray): {
  hasAlpha: boolean;
  isLineArt: boolean;
  lowLum: number;
  highLum: number;
  avgSat: number;
} {
  const hist = new Uint32Array(256);
  let total = 0;
  let hasAlpha = false;
  let nearWhite = 0;
  let nearBlack = 0;
  let satSum = 0;

  const stride = Math.max(1, Math.floor(data.length / 4 / 12000)) * 4;
  for (let i = 0; i < data.length; i += stride) {
    const a = data[i + 3];
    if (a < 250) hasAlpha = true;
    if (a < 24) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = Math.min(255, Math.max(0, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)));
    hist[lum]++;
    total++;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC === 0 ? 0 : (maxC - minC) / maxC;
    satSum += sat;

    if (lum >= 225 && sat < 0.14) nearWhite++;
    else if (lum <= 48 && sat < 0.25) nearBlack++;
  }

  if (total === 0) {
    return { hasAlpha, isLineArt: false, lowLum: 0, highLum: 255, avgSat: 0 };
  }

  const avgSat = satSum / total;
  const isLineArt = avgSat < 0.12 && (nearWhite + nearBlack) / total > 0.78 && nearWhite / total > 0.45;

  // Find conservative 1.5% and 98.5% luminance percentiles
  const lowTarget = Math.floor(total * 0.015);
  const highTarget = Math.floor(total * 0.985);
  let acc = 0;
  let lowLum = 0;
  let highLum = 255;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= lowTarget) {
      lowLum = i;
      break;
    }
  }
  acc = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= highTarget) {
      highLum = i;
      break;
    }
  }

  return { hasAlpha, isLineArt, lowLum, highLum, avgSat };
}

/**
 * Applies a subtle 3×3 unsharp-style sharpening pass on RGB channels only
 * (alpha preserved) for crisp printed edges without halos.
 */
function applyUnsharpPass(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  amount: number
): void {
  if (amount <= 0.01 || width < 4 || height < 4) return;
  const src = new Uint8ClampedArray(pixels);
  const rowBytes = width * 4;

  for (let y = 1; y < height - 1; y++) {
    const rowOff = y * rowBytes;
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOff + x * 4;
      if (src[idx + 3] < 24) continue;
      for (let c = 0; c < 3; c++) {
        const center = src[idx + c];
        const avgNeighbors =
          (src[idx - 4 + c] +
            src[idx + 4 + c] +
            src[idx - rowBytes + c] +
            src[idx + rowBytes + c]) *
          0.25;
        const detail = center - avgNeighbors;
        // Soft threshold suppresses JPEG compression grain while crisping real edges
        if (Math.abs(detail) > 2.2) {
          pixels[idx + c] = clampByte(center + detail * amount);
        }
      }
    }
  }
}

/**
 * Automatically upgrades any image data URL for high-resolution KDP printing.
 * Safe and graceful: if canvas processing fails for any reason, returns the original image untouched.
 */
export async function enhanceDataUrlForPrint(
  dataUrl: string,
  cleanName = 'image',
  options?: { maxEdge?: number; targetMinEdge?: number; skipIfSvg?: boolean }
): Promise<EnhancedImageResult | null> {
  if (!dataUrl) return null;

  const isSvg = dataUrl.startsWith('data:image/svg+xml');
  if (isSvg && options?.skipIfSvg !== false) {
    const img = await loadImageElement(dataUrl);
    return {
      dataUrl,
      width: img?.naturalWidth || 1000,
      height: img?.naturalHeight || 1000,
      originalWidth: img?.naturalWidth || 1000,
      originalHeight: img?.naturalHeight || 1000,
      enhanced: false,
      wasUpscaled: false,
      isLineArt: true,
      hasAlpha: true,
      cleanName,
    };
  }

  const img = await loadImageElement(dataUrl);
  if (!img || img.naturalWidth <= 0 || img.naturalHeight <= 0) return null;

  const origW = img.naturalWidth;
  const origH = img.naturalHeight;
  const maxEdge = options?.maxEdge ?? MAX_OUTPUT_EDGE;
  const minTarget = options?.targetMinEdge ?? MIN_PRINT_TARGET_EDGE;
  const longest = Math.max(origW, origH);

  let scale = 1;
  if (longest > maxEdge) {
    scale = maxEdge / longest;
  } else if (longest < minTarget) {
    scale = Math.min(MAX_UPSCALE_FACTOR, minTarget / longest);
  }

  const targetW = Math.max(1, Math.round(origW * scale));
  const targetH = Math.max(1, Math.round(origH * scale));
  const wasUpscaled = scale > 1.04;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return {
        dataUrl,
        width: origW,
        height: origH,
        originalWidth: origW,
        originalHeight: origH,
        enhanced: false,
        wasUpscaled: false,
        isLineArt: false,
        hasAlpha: dataUrl.startsWith('data:image/png') || dataUrl.startsWith('data:image/webp'),
        cleanName,
      };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Progressive step-up for smoother upscaling (> 1.4x)
    if (scale > 1.45 && origW >= 32 && origH >= 32) {
      const midW = Math.round((origW + targetW) / 2);
      const midH = Math.round((origH + targetH) / 2);
      const midCanvas = document.createElement('canvas');
      midCanvas.width = midW;
      midCanvas.height = midH;
      const midCtx = midCanvas.getContext('2d');
      if (midCtx) {
        midCtx.imageSmoothingEnabled = true;
        midCtx.imageSmoothingQuality = 'high';
        midCtx.drawImage(img, 0, 0, midW, midH);
        ctx.drawImage(midCanvas, 0, 0, targetW, targetH);
      } else {
        ctx.drawImage(img, 0, 0, targetW, targetH);
      }
    } else {
      ctx.drawImage(img, 0, 0, targetW, targetH);
    }

    const imgData = ctx.getImageData(0, 0, targetW, targetH);
    const data = imgData.data;
    const stats = analyzePixels(data);

    // Subtle tonal & saturation lift for crisp print output (never overwrites dark art or clips whites)
    if (stats.isLineArt) {
      // Crisp coloring-page / line-art enhancement: keep pure white backgrounds snowy clean & lines jet-dark
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 24) continue;
        const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        let gain = 1;
        if (lum > 218) {
          // Gently push near-white paper grain toward crisp pure white
          const t = Math.min(1, (lum - 218) / 30);
          data[i] = clampByte(data[i] + (255 - data[i]) * t * 0.85);
          data[i + 1] = clampByte(data[i + 1] + (255 - data[i + 1]) * t * 0.85);
          data[i + 2] = clampByte(data[i + 2] + (255 - data[i + 2]) * t * 0.85);
        } else if (lum < 72) {
          gain = 0.88;
          data[i] = clampByte(data[i] * gain);
          data[i + 1] = clampByte(data[i + 1] * gain);
          data[i + 2] = clampByte(data[i + 2] * gain);
        }
      }
      applyUnsharpPass(data, targetW, targetH, wasUpscaled ? 0.42 : 0.28);
    } else {
      // Photo / illustration print enhancement: blended auto-levels + micro-contrast + gentle saturation lift
      const span = Math.max(1, stats.highLum - stats.lowLum);
      const shouldStretch = span < 238 && span > 45;
      const stretchBlend = shouldStretch ? Math.min(0.42, (240 - span) / 220) : 0;
      const satBoost = stats.avgSat > 0.08 && stats.avgSat < 0.78 ? 1.08 : 1.0;

      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 24) continue;
        let r = data[i];
        let g = data[i + 1];
        let b = data[i + 2];

        if (stretchBlend > 0.01) {
          const rs = ((r - stats.lowLum) / span) * 255;
          const gs = ((g - stats.lowLum) / span) * 255;
          const bs = ((b - stats.lowLum) / span) * 255;
          r = r * (1 - stretchBlend) + rs * stretchBlend;
          g = g * (1 - stretchBlend) + gs * stretchBlend;
          b = b * (1 - stretchBlend) + bs * stretchBlend;
        }

        // Mild print midtone clarity S-curve (blended softly at 22%)
        const nr = Math.min(1, Math.max(0, r / 255));
        const ng = Math.min(1, Math.max(0, g / 255));
        const nb = Math.min(1, Math.max(0, b / 255));
        r = r * 0.78 + (nr * nr * (3 - 2 * nr) * 255) * 0.22;
        g = g * 0.78 + (ng * ng * (3 - 2 * ng) * 255) * 0.22;
        b = b * 0.78 + (nb * nb * (3 - 2 * nb) * 255) * 0.22;

        if (satBoost !== 1) {
          const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r = gray + (r - gray) * satBoost;
          g = gray + (g - gray) * satBoost;
          b = gray + (b - gray) * satBoost;
        }

        data[i] = clampByte(r);
        data[i + 1] = clampByte(g);
        data[i + 2] = clampByte(b);
      }
      applyUnsharpPass(data, targetW, targetH, wasUpscaled ? 0.36 : 0.22);
    }

    ctx.putImageData(imgData, 0, 0);

    // Keep transparent PNGs lossless; encode opaque photos as high-quality JPEG (0.94) so PDFs & IndexedDB stay snappy
    const usePng = stats.hasAlpha || stats.isLineArt;
    const outputDataUrl = usePng
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.94);

    // Guard against unexpectedly inflating tiny images into huge base64 blobs
    const finalUrl =
      usePng && outputDataUrl.length > dataUrl.length * 4.5 && !wasUpscaled
        ? dataUrl
        : outputDataUrl;

    return {
      dataUrl: finalUrl,
      width: targetW,
      height: targetH,
      originalWidth: origW,
      originalHeight: origH,
      enhanced: true,
      wasUpscaled,
      isLineArt: stats.isLineArt,
      hasAlpha: stats.hasAlpha,
      cleanName,
    };
  } catch {
    return {
      dataUrl,
      width: origW,
      height: origH,
      originalWidth: origW,
      originalHeight: origH,
      enhanced: false,
      wasUpscaled: false,
      isLineArt: false,
      hasAlpha: false,
      cleanName,
    };
  }
}

/**
 * Reads a user-selected image File and automatically upgrades its resolution,
 * contrast, color richness, and edge crispness for print-ready KDP output.
 */
export async function enhanceImageFileForPrint(
  file: File,
  options?: { maxEdge?: number; targetMinEdge?: number }
): Promise<EnhancedImageResult | null> {
  if (!file.type.startsWith('image/')) return null;
  const rawUrl = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
  if (!rawUrl) return null;
  const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').trim();
  return enhanceDataUrlForPrint(rawUrl, cleanName, options);
}
