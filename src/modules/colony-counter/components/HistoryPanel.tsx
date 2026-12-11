"use client";

import React, { useMemo, useState } from "react";
import {
  FileJson,
  FileSpreadsheet,
  FolderOpen,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { AnalysisRecord, MicrobiologyMethodId } from "../types";
import { computeOfficialMultiFilterReport } from "../microbiology/calculator";
import { MICROBIOLOGY_PROTOCOLS } from "../microbiology/protocols";
import { getNormalizedFilterSlots } from "../utils/filterSlots";
import {
  buildControlLabExportJson,
  buildRecordsCsv,
  triggerFileDownload,
} from "../utils/exporters";
import { HistoricalTrendChart } from "./ChartsDashboard";

interface HistoryPanelProps {
  records: AnalysisRecord[];
  activeRecordId: string;
  onSelectRecord: (record: AnalysisRecord, openReport?: boolean) => void;
  onDeleteRecord: (id: string) => void;
}

export function HistoryPanel({
  records,
  activeRecordId,
  onSelectRecord,
  onDeleteRecord,
}: HistoryPanelProps) {
  const [query, setQuery] = useState("");
  const [methodFilter, setMethodFilter] = useState<"all" | MicrobiologyMethodId>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "draft" | "review" | "approved">("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (methodFilter !== "all" && r.methodId !== methodFilter) return false;
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.metadata.analysisCode.toLowerCase().includes(q) ||
        r.metadata.sampleCode.toLowerCase().includes(q) ||
        r.metadata.stationName.toLowerCase().includes(q) ||
        r.metadata.analystName.toLowerCase().includes(q)
      );
    });
  }, [records, query, methodFilter, statusFilter]);

  const kpis = useMemo(() => {
    const total = records.length;
    const approved = records.filter((r) => r.status === "approved").length;
    const tntc = records.filter((r) => r.calculation.validityStatus === "tntc").length;
    const valid = records.filter((r) => r.calculation.validityStatus === "valid").length;
    return { total, approved, tntc, valid };
  }, [records]);

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Ensayos Guardados</p>
          <p className="font-mono-code mt-1 text-2xl font-extrabold text-slate-900">
            {kpis.total}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-emerald-700">Aprobados ISO 17025</p>
          <p className="font-mono-code mt-1 text-2xl font-extrabold text-emerald-700">
            {kpis.approved}
          </p>
        </div>
        <div className="rounded-2xl border border-sky-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-sky-700">Rango Estadístico Válido</p>
          <p className="font-mono-code mt-1 text-2xl font-extrabold text-sky-700">
            {kpis.valid}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-rose-700">Alertas TNTC</p>
          <p className="font-mono-code mt-1 text-2xl font-extrabold text-rose-700">
            {kpis.tntc}
          </p>
        </div>
      </div>

      {/* Historical Trend Chart */}
      <HistoricalTrendChart records={records} />

      {/* Filters & Bulk Export */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por código, ítem de ensayo, estación o analista..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={methodFilter}
              onChange={(e) =>
                setMethodFilter(e.target.value as "all" | MicrobiologyMethodId)
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="all">Todos los métodos</option>
              {(Object.keys(MICROBIOLOGY_PROTOCOLS) as MicrobiologyMethodId[]).map(
                (id) => (
                  <option key={id} value={id}>
                    {MICROBIOLOGY_PROTOCOLS[id].shortName}
                  </option>
                )
              )}
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as "all" | "draft" | "review" | "approved"
                )
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="all">Todos los estados</option>
              <option value="draft">Borrador</option>
              <option value="review">En Revisión</option>
              <option value="approved">Aprobados</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!filtered.length}
              onClick={() =>
                triggerFileDownload(
                  buildRecordsCsv(filtered),
                  `historial_colonias_epa_${new Date().toISOString().slice(0, 10)}.csv`,
                  "text/csv;charset=utf-8"
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              CSV Masivo
            </button>
            <button
              type="button"
              disabled={!filtered.length}
              onClick={() =>
                triggerFileDownload(
                  buildControlLabExportJson(filtered),
                  `historial_controllab_${new Date().toISOString().slice(0, 10)}.json`,
                  "application/json;charset=utf-8"
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <FileJson className="h-4 w-4 text-sky-600" />
              JSON Control-Lab
            </button>
          </div>
        </div>

        {/* Records List */}
        {!filtered.length ? (
          <div className="py-12 text-center text-xs text-slate-500">
            No hay análisis almacenados que coincidan con el filtro actual. Guarde un análisis desde la pestaña principal para verlo aquí.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {filtered.map((rec) => {
              const proto = MICROBIOLOGY_PROTOCOLS[rec.methodId];
              const isCurrent = rec.id === activeRecordId;
              return (
                <div
                  key={rec.id}
                  className={`flex gap-3 rounded-2xl border p-3 transition ${
                    isCurrent
                      ? "border-emerald-500 bg-emerald-50/30"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={rec.thumbnailDataUrl || rec.enhancedImageDataUrl || rec.originalImageDataUrl}
                      alt={rec.metadata.analysisCode}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-mono-code text-xs font-extrabold text-slate-900">
                          {rec.metadata.analysisCode}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            rec.status === "approved"
                              ? "bg-emerald-100 text-emerald-800"
                              : rec.status === "review"
                                ? "bg-sky-100 text-sky-800"
                                : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {rec.status === "approved" && <ShieldCheck className="h-3 w-3" />}
                          {rec.status === "approved"
                            ? "Aprobado"
                            : rec.status === "review"
                              ? "En Revisión"
                              : "Borrador"}
                        </span>
                      </div>

                      <p className="truncate text-xs font-semibold text-slate-700">
                        {rec.metadata.sampleCode || "Sin código"} •{" "}
                        {rec.metadata.stationName || proto.shortName}
                      </p>
                      <p className="font-mono-code mt-0.5 text-sm font-extrabold text-emerald-700">
                        {
                          computeOfficialMultiFilterReport(
                            rec.methodId,
                            getNormalizedFilterSlots(rec),
                            rec.metadata
                          ).formattedPrimaryResult
                        }
                      </p>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-400">
                        {new Date(rec.updatedAt).toLocaleString("es-CO", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectRecord(rec, false)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <FolderOpen className="h-3 w-3" />
                          Abrir
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectRecord(rec, true)}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          Reporte
                        </button>
                        {rec.status === "draft" && (
                          confirmDeleteId === rec.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `¿Está seguro de eliminar el borrador ${rec.metadata.analysisCode}?`
                                  )
                                ) {
                                  onDeleteRecord(rec.id);
                                }
                                setConfirmDeleteId(null);
                              }}
                              className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-bold text-white"
                            >
                              Confirmar
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(rec.id)}
                              className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Eliminar borrador del historial"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
