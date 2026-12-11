export interface LabColor {
  L: number;
  a: number;
  b: number;
}

export interface HsvColor {
  /** Hue in [0..360) */
  h: number;
  /** Saturation in [0..1] */
  s: number;
  /** Value in [0..1] */
  v: number;
}

export interface YCbCrColor {
  y: number;
  cb: number;
  cr: number;
}

// Precompute sRGB -> linear LUT for fast CIELAB conversion
const SRGB_TO_LINEAR = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_TO_LINEAR[i] =
    c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function labF(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

/**
 * Converts sRGB [0..255] to CIE L*a*b* (D65 illuminant).
 * +a* = red/magenta, -a* = green, +b* = yellow, -b* = blue.
 */
export function rgbToLab(r: number, g: number, b: number): LabColor {
  const rl = SRGB_TO_LINEAR[r & 0xff];
  const gl = SRGB_TO_LINEAR[g & 0xff];
  const bl = SRGB_TO_LINEAR[b & 0xff];

  const x = (0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / 0.95047;
  const y = 0.2126729 * rl + 0.7151522 * gl + 0.072175 * bl;
  const z = (0.0193339 * rl + 0.119192 * gl + 0.9503041 * bl) / 1.08883;

  const fx = labF(x);
  const fy = labF(y);
  const fz = labF(z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

export function rgbToHsv(r: number, g: number, b: number): HsvColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d > 1e-6) {
    if (max === rn) {
      h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    } else if (max === gn) {
      h = ((bn - rn) / d + 2) * 60;
    } else {
      h = ((rn - gn) / d + 4) * 60;
    }
  }

  const s = max <= 1e-6 ? 0 : d / max;
  return { h, s, v: max };
}

export function rgbToYCbCr(r: number, g: number, b: number): YCbCrColor {
  return {
    y: 0.299 * r + 0.587 * g + 0.114 * b,
    cb: 128 - 0.168736 * r - 0.331264 * g + 0.5 * b,
    cr: 128 + 0.5 * r - 0.418688 * g - 0.081312 * b,
  };
}
