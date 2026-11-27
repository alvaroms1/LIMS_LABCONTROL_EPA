"use client";

import React, { useState, useEffect } from "react";
import LimsCrudModule from "@/components/LimsCrudModule";
import { getLimsCollection } from "@/app/limsEnterpriseActions";
import type { LimsCollectionItem } from "@/utils/limsStore";

type TabType = "flota" | "documentos" | "mantenimientos" | "hoja_vida";

export default function VehiculosPage() {
  const [activeTab, setActiveTab] = useState<TabType>("flota");
  const [flota, setFlota] = useState<LimsCollectionItem[]>([]);
  const [docs, setDocs] = useState<LimsCollectionItem[]>([]);
  const [mnts, setMnts] = useState<LimsCollectionItem[]>([]);
  const [selectedPlaca, setSelectedPlaca] = useState<string>("OJK-412");

  const loadAllVehicleData = async () => {
    const [fData, dData, mData] = await Promise.all([
      getLimsCollection("vehiculos_flota"),
      getLimsCollection("vehiculos_documentos"),
      getLimsCollection("vehiculos_mantenimientos"),
    ]);
    setFlota(fData || []);
    setDocs(dData || []);
    setMnts(mData || []);
    if (fData?.length && !selectedPlaca) {
      setSelectedPlaca(fData[0].placa || "OJK-412");
    }
  };

  useEffect(() => {
    loadAllVehicleData();
  }, []);

  const tabs: { id: TabType; label: string; icon: string }[] = [
    { id: "flota", label: "Registro Vehículos y Lancha", icon: "local_shipping" },
    { id: "documentos", label: "Documentos SOAT / Tecnomecánica", icon: "badge" },
    { id: "mantenimientos", label: "Programar Mantenimiento", icon: "build_circle" },
    { id: "hoja_vida", label: "Hoja de Vida del Vehículo", icon: "print" },
  ];

  const currentVehicle =
    flota.find((v) => v.placa === selectedPlaca) || flota[0] || null;
  const currentDocs = docs.filter(
    (d) => d.vehiculo_placa === (currentVehicle?.placa || selectedPlaca)
  );
  const currentMnts = mnts.filter(
    (m) => m.vehiculo_placa === (currentVehicle?.placa || selectedPlaca)
  );

  return (
    <div className="space-y-6">
      {/* CABECERA */}
      <header className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-sky-500/15 text-sky-600 flex items-center justify-center shrink-0 border border-sky-500/20">
            <span className="material-symbols-outlined text-3xl">directions_boat</span>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black text-on-surface">
                Flota Vehicular y Unidad Acuática de Monitoreo
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30">
                ISO/IEC 17025:2017 Cláusula 6.3 / 6.4 / 7.3
              </span>
            </div>
            <p className="text-xs text-on-surface-variant mt-1">
              Control de camionetas 4x4, laboratorio móvil, bote estuarino (DIMAR), pólizas SOAT/RTM, mantenimientos y Hoja de Vida oficial.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-surface-container/70 p-1.5 rounded-2xl border border-outline-variant/30">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                if (t.id === "hoja_vida") loadAllVehicleData();
              }}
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

      {/* PESTAÑA 1: FLOTA */}
      {activeTab === "flota" && (
        <LimsCrudModule
          collectionName="vehiculos_flota"
          title="Registro de Vehículos y Embarcaciones de Muestreo Ambiental"
          subtitle="Unidades terrestres y marítimas habilitadas para transporte refrigerado de muestras"
          isoClause="Cláusula 6.3 Instalaciones y Condiciones Ambientales Móviles"
          createButtonLabel="Registrar Vehículo / Bote"
          onItemsChange={setFlota}
          extraRowActions={(item) => (
            <button
              type="button"
              onClick={() => {
                setSelectedPlaca(item.placa);
                setActiveTab("hoja_vida");
              }}
              className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 text-[11px] font-bold flex items-center gap-1"
              title="Abrir Hoja de Vida Imprimible"
            >
              <span className="material-symbols-outlined text-[14px]">assignment</span>
              Hoja Vida
            </button>
          )}
          columns={[
            { key: "codigo", label: "Código" },
            { key: "placa", label: "Placa / Matrícula" },
            { key: "tipo", label: "Tipo Unidad" },
            { key: "marca_modelo", label: "Marca / Modelo" },
            { key: "conductor_asignado", label: "Conductor / Capitán" },
            { key: "kilometraje_actual", label: "Km / Horas" },
            { key: "gps_id", label: "GPS / AIS" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código Interno Unidad", placeholder: "VEH-EPA-03", required: true },
            { name: "placa", label: "Placa o Matrícula DIMAR", placeholder: "OJK-901", required: true },
            {
              name: "tipo",
              label: "Tipo de Vehículo / Unidad",
              type: "select",
              options: [
                "Camioneta Doble Cabina 4x4 (Unidad Móvil de Monitoreo)",
                "Furgón Laboratorio Móvil de Calidad de Agua y Aire",
                "Lancha Ambiental Estuarina (Bote de Muestreo Acuático)",
                "Motocicleta Mensajería Técnica",
              ],
              required: true,
            },
            { name: "marca_modelo", label: "Marca, Línea y Modelo", required: true },
            { name: "capacidad", label: "Capacidad de Carga y Cadena de Frío", required: true },
            { name: "conductor_asignado", label: "Conductor o Capitán Asignado", required: true },
            { name: "kilometraje_actual", label: "Kilometraje Actual / Horas de Motor", type: "number", required: true },
            { name: "gps_id", label: "ID Rastreo Satelital GPS / AIS", placeholder: "GPS-CTG-003" },
            {
              name: "estado",
              label: "Estado Operativo",
              type: "select",
              options: [
                "Operativo en Ruta",
                "Disponible en Sede Manga",
                "Operativo (Muelle La Bodeguita / Ciénaga)",
                "En Taller / Mantenimiento",
                "Fuera de Servicio",
              ],
              required: true,
            },
          ]}
        />
      )}

      {/* PESTAÑA 2: DOCUMENTOS SOAT / TECNOMECÁNICA */}
      {activeTab === "documentos" && (
        <LimsCrudModule
          collectionName="vehiculos_documentos"
          title="Control de Documentos Legales: SOAT, Técnico-Mecánica y Permisos DIMAR"
          subtitle="Seguimiento de vigencias legales, seguros estatales y certificados de navegabilidad"
          isoClause="Control Legal de Flota EPA Cartagena"
          createButtonLabel="Registrar Póliza / Documento"
          onItemsChange={setDocs}
          columns={[
            { key: "codigo", label: "Código Doc." },
            { key: "vehiculo_placa", label: "Placa / Matrícula" },
            { key: "tipo_documento", label: "Documento / Póliza" },
            { key: "entidad_emisora", label: "Entidad Emisora" },
            { key: "numero_poliza", label: "Nro. Póliza / Cert." },
            { key: "fecha_expedicion", label: "Expedición" },
            { key: "fecha_vencimiento", label: "Vencimiento" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código Registro", placeholder: "DOC-VEH-004", required: true },
            {
              name: "vehiculo_placa",
              label: "Placa / Matrícula del Vehículo",
              type: "select",
              options: ["OJK-412", "OJK-589", "MC-08-1142"],
              required: true,
            },
            {
              name: "tipo_documento",
              label: "Tipo de Documento Legal",
              type: "select",
              options: [
                "SOAT + Póliza Todo Riesgo Estatal",
                "Certificado de Revisión Técnico-Mecánica y de Emisiones Contaminantes",
                "Certificado Nacional de Seguridad y Navegación Marítima",
                "Tarjeta de Operación / Habilitación Ambiental",
              ],
              required: true,
            },
            { name: "entidad_emisora", label: "Aseguradora / CDA / Autoridad Emisora", required: true },
            { name: "numero_poliza", label: "Número de Póliza o Certificado", required: true },
            { name: "fecha_expedicion", label: "Fecha de Expedición", type: "date", required: true },
            { name: "fecha_vencimiento", label: "Fecha de Vencimiento", type: "date", required: true },
            {
              name: "estado",
              label: "Estado de Vigencia",
              type: "select",
              options: ["Vigente", "Próximo a Vencer (30 días)", "Vencido"],
              required: true,
            },
          ]}
        />
      )}

      {/* PESTAÑA 3: PROGRAMAR MANTENIMIENTO */}
      {activeTab === "mantenimientos" && (
        <LimsCrudModule
          collectionName="vehiculos_mantenimientos"
          title="Programación e Historial de Mantenimiento Preventivo y Correctivo"
          subtitle="Aseguramiento mecánico y de sistemas de refrigeración para campañas de monitoreo"
          isoClause="Cláusula 6.4 Aseguramiento de Equipos y Unidades"
          createButtonLabel="Programar Mantenimiento"
          onItemsChange={setMnts}
          columns={[
            { key: "codigo", label: "Orden Mnt." },
            { key: "vehiculo_placa", label: "Placa Unidad" },
            { key: "tipo_mantenimiento", label: "Intervención Realizada / Programada" },
            { key: "taller_proveedor", label: "Taller / Astillero" },
            { key: "fecha_ingreso", label: "Fecha" },
            { key: "kilometraje", label: "Km / Horas" },
            { key: "proximo_kilometraje", label: "Próx. Control" },
            { key: "costo_cop", label: "Costo (COP)" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código Orden de Mantenimiento", placeholder: "MNT-VEH-003", required: true },
            {
              name: "vehiculo_placa",
              label: "Placa / Matrícula de la Unidad",
              type: "select",
              options: ["OJK-412", "OJK-589", "MC-08-1142"],
              required: true,
            },
            { name: "tipo_mantenimiento", label: "Descripción del Mantenimiento Preventivo / Correctivo", required: true, fullWidth: true },
            { name: "taller_proveedor", label: "Taller Autorizado / Proveedor", required: true },
            { name: "fecha_ingreso", label: "Fecha Programada / Ejecución", type: "date", required: true },
            { name: "kilometraje", label: "Kilometraje / Horas al Ingreso", type: "number", required: true },
            { name: "proximo_kilometraje", label: "Próximo Kilometraje / Horas de Control", type: "number", required: true },
            { name: "costo_cop", label: "Valor del Servicio (COP)", type: "number", required: true },
            {
              name: "estado",
              label: "Estado del Mantenimiento",
              type: "select",
              options: ["Programado", "En Taller", "Completado", "Cancelado"],
              required: true,
            },
          ]}
        />
      )}

      {/* PESTAÑA 4: HOJA DE VIDA DEL VEHÍCULO IMPRIMIBLE */}
      {activeTab === "hoja_vida" && (
        <section className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-outline-variant/30 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-outline-variant/30 print:hidden">
            <div className="flex items-center gap-3">
              <label className="text-xs font-black uppercase text-on-surface-variant">
                Seleccionar Unidad:
              </label>
              <select
                value={selectedPlaca}
                onChange={(e) => setSelectedPlaca(e.target.value)}
                className="px-4 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm font-bold text-on-surface"
              >
                {flota.map((v) => (
                  <option key={v.id || v.placa} value={v.placa}>
                    {v.placa} — {v.tipo}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center gap-2 shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]">print</span>
              Imprimir Hoja de Vida Oficial (F-LOG-004)
            </button>
          </div>

          {currentVehicle ? (
            <div className="space-y-6">
              {/* ENCABEZADO FORMATO SGC */}
              <div className="border-2 border-outline-variant/40 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-surface-container/30">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-primary">
                    ESTABLECIMIENTO PÚBLICO AMBIENTAL — EPA CARTAGENA
                  </p>
                  <h2 className="text-lg font-black text-on-surface">
                    HOJA DE VIDA DE UNIDAD MÓVIL / EMBARCACIÓN DE MONITOREO AMBIENTAL
                  </h2>
                  <p className="text-xs text-on-surface-variant">
                    Código Formato SGC: F-LOG-004 Versión 03 | Norma ISO/IEC 17025:2017
                  </p>
                </div>
                <div className="text-right font-mono text-xs">
                  <div className="font-black text-primary text-base">{currentVehicle.placa}</div>
                  <div className="text-on-surface-variant">{currentVehicle.codigo}</div>
                </div>
              </div>

              {/* FICHA TÉCNICA */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-surface-container/50 border border-outline-variant/30">
                  <p className="text-[10px] font-black uppercase text-on-surface-variant">Tipo de Unidad</p>
                  <p className="text-sm font-bold text-on-surface mt-1">{currentVehicle.tipo}</p>
                </div>
                <div className="p-4 rounded-2xl bg-surface-container/50 border border-outline-variant/30">
                  <p className="text-[10px] font-black uppercase text-on-surface-variant">Marca y Modelo</p>
                  <p className="text-sm font-bold text-on-surface mt-1">{currentVehicle.marca_modelo}</p>
                </div>
                <div className="p-4 rounded-2xl bg-surface-container/50 border border-outline-variant/30">
                  <p className="text-[10px] font-black uppercase text-on-surface-variant">Conductor / Capitán Responsable</p>
                  <p className="text-sm font-bold text-on-surface mt-1">{currentVehicle.conductor_asignado}</p>
                </div>
                <div className="p-4 rounded-2xl bg-surface-container/50 border border-outline-variant/30">
                  <p className="text-[10px] font-black uppercase text-on-surface-variant">Capacidad y Cadena de Frío</p>
                  <p className="text-sm font-bold text-on-surface mt-1">{currentVehicle.capacidad}</p>
                </div>
                <div className="p-4 rounded-2xl bg-surface-container/50 border border-outline-variant/30">
                  <p className="text-[10px] font-black uppercase text-on-surface-variant">Kilometraje / Horas</p>
                  <p className="text-sm font-mono font-bold text-on-surface mt-1">
                    {Number(currentVehicle.kilometraje_actual || 0).toLocaleString("es-CO")}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-surface-container/50 border border-outline-variant/30">
                  <p className="text-[10px] font-black uppercase text-on-surface-variant">Estado Actual / GPS</p>
                  <p className="text-sm font-bold text-emerald-600 mt-1">
                    {currentVehicle.estado} ({currentVehicle.gps_id})
                  </p>
                </div>
              </div>

              {/* DOCUMENTOS ASOCIADOS */}
              <div className="space-y-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-on-surface-variant">
                  1. Pólizas, SOAT, Revisión Técnico-Mecánica y Certificados Vigentes
                </h3>
                <div className="border border-outline-variant/30 rounded-2xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surface-container/70 font-black uppercase text-on-surface-variant">
                      <tr>
                        <th className="p-3">Código</th>
                        <th className="p-3">Tipo Documento</th>
                        <th className="p-3">Entidad Emisora</th>
                        <th className="p-3">Número Póliza</th>
                        <th className="p-3">Vencimiento</th>
                        <th className="p-3">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/20">
                      {currentDocs.map((d) => (
                        <tr key={d.id || d.codigo}>
                          <td className="p-3 font-mono font-bold">{d.codigo}</td>
                          <td className="p-3">{d.tipo_documento}</td>
                          <td className="p-3">{d.entidad_emisora}</td>
                          <td className="p-3 font-mono">{d.numero_poliza}</td>
                          <td className="p-3">{d.fecha_vencimiento}</td>
                          <td className="p-3 font-bold text-emerald-600">{d.estado}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* HISTORIAL DE MANTENIMIENTOS */}
              <div className="space-y-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-on-surface-variant">
                  2. Historial de Mantenimientos Preventivos y Correctivos
                </h3>
                <div className="border border-outline-variant/30 rounded-2xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surface-container/70 font-black uppercase text-on-surface-variant">
                      <tr>
                        <th className="p-3">Orden</th>
                        <th className="p-3">Intervención</th>
                        <th className="p-3">Taller / Proveedor</th>
                        <th className="p-3">Fecha</th>
                        <th className="p-3">Costo (COP)</th>
                        <th className="p-3">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/20">
                      {currentMnts.map((m) => (
                        <tr key={m.id || m.codigo}>
                          <td className="p-3 font-mono font-bold">{m.codigo}</td>
                          <td className="p-3">{m.tipo_mantenimiento}</td>
                          <td className="p-3">{m.taller_proveedor}</td>
                          <td className="p-3">{m.fecha_ingreso}</td>
                          <td className="p-3 font-mono font-bold">
                            ${Number(m.costo_cop || 0).toLocaleString("es-CO")}
                          </td>
                          <td className="p-3 font-bold text-emerald-600">{m.estado}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-on-surface-variant">Cargando información de la flota...</p>
          )}
        </section>
      )}
    </div>
  );
}
