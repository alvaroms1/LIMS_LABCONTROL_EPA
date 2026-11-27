"use client";

import React, { useState, useEffect, useCallback } from "react";
import LimsCrudModule from "@/components/LimsCrudModule";
import { getLimsCollection, saveLimsItem } from "@/app/limsEnterpriseActions";
import type { LimsCollectionItem } from "@/utils/limsStore";
import { getProveedores } from "@/app/(dashboard)/calibracion/actions";

type TabType = "ordenes" | "facturas" | "actas_entrega" | "trazabilidad" | "proveedores";

interface ProveedorItem {
  nombre: string;
  nit: string;
  info?: string;
}

export default function AdministrativaPage() {
  const [activeTab, setActiveTab] = useState<TabType>("ordenes");
  const [cotizaciones, setCotizaciones] = useState<LimsCollectionItem[]>([]);
  const [facturas, setFacturas] = useState<LimsCollectionItem[]>([]);
  const [actas, setActas] = useState<LimsCollectionItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [proveedoresList, setProveedoresList] = useState<ProveedorItem[]>([]);

  // Sincronización automática de pestañas desde la URL (?tab=...) o buscador global
  useEffect(() => {
    const validTabs: TabType[] = ["ordenes", "facturas", "actas_entrega", "trazabilidad", "proveedores"];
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

  const loadProveedores = useCallback(async () => {
    try {
      const [adminProvs, calibProvs] = await Promise.all([
        getLimsCollection("admin_proveedores"),
        getProveedores().catch(() => []),
      ]);

      const map = new Map<string, ProveedorItem>();

      // 1. Proveedores registrados en admin_proveedores (Módulo Proveedores ISO 6.6)
      (adminProvs || []).forEach((p: any) => {
        const nombre = String(p.razon_social || p.nombre || "").trim();
        if (nombre) {
          map.set(nombre.toLowerCase(), {
            nombre,
            nit: p.nit || p.nit_o_registro || "",
            info: p.categoria_suministro || p.acreditacion_iso || "",
          });
        }
      });

      // 2. Proveedores registrados en proveedores_calibracion (Supabase)
      (calibProvs || []).forEach((p: any) => {
        const nombre = String(p.nombre || "").trim();
        if (nombre && !map.has(nombre.toLowerCase())) {
          map.set(nombre.toLowerCase(), {
            nombre,
            nit: p.nit_o_registro || p.nit || "",
            info: p.contacto ? `Contacto: ${p.contacto}` : "",
          });
        }
      });

      const list = Array.from(map.values()).sort((a, b) => a.nombre.localeCompare(b.nombre));
      setProveedoresList(list);
    } catch (err) {
      console.error("Error cargando lista de proveedores:", err);
    }
  }, []);

  // Modal de Novedades / Anular Factura con window.confirm
  const [anularModal, setAnularModal] = useState<LimsCollectionItem | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState<string>("");

  const loadTraceData = async () => {
    const [c, f, a] = await Promise.all([
      getLimsCollection("cotizaciones"),
      getLimsCollection("admin_facturas"),
      getLimsCollection("admin_actas_entrega"),
    ]);
    setCotizaciones(c || []);
    setFacturas(f || []);
    setActas(a || []);
  };

  useEffect(() => {
    loadTraceData();
    loadProveedores();
  }, [loadProveedores]);

  const handleOrdenFieldChange = (
    fieldName: string,
    value: any,
    currentItem: Record<string, any>
  ) => {
    if (fieldName === "proveedor") {
      const selected = proveedoresList.find(
        (p) => p.nombre.toLowerCase() === String(value || "").toLowerCase()
      );
      if (selected) {
        return {
          ...currentItem,
          proveedor: selected.nombre,
          nit_proveedor: selected.nit || "Sin NIT registrado",
        };
      } else if (!value) {
        return {
          ...currentItem,
          proveedor: "",
          nit_proveedor: "",
        };
      }
    }
  };

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const handleConfirmAnularFactura = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!anularModal) return;
    if (!window.confirm("¿Desea confirmar el guardado de esta información?")) return;

    await saveLimsItem("admin_facturas", {
      ...anularModal,
      estado_pago: "Anulada con Nota Crédito DIAN",
      novedad_anulacion: `[${new Date().toISOString().slice(0, 10)}] ${motivoAnulacion}`,
    });

    notify(`Factura ${anularModal.codigo} anulada con novedad tributaria y firma SHA-256.`);
    setAnularModal(null);
    setMotivoAnulacion("");
    await loadTraceData();
  };

  const handleCancelAnularModal = () => {
    if (!window.confirm("¿Estás seguro de que deseas salir? Se perderán los datos no guardados.")) return;
    setAnularModal(null);
    setMotivoAnulacion("");
  };

  const tabs: { id: TabType; label: string; icon: string }[] = [
    { id: "ordenes", label: "Consulta Órdenes (6.6)", icon: "shopping_cart_checkout" },
    { id: "facturas", label: "Facturación, Novedades y Anular", icon: "receipt_long" },
    { id: "actas_entrega", label: "Acta Entrega Informes", icon: "fact_check" },
    { id: "trazabilidad", label: "Trazabilidad Cotización → Entrega", icon: "timeline" },
    { id: "proveedores", label: "Proveedores (ISO 6.6)", icon: "handshake" },
  ];

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl bg-emerald-950/90 text-emerald-100 border border-emerald-500/40 shadow-xl flex items-center gap-2.5">
          <span className="material-symbols-outlined">verified</span>
          <span className="text-xs font-bold">{toast}</span>
        </div>
      )}

      {/* CABECERA */}
      <header className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-purple-500/15 text-purple-600 flex items-center justify-center shrink-0 border border-purple-500/20">
            <span className="material-symbols-outlined text-3xl">receipt_long</span>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black text-on-surface">
                Gestión Administrativa, Compras, Facturación y Entregas
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30">
                ISO/IEC 17025:2017 Cláusula 6.6 y 7.8
              </span>
            </div>
            <p className="text-xs text-on-surface-variant mt-1">
              Órdenes de compra, facturación electrónica DIAN, novedades/anulación de facturas, actas de entrega de resultados y evaluación de proveedores críticos.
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
                if (t.id === "trazabilidad") loadTraceData();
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

      {/* PESTAÑA 1: CONSULTA ÓRDENES */}
      {activeTab === "ordenes" && (
        <LimsCrudModule
          collectionName="admin_ordenes"
          title="Consulta y Registro de Órdenes de Compra y Servicios"
          subtitle="Adquisición de reactivos ACS, materiales de referencia certificados (MRC) y calibraciones ONAC"
          isoClause="Cláusula 6.6 Productos y Servicios Suministrados Externamente"
          createButtonLabel="Nueva Orden de Compra"
          columns={[
            { key: "codigo", label: "Orden Compra" },
            { key: "fecha_emision", label: "Fecha" },
            { key: "proveedor", label: "Proveedor" },
            { key: "nit_proveedor", label: "NIT" },
            { key: "concepto", label: "Concepto / Suministro" },
            { key: "evaluacion_iso66", label: "Verificación ISO 6.6" },
            { key: "valor_total_cop", label: "Valor Total (COP)" },
            { key: "estado", label: "Estado" },
          ]}
          onFieldChange={handleOrdenFieldChange}
          fields={[
            { name: "codigo", label: "Número de Orden de Compra", placeholder: "OC-2026-055", required: true },
            { name: "fecha_emision", label: "Fecha de Emisión", type: "date", required: true },
            {
              name: "proveedor",
              label: "Razón Social del Proveedor",
              type: "select",
              options: proveedoresList.map((p) => p.nombre),
              placeholder: "Seleccione un proveedor registrado...",
              required: true,
            },
            {
              name: "nit_proveedor",
              label: "NIT del Proveedor",
              required: true,
              placeholder: "Se autocompleta automáticamente según el proveedor...",
              helpText: "Autocompletado con los datos oficiales guardados en el módulo proveedores.",
            },
            { name: "valor_total_cop", label: "Valor Total Orden (COP)", type: "number", required: true },
            { name: "rubro_presupuestal", label: "Rubro Presupuestal EPA Cartagena", required: true },
            {
              name: "estado",
              label: "Estado de la Orden",
              type: "select",
              options: [
                "Emitida y Aprobada",
                "En Tránsito de Entrega",
                "Recibida y Verificada en Almacén",
                "Cerrada / Liquidada",
              ],
              required: true,
            },
            { name: "concepto", label: "Descripción de Insumos / Equipos / Servicios Solicitados", type: "textarea", required: true, fullWidth: true },
            {
              name: "evaluacion_iso66",
              label: "Criterio de Aceptación Técnica (Certificados de Análisis / Trazabilidad ISO 17034 / 17025)",
              type: "textarea",
              required: true,
              fullWidth: true,
            },
          ]}
        />
      )}

      {/* PESTAÑA 2: FACTURACIÓN, CONSULTA FACTURAS, NOVEDADES Y ANULAR FACTURA */}
      {activeTab === "facturas" && (
        <>
          <LimsCrudModule
            collectionName="admin_facturas"
            title="Facturación Electrónica, Consulta de Facturas, Novedades y Anulación"
            subtitle="Control de cartera, CUFE DIAN, estado de recaudo y registro de notas crédito o anulaciones justificadas"
            isoClause="Control Financiero y Facturación ISO/IEC 17025"
            statusField="estado_pago"
            createButtonLabel="Emitir Nueva Factura"
            onItemsChange={setFacturas}
            extraRowActions={(item) =>
              !String(item.estado_pago || "").includes("Anulada") ? (
                <button
                  type="button"
                  onClick={() => {
                    setAnularModal(item);
                    setMotivoAnulacion("");
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-[11px] font-bold flex items-center gap-1"
                  title="Registrar Novedad o Anular Factura"
                >
                  <span className="material-symbols-outlined text-[14px]">cancel</span>
                  Anular / Novedad
                </button>
              ) : null
            }
            columns={[
              { key: "codigo", label: "Nro. Factura" },
              { key: "cotizacion_asociada", label: "Cotización" },
              { key: "cliente", label: "Cliente" },
              { key: "fecha_emision", label: "Emisión" },
              { key: "fecha_vencimiento", label: "Vencimiento" },
              { key: "total_cop", label: "Total Facturado (COP)" },
              { key: "cufe_dian", label: "CUFE DIAN" },
              { key: "estado_pago", label: "Estado Pago" },
            ]}
            fields={[
              { name: "codigo", label: "Número Factura Electrónica", placeholder: "FEV-EPA-2026-118", required: true },
              { name: "cotizacion_asociada", label: "Código Cotización Asociada", placeholder: "COT-2026-001", required: true },
              { name: "cliente", label: "Cliente / Entidad", required: true },
              { name: "nit", label: "NIT Cliente", required: true },
              { name: "fecha_emision", label: "Fecha de Emisión", type: "date", required: true },
              { name: "fecha_vencimiento", label: "Fecha de Vencimiento", type: "date", required: true },
              { name: "subtotal_cop", label: "Subtotal (COP)", type: "number", required: true },
              { name: "iva_cop", label: "IVA 19% (COP)", type: "number", required: true },
              { name: "total_cop", label: "Total Factura (COP)", type: "number", required: true },
              { name: "cufe_dian", label: "Código Único de Factura Electrónica (CUFE DIAN)", required: true },
              {
                name: "estado_pago",
                label: "Estado de Pago / Cartera",
                type: "select",
                options: [
                  "Pagada / Recaudada",
                  "Pendiente de Pago (30 días)",
                  "En Gestión de Cobro",
                  "Anulada con Nota Crédito DIAN",
                ],
                required: true,
              },
              { name: "novedad_anulacion", label: "Observaciones / Novedades de Facturación", type: "textarea", fullWidth: true },
            ]}
          />

          {/* MODAL ANULAR FACTURA / NOVEDADES */}
          {anularModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-rose-500/40 shadow-2xl w-full max-w-md overflow-hidden">
                <div className="px-6 py-4 bg-rose-500/10 border-b border-rose-500/20 flex items-center gap-3">
                  <span className="material-symbols-outlined text-rose-600">receipt_long</span>
                  <div>
                    <h3 className="text-base font-black text-on-surface">
                      Anular Factura / Registrar Novedad Contable
                    </h3>
                    <p className="text-xs text-on-surface-variant">
                      Factura: {anularModal.codigo} ({anularModal.cliente})
                    </p>
                  </div>
                </div>
                <form onSubmit={handleConfirmAnularFactura} className="p-6 space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-1">
                      Justificación de Novedad / Nota Crédito DIAN *
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={motivoAnulacion}
                      onChange={(e) => setMotivoAnulacion(e.target.value)}
                      placeholder="Indique el número de Nota Crédito y motivo de anulación de la factura..."
                      className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={handleCancelAnularModal}
                      className="px-4 py-2 rounded-xl border border-outline-variant/40 text-xs font-bold text-on-surface-variant"
                    >
                      Cancelar / Salir
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                    >
                      Confirmar Anulación
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </>
      )}

      {/* PESTAÑA 3: ACTA ENTREGA Y CONSULTA ACTA ENTREGA */}
      {activeTab === "actas_entrega" && (
        <LimsCrudModule
          collectionName="admin_actas_entrega"
          title="Actas de Entrega Oficial de Informes de Resultados y Encuestas de Satisfacción"
          subtitle="Constancia de entrega al cliente autorizado con acuse de recibo y calificación de servicio (Cláusula 8.6.2)"
          isoClause="Cláusula 7.8 Emisión y Entrega de Informes"
          createButtonLabel="Generar Acta de Entrega"
          onItemsChange={setActas}
          columns={[
            { key: "codigo", label: "Código Acta" },
            { key: "informe_asociado", label: "Informe Técnico" },
            { key: "cliente", label: "Cliente Receptor" },
            { key: "receptor_nombre", label: "Recibido Por" },
            { key: "medio_entrega", label: "Medio de Entrega" },
            { key: "fecha_hora_entrega", label: "Fecha / Hora" },
            { key: "encuesta_satisfaccion", label: "Satisfacción" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código Acta de Entrega", placeholder: "ACT-ENT-2026-098", required: true },
            { name: "informe_asociado", label: "Código Informe de Resultados", placeholder: "INF-EPA-2026-094", required: true },
            { name: "cliente", label: "Cliente / Entidad", required: true },
            { name: "receptor_nombre", label: "Nombre de la Persona Autorizada que Recibe", required: true },
            {
              name: "medio_entrega",
              label: "Canal Oficial de Entrega",
              type: "select",
              options: [
                "Notificación Electrónica Segura + Descarga Portal LIMS con Firma SHA-256",
                "Correo Institucional Cifrado + Acta Física Firmada",
                "Entrega Presencial en Ventanilla Única EPA Cartagena",
              ],
              required: true,
            },
            { name: "fecha_hora_entrega", label: "Fecha y Hora de Entrega", placeholder: "2026-10-19 15:30", required: true },
            { name: "acuse_recibo", label: "Evidencia de Acuse de Recibo / Radicado", required: true },
            {
              name: "encuesta_satisfaccion",
              label: "Calificación Encuesta de Satisfacción (ISO 8.6.2)",
              type: "select",
              options: ["5.0 / 5.0 (Excelente)", "4.5 / 5.0 (Muy Bueno)", "4.0 / 5.0 (Satisfactorio)", "Pendiente Respuesta"],
              required: true,
            },
            {
              name: "estado",
              label: "Estado del Acta",
              type: "select",
              options: ["Entregado y Cerrado", "Pendiente Acuse de Recibo"],
              required: true,
            },
          ]}
        />
      )}

      {/* PESTAÑA 4: TRAZABILIDAD COTIZACIÓN -> FACTURA -> ACTA ENTREGA */}
      {activeTab === "trazabilidad" && (
        <section className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm space-y-5">
          <div>
            <h2 className="text-lg font-black text-on-surface">
              Matriz de Trazabilidad Extremo a Extremo: Cotización → Muestra / Informe → Factura → Acta de Entrega
            </h2>
            <p className="text-xs text-on-surface-variant">
              Seguimiento administrativo y técnico integrado para auditorías financieras y de calidad ISO/IEC 17025.
            </p>
          </div>

          <div className="overflow-x-auto border border-outline-variant/30 rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-container/70 font-black uppercase text-on-surface-variant">
                <tr>
                  <th className="p-3.5">1. Cotización (7.1)</th>
                  <th className="p-3.5">Cliente / Proyecto</th>
                  <th className="p-3.5">Muestras</th>
                  <th className="p-3.5">2. Factura DIAN</th>
                  <th className="p-3.5">Estado Pago</th>
                  <th className="p-3.5">3. Acta Entrega Informe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/20">
                {cotizaciones.map((cot) => {
                  const fac = facturas.find((f) => f.cotizacion_asociada === cot.codigo);
                  const acta = actas.find((a) =>
                    String(a.cliente || "").toLowerCase().includes(String(cot.cliente || "").slice(0, 12).toLowerCase())
                  );
                  return (
                    <tr key={cot.id} className="hover:bg-surface-container/40">
                      <td className="p-3.5 font-mono font-black text-primary">{cot.codigo}</td>
                      <td className="p-3.5">
                        <div className="font-bold text-on-surface">{cot.cliente}</div>
                        <div className="text-on-surface-variant">{cot.proyecto}</div>
                      </td>
                      <td className="p-3.5 font-bold">{cot.cantidad_muestras} ítems</td>
                      <td className="p-3.5 font-mono font-bold">
                        {fac ? fac.codigo : "En Proceso de Facturación"}
                      </td>
                      <td className="p-3.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                          {fac ? fac.estado_pago : cot.estado}
                        </span>
                      </td>
                      <td className="p-3.5 font-mono">
                        {acta ? `${acta.codigo} (${acta.estado})` : "En Ejecución Analítica"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* PESTAÑA 5: PROVEEDORES CRÍTICOS (ISO 17025 CLÁUSULA 6.6) */}
      {activeTab === "proveedores" && (
        <LimsCrudModule
          collectionName="admin_proveedores"
          title="Directorio y Evaluación de Proveedores Externos Críticos (ISO 17025 Cláusula 6.6)"
          subtitle="Evaluación, selección, seguimiento del desempeño y reevaluación de proveedores de MRC, reactivos, calibración y ensayos de aptitud"
          isoClause="Cláusula 6.6.2 Evaluación de Proveedores"
          createButtonLabel="Registrar Proveedor Evaluado"
          onItemsChange={() => loadProveedores()}
          columns={[
            { key: "codigo", label: "Código" },
            { key: "razon_social", label: "Razón Social Proveedor" },
            { key: "nit", label: "NIT / ID" },
            { key: "categoria_suministro", label: "Categoría Crítica" },
            { key: "acreditacion_iso", label: "Acreditación Vigente" },
            { key: "puntaje_evaluacion", label: "Puntaje" },
            { key: "clasificacion_desempeno", label: "Clasificación" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código Proveedor", placeholder: "PRV-2026-004", required: true },
            { name: "razon_social", label: "Razón Social del Proveedor", required: true },
            { name: "nit", label: "NIT o Identificador Tributario", required: true },
            { name: "categoria_suministro", label: "Productos o Servicios Críticos Suministrados", required: true },
            {
              name: "acreditacion_iso",
              label: "Acreditaciones Verificadas (ISO 17025 / ISO 17034 / ISO 17043 / ISO 9001)",
              required: true,
            },
            { name: "puntaje_evaluacion", label: "Puntaje de Evaluación Técnica (0 - 100)", type: "number", required: true },
            { name: "fecha_evaluacion", label: "Fecha de Última Evaluación", type: "date", required: true },
            {
              name: "clasificacion_desempeno",
              label: "Clasificación de Desempeño",
              type: "select",
              options: [
                "Proveedor Tipo A (Confiable Preferente)",
                "Proveedor Tipo B (Condicionado con Plan de Mejora)",
                "Proveedor No Aprobado / Bloqueado",
              ],
              required: true,
            },
            {
              name: "estado",
              label: "Estado en Lista Oficial",
              type: "select",
              options: ["Aprobado en Lista Oficial", "En Reevaluación", "Inactivo"],
              required: true,
            },
          ]}
        />
      )}
    </div>
  );
}
