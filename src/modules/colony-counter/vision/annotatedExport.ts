import type { AnalysisRecord } from "../types";
import { COLONY_CATEGORY_STYLES, MICROBIOLOGY_PROTOCOLS } from "../microbiology/protocols";
import { loadImageElement } from "./imageEnhancer";

/**
 * Renders a high-resolution annotated PNG with ROI, exclusion zones,
 * color-coded numbered colony markers, mm scale bar, and ISO 17025 footer stamp.
 */
export async function renderAnnotatedPlatePng(
  record: AnalysisRecord
): Promise<Blob> {
  const imgSrc = record.enhancedImageDataUrl || record.originalImageDataUrl;
  const img = await loadImageElement(imgSrc);
  const w = img.naturalWidth || record.imageWidth || 1000;
  const h = img.naturalHeight || record.imageHeight || 1000;
  const footerH = Math.max(88, Math.round(h * 0.1));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h + footerH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible para exportación.");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, w, h);

  const minSide = Math.min(w, h);
  const roiCx = record.roi.cx * w;
  const roiCy = record.roi.cy * h;
  const roiR = record.roi.radius * minSide;
  const effScale = Math.sqrt(Math.max(0.1, 1 - record.roi.rimExclusionPct / 100));

  // Outer physical ROI ring
  ctx.save();
  ctx.strokeStyle = "#059669";
  ctx.lineWidth = Math.max(2, minSide * 0.004);
  ctx.beginPath();
  ctx.arc(roiCx, roiCy, roiR, 0, Math.PI * 2);
  ctx.stroke();

  // Effective rim-excluded ring
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = "rgba(14, 165, 233, 0.85)";
  ctx.beginPath();
  ctx.arc(roiCx, roiCy, roiR * effScale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Exclusion zones
  for (const ez of record.exclusionZones) {
    const ecx = ez.cx * w;
    const ecy = ez.cy * h;
    const er = ez.radius * minSide;
    ctx.save();
    ctx.fillStyle = "rgba(239, 68, 68, 0.22)";
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ecx, ecy, er, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Colony markers
  const fontSize = Math.max(10, Math.round(minSide * 0.016));
  ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  record.markers.forEach((m, index) => {
    const mx = m.x * w;
    const my = m.y * h;
    const mr = Math.max(6, m.radiusNorm * minSide);
    const style = COLONY_CATEGORY_STYLES[m.category];

    ctx.save();
    ctx.strokeStyle = style.colorHex;
    ctx.lineWidth = Math.max(2, minSide * 0.003);
    ctx.beginPath();
    ctx.arc(mx, my, mr + 2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = style.colorHex;
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(3, minSide * 0.004), 0, Math.PI * 2);
    ctx.fill();

    // Small numbered badge offset top-right
    const label = String(index + 1);
    const bx = mx + mr * 0.85;
    const by = my - mr * 0.85;
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath();
    ctx.arc(bx, by, fontSize * 0.68, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = style.colorHex;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.fillText(label, bx, by + 0.5);
    ctx.restore();
  });

  // 5 mm calibration scale bar bottom-left
  const pxPerMm = (roiR * 2) / Math.max(10, record.roi.plateDiameterMm);
  const barPx = 5 * pxPerMm;
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
  ctx.fillRect(16, h - 42, barPx + 24, 28);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(28, h - 24, barPx, 4);
  ctx.font = `600 12px Inter, system-ui, sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText("5 mm", 28, h - 30);
  ctx.restore();

  // ISO 17025 footer strip
  const proto = MICROBIOLOGY_PROTOCOLS[record.methodId];
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, h, w, footerH);
  ctx.fillStyle = "#059669";
  ctx.fillRect(0, h, w, 4);

  ctx.fillStyle = "#0f172a";
  ctx.font = `700 ${Math.max(15, Math.round(footerH * 0.24))}px Inter, system-ui, sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(
    `${record.metadata.analysisCode}  |  ${proto.shortName}  |  ${record.calculation.formattedPrimaryResult}`,
    20,
    h + 14
  );

  ctx.fillStyle = "#475569";
  ctx.font = `500 ${Math.max(12, Math.round(footerH * 0.18))}px Inter, system-ui, sans-serif`;
  const detailLine = [
    `Ítem de Ensayo: ${record.metadata.sampleCode || "N/A"}`,
    `Conteo visible: ${record.calculation.totalVisibleCount} col.`,
    `Vol. efectivo: ${Number(record.calculation.effectiveVolumeMl.toFixed(3))} mL`,
    `Estado: ${record.status.toUpperCase()}`,
    `Control-Lab EPA Cartagena`,
  ].join("  •  ");
  ctx.fillText(detailLine, 20, h + 18 + Math.round(footerH * 0.34));

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("No se pudo exportar el PNG anotado."));
      },
      "image/png",
      0.95
    );
  });
}
