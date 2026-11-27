"use client";

import React, { useState, useEffect, useMemo } from "react";
import { getLimsCollection, saveLimsItem, deleteLimsItem } from "@/app/limsEnterpriseActions";
import type { LimsCollectionItem } from "@/utils/limsStore";

export interface LimsFieldDef {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "select" | "textarea" | "email";
  options?: string[];
  placeholder?: string;
  required?: boolean;
  fullWidth?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  helpText?: string;
}

export interface LimsColumnDef {
  key: string;
  label: string;
  render?: (val: any, item: LimsCollectionItem) => React.ReactNode;
}

export interface LimsKpiDef {
  label: string;
  value: string | number;
  icon: string;
  colorClass?: string;
  subtitle?: string;
}

export interface LimsCrudModuleProps {
  collectionName: string;
  title: string;
  subtitle?: string;
  isoClause?: string;
  fields: LimsFieldDef[];
  columns: LimsColumnDef[];
  statusField?: string;
  statusOptions?: string[];
  initialItems?: LimsCollectionItem[];
  customKpis?: (items: LimsCollectionItem[]) => LimsKpiDef[];
  extraRowActions?: (item: LimsCollectionItem, reload: () => Promise<void>) => React.ReactNode;
  headerActions?: (items: LimsCollectionItem[], reload: () => Promise<void>) => React.ReactNode;
  defaultNewItem?: Record<string, any>;
  createButtonLabel?: string;
  emptyMessage?: string;
  onItemsChange?: (items: LimsCollectionItem[]) => void;
  onFieldChange?: (
    fieldName: string,
    value: any,
    currentItem: Record<string, any>
  ) => Record<string, any> | void;
}

