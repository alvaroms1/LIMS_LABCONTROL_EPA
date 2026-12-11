"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  History,
  Play,
  ShieldCheck,
  Sliders,
  Sparkles,
} from "lucide-react";
import type {
  AnalysisStatus,
  AuditEvent,
  AutoSnapshot,
  CalculationSummary,
  CircularROI,
  DetectionParams,
  MicrobiologyMethodId,
} from "../types";
import {
  COLONY_CATEGORY_STYLES,
  MICROBIOLOGY_PROTOCOLS,
} from "../microbiology/protocols";

interface CountingControlsPanelProps {
  methodId: MicrobiologyMethodId;
  status: AnalysisStatus;
  detectionParams: DetectionParams;
  roi: CircularROI;
  calculation: CalculationSummary;
  autoSnapshot: AutoSnapshot | null;
  auditTrail: AuditEvent[];
  detecting: boolean;
  activeFilterLabel: string;
  activeFilterConfirmed: boolean;
  confirmedFiltersCount: number;
  totalFiltersCount: number;
  allFiltersConfirmed: boolean;
  onConfirmCurrentFilter: () => void;
  onGoToOtherFilter?: () => void;
  onChangeParams: (next: DetectionParams) => void;
  onApplyDetectionPreset?: (next: DetectionParams) => void;
  onChangeRimExclusion: (pct: number) => void;
  onRunAutoDetect: () => void;
  onClearMarkers: () => void;
  onOpenReport: () => void;
}

