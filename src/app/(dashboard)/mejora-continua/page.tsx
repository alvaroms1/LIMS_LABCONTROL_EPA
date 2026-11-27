"use client";

import React, { useState } from "react";
import Link from "next/link";
import LimsCrudModule from "@/components/LimsCrudModule";
import { saveLimsItem } from "@/app/limsEnterpriseActions";

type TabType = "acpm" | "qyr" | "revision_resultados";

export default function MejoraContinuaPage() {
  const [activeTab, setActiveTab] = useState<TabType>("acpm");

  const tabs: { id: TabType; label: string; icon: string }[] = [
    { id: "acpm", label: "Mejoramiento / ACPM", icon: "trending_up" },
    { id: "qyr", label: "Consulta QyR (Quejas y Reclamos)", icon: "support_agent" },
    { id: "revision_resultados", label: "Revisión de Resultados (7.7 / 7.8)", icon: "fact_check" },
  ];

  const handleCloseEficaz = async (item: any, reload: () => Promise<void>) => {
    if (!window.confirm("¿Desea confirmar el guardado de esta información?")) return;
    await saveLimsItem("mejora_planes", {
      ...item,
      avance: 100,
      estado: "Cerrado Eficaz",
    });
    await reload();
  };

  return (
    <div className="space-y-6">
      {/* CABECERA */}
      <header className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-500/20">
            <span className="material-symbols-outlined text-3xl">trending_up</span>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black text-on-surface">
                Mejora Continua, ACPM y Quejas (QyR)
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                ISO/IEC 17025:2017 Cláusulas 7.9, 7.10, 8.6 y 8.7
              </span>
            </div>
            <p className="text-xs text-on-surface-variant mt-1">
              Gestión de Acciones Correctivas, Preventivas y de Mejora (ACPM), análisis de causa raíz, atención imparcial de Quejas y Reclamos y enlace con Revisión de Resultados.
            </p>
          </div>
        </div>

        {/* PESTAÑAS */}
        <div className="flex flex-wrap gap-1.5 bg-surface-container/70 p-1.5 rounded-2xl border border-outline-variant/30">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                activeTab === t.id
                  ? "bg-primary text-white shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* PESTAÑA 1: MEJORAMIENTO / ACPM */}
      {activeTab === "acpm" && (
        <LimsCrudModule
          collectionName="mejora_planes"
          title="Planes de Mejoramiento Continuo / Acciones Correctivas y Preventivas (ACPM)"
          subtitle="Tratamiento de hallazgos de auditorías ONAC, IDEAM, ensayos de aptitud y oportunidades de mejora"
          isoClause="Cláusula 8.6 Mejora y 8.7 Acciones Correctivas"
          createButtonLabel="Nuevo Plan ACPM"
          extraRowActions={(item, reload) =>
            item.estado !== "Cerrado Eficaz" ? (
              <button
                type="button"
                onClick={() => handleCloseEficaz(item, reload)}
                className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1"
                title="Verificar eficacia y cerrar al 100%"
              >
                <span className="material-symbols-outlined text-[14px]">task_alt</span>
                Cerrar 100%
              </button>
            ) : null
          }
          columns={[
            { key: "codigo", label: "Código ACPM" },
            { key: "origen", label: "Origen" },
            { key: "tipo_hallazgo", label: "Tipo Hallazgo" },
            { key: "clausula_iso", label: "Cláusula 17025" },
            { key: "descripcion", label: "Descripción / Hallazgo" },
            {
              key: "avance",
              label: "% Avance",
              render: (val) => (
                <div className="flex items-center gap-2 min-w-[90px]">
                  <div className="w-16 h-2 rounded-full bg-surface-container overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{ width: `${Math.min(100, Number(val || 0))}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono font-bold">{val || 0}%</span>
                </div>
              ),
            },
            { key: "responsable", label: "Responsable" },
            { key: "fecha_compromiso", label: "Compromiso" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código Plan ACPM", placeholder: "PM-2026-003", required: true },
            {
              name: "origen",
              label: "Fuente / Origen del Hallazgo",
              type: "select",
              options: [
                "Auditoría Interna ISO/IEC 17025",
                "Evaluación Externa IDEAM",
                "Evaluación Externa ONAC",
                "Ensayo de Aptitud Interlaboratorio (EA)",
                "Control de Trabajo No Conforme (7.10)",
                "Revisión por la Dirección (8.9)",
              ],
              required: true,
            },
            {
              name: "tipo_hallazgo",
              label: "Clasificación del Hallazgo",
              type: "select",
              options: [
                "No Conformidad Mayor",
                "No Conformidad Menor",
                "Oportunidad de Mejora",
                "Acción Preventiva / Riesgo",
              ],
              required: true,
            },
            {
              name: "clausula_iso",
              label: "Cláusula ISO/IEC 17025 Asociada",
              placeholder: "Ej: 7.7.1 Control de calidad analítico",
              required: true,
            },
            { name: "responsable", label: "Responsable de Ejecución", required: true },
            { name: "fecha_compromiso", label: "Fecha Límite de Compromiso", type: "date", required: true },
            { name: "avance", label: "Porcentaje de Avance (%)", type: "number", required: true },
            {
              name: "estado",
              label: "Estado del Plan",
              type: "select",
              options: ["Abierto", "En Ejecución", "En Verificación de Eficacia", "Cerrado Eficaz"],
              required: true,
            },
            { name: "descripcion", label: "Descripción Detallada del Hallazgo", type: "textarea", required: true, fullWidth: true },
            { name: "causa_raiz", label: "Análisis de Causa Raíz (5 Porqués / Ishikawa)", type: "textarea", required: true, fullWidth: true },
            { name: "accion_propuesta", label: "Plan de Acción Correctiva / Mejora y Evidencia", type: "textarea", required: true, fullWidth: true },
          ]}
        />
      )}

      {/* PESTAÑA 2: QUEJAS Y RECLAMOS (QyR) */}
      {activeTab === "qyr" && (
        <LimsCrudModule
          collectionName="mejora_qyr"
          title="Consulta y Gestión de Quejas, Reclamos y Sugerencias (QyR)"
          subtitle="Revisión y decisión tomada por personal independiente no involucrado en las actividades de laboratorio originales"
          isoClause="Cláusula 7.9 Quejas"
          createButtonLabel="Radicar Queja / Reclamo"
          columns={[
            { key: "codigo", label: "Radicado QyR" },
            { key: "fecha_recepcion", label: "Fecha" },
            { key: "cliente", label: "Cliente / Entidad" },
            { key: "tipo", label: "Tipo" },
            { key: "muestra_asociada", label: "Muestra" },
            { key: "motivo", label: "Motivo / Solicitud" },
            { key: "dias_respuesta", label: "Días Resp." },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código Radicado QyR", placeholder: "QYR-2026-003", required: true },
            { name: "fecha_recepcion", label: "Fecha de Recepción", type: "date", required: true },
            { name: "cliente", label: "Cliente o Entidad Remitente", required: true },
            { name: "contacto", label: "Nombre y Cargo del Contacto", required: true },
            {
              name: "tipo",
              label: "Tipo de Petición",
              type: "select",
              options: [
                "Reclamo Técnico",
                "Queja de Servicio / Tiempos",
                "Apelación de Conformidad",
                "Sugerencia / Felicitación",
              ],
              required: true,
            },
            { name: "muestra_asociada", label: "Código de Muestra o Informe Asociado", placeholder: "MUE-2026-089" },
            { name: "dias_respuesta", label: "Tiempo de Respuesta (Días Hábiles)", type: "number" },
            {
              name: "estado",
              label: "Estado del Trámite",
              type: "select",
              options: ["Recibida en Validación", "En Investigación Técnica", "Cerrado Satisfactorio", "Escalado a ACPM"],
              required: true,
            },
            { name: "motivo", label: "Descripción del Motivo de la Queja o Reclamo", type: "textarea", required: true, fullWidth: true },
            {
              name: "analisis_imparcialidad",
              label: "Verificación de Imparcialidad (Cláusula 7.9.6 - Evaluador Independiente)",
              type: "textarea",
              required: true,
              fullWidth: true,
            },
            { name: "respuesta_emitida", label: "Respuesta Oficial Emitida al Cliente", type: "textarea", fullWidth: true },
          ]}
        />
      )}

      {/* PESTAÑA 3: REVISIÓN DE RESULTADOS (INTEGRACIÓN CON /revision) */}
      {activeTab === "revision_resultados" && (
        <section className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-8 border border-outline-variant/30 shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <span className="px-3 py-1 rounded-full text-xs font-black bg-primary/10 text-primary border border-primary/20">
                ISO/IEC 17025:2017 — Cláusulas 7.7, 7.8 y 7.10
              </span>
              <h2 className="text-xl font-black text-on-surface">
                Integración Directa con Revisión Crítica de Resultados y Trabajo No Conforme
              </h2>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                En el sistema LIMS-17025 del EPA Cartagena, cualquier desviación en controles de calidad analíticos (blancos de reactivo, estándares de verificación LCS, duplicados RPD o curvas de calibración R² &lt; 0.995) detectada durante la <strong>Revisión de Resultados</strong> puede desencadenar un Plan de Mejoramiento (ACPM).
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <Link
                href="/revision"
                className="px-5 py-3 rounded-2xl bg-primary hover:bg-primary/90 text-white text-sm font-black flex items-center gap-2 shadow-md transition-all"
              >
                <span className="material-symbols-outlined">fact_check</span>
                Ir a Revisión de Resultados (/revision)
              </Link>
              <Link
                href="/ensayos"
                className="px-5 py-3 rounded-2xl bg-surface-container hover:bg-surface-container/80 text-on-surface text-sm font-bold flex items-center gap-2 border border-outline-variant/40 transition-all"
              >
                <span className="material-symbols-outlined">biotech</span>
                Ver Captura Analítica (/ensayos)
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-outline-variant/25">
            <div className="p-5 rounded-2xl bg-surface-container/50 border border-outline-variant/30 space-y-2">
              <div className="flex items-center gap-2 text-primary font-black text-sm">
                <span className="material-symbols-outlined">verified_user</span>
                1. Segregación de Funciones
              </div>
              <p className="text-xs text-on-surface-variant">
                El Director Técnico revisa y aprueba resultados de muestras liberadas por los analistas antes de autorizar la emisión del Informe Oficial.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-surface-container/50 border border-outline-variant/30 space-y-2">
              <div className="flex items-center gap-2 text-emerald-600 font-black text-sm">
                <span className="material-symbols-outlined">monitoring</span>
                2. Cartas de Control Shewhart
              </div>
              <p className="text-xs text-on-surface-variant">
                Verificación automática de criterios de aceptación metrológicos (Recuperación 90%–110%, RPD ≤ 10%) en cada lote analítico.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-surface-container/50 border border-outline-variant/30 space-y-2">
              <div className="flex items-center gap-2 text-amber-600 font-black text-sm">
                <span className="material-symbols-outlined">gpp_maybe</span>
                3. Enlace con ACPM
              </div>
              <p className="text-xs text-on-surface-variant">
                Cuando un resultado es devuelto por revisión técnica, se registra la trazabilidad forense y se vincula a las acciones correctivas de este módulo.
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