export default function LimsCrudModule({
  collectionName,
  title,
  subtitle,
  isoClause = "ISO/IEC 17025:2017",
  fields,
  columns,
  statusField = "estado",
  statusOptions,
  initialItems,
  customKpis,
  extraRowActions,
  headerActions,
  defaultNewItem = {},
  createButtonLabel = "Nuevo Registro",
  emptyMessage = "No se encontraron registros en esta colección.",
  onItemsChange,
  onFieldChange,
}: LimsCrudModuleProps) {
  const [items, setItems] = useState<LimsCollectionItem[]>(initialItems || []);
  const [loading, setLoading] = useState<boolean>(!initialItems);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("TODOS");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");

  // Modal Crear / Editar
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<Record<string, any> | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  // Modal Detalle / Impresión
  const [detailItem, setDetailItem] = useState<LimsCollectionItem | null>(null);

  // Modal Eliminación Forense
  const [deleteTarget, setDeleteTarget] = useState<LimsCollectionItem | null>(null);
  const [deleteMotivo, setDeleteMotivo] = useState<string>("");
  const [deleting, setDeleting] = useState<boolean>(false);

  const [feedbackMsg, setFeedbackMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await getLimsCollection(collectionName);
      setItems(data || []);
      if (onItemsChange) onItemsChange(data || []);
    } catch (e: any) {
      console.error("Error cargando colección Control-Lab:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!initialItems) {
      loadData();
    }
  }, [collectionName]);

  const showToast = (type: "ok" | "err", text: string) => {
    setFeedbackMsg({ type, text });
    setTimeout(() => setFeedbackMsg(null), 4000);
  };

  const derivedStatuses = useMemo(() => {
    if (statusOptions && statusOptions.length > 0) return statusOptions;
    const set = new Set<string>();
    items.forEach((it) => {
      const val = it[statusField];
      if (val) set.add(String(val));
    });
    return Array.from(set);
  }, [items, statusField, statusOptions]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesStatus =
        statusFilter === "TODOS" ||
        String(item[statusField] || "").toLowerCase() === statusFilter.toLowerCase();

      if (!matchesStatus) return false;
      if (!searchTerm.trim()) return true;

      const q = searchTerm.toLowerCase();
      return Object.entries(item).some(([k, v]) => {
        if (k.startsWith("_")) return false;
        return String(v ?? "").toLowerCase().includes(q);
      });
    });
  }, [items, searchTerm, statusFilter, statusField]);

  const kpis = useMemo<LimsKpiDef[]>(() => {
    if (customKpis) return customKpis(items);
    const total = items.length;
    const activos = items.filter((i) => {
      const st = String(i[statusField] || "").toLowerCase();
      return (
        st.includes("vigente") ||
        st.includes("activ") ||
        st.includes("aprobad") ||
        st.includes("conforme") ||
        st.includes("operativ") ||
        st.includes("complet") ||
        st.includes("cerrad") ||
        st.includes("emitid") ||
        st.includes("resuelto") ||
        st.includes("pagad") ||
        st.includes("habilitad")
      );
    }).length;
    const enProceso = Math.max(0, total - activos);

    return [
      {
        label: "Total Registros",
        value: total,
        icon: "folder_managed",
        colorClass: "text-primary bg-primary/10",
        subtitle: `Colección ${collectionName}`,
      },
      {
        label: "Vigentes / Conformes",
        value: activos,
        icon: "verified",
        colorClass: "text-emerald-600 bg-emerald-500/10",
        subtitle: "Cumplimiento ISO 17025",
      },
      {
        label: "En Seguimiento / Otros",
        value: enProceso,
        icon: "pending_actions",
        colorClass: "text-amber-600 bg-amber-500/10",
        subtitle: "Control operativo activo",
      },
      {
        label: "Trazabilidad SHA-256",
        value: "100%",
        icon: "shield_lock",
        colorClass: "text-indigo-600 bg-indigo-500/10",
        subtitle: isoClause,
      },
    ];
  }, [items, customKpis, collectionName, statusField, isoClause]);

  const handleFieldChange = (fieldName: string, value: any) => {
    if (!editingItem) return;
    let next: Record<string, any> = { ...editingItem, [fieldName]: value };
    if (onFieldChange) {
      const res = onFieldChange(fieldName, value, next);
      if (res) next = res;
    }
    setEditingItem(next);
  };

  const handleOpenCreate = () => {
    const base: Record<string, any> = { ...defaultNewItem };
    fields.forEach((f) => {
      if (base[f.name] === undefined) {
        if (f.type === "date") {
          base[f.name] = new Date().toISOString().slice(0, 10);
        } else if (f.type === "select") {
          base[f.name] = f.placeholder ? "" : (f.options?.[0] ?? "");
        } else {
          base[f.name] = "";
        }
      }
    });
    setEditingItem(base);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (item: LimsCollectionItem) => {
    setEditingItem({ ...item });
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    if (!window.confirm("¿Estás seguro de que deseas salir? Se perderán los datos no guardados.")) return;
    setIsFormOpen(false);
    setEditingItem(null);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!window.confirm("¿Desea confirmar el guardado de esta información?")) return;

    setSaving(true);
    try {
      const res = await saveLimsItem(collectionName, editingItem);
      if (res.success) {
        showToast("ok", `Registro ${res.item?.codigo || ""} guardado con firma digital SHA-256.`);
        setIsFormOpen(false);
        setEditingItem(null);
        await loadData();
      } else {
        showToast("err", res.error || "Error al guardar el registro.");
      }
    } catch (err: any) {
      showToast("err", err?.message || "Error inesperado al guardar.");
    } finally {
      setSaving(false);
    }
  };

  const handleOpenDelete = (item: LimsCollectionItem) => {
    setDeleteTarget(item);
    setDeleteMotivo("");
  };

  const handleCloseDelete = () => {
    if (!window.confirm("¿Estás seguro de que deseas salir? Se perderán los datos no guardados.")) return;
    setDeleteTarget(null);
    setDeleteMotivo("");
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    if (!window.confirm("¿Desea confirmar el guardado de esta información?")) return;

    setDeleting(true);
    try {
      const res = await deleteLimsItem(
        collectionName,
        deleteTarget.id,
        deleteMotivo || `Baja justificada en módulo ${title}`
      );
      if (res.success) {
        showToast("ok", `Registro ${deleteTarget.codigo || ""} eliminado con bitácora forense.`);
        setDeleteTarget(null);
        setDeleteMotivo("");
        await loadData();
      } else {
        showToast("err", res.error || "No se pudo eliminar el registro.");
      }
    } catch (err: any) {
      showToast("err", err?.message || "Error al eliminar.");
    } finally {
      setDeleting(false);
    }
  };

  const getBadgeStyle = (val: any) => {
    const s = String(val || "").toLowerCase();
    if (
      s.includes("vigente") ||
      s.includes("activ") ||
      s.includes("aprobad") ||
      s.includes("conforme") ||
      s.includes("operativ") ||
      s.includes("complet") ||
      s.includes("cerrad") ||
      s.includes("emitid") ||
      s.includes("resuelto") ||
      s.includes("pagad") ||
      s.includes("habilitad") ||
      s.includes("autorizad")
    ) {
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
    }
    if (
      s.includes("revisión") ||
      s.includes("revision") ||
      s.includes("ejecución") ||
      s.includes("ejecucion") ||
      s.includes("pendiente") ||
      s.includes("tránsito") ||
      s.includes("alistamiento") ||
      s.includes("programad") ||
      s.includes("borrador")
    ) {
      return "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30";
    }
    if (s.includes("anulad") || s.includes("vencid") || s.includes("rechazad") || s.includes("inactiv") || s.includes("crític")) {
      return "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30";
    }
    return "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30";
  };

  return (
    <div className="space-y-6">
      {/* NOTIFICACIÓN TOAST */}
      {feedbackMsg && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-xl border backdrop-blur-xl transition-all ${
            feedbackMsg.type === "ok"
              ? "bg-emerald-950/90 text-emerald-100 border-emerald-500/40"
              : "bg-rose-950/90 text-rose-100 border-rose-500/40"
          }`}
        >
          <span className="material-symbols-outlined">
            {feedbackMsg.type === "ok" ? "check_circle" : "error"}
          </span>
          <span className="text-sm font-semibold">{feedbackMsg.text}</span>
        </div>
      )}

      {/* TARJETAS KPI SUPERIORES */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => (
          <div
            key={idx}
            className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-4 border border-outline-variant/30 shadow-sm flex items-center gap-4"
          >
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                kpi.colorClass || "bg-primary/10 text-primary"
              }`}
            >
              <span className="material-symbols-outlined text-2xl">{kpi.icon}</span>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant truncate">
                {kpi.label}
              </p>
              <p className="text-2xl font-black text-on-surface leading-tight">{kpi.value}</p>
              {kpi.subtitle && (
                <p className="text-[11px] text-on-surface-variant/80 truncate">{kpi.subtitle}</p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* BARRA DE HERRAMIENTAS Y FILTROS */}
      <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl p-5 border border-outline-variant/30 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-black text-on-surface">{title}</h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
                {isoClause}
              </span>
            </div>
            {subtitle && <p className="text-xs text-on-surface-variant mt-0.5">{subtitle}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {headerActions && headerActions(items, loadData)}

            <div className="flex items-center bg-surface-container rounded-xl p-1 border border-outline-variant/30">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-all ${
                  viewMode === "table"
                    ? "bg-white dark:bg-slate-800 text-primary shadow-sm"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
                title="Vista de Tabla"
              >
                <span className="material-symbols-outlined text-[16px]">table_rows</span>
                Tabla
              </button>
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-all ${
                  viewMode === "cards"
                    ? "bg-white dark:bg-slate-800 text-primary shadow-sm"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
                title="Vista de Tarjetas"
              >
                <span className="material-symbols-outlined text-[16px]">grid_view</span>
                Tarjetas
              </button>
            </div>

            <button
              type="button"
              onClick={loadData}
              className="px-3 py-2 rounded-xl border border-outline-variant/40 bg-surface-container/60 hover:bg-surface-container text-on-surface text-xs font-bold flex items-center gap-1.5 transition-all"
              title="Refrescar datos desde Supabase"
            >
              <span className="material-symbols-outlined text-[16px]">refresh</span>
              Actualizar
            </button>

            <button
              type="button"
              onClick={handleOpenCreate}
              className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
            >
              <span className="material-symbols-outlined text-[16px]">add_circle</span>
              {createButtonLabel}
            </button>
          </div>
        </div>

        {/* BUSCADOR EN TIEMPO REAL Y FILTRO DE ESTADO */}
        <div className="flex flex-col md:flex-row gap-3 pt-2 border-t border-outline-variant/20">
          <div className="relative flex-grow">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
              search
            </span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por código, responsable, cliente, norma, descripción..."
              className="w-full pl-10 pr-9 py-2 rounded-xl bg-surface-container/70 border border-outline-variant/40 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
            <button
              type="button"
              onClick={() => setStatusFilter("TODOS")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-all ${
                statusFilter === "TODOS"
                  ? "bg-primary text-white border-primary shadow-sm"
                  : "bg-surface-container/60 text-on-surface-variant border-outline-variant/30 hover:text-on-surface"
              }`}
            >
              Todos ({items.length})
            </button>
            {derivedStatuses.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-all ${
                  statusFilter === st
                    ? "bg-primary text-white border-primary shadow-sm"
                    : "bg-surface-container/60 text-on-surface-variant border-outline-variant/30 hover:text-on-surface"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* CONTENIDO: TABLA O TARJETAS */}
      {loading ? (
        <div className="bg-white/80 dark:bg-slate-900/80 rounded-2xl p-12 border border-outline-variant/30 flex flex-col items-center justify-center gap-3">
          <div className="w-9 h-9 rounded-full border-3 border-primary border-t-transparent animate-spin" />
          <p className="text-sm font-semibold text-on-surface-variant">
            Sincronizando registros Control-Lab 17025...
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white/80 dark:bg-slate-900/80 rounded-2xl p-12 border border-outline-variant/30 text-center space-y-3">
          <span className="material-symbols-outlined text-4xl text-on-surface-variant/50">
            inventory_2
          </span>
          <p className="text-sm font-bold text-on-surface">{emptyMessage}</p>
          <p className="text-xs text-on-surface-variant">
            Puedes crear un nuevo registro usando el botón &ldquo;{createButtonLabel}&rdquo;.
          </p>
        </div>
      ) : viewMode === "table" ? (
        <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl border border-outline-variant/30 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container/70 border-b border-outline-variant/30 text-[11px] font-black uppercase tracking-wider text-on-surface-variant">
                  {columns.map((col) => (
                    <th key={col.key} className="py-3.5 px-4">
                      {col.label}
                    </th>
                  ))}
                  <th className="py-3.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/20 text-sm">
                {filteredItems.map((item) => (
                  <tr
                    key={item.id || item.codigo}
                    className="hover:bg-surface-container/40 transition-colors"
                  >
                    {columns.map((col) => {
                      const rawVal = item[col.key];
                      return (
                        <td key={col.key} className="py-3.5 px-4 align-middle">
                          {col.render ? (
                            col.render(rawVal, item)
                          ) : col.key === "codigo" ? (
                            <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-primary/10 text-primary border border-primary/20 whitespace-nowrap">
                              {rawVal || "S/C"}
                            </span>
                          ) : col.key === statusField ? (
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${getBadgeStyle(
                                rawVal
                              )}`}
                            >
                              {rawVal || "Activo"}
                            </span>
                          ) : typeof rawVal === "number" &&
                            (col.key.includes("cop") || col.key.includes("valor") || col.key.includes("costo") || col.key.includes("total")) ? (
                            <span className="font-mono font-bold text-on-surface">
                              ${rawVal.toLocaleString("es-CO")}
                            </span>
                          ) : (
                            <span className="text-on-surface line-clamp-2">
                              {rawVal !== undefined && rawVal !== null && rawVal !== ""
                                ? String(rawVal)
                                : "—"}
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {extraRowActions && extraRowActions(item, loadData)}
                        <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          className="p-1.5 rounded-lg bg-surface-container hover:bg-primary/15 text-on-surface-variant hover:text-primary transition-colors"
                          title="Ver Ficha / Imprimir"
                        >
                          <span className="material-symbols-outlined text-[18px]">visibility</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className="p-1.5 rounded-lg bg-surface-container hover:bg-amber-500/15 text-on-surface-variant hover:text-amber-600 transition-colors"
                          title="Editar Registro"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenDelete(item)}
                          className="p-1.5 rounded-lg bg-surface-container hover:bg-rose-500/15 text-on-surface-variant hover:text-rose-600 transition-colors"
                          title="Eliminar con Auditoría"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredItems.map((item) => (
            <div
              key={item.id || item.codigo}
              className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl p-5 border border-outline-variant/30 shadow-sm flex flex-col justify-between gap-4 hover:shadow-md transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-primary/10 text-primary border border-primary/20">
                    {item.codigo || "REGISTRO"}
                  </span>
                  {item[statusField] && (
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${getBadgeStyle(
                        item[statusField]
                      )}`}
                    >
                      {item[statusField]}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  {columns.slice(1).map((col) => (
                    <div key={col.key} className="text-xs">
                      <span className="font-bold text-on-surface-variant">{col.label}: </span>
                      <span className="text-on-surface">
                        {col.render
                          ? col.render(item[col.key], item)
                          : String(item[col.key] ?? "—")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-outline-variant/20 flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-on-surface-variant truncate">
                  {item.firma_digital ? String(item.firma_digital).slice(0, 22) + "..." : "ISO 17025"}
                </span>
                <div className="flex items-center gap-1.5">
                  {extraRowActions && extraRowActions(item, loadData)}
                  <button
                    type="button"
                    onClick={() => setDetailItem(item)}
                    className="p-1.5 rounded-lg bg-surface-container hover:bg-primary/15 text-on-surface-variant hover:text-primary"
                    title="Ver Ficha / Imprimir"
                  >
                    <span className="material-symbols-outlined text-[18px]">visibility</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(item)}
                    className="p-1.5 rounded-lg bg-surface-container hover:bg-amber-500/15 text-on-surface-variant hover:text-amber-600"
                    title="Editar"
                  >
                    <span className="material-symbols-outlined text-[18px]">edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenDelete(item)}
                    className="p-1.5 rounded-lg bg-surface-container hover:bg-rose-500/15 text-on-surface-variant hover:text-rose-600"
                    title="Eliminar"
                  >
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL CREAR / EDITAR CON CONFIRMACIONES OBLIGATORIAS */}
      {isFormOpen && editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-outline-variant/40 shadow-2xl w-full max-w-2xl overflow-hidden my-8">
            <div className="px-6 py-4 bg-surface-container/60 border-b border-outline-variant/30 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-on-surface">
                  {editingItem.id ? `Editar Registro (${editingItem.codigo})` : createButtonLabel}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  {title} — Trazabilidad {isoClause}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseForm}
                className="p-1.5 rounded-xl hover:bg-surface-container text-on-surface-variant"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {fields.map((field) => (
                  <div
                    key={field.name}
                    className={field.fullWidth || field.type === "textarea" ? "md:col-span-2" : ""}
                  >
                    <label className="block text-xs font-bold text-on-surface-variant mb-1.5">
                      {field.label} {field.required && <span className="text-rose-500">*</span>}
                    </label>
                    {field.type === "textarea" ? (
                      <textarea
                        rows={3}
                        required={field.required}
                        disabled={field.disabled}
                        readOnly={field.readOnly}
                        placeholder={field.placeholder || ""}
                        value={editingItem[field.name] ?? ""}
                        onChange={(e) => handleFieldChange(field.name, e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60 read-only:bg-surface-container/90 read-only:cursor-default"
                      />
                    ) : field.type === "select" ? (
                      <select
                        required={field.required}
                        disabled={field.disabled}
                        value={editingItem[field.name] ?? ""}
                        onChange={(e) => handleFieldChange(field.name, e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60"
                      >
                        <option value="">{field.placeholder || "Seleccione..."}</option>
                        {(field.options || []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.type || "text"}
                        required={field.required}
                        disabled={field.disabled}
                        readOnly={field.readOnly}
                        placeholder={field.placeholder || ""}
                        value={editingItem[field.name] ?? ""}
                        onChange={(e) =>
                          handleFieldChange(
                            field.name,
                            field.type === "number"
                              ? e.target.value === ""
                                ? ""
                                : Number(e.target.value)
                              : e.target.value
                          )
                        }
                        className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60 read-only:bg-surface-container/90 read-only:cursor-default"
                      />
                    )}
                    {field.helpText && (
                      <p className="mt-1 text-[11px] text-primary flex items-center gap-1 font-medium">
                        <span className="material-symbols-outlined text-[13px]">info</span>
                        {field.helpText}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-outline-variant/30 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="px-4 py-2 rounded-xl border border-outline-variant/40 text-xs font-bold text-on-surface-variant hover:bg-surface-container"
                >
                  Cancelar / Salir
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px]">save</span>
                  {saving ? "Guardando..." : "Guardar Información"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DETALLE E IMPRESIÓN OFICIAL */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-outline-variant/40 shadow-2xl w-full max-w-2xl overflow-hidden my-8">
            <div className="px-6 py-4 bg-surface-container/60 border-b border-outline-variant/30 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-primary">description</span>
                <div>
                  <h3 className="text-base font-black text-on-surface">
                    Ficha Oficial Control-Lab 17025: {detailItem.codigo}
                  </h3>
                  <p className="text-xs text-on-surface-variant">
                    Establecimiento Público Ambiental EPA Cartagena
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm("¿Estás seguro de que deseas salir? Se perderán los datos no guardados.")) return;
                  setDetailItem(null);
                }}
                className="p-1.5 rounded-xl hover:bg-surface-container text-on-surface-variant"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.entries(detailItem)
                  .filter(([k]) => !k.startsWith("_") && k !== "id")
                  .map(([k, v]) => (
                    <div
                      key={k}
                      className="p-3 rounded-xl bg-surface-container/50 border border-outline-variant/25"
                    >
                      <p className="text-[10px] font-black uppercase tracking-wider text-on-surface-variant">
                        {k.replace(/_/g, " ")}
                      </p>
                      <p className="text-xs font-semibold text-on-surface mt-1 break-words">
                        {typeof v === "object" ? JSON.stringify(v) : String(v ?? "—")}
                      </p>
                    </div>
                  ))}
              </div>
            </div>

            <div className="px-6 py-4 bg-surface-container/40 border-t border-outline-variant/30 flex items-center justify-between">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">print</span>
                Imprimir Ficha ISO 17025
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm("¿Estás seguro de que deseas salir? Se perderán los datos no guardados.")) return;
                  setDetailItem(null);
                }}
                className="px-4 py-2 rounded-xl border border-outline-variant/40 text-xs font-bold text-on-surface-variant hover:bg-surface-container"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ELIMINACIÓN CON MOTIVO FORENSE */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-rose-500/40 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-rose-500/10 border-b border-rose-500/20 flex items-center gap-3">
              <span className="material-symbols-outlined text-rose-600">warning</span>
              <div>
                <h3 className="text-base font-black text-on-surface">
                  Confirmar Baja con Registro Forense
                </h3>
                <p className="text-xs text-on-surface-variant">
                  Código: {deleteTarget.codigo}
                </p>
              </div>
            </div>

            <form onSubmit={handleConfirmDelete} className="p-6 space-y-4">
              <p className="text-xs text-on-surface-variant">
                Conforme a la norma ISO/IEC 17025 (Control de Registros), toda eliminación queda
                respaldada en la bitácora inmutable de auditoría. Indique el motivo técnico:
              </p>
              <div>
                <label className="block text-xs font-bold text-on-surface mb-1">
                  Motivo justificado de eliminación *
                </label>
                <textarea
                  required
                  rows={3}
                  value={deleteMotivo}
                  onChange={(e) => setDeleteMotivo(e.target.value)}
                  placeholder="Ej: Registro duplicado por error de digitación / Obsoleto por nueva versión..."
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleCloseDelete}
                  className="px-4 py-2 rounded-xl border border-outline-variant/40 text-xs font-bold text-on-surface-variant hover:bg-surface-container"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={deleting}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[16px]">delete_forever</span>
                  {deleting ? "Procesando..." : "Confirmar Eliminación"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


