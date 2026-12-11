import type {
  CircularROI,
  ColonyCategory,
  ColonyMarker,
  DetectionParams,
  ExclusionZone,
  MicrobiologyMethodId,
} from "../types";
import { MICROBIOLOGY_PROTOCOLS } from "../microbiology/protocols";
import { createId } from "../utils/codesAndCrypto";
import { rgbToHsv, rgbToLab, rgbToYCbCr } from "./colorSpace";

export interface ColonyDetectorBackend {
  name: string;
  detect(input: {
    rgba: Uint8ClampedArray;
    width: number;
    height: number;
    methodId: MicrobiologyMethodId;
    roi: CircularROI;
    exclusionZones: ExclusionZone[];
    params: DetectionParams;
  }): { markers: ColonyMarker[]; durationMs: number };
}

/**
 * Estimates circular plate / 47 mm membrane ROI via two-stage coarse-to-fine
 * radial rim & contrast search (works on both dark benches and white lightboxes,
 * including off-center filters).
 */
export function autoDetectCircularROI(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  plateDiameterMm: number
): CircularROI {
  const minSide = Math.min(width, height);
  const fallback: CircularROI = {
    cx: 0.5,
    cy: 0.5,
    radius: 0.41,
    rimExclusionPct: 0,
    plateDiameterMm,
  };

  if (width < 64 || height < 64) return fallback;

  const samplePixel = (
    x: number,
    y: number
  ): { lum: number; chroma: number } => {
    const ix = Math.max(0, Math.min(width - 1, Math.round(x)));
    const iy = Math.max(0, Math.min(height - 1, Math.round(y)));
    const idx = (iy * width + ix) * 4;
    const r = rgba[idx];
    const g = rgba[idx + 1];
    const b = rgba[idx + 2];
    return {
      lum: 0.299 * r + 0.587 * g + 0.114 * b,
      chroma: Math.max(r, g, b) - Math.min(r, g, b),
    };
  };

  const probe = Math.max(3, Math.round(minSide * 0.014));

  const scoreCircle = (cx: number, cy: number, r: number, angles: number): number => {
    let gradSum = 0;
    let strongAngles = 0;
    let inBounds = 0;
    let outLumSum = 0;
    let outLumSqSum = 0;
    let outChromaSum = 0;

    for (let a = 0; a < angles; a++) {
      const theta = (a * 2 * Math.PI) / angles;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const xOut = cx + (r + probe) * cos;
      const yOut = cy + (r + probe) * sin;
      const pOut = samplePixel(xOut, yOut);
      if (xOut >= 1 && xOut < width - 1 && yOut >= 1 && yOut < height - 1) {
        inBounds++;
        outLumSum += pOut.lum;
        outLumSqSum += pOut.lum * pOut.lum;
        outChromaSum += pOut.chroma;
      }
      const lumIn = samplePixel(cx + (r - probe) * cos, cy + (r - probe) * sin).lum;
      const lumMid = samplePixel(cx + r * cos, cy + r * sin).lum;
      const lumOut = pOut.lum;
      const rawEdge = Math.max(
        Math.abs(lumIn - lumOut),
        Math.abs(lumIn - lumMid) + Math.abs(lumOut - lumMid) * 0.6
      );
      // Cap single-angle gradient so a cluster of dark colonies never outscores a continuous outer rim
      gradSum += Math.min(rawEdge, 48);
      if (rawEdge >= 9) strongAngles++;
    }
    if (inBounds < angles * 0.65) return -Infinity;
    const outMean = outLumSum / inBounds;
    const outVar = Math.max(0, outLumSqSum / inBounds - outMean * outMean);
    const outStd = Math.sqrt(outVar);
    const outChroma = outChromaSum / inBounds;

    const consistency = Math.pow(0.35 + 0.65 * (strongAngles / angles), 1.35);
    const outUniformity = 1 / (1 + outStd / 26 + outChroma / 35);
    const outermostBias = 0.80 + 0.25 * Math.min(1, r / (minSide * 0.46));
    return gradSum * consistency * outUniformity * outermostBias;
  };

  let bestScore = -Infinity;
  let bestCx = width / 2;
  let bestCy = height / 2;
  let bestR = minSide * 0.41;

  // Stage 1: Coarse search across wider center & radius range
  const centerStep = Math.max(6, Math.round(minSide * 0.04));
  for (let cy = height * 0.26; cy <= height * 0.74; cy += centerStep) {
    for (let cx = width * 0.26; cx <= width * 0.74; cx += centerStep) {
      for (let rFrac = 0.22; rFrac <= 0.485; rFrac += 0.015) {
        const r = minSide * rFrac;
        const score = scoreCircle(cx, cy, r, 32);
        if (score > bestScore) {
          bestScore = score;
          bestCx = cx;
          bestCy = cy;
          bestR = r;
        }
      }
    }
  }

  // Stage 2: Fine refinement around best candidate
  if (bestScore > -Infinity) {
    const fineRange = Math.max(8, Math.round(minSide * 0.045));
    const fineStep = Math.max(2, Math.round(minSide * 0.008));
    const baseCx = bestCx;
    const baseCy = bestCy;
    const baseR = bestR;
    for (let cy = baseCy - fineRange; cy <= baseCy + fineRange; cy += fineStep) {
      for (let cx = baseCx - fineRange; cx <= baseCx + fineRange; cx += fineStep) {
        for (let r = baseR - fineRange; r <= baseR + fineRange; r += fineStep) {
          if (r < minSide * 0.2 || r > minSide * 0.492) continue;
          const score = scoreCircle(cx, cy, r, 48);
          if (score > bestScore) {
            bestScore = score;
            bestCx = cx;
            bestCy = cy;
            bestR = r;
          }
        }
      }
    }

    // Outer-wall snap refinement: scan across a narrow plastic double-wall rim band
    // and lock onto the outermost continuous wall transition bordering a uniform exterior.
    const wallStep = Math.max(1, Math.round(minSide * 0.003));
    const maxWallR = Math.min(minSide * 0.492, bestR + minSide * 0.032);
    let snappedR = bestR;
    for (let rTest = bestR + wallStep; rTest <= maxWallR; rTest += wallStep) {
      const probeAngles = 64;
      let outSum = 0;
      let outSq = 0;
      let inSum = 0;
      let midSum = 0;
      let outCnt = 0;
      let strong = 0;
      let wallInBounds = 0;
      for (let a = 0; a < probeAngles; a++) {
        const theta = (a * 2 * Math.PI) / probeAngles;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        const xOut = bestCx + (rTest + probe) * cos;
        const yOut = bestCy + (rTest + probe) * sin;
        const pOut = samplePixel(xOut, yOut);
        if (xOut >= 1 && xOut < width - 1 && yOut >= 1 && yOut < height - 1) {
          wallInBounds++;
          outSum += pOut.lum;
          outSq += pOut.lum * pOut.lum;
          outCnt++;
        }
        const lumIn = samplePixel(bestCx + (rTest - probe) * cos, bestCy + (rTest - probe) * sin).lum;
        const lumMid = samplePixel(bestCx + rTest * cos, bestCy + rTest * sin).lum;
        inSum += lumIn;
        midSum += lumMid;
        const edge = Math.max(
          Math.abs(lumIn - pOut.lum),
          Math.abs(lumIn - lumMid) + Math.abs(pOut.lum - lumMid) * 0.6
        );
        if (edge >= 9) strong++;
      }
      if (wallInBounds < probeAngles * 0.65) break;
      const meanOut = outSum / Math.max(1, outCnt);
      const stdOut = Math.sqrt(Math.max(0, outSq / Math.max(1, outCnt) - meanOut * meanOut));
      const meanIn = inSum / probeAngles;
      const meanMid = midSum / probeAngles;
      const strongFrac = strong / probeAngles;
      const isWallTransition =
        Math.abs(meanMid - meanOut) >= 6 &&
        (Math.abs(meanIn - meanOut) >= 10 || strongFrac >= 0.65);
      if (stdOut < 14 && strongFrac >= 0.60 && isWallTransition) {
        snappedR = rTest;
      }
    }
    bestR = snappedR;
  }

  // Verify the found ring actually has contrast; otherwise use centered default
  if (bestScore < 120) {
    return fallback;
  }

  return {
    cx: Number(Math.max(0.15, Math.min(0.85, bestCx / width)).toFixed(4)),
    cy: Number(Math.max(0.15, Math.min(0.85, bestCy / height)).toFixed(4)),
    radius: Number(Math.max(0.2, Math.min(0.492, bestR / minSide)).toFixed(4)),
    rimExclusionPct: 0,
    plateDiameterMm,
  };
}

