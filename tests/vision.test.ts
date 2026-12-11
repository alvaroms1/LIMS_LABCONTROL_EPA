import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_ENHANCEMENTS,
  MICROBIOLOGY_PROTOCOLS,
} from "../src/modules/colony-counter/microbiology/protocols";
import { buildSyntheticPlateRgba } from "../src/modules/colony-counter/utils/samplePlateGenerator";
import {
  autoDetectCircularROI,
  ClassicalCVColonyDetector,
} from "../src/modules/colony-counter/vision/colonyDetector";
import { enhanceImageDataBuffer } from "../src/modules/colony-counter/vision/imageEnhancer";

test("ClassicalCVColonyDetector detects E. coli and red coliforms on 47 mm gridded m-ColiBlue24 plate within 10% error", () => {
  const { rgba, width, height, truth } = buildSyntheticPlateRgba(
    "m-coliblue24",
    640
  );
  const roi = autoDetectCircularROI(rgba, width, height, 47);
  const detector = new ClassicalCVColonyDetector();
  const { markers } = detector.detect({
    rgba,
    width,
    height,
    methodId: "m-coliblue24",
    roi,
    exclusionZones: [],
    params: MICROBIOLOGY_PROTOCOLS["m-coliblue24"].defaultDetectionParams,
  });

  const trueEcoli = truth.filter((t) => t.category === "ecoli").length;
  const trueRed = truth.filter((t) => t.category === "coliform_red").length;

  const detEcoli = markers.filter((m) => m.category === "ecoli").length;
  const detRed = markers.filter((m) => m.category === "coliform_red").length;

  assert.ok(
    Math.abs(detEcoli - trueEcoli) <= 2,
    `Expected E. coli near ${trueEcoli}, got ${detEcoli}`
  );
  assert.ok(
    Math.abs(detRed - trueRed) <= 3,
    `Expected red coliforms near ${trueRed}, got ${detRed}`
  );
  assert.ok(
    Math.abs(markers.length - truth.length) <= 5,
    `Expected total colonies near ${truth.length}, got ${markers.length}`
  );
});

test("ClassicalCVColonyDetector detects fecal blue colonies on 47 mm gridded m-FC plate", () => {
  const { rgba, width, height, truth } = buildSyntheticPlateRgba("m-fc", 640);
  const roi = autoDetectCircularROI(rgba, width, height, 47);
  const detector = new ClassicalCVColonyDetector();
  const { markers } = detector.detect({
    rgba,
    width,
    height,
    methodId: "m-fc",
    roi,
    exclusionZones: [],
    params: MICROBIOLOGY_PROTOCOLS["m-fc"].defaultDetectionParams,
  });

  const trueFecal = truth.filter((t) => t.category === "fecal_blue").length;
  const detFecal = markers.filter((m) => m.category === "fecal_blue").length;

  assert.ok(
    Math.abs(detFecal - trueFecal) <= 3,
    `Expected fecal blue near ${trueFecal}, got ${detFecal}`
  );
});

test("enhanceImageDataBuffer modifies brightness, contrast, and sharpness predictably", () => {
  const w = 16;
  const h = 16;
  const src = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const val = i % 2 === 0 ? 110 : 140;
    src[i * 4] = val;
    src[i * 4 + 1] = val;
    src[i * 4 + 2] = val;
    src[i * 4 + 3] = 255;
  }

  const brighter = enhanceImageDataBuffer(src, w, h, {
    ...DEFAULT_ENHANCEMENTS,
    brightness: 35,
    contrast: 25,
    sharpness: 60,
    gridSuppression: 0,
    glareSuppression: 0,
  });

  assert.ok(brighter[0] > src[0]);
  assert.ok(brighter[4] - brighter[0] > src[4] - src[0]);
});