export function CountingControlsPanel({
  methodId,
  status,
  detectionParams,
  roi,
  calculation,
  autoSnapshot,
  auditTrail,
  detecting,
  activeFilterLabel,
  activeFilterConfirmed,
  confirmedFiltersCount,
  totalFiltersCount,
  allFiltersConfirmed,
  onConfirmCurrentFilter,
  onGoToOtherFilter,
  onChangeParams,
  onApplyDetectionPreset,
  onChangeRimExclusion,
  onRunAutoDetect,
  onClearMarkers,
  onOpenReport,
}: CountingControlsPanelProps) {
  const protocol = MICROBIOLOGY_PROTOCOLS[methodId];
  const locked = status === "approved";
  const engineDisabled = locked || activeFilterConfirmed;
  const [showAudit, setShowAudit] = useState(false);
  const [checkedForLabel, setCheckedForLabel] = useState<string | null>(null);
  const isHumanChecked =
    activeFilterConfirmed || checkedForLabel === activeFilterLabel;

  const validityBadge =
    calculation.validityStatus === "valid"
      ? {
          bg: "bg-emerald-50 border-emerald-200 text-emerald-800",
          label: "Conteo Válido",
        }
      : calculation.validityStatus === "estimated"
        ? {
            bg: "bg-amber-50 border-amber-200 text-amber-800",
            label: "Conteo Estimado (E)",
          }
        : calculation.validityStatus === "below_detection"
          ? {
              bg: "bg-sky-50 border-sky-200 text-sky-800",
              label: "Bajo Límite de Detección",
            }
          : {
              bg: "bg-rose-50 border-rose-200 text-rose-800",
              label: "TNTC / MNPC (>Límite)",
            };

  return (
    <div className="flex flex-col gap-4">
      {/* Live Result Summary Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              {protocol.primaryLabel}
            </p>
            <p className="font-mono-code mt-1 text-2xl font-extrabold text-slate-900">
              {calculation.formattedPrimaryResult}
            </p>
            {calculation.formattedSecondaryResult && (
              <p className="mt-1 text-xs font-semibold text-blue-700">
                E. coli: {calculation.formattedSecondaryResult}
              </p>
            )}
          </div>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold ${validityBadge.bg}`}
          >
            {validityBadge.label}
          </span>
        </div>

        <p className="font-mono-code mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
          {calculation.formulaApplied}
        </p>

        {/* Breakdown Badges */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          {protocol.categories.map((cat) => {
            const st = COLONY_CATEGORY_STYLES[cat];
            return (
              <div
                key={cat}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 ${st.badgeBg}`}
              >
                <span className={`text-xs font-semibold ${st.badgeText}`}>
                  {st.shortLabel}
                </span>
                <span className={`font-mono-code text-sm font-extrabold ${st.badgeText}`}>
                  {calculation.countsByCategory[cat] ?? 0}
                </span>
              </div>
            );
          })}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <span className="text-xs font-semibold text-slate-600">
              Total Visible
            </span>
            <span className="font-mono-code text-sm font-extrabold text-slate-900">
              {calculation.totalVisibleCount}
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            Área excluida: <strong>{calculation.excludedAreaPct}%</strong>
          </span>
          <span>
            Vol. efectivo:{" "}
            <strong>{Number(calculation.effectiveVolumeMl.toFixed(3))} mL</strong>
          </span>
          <span>
            Cuadrantes χ²: <strong>{calculation.quadrants.chiSquare}</strong> (
            {calculation.quadrants.uniformityStatus})
          </span>
        </div>

        {/* Validity & Regulatory Alerts */}
        {(calculation.validityNotes.length > 0 || calculation.alerts.length > 0) && (
          <div className="mt-3 space-y-1.5">
            {calculation.validityNotes.map((note, idx) => (
              <div
                key={`vn-${idx}`}
                className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-700"
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>{note}</span>
              </div>
            ))}
            {calculation.alerts.map((al, idx) => (
              <div
                key={`al-${idx}`}
                className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-900"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>{al}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Automated Vision Detection Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Sliders className="h-4 w-4 text-emerald-600" />
            Motor de Detección Automática
          </h3>
          <div className="flex items-center gap-1.5">
            {activeFilterConfirmed && !locked && (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                Bloqueado (Verificado)
              </span>
            )}
            <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-800">
              CV v2 · CIELAB Dual
            </span>
            {autoSnapshot && (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                {autoSnapshot.durationMs} ms
              </span>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={engineDisabled || detecting}
            onClick={onRunAutoDetect}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            {detecting ? "Analizando..." : "Detectar Colonias (IA / CV)"}
          </button>
          <button
            type="button"
            disabled={engineDisabled}
            onClick={onClearMarkers}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Limpiar
          </button>
        </div>

        <div
          data-testid="detection-presets"
          className="mt-2.5 flex flex-wrap items-center gap-1.5"
        >
          {[
            {
              id: "standard",
              label: "Estándar 47 mm",
              params: {
                ...detectionParams,
                sensitivity: 58,
                minDiameterMm: 0.45,
                maxDiameterMm: 5.5,
                minCircularity: 0.35,
                splitTouching: true,
                gridSuppression: 55,
              },
            },
            {
              id: "high-density",
              label: "Alta Densidad",
              params: {
                ...detectionParams,
                sensitivity: 68,
                minDiameterMm: 0.35,
                maxDiameterMm: 4.8,
                minCircularity: 0.34,
                splitTouching: true,
                gridSuppression: 65,
              },
            },
            {
              id: "micro",
              label: "Micro-Colonias",
              params: {
                ...detectionParams,
                sensitivity: 78,
                minDiameterMm: 0.3,
                maxDiameterMm: 5.0,
                minCircularity: 0.32,
                splitTouching: true,
                gridSuppression: 60,
              },
            },
          ].map((preset) => {
            const isActive =
              detectionParams.sensitivity === preset.params.sensitivity &&
              detectionParams.minDiameterMm === preset.params.minDiameterMm;
            return (
              <button
                key={preset.id}
                data-testid={`preset-${preset.id}`}
                type="button"
                disabled={engineDisabled || detecting}
                onClick={() =>
                  onApplyDetectionPreset
                    ? onApplyDetectionPreset(preset.params)
                    : onChangeParams(preset.params)
                }
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  isActive
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3.5 space-y-3">
          <div>
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-slate-700">Sensibilidad Cromática</span>
              <span className="font-mono-code font-semibold text-slate-700">
                {detectionParams.sensitivity}%
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={95}
              disabled={engineDisabled}
              value={detectionParams.sensitivity}
              onChange={(e) =>
                onChangeParams({ ...detectionParams, sensitivity: Number(e.target.value) })
              }
              className="h-2 w-full accent-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-slate-700">Diám. mín.</span>
                <span className="font-mono-code text-[11px]">
                  {detectionParams.minDiameterMm} mm
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={2.0}
                step={0.05}
                disabled={engineDisabled}
                value={detectionParams.minDiameterMm}
                onChange={(e) =>
                  onChangeParams({
                    ...detectionParams,
                    minDiameterMm: Number(e.target.value),
                  })
                }
                className="h-2 w-full accent-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-slate-700">Diám. máx.</span>
                <span className="font-mono-code text-[11px]">
                  {detectionParams.maxDiameterMm} mm
                </span>
              </div>
              <input
                type="range"
                min={2.0}
                max={12.0}
                step={0.5}
                disabled={engineDisabled}
                value={detectionParams.maxDiameterMm}
                onChange={(e) =>
                  onChangeParams({
                    ...detectionParams,
                    maxDiameterMm: Number(e.target.value),
                  })
                }
                className="h-2 w-full accent-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-slate-700">Circularidad mín.</span>
                <span className="font-mono-code text-[11px]">
                  {detectionParams.minCircularity}
                </span>
              </div>
              <input
                type="range"
                min={0.15}
                max={0.85}
                step={0.05}
                disabled={engineDisabled}
                value={detectionParams.minCircularity}
                onChange={(e) =>
                  onChangeParams({
                    ...detectionParams,
                    minCircularity: Number(e.target.value),
                  })
                }
                className="h-2 w-full accent-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-slate-700">Exclusión borde</span>
                <span className="font-mono-code text-[11px]">
                  {roi.rimExclusionPct.toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={15}
                step={0.5}
                disabled={engineDisabled}
                value={roi.rimExclusionPct}
                onChange={(e) => onChangeRimExclusion(Number(e.target.value))}
                className="h-2 w-full accent-sky-600 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                disabled={engineDisabled}
                checked={detectionParams.splitTouching}
                onChange={(e) =>
                  onChangeParams({
                    ...detectionParams,
                    splitTouching: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
              />
              Separar colonias unidas (Watershed)
            </label>

            {protocol.hasGrid47mm && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">
                <Sparkles className="h-3 w-3 text-emerald-600" />
                Supresión rejilla 47 mm: {detectionParams.gridSuppression}%
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Verificación y Confirmación Humana por Filtro */}
      <div
        data-testid="human-confirmation-box"
        className={`rounded-2xl border p-4 shadow-sm ${
          activeFilterConfirmed
            ? "border-emerald-300 bg-emerald-50/50"
            : "border-amber-200 bg-amber-50/50"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <CheckCircle2
              className={`h-4 w-4 ${
                activeFilterConfirmed ? "text-emerald-600" : "text-amber-600"
              }`}
            />
            Verificación Humana — {activeFilterLabel}
          </h3>
          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-700 shadow-xs">
            {confirmedFiltersCount}/{totalFiltersCount} confirmados
          </span>
        </div>

        {activeFilterConfirmed ? (
          <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            Conteo verificado y confirmado humanamente para {activeFilterLabel}.
          </div>
        ) : (
          <div className="mt-2.5 space-y-2.5">
            <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-amber-200/80 bg-white px-3 py-2 text-xs text-slate-700">
              <input
                data-testid="chk-human-confirm"
                type="checkbox"
                disabled={locked}
                checked={isHumanChecked}
                onChange={(e) =>
                  setCheckedForLabel(e.target.checked ? activeFilterLabel : null)
                }
                className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
              />
              <span>
                Confirmo humanamente que verifiqué las colonias detectadas y manuales de{" "}
                <strong>{activeFilterLabel}</strong> y que el conteo es exacto.
              </span>
            </label>
            <button
              data-testid="btn-confirm-human-filter"
              type="button"
              disabled={locked || !isHumanChecked}
              onClick={() => {
                setCheckedForLabel(null);
                onConfirmCurrentFilter();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CheckCircle2 className="h-4 w-4" />
              Confirmar Humanamente Conteo ({activeFilterLabel})
            </button>
          </div>
        )}
      </div>

      {/* ISO/IEC 17025 Human-in-the-loop Workflow & Audit Log */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Aprobación ISO/IEC 17025
          </h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              status === "approved"
                ? "bg-emerald-100 text-emerald-800"
                : status === "review"
                  ? "bg-sky-100 text-sky-800"
                  : "bg-slate-100 text-slate-700"
            }`}
          >
            {status === "approved"
              ? "Aprobado y Bloqueado"
              : status === "review"
                ? "En Revisión"
                : "Borrador"}
          </span>
        </div>

        {!allFiltersConfirmed && (
          <div
            data-testid="confirm-all-required-note"
            className={`mt-2.5 rounded-xl border px-3 py-2 text-[11px] font-semibold ${
              activeFilterConfirmed
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            {activeFilterConfirmed
              ? `Lectura aprobada para ${activeFilterLabel} (${confirmedFiltersCount}/${totalFiltersCount}). Continúe con el otro filtro para generar el informe final.`
              : `Pendiente aprobar la lectura de ${activeFilterLabel} (${confirmedFiltersCount}/${totalFiltersCount} confirmados).`}
          </div>
        )}

        {calculation.interactiveChangesMade && (
          <div className="mt-2.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] font-medium text-sky-900">
            <strong>{"<<Cambios interactivos realizados>>"}</strong> El analista
            ajustó el conteo automático (Δ {calculation.manualDelta >= 0 ? "+" : ""}
            {calculation.manualDelta} colonias). Queda registrado en bitácora.
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {!allFiltersConfirmed ? (
            <>
              <button
                data-testid="btn-approve-filter-reading"
                type="button"
                disabled={true}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <CheckCircle2 className="h-4 w-4" />
                {activeFilterConfirmed
                  ? `Lectura Aprobada ✓ (${activeFilterLabel.split("·")[0].trim()})`
                  : `Aprobar Lectura ${activeFilterLabel.split("·")[0].trim()}`}
              </button>
              {totalFiltersCount > 1 && onGoToOtherFilter && (
                <button
                  data-testid="btn-go-other-filter"
                  type="button"
                  disabled={!activeFilterConfirmed}
                  onClick={onGoToOtherFilter}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-600 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Ir al Otro Filtro →
                </button>
              )}
            </>
          ) : (
            <>
              <button
                data-testid="btn-open-report"
                type="button"
                onClick={onOpenReport}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                Ver Reporte Final
              </button>
              {status !== "draft" && (
                <span className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-800">
                  <ClipboardCheck className="h-4 w-4" />
                  Enviado a Revisión ✓
                </span>
              )}
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowAudit((v) => !v)}
          className="mt-3 flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          <span className="inline-flex items-center gap-1.5">
            <History className="h-3.5 w-3.5 text-slate-500" />
            Bitácora de Auditoría ({auditTrail.length} eventos)
          </span>
          <span>{showAudit ? "Ocultar" : "Mostrar"}</span>
        </button>

        {showAudit && (
          <div className="mt-2 max-h-44 space-y-1.5 overflow-y-auto pr-1">
            {[...auditTrail].reverse().map((ev) => (
              <div
                key={ev.id}
                className="rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-[11px]"
              >
                <div className="flex items-center justify-between text-slate-500">
                  <span className="font-bold text-slate-700">{ev.action}</span>
                  <span>
                    {new Date(ev.timestampIso).toLocaleTimeString("es-CO", {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </span>
                </div>
                <p className="text-slate-700">{ev.details}</p>
                <p className="text-[10px] text-slate-400">Por: {ev.actor}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
