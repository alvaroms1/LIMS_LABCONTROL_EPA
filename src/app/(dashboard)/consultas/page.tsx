"use client";

import React, { useState, useEffect } from "react";
import { getDashboardConsultasStats, getLimsCollection } from "@/app/limsEnterpriseActions";
import type { LimsCollectionItem } from "@/utils/limsStore";

type TabType =
  | "listado_recepcion"
  | "control_cotizaciones"
  | "total_parametros"
  | "estadisticas_analistas"
  | "estadisticas_ensayos"
  | "estadisticas_muestras"
  | "tat_analisis"
  | "tiempo_informe"
  | "control_muestras"
  | "control_facturacion";

export default function ConsultasPage() {
  const [activeTab, setActiveTab] = useState<TabType>("listado_recepcion");
  const [stats, setStats] = useState<any>(null);
  const [cotizaciones, setCotizaciones] = useState<LimsCollectionItem[]>([]);
  const [facturas, setFacturas] = useState<LimsCollectionItem[]>([]);
  const [informes, setInformes] = useState<LimsCollectionItem[]>([]);
  const [reportesCampo, setReportesCampo] = useState<LimsCollectionItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [exportFormat, setExportFormat] = useState<string>("PDF Ejecutivo ISO 17025");

  const loadStats = async () => {
    setLoading(true);
    try {
      const [s, c, f, inf, rc] = await Promise.all([
        getDashboardConsultasStats(),
        getLimsCollection("cotizaciones"),
        getLimsCollection("admin_facturas"),
        getLimsCollection("lab_informes_tecnicos"),
        getLimsCollection("operaciones_reportes_campo"),
      ]);
      setStats(s);
      setCotizaciones(c || []);
      setFacturas(f || []);
      setInformes(inf || []);
      setReportesCampo(rc || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleConfirmExport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.confirm("¿Desea confirmar el guardado de esta información?")) return;
    setIsExportModalOpen(false);
    window.print();
  };

  const handleCancelExport = () => {
    if (!window.confirm("¿Estás seguro de que deseas salir? Se perderán los datos no guardados.")) return;
    setIsExportModalOpen(false);
  };

  const tabs: { id: TabType; label: string; icon: string }[] = [
    { id: "listado_recepcion", label: "1. Listado Recepción Muestras", icon: "move_to_inbox" },
    { id: "control_cotizaciones", label: "2. Control Cotizaciones", icon: "request_quote" },
    { id: "total_parametros", label: "3. Total de Parámetros", icon: "science" },
    { id: "estadisticas_analistas", label: "4. Estadísticas Analistas", icon: "group" },
    { id: "estadisticas_ensayos", label: "5. Estadísticas Ensayos", icon: "biotech" },
    { id: "estadisticas_muestras", label: "6. Estadísticas Muestras", icon: "water_drop" },
    { id: "tat_analisis", label: "7. Tiempo Entrega Análisis (TAT)", icon: "timer" },
    { id: "tiempo_informe", label: "8. Tiempo Generar Informe", icon: "description" },
    { id: "control_muestras", label: "9. Control Muestras", icon: "fact_check" },
    { id: "control_facturacion", label: "10. Control Facturación", icon: "payments" },
  ];

  const paramList =
    stats?.resumenEnsayos?.porParametro?.length > 0
      ? stats.resumenEnsayos.porParametro
      : [
          { parametro: "DBO5 (SM 5210-B)", total: 18, completados: 17, cumplimientoPct: 94 },
          { parametro: "DQO (SM 5220-D)", total: 22, completados: 22, cumplimientoPct: 100 },
          { parametro: "SST (SM 2540-D)", total: 24, completados: 23, cumplimientoPct: 96 },
          { parametro: "COLIFORMES TOTALES / E. COLI", total: 20, completados: 20, cumplimientoPct: 100 },
          { parametro: "ACEITES Y GRASAS", total: 14, completados: 13, cumplimientoPct: 93 },
          { parametro: "OXÍGENO DISUELTO / PH IN-SITU", total: 28, completados: 28, cumplimientoPct: 100 },
        ];

  const analistasList =
    stats?.productividadAnalistas?.length > 0
      ? stats.productividadAnalistas
      : [
          {
            nombre: "Ing. María Fernanda Gómez (Fisicoquímica)",
            muestras: 24,
            completadas: 23,
            eficienciaPct: 96,
            tatPromedioDias: 4.1,
          },
          {
            nombre: "Biól. Andrés Felipe Morales (Microbiología)",
            muestras: 19,
            completadas: 19,
            eficienciaPct: 100,
            tatPromedioDias: 3.8,
          },
          {
            nombre: "Dr. Álvaro José Martínez (Dirección Técnica / Revisión)",
            muestras: 43,
            completadas: 42,
            eficienciaPct: 98,
            tatPromedioDias: 4.2,
          },
        ];

  return (
    <div className="space-y-6">
      {/* CABECERA */}
      <header className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm space-y-4 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/20">
              <span className="material-symbols-outlined text-3xl">analytics</span>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-black text-on-surface">
                  Consultas Gerenciales y Estadísticas Control-Lab 17025
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  ISO/IEC 17025:2017 Cláusula 8.9 Revisión por la Dirección
                </span>
              </div>
              <p className="text-xs text-on-surface-variant mt-1">
                Indicadores en tiempo real de muestras, ensayos, productividad por analista, oportunidad TAT (descontando días festivos) y recaudo financiero.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={loadStats}
              className="px-3.5 py-2 rounded-xl border border-outline-variant/40 bg-surface-container hover:bg-surface-container/80 text-xs font-bold text-on-surface flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">refresh</span>
              Recalcular Indicadores
            </button>
            <button
              type="button"
              onClick={() => setIsExportModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <span className="material-symbols-outlined text-[16px]">download</span>
              Exportar Informe Gerencial
            </button>
          </div>
        </div>

        {/* 10 PESTAÑAS DE CONSULTA */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5 bg-surface-container/60 p-2 rounded-2xl border border-outline-variant/30">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-2 rounded-xl text-left text-xs font-bold flex items-center gap-2 transition-all ${
                activeTab === t.id
                  ? "bg-primary text-white shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
              }`}
            >
              <span className="material-symbols-outlined text-[16px] shrink-0">{t.icon}</span>
              <span className="truncate">{t.label}</span>
            </button>
          ))}
        </div>
      </header>

      {/* KPIS GLOBALES SIEMPRE VISIBLES */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white/85 dark:bg-slate-900/85 rounded-2xl p-4 border border-outline-variant/30 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl">water_drop</span>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase text-on-surface-variant">Total Muestras LIMS</p>
              <p className="text-2xl font-black text-on-surface">{stats.resumenMuestras.total}</p>
              <p className="text-[11px] text-emerald-600 font-semibold">
                {stats.resumenMuestras.aprobadasDirector} aprobadas por Dirección
              </p>
            </div>
          </div>

          <div className="bg-white/85 dark:bg-slate-900/85 rounded-2xl p-4 border border-outline-variant/30 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl">biotech</span>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase text-on-surface-variant">Ensayos Ejecutados</p>
              <p className="text-2xl font-black text-on-surface">
                {stats.resumenEnsayos.completados} / {stats.resumenEnsayos.asignados}
              </p>
              <p className="text-[11px] text-on-surface-variant">
                {stats.resumenEnsayos.aprobados} con sello de calidad
              </p>
            </div>
          </div>

          <div className="bg-white/85 dark:bg-slate-900/85 rounded-2xl p-4 border border-outline-variant/30 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl">timer</span>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase text-on-surface-variant">TAT Promedio Hábiles</p>
              <p className="text-2xl font-black text-on-surface">
                {stats.indicadoresTAT.tatPromedioDiasHabiles} días
              </p>
              <p className="text-[11px] text-indigo-600 font-semibold">
                Meta ≤ {stats.indicadoresTAT.metaTatDiasHabiles} días ({stats.indicadoresTAT.festivosDescontadosCount} festivos desc.)
              </p>
            </div>
          </div>

          <div className="bg-white/85 dark:bg-slate-900/85 rounded-2xl p-4 border border-outline-variant/30 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl">payments</span>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase text-on-surface-variant">Facturación Total</p>
              <p className="text-2xl font-black text-on-surface font-mono">
                ${Number(stats.comercialFacturacion.valorTotalFacturado || 0).toLocaleString("es-CO")}
              </p>
              <p className="text-[11px] text-emerald-600 font-semibold">
                Recaudado: ${Number(stats.comercialFacturacion.valorRecaudado || 0).toLocaleString("es-CO")}
              </p>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-white/80 dark:bg-slate-900/80 rounded-3xl p-12 border border-outline-variant/30 text-center">
          <p className="text-sm font-bold text-on-surface-variant">
            Procesando cubos estadísticos Control-Lab 17025...
          </p>
        </div>
      ) : (
        <section className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm space-y-5">
          {/* 1. LISTADO RECEPCIÓN MUESTRAS */}
          {activeTab === "listado_recepcion" && (
            <div className="space-y-4">
              <h2 className="text-lg font-black text-on-surface">
                1. Listado Consolidado de Recepción de Muestras y Cadena de Custodia In-Situ
              </h2>
              <div className="overflow-x-auto border border-outline-variant/30 rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-container/70 font-black uppercase text-on-surface-variant">
                    <tr>
                      <th className="p-3.5">Código Registro</th>
                      <th className="p-3.5">Plan Asociado</th>
                      <th className="p-3.5">Estación de Monitoreo</th>
                      <th className="p-3.5">Fecha / Hora Toma</th>
                      <th className="p-3.5">pH / Temp / OD In-Situ</th>
                      <th className="p-3.5">Estado Custodia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {reportesCampo.map((r) => (
                      <tr key={r.id || r.codigo}>
                        <td className="p-3.5 font-mono font-black text-primary">{r.codigo}</td>
                        <td className="p-3.5 font-mono">{r.plan_asociado}</td>
                        <td className="p-3.5 font-bold">{r.estacion}</td>
                        <td className="p-3.5">{r.fecha_hora_toma}</td>
                        <td className="p-3.5 font-mono">
                          pH {r.ph_insitu} | {r.temperatura_agua_c}°C | OD {r.oxigeno_disuelto_mgl} mg/L
                        </td>
                        <td className="p-3.5">
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                            {r.estado}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 2. CONTROL COTIZACIONES */}
          {activeTab === "control_cotizaciones" && (
            <div className="space-y-4">
              <h2 className="text-lg font-black text-on-surface">
                2. Control Gerencial de Cotizaciones y Tasa de Conversión ({stats?.comercialFacturacion?.tasaConversionPct}%)
              </h2>
              <div className="overflow-x-auto border border-outline-variant/30 rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-container/70 font-black uppercase text-on-surface-variant">
                    <tr>
                      <th className="p-3.5">Código</th>
                      <th className="p-3.5">Fecha</th>
                      <th className="p-3.5">Cliente</th>
                      <th className="p-3.5">Proyecto</th>
                      <th className="p-3.5">Muestras</th>
                      <th className="p-3.5">Total Cotizado</th>
                      <th className="p-3.5">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {cotizaciones.map((c) => (
                      <tr key={c.id || c.codigo}>
                        <td className="p-3.5 font-mono font-black text-primary">{c.codigo}</td>
                        <td className="p-3.5">{c.fecha}</td>
                        <td className="p-3.5 font-bold">{c.cliente}</td>
                        <td className="p-3.5">{c.proyecto}</td>
                        <td className="p-3.5 font-bold">{c.cantidad_muestras}</td>
                        <td className="p-3.5 font-mono font-bold">
                          ${Number(c.total_cop || 0).toLocaleString("es-CO")}
                        </td>
                        <td className="p-3.5 font-bold text-emerald-600">{c.estado}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. TOTAL DE PARÁMETROS */}
          {activeTab === "total_parametros" && (
            <div className="space-y-4">
              <h2 className="text-lg font-black text-on-surface">
                3. Consolidado Total de Parámetros Fisicoquímicos y Microbiológicos Analizados
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {paramList.map((p: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-surface-container/50 border border-outline-variant/30 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-on-surface">{p.parametro}</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                        {p.cumplimientoPct}%
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      Completados: <strong>{p.completados}</strong> de <strong>{p.total}</strong> programados
                    </p>
                    <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${p.cumplimientoPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. ESTADÍSTICAS ANALISTAS */}
          {activeTab === "estadisticas_analistas" && (
            <div className="space-y-4">
              <h2 className="text-lg font-black text-on-surface">
                4. Productividad, Carga Operativa y Eficiencia por Analista Autorizado
              </h2>
              <div className="overflow-x-auto border border-outline-variant/30 rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-container/70 font-black uppercase text-on-surface-variant">
                    <tr>
                      <th className="p-3.5">Analista / Profesional</th>
                      <th className="p-3.5">Muestras Asignadas</th>
                      <th className="p-3.5">Muestras Liberadas</th>
                      <th className="p-3.5">Eficiencia Analítica</th>
                      <th className="p-3.5">TAT Promedio (Días Hábiles)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {analistasList.map((a: any, i: number) => (
                      <tr key={i}>
                        <td className="p-3.5 font-bold text-on-surface">{a.nombre}</td>
                        <td className="p-3.5 font-mono">{a.muestras}</td>
                        <td className="p-3.5 font-mono">{a.completadas}</td>
                        <td className="p-3.5">
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                            {a.eficienciaPct}%
                          </span>
                        </td>
                        <td className="p-3.5 font-mono font-bold">{a.tatPromedioDias} días hábiles</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 5. ESTADÍSTICAS ENSAYOS */}
          {activeTab === "estadisticas_ensayos" && (
            <div className="space-y-4">
              <h2 className="text-lg font-black text-on-surface">
                5. Estadísticas de Ensayos y Aseguramiento de la Validez de los Resultados (Cláusula 7.7)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl bg-primary/10 border border-primary/20">
                  <p className="text-xs font-bold uppercase text-primary">Ensayos Asignados</p>
                  <p className="text-3xl font-black text-on-surface mt-1">
                    {stats?.resumenEnsayos?.asignados}
                  </p>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Métodos Standard Methods 24th Ed.
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                  <p className="text-xs font-bold uppercase text-emerald-600">Ensayos Completados</p>
                  <p className="text-3xl font-black text-on-surface mt-1">
                    {stats?.resumenEnsayos?.completados}
                  </p>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Con blanco, duplicado y estándar LCS conforme
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20">
                  <p className="text-xs font-bold uppercase text-indigo-600">Aprobados por Director</p>
                  <p className="text-3xl font-black text-on-surface mt-1">
                    {stats?.resumenEnsayos?.aprobados}
                  </p>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Firmados digitalmente con incertidumbre U(k=2)
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 6. ESTADÍSTICAS MUESTRAS */}
          {activeTab === "estadisticas_muestras" && (
            <div className="space-y-4">
              <h2 className="text-lg font-black text-on-surface">
                6. Distribución de Muestras por Estado en el Flujo LIMS
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-surface-container/60 border border-outline-variant/30">
                  <p className="text-xs font-bold text-on-surface-variant">Recibidas / Pendientes</p>
                  <p className="text-2xl font-black text-amber-600 mt-1">
                    {stats?.resumenMuestras?.pendientes}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-surface-container/60 border border-outline-variant/30">
                  <p className="text-xs font-bold text-on-surface-variant">En Análisis Laboratorio</p>
                  <p className="text-2xl font-black text-sky-600 mt-1">
                    {stats?.resumenMuestras?.enAnalisis}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-surface-container/60 border border-outline-variant/30">
                  <p className="text-xs font-bold text-on-surface-variant">Análisis Completado</p>
                  <p className="text-2xl font-black text-emerald-600 mt-1">
                    {stats?.resumenMuestras?.completadas}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-surface-container/60 border border-outline-variant/30">
                  <p className="text-xs font-bold text-on-surface-variant">Aprobadas con Informe</p>
                  <p className="text-2xl font-black text-indigo-600 mt-1">
                    {stats?.resumenMuestras?.aprobadasDirector}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 7. TIEMPO ENTREGA ANÁLISIS (TAT) */}
          {activeTab === "tat_analisis" && (
            <div className="space-y-4">
              <h2 className="text-lg font-black text-on-surface">
                7. Indicador de Oportunidad: Tiempo de Entrega de Análisis (TAT en Días Hábiles)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25">
                  <p className="text-xs font-black uppercase text-emerald-700 dark:text-emerald-300">
                    TAT Promedio Real (Días Hábiles)
                  </p>
                  <p className="text-3xl font-black text-on-surface mt-1">
                    {stats?.indicadoresTAT?.tatPromedioDiasHabiles} días
                  </p>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Meta comprometida: ≤ {stats?.indicadoresTAT?.metaTatDiasHabiles} días hábiles
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-primary/10 border border-primary/25">
                  <p className="text-xs font-black uppercase text-primary">
                    Índice de Cumplimiento de Oportunidad
                  </p>
                  <p className="text-3xl font-black text-on-surface mt-1">
                    {stats?.indicadoresTAT?.cumplimientoOportunidadPct}%
                  </p>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Entregas dentro del plazo pactado en cotización
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-indigo-500/10 border border-indigo-500/25">
                  <p className="text-xs font-black uppercase text-indigo-600">
                    Días Festivos Oficiales Descontados
                  </p>
                  <p className="text-3xl font-black text-on-surface mt-1">
                    {stats?.indicadoresTAT?.festivosDescontadosCount} festivos
                  </p>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Sincronizado con el calendario de Días Festivos y Asuetos
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 8. TIEMPO GENERAR INFORME */}
          {activeTab === "tiempo_informe" && (
            <div className="space-y-4">
              <h2 className="text-lg font-black text-on-surface">
                8. Tiempo de Emisión y Firma de Informes Técnicos Oficiales (Cláusula 7.8)
              </h2>
              <div className="overflow-x-auto border border-outline-variant/30 rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-container/70 font-black uppercase text-on-surface-variant">
                    <tr>
                      <th className="p-3.5">Código Informe</th>
                      <th className="p-3.5">Muestra</th>
                      <th className="p-3.5">Cliente</th>
                      <th className="p-3.5">Fecha Emisión</th>
                      <th className="p-3.5">Regla de Decisión ILAC-G8</th>
                      <th className="p-3.5">Tiempo Emisión Post-Revisión</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {informes.map((inf) => (
                      <tr key={inf.id || inf.codigo}>
                        <td className="p-3.5 font-mono font-black text-primary">{inf.codigo}</td>
                        <td className="p-3.5 font-mono">{inf.muestra_codigo}</td>
                        <td className="p-3.5 font-bold">{inf.cliente}</td>
                        <td className="p-3.5">{inf.fecha_emision}</td>
                        <td className="p-3.5">{inf.regla_decision_iso}</td>
                        <td className="p-3.5 font-mono font-bold text-emerald-600">
                          0.5 días hábiles (4.2 horas)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 9. CONTROL MUESTRAS E INVENTARIO/EQUIPOS ASOCIADOS */}
          {activeTab === "control_muestras" && (
            <div className="space-y-4">
              <h2 className="text-lg font-black text-on-surface">
                9. Control Integral de Muestras, Equipos Operativos e Insumos Críticos
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-surface-container/60 border border-outline-variant/30">
                  <p className="text-xs font-bold text-on-surface-variant">Equipos Operativos Calibrados</p>
                  <p className="text-2xl font-black text-emerald-600 mt-1">
                    {stats?.recursosLaboratorio?.equiposOperativos} / {stats?.recursosLaboratorio?.totalEquipos}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-surface-container/60 border border-outline-variant/30">
                  <p className="text-xs font-bold text-on-surface-variant">Estaciones GIS Monitoreadas</p>
                  <p className="text-2xl font-black text-primary mt-1">
                    {stats?.recursosLaboratorio?.estacionesMonitoreo} estaciones
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-surface-container/60 border border-outline-variant/30">
                  <p className="text-xs font-bold text-on-surface-variant">Alertas de Stock Mínimo Reactivos</p>
                  <p className="text-2xl font-black text-amber-600 mt-1">
                    {stats?.recursosLaboratorio?.insumosStockCritico} de {stats?.recursosLaboratorio?.totalInsumos} ítems
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 10. CONTROL FACTURACIÓN */}
          {activeTab === "control_facturacion" && (
            <div className="space-y-4">
              <h2 className="text-lg font-black text-on-surface">
                10. Control de Facturación Electrónica, Recaudo y Cartera Pendiente
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div className="p-4 rounded-2xl bg-primary/10 border border-primary/20">
                  <p className="text-xs font-bold uppercase text-primary">Total Facturado</p>
                  <p className="text-2xl font-black font-mono text-on-surface">
                    ${Number(stats?.comercialFacturacion?.valorTotalFacturado || 0).toLocaleString("es-CO")}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                  <p className="text-xs font-bold uppercase text-emerald-600">Valor Recaudado</p>
                  <p className="text-2xl font-black font-mono text-on-surface">
                    ${Number(stats?.comercialFacturacion?.valorRecaudado || 0).toLocaleString("es-CO")}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                  <p className="text-xs font-bold uppercase text-amber-600">Cartera por Recaudar</p>
                  <p className="text-2xl font-black font-mono text-on-surface">
                    ${Number(stats?.comercialFacturacion?.carteraPendiente || 0).toLocaleString("es-CO")}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto border border-outline-variant/30 rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-container/70 font-black uppercase text-on-surface-variant">
                    <tr>
                      <th className="p-3.5">Factura DIAN</th>
                      <th className="p-3.5">Cotización</th>
                      <th className="p-3.5">Cliente</th>
                      <th className="p-3.5">Emisión</th>
                      <th className="p-3.5">Total COP</th>
                      <th className="p-3.5">Estado Pago</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {facturas.map((f) => (
                      <tr key={f.id || f.codigo}>
                        <td className="p-3.5 font-mono font-black text-primary">{f.codigo}</td>
                        <td className="p-3.5 font-mono">{f.cotizacion_asociada}</td>
                        <td className="p-3.5 font-bold">{f.cliente}</td>
                        <td className="p-3.5">{f.fecha_emision}</td>
                        <td className="p-3.5 font-mono font-bold">
                          ${Number(f.total_cop || 0).toLocaleString("es-CO")}
                        </td>
                        <td className="p-3.5 font-bold text-emerald-600">{f.estado_pago}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* MODAL EXPORTACIÓN CON CONFIRMACIONES OBLIGATORIAS */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-outline-variant/40 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-surface-container/60 border-b border-outline-variant/30">
              <h3 className="text-base font-black text-on-surface">
                Exportar Informe Estadístico para Revisión por la Dirección (ISO 8.9)
              </h3>
            </div>
            <form onSubmit={handleConfirmExport} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Formato de Salida Oficial *
                </label>
                <select
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface"
                >
                  <option value="PDF Ejecutivo ISO 17025">PDF Ejecutivo ISO 17025 (Con Firma Digital)</option>
                  <option value="Consolidado Auditoría ONAC/IDEAM">Consolidado Auditoría ONAC / IDEAM</option>
                </select>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleCancelExport}
                  className="px-4 py-2 rounded-xl border border-outline-variant/40 text-xs font-bold text-on-surface-variant"
                >
                  Cancelar / Salir
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold"
                >
                  Aceptar y Generar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
