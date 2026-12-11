import type {
  AutoSnapshot,
  CalculationSummary,
  CircularROI,
  ColonyCategory,
  ColonyMarker,
  ExclusionZone,
  FilterAnalysisSlot,
  HoldingTimeAssessment,
  MicrobiologyMethodId,
  MultiDilutionInputRow,
  MultiDilutionResult,
  QuadrantMetrics,
  SampleMatrixType,
  SampleMetadata,
  SizeHistogramBin,
  ValidityStatus,
} from "../types";
import { MICROBIOLOGY_PROTOCOLS } from "./protocols";

export const MIN_FILTERED_VOLUME_ML = 0.1;
export const MAX_FILTERED_VOLUME_ML = 100;

export function clampFilteredVolumeMl(value: number): number {
  if (!Number.isFinite(value)) return MIN_FILTERED_VOLUME_ML;
  const clamped = Math.max(
    MIN_FILTERED_VOLUME_ML,
    Math.min(MAX_FILTERED_VOLUME_ML, value)
  );
  return Math.round(clamped * 100) / 100;
}

/**
 * Computes the fraction [0..0.9] of the effective circular ROI area excluded by
 * the rim margin and user-defined exclusion circles (numerical grid integration
 * to handle overlapping exclusion zones accurately without double-counting).
 */
export function computeExcludedAreaFraction(
  roi: CircularROI,
  exclusionZones: ExclusionZone[]
): number {
  const rimFraction = Math.min(0.45, Math.max(0, roi.rimExclusionPct / 100));
  if (!exclusionZones.length) {
    return Number(rimFraction.toFixed(4));
  }

  // Effective radius after rim margin (Area_eff = Area_full * (1 - rimFraction))
  const effectiveScale = Math.sqrt(Math.max(0.1, 1 - rimFraction));
  const effR = roi.radius * effectiveScale;
  if (effR <= 0) return 0;

  const gridN = 48;
  let insideRoi = 0;
  let excluded = 0;
  const effR2 = effR * effR;

  for (let iy = 0; iy < gridN; iy++) {
    const ny = -1 + ((iy + 0.5) * 2) / gridN;
    const py = roi.cy + ny * effR;
    for (let ix = 0; ix < gridN; ix++) {
      const nx = -1 + ((ix + 0.5) * 2) / gridN;
      const px = roi.cx + nx * effR;
      const dxR = px - roi.cx;
      const dyR = py - roi.cy;
      if (dxR * dxR + dyR * dyR > effR2) continue;
      insideRoi++;
      for (const ez of exclusionZones) {
        const dxE = px - ez.cx;
        const dyE = py - ez.cy;
        if (dxE * dxE + dyE * dyE <= ez.radius * ez.radius) {
          excluded++;
          break;
        }
      }
    }
  }

  const zoneFractionInsideEff = insideRoi > 0 ? excluded / insideRoi : 0;
  const totalExcluded = 1 - (1 - rimFraction) * (1 - zoneFractionInsideEff);
  return Number(Math.min(0.9, Math.max(0, totalExcluded)).toFixed(4));
}

export function formatCfuValue(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "0";
  if (value >= 1000) return Math.round(value).toLocaleString("es-CO");
  if (value >= 10) return Number(value.toFixed(1)).toLocaleString("es-CO");
  return Number(value.toFixed(2)).toLocaleString("es-CO");
}

export function getMaxHoldingHours(matrixType: SampleMatrixType): number {
  if (matrixType === "Agua Potable") return 30;
  return 8;
}

export function evaluateHoldingTime(
  metadata: SampleMetadata
): HoldingTimeAssessment {
  const maxAllowedHours = getMaxHoldingHours(metadata.matrixType);
  const tempCompliant = metadata.transitTempC <= 10;

  if (!metadata.collectionDateTime || !metadata.analysisDateTime) {
    return {
      elapsedHours: null,
      maxAllowedHours,
      withinHoldingTime: true,
      tempCompliant,
      message: tempCompliant
        ? `Temperatura de tránsito conforme (${metadata.transitTempC} °C ≤ 10 °C). Complete fecha/hora de recolección para validar tiempo de retención (máx. ${maxAllowedHours} h).`
        : `Alerta 40 CFR 141: Temperatura de tránsito (${metadata.transitTempC} °C) supera el límite de 10 °C.`,
    };
  }

  const tCollect = Date.parse(metadata.collectionDateTime);
  const tAnalysis = Date.parse(metadata.analysisDateTime);
  if (Number.isNaN(tCollect) || Number.isNaN(tAnalysis)) {
    return {
      elapsedHours: null,
      maxAllowedHours,
      withinHoldingTime: true,
      tempCompliant,
      message: "Formato de fecha no válido para cálculo de holding time.",
    };
  }

  const elapsedHours = Number(
    Math.max(0, (tAnalysis - tCollect) / 3600000).toFixed(1)
  );
  const withinHoldingTime = tAnalysis >= tCollect && elapsedHours <= maxAllowedHours;

  const parts: string[] = [];
  if (tAnalysis < tCollect) {
    parts.push("Fecha de análisis anterior a la recolección del ítem de ensayo.");
  } else if (withinHoldingTime) {
    parts.push(
      `Tiempo de retención conforme: ${elapsedHours} h (límite ≤ ${maxAllowedHours} h para ${metadata.matrixType}).`
    );
  } else {
    parts.push(
      `Excede holding time 40 CFR 141: ${elapsedHours} h > ${maxAllowedHours} h permitidas.`
    );
  }

  if (!tempCompliant) {
    parts.push(`Temperatura ${metadata.transitTempC} °C > 10 °C.`);
  }

  return {
    elapsedHours,
    maxAllowedHours,
    withinHoldingTime: withinHoldingTime && tAnalysis >= tCollect,
    tempCompliant,
    message: parts.join(" "),
  };
}