/**
 * Two-pass ROI-masked flat-field background estimation on a 2x downsampled grid
 * for large buffers (>480 px), then bilinearly upsampled back to full resolution.
 */
function estimateTwoPassFlatField(
  labL: Float32Array,
  labA: Float32Array,
  labB: Float32Array,
  inRoi: Uint8Array,
  w: number,
  h: number,
  bgRadius: number
): { bgL: Float32Array; bgA: Float32Array; bgB: Float32Array } {
  const ds = Math.max(w, h) > 480 ? 2 : 1;
  if (ds === 1) {
    const bg1L = maskedBoxBlurFloat(labL, inRoi, w, h, bgRadius);
    const bg1A = maskedBoxBlurFloat(labA, inRoi, w, h, bgRadius);
    const bg1B = maskedBoxBlurFloat(labB, inRoi, w, h, bgRadius);

    const bgMask = new Uint8Array(w * h);
    for (let p = 0; p < w * h; p++) {
      if (!inRoi[p]) continue;
      const dL1 = labL[p] - bg1L[p];
      const dC1 = Math.hypot(labA[p] - bg1A[p], labB[p] - bg1B[p]);
      if (Math.abs(dL1) < 11 && dC1 < 14) {
        bgMask[p] = 1;
      }
    }

    return {
      bgL: maskedBoxBlurFloat(labL, bgMask, w, h, bgRadius, bg1L),
      bgA: maskedBoxBlurFloat(labA, bgMask, w, h, bgRadius, bg1A),
      bgB: maskedBoxBlurFloat(labB, bgMask, w, h, bgRadius, bg1B),
    };
  }

  const dw = Math.max(16, Math.floor(w / ds));
  const dh = Math.max(16, Math.floor(h / ds));
  const dLen = dw * dh;
  const dL = new Float32Array(dLen);
  const dA = new Float32Array(dLen);
  const dB = new Float32Array(dLen);
  const dInRoi = new Uint8Array(dLen);

  for (let dy = 0; dy < dh; dy++) {
    const sy0 = dy * ds;
    const sy1 = Math.min(h - 1, sy0 + ds - 1);
    for (let dx = 0; dx < dw; dx++) {
      const sx0 = dx * ds;
      const sx1 = Math.min(w - 1, sx0 + ds - 1);
      let roiCnt = 0;
      let roiL = 0;
      let roiA = 0;
      let roiB = 0;
      for (let y = sy0; y <= sy1; y++) {
        const row = y * w;
        for (let x = sx0; x <= sx1; x++) {
          const p = row + x;
          if (inRoi[p]) {
            roiL += labL[p];
            roiA += labA[p];
            roiB += labB[p];
            roiCnt++;
          }
        }
      }
      const dp = dy * dw + dx;
      if (roiCnt > 0) {
        dInRoi[dp] = 1;
        dL[dp] = roiL / roiCnt;
        dA[dp] = roiA / roiCnt;
        dB[dp] = roiB / roiCnt;
      }
    }
  }

  const dRadius = Math.max(6, Math.round(bgRadius / ds));
  const dBg1L = maskedBoxBlurFloat(dL, dInRoi, dw, dh, dRadius);
  const dBg1A = maskedBoxBlurFloat(dA, dInRoi, dw, dh, dRadius);
  const dBg1B = maskedBoxBlurFloat(dB, dInRoi, dw, dh, dRadius);

  const dBgMask = new Uint8Array(dLen);
  for (let dp = 0; dp < dLen; dp++) {
    if (!dInRoi[dp]) continue;
    const dL1 = dL[dp] - dBg1L[dp];
    const dC1 = Math.hypot(dA[dp] - dBg1A[dp], dB[dp] - dBg1B[dp]);
    if (Math.abs(dL1) < 11 && dC1 < 14) {
      dBgMask[dp] = 1;
    }
  }

  const dBgL = maskedBoxBlurFloat(dL, dBgMask, dw, dh, dRadius, dBg1L);
  const dBgA = maskedBoxBlurFloat(dA, dBgMask, dw, dh, dRadius, dBg1A);
  const dBgB = maskedBoxBlurFloat(dB, dBgMask, dw, dh, dRadius, dBg1B);

  const bgL = new Float32Array(w * h);
  const bgA = new Float32Array(w * h);
  const bgB = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    const sy = Math.max(0, Math.min(dh - 1, (y - 0.5) / ds));
    const y0 = Math.floor(sy);
    const y1 = Math.min(dh - 1, y0 + 1);
    const fy = sy - y0;
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      if (!inRoi[idx]) continue;
      const sx = Math.max(0, Math.min(dw - 1, (x - 0.5) / ds));
      const x0 = Math.floor(sx);
      const x1 = Math.min(dw - 1, x0 + 1);
      const fx = sx - x0;
      const p00 = y0 * dw + x0;
      const p10 = y0 * dw + x1;
      const p01 = y1 * dw + x0;
      const p11 = y1 * dw + x1;
      const w00 = dInRoi[p00] ? (1 - fx) * (1 - fy) : 0;
      const w10 = dInRoi[p10] ? fx * (1 - fy) : 0;
      const w01 = dInRoi[p01] ? (1 - fx) * fy : 0;
      const w11 = dInRoi[p11] ? fx * fy : 0;
      const wSum = w00 + w10 + w01 + w11;
      if (wSum > 0) {
        const inv = 1 / wSum;
        bgL[idx] = (dBgL[p00] * w00 + dBgL[p10] * w10 + dBgL[p01] * w01 + dBgL[p11] * w11) * inv;
        bgA[idx] = (dBgA[p00] * w00 + dBgA[p10] * w10 + dBgA[p01] * w01 + dBgA[p11] * w11) * inv;
        bgB[idx] = (dBgB[p00] * w00 + dBgB[p10] * w10 + dBgB[p01] * w01 + dBgB[p11] * w11) * inv;
      } else {
        bgL[idx] = labL[idx];
        bgA[idx] = labA[idx];
        bgB[idx] = labB[idx];
      }
    }
  }

  return { bgL, bgA, bgB };
}

