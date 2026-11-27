"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  getLimsCollection,
  saveLimsItem,
  deleteLimsItem,
} from "@/app/limsEnterpriseActions";
import type { LimsCollectionItem } from "@/utils/limsStore";

type TabType = "paquetes" | "tarifario" | "simulador";

function PaquetesEnsayosContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialTab = (searchParams.get("tab") as TabType) || "paquetes";
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);

  // Datos
  const [paquetes, setPaquetes] = useState<LimsCollectionItem[]>([]);
  const [tarifario, setTarifario] = useState<LimsCollectionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Filtros de búsqueda
  const [searchPaquetes, setSearchPaquetes] = useState("");
  const [searchTarifario, setSearchTarifario] = useState("");
  const [filtroAcreditacion, setFiltroAcreditacion] = useState("TODOS");

  // Modales
  const [modalPaqueteOpen, setModalPaqueteOpen] = useState(false);
  const [editingPaquete, setEditingPaquete] = useState<LimsCollectionItem | null>(null);
  const [paqueteForm, setPaqueteForm] = useState({
    codigo: "",
    nombre: "",
    matriz: "Agua Residual Doméstica / No Doméstica",
    parametros: "",
    norma_referencia: "Resolución 0631 de 2015 MADS",
    tiempo_entrega_dias: 7,
    valor_paquete_cop: 950000,
    estado: "Activo",
  });

  const [modalEnsayoOpen, setModalEnsayoOpen] = useState(false);
  const [editingEnsayo, setEditingEnsayo] = useState<LimsCollectionItem | null>(null);
  const [ensayoForm, setEnsayoForm] = useState({
    codigo: "",
    nombre: "",
    metodo: "Standard Methods 24th Ed.",
    matriz: "Aguas residuales, superficiales y potables",
    unidad: "mg/L",
    valor_ensayo_cop: 50000,
    tiempo_entrega_dias: 2,
    acreditacion: "Acreditado ONAC / IDEAM",
    estado: "Vigente",
  });

  // Modal rápido de modificación de precio de ensayo
  const [modalQuickPriceOpen, setModalQuickPriceOpen] = useState(false);
  const [quickPriceItem, setQuickPriceItem] = useState<LimsCollectionItem | null>(null);
  const [quickPriceValue, setQuickPriceValue] = useState<number>(0);
  const [quickPriceMotivo, setQuickPriceMotivo] = useState<string>("Ajuste anual según Resolución Directiva EPA Cartagena");

  // Estado del Simulador
  const [simTipo, setSimTipo] = useState<"paquete" | "individuales">("paquete");
  const [simPaqueteId, setSimPaqueteId] = useState<string>("");
  const [simEnsayosSeleccionados, setSimEnsayosSeleccionados] = useState<Record<string, boolean>>({});
  const [simMuestras, setSimMuestras] = useState<number>(1);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dataPaq, dataTar] = await Promise.all([
        getLimsCollection("clientes_paquetes"),
        getLimsCollection("tarifario_ensayos"),
      ]);
      setPaquetes(dataPaq || []);
      setTarifario(dataTar || []);
      if (dataPaq?.length && !simPaqueteId) {
        setSimPaqueteId(dataPaq[0].id);
      }
    } catch (err) {
      console.error("Error cargando paquetes y tarifario:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    const tabParam = searchParams.get("tab") as TabType;
    if (tabParam && ["paquetes", "tarifario", "simulador"].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  // Manejadores de Paquetes
  const handleOpenNuevoPaquete = () => {
    setEditingPaquete(null);
    const nextNum = paquetes.length + 1;
    setPaqueteForm({
      codigo: `PAQ-AMB-00${nextNum}`,
      nombre: "",
      matriz: "Agua Residual Doméstica / No Doméstica",
      parametros: "pH, DBO5, DQO, SST, Grasas y Aceites",
      norma_referencia: "Resolución 0631 de 2015 MADS",
      tiempo_entrega_dias: 7,
      valor_paquete_cop: 850000,
      estado: "Activo",
    });
    setModalPaqueteOpen(true);
  };

  const handleEditPaquete = (item: LimsCollectionItem) => {
    setEditingPaquete(item);
    setPaqueteForm({
      codigo: item.codigo || "",
      nombre: item.nombre || "",
      matriz: item.matriz || "Agua Residual",
      parametros: item.parametros || "",
      norma_referencia: item.norma_referencia || "",
      tiempo_entrega_dias: Number(item.tiempo_entrega_dias || 7),
      valor_paquete_cop: Number(item.valor_paquete_cop || 0),
      estado: item.estado || "Activo",
    });
    setModalPaqueteOpen(true);
  };

  const handleSavePaquete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.confirm("¿Desea guardar los cambios en este paquete ambiental?")) return;

    const payload = {
      ...(editingPaquete || {}),
      ...paqueteForm,
      valor_paquete_cop: Number(paqueteForm.valor_paquete_cop),
      tiempo_entrega_dias: Number(paqueteForm.tiempo_entrega_dias),
    };

    const res = await saveLimsItem("clientes_paquetes", payload);
    if (res.success) {
      notify(`Paquete ambiental ${res.item?.codigo} guardado correctamente.`);
      setModalPaqueteOpen(false);
      await loadAll();
    }
  };

  const handleDeletePaquete = async (id: string, codigo: string) => {
    if (!window.confirm(`¿Está seguro de eliminar el paquete ${codigo}? Esta acción dejará registro de auditoría.`)) return;
    const res = await deleteLimsItem("clientes_paquetes", id, "Eliminación de paquete ambiental por dirección");
    if (res.success) {
      notify(`Paquete ${codigo} eliminado con registro de auditoría.`);
      await loadAll();
    }
  };

  // Manejadores de Ensayos / Tarifario
  const handleOpenNuevoEnsayo = () => {
    setEditingEnsayo(null);
    const nextNum = tarifario.length + 1;
    const numPad = nextNum < 10 ? `00${nextNum}` : nextNum < 100 ? `0${nextNum}` : `${nextNum}`;
    setEnsayoForm({
      codigo: `ENS-${numPad}`,
      nombre: "",
      metodo: "Standard Methods 24th Ed.",
      matriz: "Aguas residuales, superficiales y potables",
      unidad: "mg/L",
      valor_ensayo_cop: 45000,
      tiempo_entrega_dias: 2,
      acreditacion: "Acreditado ONAC / IDEAM",
      estado: "Vigente",
    });
    setModalEnsayoOpen(true);
  };

  const handleEditEnsayo = (item: LimsCollectionItem) => {
    setEditingEnsayo(item);
    setEnsayoForm({
      codigo: item.codigo || "",
      nombre: item.nombre || "",
      metodo: item.metodo || "",
      matriz: item.matriz || "",
      unidad: item.unidad || "",
      valor_ensayo_cop: Number(item.valor_ensayo_cop || 0),
      tiempo_entrega_dias: Number(item.tiempo_entrega_dias || 2),
      acreditacion: item.acreditacion || "Acreditado ONAC / IDEAM",
      estado: item.estado || "Vigente",
    });
    setModalEnsayoOpen(true);
  };

  const handleSaveEnsayo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.confirm("¿Desea confirmar el guardado de este ensayo en el tarifario oficial?")) return;

    const payload = {
      ...(editingEnsayo || {}),
      ...ensayoForm,
      valor_ensayo_cop: Number(ensayoForm.valor_ensayo_cop),
      tiempo_entrega_dias: Number(ensayoForm.tiempo_entrega_dias),
    };

    const res = await saveLimsItem("tarifario_ensayos", payload);
    if (res.success) {
      notify(`Ensayo ${res.item?.nombre} actualizado en el tarifario oficial.`);
      setModalEnsayoOpen(false);
      await loadAll();
    }
  };

  const handleOpenQuickPrice = (item: LimsCollectionItem) => {
    setQuickPriceItem(item);
    setQuickPriceValue(Number(item.valor_ensayo_cop || item.valor_paquete_cop || 0));
    setQuickPriceMotivo("Ajuste oficial según directiva tarifaria EPA Cartagena 2026");
    setModalQuickPriceOpen(true);
  };

  const handleSaveQuickPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPriceItem) return;
    if (!window.confirm(`¿Confirmar actualización del precio oficial a $${quickPriceValue.toLocaleString("es-CO")} COP?`)) return;

    const collection = quickPriceItem._collection === "clientes_paquetes" || quickPriceItem.valor_paquete_cop !== undefined
      ? "clientes_paquetes"
      : "tarifario_ensayos";

    const isPaquete = collection === "clientes_paquetes";
    const payload = {
      ...quickPriceItem,
      ...(isPaquete ? { valor_paquete_cop: Number(quickPriceValue) } : { valor_ensayo_cop: Number(quickPriceValue) }),
      ultimo_ajuste_precio: {
        fecha: new Date().toISOString(),
        valor_anterior: isPaquete ? quickPriceItem.valor_paquete_cop : quickPriceItem.valor_ensayo_cop,
        valor_nuevo: Number(quickPriceValue),
        motivo: quickPriceMotivo,
      },
    };

    const res = await saveLimsItem(collection, payload);
    if (res.success) {
      notify(`Precio oficial actualizado a $${quickPriceValue.toLocaleString("es-CO")} COP con trazabilidad.`);
      setModalQuickPriceOpen(false);
      await loadAll();
    }
  };

  // Filtrado
  const filteredPaquetes = useMemo(() => {
    const q = searchPaquetes.toLowerCase().trim();
    if (!q) return paquetes;
    return paquetes.filter(
      (p) =>
        String(p.nombre || "").toLowerCase().includes(q) ||
        String(p.codigo || "").toLowerCase().includes(q) ||
        String(p.norma_referencia || "").toLowerCase().includes(q) ||
        String(p.matriz || "").toLowerCase().includes(q) ||
        String(p.parametros || "").toLowerCase().includes(q)
    );
  }, [paquetes, searchPaquetes]);

  const filteredTarifario = useMemo(() => {
    const q = searchTarifario.toLowerCase().trim();
    return tarifario.filter((ens) => {
      const matchText =
        !q ||
        String(ens.nombre || "").toLowerCase().includes(q) ||
        String(ens.codigo || "").toLowerCase().includes(q) ||
        String(ens.metodo || "").toLowerCase().includes(q) ||
        String(ens.matriz || "").toLowerCase().includes(q) ||
        String(ens.unidad || "").toLowerCase().includes(q);

      const matchAcred =
        filtroAcreditacion === "TODOS" ||
        (filtroAcreditacion === "ACREDITADO" && String(ens.acreditacion || "").includes("Acreditado")) ||
        (filtroAcreditacion === "NO_ACREDITADO" && !String(ens.acreditacion || "").includes("Acreditado"));

      return matchText && matchAcred;
    });
  }, [tarifario, searchTarifario, filtroAcreditacion]);

  // Cálculos del Simulador
  const simuladorCalculo = useMemo(() => {
    const cant = Math.max(1, simMuestras);
    let valorUnitario = 0;
    let descripcionItem = "";

    if (simTipo === "paquete") {
      const paq = paquetes.find((p) => p.id === simPaqueteId);
      if (paq) {
        valorUnitario = Number(paq.valor_paquete_cop || 0);
        descripcionItem = `${paq.codigo} - ${paq.nombre}`;
      }
    } else {
      // Suma de ensayos individuales seleccionados
      const seleccionados = tarifario.filter((e) => simEnsayosSeleccionados[e.id]);
      valorUnitario = seleccionados.reduce((acc, e) => acc + Number(e.valor_ensayo_cop || 0), 0);
      descripcionItem = `${seleccionados.length} Ensayos Individuales Seleccionados`;
    }

    const subtotal = cant * valorUnitario;
    const iva = Math.round(subtotal * 0.19);
    const total = subtotal + iva;

    return {
      cant,
      valorUnitario,
      descripcionItem,
      subtotal,
      iva,
      total,
    };
  }, [simTipo, simPaqueteId, simEnsayosSeleccionados, simMuestras, paquetes, tarifario]);

  // Estadísticas para KPIs
  const totalPaquetes = paquetes.length;
  const totalEnsayos = tarifario.length;
  const acreditados = tarifario.filter((e) => String(e.acreditacion || "").includes("Acreditado")).length;
  const precioPromedioEnsayo =
    totalEnsayos > 0
      ? Math.round(tarifario.reduce((a, b) => a + Number(b.valor_ensayo_cop || 0), 0) / totalEnsayos)
      : 0;

  return (
    <div className="space-y-6">
      {/* TOAST NOTIFICACIÓN */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl bg-emerald-950/90 text-emerald-100 border border-emerald-500/40 shadow-xl flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-3">
          <span className="material-symbols-outlined text-emerald-400">verified</span>
          <span className="text-xs font-bold">{toast}</span>
        </div>
      )}

      {/* CABECERA PRINCIPAL */}
      <header className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/20">
            <span className="material-symbols-outlined text-3xl">category</span>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black text-on-surface">
                Ensayos y Paquetes Ambientales
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-primary/15 text-primary border border-primary/30">
                Tarifario Oficial EPA Cartagena • ISO/IEC 17025 Cláusula 7.1
              </span>
            </div>
            <p className="text-xs text-on-surface-variant mt-1">
              Administración de combos analíticos de muestras, tarifario oficial de ensayos individuales y fijación de precios en COP por la Dirección.
            </p>
          </div>
        </div>

        {/* NAVEGACIÓN ENTRE PESTAÑAS */}
        <div className="flex flex-wrap gap-1.5 bg-surface-container/70 p-1.5 rounded-2xl border border-outline-variant/30">
          <button
            type="button"
            onClick={() => setActiveTab("paquetes")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeTab === "paquetes"
                ? "bg-primary text-white shadow-sm"
                : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">layers</span>
            Paquetes Ambientales ({totalPaquetes})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("tarifario")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeTab === "tarifario"
                ? "bg-primary text-white shadow-sm"
                : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">payments</span>
            Tarifario de Ensayos ({totalEnsayos})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("simulador")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeTab === "simulador"
                ? "bg-primary text-white shadow-sm"
                : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">calculate</span>
            Simulador de Tarifas
          </button>
        </div>
      </header>

      {/* KPIS RESUMEN */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl p-4 border border-outline-variant/30 shadow-sm flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-2xl">layers</span>
          </div>
          <div>
            <div className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Paquetes Normativos</div>
            <div className="text-xl font-black text-on-surface">{totalPaquetes} Activos</div>
            <div className="text-[10px] text-on-surface-variant">Res. 0631, 0883, 2115</div>
          </div>
        </div>

        <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl p-4 border border-outline-variant/30 shadow-sm flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-2xl">science</span>
          </div>
          <div>
            <div className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Ensayos en Tarifario</div>
            <div className="text-xl font-black text-on-surface">{totalEnsayos} Parámetros</div>
            <div className="text-[10px] text-blue-600 font-semibold">{acreditados} con Acreditación ONAC</div>
          </div>
        </div>

        <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl p-4 border border-outline-variant/30 shadow-sm flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-2xl">monetization_on</span>
          </div>
          <div>
            <div className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Valor Promedio Ensayo</div>
            <div className="text-xl font-black text-on-surface">${precioPromedioEnsayo.toLocaleString("es-CO")} COP</div>
            <div className="text-[10px] text-on-surface-variant">Tarifa oficial Dirección EPA</div>
          </div>
        </div>

        <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl p-4 border border-outline-variant/30 shadow-sm flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-2xl">verified_user</span>
          </div>
          <div>
            <div className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Capacidad 7.1 ISO 17025</div>
            <div className="text-xl font-black text-emerald-600">100% Homologado</div>
            <div className="text-[10px] text-on-surface-variant">Listo para Cotizaciones</div>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* PESTAÑA 1: PAQUETES AMBIENTALES DE MUESTRAS */}
      {/* ======================================================== */}
      {activeTab === "paquetes" && (
        <section className="space-y-4">
          {/* BARRA DE HERRAMIENTAS Y BÚSQUEDA */}
          <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl p-4 border border-outline-variant/30 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
                search
              </span>
              <input
                type="text"
                placeholder="Buscar por nombre, código, norma o parámetros..."
                value={searchPaquetes}
                onChange={(e) => setSearchPaquetes(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleOpenNuevoPaquete}
                className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
              >
                <span className="material-symbols-outlined text-[16px]">add_circle</span>
                + Nuevo Paquete de Muestras
              </button>
            </div>
          </div>

          {/* GRID DE CARDS DE PAQUETES */}
          {loading ? (
            <div className="p-12 text-center text-on-surface-variant flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-4xl animate-spin text-primary">progress_activity</span>
              <p className="text-xs">Cargando paquetes ambientales...</p>
            </div>
          ) : filteredPaquetes.length === 0 ? (
            <div className="p-12 text-center bg-white/85 dark:bg-slate-900/85 rounded-2xl border border-outline-variant/30 text-on-surface-variant">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant/40">layers_clear</span>
              <p className="text-sm font-bold mt-2">No se encontraron paquetes ambientales</p>
              <p className="text-xs mt-1">Crea un nuevo paquete o ajusta los filtros de búsqueda.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPaquetes.map((paq) => (
                <div
                  key={paq.id}
                  className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl p-5 border border-outline-variant/30 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-mono text-[11px] font-bold border border-primary/20">
                        {paq.codigo}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                        {paq.estado || "Activo"}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm font-black text-on-surface leading-snug">
                        {paq.nombre}
                      </h3>
                      <p className="text-[11px] font-semibold text-primary mt-0.5">
                        {paq.norma_referencia}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-xl bg-surface-container/60 border border-outline-variant/20 space-y-1">
                      <div className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Matriz Analizada</div>
                      <div className="text-xs text-on-surface font-medium">{paq.matriz}</div>
                    </div>

                    <div>
                      <div className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
                        Parámetros / Ensayos Incluidos:
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {String(paq.parametros || "")
                          .split(",")
                          .map((p, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-md bg-surface-container text-on-surface-variant text-[10px] font-medium border border-outline-variant/20"
                            >
                              {p.trim()}
                            </span>
                          ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-outline-variant/20 space-y-3">
                    <div className="flex items-end justify-between">
                      <div>
                        <div className="text-[10px] text-on-surface-variant font-bold uppercase">Valor Oficial EPA (COP)</div>
                        <div className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                          ${Number(paq.valor_paquete_cop || 0).toLocaleString("es-CO")} <span className="text-xs font-bold text-on-surface-variant">COP</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] text-on-surface-variant font-bold uppercase">Entrega</div>
                        <div className="text-xs font-bold text-on-surface flex items-center justify-end gap-1">
                          <span className="material-symbols-outlined text-[14px] text-amber-500">schedule</span>
                          {paq.tiempo_entrega_dias || 7} días hábiles
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleOpenQuickPrice(paq)}
                        className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-1 transition-all"
                      >
                        <span className="material-symbols-outlined text-[14px]">edit_note</span>
                        Modificar Valor
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditPaquete(paq)}
                        className="px-2.5 py-1.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-bold flex items-center justify-center gap-1 transition-all"
                      >
                        <span className="material-symbols-outlined text-[14px]">tune</span>
                        Detalles
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-[11px] pt-1">
                      <Link
                        href={`/cotizaciones?paquete=${encodeURIComponent(paq.codigo || "")}`}
                        className="text-primary hover:underline font-bold flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[14px]">request_quote</span>
                        Cotizar este paquete
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeletePaquete(paq.id, paq.codigo || "")}
                        className="text-red-500 hover:text-red-700 text-[10px] font-bold"
                        title="Eliminar paquete con trazabilidad"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ======================================================== */}
      {/* PESTAÑA 2: TARIFARIO OFICIAL DE ENSAYOS INDIVIDUALES */}
      {/* ======================================================== */}
      {activeTab === "tarifario" && (
        <section className="space-y-4">
          {/* BARRA DE HERRAMIENTAS Y BÚSQUEDA */}
          <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl p-4 border border-outline-variant/30 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex flex-1 items-center gap-2 flex-wrap">
              <div className="relative flex-1 min-w-[240px]">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
                  search
                </span>
                <input
                  type="text"
                  placeholder="Buscar ensayo por nombre, código, método o matriz..."
                  value={searchTarifario}
                  onChange={(e) => setSearchTarifario(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>

              <select
                value={filtroAcreditacion}
                onChange={(e) => setFiltroAcreditacion(e.target.value)}
                className="px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-xs text-on-surface font-semibold focus:outline-none"
              >
                <option value="TODOS">Todas las acreditaciones</option>
                <option value="ACREDITADO">Solo Acreditados ONAC / IDEAM</option>
                <option value="NO_ACREDITADO">No Acreditados</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleOpenNuevoEnsayo}
                className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
              >
                <span className="material-symbols-outlined text-[16px]">add_circle</span>
                + Agregar Ensayo al Tarifario
              </button>
            </div>
          </div>

          {/* TABLA DE TARIFARIO OFICIAL */}
          <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl border border-outline-variant/30 shadow-sm overflow-hidden">
            <div className="p-4 bg-surface-container/40 border-b border-outline-variant/30 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-on-surface flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-[18px]">payments</span>
                  Tarifario Oficial de Ensayos Individuales - Laboratorio de Calidad Ambiental EPA Cartagena
                </h3>
                <p className="text-[11px] text-on-surface-variant mt-0.5">
                  Valores unitarios aprobados en COP. Los precios pueden ser modificados directamente por la Dirección según resoluciones o convenios.
                </p>
              </div>
              <span className="text-xs font-bold text-on-surface-variant">
                Mostrando {filteredTarifario.length} de {tarifario.length} ensayos
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-outline-variant/30 bg-surface-container/30 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                    <th className="py-3 px-4">Código</th>
                    <th className="py-3 px-4">Parámetro / Ensayo</th>
                    <th className="py-3 px-4">Método Normalizado</th>
                    <th className="py-3 px-4">Matriz</th>
                    <th className="py-3 px-4">Unidad</th>
                    <th className="py-3 px-4">Acreditación</th>
                    <th className="py-3 px-4 text-right">Valor Unitario Oficial (COP)</th>
                    <th className="py-3 px-4 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/20">
                  {filteredTarifario.map((ens) => (
                    <tr key={ens.id} className="hover:bg-surface-container/50 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-primary whitespace-nowrap">
                        {ens.codigo}
                      </td>
                      <td className="py-3 px-4 font-bold text-on-surface">
                        <div>{ens.nombre}</div>
                        <div className="text-[10px] text-on-surface-variant font-normal">
                          Tiempo: {ens.tiempo_entrega_dias || 2} días hábiles
                        </div>
                      </td>
                      <td className="py-3 px-4 text-on-surface-variant font-medium">
                        {ens.metodo}
                      </td>
                      <td className="py-3 px-4 text-on-surface-variant">
                        {ens.matriz}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-on-surface">
                        {ens.unidad}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          String(ens.acreditacion || "").includes("Acreditado")
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                            : "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30"
                        }`}>
                          {ens.acreditacion || "Acreditado ONAC"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                          ${Number(ens.valor_ensayo_cop || 0).toLocaleString("es-CO")} COP
                        </div>
                        {ens.ultimo_ajuste_precio && (
                          <div className="text-[9px] text-on-surface-variant">
                            Ajustado: {new Date(ens.ultimo_ajuste_precio.fecha).toLocaleDateString()}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenQuickPrice(ens)}
                            className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 font-bold text-[11px] flex items-center gap-1"
                            title="Modificar precio oficial fijado por Dirección EPA"
                          >
                            <span className="material-symbols-outlined text-[13px]">payments</span>
                            Modificar Valor
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditEnsayo(ens)}
                            className="p-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant"
                            title="Editar todos los campos del ensayo"
                          >
                            <span className="material-symbols-outlined text-[15px]">edit</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* ======================================================== */}
      {/* PESTAÑA 3: SIMULADOR / COTIZADOR RÁPIDO DE TARIFAS */}
      {/* ======================================================== */}
      {activeTab === "simulador" && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* PANEL DE CONFIGURACIÓN */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl p-6 border border-outline-variant/30 shadow-sm space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-outline-variant/20">
                <span className="material-symbols-outlined text-primary text-2xl">calculate</span>
                <div>
                  <h3 className="text-base font-black text-on-surface">
                    Calculadora y Simulador Oficial de Precios EPA
                  </h3>
                  <p className="text-xs text-on-surface-variant">
                    Selecciona un paquete completo o arma un combo ensayo por ensayo para verificar subtotal, IVA (19%) y total.
                  </p>
                </div>
              </div>

              {/* TIPO DE COTIZACIÓN */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSimTipo("paquete")}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all ${
                    simTipo === "paquete"
                      ? "bg-primary text-white border-primary shadow-sm"
                      : "bg-surface-container/60 text-on-surface border-outline-variant/30 hover:bg-surface-container"
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">layers</span>
                  Por Paquete Ambiental
                </button>
                <button
                  type="button"
                  onClick={() => setSimTipo("individuales")}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all ${
                    simTipo === "individuales"
                      ? "bg-primary text-white border-primary shadow-sm"
                      : "bg-surface-container/60 text-on-surface border-outline-variant/30 hover:bg-surface-container"
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">checklist</span>
                  Ensayo por Ensayo (Individuales)
                </button>
              </div>

              {/* SELECCIÓN DE PAQUETE */}
              {simTipo === "paquete" && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-on-surface-variant">
                    Seleccionar Paquete de Muestras *
                  </label>
                  <select
                    value={simPaqueteId}
                    onChange={(e) => setSimPaqueteId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-xs text-on-surface font-semibold"
                  >
                    {paquetes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.codigo} - {p.nombre} (${Number(p.valor_paquete_cop || 0).toLocaleString("es-CO")} COP)
                      </option>
                    ))}
                  </select>

                  {/* Detalle del paquete seleccionado */}
                  {(() => {
                    const sel = paquetes.find((p) => p.id === simPaqueteId);
                    if (!sel) return null;
                    return (
                      <div className="p-3.5 rounded-xl bg-surface-container/50 border border-outline-variant/20 text-xs space-y-1">
                        <div className="font-bold text-primary">{sel.norma_referencia}</div>
                        <div className="text-on-surface-variant">Matriz: {sel.matriz}</div>
                        <div className="text-on-surface-variant">
                          <span className="font-semibold text-on-surface">Parámetros incluidos:</span> {sel.parametros}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* SELECCIÓN ENSAYO POR ENSAYO */}
              {simTipo === "individuales" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-on-surface-variant">
                      Marcar Ensayos a Incluir en la Cotización:
                    </label>
                    <span className="text-[11px] font-bold text-primary">
                      {Object.values(simEnsayosSeleccionados).filter(Boolean).length} seleccionados
                    </span>
                  </div>

                  <div className="max-h-72 overflow-y-auto space-y-1.5 p-2 rounded-xl bg-surface-container/40 border border-outline-variant/30">
                    {tarifario.map((ens) => {
                      const isChecked = !!simEnsayosSeleccionados[ens.id];
                      return (
                        <label
                          key={ens.id}
                          className={`flex items-center justify-between p-2 rounded-lg cursor-pointer border text-xs transition-colors ${
                            isChecked
                              ? "bg-primary/10 border-primary/40 text-on-surface"
                              : "bg-surface-container/60 border-transparent text-on-surface-variant hover:bg-surface-container"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) =>
                                setSimEnsayosSeleccionados({
                                  ...simEnsayosSeleccionados,
                                  [ens.id]: e.target.checked,
                                })
                              }
                              className="rounded text-primary focus:ring-primary w-4 h-4"
                            />
                            <div>
                              <span className="font-mono font-bold text-primary mr-1.5">[{ens.codigo}]</span>
                              <span className="font-bold">{ens.nombre}</span>
                              <span className="text-[10px] text-on-surface-variant block">{ens.metodo}</span>
                            </div>
                          </div>
                          <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            ${Number(ens.valor_ensayo_cop || 0).toLocaleString("es-CO")} COP
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* NÚMERO DE MUESTRAS */}
              <div className="pt-2">
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Número de Muestras / Puntos de Monitoreo *
                </label>
                <input
                  type="number"
                  min={1}
                  value={simMuestras}
                  onChange={(e) => setSimMuestras(Number(e.target.value || 1))}
                  className="w-full sm:w-48 px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm font-bold text-on-surface"
                />
              </div>
            </div>
          </div>

          {/* RESUMEN LIQUIDACIÓN COMERCIAL */}
          <div className="space-y-4">
            <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl p-6 border border-outline-variant/30 shadow-sm space-y-4">
              <h3 className="text-sm font-black text-on-surface flex items-center gap-2 pb-3 border-b border-outline-variant/20">
                <span className="material-symbols-outlined text-amber-500 text-[18px]">receipt_long</span>
                Resumen de Liquidación Oficial
              </h3>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Concepto:</span>
                  <span className="font-bold text-on-surface text-right max-w-[160px] truncate">
                    {simuladorCalculo.descripcionItem}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Valor Unitario:</span>
                  <span className="font-mono font-bold text-on-surface">
                    ${simuladorCalculo.valorUnitario.toLocaleString("es-CO")} COP
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Cantidad Muestras:</span>
                  <span className="font-bold text-on-surface">{simuladorCalculo.cant}</span>
                </div>

                <div className="pt-2 border-t border-outline-variant/20 flex justify-between">
                  <span className="text-on-surface-variant font-bold">Subtotal antes de IVA:</span>
                  <span className="font-mono font-bold text-on-surface">
                    ${simuladorCalculo.subtotal.toLocaleString("es-CO")} COP
                  </span>
                </div>

                <div className="flex justify-between text-amber-600">
                  <span className="font-bold">IVA (19%):</span>
                  <span className="font-mono font-bold">
                    +${simuladorCalculo.iva.toLocaleString("es-CO")} COP
                  </span>
                </div>

                <div className="pt-3 border-t-2 border-primary/30 flex justify-between items-baseline">
                  <span className="text-sm font-black text-on-surface">Total Liquidado:</span>
                  <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono">
                    ${simuladorCalculo.total.toLocaleString("es-CO")} COP
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-primary/10 border border-primary/20 text-[11px] text-primary flex items-start gap-2">
                <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">verified</span>
                <span>
                  Cumple ISO/IEC 17025 Cláusula 7.1. Los métodos y equipos requeridos están calibrados y autorizados para esta propuesta.
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  const paramPaq = simTipo === "paquete" ? simPaqueteId : "individuales";
                  router.push(`/cotizaciones?tipo=${simTipo}&paquete=${encodeURIComponent(paramPaq)}&muestras=${simuladorCalculo.cant}`);
                }}
                className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
              >
                <span className="material-symbols-outlined text-[16px]">send</span>
                Llevar a Módulo de Cotizaciones
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ======================================================== */}
      {/* MODAL 1: CREAR / EDITAR PAQUETE AMBIENTAL */}
      {/* ======================================================== */}
      {modalPaqueteOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/40 shadow-2xl max-w-xl w-full space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <h3 className="text-base font-black text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">layers</span>
                {editingPaquete ? `Modificar ${editingPaquete.codigo}` : "Nuevo Paquete Ambiental de Muestras"}
              </h3>
              <button
                type="button"
                onClick={() => setModalPaqueteOpen(false)}
                className="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            <form onSubmit={handleSavePaquete} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Código del Paquete *</label>
                  <input
                    type="text"
                    required
                    value={paqueteForm.codigo}
                    onChange={(e) => setPaqueteForm({ ...paqueteForm, codigo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Tiempo de Entrega (Días) *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={paqueteForm.tiempo_entrega_dias}
                    onChange={(e) => setPaqueteForm({ ...paqueteForm, tiempo_entrega_dias: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-on-surface-variant mb-1">Nombre Oficial del Paquete *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Paquete Vertimientos Industriales y Domésticos..."
                  value={paqueteForm.nombre}
                  onChange={(e) => setPaqueteForm({ ...paqueteForm, nombre: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40"
                />
              </div>

              <div>
                <label className="block font-bold text-on-surface-variant mb-1">Norma Ambiental de Referencia *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Resolución 0631 de 2015 MADS / Decreto 1076"
                  value={paqueteForm.norma_referencia}
                  onChange={(e) => setPaqueteForm({ ...paqueteForm, norma_referencia: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40"
                />
              </div>

              <div>
                <label className="block font-bold text-on-surface-variant mb-1">Tipo de Matriz *</label>
                <input
                  type="text"
                  required
                  value={paqueteForm.matriz}
                  onChange={(e) => setPaqueteForm({ ...paqueteForm, matriz: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40"
                />
              </div>

              <div>
                <label className="block font-bold text-on-surface-variant mb-1">
                  Parámetros / Ensayos Incluidos (Separados por coma) *
                </label>
                <textarea
                  required
                  rows={3}
                  value={paqueteForm.parametros}
                  onChange={(e) => setPaqueteForm({ ...paqueteForm, parametros: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40"
                  placeholder="pH, DBO5, DQO, Sólidos Suspendidos Totales, Grasas y Aceites..."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Valor Oficial Paquete (COP) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={paqueteForm.valor_paquete_cop}
                    onChange={(e) => setPaqueteForm({ ...paqueteForm, valor_paquete_cop: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 font-mono font-bold text-emerald-600 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Estado *</label>
                  <select
                    value={paqueteForm.estado}
                    onChange={(e) => setPaqueteForm({ ...paqueteForm, estado: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40"
                  >
                    <option value="Activo">Activo</option>
                    <option value="Inactivo">Inactivo</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setModalPaqueteOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold shadow-sm"
                >
                  Guardar Paquete
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: CREAR / EDITAR ENSAYO COMPLETO EN TARIFARIO */}
      {/* ======================================================== */}
      {modalEnsayoOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/40 shadow-2xl max-w-xl w-full space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <h3 className="text-base font-black text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">biotech</span>
                {editingEnsayo ? `Modificar Ensayo ${editingEnsayo.codigo}` : "Agregar Ensayo al Tarifario Oficial"}
              </h3>
              <button
                type="button"
                onClick={() => setModalEnsayoOpen(false)}
                className="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            <form onSubmit={handleSaveEnsayo} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Código del Ensayo *</label>
                  <input
                    type="text"
                    required
                    value={ensayoForm.codigo}
                    onChange={(e) => setEnsayoForm({ ...ensayoForm, codigo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Unidad de Medida *</label>
                  <input
                    type="text"
                    required
                    value={ensayoForm.unidad}
                    onChange={(e) => setEnsayoForm({ ...ensayoForm, unidad: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 font-mono"
                    placeholder="mg/L, NTU, µS/cm..."
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-on-surface-variant mb-1">Nombre del Parámetro / Ensayo *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Demanda Bioquímica de Oxígeno (DBO5)..."
                  value={ensayoForm.nombre}
                  onChange={(e) => setEnsayoForm({ ...ensayoForm, nombre: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-on-surface-variant mb-1">Método Analítico Normalizado *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Standard Methods 5210 B..."
                  value={ensayoForm.metodo}
                  onChange={(e) => setEnsayoForm({ ...ensayoForm, metodo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40"
                />
              </div>

              <div>
                <label className="block font-bold text-on-surface-variant mb-1">Matriz de Aplicación *</label>
                <input
                  type="text"
                  required
                  value={ensayoForm.matriz}
                  onChange={(e) => setEnsayoForm({ ...ensayoForm, matriz: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Valor Unitario (COP) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={ensayoForm.valor_ensayo_cop}
                    onChange={(e) => setEnsayoForm({ ...ensayoForm, valor_ensayo_cop: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 font-mono font-bold text-emerald-600"
                  />
                </div>
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Días Entrega *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={ensayoForm.tiempo_entrega_dias}
                    onChange={(e) => setEnsayoForm({ ...ensayoForm, tiempo_entrega_dias: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Acreditación *</label>
                  <select
                    value={ensayoForm.acreditacion}
                    onChange={(e) => setEnsayoForm({ ...ensayoForm, acreditacion: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 font-semibold"
                  >
                    <option value="Acreditado ONAC / IDEAM">Acreditado ONAC / IDEAM</option>
                    <option value="No Acreditado">No Acreditado</option>
                    <option value="Subcontratado Calificado">Subcontratado Calificado</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setModalEnsayoOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold shadow-sm"
                >
                  Guardar en Tarifario
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: MODIFICACIÓN RÁPIDA DE PRECIO OFICIAL (COP) */}
      {/* ======================================================== */}
      {modalQuickPriceOpen && quickPriceItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/40 shadow-2xl max-w-md w-full space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <h3 className="text-base font-black text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-amber-500">payments</span>
                Modificar Precio Oficial EPA (COP)
              </h3>
              <button
                type="button"
                onClick={() => setModalQuickPriceOpen(false)}
                className="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200">
              <div className="font-bold">{quickPriceItem.codigo} - {quickPriceItem.nombre}</div>
              <div className="text-[11px] mt-0.5 text-on-surface-variant">
                Matriz: {quickPriceItem.matriz}
              </div>
            </div>

            <form onSubmit={handleSaveQuickPrice} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-on-surface-variant mb-1">
                  Nuevo Valor Oficial en Pesos Colombianos (COP) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-600 font-bold">$</span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    required
                    value={quickPriceValue}
                    onChange={(e) => setQuickPriceValue(Number(e.target.value))}
                    className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-base font-mono font-black text-emerald-600 focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <div className="text-[11px] text-on-surface-variant mt-1">
                  Equivale a: <span className="font-bold text-on-surface">${quickPriceValue.toLocaleString("es-CO")} COP</span>
                </div>
              </div>

              <div>
                <label className="block font-bold text-on-surface-variant mb-1">
                  Justificación / Directiva de la Dirección EPA *
                </label>
                <textarea
                  required
                  rows={2}
                  value={quickPriceMotivo}
                  onChange={(e) => setQuickPriceMotivo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-xs text-on-surface"
                  placeholder="Ej: Ajuste por resolución directiva anual de tasas ambientales..."
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setModalQuickPriceOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black shadow-sm"
                >
                  Confirmar y Guardar Precio
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PaquetesEnsayosPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-on-surface-variant flex flex-col items-center gap-2">
          <span className="material-symbols-outlined text-4xl animate-spin text-primary">progress_activity</span>
          <p className="text-xs">Cargando módulo de ensayos y paquetes...</p>
        </div>
      }
    >
      <PaquetesEnsayosContent />
    </Suspense>
  );
}
