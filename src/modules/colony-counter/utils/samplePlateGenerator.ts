import type { MicrobiologyMethodId } from "../types";

export interface SyntheticColonyTruth {
  x: number;
  y: number;
  rPx: number;
  category: "ecoli" | "coliform_red" | "fecal_blue" | "non_coliform";
}

export interface SamplePlateFixture {
  id: string;
  label: string;
  methodId: MicrobiologyMethodId;
  description: string;
  sampleCode: string;
  stationName: string;
  filteredVolumeMl: number;
  dilutionFactor: number;
  plateDiameterMm: number;
  dataUrl: string;
  width: number;
  height: number;
  expectedSummary: string;
  groundTruthCount: number;
}

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

/**
 * Generates an analytical synthetic 47 mm gridded membrane filter image
 * (testable both as raw RGBA buffer in Node unit tests and as JPEG DataURL in browser demos).
 */
export function buildSyntheticPlateRgba(
  methodId: MicrobiologyMethodId,
  size = 640
): {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
  truth: SyntheticColonyTruth[];
} {
  const w = size;
  const h = size;
  const rgba = new Uint8ClampedArray(w * h * 4);
  const cx = w / 2;
  const cy = h / 2;
  const dishR = size * 0.41;
  const rng = seededRng(methodId === "m-coliblue24" ? 10029 : 9222);

  // 1. Background: bench surround + 47 mm gridded nitrocellulose membrane pad
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);

      if (dist > dishR + 12) {
        rgba[idx] = 216;
        rgba[idx + 1] = 223;
        rgba[idx + 2] = 232;
        rgba[idx + 3] = 255;
        continue;
      }

      if (dist > dishR) {
        rgba[idx] = 190;
        rgba[idx + 1] = 200;
        rgba[idx + 2] = 212;
        rgba[idx + 3] = 255;
        continue;
      }

      const grad = (x - cx) * 0.015 + (y - cy) * 0.012;
      let r = methodId === "m-fc" ? 228 : 243;
      let g = methodId === "m-fc" ? 232 : 234;
      let b = methodId === "m-fc" ? 239 : 232;

      // 47 mm nitrocellulose printed grid lines (approx 3.1 mm spacing)
      const gridStep = (dishR * 2) / 15.1;
      const gx = Math.abs(((x - cx + dishR) % gridStep) - gridStep / 2);
      const gy = Math.abs(((y - cy + dishR) % gridStep) - gridStep / 2);
      if (gx < 0.7 || gy < 0.7) {
        r -= 38;
        g -= 38;
        b -= 36;
      }

      rgba[idx] = clampByte(r - grad);
      rgba[idx + 1] = clampByte(g - grad);
      rgba[idx + 2] = clampByte(b - grad);
      rgba[idx + 3] = 255;
    }
  }

  // 2. Plan colonies inside inner 86% of 47 mm membrane filter
  const specs: Array<{
    count: number;
    category: SyntheticColonyTruth["category"];
    minR: number;
    maxR: number;
  }> =
    methodId === "m-coliblue24"
      ? [
          { count: 16, category: "ecoli", minR: 7, maxR: 12 },
          { count: 24, category: "coliform_red", minR: 7, maxR: 13 },
          { count: 5, category: "non_coliform", minR: 6, maxR: 10 },
        ]
      : [
          { count: 28, category: "fecal_blue", minR: 7, maxR: 12 },
          { count: 6, category: "non_coliform", minR: 6, maxR: 10 },
        ];

  const truth: SyntheticColonyTruth[] = [];
  const safeMaxR = dishR * 0.86;

  for (const spec of specs) {
    let placed = 0;
    let attempts = 0;
    while (placed < spec.count && attempts < 2000) {
      attempts++;
      const angle = rng() * Math.PI * 2;
      const rad = Math.sqrt(rng()) * (safeMaxR - 18);
      const colX = cx + Math.cos(angle) * rad;
      const colY = cy + Math.sin(angle) * rad;
      const colR = spec.minR + rng() * (spec.maxR - spec.minR);

      let collides = false;
      for (const existing of truth) {
        const minDist = existing.rPx + colR + 6;
        if (Math.hypot(colX - existing.x, colY - existing.y) < minDist) {
          collides = true;
          break;
        }
      }
      if (!collides) {
        truth.push({ x: colX, y: colY, rPx: colR, category: spec.category });
        placed++;
      }
    }
  }

  // Paint colonies onto RGBA buffer with realistic center-to-rim shading
  for (const col of truth) {
    let baseRgb: [number, number, number] = [194, 152, 74];
    if (col.category === "ecoli") baseRgb = [32, 86, 212];
    else if (col.category === "coliform_red") baseRgb = [204, 34, 58];
    else if (col.category === "fecal_blue") baseRgb = [18, 96, 198];

    const y0 = Math.max(0, Math.floor(col.y - col.rPx - 2));
    const y1 = Math.min(h - 1, Math.ceil(col.y + col.rPx + 2));
    const x0 = Math.max(0, Math.floor(col.x - col.rPx - 2));
    const x1 = Math.min(w - 1, Math.ceil(col.x + col.rPx + 2));

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x - col.x, y - col.y);
        if (d > col.rPx) continue;
        const normD = d / col.rPx;
        const alpha = normD < 0.72 ? 0.94 : Math.max(0.25, 1 - (normD - 0.72) / 0.28);
        const shade = 0.78 + 0.28 * (1 - normD);
        const idx = (y * w + x) * 4;
        rgba[idx] = clampByte(
          rgba[idx] * (1 - alpha) + baseRgb[0] * shade * alpha
        );
        rgba[idx + 1] = clampByte(
          rgba[idx + 1] * (1 - alpha) + baseRgb[1] * shade * alpha
        );
        rgba[idx + 2] = clampByte(
          rgba[idx + 2] * (1 - alpha) + baseRgb[2] * shade * alpha
        );
      }
    }
  }

  return { rgba, width: w, height: h, truth };
}