function maskedBoxBlurFloat(
  src: Float32Array,
  mask: Uint8Array,
  w: number,
  h: number,
  radius: number,
  fallback?: Float32Array
): Float32Array {
  const tmpVal = new Float32Array(w * h);
  const tmpCnt = new Int32Array(w * h);
  const dst = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    let sum = 0;
    let cnt = 0;
    const rowOffset = y * w;
    for (let x = 0; x <= radius && x < w; x++) {
      const m = mask[rowOffset + x];
      if (m) {
        sum += src[rowOffset + x];
        cnt++;
      }
    }
    for (let x = 0; x < w; x++) {
      tmpVal[rowOffset + x] = sum;
      tmpCnt[rowOffset + x] = cnt;
      const addX = x + radius + 1;
      const remX = x - radius;
      if (addX < w && mask[rowOffset + addX]) {
        sum += src[rowOffset + addX];
        cnt++;
      }
      if (remX >= 0 && mask[rowOffset + remX]) {
        sum -= src[rowOffset + remX];
        cnt--;
      }
    }
  }

  const windowArea = (2 * radius + 1) * (2 * radius + 1);
  const minSupport = fallback ? Math.max(6, Math.round(windowArea * 0.12)) : 1;

  for (let x = 0; x < w; x++) {
    let sum = 0;
    let cnt = 0;
    for (let y = 0; y <= radius && y < h; y++) {
      const idx = y * w + x;
      sum += tmpVal[idx];
      cnt += tmpCnt[idx];
    }
    for (let y = 0; y < h; y++) {
      const idx = y * w + x;
      if (cnt >= minSupport) {
        dst[idx] = sum / cnt;
      } else {
        dst[idx] = fallback ? fallback[idx] : src[idx];
      }
      const addY = y + radius + 1;
      const remY = y - radius;
      if (addY < h) {
        const addIdx = addY * w + x;
        sum += tmpVal[addIdx];
        cnt += tmpCnt[addIdx];
      }
      if (remY >= 0) {
        const remIdx = remY * w + x;
        sum -= tmpVal[remIdx];
        cnt -= tmpCnt[remIdx];
      }
    }
  }
  return dst;
}

/**
 * Removes 1-2 px orthogonal nitrocellulose grid lines on 47 mm membrane filters
 * when gridSuppression > 0 without erasing circular colonies.
 */
function suppressThinOrthogonalLines(
  mask: Uint8Array,
  w: number,
  h: number,
  strength: number
): void {
  if (strength <= 10) return;
  const minRun = Math.max(8, Math.round(18 - (strength / 100) * 8));
  const maxThick = strength >= 60 ? 3 : 2;
  const copy = new Uint8Array(mask);

  for (let y = maxThick; y < h - maxThick; y++) {
    let x = 0;
    while (x < w) {
      if (!copy[y * w + x]) {
        x++;
        continue;
      }
      let endX = x;
      while (endX < w && copy[y * w + endX]) endX++;
      const runLen = endX - x;
      if (runLen >= minRun) {
        let thinCount = 0;
        for (let px = x; px < endX; px++) {
          let vSpan = 1;
          for (let dy = 1; dy <= maxThick; dy++) {
            if (copy[(y - dy) * w + px]) vSpan++;
            if (copy[(y + dy) * w + px]) vSpan++;
          }
          if (vSpan <= maxThick) thinCount++;
        }
        if (thinCount / runLen > 0.72) {
          for (let px = x; px < endX; px++) {
            let vSpan = 1;
            for (let dy = 1; dy <= maxThick; dy++) {
              if (copy[(y - dy) * w + px]) vSpan++;
              if (copy[(y + dy) * w + px]) vSpan++;
            }
            if (vSpan <= maxThick) mask[y * w + px] = 0;
          }
        }
      }
      x = endX;
    }
  }

  for (let x = maxThick; x < w - maxThick; x++) {
    let y = 0;
    while (y < h) {
      if (!copy[y * w + x]) {
        y++;
        continue;
      }
      let endY = y;
      while (endY < h && copy[endY * w + x]) endY++;
      const runLen = endY - y;
      if (runLen >= minRun) {
        let thinCount = 0;
        for (let py = y; py < endY; py++) {
          let hSpan = 1;
          for (let dx = 1; dx <= maxThick; dx++) {
            if (copy[py * w + (x - dx)]) hSpan++;
            if (copy[py * w + (x + dx)]) hSpan++;
          }
          if (hSpan <= maxThick) thinCount++;
        }
        if (thinCount / runLen > 0.72) {
          for (let py = y; py < endY; py++) {
            let hSpan = 1;
            for (let dx = 1; dx <= maxThick; dx++) {
              if (copy[py * w + (x - dx)]) hSpan++;
              if (copy[py * w + (x + dx)]) hSpan++;
            }
            if (hSpan <= maxThick) mask[py * w + x] = 0;
          }
        }
      }
      y = endY;
    }
  }
}

function cleanIsolatedPixels(mask: Uint8Array, w: number, h: number): void {
  const snapshot = new Uint8Array(mask);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const p = row + x;
      if (!snapshot[p]) continue;
      let neighbors = 0;
      for (let k = 0; k < 8; k++) {
        if (snapshot[(y + DY8[k]) * w + (x + DX8[k])]) neighbors++;
      }
      if (neighbors <= 1) mask[p] = 0;
    }
  }
}

/**
 * Fills tiny specular glare pinholes (1-4 px radius) inside glossy colonies
 * so Watershed treats each wet colony as a single solid disc rather than a ring.
 */