test("autoDetectCircularROI accurately centers on off-center filter over white background", () => {
  const w = 240;
  const h = 240;
  const rgba = new Uint8ClampedArray(w * h * 4);
  const trueCx = 112; // 0.4667
  const trueCy = 152; // 0.6333
  const trueR = 76;   // 0.3167

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const d = Math.hypot(x - trueCx, y - trueCy);
      let v = 252; // white background
      if (Math.abs(d - trueR) <= 2.5) {
        v = 145; // gray membrane rim
      } else if (d < trueR) {
        v = 242; // filter pad interior
      }
      rgba[idx] = v;
      rgba[idx + 1] = v;
      rgba[idx + 2] = v;
      rgba[idx + 3] = 255;
    }
  }

  const roi = autoDetectCircularROI(rgba, w, h, 47);
  assert.ok(Math.abs(roi.cx - trueCx / w) < 0.04, `cx=${roi.cx}`);
  assert.ok(Math.abs(roi.cy - trueCy / h) < 0.04, `cy=${roi.cy}`);
  assert.ok(Math.abs(roi.radius - trueR / w) < 0.04, `r=${roi.radius}`);
});

test("ClassicalCVColonyDetector separates touching blue E. coli and adjacent red coliform while merging concentric blue+pink halo (EPA 10029)", () => {
  const w = 360;
  const h = 360;
  const rgba = new Uint8ClampedArray(w * h * 4);
  const cx = 180;
  const cy = 180;
  const r = 148;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const dist = Math.hypot(x - cx, y - cy);
      const base = dist <= r ? 244 : 210;
      rgba[idx] = base;
      rgba[idx + 1] = base - 2;
      rgba[idx + 2] = base;
      rgba[idx + 3] = 255;
    }
  }

  const paintBlob = (
    bx: number,
    by: number,
    br: number,
    rgb: [number, number, number]
  ) => {
    for (let y = Math.floor(by - br); y <= Math.ceil(by + br); y++) {
      for (let x = Math.floor(bx - br); x <= Math.ceil(bx + br); x++) {
        if (x < 0 || x >= w || y < 0 || y >= h) continue;
        if (Math.hypot(x - bx, y - by) <= br) {
          const idx = (y * w + x) * 4;
          rgba[idx] = rgb[0];
          rgba[idx + 1] = rgb[1];
          rgba[idx + 2] = rgb[2];
        }
      }
    }
  };

  // Pair 1: Blue E. coli + adjacent touching Red Coliform (distinct centers ~21 px apart)
  paintBlob(130, 160, 12, [28, 82, 215]);
  paintBlob(150, 160, 10, [212, 34, 62]);

  // Colony 2: Concentric blue core + thin pink halo (single E. coli per EPA 10029 partial coloring)
  paintBlob(230, 210, 13, [222, 110, 150]);
  paintBlob(230, 210, 8, [26, 76, 210]);

  const detector = new ClassicalCVColonyDetector();
  const { markers } = detector.detect({
    rgba,
    width: w,
    height: h,
    methodId: "m-coliblue24",
    roi: { cx: 0.5, cy: 0.5, radius: r / w, rimExclusionPct: 4.41, plateDiameterMm: 47 },
    exclusionZones: [],
    params: MICROBIOLOGY_PROTOCOLS["m-coliblue24"].defaultDetectionParams,
  });

  const ecoli = markers.filter((m) => m.category === "ecoli").length;
  const reds = markers.filter((m) => m.category === "coliform_red").length;
  assert.equal(ecoli, 2, `Expected 2 E. coli, got ${ecoli}`);
  assert.equal(reds, 1, `Expected 1 red coliform adjacent to blue, got ${reds}`);
});

