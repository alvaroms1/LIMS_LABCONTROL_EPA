"use client";

import React from "react";
import {
  AlertTriangle,
  Beaker,
  BookOpenCheck,
  CheckCircle2,
  Droplets,
  FlaskConical,
  Printer,
  Thermometer,
} from "lucide-react";

interface WaterDilutionRow {
  id: number;
  waterType: string;
  examples: string;
  coliblueDil1: string;
  coliblueDil2: string;
  mfcDil1: string;
  mfcDil2: string;
  tubes: string;
  highlight?: boolean;
}

const WATER_DILUTION_MATRIX: WaterDilutionRow[] = [
  {
    id: 1,
    waterType: "Agua potable / piscina",
    examples: "Muy limpia, con cloro residual",
    coliblueDil1: "Dil. 1: 100 mL directos",
    coliblueDil2: "Dil. 2: No requiere (1 placa)",
    mfcDil1: "Dil. 1: 100 mL directos",
    mfcDil2: "Dil. 2: No requiere (1 placa)",
    tubes: "0 tubos",
  },
  {
    id: 2,
    waterType: "Superficial cristalina",
    examples: "Embalse limpio, mar abierto",
    coliblueDil1: "Dil. 1: 10 mL directos",
    coliblueDil2: "Dil. 2: 1 mL directo",
    mfcDil1: "Dil. 1: 50 mL directos",
    mfcDil2: "Dil. 2: 10 mL directos",
    tubes: "0 tubos",
  },
  {
    id: 3,
    waterType: "Semi-cristalina / estuario",
    examples: "Bahía de Cartagena, playas",
    coliblueDil1: "Dil. 1: 1 mL directo",
    coliblueDil2: "Dil. 2: 1 mL Tubo 1 (10⁻¹)",
    mfcDil1: "Dil. 1: 10 mL directo",
    mfcDil2: "Dil. 2: 1 mL directo",
    tubes: "1 tubo (10⁻¹)",
    highlight: true,
  },
  {
    id: 4,
    waterType: "Turbia / río / caño urbano",
    examples: "Caño Juan Angola, canales",
    coliblueDil1: "Dil. 1: 1 mL Tubo 1 (10⁻¹)",
    coliblueDil2: "Dil. 2: 1 mL Tubo 2 (10⁻²)",
    mfcDil1: "Dil. 1: 1 mL directo",
    mfcDil2: "Dil. 2: 1 mL Tubo 1 (10⁻¹)",
    tubes: "2 tubos (10⁻¹–10⁻²)",
  },
  {
    id: 5,
    waterType: "Residual / vertimiento",
    examples: "Aguas negras, descargas",
    coliblueDil1: "Dil. 1: 1 mL Tubo 3 (10⁻³)",
    coliblueDil2: "Dil. 2: 1 mL Tubo 4 (10⁻⁴)",
    mfcDil1: "Dil. 1: 1 mL Tubo 2 (10⁻²)",
    mfcDil2: "Dil. 2: 1 mL Tubo 3 (10⁻³)",
    tubes: "4 tubos (10⁻¹–10⁻⁴)",
  },
];