export function computeQuadrantMetrics(
  markers: ColonyMarker[],
  roi: CircularROI
): QuadrantMetrics {
  let q1 = 0;
  let q2 = 0;
  let q3 = 0;
  let q4 = 0;

  for (const m of markers) {
    const right = m.x >= roi.cx;
    const bottom = m.y >= roi.cy;
    if (!right && !bottom) q1++;
    else if (right && !bottom) q2++;
    else if (!right && bottom) q3++;
    else q4++;
  }

  const total = q1 + q2 + q3 + q4;
  if (total < 4) {
    return { q1, q2, q3, q4, chiSquare: 0, uniformityStatus: "uniforme" };
  }

  const expected = total / 4;
  const chiSquare = Number(
    (
      ((q1 - expected) ** 2 +
        (q2 - expected) ** 2 +
        (q3 - expected) ** 2 +
        (q4 - expected) ** 2) /
      expected
    ).toFixed(2)
  );

  // Critical value df=3: 7.81 (p=0.05), 11.34 (p=0.01)
  const uniformityStatus =
    chiSquare > 11.34
      ? "sesgada"
      : chiSquare > 7.81
        ? "moderada"
        : "uniforme";

  return { q1, q2, q3, q4, chiSquare, uniformityStatus };
}

export function computeSizeHistogram(
  markers: ColonyMarker[]
): SizeHistogramBin[] {
  const bins: SizeHistogramBin[] = [
    { label: "< 0.5 mm", minMm: 0, maxMm: 0.5, count: 0 },
    { label: "0.5–1.0 mm", minMm: 0.5, maxMm: 1.0, count: 0 },
    { label: "1.0–2.0 mm", minMm: 1.0, maxMm: 2.0, count: 0 },
    { label: "2.0–3.5 mm", minMm: 2.0, maxMm: 3.5, count: 0 },
    { label: "> 3.5 mm", minMm: 3.5, maxMm: Infinity, count: 0 },
  ];

  for (const m of markers) {
    const d = Math.max(0, m.diameterMm);
    const bin = bins.find((b) => d >= b.minMm && d < b.maxMm) ?? bins[bins.length - 1];
    bin.count++;
  }
  return bins;
}

