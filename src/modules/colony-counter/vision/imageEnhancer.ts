import type { ImageEnhancementConfig } from "../types";

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Pure pixel-buffer enhancement pipeline (testable in Node & Browser):
 * brightness, contrast, gamma, saturation, white-balance temperature,
 * specular glare compression, 47 mm grid attenuation, and 3x3 unsharp mask sharpness.
 */
export function enhanceImageDataBuffer(
  srcData: Uint8ClampedArray,
  width: number,
  height: number,
  config: ImageEnhancementConfig
): Uint8ClampedArray {
  const len = width * height * 4;
  const work = new Uint8ClampedArray(len);

  const brightOffset = (config.brightness / 100) * 85;
  const contrastFactor = Math.pow((config.contrast + 100) / 100, 1.35);
  const satFactor = 1 + config.saturation / 100;
  const gammaInv = 1 / Math.max(0.4, Math.min(2.2, config.gamma || 1));
  const tempShift = config.temperature * 0.85;
  const glareStrength = Math.max(0, Math.min(1, config.glareSuppression / 100));

  for (let i = 0; i < len; i += 4) {
    let r = srcData[i];
    let g = srcData[i + 1];
    let b = srcData[i + 2];

    // Specular glare highlight compression (preserves saturated blue/red colonies)
    if (glareStrength > 0) {
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const chroma = maxC - minC;
      if (minC > 195 && chroma < 32) {
        const pull = (minC - 195) * 0.55 * glareStrength;
        r -= pull;
        g -= pull;
        b -= pull;
      }
    }

    // White-balance temperature
    r += tempShift;
    b -= tempShift;

    // Brightness + Contrast
    r = (r + brightOffset - 128) * contrastFactor + 128;
    g = (g + brightOffset - 128) * contrastFactor + 128;
    b = (b + brightOffset - 128) * contrastFactor + 128;

    // Gamma
    if (Math.abs(gammaInv - 1) > 0.01) {
      r = Math.pow(Math.max(0, Math.min(255, r)) / 255, gammaInv) * 255;
      g = Math.pow(Math.max(0, Math.min(255, g)) / 255, gammaInv) * 255;
      b = Math.pow(Math.max(0, Math.min(255, b)) / 255, gammaInv) * 255;
    }

    // Saturation
    if (Math.abs(satFactor - 1) > 0.01) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = lum + (r - lum) * satFactor;
      g = lum + (g - lum) * satFactor;
      b = lum + (b - lum) * satFactor;
    }

    work[i] = clampByte(r);
    work[i + 1] = clampByte(g);
    work[i + 2] = clampByte(b);
    work[i + 3] = srcData[i + 3];
  }

  // Optional 47 mm nitrocellulose grid-line attenuation (reduces thin dark orthogonal lines)
  if (config.gridSuppression > 0 && width > 16 && height > 16) {
    const gStrength = Math.min(1, config.gridSuppression / 100) * 0.72;
    const copy = new Uint8ClampedArray(work);
    const radius = 3;
    for (let y = radius; y < height - radius; y++) {
      for (let x = radius; x < width - radius; x++) {
        const idx = (y * width + x) * 4;
        const r = copy[idx];
        const g = copy[idx + 1];
        const b = copy[idx + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const chroma = Math.max(r, g, b) - Math.min(r, g, b);
        if (chroma > 26 || lum > 225) continue;

        const leftIdx = (y * width + (x - radius)) * 4;
        const rightIdx = (y * width + (x + radius)) * 4;
        const topIdx = ((y - radius) * width + x) * 4;
        const botIdx = ((y + radius) * width + x) * 4;

        const hLum =
          (0.299 * copy[leftIdx] +
            0.587 * copy[leftIdx + 1] +
            0.114 * copy[leftIdx + 2] +
            0.299 * copy[rightIdx] +
            0.587 * copy[rightIdx + 1] +
            0.114 * copy[rightIdx + 2]) *
          0.5;
        const vLum =
          (0.299 * copy[topIdx] +
            0.587 * copy[topIdx + 1] +
            0.114 * copy[topIdx + 2] +
            0.299 * copy[botIdx] +
            0.587 * copy[botIdx + 1] +
            0.114 * copy[botIdx + 2]) *
          0.5;

        // Horizontal or vertical thin dark line surrounded by lighter pad on opposite axis
        const isVertLine = hLum - lum > 10 && Math.abs(vLum - lum) < 12;
        const isHorizLine = vLum - lum > 10 && Math.abs(hLum - lum) < 12;
        if (isVertLine || isHorizLine) {
          const refA = isVertLine ? leftIdx : topIdx;
          const refB = isVertLine ? rightIdx : botIdx;
          for (let c = 0; c < 3; c++) {
            const target = (copy[refA + c] + copy[refB + c]) * 0.5;
            work[idx + c] = clampByte(
              copy[idx + c] * (1 - gStrength) + target * gStrength
            );
          }
        }
      }
    }
  }

  // Unsharp mask / 3x3 sharpening convolution
  const sharpAmt = Math.max(0, config.sharpness) / 100;
  if (sharpAmt <= 0.01 || width < 3 || height < 3) {
    return work;
  }

  const out = new Uint8ClampedArray(work);
  const k = sharpAmt * 1.45;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      const top = ((y - 1) * width + x) * 4;
      const bot = ((y + 1) * width + x) * 4;
      const left = (y * width + (x - 1)) * 4;
      const right = (y * width + (x + 1)) * 4;

      for (let c = 0; c < 3; c++) {
        const blur =
          (work[idx + c] * 2 +
            work[top + c] +
            work[bot + c] +
            work[left + c] +
            work[right + c]) /
          6;
        const sharpened = work[idx + c] + (work[idx + c] - blur) * k;
        out[idx + c] = clampByte(sharpened);
      }
    }
  }

  return out;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith("data:") && !src.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo cargar la imagen."));
    img.src = src;
  });
}

