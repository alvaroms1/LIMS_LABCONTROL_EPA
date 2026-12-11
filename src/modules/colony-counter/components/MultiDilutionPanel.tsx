"use client";

import React, { useMemo, useState } from "react";
import { Calculator, CheckCircle2, Plus, Trash2, XCircle } from "lucide-react";
import type {
  AnalysisRecord,
  MicrobiologyMethodId,
  MultiDilutionInputRow,
} from "../types";
import { calculateCompositeMultiDilution } from "../microbiology/calculator";
import { MICROBIOLOGY_PROTOCOLS } from "../microbiology/protocols";
import { createId } from "../utils/codesAndCrypto";

interface MultiDilutionPanelProps {
  historyRecords: AnalysisRecord[];
}

export function MultiDilutionPanel({ historyRecords }: MultiDilutionPanelProps) {
  const [rows, setRows] = useState<MultiDilutionInputRow[]>([
    {
      id: createId("dil"),
      label: "Dilución 100 mL",
      methodId: "m-coliblue24",
      originalVolumeMl: 100,
      targetColonyCount: 168,
      totalBackgroundCount: 224,
      confluentGrowth: false,
      excludedAreaPct: 0,
    },
    {
      id: createId("dil"),
      label: "Dilución 10 mL",
      methodId: "m-coliblue24",
      originalVolumeMl: 10,
      targetColonyCount: 38,
      totalBackgroundCount: 46,
      confluentGrowth: false,
      excludedAreaPct: 0,
    },
    {
      id: createId("dil"),
      label: "Dilución 5 mL",
      methodId: "m-coliblue24",
      originalVolumeMl: 5,
      targetColonyCount: 22,
      totalBackgroundCount: 27,
      confluentGrowth: false,
      excludedAreaPct: 0,
    },
  ]);

  const result = useMemo(() => calculateCompositeMultiDilution(rows), [rows]);

  const addManualRow = () => {
    setRows((prev) => [
      ...prev,
      {
        id: createId("dil"),
        label: `Filtro #${prev.length + 1}`,
        methodId: prev[0]?.methodId ?? "m-coliblue24",
        originalVolumeMl: 1,
        targetColonyCount: 0,
        totalBackgroundCount: 0,
        confluentGrowth: false,
        excludedAreaPct: 0,
      },
    ]);
  };

  const importFromHistory = (rec: AnalysisRecord) => {
    const targetCount =
      rec.methodId === "m-coliblue24"
        ? rec.calculation.totalColiformCount
        : rec.calculation.fecalColiformCount;

    const origVol =
      rec.metadata.filteredVolumeMl / Math.max(1, rec.metadata.dilutionFactor);

    setRows((prev) => [
      ...prev,
      {
        id: createId("dil"),
        label: `${rec.metadata.sampleCode || rec.metadata.analysisCode} (${origVol} mL)`,
        methodId: rec.methodId === "m-fc" ? "m-fc" : "m-coliblue24",
        originalVolumeMl: origVol,
        targetColonyCount: targetCount,
        totalBackgroundCount: rec.calculation.totalVisibleCount,
        confluentGrowth: rec.metadata.confluentGrowth,
        excludedAreaPct: rec.calculation.excludedAreaPct,
      },
    ]);
  };

  const updateRow = (
    id: string,
    patch: Partial<MultiDilutionInputRow>
  ) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const membraneHistory = historyRecords.filter(
    (r) => r.methodId === "m-coliblue24" || r.methodId === "m-fc"
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <Calculator className="h-5 w-5 text-emerald-600" />
              Calculadora Multi-Dilución Ponderada (APHA SM 9222 / EPA 10029 Eq. B)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Prorratea automáticamente múltiples volúmenes o réplicas filtradas usando{" "}
              <span className="font-mono-code font-semibold">
                UFC/100 mL = (Σ colonias / Σ volúmenes originales mL) × 100
              </span>
              , priorizando filtros dentro del rango óptimo y excluyendo placas TNTC (&gt;200).
            </p>
          </div>
          <button
            type="button"
            onClick={addManualRow}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Agregar Filtro / Dilución
          </button>
        </div>

        {/* Import from History */}
        {membraneHistory.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <span className="text-xs font-semibold text-slate-700">
              Importar desde historial:
            </span>
            {membraneHistory.slice(0, 6).map((rec) => (
              <button
                key={rec.id}
                type="button"
                onClick={() => importFromHistory(rec)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-emerald-400 hover:text-emerald-700"
              >
                + {rec.metadata.sampleCode || rec.metadata.analysisCode} (
                {rec.metadata.filteredVolumeMl} mL)
              </button>
            ))}
          </div>
        )}

        {/* Rows Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2.5">Etiqueta / Filtro</th>
                <th className="px-3 py-2.5">Protocolo</th>
                <th className="px-3 py-2.5">Vol. Original (mL)</th>
                <th className="px-3 py-2.5">Colonias Objetivo</th>
                <th className="px-3 py-2.5">Total Placa (TNTC &gt;200)</th>
                <th className="px-3 py-2.5">Estado SM 9222</th>
                <th className="px-3 py-2.5 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {result.includedRows.map((row) => (
                <tr key={row.id} className={row.included ? "bg-emerald-50/30" : ""}>
                  <td className="px-3 py-2">
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) => updateRow(row.id, { label: e.target.value })}
                      className="w-36 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={row.methodId}
                      onChange={(e) =>
                        updateRow(row.id, {
                          methodId: e.target.value as MicrobiologyMethodId,
                        })
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                    >
                      <option value="m-coliblue24">m-ColiBlue24 (20–80)</option>
                      <option value="m-fc">m-FC (20–60)</option>
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step="any"
                      min={0.0001}
                      value={row.originalVolumeMl}
                      onChange={(e) =>
                        updateRow(row.id, {
                          originalVolumeMl: Math.max(0.0001, Number(e.target.value) || 1),
                        })
                      }
                      className="font-mono-code w-20 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      value={row.targetColonyCount}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        updateRow(row.id, {
                          targetColonyCount: val,
                          totalBackgroundCount: Math.max(val, row.totalBackgroundCount),
                        });
                      }}
                      className="font-mono-code w-20 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      value={row.totalBackgroundCount}
                      onChange={(e) =>
                        updateRow(row.id, {
                          totalBackgroundCount: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="font-mono-code w-20 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        row.included
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                      title={row.reason}
                    >
                      {row.included ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <XCircle className="h-3 w-3" />
                      )}
                      {row.included ? "Incluida" : "Excluida"}
                    </span>
                    <p className="mt-0.5 max-w-[180px] text-[10px] text-slate-500">
                      {row.reason}
                    </p>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setRows((prev) => prev.filter((item) => item.id !== row.id))
                      }
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Eliminar fila"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Composite Output */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
          <div>
            <p className="text-xs font-bold text-emerald-800 uppercase">
              Resultado Compuesto Ponderado ({MICROBIOLOGY_PROTOCOLS[rows[0]?.methodId ?? "m-coliblue24"].shortName})
            </p>
            <p className="font-mono-code mt-1 text-2xl font-extrabold text-slate-900">
              {result.formattedResult}
            </p>
            <p className="font-mono-code mt-1 text-xs text-slate-600">
              {result.ruleApplied}
            </p>
          </div>
          <div className="text-right text-xs text-slate-700">
            <p>
              Σ Colonias válidas: <strong>{result.sumColonies}</strong>
            </p>
            <p>
              Σ Volumen efectivo:{" "}
              <strong>{Number(result.sumEffectiveVolumeMl.toFixed(4))} mL</strong>
            </p>
          </div>
        </div>

        {result.warnings.length > 0 && (
          <div className="mt-3 space-y-1">
            {result.warnings.map((w, idx) => (
              <p
                key={idx}
                className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
              >
                {w}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