export function calculateColonyMetrics(
  methodId: MicrobiologyMethodId,
  markers: ColonyMarker[],
  metadata: SampleMetadata,
  roi: CircularROI,
  exclusionZones: ExclusionZone[],
  autoSnapshot: AutoSnapshot | null = null
): CalculationSummary {
  const protocol = MICROBIOLOGY_PROTOCOLS[methodId];
  const countsByCategory: Record<ColonyCategory, number> = {
    ecoli: 0,
    coliform_red: 0,
    fecal_blue: 0,
    non_coliform: 0,
  };

  for (const m of markers) {
    countsByCategory[m.category] = (countsByCategory[m.category] ?? 0) + 1;
  }

  const ecoliCount = countsByCategory.ecoli;
  const redColiformCount = countsByCategory.coliform_red;
  const totalColiformCount = ecoliCount + redColiformCount;
  const fecalColiformCount = countsByCategory.fecal_blue;
  const nonColiformCount = countsByCategory.non_coliform;
  const totalVisibleCount = markers.length;

  const excludedAreaFraction = computeExcludedAreaFraction(roi, exclusionZones);
  const excludedAreaPct = Number((excludedAreaFraction * 100).toFixed(2));
  const rawVolume = clampFilteredVolumeMl(
    metadata.filteredVolumeMl || protocol.defaultVolumeMl
  );
  const dilutionFactor = Math.max(1, metadata.dilutionFactor || 1);

  // Sample effective volume accounts for dilution and excluded area (SphereFlash Eq.)
  const baseOriginalVolume = rawVolume / dilutionFactor;
  const effectiveVolumeMl = Number(
    Math.max(0.00001, baseOriginalVolume * (1 - excludedAreaFraction)).toFixed(6)
  );

  const primaryCount =
    methodId === "m-coliblue24" ? totalColiformCount : fecalColiformCount;

  const primaryResultValue = (primaryCount / effectiveVolumeMl) * 100;
  const formulaApplied = `UFC/100 mL = (${primaryCount} colonias / ${Number(
    effectiveVolumeMl.toFixed(4)
  )} mL efectivos) × 100`;
  const secondaryResultValue =
    methodId === "m-coliblue24"
      ? (ecoliCount / effectiveVolumeMl) * 100
      : null;

  const validityNotes: string[] = [];
  const alerts: string[] = [];
  let validityStatus: ValidityStatus = "valid";

  const isTntc =
    metadata.confluentGrowth ||
    totalVisibleCount > protocol.tntcTotalThreshold;

  if (isTntc) {
    validityStatus = "tntc";
    if (metadata.confluentGrowth) {
      validityNotes.push(
        "Crecimiento confluente reportado por el analista: repetir ensayo con mayor dilución."
      );
    } else {
      validityNotes.push(
        `TNTC / MNPC (40 CFR 141): ${totalVisibleCount} colonias totales en filtro de 47 mm superan el límite de ${protocol.tntcTotalThreshold}.`
      );
    }
    alerts.push("Resultado TNTC: requiere remuestreo o dilución adicional.");
  } else if (primaryCount === 0) {
    validityStatus = "below_detection";
    const detectionLimit = (1 / effectiveVolumeMl) * 100;
    validityNotes.push(
      `Sin colonias objetivo detectadas. Se reporta por debajo del límite de detección (< ${formatCfuValue(
        detectionLimit
      )} ${protocol.unitLabel}).`
    );
  } else {
    if (
      primaryCount < protocol.idealMinCount ||
      primaryCount > protocol.idealMaxCount
    ) {
      validityStatus = "estimated";
      validityNotes.push(
        `No cumple el rango estadístico óptimo (${protocol.idealMinCount}–${protocol.idealMaxCount} UFC por filtro): ${primaryCount} colonias (conteo estimado).`
      );
      if (primaryCount < protocol.idealMinCount) {
        alerts.push(
          "Conteo bajo el rango ideal: considerar filtrar un mayor volumen si el protocolo lo permite."
        );
      } else {
        alerts.push(
          "Conteo sobre el rango ideal: considerar dilución adicional o prorrateo multi-dilución SM 9222."
        );
      }
    } else {
      validityStatus = "valid";
      validityNotes.push(
        `Cumple el rango estadístico óptimo (${protocol.idealMinCount}–${protocol.idealMaxCount} UFC por filtro): ${primaryCount} colonias.`
      );
    }
  }

  let formattedPrimaryResult = "";
  let formattedSecondaryResult: string | null = null;

  if (validityStatus === "tntc") {
    formattedPrimaryResult = metadata.confluentGrowth
      ? totalColiformCount > 0 || fecalColiformCount > 0
        ? "Crecimiento Confluente con Coliformes (TNTC)"
        : "Crecimiento Confluente (TNTC)"
      : `TNTC (> ${formatCfuValue(
          (protocol.tntcTotalThreshold / effectiveVolumeMl) * 100
        )} ${protocol.unitLabel})`;
  } else if (primaryCount === 0) {
    const dl = (1 / effectiveVolumeMl) * 100;
    formattedPrimaryResult = `< ${formatCfuValue(dl)} ${protocol.unitLabel}`;
  } else {
    const prefix = validityStatus === "estimated" ? "~ " : "";
    const suffix = validityStatus === "estimated" ? " (Est.)" : "";
    formattedPrimaryResult = `${prefix}${formatCfuValue(primaryResultValue)} ${protocol.unitLabel}${suffix}`;
  }

  if (methodId === "m-coliblue24" && secondaryResultValue !== null) {
    if (validityStatus === "tntc" && ecoliCount === 0) {
      formattedSecondaryResult = "TNTC / Indeterminado";
    } else if (ecoliCount === 0) {
      const dl = (1 / effectiveVolumeMl) * 100;
      formattedSecondaryResult = `< ${formatCfuValue(dl)} UFC/100 mL`;
    } else {
      formattedSecondaryResult = `${formatCfuValue(secondaryResultValue)} UFC/100 mL`;
    }
  }

  if (rawVolume < 20) {
    alerts.push(
      "Volumen filtrado < 20 mL: asegure adición previa de 10–20 mL de agua de dilución estéril al embudo para dispersión uniforme (Standard Methods SM 9222)."
    );
  }
  if (excludedAreaPct >= 15) {
    alerts.push(
      `Área excluida (${excludedAreaPct}%): el volumen efectivo fue ajustado proporcionalmente según IUL SphereFlash.`
    );
  }

  const holdingTime = evaluateHoldingTime(metadata);
  if (!holdingTime.withinHoldingTime || !holdingTime.tempCompliant) {
    alerts.push(holdingTime.message);
  }

  const quadrants = computeQuadrantMetrics(markers, roi);
  if (quadrants.uniformityStatus === "sesgada" && totalVisibleCount >= 12) {
    alerts.push(
      `Distribución espacial sesgada en cuadrantes (χ² = ${quadrants.chiSquare}): verifique sellado del embudo o burbujas bajo la membrana.`
    );
  }

  const sizeHistogram = computeSizeHistogram(markers);
  const hasManualMarkers = markers.some((m) => m.source === "manual");
  const manualDelta = autoSnapshot
    ? totalVisibleCount - autoSnapshot.totalAuto
    : 0;
  const interactiveChangesMade =
    hasManualMarkers || (autoSnapshot !== null && manualDelta !== 0);

  return {
    methodId,
    countsByCategory,
    ecoliCount,
    redColiformCount,
    totalColiformCount,
    fecalColiformCount,
    nonColiformCount,
    totalVisibleCount,
    excludedAreaFraction,
    excludedAreaPct,
    effectiveVolumeMl,
    primaryResultValue,
    secondaryResultValue,
    unitLabel: protocol.unitLabel,
    formattedPrimaryResult,
    formattedSecondaryResult,
    formulaApplied,
    validityStatus,
    validityNotes,
    alerts,
    holdingTime,
    quadrants,
    sizeHistogram,
    interactiveChangesMade,
    manualDelta,
  };
}

