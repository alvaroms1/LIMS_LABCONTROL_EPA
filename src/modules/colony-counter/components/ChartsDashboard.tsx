"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AnalysisRecord, CalculationSummary, MicrobiologyMethodId } from "../types";
import {
  COLONY_CATEGORY_STYLES,
  MICROBIOLOGY_PROTOCOLS,
} from "../microbiology/protocols";

interface ChartsDashboardProps {
  methodId: MicrobiologyMethodId;
  calculation: CalculationSummary;
  compact?: boolean;
}

export function ChartsDashboard({
  methodId,
  calculation,
  compact = false,
}: ChartsDashboardProps) {
  const protocol = MICROBIOLOGY_PROTOCOLS[methodId];

  const totalVisible = calculation.totalVisibleCount;
  const categoryData = protocol.categories.map((cat) => {
    const st = COLONY_CATEGORY_STYLES[cat];
    const value = calculation.countsByCategory[cat] ?? 0;
    const pct = totalVisible > 0 ? Number(((value / totalVisible) * 100).toFixed(1)) : 0;
    return {
      name: st.shortLabel,
      value,
      pct,
      color: st.colorHex,
    };
  });

  const quadrantData = [
    { name: "Q1", count: calculation.quadrants.q1 },
    { name: "Q2", count: calculation.quadrants.q2 },
    { name: "Q3", count: calculation.quadrants.q3 },
    { name: "Q4", count: calculation.quadrants.q4 },
  ];

  const totalHist = calculation.sizeHistogram.reduce((acc, b) => acc + b.count, 0);
  const histogramData = calculation.sizeHistogram.map((bin) => {
    const pct = totalHist > 0 ? Math.round((bin.count / totalHist) * 100) : 0;
    const compactLabel = bin.label
      .replace(" mm", "")
      .replace("0.5–1.0", "0.5–1")
      .replace("1.0–2.0", "1–2")
      .replace("< 0.5", "<0.5")
      .replace("> 3.5", ">3.5");
    return {
      name: compactLabel,
      count: bin.count,
      pctLabel: bin.count > 0 ? `${pct}%` : "",
    };
  });

  const chartHeight = compact ? 185 : 225;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3 print:grid-cols-3 print:gap-2.5">
      {/* Category Distribution */}
      <div className="print-avoid-break rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print:rounded-xl print:p-2.5 print:shadow-none">
        <h4 className="text-xs font-bold text-slate-800 uppercase print:text-[10px]">
          Distribución por Tipo de Colonia
        </h4>
        <p className="text-[11px] text-slate-500 print:text-[9px]">
          Total visible: {calculation.totalVisibleCount} colonias
        </p>
        {methodId === "m-coliblue24" && (
          <p className="mb-1.5 text-[11px] font-semibold text-emerald-800 print:mb-1 print:text-[9px]">
            Coliformes Totales = Coliformes Rojos + E. coli ({calculation.totalColiformCount})
          </p>
        )}
        <div className="print-chart-box" style={{ width: "100%", height: chartHeight }}>
          {calculation.totalVisibleCount > 0 ? (
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={compact ? 36 : 44}
                  outerRadius={compact ? 62 : 74}
                  paddingAngle={3}
                  labelLine={false}
                  label={({
                    cx,
                    cy,
                    midAngle,
                    innerRadius,
                    outerRadius,
                    pct,
                  }: {
                    cx?: number;
                    cy?: number;
                    midAngle?: number;
                    innerRadius?: number;
                    outerRadius?: number;
                    pct?: number;
                  }) => {
                    if (!pct || pct < 5 || cx === undefined || cy === undefined || midAngle === undefined || innerRadius === undefined || outerRadius === undefined) {
                      return null;
                    }
                    const rad = Math.PI / 180;
                    const r = innerRadius + (outerRadius - innerRadius) * 0.5;
                    const x = cx + r * Math.cos(-midAngle * rad);
                    const y = cy + r * Math.sin(-midAngle * rad);
                    return (
                      <text
                        x={x}
                        y={y}
                        fill="#ffffff"
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={10}
                        fontWeight={700}
                      >
                        {`${Math.round(pct)}%`}
                      </text>
                    );
                  }}
                >
                  {categoryData.map((entry, idx) => (
                    <Cell key={`cell-${idx}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val, name) => {
                    const num = Number(val ?? 0);
                    const pct = totalVisible > 0 ? ((num / totalVisible) * 100).toFixed(1) : "0";
                    return [`${num} colonias (${pct}%)`, String(name)];
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              Sin colonias registradas
            </div>
          )}
        </div>
        <div className="mt-1 flex flex-wrap gap-2 print:gap-x-2 print:gap-y-0.5">
          {categoryData.map((d) => (
            <span key={d.name} className="inline-flex items-center gap-1 text-[11px] text-slate-700 print:text-[9px]">
              <span
                className="h-2.5 w-2.5 rounded-full print:h-2 print:w-2"
                style={{ backgroundColor: d.color }}
              />
              {d.name}: <strong>{d.value}</strong> ({d.pct}%)
            </span>
          ))}
        </div>
      </div>

      {/* Size Histogram (mm) */}
      <div className="print-avoid-break rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print:rounded-xl print:p-2.5 print:shadow-none">
        <h4 className="text-xs font-bold text-slate-800 uppercase print:text-[10px]">
          Histograma de Diámetros (mm)
        </h4>
        <p className="mb-2 text-[11px] text-slate-500 print:mb-1 print:text-[9px]">
          Escala calibrada sobre diámetro físico
        </p>
        <div className="print-chart-box" style={{ width: "100%", height: chartHeight }}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={histogramData} margin={{ top: 20, right: 8, left: 2, bottom: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="name"
                interval={0}
                tick={{ fontSize: 9, fill: "#475569" }}
                label={{
                  value: "Diámetro (mm)",
                  position: "insideBottom",
                  offset: -8,
                  fontSize: 10,
                  fill: "#475569",
                }}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 10, fill: "#475569" }}
                label={{
                  value: "Unidades",
                  angle: -90,
                  position: "insideLeft",
                  offset: 6,
                  fontSize: 10,
                  fill: "#475569",
                }}
              />
              <Tooltip
                formatter={(val) => {
                  const num = Number(val ?? 0);
                  const pct = totalHist > 0 ? ((num / totalHist) * 100).toFixed(1) : "0";
                  return [`${num} colonias (${pct}%)`, "Unidades"];
                }}
              />
              <Bar dataKey="count" name="Colonias" fill="#059669" radius={[6, 6, 0, 0]}>
                <LabelList
                  dataKey="pctLabel"
                  position="top"
                  style={{ fontSize: 10, fontWeight: 700, fill: "#065f46" }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Quadrant Uniformity */}
      <div className="print-avoid-break rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print:rounded-xl print:p-2.5 print:shadow-none">
        <h4 className="text-xs font-bold text-slate-800 uppercase print:text-[10px]">
          Uniformidad Espacial (Q1–Q4)
        </h4>
        <p className="mb-2 text-[11px] text-slate-500 print:mb-1 print:text-[9px]">
          χ² = {calculation.quadrants.chiSquare} • Distribución{" "}
          <strong>{calculation.quadrants.uniformityStatus}</strong>
        </p>
        <div className="print-chart-box" style={{ width: "100%", height: chartHeight }}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={quadrantData} margin={{ top: 20, right: 8, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" interval={0} tick={{ fontSize: 10, fill: "#475569" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#475569" }} />
              <Tooltip />
              <Bar dataKey="count" name="Colonias" fill="#0ea5e9" radius={[6, 6, 0, 0]}>
                <LabelList
                  dataKey="count"
                  position="top"
                  style={{ fontSize: 10, fontWeight: 700, fill: "#0369a1" }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

export function HistoricalTrendChart({ records }: { records: AnalysisRecord[] }) {
  const series = [...records]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(-20)
    .map((r) => ({
      code: r.metadata.sampleCode || r.metadata.analysisCode.slice(-7),
      value: Number(r.calculation.primaryResultValue.toFixed(1)),
      ecoli:
        r.calculation.secondaryResultValue !== null
          ? Number(r.calculation.secondaryResultValue.toFixed(1))
          : null,
      unit: r.calculation.unitLabel,
    }));

  if (!series.length) return null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-slate-800 uppercase">
            Tendencia Histórica de Resultados (Control Estadístico)
          </h4>
          <p className="text-[11px] text-slate-500">
            Últimos {series.length} ensayos guardados en memoria local
          </p>
        </div>
      </div>
      <div style={{ width: "100%", height: 220 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={series} margin={{ top: 10, right: 16, left: -8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="code" tick={{ fontSize: 10, fill: "#475569" }} />
            <YAxis tick={{ fontSize: 10, fill: "#475569" }} />
            <Tooltip />
            <Line
              type="monotone"
              dataKey="value"
              name="Resultado Principal"
              stroke="#059669"
              strokeWidth={2.5}
              dot={{ r: 4, fill: "#059669" }}
            />
            <Line
              type="monotone"
              dataKey="ecoli"
              name="E. coli"
              stroke="#2563eb"
              strokeWidth={2}
              dot={{ r: 3, fill: "#2563eb" }}
              connectNulls
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
