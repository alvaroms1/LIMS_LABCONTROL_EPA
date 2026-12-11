import type { AnalysisRecord } from "../types";
import { computeOfficialMultiFilterReport } from "../microbiology/calculator";
import { MICROBIOLOGY_PROTOCOLS } from "../microbiology/protocols";
import { getNormalizedFilterSlots } from "./filterSlots";
import { STATION_CATEGORY_META } from "./stationCodes";

function csvEscape(value: string | number | boolean | null | undefined): string {
  const str = value == null ? "" : String(value);
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildRecordsCsv(records: AnalysisRecord[]): string {
  const headers = [
    "Codigo_Analisis",
    "Codigo_Item_Ensayo",
    "ID_Monitoreo",
    "Codigo_Unico_Monitoreo",
    "Tipo_Estacion",
    "Estacion",
    "Matriz_Item_Ensayo",
    "Tipo_QC",
    "Metodo",
    "Normativa",
    "Estado_ISO17025",
    "Validez_Normativa",
    "Volumen_Filtrado_Item_mL",
    "Cantidad_Diluciones",
    "Factor_Dilucion",
    "Area_Excluida_Pct",
    "Volumen_Efectivo_mL",
    "Conteo_E_coli",
    "Conteo_Coliformes_Rojas",
    "Conteo_Coliformes_Totales_o_Fecales",
    "Conteo_No_Coliformes",
    "Total_Visible_Placa",
    "Resultado_Principal",
    "Resultado_E_coli",
    "Unidad",
    "Cambios_Interactivos",
    "Delta_Manual_vs_IA",
    "Analista",
    "Revisor",
    "Lote_Medio",
    "Temp_Incubacion_C",
    "Horas_Incubacion",
    "Holding_Time_Conforme",
    "Hash_Integridad",
    "Fecha_Creacion",
    "Fecha_Aprobacion",
  ];

  const rows = records.map((r) => {
    const proto = MICROBIOLOGY_PROTOCOLS[r.methodId];
    const official = computeOfficialMultiFilterReport(
      r.methodId,
      getNormalizedFilterSlots(r),
      r.metadata
    );
    const targetPrimary =
      r.methodId === "m-coliblue24"
        ? official.totalColiformCount
        : official.fecalColiformCount;

    return [
      r.metadata.analysisCode,
      r.metadata.sampleCode,
      r.metadata.monitoringId,
      r.metadata.monitoringUniqueCode,
      r.metadata.stationCategory
        ? STATION_CATEGORY_META[r.metadata.stationCategory].shortLabel
        : "",
      r.metadata.stationName,
      r.metadata.matrixType,
      r.metadata.qcType,
      proto.shortName,
      proto.standardRef,
      r.status.toUpperCase(),
      official.validityStatus.toUpperCase(),
      r.metadata.filteredVolumeMl,
      r.metadata.dilutionCount,
      r.metadata.dilutionFactor,
      official.chartCalculation.excludedAreaPct,
      official.totalEffectiveVolumeMl,
      official.ecoliCount,
      official.redColiformCount,
      targetPrimary,
      official.nonColiformCount,
      official.totalVisibleCount,
      official.formattedPrimaryResult,
      official.formattedSecondaryResult ?? "",
      official.chartCalculation.unitLabel,
      official.interactiveChangesMade ? "SI" : "NO",
      official.manualDelta,
      r.metadata.analystName,
      r.metadata.reviewerName,
      r.metadata.incubatorCalibrationCode || r.metadata.mediaLot,
      r.metadata.incubationTempC,
      r.metadata.incubationHours,
      official.chartCalculation.holdingTime.withinHoldingTime ? "CONFORME" : "FUERA_RANGO",
      r.integrityHash,
      r.createdAt,
      r.approvedAt ?? "",
    ]
      .map(csvEscape)
      .join(",");
  });

  // UTF-8 BOM for direct Spanish Excel compatibility
  return "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
}

/**
 * Neutral Control-Lab EPActg integration JSON payload (ready for LIMS ingestion).
 */
export function buildControlLabExportJson(records: AnalysisRecord[]): string {
  const payload = {
    schema: "control-lab-epactg.microbiology.colony-counter.v1",
    exportedAt: new Date().toISOString(),
    institution: "Establecimiento Público Ambiental EPA Cartagena",
    accreditationRef: "ISO/IEC 17025:2017",
    totalRecords: records.length,
    records: records.map((r) => {
      const official = computeOfficialMultiFilterReport(
        r.methodId,
        getNormalizedFilterSlots(r),
        r.metadata
      );
      return {
        id: r.id,
        analysisCode: r.metadata.analysisCode,
        testItemCode: r.metadata.sampleCode,
        sampleCode: r.metadata.sampleCode,
        monitoringId: r.metadata.monitoringId,
        monitoringUniqueCode: r.metadata.monitoringUniqueCode,
        stationCategory: r.metadata.stationCategory ?? null,
        stationName: r.metadata.stationName,
        matrixType: r.metadata.matrixType,
        qcType: r.metadata.qcType,
        method: {
          id: r.methodId,
          name: MICROBIOLOGY_PROTOCOLS[r.methodId].name,
          standardRef: MICROBIOLOGY_PROTOCOLS[r.methodId].standardRef,
        },
        status: r.status,
        metadata: r.metadata,
        officialReport: {
          selectedSummaryLabel: official.selectedSummaryLabel,
          selectionMode: official.selectionMode,
          selectionCriterionNote: official.selectionCriterionNote,
          formattedPrimaryResult: official.formattedPrimaryResult,
          formattedSecondaryResult: official.formattedSecondaryResult,
          primaryResultValue: official.primaryResultValue,
          secondaryResultValue: official.secondaryResultValue,
          totalColiformCount: official.totalColiformCount,
          ecoliCount: official.ecoliCount,
          redColiformCount: official.redColiformCount,
          totalEffectiveVolumeMl: official.totalEffectiveVolumeMl,
          validityStatus: official.validityStatus,
        },
        roi: r.roi,
        exclusionZones: r.exclusionZones,
        enhancements: r.enhancements,
        detectionParams: r.detectionParams,
        autoSnapshot: r.autoSnapshot,
        calculation: official.chartCalculation,
        markersCount: official.totalVisibleCount,
        markers: r.markers,
        auditTrail: r.auditTrail,
        integrityHash: r.integrityHash,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        approvedAt: r.approvedAt,
      };
    }),
  };
  return JSON.stringify(payload, null, 2);
}

export function triggerFileDownload(
  content: string | Blob,
  filename: string,
  mimeType = "text/plain;charset=utf-8"
): void {
  const blob =
    content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