function fillSpecularPinholes(
  mask: Uint8Array,
  energy: Float32Array,
  w: number,
  h: number
): void {
  // Fast 2-pass morphological hole closing for 1-2 px pinholes, propagating
  // surrounding peak energy so specular glare dots never create crater-ring seeds.
  for (let pass = 0; pass < 2; pass++) {
    const snap = new Uint8Array(mask);
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const p = row + x;
        if (snap[p]) continue;
        let neighbors = 0;
        let maxE = 0;
        for (let k = 0; k < 8; k++) {
          const np = (y + DY8[k]) * w + (x + DX8[k]);
          if (snap[np]) {
            neighbors++;
            if (energy[np] > maxE) maxE = energy[np];
          }
        }
        if (neighbors >= 5) {
          mask[p] = 1;
          energy[p] = maxE;
        }
      }
    }
  }
  // Fill slightly larger enclosed glare spots (up to 48 px) completely surrounded by mask
  const visited = new Uint8Array(w * h);
  const queue: number[] = [];
  const comp: number[] = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const start = y * w + x;
      if (mask[start] || visited[start]) continue;
      if (
        !mask[start - 1] &&
        !mask[start + 1] &&
        !mask[start - w] &&
        !mask[start + w]
      ) {
        continue;
      }
      visited[start] = 1;
      queue.length = 0;
      comp.length = 0;
      queue.push(start);
      let qh = 0;
      let escaped = false;
      let rimMaxE = 0;
      while (qh < queue.length) {
        const p = queue[qh++];
        comp.push(p);
        if (comp.length > 48) {
          escaped = true;
          break;
        }
        const py = Math.floor(p / w);
        const px = p - py * w;
        if (px <= 1 || px >= w - 2 || py <= 1 || py >= h - 2) {
          escaped = true;
          break;
        }
        const n4 = [p - 1, p + 1, p - w, p + w];
        for (let k = 0; k < 4; k++) {
          const np = n4[k];
          if (mask[np]) {
            if (energy[np] > rimMaxE) rimMaxE = energy[np];
          } else if (!visited[np]) {
            visited[np] = 1;
            queue.push(np);
          }
        }
      }
      if (!escaped) {
        for (let i = 0; i < comp.length; i++) {
          mask[comp[i]] = 1;
          energy[comp[i]] = rimMaxE;
        }
      }
    }
  }
}

/**
 * 2-pass Chamfer Distance Transform (approximates Euclidean distance in pixels * 10).
 */
function computeDistanceTransform(
  mask: Uint8Array,
  w: number,
  h: number
): Int32Array {
  const dist = new Int32Array(w * h);
  const INF = 1_000_000;
  for (let i = 0; i < w * h; i++) {
    dist[i] = mask[i] ? INF : 0;
  }

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (dist[idx] === 0) continue;
      let d = dist[idx];
      d = Math.min(d, dist[(y - 1) * w + (x - 1)] + 14);
      d = Math.min(d, dist[(y - 1) * w + x] + 10);
      d = Math.min(d, dist[(y - 1) * w + (x + 1)] + 14);
      d = Math.min(d, dist[y * w + (x - 1)] + 10);
      dist[idx] = d;
    }
  }

  for (let y = h - 2; y >= 1; y--) {
    for (let x = w - 2; x >= 1; x--) {
      const idx = y * w + x;
      if (dist[idx] === 0) continue;
      let d = dist[idx];
      d = Math.min(d, dist[(y + 1) * w + (x + 1)] + 14);
      d = Math.min(d, dist[(y + 1) * w + x] + 10);
      d = Math.min(d, dist[(y + 1) * w + (x - 1)] + 14);
      d = Math.min(d, dist[y * w + (x + 1)] + 10);
      dist[idx] = d;
    }
  }

  return dist;
}

const DX8 = [-1, 0, 1, -1, 1, -1, 0, 1];
const DY8 = [-1, -1, -1, 0, 0, 1, 1, 1];

/**
 * Pre-Watershed connected-component filter that eliminates:
 * 1. Elongated rim/meniscus arcs hugging the 47 mm boundary (prevents Watershed
 *    from chopping a meniscus arc into multiple bead-like false positives).
 * 2. Hollow pink/red halo rings wrapping concentrically around a blue E. coli
 *    core (EPA 10029 partial-coloration rule: halo + blue core = 1 E. coli).
 */
function filterPreWatershedArtifacts(
  mask: Uint8Array,
  blueMask: Uint8Array | null,
  w: number,
  h: number,
  roiCx: number,
  roiCy: number,
  roiR: number
): void {
  const visited = new Uint8Array(w * h);
  const queue: number[] = [];
  const pixels: number[] = [];
  const pxX: number[] = [];
  const pxY: number[] = [];

  for (let start = 0; start < w * h; start++) {
    if (!mask[start] || visited[start]) continue;

    pixels.length = 0;
    pxX.length = 0;
    pxY.length = 0;
    queue.length = 0;

    visited[start] = 1;
    queue.push(start);
    let qh = 0;
    let sumX = 0;
    let sumY = 0;
    let rimPixels = 0;

    while (qh < queue.length) {
      const p = queue[qh++];
      const py = Math.floor(p / w);
      const px = p - py * w;
      pixels.push(p);
      pxX.push(px);
      pxY.push(py);
      sumX += px;
      sumY += py;
      if (roiR - Math.hypot(px - roiCx, py - roiCy) <= 3.5) {
        rimPixels++;
      }

      for (let k = 0; k < 8; k++) {
        const nx = px + DX8[k];
        const ny = py + DY8[k];
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const np = ny * w + nx;
        if (mask[np] && !visited[np]) {
          visited[np] = 1;
          queue.push(np);
        }
      }
    }

    const area = pixels.length;
    if (area < 6) continue;

    const mx = sumX / area;
    const my = sumY / area;
    let mu20 = 0;
    let mu02 = 0;
    let mu11 = 0;
    let maxDistCenter = 0;
    for (let i = 0; i < area; i++) {
      const dx = pxX[i] - mx;
      const dy = pxY[i] - my;
      mu20 += dx * dx;
      mu02 += dy * dy;
      mu11 += dx * dy;
      const dc = Math.hypot(dx, dy);
      if (dc > maxDistCenter) maxDistCenter = dc;
    }
    mu20 = mu20 / area + 1 / 12;
    mu02 = mu02 / area + 1 / 12;
    mu11 = mu11 / area;

    const trace = mu20 + mu02;
    const diff = mu20 - mu02;
    const disc = Math.sqrt(diff * diff + 4 * mu11 * mu11);
    const lambda1 = (trace + disc) * 0.5;
    const lambda2 = Math.max(1e-4, (trace - disc) * 0.5);
    const elongation = Math.sqrt(lambda1 / lambda2);

    // 1. Check rim-hugging meniscus arc
    const dxR = mx - roiCx;
    const dyR = my - roiCy;
    const radialDist = Math.hypot(dxR, dyR);
    const radialFrac = radialDist / Math.max(1, roiR);
    const rimTouchFrac = rimPixels / area;

    let shouldErase = false;
    if (radialFrac > 0.88 || rimTouchFrac > 0.18) {
      const theta1 = 0.5 * Math.atan2(2 * mu11, diff);
      const tx = -dyR / Math.max(1, radialDist);
      const ty = dxR / Math.max(1, radialDist);
      const tangentialCos = Math.abs(
        Math.cos(theta1) * tx + Math.sin(theta1) * ty
      );
      if (
        (elongation > 2.55 && tangentialCos > 0.65) ||
        (rimTouchFrac > 0.42 && elongation > 1.85)
      ) {
        shouldErase = true;
      }
    }

    // 2. Check concentric hollow pink halo around a blue E. coli core
    if (!shouldErase && blueMask) {
      const cxInt = Math.max(0, Math.min(w - 1, Math.round(mx)));
      const cyInt = Math.max(0, Math.min(h - 1, Math.round(my)));
      const centerPixel = cyInt * w + cxInt;
      const diskArea = Math.PI * Math.max(4, maxDistCenter * maxDistCenter);
      const fillRatio = area / diskArea;
      if (blueMask[centerPixel] === 1 && fillRatio < 0.72) {
        shouldErase = true;
      }
    }

    if (shouldErase) {
      for (let i = 0; i < area; i++) {
        mask[pixels[i]] = 0;
      }
    }
  }
}