/**
 * APHA SM 9222 / EPA 10029 Eq. B:
 * Composite CFU/100 mL across multiple volumes/dilutions/replicates:
 *   CFU/100 mL = (Sum of colonies in valid plates / Sum of original mL filtered) * 100
 */
export function calculateCompositeMultiDilution(
  rows: MultiDilutionInputRow[]
): MultiDilutionResult {
  if (!rows.length) {
    return {
      includedRows: [],
      sumColonies: 0,
      sumEffectiveVolumeMl: 0,
      compositeUfcPer100Ml: null,
      formattedResult: "Sin diluciones",
      ruleApplied: "Agregue al menos 1 filtro de membrana.",
      warnings: [],
    };
  }

  const warnings: string[] = [];
  const enriched = rows.map((row) => {
    const protocol = MICROBIOLOGY_PROTOCOLS[row.methodId];
    const excl = Math.min(0.9, Math.max(0, row.excludedAreaPct / 100));
    const effectiveVolumeMl = Number(
      Math.max(0.00001, row.originalVolumeMl * (1 - excl)).toFixed(6)
    );
    const isTntc =
      row.confluentGrowth ||
      row.totalBackgroundCount > protocol.tntcTotalThreshold;
    const inIdeal =
      !isTntc &&
      row.targetColonyCount >= protocol.idealMinCount &&
      row.targetColonyCount <= protocol.idealMaxCount;
    return {
      ...row,
      protocol,
      effectiveVolumeMl,
      isTntc,
      inIdeal,
    };
  });

  const idealOnes = enriched.filter((r) => r.inIdeal);
  const nonTntcOnes = enriched.filter((r) => !r.isTntc);

  let selectedMode: "ideal" | "non_tntc" | "none" = "none";
  if (idealOnes.length > 0) {
    selectedMode = "ideal";
  } else if (nonTntcOnes.length > 0) {
    selectedMode = "non_tntc";
    warnings.push(
      "Ninguna dilución cayó dentro del rango ideal (20–60 / 20–80); se prorratearon todas las placas no-TNTC como conteo estimado."
    );
  }

  const includedRows = enriched.map((r) => {
    if (r.isTntc) {
      return {
        id: r.id,
        label: r.label,
        methodId: r.methodId,
        originalVolumeMl: r.originalVolumeMl,
        targetColonyCount: r.targetColonyCount,
        totalBackgroundCount: r.totalBackgroundCount,
        confluentGrowth: r.confluentGrowth,
        excludedAreaPct: r.excludedAreaPct,
        effectiveVolumeMl: r.effectiveVolumeMl,
        included: false,
        reason: "Excluida por TNTC / crecimiento confluente (>200 colonias totales)",
      };
    }

    if (selectedMode === "ideal") {
      return {
        id: r.id,
        label: r.label,
        methodId: r.methodId,
        originalVolumeMl: r.originalVolumeMl,
        targetColonyCount: r.targetColonyCount,
        totalBackgroundCount: r.totalBackgroundCount,
        confluentGrowth: r.confluentGrowth,
        excludedAreaPct: r.excludedAreaPct,
        effectiveVolumeMl: r.effectiveVolumeMl,
        included: r.inIdeal,
        reason: r.inIdeal
          ? `Incluida en rango óptimo (${r.protocol.idealMinCount}–${r.protocol.idealMaxCount})`
          : `Excluida: fuera de rango óptimo al existir otra dilución dentro de ${r.protocol.idealMinCount}–${r.protocol.idealMaxCount}`,
      };
    }

    return {
      id: r.id,
      label: r.label,
      methodId: r.methodId,
      originalVolumeMl: r.originalVolumeMl,
      targetColonyCount: r.targetColonyCount,
      totalBackgroundCount: r.totalBackgroundCount,
      confluentGrowth: r.confluentGrowth,
      excludedAreaPct: r.excludedAreaPct,
      effectiveVolumeMl: r.effectiveVolumeMl,
      included: !r.isTntc,
      reason: "Incluida (estimación por ausencia de dilución en rango ideal)",
    };
  });

  const active = includedRows.filter((r) => r.included);
  if (!active.length) {
    return {
      includedRows,
      sumColonies: 0,
      sumEffectiveVolumeMl: 0,
      compositeUfcPer100Ml: null,
      formattedResult: "TNTC en todas las diluciones",
      ruleApplied:
        "Standard Methods (APHA) SM 9222: Todas las diluciones exceden el límite contable.",
      warnings: ["Repita el ensayo con mayores diluciones seriadas."],
    };
  }

  const sumColonies = active.reduce((acc, r) => acc + r.targetColonyCount, 0);
  const sumEffectiveVolumeMl = Number(
    active.reduce((acc, r) => acc + r.effectiveVolumeMl, 0).toFixed(6)
  );

  if (sumColonies === 0) {
    const dl = (1 / sumEffectiveVolumeMl) * 100;
    return {
      includedRows,
      sumColonies: 0,
      sumEffectiveVolumeMl,
      compositeUfcPer100Ml: 0,
      formattedResult: `< ${formatCfuValue(dl)} UFC/100 mL`,
      ruleApplied:
        "Standard Methods (APHA) SM 9222: (Σ colonias / Σ volúmenes filtrados) × 100",
      warnings,
    };
  }

  const compositeUfcPer100Ml = (sumColonies / sumEffectiveVolumeMl) * 100;
  const estTag = selectedMode === "non_tntc" ? " (Est.)" : "";
  const formattedResult = `${formatCfuValue(compositeUfcPer100Ml)} UFC/100 mL${estTag}`;

  return {
    includedRows,
    sumColonies,
    sumEffectiveVolumeMl,
    compositeUfcPer100Ml,
    formattedResult,
    ruleApplied: `Standard Methods (APHA) SM 9222: (${sumColonies} colonias / ${Number(
      sumEffectiveVolumeMl.toFixed(4)
    )} mL) × 100`,
    warnings,
  };
}