function MembraneColiBlueIllustration() {
  return (
    <svg
      viewBox="0 0 120 120"
      className="h-24 w-24 shrink-0"
      aria-label="Ejemplo visual membrana m-ColiBlue24"
    >
      <circle cx="60" cy="60" r="54" fill="#f8fafc" stroke="#059669" strokeWidth="3.5" />
      {/* 47mm grid lines */}
      <g stroke="#cbd5e1" strokeWidth="0.9">
        <line x1="25" y1="20" x2="25" y2="100" />
        <line x1="42" y1="10" x2="42" y2="110" />
        <line x1="60" y1="7" x2="60" y2="113" />
        <line x1="78" y1="10" x2="78" y2="110" />
        <line x1="95" y1="20" x2="95" y2="100" />
        <line x1="20" y1="25" x2="100" y2="25" />
        <line x1="10" y1="42" x2="110" y2="42" />
        <line x1="7" y1="60" x2="113" y2="60" />
        <line x1="10" y1="78" x2="110" y2="78" />
        <line x1="20" y1="95" x2="100" y2="95" />
      </g>
      {/* Blue colonies (E. coli) */}
      <circle cx="48" cy="36" r="4.8" fill="#2563eb" />
      <circle cx="72" cy="48" r="4.4" fill="#1d4ed8" />
      <circle cx="38" cy="68" r="4.6" fill="#2563eb" />
      <circle cx="64" cy="82" r="4.2" fill="#1e40af" />
      {/* Red colonies (Non-fecal coliforms) */}
      <circle cx="66" cy="30" r="4.4" fill="#dc2626" />
      <circle cx="32" cy="46" r="4.2" fill="#ef4444" />
      <circle cx="56" cy="60" r="4.8" fill="#dc2626" />
      <circle cx="84" cy="66" r="4.3" fill="#dc2626" />
      <circle cx="46" cy="86" r="4.1" fill="#ef4444" />
      {/* Non-coliform / colorless (ignore) */}
      <circle cx="82" cy="36" r="3.4" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.2" />
    </svg>
  );
}

function MembraneMfcIllustration() {
  return (
    <svg
      viewBox="0 0 120 120"
      className="h-24 w-24 shrink-0"
      aria-label="Ejemplo visual membrana m-FC"
    >
      <circle cx="60" cy="60" r="54" fill="#f0f9ff" stroke="#0284c7" strokeWidth="3.5" />
      {/* 47mm grid lines */}
      <g stroke="#bae6fd" strokeWidth="0.9">
        <line x1="25" y1="20" x2="25" y2="100" />
        <line x1="42" y1="10" x2="42" y2="110" />
        <line x1="60" y1="7" x2="60" y2="113" />
        <line x1="78" y1="10" x2="78" y2="110" />
        <line x1="95" y1="20" x2="95" y2="100" />
        <line x1="20" y1="25" x2="100" y2="25" />
        <line x1="10" y1="42" x2="110" y2="42" />
        <line x1="7" y1="60" x2="113" y2="60" />
        <line x1="10" y1="78" x2="110" y2="78" />
        <line x1="20" y1="95" x2="100" y2="95" />
      </g>
      {/* Blue colonies (Thermotolerant coliforms) */}
      <circle cx="44" cy="34" r="4.8" fill="#0284c7" />
      <circle cx="74" cy="40" r="4.4" fill="#1d4ed8" />
      <circle cx="34" cy="62" r="4.5" fill="#2563eb" />
      <circle cx="60" cy="58" r="5.0" fill="#1e40af" />
      <circle cx="80" cy="70" r="4.4" fill="#0369a1" />
      <circle cx="50" cy="84" r="4.6" fill="#2563eb" />
      {/* Gray / cream colonies (ignore) */}
      <circle cx="64" cy="30" r="3.6" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.2" />
      <circle cx="38" cy="46" r="3.5" fill="#fef3c7" stroke="#d97706" strokeWidth="1.1" />
      <circle cx="76" cy="86" r="3.5" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.2" />
    </svg>
  );
}