interface ExtractedCandidate {
  category: ColonyCategory;
  x: number;
  y: number;
  radiusNorm: number;
  diameterMm: number;
  circularity: number;
  confidence: number;
}

function segmentClassMask(
  mask: Uint8Array,
  energy: Float32Array,
  w: number,
  h: number,
  splitTouching: boolean,
  minRadiusPx: number
): Int32Array {
  const labels = new Int32Array(w * h);
  let nextLabel = 0;

  if (splitTouching) {
    const dist10 = computeDistanceTransform(mask, w, h);
    const smoothRadius = Math.max(1, Math.min(2, Math.round(minRadiusPx * 0.45)));
    const smoothEnergy = maskedBoxBlurFloat(energy, mask, w, h, smoothRadius);
    const score = new Int32Array(w * h);
    let maxDist = 0;

    for (let i = 0; i < w * h; i++) {
      if (!mask[i]) continue;
      if (dist10[i] > maxDist) maxDist = dist10[i];
      score[i] = dist10[i] + Math.min(130, Math.round(smoothEnergy[i] * 1.15));
    }

    const peakMinDist10 = Math.max(14, Math.round(minRadiusPx * 7.5));
    const nmsRadius = Math.max(2, Math.round(minRadiusPx * 1.1));
    const seeds: Array<{ p: number; x: number; y: number; s: number; d: number }> = [];

    for (let y = nmsRadius; y < h - nmsRadius; y++) {
      for (let x = nmsRadius; x < w - nmsRadius; x++) {
        const p = y * w + x;
        const d = dist10[p];
        if (d < peakMinDist10) continue;
        const sc = score[p];
        let isMax = true;
        for (let dy = -nmsRadius; dy <= nmsRadius && isMax; dy++) {
          for (let dx = -nmsRadius; dx <= nmsRadius; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nSc = score[(y + dy) * w + (x + dx)];
            if (
              nSc > sc ||
              (nSc === sc && (dy < 0 || (dy === 0 && dx < 0)))
            ) {
              isMax = false;
              break;
            }
          }
        }
        if (isMax) {
          seeds.push({ p, x, y, s: sc, d });
        }
      }
    }

    seeds.sort((a, b) => b.s - a.s);
    const acceptedSeeds: typeof seeds = [];
    const minPeakSpacing2 = Math.pow(Math.max(3.5, minRadiusPx * 1.5), 2);
    for (const cand of seeds) {
      let tooClose = false;
      for (const acc of acceptedSeeds) {
        const dx = cand.x - acc.x;
        const dy = cand.y - acc.y;
        if (dx * dx + dy * dy < minPeakSpacing2) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        acceptedSeeds.push(cand);
        nextLabel++;
        labels[cand.p] = nextLabel;
      }
    }

    const buckets: number[][] = Array.from({ length: maxDist + 1 }, () => []);
    for (const s of acceptedSeeds) {
      buckets[s.d].push(s.p);
    }

    for (let dv = maxDist; dv >= 1; dv--) {
      const q = buckets[dv];
      let head = 0;
      while (head < q.length) {
        const p = q[head++];
        const lbl = labels[p];
        const py = Math.floor(p / w);
        const px = p - py * w;
        for (let k = 0; k < 8; k++) {
          const nx = px + DX8[k];
          const ny = py + DY8[k];
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const np = ny * w + nx;
          if (!mask[np] || labels[np] !== 0) continue;
          labels[np] = lbl;
          buckets[dist10[np]].push(np);
        }
      }
    }
  }

  // Standard BFS for unseeded smaller components or when splitTouching is false
  const queue: number[] = [];
  for (let p = 0; p < w * h; p++) {
    if (!mask[p] || labels[p] !== 0) continue;
    nextLabel++;
    labels[p] = nextLabel;
    queue.length = 0;
    queue.push(p);
    let qh = 0;
    while (qh < queue.length) {
      const cur = queue[qh++];
      const cy = Math.floor(cur / w);
      const cx = cur - cy * w;
      for (let k = 0; k < 8; k++) {
        const nx = cx + DX8[k];
        const ny = cy + DY8[k];
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const np = ny * w + nx;
        if (mask[np] && labels[np] === 0) {
          labels[np] = nextLabel;
          queue.push(np);
        }
      }
    }
  }

  return labels;
}

export class ClassicalCVColonyDetector implements ColonyDetectorBackend {
  name = "epa-precision-cielab-watershed-v2";