export function createSamplePlateFixture(
  methodId: MicrobiologyMethodId
): SamplePlateFixture {
  const { rgba, width, height, truth } = buildSyntheticPlateRgba(methodId, 680);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D no disponible.");
  }
  const imgData = ctx.createImageData(width, height);
  imgData.data.set(rgba);
  ctx.putImageData(imgData, 0, 0);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.92);

  if (methodId === "m-coliblue24") {
    const ecoli = truth.filter((t) => t.category === "ecoli").length;
    const red = truth.filter((t) => t.category === "coliform_red").length;
    return {
      id: "demo-coliblue",
      label: "Placa Demo m-ColiBlue24® (47 mm)",
      methodId,
      description:
        "Filtro de membrana 47 mm con rejilla: colonias azules (E. coli), rojas (coliformes no-fecales) y flora acompañante.",
      sampleCode: "IE-L2-1226-001",
      stationName: "Estación Bocana — Estabilizada de Mareas",
      filteredVolumeMl: 100,
      dilutionFactor: 1,
      plateDiameterMm: 47,
      dataUrl,
      width,
      height,
      expectedSummary: `${ecoli + red} Coliformes Totales (${ecoli} E. coli + ${red} Rojas)`,
      groundTruthCount: truth.length,
    };
  }

  const fecal = truth.filter((t) => t.category === "fecal_blue").length;
  return {
    id: "demo-mfc",
    label: "Placa Demo m-FC Termotolerantes (47 mm)",
    methodId: "m-fc",
    description:
      "Filtro de membrana 47 mm incubado a 44.5 °C con colonias azules termotolerantes y fondo no-fecal.",
    sampleCode: "IE-L2-1226-002",
    stationName: "Ciénaga de la Virgen — Canal Norte",
    filteredVolumeMl: 50,
    dilutionFactor: 1,
    plateDiameterMm: 47,
    dataUrl,
    width,
    height,
    expectedSummary: `${fecal} Coliformes Fecales (Azules)`,
    groundTruthCount: truth.length,
  };
}
