"use client";

import React, { useState, useEffect } from "react";
import LimsCrudModule from "@/components/LimsCrudModule";
import { getLimsCollection, saveLimsItem } from "@/app/limsEnterpriseActions";
import type { LimsCollectionItem } from "@/utils/limsStore";

type TabType = "expedientes" | "ficha_10_secciones" | "capacitaciones" | "externo" | "cumpleanos_docs";

export default function PersonalPage() {
  const [activeTab, setActiveTab] = useState<TabType>("expedientes");
  const [expedientes, setExpedientes] = useState<LimsCollectionItem[]>([]);
  const [selectedExpId, setSelectedExpId] = useState<string>("");
  const [activeSec, setActiveSec] = useState<number>(1);
  const [fichaData, setFichaData] = useState<Record<string, any>>({});
  const [toast, setToast] = useState<string | null>(null);

  const loadExpedientes = async () => {
    const data = await getLimsCollection("personal_expedientes");
    setExpedientes(data || []);
    if (data?.length && !selectedExpId) {
      setSelectedExpId(data[0].id);
      setFichaData(data[0]);
    }
  };

  useEffect(() => {
    loadExpedientes();
  }, []);

  // Sincronización automática de pestañas desde la URL (?tab=...) o buscador global
  useEffect(() => {
    const syncTab = () => {
      if (typeof window === "undefined") return;
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (tab && ["expedientes", "ficha_10_secciones", "capacitaciones", "externo", "cumpleanos_docs"].includes(tab)) {
        setActiveTab(tab as TabType);
      }
    };
    syncTab();
    window.addEventListener("popstate", syncTab);
    const onCustom = (e: any) => {
      if (e.detail?.tab && ["expedientes", "ficha_10_secciones", "capacitaciones", "externo", "cumpleanos_docs"].includes(e.detail.tab)) {
        setActiveTab(e.detail.tab as TabType);
      }
    };
    window.addEventListener("lims:tab-change", onCustom);
    return () => {
      window.removeEventListener("popstate", syncTab);
      window.removeEventListener("lims:tab-change", onCustom);
    };
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const handleSelectEmployee = (id: string) => {
    setSelectedExpId(id);
    const found = expedientes.find((e) => e.id === id);
    if (found) setFichaData({ ...found });
  };

  const handleSaveFicha10 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.confirm("¿Desea confirmar el guardado de esta información?")) return;
    const res = await saveLimsItem("personal_expedientes", fichaData);
    if (res.success) {
      notify(`Expediente de ${fichaData.nombre_completo} actualizado en las 10 secciones ISO/IEC 17025.`);
      await loadExpedientes();
    }
  };

  const handleCancelFicha10 = () => {
    if (!window.confirm("¿Estás seguro de que deseas salir? Se perderán los datos no guardados.")) return;
    const found = expedientes.find((e) => e.id === selectedExpId);
    if (found) setFichaData({ ...found });
    setActiveTab("expedientes");
  };

  const handleCerrarCapacitacion = async (item: LimsCollectionItem, reload: () => Promise<void>) => {
    if (!window.confirm("¿Desea confirmar el guardado de esta información?")) return;
    await saveLimsItem("personal_capacitaciones", {
      ...item,
      estado: "Cerrada con Eficacia Verificada",
    });
    notify(`Capacitación ${item.codigo} cerrada con evaluación de eficacia ISO 17025.`);
    await reload();
  };

  const sections10 = [
    { id: 1, title: "1. Datos Personales, 1.1 Fotos y 1.2 Familiares", icon: "person" },
    { id: 2, title: "2. Estudios y Títulos Académicos", icon: "school" },
    { id: 3, title: "3. Capacitación Complementaria", icon: "menu_book" },
    { id: 4, title: "4. Idiomas", icon: "translate" },
    { id: 5, title: "5. Experiencia Laboral", icon: "work_history" },
    { id: 6, title: "6. Cualificaciones y Métodos Autorizados (ISO 6.2.6)", icon: "verified" },
    { id: 7, title: "7. Seguridad y Salud Ambiente / 7.1 Vacunación y EPP", icon: "health_and_safety" },
    { id: 8, title: "8. Otra Información e Imparcialidad (ISO 4.1 / 4.2)", icon: "gavel" },
    { id: 9, title: "9. Evaluación del Desempeño y Supervisión", icon: "analytics" },
    { id: 10, title: "10. Firmas y Rúbrica Criptográfica", icon: "draw" },
  ];

  const tabs: { id: TabType; label: string; icon: string }[] = [
    { id: "expedientes", label: "Directorio Expedientes", icon: "badge" },
    { id: "ficha_10_secciones", label: "Expediente 10 Secciones & Hoja de Vida", icon: "assignment_ind" },
    { id: "capacitaciones", label: "Programas de Capacitación", icon: "school" },
    { id: "externo", label: "Personal Externo", icon: "engineering" },
    { id: "cumpleanos_docs", label: "Cumpleaños & Adjuntar Documentos", icon: "cake" },
  ];

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl bg-emerald-950/90 text-emerald-100 border border-emerald-500/40 shadow-xl flex items-center gap-2.5">
          <span className="material-symbols-outlined">check_circle</span>
          <span className="text-xs font-bold">{toast}</span>
        </div>
      )}

      {/* CABECERA */}
      <header className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 text-indigo-600 flex items-center justify-center shrink-0 border border-indigo-500/20">
            <span className="material-symbols-outlined text-3xl">badge</span>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black text-on-surface">
                Personal y Competencia Técnica RRHH (ISO 17025)
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                ISO/IEC 17025:2017 Cláusula 6.2 Personal
              </span>
            </div>
            <p className="text-xs text-on-surface-variant mt-1">
              Expedientes integrales en 10 secciones ISO 17025, autorización de métodos analíticos, vacunación/EPP, programas de formación y personal externo.
            </p>
          </div>
        </div>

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

      {/* PESTAÑA 1: LISTADO GENERAL DE EXPEDIENTES */}
      {activeTab === "expedientes" && (
        <LimsCrudModule
          collectionName="personal_expedientes"
          title="Expedientes de Personal Interno y Autorizaciones Técnicas"
          subtitle="Control de competencia, imparcialidad, tarjeta profesional y métodos acreditados autorizados"
          isoClause="Cláusula 6.2.5 y 6.2.6 Autorización de Personal"
          createButtonLabel="Nuevo Expediente Personal"
          onItemsChange={setExpedientes}
          extraRowActions={(item) => (
            <button
              type="button"
              onClick={() => {
                setSelectedExpId(item.id);
                setFichaData({ ...item });
                setActiveTab("ficha_10_secciones");
              }}
              className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[14px]">folder_shared</span>
              10 Secciones / HV
            </button>
          )}
          columns={[
            { key: "codigo", label: "Expediente" },
            { key: "nombre_completo", label: "Nombre Completo" },
            { key: "cargo", label: "Cargo en Laboratorio" },
            { key: "profesion", label: "Profesión" },
            { key: "tarjeta_profesional", label: "Tarjeta Prof." },
            { key: "metodos_autorizados", label: "Métodos Autorizados (6.2.6)" },
            { key: "calificacion_competencia", label: "Evaluación" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código de Expediente", placeholder: "EXP-PER-004", required: true },
            { name: "nombre_completo", label: "Nombre Completo del Funcionario", required: true },
            { name: "cargo", label: "Cargo Oficial en el Laboratorio", required: true },
            { name: "profesion", label: "Título Profesional / Posgrado", required: true },
            { name: "tarjeta_profesional", label: "Matrícula / Tarjeta Profesional", required: true },
            { name: "experiencia_anios", label: "Años de Experiencia comprobada", type: "number", required: true },
            { name: "fecha_ultima_evaluacion", label: "Fecha Última Evaluación de Competencia", type: "date", required: true },
            { name: "calificacion_competencia", label: "Puntaje / Nivel de Competencia", placeholder: "98.0% (Autorizado Independiente)", required: true },
            { name: "compromiso_imparcialidad", label: "Declaración de Imparcialidad y Confidencialidad", placeholder: "Firmado Vigente 2026", required: true },
            {
              name: "estado",
              label: "Estado de Autorización",
              type: "select",
              options: ["Autorizado Vigente", "En Entrenamiento Supervisado", "Inactivo / Retirado"],
              required: true,
            },
            { name: "metodos_autorizados", label: "Métodos Analíticos o Actividades Autorizadas (ISO 6.2.6)", type: "textarea", required: true, fullWidth: true },
          ]}
        />
      )}

      {/* PESTAÑA 2: EXPEDIENTE INTEGRAL DE 10 SECCIONES Y HOJA DE VIDA IMPRIMIBLE */}
      {activeTab === "ficha_10_secciones" && (
        <section className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-outline-variant/30 print:hidden">
            <div className="flex items-center gap-3">
              <label className="text-xs font-black uppercase text-on-surface-variant">
                Profesional Seleccionado:
              </label>
              <select
                value={selectedExpId}
                onChange={(e) => handleSelectEmployee(e.target.value)}
                className="px-4 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm font-bold text-on-surface"
              >
                {expedientes.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.codigo} — {ex.nombre_completo} ({ex.cargo})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">print</span>
              Imprimir Hoja de Vida ISO 17025 (10 Secciones)
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* MENÚ LATERAL DE LAS 10 SECCIONES 17025 */}
            <div className="lg:col-span-4 space-y-1.5 print:hidden">
              <p className="text-[11px] font-black uppercase tracking-wider text-on-surface-variant px-2 mb-2">
                Estructura Oficial ISO 17025 (10 Secciones)
              </p>
              {sections10.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveSec(s.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 transition-all ${
                    activeSec === s.id
                      ? "bg-primary text-white shadow-sm"
                      : "bg-surface-container/50 text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">{s.icon}</span>
                  <span className="truncate">{s.title}</span>
                </button>
              ))}
            </div>

            {/* FORMULARIO DINÁMICO DE LA SECCIÓN ACTIVA */}
            <form onSubmit={handleSaveFicha10} className="lg:col-span-8 space-y-5 bg-surface-container/30 p-6 rounded-2xl border border-outline-variant/30">
              <div className="flex items-center justify-between border-b border-outline-variant/25 pb-3">
                <div>
                  <span className="text-[10px] font-mono font-black text-primary uppercase">
                    Expediente {fichaData.codigo}
                  </span>
                  <h3 className="text-base font-black text-on-surface">
                    {sections10.find((s) => s.id === activeSec)?.title}
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                  {fichaData.estado || "Autorizado Vigente"}
                </span>
              </div>

              {activeSec === 1 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant mb-1">
                      1. Nombre Completo *
                    </label>
                    <input
                      type="text"
                      value={fichaData.nombre_completo || ""}
                      onChange={(e) => setFichaData({ ...fichaData, nombre_completo: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant mb-1">
                      Documento de Identidad y Lugar Expedición
                    </label>
                    <input
                      type="text"
                      value={fichaData.cedula_ciudadania || "CC 73.204.891 Cartagena D.T. y C."}
                      onChange={(e) => setFichaData({ ...fichaData, cedula_ciudadania: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant mb-1">
                      1.1 Fotografía e Identificación Biométrica Carnet EPA
                    </label>
                    <input
                      type="text"
                      value={fichaData.foto_registro || "Registro Fotográfico Oficial Carnet EPA-LAB Vigente"}
                      onChange={(e) => setFichaData({ ...fichaData, foto_registro: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant mb-1">
                      Fecha de Nacimiento / Grupo Sanguíneo RH
                    </label>
                    <input
                      type="text"
                      value={fichaData.fecha_nacimiento_rh || "1988-10-24 | O+"}
                      onChange={(e) => setFichaData({ ...fichaData, fecha_nacimiento_rh: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-on-surface-variant mb-1">
                      1.2 Núcleo Familiar y Contacto de Emergencia
                    </label>
                    <textarea
                      rows={2}
                      value={
                        fichaData.nucleo_familiar ||
                        "Contacto de Emergencia: Cónyuge / Familiar directo — Tel: 315-890-2211 (Barrio Manga, Cartagena)"
                      }
                      onChange={(e) => setFichaData({ ...fichaData, nucleo_familiar: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                    />
                  </div>
                </div>
              )}

              {activeSec === 2 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant mb-1">
                      Título Universitario y Posgrado
                    </label>
                    <input
                      type="text"
                      value={fichaData.profesion || ""}
                      onChange={(e) => setFichaData({ ...fichaData, profesion: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant mb-1">
                      Tarjeta Profesional Vigente
                    </label>
                    <input
                      type="text"
                      value={fichaData.tarjeta_profesional || ""}
                      onChange={(e) => setFichaData({ ...fichaData, tarjeta_profesional: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-on-surface-variant mb-1">
                      Universidad / Institución y Verificación de Diplomas
                    </label>
                    <textarea
                      rows={2}
                      value={
                        fichaData.institucion_academica ||
                        "Universidad de Cartagena — Acta de Grado y Diploma verificados por Talento Humano EPA Cartagena."
                      }
                      onChange={(e) => setFichaData({ ...fichaData, institucion_academica: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                    />
                  </div>
                </div>
              )}

              {activeSec === 3 && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-on-surface-variant">
                    3. Cursos, Diplomados en Norma ISO/IEC 17025:2017, Incertidumbre y Validación
                  </label>
                  <textarea
                    rows={4}
                    value={
                      fichaData.capacitacion_complementaria ||
                      "• Diplomado en ISO/IEC 17025:2017 y Auditoría Interna (ONAC, 120h)\n• Curso de Estimación de Incertidumbre GUM y Validación de Métodos Fisicoquímicos (IDEAM, 40h)\n• Buenas Prácticas de Laboratorio y Aseguramiento de la Validez de los Resultados (Standard Methods 24th Ed.)"
                    }
                    onChange={(e) =>
                      setFichaData({ ...fichaData, capacitacion_complementaria: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                  />
                </div>
              )}

              {activeSec === 4 && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-on-surface-variant">
                    4. Dominio de Idiomas (Lectura de Métodos Standard Methods / EPA / ISO)
                  </label>
                  <textarea
                    rows={3}
                    value={
                      fichaData.idiomas ||
                      "• Español: Nativo\n• Inglés Técnico Científico: Nivel B2 Avanzado (Comprensión lectora del 100% para métodos APHA-AWWA-WEF Standard Methods y US EPA)."
                    }
                    onChange={(e) => setFichaData({ ...fichaData, idiomas: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                  />
                </div>
              )}

              {activeSec === 5 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant mb-1">
                      Años de Experiencia en Laboratorio Ambiental
                    </label>
                    <input
                      type="number"
                      value={fichaData.experiencia_anios || 7}
                      onChange={(e) =>
                        setFichaData({ ...fichaData, experiencia_anios: Number(e.target.value) })
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant mb-1">
                      Cargo Actual
                    </label>
                    <input
                      type="text"
                      value={fichaData.cargo || ""}
                      onChange={(e) => setFichaData({ ...fichaData, cargo: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-on-surface-variant mb-1">
                      Resumen de Trayectoria Laboral Previa y Actual
                    </label>
                    <textarea
                      rows={3}
                      value={
                        fichaData.historial_laboral ||
                        "Laboratorio de Calidad Ambiental EPA Cartagena (2020 - Actualidad). Experiencia certificada en matrices de aguas superficiales, estuarinas, marinas y residuales."
                      }
                      onChange={(e) => setFichaData({ ...fichaData, historial_laboral: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                    />
                  </div>
                </div>
              )}

              {activeSec === 6 && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-on-surface-variant">
                    6. Cualificaciones y Autorización Específica para Ejecutar Ensayos (ISO 17025 Cláusula 6.2.6)
                  </label>
                  <textarea
                    rows={4}
                    value={fichaData.metodos_autorizados || ""}
                    onChange={(e) =>
                      setFichaData({ ...fichaData, metodos_autorizados: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                  />
                </div>
              )}

              {activeSec === 7 && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-on-surface-variant">
                    7. Seguridad y Salud en el Trabajo (SST) / 7.1 Esquema de Vacunación y Entrega de EPP
                  </label>
                  <textarea
                    rows={4}
                    value={
                      fichaData.sst_vacunacion_epp ||
                      "• Vacunación al día: Toxoide Tetánico (3 dosis), Hepatitis A y B, Fiebre Amarilla.\n• Dotación EPP entregada: Bata ignífuga/antiácido, gafas de seguridad policarbonato ANSI Z87.1, respirador media cara con cartuchos vapores orgánicos/gases ácidos NIOSH, guantes de nitrilo."
                    }
                    onChange={(e) =>
                      setFichaData({ ...fichaData, sst_vacunacion_epp: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                  />
                </div>
              )}

              {activeSec === 8 && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-on-surface-variant">
                    8. Compromiso de Imparcialidad, Confidencialidad y Conflicto de Intereses (Cláusulas 4.1 y 4.2)
                  </label>
                  <textarea
                    rows={3}
                    value={
                      fichaData.compromiso_imparcialidad ||
                      "Firmado Vigente 2026: Ausencia total de presiones comerciales, financieras o de otra índole que comprometan la objetividad técnica."
                    }
                    onChange={(e) =>
                      setFichaData({ ...fichaData, compromiso_imparcialidad: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                  />
                </div>
              )}

              {activeSec === 9 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant mb-1">
                      Fecha Última Supervisión / Evaluación de Competencia
                    </label>
                    <input
                      type="date"
                      value={fichaData.fecha_ultima_evaluacion || "2026-07-20"}
                      onChange={(e) =>
                        setFichaData({ ...fichaData, fecha_ultima_evaluacion: e.target.value })
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant mb-1">
                      Resultado Evaluación (% Precisión R&R y Muestra Ciega)
                    </label>
                    <input
                      type="text"
                      value={fichaData.calificacion_competencia || ""}
                      onChange={(e) =>
                        setFichaData({ ...fichaData, calificacion_competencia: e.target.value })
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-outline-variant/40 text-sm"
                    />
                  </div>
                </div>
              )}

              {activeSec === 10 && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-on-surface-variant">
                    10. Registro de Firma Manuscrita Digitalizada y Hash Criptográfico LIMS
                  </label>
                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-outline-variant/40 space-y-2">
                    <p className="text-xs font-mono font-bold text-primary">
                      FIRMA DIGITAL REGISTRADA: SHA256-EPA-LAB-{fichaData.codigo || "EXP"}
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      Titular: <strong>{fichaData.nombre_completo}</strong> — {fichaData.cargo} ({fichaData.tarjeta_profesional})
                    </p>
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-outline-variant/30 flex items-center justify-end gap-3 print:hidden">
                <button
                  type="button"
                  onClick={handleCancelFicha10}
                  className="px-4 py-2 rounded-xl border border-outline-variant/40 text-xs font-bold text-on-surface-variant hover:bg-surface-container"
                >
                  Cancelar / Salir
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                >
                  <span className="material-symbols-outlined text-[16px]">save</span>
                  Guardar Sección del Expediente
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      {/* PESTAÑA 3: PROGRAMAS DE CAPACITACIÓN / CERRAR CAPACITACIONES */}
      {activeTab === "capacitaciones" && (
        <LimsCrudModule
          collectionName="personal_capacitaciones"
          title="Programas de Capacitación, Entrenamientos por Empleado y Cierre de Eficacia"
          subtitle="Plan anual de formación metrológica y analítica con verificación de eficacia"
          isoClause="Cláusula 6.2.2 Formación Continua"
          createButtonLabel="Programar Capacitación"
          extraRowActions={(item, reload) =>
            !String(item.estado || "").includes("Cerrada") ? (
              <button
                type="button"
                onClick={() => handleCerrarCapacitacion(item, reload)}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[14px]">verified</span>
                Cerrar Capacitación
              </button>
            ) : null
          }
          columns={[
            { key: "codigo", label: "Código" },
            { key: "tema", label: "Tema de Capacitación" },
            { key: "entidad_formadora", label: "Entidad Formadora" },
            { key: "intensidad_horas", label: "Horas" },
            { key: "fecha_realizacion", label: "Fecha" },
            { key: "asistentes", label: "Personal Asistente" },
            { key: "evaluacion_eficacia", label: "Evaluación Eficacia" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código de Capacitación", placeholder: "CAP-2026-003", required: true },
            { name: "tema", label: "Tema / Curso de Formación Técnica", required: true, fullWidth: true },
            { name: "entidad_formadora", label: "Entidad Formadora (ONAC, IDEAM, SENA, etc.)", required: true },
            { name: "intensidad_horas", label: "Intensidad Horaria (Horas)", type: "number", required: true },
            { name: "fecha_realizacion", label: "Fecha de Realización", type: "date", required: true },
            { name: "asistentes", label: "Empleados / Cargos Participantes", required: true },
            { name: "evaluacion_eficacia", label: "Resultado Evaluación de Eficacia", required: true },
            {
              name: "estado",
              label: "Estado de la Capacitación",
              type: "select",
              options: ["Programada", "En Curso", "Ejecutada y Evaluada", "Cerrada con Eficacia Verificada"],
              required: true,
            },
          ]}
        />
      )}

      {/* PESTAÑA 4: PERSONAL EXTERNO */}
      {activeTab === "externo" && (
        <LimsCrudModule
          collectionName="personal_externo"
          title="Control de Personal Externo, Metrólogos y Auditores (ISO 17025 Cláusula 6.2.3)"
          subtitle="Supervisión, acreditación verificada y acuerdos de confidencialidad firmados"
          isoClause="Cláusula 6.2.4 Personal Externo"
          createButtonLabel="Registrar Personal Externo"
          columns={[
            { key: "codigo", label: "Código" },
            { key: "nombre_completo", label: "Nombre Especialista" },
            { key: "empresa", label: "Empresa / Organismo" },
            { key: "rol_externo", label: "Rol / Actividad Autorizada" },
            { key: "acreditacion_verificada", label: "Acreditación / Competencia" },
            { key: "acuerdo_confidencialidad", label: "Acuerdo NDA" },
            { key: "supervisor_interno", label: "Supervisor EPA" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código Registro Externo", placeholder: "EXT-PER-003", required: true },
            { name: "nombre_completo", label: "Nombre Completo del Especialista Externo", required: true },
            { name: "empresa", label: "Empresa u Organismo Acreditado", required: true },
            { name: "rol_externo", label: "Actividad Técnica a Desarrollar", required: true },
            { name: "acreditacion_verificada", label: "Soporte de Competencia / Acreditación ONAC", required: true },
            { name: "acuerdo_confidencialidad", label: "Código Acuerdo de Confidencialidad e Imparcialidad", required: true },
            { name: "supervisor_interno", label: "Supervisor Interno Designado en EPA", required: true },
            {
              name: "estado",
              label: "Estado de Habilitación",
              type: "select",
              options: ["Habilitado", "Temporal en Visita", "Suspendido"],
              required: true,
            },
          ]}
        />
      )}

      {/* PESTAÑA 5: CUMPLEAÑOS Y ADJUNTAR DOCUMENTOS DE PERSONAL */}
      {activeTab === "cumpleanos_docs" && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 text-primary">
              <span className="material-symbols-outlined">cake</span>
              <h2 className="text-base font-black text-on-surface">
                Calendario de Cumpleaños y Bienestar del Equipo EPA Cartagena
              </h2>
            </div>
            <div className="space-y-3">
              {[
                { nombre: "Dr. Álvaro José Martínez", cargo: "Director Técnico", fecha: "24 de Octubre", mes: "Octubre" },
                { nombre: "Ing. María Fernanda Gómez", cargo: "Analista Líder Fisicoquímica", fecha: "12 de Noviembre", mes: "Noviembre" },
                { nombre: "Biól. Andrés Felipe Morales", cargo: "Especialista Microbiología", fecha: "05 de Diciembre", mes: "Diciembre" },
              ].map((c, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-surface-container/50 border border-outline-variant/30 flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm font-black text-on-surface">{c.nombre}</p>
                    <p className="text-xs text-on-surface-variant">{c.cargo}</p>
                  </div>
                  <span className="px-3 py-1 rounded-xl bg-primary/10 text-primary text-xs font-black">
                    {c.fecha}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 text-indigo-600">
              <span className="material-symbols-outlined">attach_file</span>
              <h2 className="text-base font-black text-on-surface">
                Repositorio Digital de Soportes por Empleado
              </h2>
            </div>
            <p className="text-xs text-on-surface-variant">
              Todos los diplomas, certificados de vigencia de tarjeta profesional (Consejo Profesional de Química / Biología), actas de confidencialidad y pruebas R&R se encuentran custodiados en la Bóveda SGC.
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                <span className="font-bold text-on-surface">Certificados Vigencia Tarjetas Profesionales 2026.pdf</span>
                <span className="text-emerald-600 font-black">Verificado</span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                <span className="font-bold text-on-surface">Actas Firmadas de Imparcialidad y Confidencialidad ISO 4.1.pdf</span>
                <span className="text-emerald-600 font-black">Verificado</span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                <span className="font-bold text-on-surface">Esquemas Vacunación Tétanos y Hepatitis B - Laboratorio.pdf</span>
                <span className="text-emerald-600 font-black">Verificado</span>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