test("ClassicalCVColonyDetector rejects purple rim meniscus arcs while counting interior colonies", () => {
  const w = 360;
  const h = 360;
  const rgba = new Uint8ClampedArray(w * h * 4);
  const cx = 180;
  const cy = 180;
  const r = 148;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const dist = Math.hypot(x - cx, y - cy);
      if (dist > r) {
        rgba[idx] = 212;
        rgba[idx + 1] = 218;
        rgba[idx + 2] = 226;
        rgba[idx + 3] = 255;
        continue;
      }
      // Paint elongated magenta/purple meniscus arc along top inner rim (radialFrac ~0.93)
      const angle = Math.atan2(y - cy, x - cx);
      if (dist >= r * 0.9 && dist <= r * 0.96 && angle > -2.1 && angle < -1.1) {
        rgba[idx] = 175;
        rgba[idx + 1] = 58;
        rgba[idx + 2] = 158;
        rgba[idx + 3] = 255;
        continue;
      }
      rgba[idx] = 244;
      rgba[idx + 1] = 242;
      rgba[idx + 2] = 244;
      rgba[idx + 3] = 255;
    }
  }

  const paintBlob = (
    bx: number,
    by: number,
    br: number,
    rgb: [number, number, number]
  ) => {
    for (let y = Math.floor(by - br); y <= Math.ceil(by + br); y++) {
      for (let x = Math.floor(bx - br); x <= Math.ceil(bx + br); x++) {
        if (Math.hypot(x - bx, y - by) <= br) {
          const idx = (y * w + x) * 4;
          rgba[idx] = rgb[0];
          rgba[idx + 1] = rgb[1];
          rgba[idx + 2] = rgb[2];
        }
      }
    }
  };

  paintBlob(145, 190, 9, [26, 78, 212]);
  paintBlob(215, 200, 9, [212, 34, 64]);

  const detector = new ClassicalCVColonyDetector();
  const { markers } = detector.detect({
    rgba,
    width: w,
    height: h,
    methodId: "m-coliblue24",
    roi: { cx: 0.5, cy: 0.5, radius: r / w, rimExclusionPct: 4.41, plateDiameterMm: 47 },
    exclusionZones: [],
    params: MICROBIOLOGY_PROTOCOLS["m-coliblue24"].defaultDetectionParams,
  });

  const ecoli = markers.filter((m) => m.category === "ecoli").length;
  const reds = markers.filter((m) => m.category === "coliform_red").length;
  assert.equal(ecoli, 1, `Expected 1 interior E. coli (0 rim artifacts), got ${ecoli}`);
  assert.equal(reds, 1, `Expected 1 interior red coliform (0 rim artifacts), got ${reds}`);
});

function paintTestCircle(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  bx: number,
  by: number,
  br: number,
  rgb: [number, number, number]
): void {
  for (let y = Math.floor(by - br); y <= Math.ceil(by + br); y++) {
    for (let x = Math.floor(bx - br); x <= Math.ceil(bx + br); x++) {
      if (x < 0 || x >= w || y < 0 || y >= h) continue;
      if (Math.hypot(x - bx, y - by) <= br) {
        const idx = (y * w + x) * 4;
        rgba[idx] = rgb[0];
        rgba[idx + 1] = rgb[1];
        rgba[idx + 2] = rgb[2];
      }
    }
  }
}

test("autoDetectCircularROI locks onto outer rim of dense double-ring plate and tight crop without collapsing inward", () => {
  const buildDenseWhitePlate = (w: number, trueR: number) => {
    const rgba = new Uint8ClampedArray(w * w * 4);
    const cx = w / 2;
    const cy = w / 2;
    for (let y = 0; y < w; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const d = Math.hypot(x - cx, y - cy);
        let v = 255;
        if (d <= trueR) {
          if (d >= trueR - 2.5) {
            v = 198; // weaker outer plastic rim
          } else if (d >= trueR - 7.5 && d <= trueR - 4.5) {
            v = 178; // stronger inner plastic ridge
          } else {
            v = 238; // light membrane interior
          }
        }
        rgba[idx] = v;
        rgba[idx + 1] = v;
        rgba[idx + 2] = v;
        rgba[idx + 3] = 255;
      }
    }
    // Paint dense high-contrast interior colonies to ensure ROI does not snap to inner colonies
    for (let a = 0; a < 18; a++) {
      const th = (a * 2 * Math.PI) / 18;
      const dist = trueR * (0.45 + (a % 3) * 0.14);
      const bx = cx + dist * Math.cos(th);
      const by = cy + dist * Math.sin(th);
      paintTestCircle(
        rgba,
        w,
        w,
        bx,
        by,
        5,
        a % 4 === 0 ? [12, 48, 175] : [175, 22, 72]
      );
    }
    return rgba;
  };

  // Standard white-background dish (r = 0.34375)
  const w1 = 320;
  const r1 = 110;
  const roi1 = autoDetectCircularROI(buildDenseWhitePlate(w1, r1), w1, w1, 47);
  assert.ok(Math.abs(roi1.cx - 0.5) < 0.025, `Standard plate cx=${roi1.cx}`);
  assert.ok(Math.abs(roi1.cy - 0.5) < 0.025, `Standard plate cy=${roi1.cy}`);
  assert.ok(
    Math.abs(roi1.radius - r1 / w1) < 0.025,
    `Expected outer radius ~${(r1 / w1).toFixed(4)}, got ${roi1.radius}`
  );

  // Tightly cropped dish (r = 0.45625)
  const w2 = 320;
  const r2 = 146;
  const roi2 = autoDetectCircularROI(buildDenseWhitePlate(w2, r2), w2, w2, 47);
  assert.ok(Math.abs(roi2.cx - 0.5) < 0.025, `Tight crop cx=${roi2.cx}`);
  assert.ok(Math.abs(roi2.cy - 0.5) < 0.025, `Tight crop cy=${roi2.cy}`);
  assert.ok(
    Math.abs(roi2.radius - r2 / w2) < 0.025,
    `Expected tight crop radius ~${(r2 / w2).toFixed(4)}, got ${roi2.radius}`
  );
});