export async function renderEnhancedDataUrl(
  originalDataUrl: string,
  config: ImageEnhancementConfig,
  maxDimension = 1200
): Promise<{ dataUrl: string; width: number; height: number; thumbnailDataUrl: string }> {
  const img = await loadImageElement(originalDataUrl);
  const rot = config.rotation;
  const srcW = rot === 90 || rot === 270 ? img.naturalHeight : img.naturalWidth;
  const srcH = rot === 90 || rot === 270 ? img.naturalWidth : img.naturalHeight;

  const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
  const width = Math.max(16, Math.round(srcW * scale));
  const height = Math.max(16, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Contexto 2D no disponible.");
  }

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate((rot * Math.PI) / 180);
  const drawW = rot === 90 || rot === 270 ? height : width;
  const drawH = rot === 90 || rot === 270 ? width : height;
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  const imageData = ctx.getImageData(0, 0, width, height);
  const enhancedPixels = enhanceImageDataBuffer(
    imageData.data,
    width,
    height,
    config
  );
  imageData.data.set(enhancedPixels);
  ctx.putImageData(imageData, 0, 0);

  const dataUrl = canvas.toDataURL("image/jpeg", 0.92);

  // Thumbnail for history cards
  const thumbCanvas = document.createElement("canvas");
  const thumbMax = 240;
  const tScale = Math.min(1, thumbMax / Math.max(width, height));
  thumbCanvas.width = Math.max(32, Math.round(width * tScale));
  thumbCanvas.height = Math.max(32, Math.round(height * tScale));
  const tCtx = thumbCanvas.getContext("2d");
  if (tCtx) {
    tCtx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
  }
  const thumbnailDataUrl = thumbCanvas.toDataURL("image/jpeg", 0.8);

  return { dataUrl, width, height, thumbnailDataUrl };
}
