"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  FileJson,
  FileSpreadsheet,
  Printer,
  ShieldCheck,
} from "lucide-react";
import type { AnalysisRecord } from "../types";
import {
  COLONY_CATEGORY_STYLES,
  MICROBIOLOGY_PROTOCOLS,
} from "../microbiology/protocols";
import { generateQrSvgString } from "../utils/codesAndCrypto";
import {
  buildControlLabExportJson,
  buildRecordsCsv,
  triggerFileDownload,
} from "../utils/exporters";
import { computeOfficialMultiFilterReport } from "../microbiology/calculator";
import { getNormalizedFilterSlots } from "../utils/filterSlots";
import { ChartsDashboard } from "./ChartsDashboard";

interface ReportViewProps {
  record: AnalysisRecord;
  onBackToEditor: () => void;
  onSubmitReview?: () => Promise<void> | void;
  canApprove?: boolean;
  onApprove?: () => Promise<void> | void;
}

export function ReportView({
  record,
  onBackToEditor,
  onSubmitReview,
  canApprove = false,
  onApprove,
}: ReportViewProps) {
  const protocol = MICROBIOLOGY_PROTOCOLS[record.methodId];
  const [qrSvg, setQrSvg] = useState<string>("");
  const [signatureQrSvg, setSignatureQrSvg] = useState<string>("");
  const [confirmReviewOpen, setConfirmReviewOpen] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [approving, setApproving] = useState(false);

  const slots = getNormalizedFilterSlots(record);
  const officialReport = computeOfficialMultiFilterReport(
    record.methodId,
    slots,
    record.metadata
  );
  const analysisDisplayName =
    record.methodId === "m-coliblue24"
      ? "Cálculo de Coliformes Totales y E. coli"
      : "Cálculo de Coliformes Termotolerantes";

  useEffect(() => {
    let active = true;
    const qrPayload = JSON.stringify({
      code: record.metadata.analysisCode,
      sample: record.metadata.sampleCode,
      method: protocol.shortName,
      result: officialReport.formattedPrimaryResult,
      ecoli: officialReport.formattedSecondaryResult,
      selectedFilters: officialReport.selectedSummaryLabel,
      hash: record.integrityHash.slice(0, 16),
      status: record.status,
    });
    generateQrSvgString(qrPayload)
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => undefined);

    const sigPayload = JSON.stringify({
      tipo: "FIRMA_ELECTRONICA_LABCAM_EPA",
      codigo: record.metadata.analysisCode,
      item: record.metadata.sampleCode,
      analista: record.metadata.analystName || "Usuario Control-Lab (Sesión Activa)",
      fecha: record.updatedAt,
      resultado: officialReport.formattedPrimaryResult,
      ecoli: officialReport.formattedSecondaryResult,
      sha256: record.integrityHash,
    });
    generateQrSvgString(sigPayload)
      .then((svg) => {
        if (active) setSignatureQrSvg(svg);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [
    record.metadata.analysisCode,
    record.metadata.sampleCode,
    record.metadata.analystName,
    record.updatedAt,
    record.integrityHash,
    record.status,
    protocol.shortName,
    officialReport.formattedPrimaryResult,
    officialReport.formattedSecondaryResult,
    officialReport.selectedSummaryLabel,
  ]);

  const handleExportCsv = () => {
    const csv = buildRecordsCsv([record]);
    triggerFileDownload(
      csv,
      `${record.metadata.analysisCode}.csv`,
      "text/csv;charset=utf-8"
    );
  };

  const handleExportJson = () => {
    const json = buildControlLabExportJson([record]);
    triggerFileDownload(
      json,
      `${record.metadata.analysisCode}_controllab.json`,
      "application/json;charset=utf-8"
    );
  };

  return (
    <div className="space-y-4">
      {/* Action Bar (hidden when printing) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToEditor}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            ← Volver al Conteo
          </button>
          <span className="font-mono-code rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
            {record.metadata.analysisCode}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-sky-600" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileJson className="h-4 w-4 text-indigo-600" />
            JSON Control-Lab
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <Printer className="h-4 w-4" />
            Imprimir / Guardar PDF
          </button>
        </div>
      </div>

      {/* Printable ISO/IEC 17025 Report Sheet */}
      <div className="print-container mx-auto max-w-5xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 print:space-y-3">
        {/* Institutional Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-emerald-600 pb-4 print:flex-nowrap print:items-center print:gap-2 print:pb-2.5">
          <div className="flex items-center gap-3.5 print:gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-epa.png"
              alt="Logo EPA Cartagena"
              className="h-14 w-auto object-contain print:h-11"
            />
            <div>
              <p className="text-[11px] font-bold tracking-wider text-emerald-700 uppercase print:text-[9px]">
                Control-Lab EPActg • Módulo Microbiología
              </p>
              <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl print:text-base print:leading-tight">
                Reporte Técnico de Recuento de Colonias (UFC)
              </h2>
              <p className="text-xs font-bold text-emerald-800 print:text-[11px]">
                {analysisDisplayName}
              </p>
              <p className="text-xs text-slate-600 print:text-[10px]">
                Establecimiento Público Ambiental EPA Cartagena • NIT 806.013.999-2 • ISO/IEC 17025:2017
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3 print:gap-2">
            <div className="text-right">
              <p className="font-mono-code text-sm font-extrabold text-slate-900 print:text-xs">
                {record.metadata.analysisCode}
              </p>
              <p className="text-xs text-slate-500 print:text-[10px]">
                Emisión:{" "}
                {new Date(record.updatedAt).toLocaleString("es-CO", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </p>
              <span
                className={`mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold print:px-2 print:text-[9px] ${
                  record.status === "approved"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                <ShieldCheck className="h-3 w-3" />
                {record.status === "approved" ? "APROBADO Y SELLADO" : "BORRADOR / REVISIÓN"}
              </span>
            </div>
            {qrSvg && (
              <div
                className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white p-1 print:h-14 print:w-14 print:p-0.5"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            )}
          </div>
        </div>

        {/* Sample Metadata Table */}
        <div className="print-avoid-break grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-4 print:grid-cols-4 print:gap-x-3 print:gap-y-1.5 print:p-2.5 print:text-[10px]">
          <div>
            <p className="font-semibold text-slate-500">Código Ítem de Ensayo</p>
            <p className="font-mono-code font-bold text-slate-900">
              {record.metadata.sampleCode || "No registrado"}
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-500">Estación / Cód. Monitoreo</p>
            <p className="font-bold text-slate-900">
              {record.metadata.stationName || "No registrado"}
              {record.metadata.monitoringUniqueCode ? ` (${record.metadata.monitoringUniqueCode})` : ""}
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-500">Matriz y Control QC</p>
            <p className="font-semibold text-slate-800">
              {record.metadata.matrixType} ({record.metadata.qcType})
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-500">Protocolo / Normativa</p>
            <p className="font-bold text-emerald-800">{protocol.standardRef}</p>
          </div>
          <div>
            <p className="font-semibold text-slate-500">Volumen & Diluciones</p>
            <p className="font-mono-code font-semibold text-slate-900">
              {slots.map((s) => `${s.volumeMl} mL (1:${s.factor})`).join(" • ")}
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-500">Incubación & Cert. Calibración</p>
            <p className="font-semibold text-slate-800">
              {record.metadata.incubationTempC} °C × {record.metadata.incubationHours} h (
              {record.metadata.incubatorCalibrationCode || "N/A"})
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-500">pH y % OD (Ítem de Ensayo)</p>
            <p className="font-mono-code font-semibold text-slate-900">
              pH {record.metadata.peptonePh ?? "—"} • {record.metadata.peptoneDissolvedOxygenPct ?? "—"} % OD
            </p>
          </div>
        </div>

        {/* Official Count Result & Breakdown (Unified SM 9222 B / J Selection) */}
        <div className="print-avoid-break grid grid-cols-1 gap-4 md:grid-cols-12 print:grid-cols-12 print:gap-3">
          <div className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 md:col-span-5 print:col-span-5 print:rounded-xl print:p-3">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <p className="text-[11px] font-bold tracking-wider text-emerald-800 uppercase print:text-[10px]">
                  {protocol.primaryLabel}
                </p>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-800 shadow-xs print:text-[9px]">
                  Base: {officialReport.selectedSummaryLabel}
                </span>
              </div>
              <p
                data-testid="report-official-primary"
                className="font-mono-code mt-1 text-2xl font-extrabold text-slate-900 print:text-xl"
              >
                {officialReport.formattedPrimaryResult}
              </p>
              {officialReport.formattedSecondaryResult && (
                <p
                  data-testid="report-official-secondary"
                  className="mt-1 text-sm font-bold text-blue-700 print:mt-0.5 print:text-xs"
                >
                  E. coli: {officialReport.formattedSecondaryResult}
                </p>
              )}
              <p className="font-mono-code mt-2 text-[11px] text-slate-600 print:mt-1 print:text-[9.5px]">
                {officialReport.primaryFormulaApplied}
              </p>
            </div>
            <div className="mt-3 space-y-1 print:mt-2 print:space-y-0.5">
              {officialReport.validityNotes.map((n, i) => (
                <p key={i} className="flex items-start gap-1.5 text-xs text-slate-700 print:text-[10px]">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 print:h-3 print:w-3" />
                  <span>{n}</span>
                </p>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 md:col-span-7 print:col-span-7 print:rounded-xl">
            <div className="border-b border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[11px] font-bold text-slate-600 print:px-2.5 print:py-1 print:text-[10px]">
              Desglose Oficial Seleccionado ({officialReport.selectedSummaryLabel})
            </div>
            <table className="w-full text-left text-xs print:text-[10px]">
              <thead className="bg-slate-50 text-[11px] font-bold text-slate-600 uppercase print:text-[9.5px]">
                <tr>
                  <th className="px-3 py-2.5 print:px-2.5 print:py-1.5">Categoría de Colonia</th>
                  <th className="px-3 py-2.5 text-right print:px-2.5 print:py-1.5">Conteo IA</th>
                  <th className="px-3 py-2.5 text-right print:px-2.5 print:py-1.5">Verificado Final</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {protocol.categories.map((cat) => {
                  const st = COLONY_CATEGORY_STYLES[cat];
                  const autoVal =
                    officialReport.autoCountsByCategory?.[cat] ?? "—";
                  const finalVal = officialReport.countsByCategory[cat] ?? 0;
                  return (
                    <tr key={cat}>
                      <td className="px-3 py-2 font-semibold text-slate-800 print:px-2.5 print:py-1">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full print:h-2 print:w-2"
                            style={{ backgroundColor: st.colorHex }}
                          />
                          {st.label}
                        </span>
                      </td>
                      <td className="font-mono-code px-3 py-2 text-right text-slate-500 print:px-2.5 print:py-1">
                        {autoVal}
                      </td>
                      <td className="font-mono-code px-3 py-2 text-right font-bold text-slate-900 print:px-2.5 print:py-1">
                        {finalVal}
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-slate-50 font-bold">
                  <td className="px-3 py-2 text-slate-900 print:px-2.5 print:py-1.5">
                    Total Colonias Visibles ({officialReport.selectedSummaryLabel})
                  </td>
                  <td className="font-mono-code px-3 py-2 text-right text-slate-600 print:px-2.5 print:py-1.5">
                    {officialReport.autoTotal ?? "—"}
                  </td>
                  <td className="font-mono-code px-3 py-2 text-right text-slate-900 print:px-2.5 print:py-1.5">
                    {officialReport.totalVisibleCount}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Per-Filter Evidence (All 4 Photos when 2 filters) & Tables */}
        <div className="space-y-5 print:space-y-3">
          {slots.map((slot, slotIdx) => {
            const filterEval = officialReport.filters[slotIdx];
            const freshCalc = filterEval?.calculation ?? slot.calculation;
            const isSelected = Boolean(filterEval?.selectedForReport);
            const slotEffScale = Math.sqrt(
              Math.max(0.1, 1 - slot.roi.rimExclusionPct / 100)
            );
            const slotAspect =
              slot.imageWidth && slot.imageHeight
                ? slot.imageWidth / slot.imageHeight
                : 1;
            const slotImg =
              slot.enhancedImageDataUrl || slot.originalImageDataUrl;
            return (
              <div
                key={slot.index}
                className={`print-avoid-break space-y-3 rounded-2xl border p-4 print:space-y-2 print:rounded-xl print:p-2.5 ${
                  isSelected
                    ? "border-emerald-300 bg-emerald-50/15"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 print:pb-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xs font-extrabold text-slate-900 uppercase print:text-[11px]">
                      Filtro {slot.index + 1} · Dilución 1:{slot.factor} · {slot.volumeMl} mL
                    </h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold print:px-2 print:text-[9px] ${
                        isSelected
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {isSelected ? "✓ Seleccionado para Reporte Oficial" : "Trazabilidad"}
                    </span>
                  </div>
                  <span className="font-mono-code text-xs font-bold text-emerald-800 print:text-[11px]">
                    {freshCalc.formattedPrimaryResult}
                    {freshCalc.formattedSecondaryResult
                      ? ` • E. coli: ${freshCalc.formattedSecondaryResult}`
                      : ""}
                  </span>
                </div>
                {filterEval && (
                  <p className="text-[11px] font-medium text-slate-600 print:text-[9.5px]">
                    {filterEval.selectionReason}
                  </p>
                )}

                {/* Side-by-side Original + Processed & Verified Markers */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2 print:gap-2.5">
                  <div className="rounded-xl border border-slate-200 bg-white p-3 print:rounded-lg print:p-2">
                    <p className="mb-2 text-xs font-bold text-slate-700 print:mb-1 print:text-[10px]">
                      1. Fotografía Original (Filtro {slot.index + 1})
                    </p>
                    <div className="print-photo-box flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-slate-100 bg-slate-100">
                      <div
                        style={{ aspectRatio: String(slotAspect) }}
                        className="relative max-h-full max-w-full"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={slot.originalImageDataUrl}
                          alt={`Original Filtro ${slot.index + 1}`}
                          className="h-full w-full object-fill"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-3 print:rounded-lg print:p-2">
                    <p className="mb-2 text-xs font-bold text-slate-700 print:mb-1 print:text-[10px]">
                      2. Placa Procesada y Marcadores Verificados ({slot.markers.length})
                    </p>
                    <div className="print-photo-box flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-slate-100 bg-slate-100">
                      <div
                        style={{ aspectRatio: String(slotAspect) }}
                        className="relative max-h-full max-w-full"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={slotImg}
                          alt={`Marcadores Filtro ${slot.index + 1}`}
                          className="h-full w-full object-fill"
                        />
                        <svg
                          viewBox="0 0 1000 1000"
                          preserveAspectRatio="none"
                          className="pointer-events-none absolute inset-0 h-full w-full"
                        >
                          <circle
                            cx={slot.roi.cx * 1000}
                            cy={slot.roi.cy * 1000}
                            r={slot.roi.radius * 1000}
                            fill="none"
                            stroke="#059669"
                            strokeWidth={3}
                          />
                          {slot.roi.rimExclusionPct > 0 && (
                            <circle
                              cx={slot.roi.cx * 1000}
                              cy={slot.roi.cy * 1000}
                              r={slot.roi.radius * slotEffScale * 1000}
                              fill="none"
                              stroke="#0ea5e9"
                              strokeDasharray="10 7"
                              strokeWidth={2}
                            />
                          )}
                          {slot.markers.map((m) => {
                            const st = COLONY_CATEGORY_STYLES[m.category];
                            return (
                              <circle
                                key={m.id}
                                cx={m.x * 1000}
                                cy={m.y * 1000}
                                r={Math.max(8, m.radiusNorm * 1000 + 2)}
                                fill="none"
                                stroke={st.colorHex}
                                strokeWidth={2.5}
                              />
                            );
                          })}
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Per-Filter Count Table */}
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white print:rounded-lg">
                  <table className="w-full text-left text-xs print:text-[10px]">
                    <thead className="bg-slate-50 text-[11px] font-bold text-slate-600 uppercase print:text-[9.5px]">
                      <tr>
                        <th className="px-3 py-2 print:px-2.5 print:py-1">Categoría de Colonia</th>
                        <th className="px-3 py-2 text-right print:px-2.5 print:py-1">Conteo IA</th>
                        <th className="px-3 py-2 text-right print:px-2.5 print:py-1">Verificado Final</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {protocol.categories.map((cat) => {
                        const st = COLONY_CATEGORY_STYLES[cat];
                        const autoVal =
                          slot.autoSnapshot?.countsByCategory[cat] ?? "—";
                        const finalVal =
                          freshCalc.countsByCategory[cat] ?? 0;
                        return (
                          <tr key={cat}>
                            <td className="px-3 py-1.5 font-semibold text-slate-800 print:px-2.5 print:py-1">
                              <span className="inline-flex items-center gap-2">
                                <span
                                  className="h-2.5 w-2.5 rounded-full print:h-2 print:w-2"
                                  style={{ backgroundColor: st.colorHex }}
                                />
                                {st.label}
                              </span>
                            </td>
                            <td className="font-mono-code px-3 py-1.5 text-right text-slate-500 print:px-2.5 print:py-1">
                              {autoVal}
                            </td>
                            <td className="font-mono-code px-3 py-1.5 text-right font-bold text-slate-900 print:px-2.5 print:py-1">
                              {finalVal}
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-slate-50 font-bold">
                        <td className="px-3 py-1.5 text-slate-900 print:px-2.5 print:py-1">
                          Total Colonias Visibles (Filtro {slot.index + 1})
                        </td>
                        <td className="font-mono-code px-3 py-1.5 text-right text-slate-600 print:px-2.5 print:py-1">
                          {slot.autoSnapshot?.totalAuto ?? "—"}
                        </td>
                        <td className="font-mono-code px-3 py-1.5 text-right text-slate-900 print:px-2.5 print:py-1">
                          {freshCalc.totalVisibleCount}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>

        {/* Final Consolidated Results: Coliformes Totales & E. coli Separately (APHA SM 9222 / EPA 10029) */}
        <div className="print-avoid-break rounded-2xl border-2 border-emerald-600 bg-emerald-50/40 p-4 print:rounded-xl print:p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold tracking-wider text-emerald-900 uppercase print:text-[10.5px]">
              Resultados Finales Oficiales ({protocol.standardRef})
            </h3>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-900 print:px-2 print:text-[9px]">
              Base seleccionada: {officialReport.selectedSummaryLabel}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 print:mt-2 print:grid-cols-2 print:gap-2.5">
            <div className="rounded-xl border border-emerald-200 bg-white p-3.5 print:rounded-lg print:p-2.5">
              <p className="text-[11px] font-bold text-emerald-800 uppercase print:text-[9.5px]">
                {protocol.primaryLabel}
              </p>
              <p
                data-testid="report-final-primary"
                className="font-mono-code mt-1 text-2xl font-extrabold text-slate-900 print:mt-0.5 print:text-xl"
              >
                {officialReport.formattedPrimaryResult}
              </p>
              <p className="font-mono-code mt-1 text-[11px] text-slate-600 print:mt-0.5 print:text-[9.5px]">
                {officialReport.primaryFormulaApplied}
              </p>
            </div>

            {officialReport.formattedSecondaryResult && (
              <div className="rounded-xl border border-blue-200 bg-white p-3.5 print:rounded-lg print:p-2.5">
                <p className="text-[11px] font-bold text-blue-800 uppercase print:text-[9.5px]">
                  E. coli (Azules / Púrpura · Subconjunto de Coliformes Totales)
                </p>
                <p
                  data-testid="report-final-secondary"
                  className="font-mono-code mt-1 text-2xl font-extrabold text-blue-900 print:mt-0.5 print:text-xl"
                >
                  {officialReport.formattedSecondaryResult}
                </p>
                {officialReport.secondaryFormulaApplied && (
                  <p className="font-mono-code mt-1 text-[11px] text-slate-600 print:mt-0.5 print:text-[9.5px]">
                    {officialReport.secondaryFormulaApplied}
                  </p>
                )}
              </div>
            )}
          </div>
          <p className="mt-2.5 text-[11px] text-slate-700 print:mt-1.5 print:text-[9.5px]">
            <strong>Criterio estadístico aplicado:</strong>{" "}
            {officialReport.selectionCriterionNote}
          </p>
          <p className="mt-1 text-[11px] text-slate-600 print:mt-0.5 print:text-[9.5px]">
            <strong>Referencia bibliográfica de reporte:</strong> {protocol.standardRef} •{" "}
            {protocol.colorRuleSummary}
          </p>
        </div>

        {/* Charts (Unified Official Selected Result) */}
        <ChartsDashboard
          methodId={record.methodId}
          calculation={officialReport.chartCalculation}
          compact
        />

        {/* Electronic Signature, Integrity Hash & Signatures */}
        <div className="print-avoid-break space-y-4 border-t border-slate-200 pt-4 print:space-y-3 print:pt-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 text-[11px] text-slate-700 print:flex-nowrap print:gap-2.5 print:p-2.5 print:text-[9.5px]">
            <div className="min-w-0 flex-1 space-y-1 print:space-y-0.5">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900 uppercase print:text-[10px]">
                <ShieldCheck className="h-4 w-4 text-emerald-600 print:h-3.5 print:w-3.5" />
                Firma Electrónica de Trazabilidad · ISO/IEC 17025
              </p>
              <p>
                <strong>Firmado electrónicamente por:</strong>{" "}
                {record.metadata.analystName || "Usuario Control-Lab (Sesión Activa)"}{" "}
                •{" "}
                {new Date(record.updatedAt).toLocaleString("es-CO", {
                  dateStyle: "short",
                  timeStyle: "medium",
                })}
              </p>
              <p>
                <strong>Trazabilidad:</strong>{" "}
                {officialReport.interactiveChangesMade
                  ? `<<Cambios interactivos realizados>> (Δ manual: ${officialReport.manualDelta >= 0 ? "+" : ""}${officialReport.manualDelta})`
                  : "Conteo automático verificado sin alteración manual"}
                {" • "}
                Eventos en bitácora: {record.auditTrail.length}
              </p>
              <p className="font-mono-code break-all text-[10px] text-slate-600 print:text-[8.5px]">
                <strong>Sello Criptográfico SHA-256:</strong> {record.integrityHash}
              </p>
            </div>
            {signatureQrSvg && (
              <div className="flex shrink-0 flex-col items-center gap-1">
                <div
                  className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-emerald-200 bg-white p-1 print:h-14 print:w-14 print:p-0.5"
                  dangerouslySetInnerHTML={{ __html: signatureQrSvg }}
                />
                <span className="text-[9px] font-bold text-emerald-800 uppercase print:text-[8px]">
                  QR Firma Digital
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 pt-4 sm:grid-cols-2 print:grid-cols-2 print:gap-8 print:pt-4">
            <div className="border-t border-slate-300 pt-2 text-center text-xs print:pt-1.5 print:text-[10.5px]">
              <p className="font-bold text-slate-900">
                {record.metadata.analystName || "Usuario Control-Lab (Sesión Activa)"}
              </p>
              <p className="text-slate-500">Analista Ejecutor - LABCAM EPA</p>
            </div>
            <div className="border-t border-slate-300 pt-2 text-center text-xs print:pt-1.5 print:text-[10.5px]">
              <p className="font-bold text-slate-900">
                {record.metadata.reviewerName || "Coordinador Técnico"}
              </p>
              <p className="text-slate-500">
                Revisión y Autorización ISO/IEC 17025
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Final Submission to Technical Director Review */}
      <div className="no-print mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        {record.status === "draft" ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-700">
              <p className="font-bold text-slate-900">
                Finalización y Envío a Revisión Técnica (ISO/IEC 17025)
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Revise el informe final y envíelo a revisión y autorización del Director Técnico para guardarlo en el historial y habilitar nuevos análisis.
              </p>
            </div>
            <button
              data-testid="btn-report-submit-review"
              type="button"
              disabled={submittingReview || !onSubmitReview}
              onClick={() => setConfirmReviewOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ClipboardCheck className="h-4 w-4" />
              Enviar a Revisión
            </button>
          </div>
        ) : record.status === "review" ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              data-testid="report-submitted-banner"
              className="flex flex-1 items-center gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs font-bold text-sky-900"
            >
              <CheckCircle2 className="h-5 w-5 shrink-0 text-sky-600" />
              <span>
                Informe enviado a revisión y autorización del Director Técnico y guardado en Supabase ✓
              </span>
            </div>
            {canApprove && onApprove && (
              <button
                data-testid="btn-report-approve-lock"
                type="button"
                disabled={approving}
                onClick={async () => {
                  if (
                    !window.confirm(
                      `¿Confirma la aprobación y bloqueo definitivo (ISO/IEC 17025) del análisis ${record.metadata.analysisCode}?`
                    )
                  ) {
                    return;
                  }
                  setApproving(true);
                  try {
                    await onApprove();
                  } finally {
                    setApproving(false);
                  }
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                {approving ? "Aprobando..." : "Aprobar y Bloquear (ISO 17025)"}
              </button>
            )}
          </div>
        ) : (
          <div
            data-testid="report-approved-banner"
            className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900"
          >
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>
              Análisis aprobado y sellado definitivamente bajo ISO/IEC 17025 ({record.approvedAt ? new Date(record.approvedAt).toLocaleString("es-CO") : "Cerrado"}) ✓
            </span>
          </div>
        )}
      </div>

      {/* Confirmation Modal before Sending to Review */}
      {confirmReviewOpen && (
        <div
          data-testid="confirm-submit-review-modal"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <ShieldCheck className="h-5 w-5 text-sky-600" />
              Confirmar Envío a Revisión Técnica
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              ¿Está seguro que acepta y confirma el envío del informe{" "}
              <strong className="font-mono-code text-slate-900">
                {record.metadata.analysisCode}
              </strong>{" "}
              a revisión y autorización del Director Técnico? El informe quedará
              guardado en el historial.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={submittingReview}
                onClick={() => {
                  if (
                    window.confirm(
                      "¿Estás seguro de que deseas cancelar el envío a revisión?"
                    )
                  ) {
                    setConfirmReviewOpen(false);
                  }
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                data-testid="btn-confirm-submit-review"
                type="button"
                disabled={submittingReview}
                onClick={async () => {
                  if (!onSubmitReview) return;
                  setSubmittingReview(true);
                  try {
                    await onSubmitReview();
                    setConfirmReviewOpen(false);
                  } finally {
                    setSubmittingReview(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-sky-700 disabled:opacity-50"
              >
                <ClipboardCheck className="h-4 w-4" />
                {submittingReview
                  ? "Enviando..."
                  : "Sí, Confirmar y Enviar a Revisión"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