export function BenchGuidePanel() {
  return (
    <div className="print-container mx-auto max-w-6xl space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print:rounded-xl print:p-3 print:shadow-none">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <BookOpenCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold tracking-wider text-emerald-700 uppercase">
              LABCAM EPA Cartagena • Código AYU-MIC-002 / 003
            </p>
            <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
              Guía Rápida de Mesón: Filtración por Membrana (0,45 µm · 47 mm)
            </h2>
            <p className="text-xs text-slate-500">
              Referencia operativa para <strong>Coliformes Totales y E. coli (m-ColiBlue24®)</strong> y{" "}
              <strong>Coliformes Termotolerantes (m-FC + Ác. Rosólico)</strong>.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
        >
          <Printer className="h-4 w-4" />
          Imprimir Guía de Mesón
        </button>
      </div>

      {/* Section 1: Comparative Visual Reading & Incubation Guide (2 Assays) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 print:grid-cols-2 print:gap-3">
        {/* 1. m-ColiBlue24 */}
        <div className="print-avoid-break rounded-2xl border-2 border-emerald-500/80 bg-white p-4 shadow-sm print:rounded-xl print:p-3 print:shadow-none">
          <div className="flex items-start justify-between gap-2 border-b border-emerald-100 pb-2.5">
            <div>
              <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800 uppercase">
                Ensayo 1 · Coliformes Totales + E. coli (2 en 1)
              </span>
              <h3 className="mt-1 text-sm font-extrabold text-slate-900">
                Ampolla m-ColiBlue24® (2 mL)
              </h3>
              <p className="text-[11px] font-semibold text-emerald-700">
                Normativa: Standard Methods (APHA) SM 9222 J
              </p>
            </div>
            <div className="text-right text-[11px]">
              <p className="inline-flex items-center gap-1 font-bold text-slate-800">
                <Thermometer className="h-3.5 w-3.5 text-emerald-600" />
                35,0 °C ± 0,5 °C
              </p>
              <p className="text-slate-500">24 horas</p>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-4">
            <MembraneColiBlueIllustration />
            <div className="space-y-1.5 text-xs text-slate-700">
              <p className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-900">
                Rango ideal: 20 a 80 colonias totales / filtro (TNTC &gt; 200)
              </p>
              <p>
                <strong className="text-blue-700">• Colonias AZULES / Púrpura:</strong>{" "}
                <em>Escherichia coli</em> específica (sin luz UV ni pruebas extra; criterio de lectura Standard Methods SM 9222 J).
              </p>
              <p>
                <strong className="text-red-600">• Colonias ROJAS:</strong> Otros coliformes totales (no <em>E. coli</em>).
              </p>
              <p>
                <strong>• Coliformes Totales:</strong> Suma directa de <strong>Azules + Rojas</strong> en la misma placa.
              </p>
              <p className="text-[11px] text-slate-500">
                <strong>• Ignorar:</strong> Colonias incoloras, amarillas o crema (flora acompañante).
              </p>
            </div>
          </div>

          <div className="font-mono-code mt-3 space-y-0.5 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-[11px] font-bold text-emerald-900">
            <p>E. coli = (Colonias Azules × 100) / V real (mL)</p>
            <p>Col. Totales = [(Azules + Rojas) × 100] / V real (mL)</p>
          </div>
        </div>

        {/* 2. m-FC */}
        <div className="print-avoid-break rounded-2xl border-2 border-sky-500/80 bg-white p-4 shadow-sm print:rounded-xl print:p-3 print:shadow-none">
          <div className="flex items-start justify-between gap-2 border-b border-sky-100 pb-2.5">
            <div>
              <span className="inline-block rounded-full bg-sky-100 px-2.5 py-0.5 text-[10px] font-extrabold text-sky-800 uppercase">
                Ensayo 2 · Coliformes Termotolerantes (Fecales)
              </span>
              <h3 className="mt-1 text-sm font-extrabold text-slate-900">
                Ampolla m-FC (+ Ácido Rosólico · 2 mL)
              </h3>
              <p className="text-[11px] font-semibold text-sky-700">
                Normativa: Standard Methods (APHA) SM 9222 D
              </p>
            </div>
            <div className="text-right text-[11px]">
              <p className="inline-flex items-center gap-1 font-bold text-slate-800">
                <Thermometer className="h-3.5 w-3.5 text-sky-600" />
                44,5 °C ± 0,2 °C
              </p>
              <p className="text-slate-500">24 ± 2 horas</p>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-4">
            <MembraneMfcIllustration />
            <div className="space-y-1.5 text-xs text-slate-700">
              <p className="rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-900">
                Rango ideal: 20 a 60 colonias azules / filtro (TNTC &gt; 200)
              </p>
              <p>
                <strong className="text-sky-700">• Colonias AZULES:</strong> Todos los tonos de azul (pálido a intenso) = <strong>Coliformes Termotolerantes</strong>.
              </p>
              <p className="text-[11px] text-slate-500">
                <strong>• Ignorar:</strong> Colonias grises, crema o incoloras (flora acompañante inhibida por ácido rosólico y 44,5 °C).
              </p>
              <p className="text-[11px] text-slate-600">
                <strong>• Nota técnica:</strong> Incluye <em>E. coli</em> (~80–90%) y <em>Klebsiella</em> termotolerante. Estabilidad térmica crítica (±0,2 °C).
              </p>
            </div>
          </div>

          <div className="font-mono-code mt-3 rounded-xl border border-sky-200 bg-sky-50/60 px-3 py-2 text-[11px] font-bold text-sky-900">
            Termotolerantes = (Colonias Azules × 100) / V real (mL)
          </div>
        </div>
      </div>

      {/* Section 2: Recommended 2 Dilutions by Water Type (Both Assays) */}
      <div className="print-avoid-break overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm print:rounded-xl print:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 print:px-3 print:py-2">
          <div className="flex items-center gap-2">
            <Droplets className="h-4 w-4 text-sky-600" />
            <h3 className="text-xs font-extrabold tracking-wide text-slate-900 uppercase">
              Selección de las 2 Diluciones Recomendadas según Tipo de Agua
            </h3>
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            Volúmenes orientados a rango ideal (20–80 UFC en m-ColiBlue24® | 20–60 UFC en m-FC)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs print:text-[10.5px]">
            <thead className="bg-slate-800 text-[11px] font-bold text-white uppercase print:text-[9.5px]">
              <tr>
                <th className="px-3.5 py-2.5 print:px-2.5 print:py-1.5">Tipo de Agua / Matriz (Ejemplos Locales)</th>
                <th className="bg-emerald-800 px-3.5 py-2.5 print:px-2.5 print:py-1.5">
                  Ampolla m-ColiBlue24® (35 °C)
                  <span className="block text-[9.5px] font-normal text-emerald-100 normal-case">
                    Coliformes Totales + E. coli
                  </span>
                </th>
                <th className="bg-sky-800 px-3.5 py-2.5 print:px-2.5 print:py-1.5">
                  Ampolla m-FC (44,5 °C)
                  <span className="block text-[9.5px] font-normal text-sky-100 normal-case">
                    Coliformes Termotolerantes
                  </span>
                </th>
                <th className="px-3.5 py-2.5 text-center print:px-2.5 print:py-1.5">
                  Tubos 10 mL*
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {WATER_DILUTION_MATRIX.map((row) => (
                <tr
                  key={row.id}
                  className={row.highlight ? "bg-amber-50/70" : "bg-white hover:bg-slate-50/70"}
                >
                  <td className="px-3.5 py-2.5 print:px-2.5 print:py-1.5">
                    <p className="font-bold text-slate-900">
                      {row.id}. {row.waterType}
                    </p>
                    <p className="text-[11px] text-slate-500 print:text-[9.5px]">
                      ({row.examples})
                    </p>
                  </td>
                  <td className="px-3.5 py-2.5 print:px-2.5 print:py-1.5">
                    <p className="font-semibold text-emerald-800">• {row.coliblueDil1}</p>
                    <p className="text-slate-600">• {row.coliblueDil2}</p>
                  </td>
                  <td className="px-3.5 py-2.5 print:px-2.5 print:py-1.5">
                    <p className="font-semibold text-sky-800">• {row.mfcDil1}</p>
                    <p className="text-slate-600">• {row.mfcDil2}</p>
                  </td>
                  <td className="font-mono-code px-3.5 py-2.5 text-center font-bold text-slate-800 print:px-2.5 print:py-1.5">
                    {row.tubes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 3: Daily Supplies Planning + Critical Bench Rules */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12 print:grid-cols-12 print:gap-3">
        {/* Supplies Planning */}
        <div className="print-avoid-break rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:col-span-5 print:col-span-5 print:rounded-xl print:p-3 print:shadow-none">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <FlaskConical className="h-4 w-4 text-emerald-600" />
            <h3 className="text-xs font-extrabold text-slate-900 uppercase">
              Planificación de Insumos por Jornada
            </h3>
          </div>
          <p className="mt-2 text-[11px] text-slate-600">
            <strong>Regla estándar:</strong> 2 diluciones por ensayo (4 placas/muestra si corren ambos ensayos) +{" "}
            <strong>1 Blanco de Esterilidad fijo</strong> por jornada/lote (recomendado: 1 blanco cada 1–10 muestras).
          </p>

          <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs print:text-[10px]">
              <thead className="bg-slate-100 text-[10px] font-bold text-slate-700 uppercase">
                <tr>
                  <th className="px-2.5 py-1.5">Insumo / Reactivo</th>
                  <th className="px-2.5 py-1.5 text-right">1 Muestra/día</th>
                  <th className="px-2.5 py-1.5 text-right">5 Muestras/día</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-2.5 py-1.5 font-medium text-slate-800">Ampollas m-ColiBlue24®</td>
                  <td className="font-mono-code px-2.5 py-1.5 text-right font-bold text-emerald-800">3 amp.</td>
                  <td className="font-mono-code px-2.5 py-1.5 text-right font-bold text-emerald-800">11 amp.</td>
                </tr>
                <tr>
                  <td className="px-2.5 py-1.5 font-medium text-slate-800">Ampollas m-FC (+ Ác. Rosólico)</td>
                  <td className="font-mono-code px-2.5 py-1.5 text-right font-bold text-sky-800">3 amp.</td>
                  <td className="font-mono-code px-2.5 py-1.5 text-right font-bold text-sky-800">11 amp.</td>
                </tr>
                <tr>
                  <td className="px-2.5 py-1.5 font-medium text-slate-800">Filtros 0,45 µm / Petri / Pads</td>
                  <td className="font-mono-code px-2.5 py-1.5 text-right font-bold text-slate-900">6 und.</td>
                  <td className="font-mono-code px-2.5 py-1.5 text-right font-bold text-slate-900">22 und.</td>
                </tr>
                <tr>
                  <td className="px-2.5 py-1.5 font-medium text-slate-800">Tubos dilución (cap. mín. 10 mL)</td>
                  <td className="font-mono-code px-2.5 py-1.5 text-right font-bold text-slate-900">1 a 4 tubos</td>
                  <td className="font-mono-code px-2.5 py-1.5 text-right font-bold text-slate-900">5 a 20 tubos</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Critical Bench Rules */}
        <div className="print-avoid-break rounded-2xl border-2 border-amber-400/80 bg-amber-50/50 p-4 shadow-sm md:col-span-7 print:col-span-7 print:rounded-xl print:p-3 print:shadow-none">
          <div className="flex items-center gap-2 border-b border-amber-200 pb-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <h3 className="text-xs font-extrabold text-amber-950 uppercase">
              Notas Críticas de Mesón y Reglas Operativas Comunes
            </h3>
          </div>
          <ul className="mt-2.5 space-y-2 text-xs text-slate-800 print:space-y-1.5 print:text-[10.5px]">
            <li className="flex items-start gap-2">
              <Beaker className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
              <span>
                <strong>Preparación de tubos seriados:</strong> Usar tubos tapa rosca de capacidad mínima <strong>10 mL (o 15 mL)</strong> con{" "}
                <strong>9,0 mL</strong> de agua de dilución peptonada estéril + <strong>1,0 mL</strong> de muestra/dilución = <strong>10,0 mL</strong> totales.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                <strong>Orden en el embudo (volúmenes &lt; 20 mL, bomba apagada):</strong> 1° Colocar 20–30 mL de agua de dilución estéril → 2° Dispensar 1 mL (o 10 mL) de muestra/dilución → 3° Encender vacío → 4° Enjuagar paredes 2 veces con 20 mL.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
              <span>
                <strong>Manejo de aguas turbias:</strong> Agitar vigorosamente 30 s, dejar sedimentar por gravedad 5–10 min (<strong>PROHIBIDO centrifugar</strong>) y tomar la alícuota del tercio medio.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />
              <span>
                <strong>Regla de coherencia microbiológica (Validación):</strong>{" "}
                <span className="font-mono-code font-bold text-slate-900">
                  Coliformes Totales ≥ Termotolerantes ≥ E. coli
                </span>
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