export interface OfficialFilterEvaluation {
  slotIndex: number;
  label: string;
  factor: number;
  volumeMl: number;
  originalVolumeMl: number;
  effectiveVolumeMl: number;
  calculation: CalculationSummary;
  selectedForReport: boolean;
  inIdealRange: boolean;
  isTntc: boolean;
  selectionReason: string;
}

export interface OfficialMultiFilterReport {
  methodId: MicrobiologyMethodId;
  filters: OfficialFilterEvaluation[];
  selectedFilterIndices: number[];
  selectedSummaryLabel: string;
  selectionMode: "ideal_single" | "ideal_composite" | "estimated_composite" | "estimated_closest" | "below_detection" | "tntc";
  selectionCriterionNote: string;
  countsByCategory: Record<ColonyCategory, number>;
  autoCountsByCategory: Record<ColonyCategory, number> | null;
  autoTotal: number | null;
  ecoliCount: number;
  redColiformCount: number;
  totalColiformCount: number;
  fecalColiformCount: number;
  nonColiformCount: number;
  totalVisibleCount: number;
  totalEffectiveVolumeMl: number;
  primaryResultValue: number | null;
  secondaryResultValue: number | null;
  formattedPrimaryResult: string;
  formattedSecondaryResult: string | null;
  primaryFormulaApplied: string;
  secondaryFormulaApplied: string | null;
  validityStatus: ValidityStatus;
  validityNotes: string[];
  chartCalculation: CalculationSummary;
  interactiveChangesMade: boolean;
  manualDelta: number;
}

/**
 * Computes ONE deterministic official microbiology report across all filter slots
 * strictly following APHA SM 9222 B / 9222 J, EPA Method 10029, and 40 CFR Part 141.
 *
 * Critical invariant: Both Total Coliforms and E. coli are ALWAYS computed from the
 * EXACT SAME statistically selected filter set S, guaranteeing 0 <= E. coli <= Total Coliforms
 * and identical official output regardless of which filter tab is active in the UI.
 */