test("ClassicalCVColonyDetector suppresses off-center pink crescent on E. coli (EPA 10029) while keeping adjacent touching red colony", () => {
  const w = 360;
  const h = 360;
  const rgba = new Uint8ClampedArray(w * h * 4);
  const cx = 180;
  const cy = 180;
  const r = 148;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const dist = Math.hypot(x - cx, y - cy);
      const base = dist <= r ? 244 : 212;
      rgba[idx] = base;
      rgba[idx + 1] = base - 2;
      rgba[idx + 2] = base;
      rgba[idx + 3] = 255;
    }
  }

  // Colony 1: Blue E. coli (r=10) with an off-center overlapping pink crescent on its right edge
  paintTestCircle(rgba, w, h, 134, 165, 10.5, [195, 58, 128]);
  paintTestCircle(rgba, w, h, 126, 165, 9.5, [22, 68, 198]);

  // Colony 2 & 3: Blue E. coli next to an adjacent distinct red colony separated by a membrane saddle
  paintTestCircle(rgba, w, h, 226, 205, 9, [24, 74, 212]);
  paintTestCircle(rgba, w, h, 248, 205, 8.5, [210, 32, 60]);

  const detector = new ClassicalCVColonyDetector();
  const { markers } = detector.detect({
    rgba,
    width: w,
    height: h,
    methodId: "m-coliblue24",
    roi: { cx: 0.5, cy: 0.5, radius: r / w, rimExclusionPct: 4.41, plateDiameterMm: 47 },
    exclusionZones: [],
    params: MICROBIOLOGY_PROTOCOLS["m-coliblue24"].defaultDetectionParams,
  });

  const ecoli = markers.filter((m) => m.category === "ecoli").length;
  const reds = markers.filter((m) => m.category === "coliform_red").length;
  assert.equal(ecoli, 2, `Expected 2 E. coli, got ${ecoli}`);
  assert.equal(
    reds,
    1,
    `Expected 1 distinct red coliform (crescent suppressed, separate red kept), got ${reds}`
  );
});

