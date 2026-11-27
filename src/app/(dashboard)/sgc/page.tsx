"use client";

import React, { useState, useEffect } from "react";
import LimsCrudModule from "@/components/LimsCrudModule";
import { saveLimsItem } from "@/app/limsEnterpriseActions";

type TabType = "documentos" | "anexos" | "mapa_procesos" | "bovedas" | "cargue";

export default function SgcPage() {
  const [activeTab, setActiveTab] = useState<TabType>("documentos");

  // Sincronización automática de pestañas desde la URL (?tab=...) o buscador global
  useEffect(() => {
    const validTabs: TabType[] = ["documentos", "anexos", "mapa_procesos", "bovedas", "cargue"];
    const syncTab = () => {
      if (typeof window === "undefined") return;
      const tab = new URLSearchParams(window.location.search).get("tab") as TabType | null;
      if (tab && validTabs.includes(tab)) {
        setActiveTab(tab);
      }
    };
    syncTab();
    window.addEventListener("popstate", syncTab);
    const onCustom = (e: any) => {
      if (e.detail?.tab && validTabs.includes(e.detail.tab)) {
        setActiveTab(e.detail.tab);
      }
    };
    window.addEventListener("lims:tab-change", onCustom);
    return () => {
      window.removeEventListener("popstate", syncTab);
      window.removeEventListener("lims:tab-change", onCustom);
    };
  }, []);

  // Estado para formulario rápido de Cargue de Documentos SGC
  const [uploadForm, setUploadForm] = useState({
    codigo: "",
    titulo: "",
    tipo: "Procedimiento",
    proceso: "Gestión Técnica Laboratorio",
    version: "01",
    fecha_vigencia: new Date().toISOString().slice(0, 10),
    responsable: "Coordinador de Calidad SGC",
    boveda: "BOV-CAL-01",
    clausula_iso: "8.2 Documentación del sistema de gestión",
    resumen: "",
    estado: "Vigente",
  });
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  const handleSaveUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.confirm("¿Desea confirmar el guardado de esta información?")) return;
    setUploading(true);
    try {
      const res = await saveLimsItem("sgc_documentos", uploadForm);
      if (res.success) {
        setUploadSuccess(
          `Documento ${res.item?.codigo} radicado y firmado criptográficamente en el Listado Maestro.`
        );
        setUploadForm({
          codigo: "",
          titulo: "",
          tipo: "Procedimiento",
          proceso: "Gestión Técnica Laboratorio",
          version: "01",
          fecha_vigencia: new Date().toISOString().slice(0, 10),
          responsable: "Coordinador de Calidad SGC",
          boveda: "BOV-CAL-01",
          clausula_iso: "8.2 Documentación del sistema de gestión",
          resumen: "",
          estado: "Vigente",
        });
      }
    } finally {
      setUploading(false);
    }
  };

  const handleCancelUpload = () => {
    if (!window.confirm("¿Estás seguro de que deseas salir? Se perderán los datos no guardados.")) return;
    setUploadForm({
      codigo: "",
      titulo: "",
      tipo: "Procedimiento",
      proceso: "Gestión Técnica Laboratorio",
      version: "01",
      fecha_vigencia: new Date().toISOString().slice(0, 10),
      responsable: "Coordinador de Calidad SGC",
      boveda: "BOV-CAL-01",
      clausula_iso: "8.2 Documentación del sistema de gestión",
      resumen: "",
      estado: "Vigente",
    });
    setActiveTab("documentos");
  };

  const tabs: { id: TabType; label: string; icon: string }[] = [
    { id: "documentos", label: "Listado Maestro & Consulta LM", icon: "menu_book" },
    { id: "anexos", label: "Anexos Técnicos", icon: "attach_file" },
    { id: "mapa_procesos", label: "Mapa de Procesos 17025", icon: "account_tree" },
    { id: "bovedas", label: "Asignación Bóvedas", icon: "enhanced_encryption" },
    { id: "cargue", label: "Cargue Documentos SGC", icon: "cloud_upload" },
  ];

  return (
    <div className="space-y-6">
      {/* CABECERA */}
      <header className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/20">
            <span className="material-symbols-outlined text-3xl">workspace_premium</span>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black text-on-surface">
                Documentos del Sistema de Gestión (SGC)
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                ISO/IEC 17025:2017 Cláusula 8.2 y 8.3
              </span>
            </div>
            <p className="text-xs text-on-surface-variant mt-1">
              Control de documentos internos y externos, Listado Maestro vigente, Mapa de Procesos y Bóvedas Documentales del EPA Cartagena.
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

      {/* PESTAÑA 1: LISTADO MAESTRO */}
      {activeTab === "documentos" && (
        <LimsCrudModule
          collectionName="sgc_documentos"
          title="Listado Maestro de Documentos (LM) & Consulta Controlada"
          subtitle="Manuales, procedimientos, instructivos analíticos y formatos controlados bajo acreditación ONAC / IDEAM"
          isoClause="Cláusula 8.3 Control de Documentos"
          createButtonLabel="Nuevo Documento SGC"
          columns={[
            { key: "codigo", label: "Código" },
            { key: "titulo", label: "Título del Documento" },
            { key: "tipo", label: "Tipo" },
            { key: "proceso", label: "Proceso SGC" },
            { key: "version", label: "Versión" },
            { key: "fecha_vigencia", label: "Vigencia" },
            { key: "boveda", label: "Bóveda" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código Documental", placeholder: "Ej: P-LAB-009", required: true },
            { name: "titulo", label: "Título Oficial del Documento", required: true },
            {
              name: "tipo",
              label: "Tipo de Documento",
              type: "select",
              options: ["Manual", "Procedimiento", "Instructivo", "Formato", "Documento Externo", "Política"],
              required: true,
            },
            {
              name: "proceso",
              label: "Proceso Asociado",
              type: "select",
              options: [
                "Dirección Estratégica y Calidad",
                "Gestión Técnica Laboratorio",
                "Operaciones y Muestreo de Campo",
                "Recepción y Custodia",
                "Aseguramiento Metrológico",
              ],
              required: true,
            },
            { name: "version", label: "Versión", placeholder: "01", required: true },
            { name: "fecha_vigencia", label: "Fecha de Vigencia", type: "date", required: true },
            { name: "responsable", label: "Cargo Responsable de Aprobación", required: true },
            {
              name: "boveda",
              label: "Bóveda de Almacenamiento",
              type: "select",
              options: ["BOV-CAL-01", "BOV-TEC-02", "BOV-OPE-03"],
              required: true,
            },
            {
              name: "clausula_iso",
              label: "Cláusula ISO/IEC 17025:2017 Relacionada",
              placeholder: "Ej: 7.7 Aseguramiento de la validez de los resultados",
            },
            {
              name: "estado",
              label: "Estado de Control",
              type: "select",
              options: ["Vigente", "En Revisión", "Obsoleto Controlado"],
              required: true,
            },
            { name: "resumen", label: "Resumen / Alcance del Documento", type: "textarea", fullWidth: true },
          ]}
        />
      )}

      {/* PESTAÑA 2: ANEXOS */}
      {activeTab === "anexos" && (
        <LimsCrudModule
          collectionName="sgc_anexos"
          title="Anexos Técnicos, Resoluciones y Normativa Externa"
          subtitle="Certificados ONAC/IDEAM, tablas Standard Methods y guías técnicas adjuntas a documentos maestros"
          isoClause="Cláusula 8.2.4 Documentos de Origen Externo"
          createButtonLabel="Registrar Anexo"
          columns={[
            { key: "codigo", label: "Código Anexo" },
            { key: "documento_asociado", label: "Doc. Asociado" },
            { key: "nombre", label: "Nombre del Anexo / Norma" },
            { key: "formato", label: "Formato" },
            { key: "tamano", label: "Tamaño" },
            { key: "fecha_carga", label: "Fecha Carga" },
            { key: "ubicacion_fisica", label: "Ubicación / Repositorio" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código de Anexo", placeholder: "ANX-2026-003", required: true },
            { name: "documento_asociado", label: "Código Documento Maestro Asociado", placeholder: "P-LAB-004", required: true },
            { name: "nombre", label: "Nombre del Anexo o Documento Externo", required: true, fullWidth: true },
            {
              name: "formato",
              label: "Formato Digital",
              type: "select",
              options: ["PDF Firmado Digitalmente", "XLSX Validado Protegido", "DOCX Controlado", "ZIP Cifrado"],
              required: true,
            },
            { name: "tamano", label: "Tamaño del Archivo", placeholder: "1.8 MB" },
            { name: "fecha_carga", label: "Fecha de Incorporación", type: "date", required: true },
            { name: "responsable", label: "Responsable de Custodia", required: true },
            { name: "ubicacion_fisica", label: "Ubicación Física / Digital", required: true },
            {
              name: "estado",
              label: "Estado",
              type: "select",
              options: ["Activo", "En Revisión", "Inactivo"],
              required: true,
            },
          ]}
        />
      )}

      {/* PESTAÑA 3: MAPA DE PROCESOS INTERACTIVO */}
      {activeTab === "mapa_procesos" && (
        <section className="space-y-6">
          <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-outline-variant/25 pb-4">
              <div>
                <h2 className="text-lg font-black text-on-surface">
                  Mapa de Procesos Interactivo — Laboratorio de Calidad Ambiental EPA Cartagena
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Arquitectura de procesos alineada con los requisitos generales, estructurales, de recursos, del proceso y de gestión ISO/IEC 17025:2017.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("documentos")}
                className="px-4 py-2 rounded-xl bg-primary/10 text-primary hover:bg-primary/20 text-xs font-bold flex items-center gap-1.5 self-start"
              >
                <span className="material-symbols-outlined text-[16px]">search</span>
                Explorar Documentos por Proceso
              </button>
            </div>

            {/* PROCESOS ESTRATÉGICOS */}
            <div className="rounded-2xl p-5 bg-indigo-500/10 border border-indigo-500/25 space-y-3">
              <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
                <span className="material-symbols-outlined">flag</span>
                <h3 className="text-xs font-black uppercase tracking-wider">
                  1. Procesos Estratégicos y de Dirección (Cláusulas 4, 5 y 8)
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    code: "EST-01",
                    title: "Direccionamiento Estratégico e Imparcialidad",
                    clause: "Cláusulas 4.1, 4.2 y 5.0",
                    desc: "Blindaje de imparcialidad, confidencialidad, estructura organizacional EPA Cartagena y revisión por la dirección (8.9).",
                  },
                  {
                    code: "EST-02",
                    title: "Gestión de Calidad y Control Documental SGC",
                    clause: "Cláusulas 8.2, 8.3 y 8.4",
                    desc: "Administración del Listado Maestro, bóvedas documentales, retención de registros técnicos y auditorías internas (8.8).",
                  },
                  {
                    code: "EST-03",
                    title: "Gestión de Riesgos, Oportunidades y Mejora (ACPM)",
                    clause: "Cláusulas 8.5, 8.6 y 8.7",
                    desc: "Planes de mejoramiento continuo, tratamiento de trabajo no conforme (7.10), acciones correctivas y atención de QyR (7.9).",
                  },
                ].map((proc) => (
                  <div
                    key={proc.code}
                    className="bg-white/90 dark:bg-slate-900/90 p-4 rounded-2xl border border-indigo-500/20 shadow-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                        {proc.code}
                      </span>
                      <span className="text-[10px] font-bold text-on-surface-variant">{proc.clause}</span>
                    </div>
                    <h4 className="text-sm font-black text-on-surface">{proc.title}</h4>
                    <p className="text-xs text-on-surface-variant leading-relaxed">{proc.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* PROCESOS MISIONALES ISO 17025 (CADENA DE VALOR DEL ÍTEM DE ENSAYO) */}
            <div className="rounded-2xl p-5 bg-emerald-500/10 border border-emerald-500/25 space-y-3">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
                <span className="material-symbols-outlined">science</span>
                <h3 className="text-xs font-black uppercase tracking-wider">
                  2. Procesos Misionales de Laboratorio — Cadena de Custodia y Validez Analítica (Cláusula 7)
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {[
                  {
                    step: "7.1",
                    title: "Revisión de Solicitudes, Ofertas y Contratos",
                    desc: "Verificación de capacidad técnica, acreditación ONAC/IDEAM y cotizaciones.",
                    icon: "request_quote",
                  },
                  {
                    step: "7.3",
                    title: "Planificación y Muestreo Ambiental In-Situ",
                    desc: "Toma de muestras en Ciénaga de la Virgen, Bahía de Cartagena y vertimientos.",
                    icon: "water_drop",
                  },
                  {
                    step: "7.4",
                    title: "Recepción, Codificación Ciega y Custodia",
                    desc: "Verificación de temperatura (≤6°C), preservación y anonimización de muestras.",
                    icon: "move_to_inbox",
                  },
                  {
                    step: "7.2 / 7.7",
                    title: "Ejecución Analítica y Aseguramiento de Validez",
                    desc: "Ensayos fisicoquímicos/microbiológicos, curvas R², blancos, LCS y duplicados.",
                    icon: "biotech",
                  },
                  {
                    step: "7.8",
                    title: "Revisión Crítica y Emisión de Informes",
                    desc: "Evaluación de incertidumbre U(k=2), regla de decisión ILAC-G8 y firma SHA-256.",
                    icon: "verified",
                  },
                ].map((m) => (
                  <div
                    key={m.step}
                    className="bg-white/90 dark:bg-slate-900/90 p-4 rounded-2xl border border-emerald-500/25 shadow-xs flex flex-col justify-between gap-2"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="material-symbols-outlined text-emerald-600">{m.icon}</span>
                        <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                          ISO {m.step}
                        </span>
                      </div>
                      <h4 className="text-xs font-black text-on-surface">{m.title}</h4>
                      <p className="text-[11px] text-on-surface-variant">{m.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* PROCESOS DE APOYO Y RECURSOS */}
            <div className="rounded-2xl p-5 bg-amber-500/10 border border-amber-500/25 space-y-3">
              <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
                <span className="material-symbols-outlined">handyman</span>
                <h3 className="text-xs font-black uppercase tracking-wider">
                  3. Procesos de Apoyo y Gestión de Recursos (Cláusula 6)
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    code: "APO-6.2",
                    title: "Personal y Competencia Técnica",
                    desc: "Expedientes 10 secciones, autorización de analistas, evaluación de desempeño y firmas.",
                  },
                  {
                    code: "APO-6.3 / 6.4",
                    title: "Instalaciones, Equipos y Flota Vehicular",
                    desc: "Control ambiental, temperaturas diarias, calibración ONAC (6.5) y unidades móviles/lancha.",
                  },
                  {
                    code: "APO-6.6",
                    title: "Compras, Reactivos Controlados y Subcontratación",
                    desc: "Evaluación de proveedores críticos, control SICOQ, materiales de referencia MRC y alianzas.",
                  },
                  {
                    code: "APO-7.11",
                    title: "Control de Datos y Gestión de Información LIMS",
                    desc: "Integridad criptográfica SHA-256, validación de hojas de cálculo y seguridad de sesiones.",
                  },
                ].map((ap) => (
                  <div
                    key={ap.code}
                    className="bg-white/90 dark:bg-slate-900/90 p-4 rounded-2xl border border-amber-500/25 shadow-xs space-y-1.5"
                  >
                    <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                      {ap.code}
                    </span>
                    <h4 className="text-xs font-black text-on-surface">{ap.title}</h4>
                    <p className="text-[11px] text-on-surface-variant">{ap.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* PESTAÑA 4: ASIGNACIÓN BÓVEDAS */}
      {activeTab === "bovedas" && (
        <LimsCrudModule
          collectionName="sgc_bovedas"
          title="Asignación y Custodia de Bóvedas Documentales"
          subtitle="Repositorios cifrados con tiempos de retención legal y técnica para registros del laboratorio"
          isoClause="Cláusula 8.4 Control de Registros"
          createButtonLabel="Nueva Bóveda SGC"
          columns={[
            { key: "codigo", label: "Código Bóveda" },
            { key: "nombre", label: "Nombre de la Bóveda" },
            { key: "tipo_acceso", label: "Nivel de Acceso" },
            { key: "ubicacion", label: "Ubicación / Cifrado" },
            { key: "documentos_alojados", label: "Docs. Alojados" },
            { key: "retencion_anios", label: "Retención (Años)" },
            { key: "responsable", label: "Custodio" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código de Bóveda", placeholder: "BOV-LAB-04", required: true },
            { name: "nombre", label: "Nombre de la Bóveda Documental", required: true },
            {
              name: "tipo_acceso",
              label: "Política de Control de Acceso",
              type: "select",
              options: [
                "Restringido (Dirección y Calidad)",
                "Personal Técnico Autorizado",
                "Operadores de Campo y Supervisores",
                "Consulta General Auditores ONAC/IDEAM",
              ],
              required: true,
            },
            { name: "ubicacion", label: "Ubicación Física / Servidor Seguro", required: true },
            { name: "documentos_alojados", label: "Cantidad de Documentos Alojados", type: "number", required: true },
            { name: "retencion_anios", label: "Tiempo Mínimo de Retención (Años)", type: "number", required: true },
            { name: "responsable", label: "Responsable Custodio", required: true },
            {
              name: "estado",
              label: "Estado de la Bóveda",
              type: "select",
              options: ["Activa", "En Mantenimiento", "Cerrada Histórica"],
              required: true,
            },
          ]}
        />
      )}

      {/* PESTAÑA 5: CARGUE DOCUMENTOS SGC */}
      {activeTab === "cargue" && (
        <section className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm max-w-4xl mx-auto">
          <div className="flex items-center gap-3 pb-4 border-b border-outline-variant/25 mb-5">
            <span className="material-symbols-outlined text-2xl text-primary">cloud_upload</span>
            <div>
              <h2 className="text-lg font-black text-on-surface">
                Ventanilla de Cargue y Radicación de Documentos SGC
              </h2>
              <p className="text-xs text-on-surface-variant">
                Incorpora nuevos documentos o nuevas versiones directamente al Listado Maestro con sello SHA-256.
              </p>
            </div>
          </div>

          {uploadSuccess && (
            <div className="mb-5 p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-between">
              <span>{uploadSuccess}</span>
              <button
                type="button"
                onClick={() => setActiveTab("documentos")}
                className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold"
              >
                Ver en Listado Maestro
              </button>
            </div>
          )}

          <form onSubmit={handleSaveUpload} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Código Documental *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: P-LAB-015"
                  value={uploadForm.codigo}
                  onChange={(e) => setUploadForm({ ...uploadForm, codigo: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Título Oficial del Documento *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Procedimiento de Validación de Métodos..."
                  value={uploadForm.titulo}
                  onChange={(e) => setUploadForm({ ...uploadForm, titulo: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Tipo de Documento *
                </label>
                <select
                  value={uploadForm.tipo}
                  onChange={(e) => setUploadForm({ ...uploadForm, tipo: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                >
                  <option value="Manual">Manual</option>
                  <option value="Procedimiento">Procedimiento</option>
                  <option value="Instructivo">Instructivo</option>
                  <option value="Formato">Formato</option>
                  <option value="Documento Externo">Documento Externo</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Proceso SGC *
                </label>
                <select
                  value={uploadForm.proceso}
                  onChange={(e) => setUploadForm({ ...uploadForm, proceso: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                >
                  <option value="Dirección Estratégica y Calidad">Dirección Estratégica y Calidad</option>
                  <option value="Gestión Técnica Laboratorio">Gestión Técnica Laboratorio</option>
                  <option value="Operaciones y Muestreo de Campo">Operaciones y Muestreo de Campo</option>
                  <option value="Recepción y Custodia">Recepción y Custodia</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Versión *
                </label>
                <input
                  type="text"
                  required
                  value={uploadForm.version}
                  onChange={(e) => setUploadForm({ ...uploadForm, version: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Fecha de Entrada en Vigencia *
                </label>
                <input
                  type="date"
                  required
                  value={uploadForm.fecha_vigencia}
                  onChange={(e) => setUploadForm({ ...uploadForm, fecha_vigencia: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Bóveda Destino *
                </label>
                <select
                  value={uploadForm.boveda}
                  onChange={(e) => setUploadForm({ ...uploadForm, boveda: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                >
                  <option value="BOV-CAL-01">BOV-CAL-01 (Bóveda Maestra SGC)</option>
                  <option value="BOV-TEC-02">BOV-TEC-02 (Bóveda Técnica Laboratorio)</option>
                  <option value="BOV-OPE-03">BOV-OPE-03 (Bóveda Operaciones y Campo)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Responsable de Revisión y Aprobación *
                </label>
                <input
                  type="text"
                  required
                  value={uploadForm.responsable}
                  onChange={(e) => setUploadForm({ ...uploadForm, responsable: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Resumen de Control de Cambios y Alcance *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Describa el alcance del documento y el control de cambios respecto a la versión anterior..."
                  value={uploadForm.resumen}
                  onChange={(e) => setUploadForm({ ...uploadForm, resumen: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-outline-variant/25 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleCancelUpload}
                className="px-4 py-2 rounded-xl border border-outline-variant/40 text-xs font-bold text-on-surface-variant hover:bg-surface-container"
              >
                Cancelar / Salir
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <span className="material-symbols-outlined text-[16px]">verified</span>
                {uploading ? "Radicando..." : "Radicar y Publicar en Listado Maestro"}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