export function computeOfficialMultiFilterReport(
  methodId: MicrobiologyMethodId,
  slots: FilterAnalysisSlot[],
  metadata: SampleMetadata
): OfficialMultiFilterReport {
  const protocol = MICROBIOLOGY_PROTOCOLS[methodId];

  // Recompute fresh per-slot calculations from raw markers so cached/stale text never leaks
  const evaluated = slots.map((slot, idx) => {
    const slotMeta: SampleMetadata = {
      ...metadata,
      filteredVolumeMl: slot.volumeMl,
      dilutionFactor: slot.factor,
    };
    const calc = calculateColonyMetrics(
      methodId,
      slot.markers,
      slotMeta,
      slot.roi,
      slot.exclusionZones,
      slot.autoSnapshot
    );
    const originalVolumeMl = Number(
      (clampFilteredVolumeMl(slot.volumeMl) / Math.max(1, slot.factor)).toFixed(6)
    );
    const primaryCount =
      methodId === "m-coliblue24"
        ? calc.totalColiformCount
        : calc.fecalColiformCount;
    const isTntc =
      Boolean(metadata.confluentGrowth) ||
      calc.totalVisibleCount > protocol.tntcTotalThreshold;
    const inIdealRange =
      !isTntc &&
      primaryCount >= protocol.idealMinCount &&
      primaryCount <= protocol.idealMaxCount;

    return {
      slot,
      slotIndex: idx,
      label: `Filtro ${idx + 1} (${slot.volumeMl} mL · 1:${slot.factor})`,
      originalVolumeMl,
      effectiveVolumeMl: calc.effectiveVolumeMl,
      primaryCount,
      calc,
      isTntc,
      inIdealRange,
    };
  });

  if (evaluated.length === 0) {
    const emptyCalc = calculateColonyMetrics(
      methodId,
      [],
      metadata,
      { cx: 0.5, cy: 0.5, radius: 0.41, rimExclusionPct: 0, plateDiameterMm: 47 },
      [],
      null
    );
    return {
      methodId,
      filters: [],
      selectedFilterIndices: [],
      selectedSummaryLabel: "Sin filtros",
      selectionMode: "below_detection",
      selectionCriterionNote: "No existen filtros cargados para consolidar.",
      countsByCategory: emptyCalc.countsByCategory,
      autoCountsByCategory: null,
      autoTotal: null,
      ecoliCount: 0,
      redColiformCount: 0,
      totalColiformCount: 0,
      fecalColiformCount: 0,
      nonColiformCount: 0,
      totalVisibleCount: 0,
      totalEffectiveVolumeMl: emptyCalc.effectiveVolumeMl,
      primaryResultValue: 0,
      secondaryResultValue: methodId === "m-coliblue24" ? 0 : null,
      formattedPrimaryResult: emptyCalc.formattedPrimaryResult,
      formattedSecondaryResult: emptyCalc.formattedSecondaryResult,
      primaryFormulaApplied: emptyCalc.formulaApplied,
      secondaryFormulaApplied: null,
      validityStatus: emptyCalc.validityStatus,
      validityNotes: emptyCalc.validityNotes,
      chartCalculation: emptyCalc,
      interactiveChangesMade: false,
      manualDelta: 0,
    };
  }

  const idealOnes = evaluated.filter((e) => e.inIdealRange);
  const nonTntcOnes = evaluated.filter((e) => !e.isTntc);

  let selected: typeof evaluated = [];
  let selectionMode: OfficialMultiFilterReport["selectionMode"] = "ideal_single";
  let selectionCriterionNote = "";

  if (idealOnes.length > 0) {
    selected = idealOnes;
    if (idealOnes.length === 1) {
      selectionMode = "ideal_single";
      const s = idealOnes[0];
      selectionCriterionNote = `Selección normativa APHA SM 9222 B / ${protocol.shortName}: ${s.label} seleccionado por cumplir el rango estadístico óptimo (${protocol.idealMinCount}–${protocol.idealMaxCount} UFC por filtro: ${s.primaryCount} colonias). Ambos resultados (${protocol.primaryLabel}${methodId === "m-coliblue24" ? " y E. coli" : ""}) provienen de este mismo filtro.`;
    } else {
      selectionMode = "ideal_composite";
      selectionCriterionNote = `Promedio ponderado APHA SM 9222 B (Ec. B): ${idealOnes.length} filtros (${idealOnes.map((s) => `Filtro ${s.slotIndex + 1}`).join(" + ")}) cumplen el rango óptimo (${protocol.idealMinCount}–${protocol.idealMaxCount} UFC); se suman colonias y volúmenes filtrados del mismo conjunto para garantizar coherencia estadística (E. coli ≤ Coliformes Totales).`;
    }
  } else if (nonTntcOnes.length > 0) {
    const anyPositive = nonTntcOnes.some((e) => e.primaryCount > 0);
    if (!anyPositive) {
      selected = nonTntcOnes;
      selectionMode = "below_detection";
      selectionCriterionNote = `Ningún filtro presentó colonias objetivo (0 UFC). Se reporta bajo límite de detección utilizando el volumen total filtrado (${Number(nonTntcOnes.reduce((a, e) => a + e.effectiveVolumeMl, 0).toFixed(4))} mL) conforme a APHA SM 9222.`;
    } else {
      const allAboveIdeal = nonTntcOnes.every(
        (e) => e.primaryCount > protocol.idealMaxCount
      );
      if (allAboveIdeal) {
        // Pick the non-TNTC filter closest to ideal upper bound (lowest crowding / smallest count > idealMax)
        const closest = [...nonTntcOnes].sort(
          (a, b) => a.primaryCount - b.primaryCount
        )[0];
        selected = [closest];
        selectionMode = "estimated_closest";
        selectionCriterionNote = `Ningún filtro cayó en el rango óptimo (${protocol.idealMinCount}–${protocol.idealMaxCount} UFC) y todos superaron ${protocol.idealMaxCount} UFC (≤200). Conforme a APHA SM 9222 B, se selecciona el filtro más cercano al rango óptimo (${closest.label}: ${closest.primaryCount} colonias) como conteo estimado (E).`;
      } else {
        selected = nonTntcOnes;
        selectionMode = "estimated_composite";
        selectionCriterionNote = `Ningún filtro cayó en el rango óptimo (${protocol.idealMinCount}–${protocol.idealMaxCount} UFC). Conforme a APHA SM 9222 B, se aplica promedio ponderado (Σ colonias / Σ volúmenes) sobre los filtros no-TNTC como conteo estimado (E).`;
      }
    }
  } else {
    // All filters TNTC or confluent -> select the most diluted (smallest volume)
    const mostDiluted = [...evaluated].sort(
      (a, b) => a.effectiveVolumeMl - b.effectiveVolumeMl
    )[0];
    selected = [mostDiluted];
    selectionMode = "tntc";
    selectionCriterionNote = `Todos los filtros superaron el umbral TNTC (> ${protocol.tntcTotalThreshold} colonias por filtro 47 mm, 40 CFR Part 141). Se reporta TNTC tomando el filtro de menor volumen filtrado (${mostDiluted.label}).`;
  }

  const selectedIndices = selected.map((s) => s.slotIndex);
  const selectedSet = new Set(selectedIndices);

  const filters: OfficialFilterEvaluation[] = evaluated.map((e) => {
    const isSel = selectedSet.has(e.slotIndex);
    let reason = "";
    if (isSel) {
      if (selectionMode === "ideal_single" || selectionMode === "ideal_composite") {
        reason = `Seleccionado para Reporte Oficial · Cumple rango óptimo (${protocol.idealMinCount}–${protocol.idealMaxCount} UFC)`;
      } else if (selectionMode === "below_detection") {
        reason = "Seleccionado para Reporte Oficial · Sin colonias objetivo (Límite de detección)";
      } else if (selectionMode === "tntc") {
        reason = "Seleccionado para Reporte TNTC (menor volumen filtrado)";
      } else {
        reason = "Seleccionado para Reporte Oficial · Conteo Estimado (E)";
      }
    } else if (e.isTntc) {
      reason = `Excluido del cálculo final · TNTC (> ${protocol.tntcTotalThreshold} colonias)`;
    } else if (e.primaryCount > protocol.idealMaxCount) {
      reason = `Trazabilidad · Fuera de rango óptimo (> ${protocol.idealMaxCount} UFC)`;
    } else {
      reason = `Trazabilidad · Fuera de rango óptimo (< ${protocol.idealMinCount} UFC)`;
    }

    return {
      slotIndex: e.slotIndex,
      label: e.label,
      factor: e.slot.factor,
      volumeMl: e.slot.volumeMl,
      originalVolumeMl: e.originalVolumeMl,
      effectiveVolumeMl: e.effectiveVolumeMl,
      calculation: e.calc,
      selectedForReport: isSel,
      inIdealRange: e.inIdealRange,
      isTntc: e.isTntc,
      selectionReason: reason,
    };
  });

  const countsByCategory: Record<ColonyCategory, number> = {
    ecoli: 0,
    coliform_red: 0,
    fecal_blue: 0,
    non_coliform: 0,
  };
  let totalVisibleCount = 0;
  let totalEffectiveVolumeMl = 0;
  let hasAllAuto = true;
  const autoCountsByCategory: Record<ColonyCategory, number> = {
    ecoli: 0,
    coliform_red: 0,
    fecal_blue: 0,
    non_coliform: 0,
  };
  let autoTotal = 0;

  for (const s of selected) {
    countsByCategory.ecoli += s.calc.countsByCategory.ecoli;
    countsByCategory.coliform_red += s.calc.countsByCategory.coliform_red;
    countsByCategory.fecal_blue += s.calc.countsByCategory.fecal_blue;
    countsByCategory.non_coliform += s.calc.countsByCategory.non_coliform;
    totalVisibleCount += s.calc.totalVisibleCount;
    totalEffectiveVolumeMl += s.effectiveVolumeMl;
    if (s.slot.autoSnapshot) {
      autoCountsByCategory.ecoli += s.slot.autoSnapshot.countsByCategory.ecoli ?? 0;
      autoCountsByCategory.coliform_red +=
        s.slot.autoSnapshot.countsByCategory.coliform_red ?? 0;
      autoCountsByCategory.fecal_blue +=
        s.slot.autoSnapshot.countsByCategory.fecal_blue ?? 0;
      autoCountsByCategory.non_coliform +=
        s.slot.autoSnapshot.countsByCategory.non_coliform ?? 0;
      autoTotal += s.slot.autoSnapshot.totalAuto;
    } else {
      hasAllAuto = false;
    }
  }

  totalEffectiveVolumeMl = Number(Math.max(0.00001, totalEffectiveVolumeMl).toFixed(6));
  const volDisplay = Number(totalEffectiveVolumeMl.toFixed(4));
  const ecoliCount = countsByCategory.ecoli;
  const redColiformCount = countsByCategory.coliform_red;
  const totalColiformCount = ecoliCount + redColiformCount;
  const fecalColiformCount = countsByCategory.fecal_blue;
  const nonColiformCount = countsByCategory.non_coliform;
  const primaryCount =
    methodId === "m-coliblue24" ? totalColiformCount : fecalColiformCount;

  const validityStatus: ValidityStatus =
    selectionMode === "tntc"
      ? "tntc"
      : selectionMode === "below_detection"
        ? "below_detection"
        : selectionMode === "ideal_single" || selectionMode === "ideal_composite"
          ? "valid"
          : "estimated";

  let primaryResultValue: number | null = null;
  let formattedPrimaryResult = "";
  let primaryFormulaApplied = "";

  if (validityStatus === "tntc") {
    const tntcBound = (protocol.tntcTotalThreshold / totalEffectiveVolumeMl) * 100;
    formattedPrimaryResult = metadata.confluentGrowth
      ? "Crecimiento Confluente (TNTC)"
      : `TNTC (> ${formatCfuValue(tntcBound)} ${protocol.unitLabel})`;
    primaryFormulaApplied = `Standard Methods (APHA) SM 9222: > ${protocol.tntcTotalThreshold} colonias / ${volDisplay} mL × 100`;
  } else if (primaryCount === 0) {
    const dl = (1 / totalEffectiveVolumeMl) * 100;
    primaryResultValue = 0;
    formattedPrimaryResult = `< ${formatCfuValue(dl)} ${protocol.unitLabel}`;
    primaryFormulaApplied = `Standard Methods (APHA) SM 9222: (< 1 colonia / ${volDisplay} mL) × 100`;
  } else {
    primaryResultValue = Number(
      ((primaryCount * 100) / totalEffectiveVolumeMl).toFixed(4)
    );
    const prefix = validityStatus === "estimated" ? "~ " : "";
    const suffix = validityStatus === "estimated" ? " (Est.)" : "";
    formattedPrimaryResult = `${prefix}${formatCfuValue(primaryResultValue)} ${protocol.unitLabel}${suffix}`;
    primaryFormulaApplied = `${protocol.standardRef}: (${primaryCount} colonias / ${volDisplay} mL) × 100`;
  }

  let secondaryResultValue: number | null = null;
  let formattedSecondaryResult: string | null = null;
  let secondaryFormulaApplied: string | null = null;

  if (methodId === "m-coliblue24") {
    if (validityStatus === "tntc" && ecoliCount === 0) {
      formattedSecondaryResult = "TNTC / Indeterminado";
      secondaryFormulaApplied = `${protocol.standardRef}: placa confluente / TNTC (${volDisplay} mL)`;
    } else if (ecoliCount === 0) {
      const dl = (1 / totalEffectiveVolumeMl) * 100;
      secondaryResultValue = 0;
      formattedSecondaryResult = `< ${formatCfuValue(dl)} ${protocol.unitLabel}`;
      secondaryFormulaApplied = `${protocol.standardRef}: (< 1 colonia E. coli / ${volDisplay} mL) × 100`;
    } else {
      secondaryResultValue = Number(
        ((ecoliCount * 100) / totalEffectiveVolumeMl).toFixed(4)
      );
      const prefix = validityStatus === "estimated" ? "~ " : "";
      const suffix = validityStatus === "estimated" ? " (Est.)" : "";
      formattedSecondaryResult = `${prefix}${formatCfuValue(secondaryResultValue)} ${protocol.unitLabel}${suffix}`;
      secondaryFormulaApplied = `${protocol.standardRef}: (${ecoliCount} colonias E. coli / ${volDisplay} mL) × 100`;
    }
  }

  // Build unified CalculationSummary for ChartsDashboard from the EXACT selected filter(s)
  const combinedMarkers: ColonyMarker[] = selected.flatMap((s) => s.slot.markers);
  const firstSelected = selected[0];
  const combinedQuadrants: QuadrantMetrics =
    selected.length === 1
      ? firstSelected.calc.quadrants
      : (() => {
          const q1 = selected.reduce((a, s) => a + s.calc.quadrants.q1, 0);
          const q2 = selected.reduce((a, s) => a + s.calc.quadrants.q2, 0);
          const q3 = selected.reduce((a, s) => a + s.calc.quadrants.q3, 0);
          const q4 = selected.reduce((a, s) => a + s.calc.quadrants.q4, 0);
          const tot = q1 + q2 + q3 + q4;
          if (tot === 0) {
            return { q1, q2, q3, q4, chiSquare: 0, uniformityStatus: "uniforme" };
          }
          const exp = tot / 4;
          const chiSquare = Number(
            (
              ((q1 - exp) ** 2 +
                (q2 - exp) ** 2 +
                (q3 - exp) ** 2 +
                (q4 - exp) ** 2) /
              exp
            ).toFixed(2)
          );
          const uniformityStatus =
            chiSquare > 11.34
              ? "sesgada"
              : chiSquare > 7.81
                ? "moderada"
                : "uniforme";
          return { q1, q2, q3, q4, chiSquare, uniformityStatus };
        })();

  const manualDelta = hasAllAuto ? totalVisibleCount - autoTotal : 0;
  const interactiveChangesMade = hasAllAuto && manualDelta !== 0;

  const chartCalculation: CalculationSummary = {
    ...firstSelected.calc,
    countsByCategory,
    ecoliCount,
    redColiformCount,
    totalColiformCount,
    fecalColiformCount,
    nonColiformCount,
    totalVisibleCount,
    effectiveVolumeMl: totalEffectiveVolumeMl,
    primaryResultValue: primaryResultValue ?? 0,
    secondaryResultValue,
    formattedPrimaryResult,
    formattedSecondaryResult,
    formulaApplied: primaryFormulaApplied,
    validityStatus,
    validityNotes: [selectionCriterionNote],
    quadrants: combinedQuadrants,
    sizeHistogram: computeSizeHistogram(combinedMarkers),
    interactiveChangesMade,
    manualDelta,
  };

  const selectedSummaryLabel =
    selected.length === 1
      ? selected[0].label
      : selected.map((s) => `Filtro ${s.slotIndex + 1}`).join(" + ");

  return {
    methodId,
    filters,
    selectedFilterIndices: selectedIndices,
    selectedSummaryLabel,
    selectionMode,
    selectionCriterionNote,
    countsByCategory,
    autoCountsByCategory: hasAllAuto ? autoCountsByCategory : null,
    autoTotal: hasAllAuto ? autoTotal : null,
    ecoliCount,
    redColiformCount,
    totalColiformCount,
    fecalColiformCount,
    nonColiformCount,
    totalVisibleCount,
    totalEffectiveVolumeMl,
    primaryResultValue,
    secondaryResultValue,
    formattedPrimaryResult,
    formattedSecondaryResult,
    primaryFormulaApplied,
    secondaryFormulaApplied,
    validityStatus,
    validityNotes: [selectionCriterionNote],
    chartCalculation,
    interactiveChangesMade,
    manualDelta,
  };
}