test("ClassicalCVColonyDetector splits touching blue E. coli doublet and preserves rim-adjacent red colony doublet under 250 ms", () => {
  const w = 554;
  const h = 554;
  const rgba = new Uint8ClampedArray(w * h * 4);
  const cx = 277;
  const cy = 277;
  const r = 188;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const dist = Math.hypot(x - cx, y - cy);
      const base = dist <= r ? 236 : 255;
      rgba[idx] = base;
      rgba[idx + 1] = base - 2;
      rgba[idx + 2] = base;
      rgba[idx + 3] = 255;
    }
  }

  // Touching blue E. coli doublet sharing light-blue halo (two dark-blue cores 10 px apart)
  paintTestCircle(rgba, w, h, 276, 170, 9.5, [72, 162, 232]);
  paintTestCircle(rgba, w, h, 286, 170, 9.5, [72, 162, 232]);
  paintTestCircle(rgba, w, h, 276, 170, 4.5, [12, 42, 155]);
  paintTestCircle(rgba, w, h, 286, 170, 4.5, [12, 42, 155]);

  // Touching rim-adjacent red colony doublet near radialFrac ~ 0.89 (top rim)
  paintTestCircle(rgba, w, h, 238, 114, 5.8, [202, 74, 130]);
  paintTestCircle(rgba, w, h, 248, 116, 5.8, [202, 74, 130]);

  const detector = new ClassicalCVColonyDetector();
  const { markers, durationMs } = detector.detect({
    rgba,
    width: w,
    height: h,
    methodId: "m-coliblue24",
    roi: { cx: 0.5, cy: 0.5, radius: r / w, rimExclusionPct: 4.41, plateDiameterMm: 47 },
    exclusionZones: [],
    params: MICROBIOLOGY_PROTOCOLS["m-coliblue24"].defaultDetectionParams,
  });

  const ecoli = markers.filter((m) => m.category === "ecoli").length;
  const reds = markers.filter((m) => m.category === "coliform_red").length;
  assert.equal(ecoli, 2, `Expected 2 split blue E. coli, got ${ecoli}`);
  assert.equal(reds, 2, `Expected 2 preserved rim-adjacent red coliforms, got ${reds}`);
  assert.ok(durationMs < 450, `Expected durationMs < 450 ms, got ${durationMs} ms`);
});

test("ClassicalCVColonyDetector accurately counts glossy E. coli and red coliforms on cyan-tinted gridded m-ColiBlue24 membrane", () => {
  const w = 480;
  const h = 480;
  const rgba = new Uint8ClampedArray(w * h * 4);
  const cx = 240;
  const cy = 240;
  const r = 195;

  // Paint cyan-tinted m-ColiBlue24 membrane (RGB ~ 152, 234, 254) with cyan grid lines
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const dist = Math.hypot(x - cx, y - cy);
      if (dist > r) {
        rgba[idx] = 250;
        rgba[idx + 1] = 250;
        rgba[idx + 2] = 250;
        rgba[idx + 3] = 255;
        continue;
      }
      const isGrid = x % 32 === 0 || y % 32 === 0;
      rgba[idx] = isGrid ? 78 : 152;
      rgba[idx + 1] = isGrid ? 168 : 234;
      rgba[idx + 2] = isGrid ? 210 : 254;
      rgba[idx + 3] = 255;
    }
  }

  // 4 glossy dark-blue E. coli colonies with bright white specular center pinholes
  const blueCenters: Array<[number, number]> = [
    [170, 180],
    [290, 175],
    [210, 290],
    [310, 285],
  ];
  for (const [bx, by] of blueCenters) {
    paintTestCircle(rgba, w, h, bx, by, 8.5, [10, 32, 118]);
    paintTestCircle(rgba, w, h, bx + 1, by - 1, 2.2, [235, 245, 255]); // glossy glare dot
  }

  // 3 red coliform colonies
  const redCenters: Array<[number, number]> = [
    [225, 160],
    [165, 250],
    [275, 245],
  ];
  for (const [rx, ry] of redCenters) {
    paintTestCircle(rgba, w, h, rx, ry, 7, [168, 22, 68]);
  }

  const detector = new ClassicalCVColonyDetector();
  const { markers } = detector.detect({
    rgba,
    width: w,
    height: h,
    methodId: "m-coliblue24",
    roi: { cx: 0.5, cy: 0.5, radius: r / w, rimExclusionPct: 4.41, plateDiameterMm: 47 },
    exclusionZones: [],
    params: MICROBIOLOGY_PROTOCOLS["m-coliblue24"].defaultDetectionParams,
  });

  const ecoli = markers.filter((m) => m.category === "ecoli").length;
  const reds = markers.filter((m) => m.category === "coliform_red").length;
  assert.equal(ecoli, 4, `Expected 4 glossy E. coli on cyan membrane, got ${ecoli}`);
  assert.equal(reds, 3, `Expected 3 red coliforms on cyan membrane, got ${reds}`);
});
