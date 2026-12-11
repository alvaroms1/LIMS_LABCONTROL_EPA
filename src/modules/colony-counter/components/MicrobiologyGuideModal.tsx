"use client";

import React from "react";
import { BookOpen, Camera, ShieldAlert, X } from "lucide-react";
import { MICROBIOLOGY_PROTOCOLS } from "../microbiology/protocols";

interface MicrobiologyGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function MicrobiologyGuideModal({
  open,
  onClose,
}: MicrobiologyGuideModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-xs"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 id="guide-modal-title" className="text-sm font-extrabold text-slate-900 sm:text-base">
                Guía Técnica de Microbiología y Captura (NotebookLM EPA)
              </h2>
              <p className="text-xs text-slate-500">
                Criterios APHA SM 9222 D/J, EPA 10029, 40 CFR Part 141 e ISO/IEC 17025:2017
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
            aria-label="Cerrar guía"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5 text-xs text-slate-700">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-emerald-900">
              <Camera className="h-4 w-4 text-emerald-700" />
              1. Buenas Prácticas de Fotografía Sin Reflejos
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-emerald-950">
              <li>
                Coloque el filtro de 47 mm (cuadrícula hacia arriba) sobre una superficie mate uniforme (blanca o negra) con luz difusa lateral; evite el flash directo del celular.
              </li>
              <li>
                Sostenga el teléfono perpendicular (90°) a la placa y ajuste dentro del aro guía de la cámara.
              </li>
              <li>
                Si persiste brillo húmedo o rejilla muy marcada, use los deslizadores <strong>Supresión de Reflejos</strong> y <strong>Atenuación de Rejilla 47 mm</strong> del Editor Interno antes de contar.
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900">
              2. Protocolos y Reglas Oficiales de Conteo
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {Object.values(MICROBIOLOGY_PROTOCOLS).map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                >
                  <p className="font-bold text-slate-900">{p.shortName}</p>
                  <p className="text-[11px] font-semibold text-emerald-700">
                    {p.standardRef} • Rango: {p.idealMinCount}–{p.idealMaxCount} UFC
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-600">
                    {p.colorRuleSummary}
                  </p>
                  <p className="mt-1.5 border-t border-slate-200 pt-1.5 text-[11px] text-slate-500">
                    <strong>QC:</strong> {p.qcGuidance}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-amber-900">
              <ShieldAlert className="h-4 w-4 text-amber-700" />
              3. Reglas Normativas Críticas (40 CFR Part 141 & ISO/IEC 17025)
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-amber-950">
              <li>
                <strong>Límite TNTC en filtros 47 mm:</strong> Más de <strong>200 colonias totales</strong> (objetivo + flora acompañante) invalida el conteo exacto y exige remuestreo o dilución adicional.
              </li>
              <li>
                <strong>Volúmenes pequeños (&lt;20 mL):</strong> Agregue ~10 mL de agua tampón estéril al embudo antes del vacío y enjuague 3× con 20–30 mL para asegurar dispersión uniforme.
              </li>
              <li>
                <strong>Tiempos de retención (Holding Time):</strong> ≤ 8 h en aguas superficiales/residuales y ≤ 30 h en agua potable, refrigerada &lt; 10 °C.
              </li>
              <li>
                <strong>Supervisión humana obligatoria (ISO 17025 Cláusula 7.8):</strong> La visión por computador propone un conteo preliminar; el analista debe verificar, corregir si aplica y sellar el registro antes del reporte oficial.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