  detect(input: {
    rgba: Uint8ClampedArray;
    width: number;
    height: number;
    methodId: MicrobiologyMethodId;
    roi: CircularROI;
    exclusionZones: ExclusionZone[];
    params: DetectionParams;
  }): { markers: ColonyMarker[]; durationMs: number } {
    const t0 =
      typeof performance !== "undefined" ? performance.now() : Date.now();
    const { rgba, width, height, methodId, roi, exclusionZones, params } = input;
    const protocol = MICROBIOLOGY_PROTOCOLS[methodId];

    // High-resolution internal work buffer (up to 960 px) with area averaging
    const scale = Math.min(1, 960 / Math.max(width, height));
    const w = Math.max(32, Math.round(width * scale));
    const h = Math.max(32, Math.round(height * scale));
    const minSide = Math.min(w, h);

    const buf = new Uint8ClampedArray(w * h * 4);
    if (scale === 1) {
      buf.set(rgba);
    } else {
      for (let y = 0; y < h; y++) {
        const sy0 = Math.min(height - 1, Math.floor(y / scale));
        const sy1 = Math.min(height - 1, Math.max(sy0, Math.floor((y + 1) / scale) - 1));
        for (let x = 0; x < w; x++) {
          const sx0 = Math.min(width - 1, Math.floor(x / scale));
          const sx1 = Math.min(width - 1, Math.max(sx0, Math.floor((x + 1) / scale) - 1));
          let rSum = 0;
          let gSum = 0;
          let bSum = 0;
          let cnt = 0;
          for (let sy = sy0; sy <= sy1; sy++) {
            const sRow = sy * width;
            for (let sx = sx0; sx <= sx1; sx++) {
              const sIdx = (sRow + sx) * 4;
              rSum += rgba[sIdx];
              gSum += rgba[sIdx + 1];
              bSum += rgba[sIdx + 2];
              cnt++;
            }
          }
          const dIdx = (y * w + x) * 4;
          buf[dIdx] = Math.round(rSum / cnt);
          buf[dIdx + 1] = Math.round(gSum / cnt);
          buf[dIdx + 2] = Math.round(bSum / cnt);
          buf[dIdx + 3] = 255;
        }
      }
    }

    const roiCx = roi.cx * w;
    const roiCy = roi.cy * h;
    const effScale = Math.sqrt(
      Math.max(0.1, 1 - Math.min(0.45, Math.max(0, roi.rimExclusionPct / 100)))
    );
    const roiR = roi.radius * minSide * effScale;
    const roiR2 = roiR * roiR;
    const pxPerMm = (roi.radius * 2 * minSide) / Math.max(10, roi.plateDiameterMm);

    const exclCircles = exclusionZones.map((ez) => ({
      cx: ez.cx * w,
      cy: ez.cy * h,
      r2: Math.pow(ez.radius * minSide, 2),
    }));

    const labL = new Float32Array(w * h);
    const labA = new Float32Array(w * h);
    const labB = new Float32Array(w * h);
    const hsvH = new Float32Array(w * h);
    const hsvS = new Float32Array(w * h);
    const ycbcrCr = new Float32Array(w * h);
    const rgbArr = new Uint8Array(w * h * 3);
    const inRoi = new Uint8Array(w * h);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const idx = p * 4;
        const r = buf[idx];
        const g = buf[idx + 1];
        const b = buf[idx + 2];

        const dx = x - roiCx;
        const dy = y - roiCy;
        let inside = dx * dx + dy * dy <= roiR2;
        if (inside && exclCircles.length) {
          for (const ec of exclCircles) {
            const edx = x - ec.cx;
            const edy = y - ec.cy;
            if (edx * edx + edy * edy <= ec.r2) {
              inside = false;
              break;
            }
          }
        }
        inRoi[p] = inside ? 1 : 0;
        if (!inside) continue;

        const lab = rgbToLab(r, g, b);
        const hsv = rgbToHsv(r, g, b);
        const ycc = rgbToYCbCr(r, g, b);

        labL[p] = lab.L;
        labA[p] = lab.a;
        labB[p] = lab.b;
        hsvH[p] = hsv.h;
        hsvS[p] = hsv.s;
        ycbcrCr[p] = ycc.cr;
        rgbArr[p * 3] = r;
        rgbArr[p * 3 + 1] = g;
        rgbArr[p * 3 + 2] = b;
      }
    }

    // Two-pass ROI-masked flat-field background estimation (excludes dense clusters from background)
    const bgRadius = Math.max(
      14,
      Math.min(44, Math.round(params.maxDiameterMm * pxPerMm * 1.45))
    );
    const { bgL, bgA, bgB } = estimateTwoPassFlatField(
      labL,
      labA,
      labB,
      inRoi,
      w,
      h,
      bgRadius
    );

    // Sensitivity maps [15..95] -> adaptive background-relative thresholds
    const sensNorm = (params.sensitivity - 50) / 45;
    const blueThresh = Math.max(5.5, 14.5 - sensNorm * 6.5);
    const redThresh = Math.max(5.5, 13.5 - sensNorm * 6.0);
    const deltaThresh = Math.max(7, 17 - sensNorm * 7.5);
    const blueDarkDrop = Math.max(4.5, 10.5 - sensNorm * 4.0);
    const redDarkDrop = Math.max(3.5, 7.5 - sensNorm * 2.5);

    const blueMask = new Uint8Array(w * h);
    const redMask = new Uint8Array(w * h);
    const neutralMask = new Uint8Array(w * h);
    const blueEnergy = new Float32Array(w * h);
    const redEnergy = new Float32Array(w * h);
    const neutralEnergy = new Float32Array(w * h);

    for (let p = 0; p < w * h; p++) {
      if (!inRoi[p]) continue;

      const dL = labL[p] - bgL[p];
      const dA = labA[p] - bgA[p];
      const dB = labB[p] - bgB[p];
      const absA = labA[p];
      const absB = labB[p];
      const hDeg = hsvH[p];
      const sVal = hsvS[p];
      const crVal = ycbcrCr[p];
      const rCh = rgbArr[p * 3];
      const bCh = rgbArr[p * 3 + 2];
      const bgTintedBlue = bgB[p] < -6;

      // Ignore bright specular highlights
      if (labL[p] > 93 && sVal < 0.08 && dL > 10) continue;

      if (methodId === "m-coliblue24") {
        // Require true background-relative darkening + blue shift so cyan/blue-tinted
        // membranes (bgB < -6) and cyan grid lines never fire on empty membrane pixels.
        const minBlueDark = bgTintedBlue ? blueDarkDrop + 24 : blueDarkDrop;
        const isBlue =
          dL < -minBlueDark &&
          (dB < -blueThresh * 0.72 ||
            (bgTintedBlue && dL < -(minBlueDark + 8) && absB < -blueThresh)) &&
          sVal > 0.14 &&
          hDeg >= 182 &&
          hDeg <= 278 &&
          (bgTintedBlue
            ? bCh >= rCh + 10
            : bCh >= rCh - 10 || -dB >= dA * 0.8);

        const isRed =
          !isBlue &&
          dL < -redDarkDrop &&
          dA > redThresh * 0.80 &&
          absA > 6 &&
          crVal > 130.5 &&
          sVal > 0.115 &&
          (hDeg >= 292 || hDeg <= 35);

        if (isBlue) {
          blueMask[p] = 1;
          blueEnergy[p] =
            Math.max(-dB, -absB * 0.6) + Math.max(0, -dL) * 0.95 + sVal * 20;
        } else if (isRed) {
          redMask[p] = 1;
          redEnergy[p] =
            Math.max(dA, absA) + Math.max(0, -dL) * 0.90 + sVal * 20;
        } else {
          const deltaE = Math.sqrt(dL * dL + dA * dA + dB * dB);
          const minNeutralDark = bgTintedBlue ? 28 : 9.5;
          if (deltaE > deltaThresh * 1.55 && dL < -minNeutralDark) {
            neutralMask[p] = 1;
            neutralEnergy[p] = deltaE + Math.max(0, -dL) * 0.35;
          }
        }
      } else {
        const minBlueDark = bgTintedBlue ? blueDarkDrop + 24 : blueDarkDrop;
        const isBlue =
          dL < -minBlueDark &&
          (dB < -blueThresh * 0.72 ||
            (bgTintedBlue && dL < -(minBlueDark + 8) && absB < -blueThresh)) &&
          sVal > 0.14 &&
          hDeg >= 180 &&
          hDeg <= 282 &&
          (bgTintedBlue
            ? bCh >= rCh + 10
            : bCh >= rCh - 8 || -dB >= dA * 0.75);

        if (isBlue) {
          blueMask[p] = 1;
          blueEnergy[p] =
            Math.max(-dB, -absB * 0.6) + Math.max(0, -dL) * 0.95 + sVal * 20;
        } else {
          const deltaE = Math.sqrt(dL * dL + dA * dA + dB * dB);
          const minNeutralDark = bgTintedBlue ? 28 : 9.5;
          if (deltaE > deltaThresh * 1.55 && dL < -minNeutralDark) {
            neutralMask[p] = 1;
            neutralEnergy[p] = deltaE + Math.max(0, -dL) * 0.35;
          }
        }
      }
    }

    const masksToProcess: Array<{
      category: ColonyCategory;
      mask: Uint8Array;
      energy: Float32Array;
    }> =
      methodId === "m-coliblue24"
        ? [
            { category: "ecoli", mask: blueMask, energy: blueEnergy },
            { category: "coliform_red", mask: redMask, energy: redEnergy },
            { category: "non_coliform", mask: neutralMask, energy: neutralEnergy },
          ]
        : [
            { category: "fecal_blue", mask: blueMask, energy: blueEnergy },
            { category: "non_coliform", mask: neutralMask, energy: neutralEnergy },
          ];

    const minAreaPx = Math.max(
      4,
      Math.PI * Math.pow((params.minDiameterMm * pxPerMm) / 2, 2)
    );
    const maxAreaPx = Math.PI * Math.pow((params.maxDiameterMm * pxPerMm) / 2, 2);
    const minRadiusPx = Math.max(1.5, (params.minDiameterMm * pxPerMm) / 2);
    const minRadiusNorm = (params.minDiameterMm * pxPerMm) / 2 / minSide;

    const candidates: ExtractedCandidate[] = [];

    for (const layer of masksToProcess) {
      if (protocol.hasGrid47mm && params.gridSuppression > 0) {
        suppressThinOrthogonalLines(layer.mask, w, h, params.gridSuppression);
      }
      cleanIsolatedPixels(layer.mask, w, h);
      fillSpecularPinholes(layer.mask, layer.energy, w, h);
      filterPreWatershedArtifacts(
        layer.mask,
        layer.category === "coliform_red" ? blueMask : null,
        w,
        h,
        roiCx,
        roiCy,
        roiR
      );

      const labels = segmentClassMask(
        layer.mask,
        layer.energy,
        w,
        h,
        params.splitTouching,
        minRadiusPx
      );

      interface LayerComp {
        area: number;
        sumX: number;
        sumY: number;
        wSum: number;
        wSumX: number;
        wSumY: number;
        perimeter: number;
        rimPixels: number;
        chromSum: number;
        pixelsX: number[];
        pixelsY: number[];
      }

      const comps = new Map<number, LayerComp>();

      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
          const p = row + x;
          const lbl = labels[p];
          if (lbl === 0) continue;

          let comp = comps.get(lbl);
          if (!comp) {
            comp = {
              area: 0,
              sumX: 0,
              sumY: 0,
              wSum: 0,
              wSumX: 0,
              wSumY: 0,
              perimeter: 0,
              rimPixels: 0,
              chromSum: 0,
              pixelsX: [],
              pixelsY: [],
            };
            comps.set(lbl, comp);
          }

          const wt = 1 + Math.max(0, layer.energy[p]) * 0.15;
          comp.area++;
          comp.sumX += x;
          comp.sumY += y;
          comp.wSum += wt;
          comp.wSumX += x * wt;
          comp.wSumY += y * wt;
          comp.pixelsX.push(x);
          comp.pixelsY.push(y);

          const isEdge =
            x === 0 ||
            x === w - 1 ||
            y === 0 ||
            y === h - 1 ||
            labels[p - 1] !== lbl ||
            labels[p + 1] !== lbl ||
            labels[p - w] !== lbl ||
            labels[p + w] !== lbl;
          if (isEdge) comp.perimeter++;

          if (roiR - Math.hypot(x - roiCx, y - roiCy) <= 3.0) {
            comp.rimPixels++;
          }

          comp.chromSum += Math.hypot(labA[p] - bgA[p], labB[p] - bgB[p]);
        }
      }

      for (const comp of comps.values()) {
        const area = comp.area;
        if (area < minAreaPx || area > maxAreaPx) continue;

        const perim = Math.max(4, comp.perimeter);
        const circularity = Math.min(1, (4 * Math.PI * area) / (perim * perim));
        if (circularity < params.minCircularity) continue;

        const eqDiameterPx = 2 * Math.sqrt(area / Math.PI);
        const diameterMm = Number((eqDiameterPx / pxPerMm).toFixed(2));
        if (
          diameterMm < params.minDiameterMm ||
          diameterMm > params.maxDiameterMm
        ) {
          continue;
        }

        // Rotation-invariant PCA elongation from second-order central moments
        const mx = comp.sumX / area;
        const my = comp.sumY / area;
        let mu20 = 0;
        let mu02 = 0;
        let mu11 = 0;
        for (let i = 0; i < area; i++) {
          const dx = comp.pixelsX[i] - mx;
          const dy = comp.pixelsY[i] - my;
          mu20 += dx * dx;
          mu02 += dy * dy;
          mu11 += dx * dy;
        }
        mu20 = mu20 / area + 1 / 12;
        mu02 = mu02 / area + 1 / 12;
        mu11 = mu11 / area;

        const trace = mu20 + mu02;
        const diff = mu20 - mu02;
        const disc = Math.sqrt(diff * diff + 4 * mu11 * mu11);
        const lambda1 = (trace + disc) * 0.5;
        const lambda2 = Math.max(1e-4, (trace - disc) * 0.5);
        const elongation = Math.sqrt(lambda1 / lambda2);
        if (elongation > 2.45) continue;

        // Core-weighted centroid snaps marker cleanly to colony nucleus
        const wCx = comp.wSum > 0 ? comp.wSumX / comp.wSum : mx;
        const wCy = comp.wSum > 0 ? comp.wSumY / comp.wSum : my;

        // Rim-meniscus artifact filter
        const dxCenter = wCx - roiCx;
        const dyCenter = wCy - roiCy;
        const radialDist = Math.hypot(dxCenter, dyCenter);
        const radialFrac = radialDist / Math.max(1, roiR);
        const rimTouchFrac = comp.rimPixels / area;

        if (radialFrac > 0.90 || rimTouchFrac > 0.18) {
          const theta1 = 0.5 * Math.atan2(2 * mu11, diff);
          const tx = -dyCenter / Math.max(1, radialDist);
          const ty = dxCenter / Math.max(1, radialDist);
          const tangentialCos = Math.abs(
            Math.cos(theta1) * tx + Math.sin(theta1) * ty
          );
          if (
            (elongation > 1.75 && tangentialCos > 0.70) ||
            (rimTouchFrac > 0.30 && circularity < 0.55)
          ) {
            continue;
          }
        }

        // Non-coliforms require stricter interior roundness
        if (
          layer.category === "non_coliform" &&
          (circularity < Math.max(params.minCircularity, 0.5) ||
            elongation > 1.85 ||
            radialFrac > 0.92)
        ) {
          continue;
        }

        const cxNorm = wCx / w;
        const cyNorm = wCy / h;
        const radiusNorm = eqDiameterPx / 2 / minSide;
        const avgChrom = comp.chromSum / area;
        const confidence = Math.round(
          Math.min(
            99,
            Math.max(48, 52 + circularity * 26 + Math.min(22, avgChrom * 0.55))
          )
        );

        candidates.push({
          category: layer.category,
          x: Number(cxNorm.toFixed(5)),
          y: Number(cyNorm.toFixed(5)),
          radiusNorm: Number(radiusNorm.toFixed(5)),
          diameterMm,
          circularity: Number(circularity.toFixed(2)),
          confidence,
        });
      }
    }

    // Class-priority NMS & EPA 10029 concentric partial-coloration reconciliation
    const classPriority: Record<ColonyCategory, number> = {
      ecoli: 3,
      fecal_blue: 3,
      coliform_red: 2,
      non_coliform: 1,
    };

    candidates.sort((a, b) => {
      const pDiff = classPriority[b.category] - classPriority[a.category];
      if (pDiff !== 0) return pDiff;
      return (
        b.confidence * Math.max(0.5, b.diameterMm) -
        a.confidence * Math.max(0.5, a.diameterMm)
      );
    });

    const accepted: ExtractedCandidate[] = [];
    for (const cand of candidates) {
      let suppressed = false;
      for (const acc of accepted) {
        const distNorm =
          Math.hypot((cand.x - acc.x) * w, (cand.y - acc.y) * h) / minSide;

        if (cand.category === acc.category) {
          const sameRadiusFactor = params.splitTouching ? 0.58 : 0.62;
          const sameThresh = Math.max(
            minRadiusNorm * 1.15,
            sameRadiusFactor * (cand.radiusNorm + acc.radiusNorm)
          );
          const isWatershedSliver =
            cand.radiusNorm < 0.48 * acc.radiusNorm &&
            distNorm < 1.05 * acc.radiusNorm;
          if (distNorm < sameThresh || isWatershedSliver) {
            suppressed = true;
            break;
          }
        } else if (
          cand.category === "coliform_red" &&
          acc.category === "ecoli"
        ) {
          // Concentric or partial-coloration pink crescent around blue core counts solely as E. coli (EPA 10029);
          // adjacent distinct red colony separated by a lighter membrane saddle is preserved.
          if (distNorm < 0.65 * Math.max(cand.radiusNorm, acc.radiusNorm)) {
            suppressed = true;
            break;
          }
          if (
            distNorm < 1.42 * acc.radiusNorm &&
            distNorm < 0.95 * (cand.radiusNorm + acc.radiusNorm)
          ) {
            const cx0 = acc.x * w;
            const cy0 = acc.y * h;
            const cx1 = cand.x * w;
            const cy1 = cand.y * h;
            let redCoreL = 100;
            const rcx = Math.round(cx1);
            const rcy = Math.round(cy1);
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                const nx = Math.max(0, Math.min(w - 1, rcx + dx));
                const ny = Math.max(0, Math.min(h - 1, rcy + dy));
                const lVal = labL[ny * w + nx];
                if (lVal < redCoreL) redCoreL = lVal;
              }
            }
            let maxMidL = 0;
            let minMidSat = 1;
            const steps = 10;
            for (let s = 1; s < steps; s++) {
              const t = s / steps;
              const sx = Math.max(
                0,
                Math.min(w - 1, Math.round(cx0 + (cx1 - cx0) * t))
              );
              const sy = Math.max(
                0,
                Math.min(h - 1, Math.round(cy0 + (cy1 - cy0) * t))
              );
              const idx = sy * w + sx;
              if (labL[idx] > maxMidL) maxMidL = labL[idx];
              if (hsvS[idx] < minMidSat) minMidSat = hsvS[idx];
            }
            if (
              (minMidSat >= 0.38 && maxMidL < 55) ||
              (maxMidL < redCoreL + 10 && minMidSat >= 0.34)
            ) {
              suppressed = true;
              break;
            }
          }
        } else if (cand.category === "non_coliform") {
          if (distNorm < 1.15 * (cand.radiusNorm + acc.radiusNorm)) {
            suppressed = true;
            break;
          }
        }
      }
      if (!suppressed) {
        accepted.push(cand);
      }
    }

    const nowIso = new Date().toISOString();
    const markers: ColonyMarker[] = accepted.map((c) => ({
      id: createId("col"),
      x: c.x,
      y: c.y,
      radiusNorm: c.radiusNorm,
      diameterMm: c.diameterMm,
      circularity: c.circularity,
      category: c.category,
      confidence: c.confidence,
      source: "auto",
      createdAt: nowIso,
    }));

    const t1 =
      typeof performance !== "undefined" ? performance.now() : Date.now();
    return {
      markers,
      durationMs: Math.max(1, Math.round(t1 - t0)),
    };
  }
}

export const defaultColonyDetector: ColonyDetectorBackend =
  new ClassicalCVColonyDetector();
