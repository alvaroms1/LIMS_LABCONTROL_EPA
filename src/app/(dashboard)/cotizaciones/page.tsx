"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import LimsCrudModule from "@/components/LimsCrudModule";
import {
  getLimsCollection,
  saveLimsItem,
  duplicateCotizacion,
} from "@/app/limsEnterpriseActions";
import type { LimsCollectionItem } from "@/utils/limsStore";
import { getClientes, type Cliente } from "@/app/(dashboard)/clientes/actions";

type TabType = "consulta" | "registrar" | "modificar_trazabilidad" | "estadisticas";

function CotizacionesContent() {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<TabType>("consulta");
  const [cotizaciones, setCotizaciones] = useState<LimsCollectionItem[]>([]);
  const [paquetesList, setPaquetesList] = useState<LimsCollectionItem[]>([]);
  const [ensayosList, setEnsayosList] = useState<LimsCollectionItem[]>([]);
  const [clientesList, setClientesList] = useState<Cliente[]>([]);
  const [manualClienteMode, setManualClienteMode] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  // Tipo de ítem analítico a cotizar en el formulario guiado
  const [tipoItemCotizar, setTipoItemCotizar] = useState<"paquete" | "ensayo_individual" | "combo_libre">("paquete");
  const [selectedPaqueteId, setSelectedPaqueteId] = useState<string>("");
  const [selectedEnsayoId, setSelectedEnsayoId] = useState<string>("");
  const [ensayosSeleccionadosLibres, setEnsayosSeleccionadosLibres] = useState<Record<string, boolean>>({});

  // Estado para Registrar Cotización
  const [newCot, setNewCot] = useState({
    codigo: "",
    fecha: new Date().toISOString().slice(0, 10),
    cliente: "Sociedad Portuaria Regional de Cartagena (SPRC)",
    nit: "800.200.969-1",
    contacto: "Dra. Laura Vélez",
    proyecto: "",
    paquete: "PAQ-AMB-001 (Resolución 0631 de 2015 MADS)",
    item_tipo: "PAQUETE",
    valor_unitario_cop: 985000,
    cantidad_muestras: 4,
    subtotal_cop: 3940000,
    iva_cop: 748600,
    total_cop: 4688600,
    validez_dias: 30,
    estado: "En Revisión Cliente",
    responsable_comercial: "Dirección Técnica EPA",
    revision_capacidad_iso71:
      "Verificado conforme ISO/IEC 17025 Cláusula 7.1: Métodos acreditados ONAC/IDEAM, equipos calibrados y personal competente disponible.",
  });

  // Estado para Modificar Cotización (Trazabilidad de adición/eliminación de ensayos)
  const [selectedCotId, setSelectedCotId] = useState<string>("");
  const [modAccion, setModAccion] = useState<"ADICION_ENSAYOS" | "ELIMINACION_ENSAYOS">("ADICION_ENSAYOS");
  const [modDetalleEnsayos, setModDetalleEnsayos] = useState<string>("");
  const [modAjusteSubtotal, setModAjusteSubtotal] = useState<number>(450000);
  const [modAutorizadoPor, setModAutorizadoPor] = useState<string>("Dr. Álvaro José Martínez (Director Técnico)");

  const loadData = async () => {
    try {
      const [dataCot, dataPaq, dataTar, dataCli] = await Promise.all([
        getLimsCollection("cotizaciones"),
        getLimsCollection("clientes_paquetes"),
        getLimsCollection("tarifario_ensayos"),
        getClientes(),
      ]);
      setCotizaciones(dataCot || []);
      setPaquetesList(dataPaq || []);
      setEnsayosList(dataTar || []);
      
      // Integrar clientes de la base de datos con clientes semilla habituales de Cartagena
      const clientesBase = dataCli || [];
      const nombresExistentes = new Set(clientesBase.map(c => c.nombre_empresa.toLowerCase()));
      const clientesDefault: Partial<Cliente>[] = [
        { id: 'def-1', nombre_empresa: 'Sociedad Portuaria Regional de Cartagena (SPRC)', nit: '800.200.969-1', contacto: 'Dra. Laura Vélez' },
        { id: 'def-2', nombre_empresa: 'Aguas de Cartagena S.A. E.S.P. (ACUACAR)', nit: '800.252.396-4', contacto: 'Ing. Carlos Mendoza' },
        { id: 'def-3', nombre_empresa: 'Refinería de Cartagena S.A.S. (REFICAR)', nit: '900.123.456-7', contacto: 'Ing. Roberto Silva' },
        { id: 'def-4', nombre_empresa: 'CONTECAR - Terminal de Contenedores', nit: '806.012.890-5', contacto: 'Lic. Claudia Morales' },
        { id: 'def-5', nombre_empresa: 'Ecopetrol S.A. - Gerencia Bahía de Cartagena', nit: '899.999.068-1', contacto: 'Dra. Patricia Arango' },
        { id: 'def-6', nombre_empresa: 'Alcaldía Mayor de Cartagena - Secretaría General', nit: '890.480.184-4', contacto: 'Dr. Fernando Pinedo' },
      ];
      
      const todosLosClientes = [...clientesBase];
      clientesDefault.forEach(def => {
        if (!nombresExistentes.has(def.nombre_empresa!.toLowerCase())) {
          todosLosClientes.push(def as Cliente);
        }
      });
      setClientesList(todosLosClientes);

      if (dataCot?.length && !selectedCotId) {
        setSelectedCotId(dataCot[0].id);
      }
      if (dataPaq?.length && !selectedPaqueteId) {
        setSelectedPaqueteId(dataPaq[0].id);
      }
      if (dataTar?.length && !selectedEnsayoId) {
        setSelectedEnsayoId(dataTar[0].id);
      }
    } catch (err) {
      console.error("Error al cargar datos en cotizaciones:", err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Procesar parámetros de URL (por ejemplo desde el simulador de /paquetes-ensayos)
  useEffect(() => {
    const qTipo = searchParams.get("tipo");
    const qPaquete = searchParams.get("paquete");
    const qMuestras = searchParams.get("muestras");

    if (qPaquete || qTipo) {
      setActiveTab("registrar");
      if (qTipo === "individuales") {
        setTipoItemCotizar("combo_libre");
      } else if (qPaquete && paquetesList.length > 0) {
        const found = paquetesList.find(
          (p) => p.id === qPaquete || p.codigo === qPaquete || (p.nombre && p.nombre.includes(qPaquete))
        );
        if (found) {
          setSelectedPaqueteId(found.id);
          const valUnit = Number(found.valor_paquete_cop || 950000);
          const cant = qMuestras ? Number(qMuestras) : 1;
          const sub = cant * valUnit;
          const iva = Math.round(sub * 0.19);
          setNewCot((prev) => ({
            ...prev,
            paquete: `[PAQUETE] ${found.codigo} - ${found.nombre}`,
            item_tipo: "PAQUETE",
            valor_unitario_cop: valUnit,
            cantidad_muestras: cant,
            subtotal_cop: sub,
            iva_cop: iva,
            total_cop: sub + iva,
          }));
        }
      }
    }
  }, [searchParams, paquetesList]);

  // Recalcular precios cuando cambia la selección en el formulario guiado
  const updateCalculos = (
    conceptoNombre: string,
    tipo: string,
    valUnitario: number,
    cantMuestras: number
  ) => {
    const sub = cantMuestras * valUnitario;
    const iva = Math.round(sub * 0.19);
    const tot = sub + iva;
    setNewCot((prev) => ({
      ...prev,
      paquete: conceptoNombre,
      item_tipo: tipo,
      valor_unitario_cop: valUnitario,
      cantidad_muestras: cantMuestras,
      subtotal_cop: sub,
      iva_cop: iva,
      total_cop: tot,
    }));
  };

  // Manejar cambio de paquete
  const handleSelectPaquete = (paqId: string) => {
    setSelectedPaqueteId(paqId);
    const paq = paquetesList.find((p) => p.id === paqId);
    if (paq) {
      const valUnit = Number(paq.valor_paquete_cop || 0);
      updateCalculos(
        `[PAQUETE] ${paq.codigo} - ${paq.nombre}`,
        "PAQUETE",
        valUnit,
        newCot.cantidad_muestras
      );
    }
  };

  // Manejar cambio de ensayo individual
  const handleSelectEnsayo = (ensId: string) => {
    setSelectedEnsayoId(ensId);
    const ens = ensayosList.find((e) => e.id === ensId);
    if (ens) {
      const valUnit = Number(ens.valor_ensayo_cop || 0);
      updateCalculos(
        `[ENSAYO INDIVIDUAL] ${ens.codigo} - ${ens.nombre}`,
        "ENSAYO_INDIVIDUAL",
        valUnit,
        newCot.cantidad_muestras
      );
    }
  };

  // Manejar cambio en combo libre de ensayos
  const handleToggleEnsayoLibre = (ensId: string, checked: boolean) => {
    const updated = { ...ensayosSeleccionadosLibres, [ensId]: checked };
    setEnsayosSeleccionadosLibres(updated);

    const seleccionados = ensayosList.filter((e) => updated[e.id]);
    const sumaUnit = seleccionados.reduce((acc, e) => acc + Number(e.valor_ensayo_cop || 0), 0);
    const desc =
      seleccionados.length > 0
        ? `[COMBO LIBRE ${seleccionados.length} ENSAYOS] ${seleccionados.map((s) => s.nombre).join(", ")}`
        : "[COMBO LIBRE] Sin ensayos seleccionados";

    updateCalculos(desc, "COMBO_LIBRE", sumaUnit, newCot.cantidad_muestras);
  };

  // Opciones unificadas para el selector en el CRUD modal de LimsCrudModule
  const crudPaqueteOptions = useMemo(() => {
    const opts: string[] = [];
    paquetesList.forEach((p) => {
      opts.push(`[PAQUETE] ${p.codigo} - ${p.nombre} ($${Number(p.valor_paquete_cop || 0).toLocaleString("es-CO")} COP)`);
    });
    ensayosList.forEach((e) => {
      opts.push(`[ENSAYO] ${e.codigo} - ${e.nombre} ($${Number(e.valor_ensayo_cop || 0).toLocaleString("es-CO")} COP)`);
    });
    if (opts.length === 0) {
      opts.push("PAQ-AMB-001 (Resolución 0631 de 2015 MADS - Vertimientos)");
      opts.push("PAQ-AMB-002 (Resolución 0883 de 2018 - Marino Costero)");
      opts.push("PAQ-AMB-003 (Resolución 2115 de 2007 - Agua Potable IRCA)");
    }
    return opts;
  }, [paquetesList, ensayosList]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  // Acciones en fila: Duplicar, Aprobar, Cerrar
  const handleDuplicate = async (item: LimsCollectionItem, reload: () => Promise<void>) => {
    if (!window.confirm("¿Desea confirmar el guardado de esta información?")) return;
    const res = await duplicateCotizacion(item.id);
    if (res.success) {
      notify(`Cotización duplicada exitosamente como ${res.item?.codigo}`);
      await reload();
    }
  };

  const handleAprobar = async (item: LimsCollectionItem, reload: () => Promise<void>) => {
    if (!window.confirm("¿Desea confirmar el guardado de esta información?")) return;
    await saveLimsItem("cotizaciones", {
      ...item,
      estado: "Aprobada por Cliente",
      fecha_aprobacion: new Date().toISOString().slice(0, 10),
    });
    notify(`Cotización ${item.codigo} marcada como Aprobada por Cliente.`);
    await reload();
  };

  const handleCerrar = async (item: LimsCollectionItem, reload: () => Promise<void>) => {
    if (!window.confirm("¿Desea confirmar el guardado de esta información?")) return;
    await saveLimsItem("cotizaciones", {
      ...item,
      estado: "Cerrada y Ejecutada",
      fecha_cierre: new Date().toISOString().slice(0, 10),
    });
    notify(`Cotización ${item.codigo} cerrada formalmente.`);
    await reload();
  };

  const handleSaveNewCot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.confirm("¿Desea confirmar el guardado de esta información?")) return;
    const res = await saveLimsItem("cotizaciones", newCot);
    if (res.success) {
      notify(`Cotización ${res.item?.codigo} registrada con revisión de capacidad ISO 17025 Cláusula 7.1.`);
      await loadData();
      setActiveTab("consulta");
    }
  };

  const handleCancelNewCot = () => {
    if (!window.confirm("¿Estás seguro de que deseas salir? Se perderán los datos no guardados.")) return;
    setActiveTab("consulta");
  };

  const handleSaveModificacion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.confirm("¿Desea confirmar el guardado de esta información?")) return;

    const target = cotizaciones.find((c) => c.id === selectedCotId);
    if (!target) return;

    const factor = modAccion === "ADICION_ENSAYOS" ? 1 : -1;
    const nuevoSub = Math.max(0, Number(target.subtotal_cop || 0) + factor * Number(modAjusteSubtotal || 0));
    const nuevoIva = Math.round(nuevoSub * 0.19);
    const nuevoTotal = nuevoSub + nuevoIva;

    const bitacoraPrev = target.bitacora_modificaciones_iso718 || "";
    const nuevaEntrada = `[${new Date().toISOString().slice(0, 10)}] ${modAccion}: ${modDetalleEnsayos} (Ajuste: ${
      factor > 0 ? "+" : "-"
    }$${Number(modAjusteSubtotal).toLocaleString("es-CO")} COP) - Autorizado por: ${modAutorizadoPor}`;

    await saveLimsItem("cotizaciones", {
      ...target,
      subtotal_cop: nuevoSub,
      iva_cop: nuevoIva,
      total_cop: nuevoTotal,
      estado: "Modificada con Adenda (7.1.8)",
      bitacora_modificaciones_iso718: bitacoraPrev
        ? `${bitacoraPrev} | ${nuevaEntrada}`
        : nuevaEntrada,
    });

    notify(`Modificación de ensayos aplicada a ${target.codigo} con rastro ISO 17025 Cláusula 7.1.8.`);
    setModDetalleEnsayos("");
    await loadData();
    setActiveTab("consulta");
  };

  const handleCancelModificacion = () => {
    if (!window.confirm("¿Estás seguro de que deseas salir? Se perderán los datos no guardados.")) return;
    setModDetalleEnsayos("");
    setActiveTab("consulta");
  };

  const totalCotizado = cotizaciones.reduce((acc, c) => acc + Number(c.total_cop || 0), 0);
  const totalAprobadas = cotizaciones.filter((c) =>
    String(c.estado || "").toLowerCase().includes("aprobad")
  ).length;
  const tasaConversion =
    cotizaciones.length > 0 ? Math.round((totalAprobadas / cotizaciones.length) * 100) : 0;

  const tabs: { id: TabType; label: string; icon: string }[] = [
    { id: "consulta", label: "Total y Consulta Cotizaciones", icon: "request_quote" },
    { id: "registrar", label: "Registrar Cotización (7.1)", icon: "add_business" },
    { id: "modificar_trazabilidad", label: "Modificar Cotización (Adición/Baja Ensayos)", icon: "edit_note" },
    { id: "estadisticas", label: "Estadísticas Comerciales", icon: "monitoring" },
  ];

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl bg-emerald-950/90 text-emerald-100 border border-emerald-500/40 shadow-xl flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-3">
          <span className="material-symbols-outlined text-emerald-400">verified</span>
          <span className="text-xs font-bold">{toast}</span>
        </div>
      )}

      {/* CABECERA */}
      <header className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-600 flex items-center justify-center shrink-0 border border-amber-500/20">
            <span className="material-symbols-outlined text-3xl">request_quote</span>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black text-on-surface">
                Gestión Comercial y Cotizaciones de Laboratorio
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                ISO/IEC 17025:2017 Cláusula 7.1 Revisión de Solicitudes, Ofertas y Contratos
              </span>
            </div>
            <p className="text-xs text-on-surface-variant mt-1">
              Registro con llamada directa a paquetes ambientales o ensayos individuales, cálculo de IVA (19%), duplicación y trazabilidad de enmiendas.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href="/paquetes-ensayos"
            className="px-3 py-2 rounded-xl text-xs font-bold bg-primary/10 hover:bg-primary/20 text-primary border border-primary/25 flex items-center gap-1.5 transition-all"
            title="Ir al módulo de Tarifario oficial EPA y gestión de combos"
          >
            <span className="material-symbols-outlined text-[16px]">category</span>
            Tarifario y Paquetes EPA
          </Link>

          <div className="flex flex-wrap gap-1 bg-surface-container/70 p-1 rounded-2xl border border-outline-variant/30">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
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
        </div>
      </header>

      {/* PESTAÑA 1: CONSULTA, DUPLICAR, APROBAR Y CERRAR */}
      {activeTab === "consulta" && (
        <LimsCrudModule
          collectionName="cotizaciones"
          title="Consolidado Total y Consulta de Cotizaciones"
          subtitle="Incluye acciones rápidas para Duplicar, Aprobar y Cerrar cotización con firma digital SHA-256"
          isoClause="Cláusula 7.1 Revisión de Ofertas y Contratos"
          createButtonLabel="Nueva Cotización Rápida"
          onItemsChange={setCotizaciones}
          onFieldChange={(fieldName, value, currentItem) => {
            // Auto cálculo en el modal cuando se escoge un cliente registrado
            if (fieldName === "cliente") {
              const found = clientesList.find((c) => c.nombre_empresa === value);
              if (found) {
                return {
                  ...currentItem,
                  cliente: found.nombre_empresa,
                  nit: found.nit || currentItem.nit,
                  contacto: found.contacto || currentItem.contacto,
                };
              }
            }
            // Auto cálculo en el modal cuando se elige un paquete o cantidad de muestras
            if (fieldName === "paquete") {
              // Buscar precio en paquetes o en ensayos
              const matchPaq = paquetesList.find((p) => String(value).includes(p.codigo || "___"));
              const matchEns = ensayosList.find((e) => String(value).includes(e.codigo || "___"));
              const unitVal = matchPaq
                ? Number(matchPaq.valor_paquete_cop || 0)
                : matchEns
                ? Number(matchEns.valor_ensayo_cop || 0)
                : 985000;

              const cant = Number(currentItem.cantidad_muestras || 1);
              const sub = cant * unitVal;
              const iva = Math.round(sub * 0.19);
              return {
                ...currentItem,
                subtotal_cop: sub,
                iva_cop: iva,
                total_cop: sub + iva,
              };
            }
            if (fieldName === "cantidad_muestras") {
              const cant = Number(value || 1);
              const subAct = Number(currentItem.subtotal_cop || 0);
              const prevCant = Number(currentItem.cantidad_muestras || 1);
              const unitVal = prevCant > 0 ? Math.round(subAct / prevCant) : 985000;
              const sub = cant * unitVal;
              const iva = Math.round(sub * 0.19);
              return {
                ...currentItem,
                subtotal_cop: sub,
                iva_cop: iva,
                total_cop: sub + iva,
              };
            }
          }}
          customKpis={(items) => {
            const sumTotal = items.reduce((a, b) => a + Number(b.total_cop || 0), 0);
            const aprob = items.filter((i) =>
              String(i.estado || "").toLowerCase().includes("aprobad")
            ).length;
            return [
              {
                label: "Total Cotizaciones",
                value: items.length,
                icon: "request_quote",
                colorClass: "text-primary bg-primary/10",
                subtitle: "Ofertas emitidas 2026",
              },
              {
                label: "Cotizaciones Aprobadas",
                value: aprob,
                icon: "check_circle",
                colorClass: "text-emerald-600 bg-emerald-500/10",
                subtitle: "Contratos en firme",
              },
              {
                label: "Monto Total Cotizado",
                value: `$${sumTotal.toLocaleString("es-CO")}`,
                icon: "payments",
                colorClass: "text-amber-600 bg-amber-500/10",
                subtitle: "IVA 19% incluido",
              },
              {
                label: "Tarifario Oficial EPA",
                value: `${ensayosList.length} Ensayos / ${paquetesList.length} Paquetes`,
                icon: "category",
                colorClass: "text-indigo-600 bg-indigo-500/10",
                subtitle: "Valores actualizados 7.1",
              },
            ];
          }}
          extraRowActions={(item, reload) => (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleDuplicate(item, reload)}
                className="px-2 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold flex items-center gap-1"
                title="Duplicar Cotización con consecutivo automático"
              >
                <span className="material-symbols-outlined text-[14px]">content_copy</span>
                Duplicar
              </button>
              {!String(item.estado || "").toLowerCase().includes("aprobad") && (
                <button
                  type="button"
                  onClick={() => handleAprobar(item, reload)}
                  className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1"
                  title="Aprobar Cotización"
                >
                  <span className="material-symbols-outlined text-[14px]">thumb_up</span>
                  Aprobar
                </button>
              )}
              {!String(item.estado || "").toLowerCase().includes("cerrad") && (
                <button
                  type="button"
                  onClick={() => handleCerrar(item, reload)}
                  className="px-2 py-1 rounded-lg bg-slate-500/15 hover:bg-slate-500/25 text-on-surface-variant text-[11px] font-bold flex items-center gap-1"
                  title="Cerrar Cotización"
                >
                  <span className="material-symbols-outlined text-[14px]">lock</span>
                  Cerrar
                </button>
              )}
            </div>
          )}
          columns={[
            { key: "codigo", label: "Cotización" },
            { key: "fecha", label: "Fecha" },
            { key: "cliente", label: "Cliente / Entidad" },
            { key: "proyecto", label: "Proyecto / Campaña" },
            { key: "paquete", label: "Paquete / Ensayo Cotizado" },
            { key: "cantidad_muestras", label: "Muestras" },
            { key: "total_cop", label: "Total (COP)" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código de Cotización", placeholder: "COT-2026-003", required: true },
            { name: "fecha", label: "Fecha de Emisión", type: "date", required: true },
            {
              name: "cliente",
              label: "Razón Social del Cliente",
              type: "select",
              options: clientesList.map((c) => c.nombre_empresa),
              required: true,
            },
            { name: "nit", label: "NIT / Identificación Tributaria", required: true },
            { name: "contacto", label: "Contacto del Cliente", required: true },
            { name: "proyecto", label: "Proyecto o Estudio Ambiental", required: true },
            {
              name: "paquete",
              label: "Llamar Paquete Ambiental o Ensayo Individual (Tarifario Oficial EPA)",
              type: "select",
              options: crudPaqueteOptions,
              required: true,
            },
            { name: "cantidad_muestras", label: "Cantidad de Muestras / Estaciones", type: "number", required: true },
            { name: "subtotal_cop", label: "Subtotal antes de IVA (COP)", type: "number", required: true },
            { name: "iva_cop", label: "IVA 19% (COP)", type: "number", required: true },
            { name: "total_cop", label: "Valor Total Cotizado (COP)", type: "number", required: true },
            { name: "validez_dias", label: "Validez de la Oferta (Días)", type: "number", required: true },
            {
              name: "estado",
              label: "Estado de la Cotización",
              type: "select",
              options: [
                "Borrador (Duplicada)",
                "En Revisión Cliente",
                "Aprobada por Cliente",
                "Modificada con Adenda (7.1.8)",
                "Cerrada y Ejecutada",
                "Rechazada / Vencida",
              ],
              required: true,
            },
            { name: "responsable_comercial", label: "Responsable Comercial / Técnico", required: true },
            {
              name: "revision_capacidad_iso71",
              label: "Verificación de Capacidad Técnica y Recursos (ISO/IEC 17025 Cláusula 7.1)",
              type: "textarea",
              required: true,
              fullWidth: true,
            },
          ]}
        />
      )}

      {/* PESTAÑA 2: FORMULARIO GUIADO DE REGISTRO DE COTIZACIÓN */}
      {activeTab === "registrar" && (
        <section className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm max-w-4xl mx-auto space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-outline-variant/25">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-2xl text-primary">add_business</span>
              <div>
                <h2 className="text-lg font-black text-on-surface">
                  Registrar Nueva Cotización con Revisión de Capacidad (ISO 17025 Cláusula 7.1)
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Llama en lista los paquetes ambientales o ensayos individuales con precios oficiales aprobados por la Dirección del EPA Cartagena.
                </p>
              </div>
            </div>

            <Link
              href="/paquetes-ensayos"
              className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[14px]">tune</span>
              Ajustar Tarifas
            </Link>
          </div>

          {/* SELECTOR DE MODALIDAD: PAQUETE vs ENSAYO INDIVIDUAL vs COMBO LIBRE */}
          <div className="p-4 rounded-2xl bg-surface-container/60 border border-outline-variant/30 space-y-3">
            <div className="text-xs font-bold text-on-surface-variant uppercase tracking-wider flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-primary">sell</span>
              1. Seleccionar Modalidad de Ensayos / Servicios EPA a Cotizar:
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setTipoItemCotizar("paquete");
                  if (paquetesList.length > 0) {
                    const first = paquetesList[0];
                    handleSelectPaquete(first.id);
                  }
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  tipoItemCotizar === "paquete"
                    ? "bg-primary text-white border-primary shadow-sm"
                    : "bg-surface-container-lowest text-on-surface border-outline-variant/30 hover:bg-surface-container"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg">layers</span>
                  <div className="font-black text-xs">Paquete Ambiental</div>
                </div>
                <div className={`text-[10px] mt-1 ${tipoItemCotizar === "paquete" ? "text-white/80" : "text-on-surface-variant"}`}>
                  Combos normativos (Res. 0631, 0883, 2115, etc.)
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTipoItemCotizar("ensayo_individual");
                  if (ensayosList.length > 0) {
                    const first = ensayosList[0];
                    handleSelectEnsayo(first.id);
                  }
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  tipoItemCotizar === "ensayo_individual"
                    ? "bg-primary text-white border-primary shadow-sm"
                    : "bg-surface-container-lowest text-on-surface border-outline-variant/30 hover:bg-surface-container"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg">biotech</span>
                  <div className="font-black text-xs">Ensayo Individual</div>
                </div>
                <div className={`text-[10px] mt-1 ${tipoItemCotizar === "ensayo_individual" ? "text-white/80" : "text-on-surface-variant"}`}>
                  Un solo parámetro específico (pH, DBO5, SST, etc.)
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTipoItemCotizar("combo_libre");
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  tipoItemCotizar === "combo_libre"
                    ? "bg-primary text-white border-primary shadow-sm"
                    : "bg-surface-container-lowest text-on-surface border-outline-variant/30 hover:bg-surface-container"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg">checklist</span>
                  <div className="font-black text-xs">Ensayo por Ensayo (Combo Libre)</div>
                </div>
                <div className={`text-[10px] mt-1 ${tipoItemCotizar === "combo_libre" ? "text-white/80" : "text-on-surface-variant"}`}>
                  Selecciona múltiples ensayos y suma sus valores
                </div>
              </button>
            </div>

            {/* SELECCIÓN SEGÚN MODALIDAD */}
            {tipoItemCotizar === "paquete" && (
              <div className="pt-2 space-y-2">
                <label className="block text-xs font-bold text-on-surface-variant">
                  Llamar Paquete Ambiental desde el Catálogo Oficial:
                </label>
                <select
                  value={selectedPaqueteId}
                  onChange={(e) => handleSelectPaquete(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-xs font-bold text-on-surface"
                >
                  {paquetesList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.codigo} — {p.nombre} (${Number(p.valor_paquete_cop || 0).toLocaleString("es-CO")} COP)
                    </option>
                  ))}
                </select>

                {(() => {
                  const sel = paquetesList.find((p) => p.id === selectedPaqueteId);
                  if (!sel) return null;
                  return (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-on-surface flex items-start justify-between gap-3">
                      <div>
                        <div className="font-bold text-emerald-700 dark:text-emerald-300">
                          {sel.norma_referencia} • Matriz: {sel.matriz}
                        </div>
                        <div className="text-[11px] text-on-surface-variant mt-0.5">
                          <span className="font-bold text-on-surface">Parámetros:</span> {sel.parametros}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[10px] uppercase font-bold text-on-surface-variant">Valor Oficial</div>
                        <div className="font-mono font-black text-emerald-600 text-sm">
                          ${Number(sel.valor_paquete_cop || 0).toLocaleString("es-CO")} COP
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {tipoItemCotizar === "ensayo_individual" && (
              <div className="pt-2 space-y-2">
                <label className="block text-xs font-bold text-on-surface-variant">
                  Llamar Ensayo Individual desde el Tarifario Oficial EPA:
                </label>
                <select
                  value={selectedEnsayoId}
                  onChange={(e) => handleSelectEnsayo(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-xs font-bold text-on-surface"
                >
                  {ensayosList.map((ens) => (
                    <option key={ens.id} value={ens.id}>
                      [{ens.codigo}] {ens.nombre} — {ens.metodo} (${Number(ens.valor_ensayo_cop || 0).toLocaleString("es-CO")} COP)
                    </option>
                  ))}
                </select>

                {(() => {
                  const sel = ensayosList.find((e) => e.id === selectedEnsayoId);
                  if (!sel) return null;
                  return (
                    <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs text-on-surface flex items-start justify-between gap-3">
                      <div>
                        <div className="font-bold text-blue-700 dark:text-blue-300">
                          Método: {sel.metodo} • Matriz: {sel.matriz}
                        </div>
                        <div className="text-[11px] text-on-surface-variant mt-0.5">
                          Unidad: <span className="font-mono font-bold text-on-surface">{sel.unidad}</span> • Acreditación: {sel.acreditacion || "Acreditado ONAC"}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[10px] uppercase font-bold text-on-surface-variant">Valor Oficial</div>
                        <div className="font-mono font-black text-blue-600 text-sm">
                          ${Number(sel.valor_ensayo_cop || 0).toLocaleString("es-CO")} COP
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {tipoItemCotizar === "combo_libre" && (
              <div className="pt-2 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-on-surface-variant">
                    Marcar Ensayos a Incluir en la Propuesta Comercial:
                  </label>
                  <span className="text-xs font-mono font-bold text-primary">
                    Valor acumulado por muestra: ${newCot.valor_unitario_cop.toLocaleString("es-CO")} COP
                  </span>
                </div>

                <div className="max-h-56 overflow-y-auto space-y-1.5 p-2 rounded-xl bg-surface-container-lowest border border-outline-variant/30">
                  {ensayosList.map((ens) => {
                    const isChecked = !!ensayosSeleccionadosLibres[ens.id];
                    return (
                      <label
                        key={ens.id}
                        className={`flex items-center justify-between p-2 rounded-lg cursor-pointer border text-xs transition-colors ${
                          isChecked
                            ? "bg-primary/10 border-primary/40 text-on-surface"
                            : "bg-surface-container/40 border-transparent text-on-surface-variant hover:bg-surface-container"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => handleToggleEnsayoLibre(ens.id, e.target.checked)}
                            className="rounded text-primary focus:ring-primary w-4 h-4"
                          />
                          <div>
                            <span className="font-mono font-bold text-primary mr-1">[{ens.codigo}]</span>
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
          </div>

          {/* FORMULARIO DE CLIENTE Y PROYECTO */}
          <form onSubmit={handleSaveNewCot} className="space-y-4">
            <div className="text-xs font-bold text-on-surface-variant uppercase tracking-wider flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-primary">business</span>
              2. Datos del Cliente, Proyecto y Liquidación:
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-on-surface-variant">
                    Cliente / Entidad Solicitante *
                  </label>
                  <button
                    type="button"
                    onClick={() => setManualClienteMode(!manualClienteMode)}
                    className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[13px]">
                      {manualClienteMode ? "list" : "edit"}
                    </span>
                    {manualClienteMode ? "Escoger de lista de clientes" : "Escribir otro cliente"}
                  </button>
                </div>

                {!manualClienteMode ? (
                  <select
                    required
                    value={newCot.cliente}
                    onChange={(e) => {
                      const val = e.target.value;
                      const found = clientesList.find((c) => c.nombre_empresa === val);
                      if (found) {
                        setNewCot({
                          ...newCot,
                          cliente: found.nombre_empresa,
                          nit: found.nit || newCot.nit,
                          contacto: found.contacto || newCot.contacto,
                        });
                      } else {
                        setNewCot({ ...newCot, cliente: val });
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm font-bold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
                  >
                    <option value="">-- Seleccionar cliente del directorio registrado --</option>
                    {clientesList.map((c) => (
                      <option key={c.id || c.nombre_empresa} value={c.nombre_empresa}>
                        {c.nombre_empresa} {c.nit ? `(NIT: ${c.nit})` : ""}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    placeholder="Escribir nombre o razón social del cliente..."
                    value={newCot.cliente}
                    onChange={(e) => setNewCot({ ...newCot, cliente: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                )}
                <p className="text-[10px] text-on-surface-variant mt-1">
                  Al escoger el cliente, su NIT e información de contacto se autocompletan inmediatamente.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  NIT / Identificación Tributaria *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: 800.200.969-1"
                  value={newCot.nit}
                  onChange={(e) => setNewCot({ ...newCot, nit: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Contacto Autorizado del Cliente *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Ing. Carlos Mendoza / Director de Planta"
                  value={newCot.contacto}
                  onChange={(e) => setNewCot({ ...newCot, contacto: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Nombre del Proyecto / Campaña *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Caracterización Semestral de Vertimientos Bahía..."
                  value={newCot.proyecto}
                  onChange={(e) => setNewCot({ ...newCot, proyecto: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                />
              </div>

              {/* CANTIDAD Y CÁLCULOS */}
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Número de Muestras / Puntos de Muestreo *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={newCot.cantidad_muestras}
                  onChange={(e) => {
                    const cant = Number(e.target.value || 1);
                    updateCalculos(
                      newCot.paquete,
                      newCot.item_tipo,
                      newCot.valor_unitario_cop,
                      cant
                    );
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm font-bold text-on-surface"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Valor Unitario Oficial (COP)
                </label>
                <input
                  type="text"
                  readOnly
                  value={`$${Number(newCot.valor_unitario_cop || 0).toLocaleString("es-CO")} COP`}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/40 border border-outline-variant/40 text-sm font-mono font-bold text-on-surface"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Subtotal antes de IVA (COP) *
                </label>
                <input
                  type="number"
                  required
                  value={newCot.subtotal_cop}
                  onChange={(e) => {
                    const sub = Number(e.target.value || 0);
                    const iva = Math.round(sub * 0.19);
                    setNewCot({ ...newCot, subtotal_cop: sub, iva_cop: iva, total_cop: sub + iva });
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm font-mono font-bold text-on-surface"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Total con IVA 19% (COP)
                </label>
                <input
                  type="text"
                  readOnly
                  value={`$${Number(newCot.total_cop || 0).toLocaleString("es-CO")} COP (IVA 19%: $${Number(newCot.iva_cop || 0).toLocaleString("es-CO")})`}
                  className="w-full px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-sm font-mono font-black text-emerald-700 dark:text-emerald-300"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Dictamen de Revisión de Solicitud y Capacidad (ISO/IEC 17025 Cláusula 7.1.1) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={newCot.revision_capacidad_iso71}
                  onChange={(e) =>
                    setNewCot({ ...newCot, revision_capacidad_iso71: e.target.value })
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-outline-variant/25 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleCancelNewCot}
                className="px-4 py-2 rounded-xl border border-outline-variant/40 text-xs font-bold text-on-surface-variant hover:bg-surface-container"
              >
                Cancelar / Salir
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
              >
                <span className="material-symbols-outlined text-[16px]">save</span>
                Guardar Cotización Oficial
              </button>
            </div>
          </form>
        </section>
      )}

      {/* PESTAÑA 3: MODIFICAR COTIZACIÓN (TRAZABILIDAD DE ADICIÓN / ELIMINACIÓN DE ENSAYOS) */}
      {activeTab === "modificar_trazabilidad" && (
        <section className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm max-w-4xl mx-auto space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-outline-variant/25">
            <span className="material-symbols-outlined text-2xl text-amber-600">edit_note</span>
            <div>
              <h2 className="text-lg font-black text-on-surface">
                Modificación de Cotización con Trazabilidad de Adición / Eliminación de Ensayos
              </h2>
              <p className="text-xs text-on-surface-variant">
                Cumplimiento de ISO/IEC 17025 Cláusula 7.1.8: Si un contrato es modificado después de haber comenzado el trabajo, se repite la revisión del contrato y se comunica a todo el personal afectado.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveModificacion} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Seleccionar Cotización a Modificar *
                </label>
                <select
                  value={selectedCotId}
                  onChange={(e) => setSelectedCotId(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm font-bold text-on-surface"
                >
                  {cotizaciones.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.codigo} — {c.cliente} (${Number(c.total_cop || 0).toLocaleString("es-CO")})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Tipo de Enmienda Técnica *
                </label>
                <select
                  value={modAccion}
                  onChange={(e) => setModAccion(e.target.value as any)}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm font-bold text-on-surface"
                >
                  <option value="ADICION_ENSAYOS">Adición de Parámetros / Ensayos Acreditados (+)</option>
                  <option value="ELIMINACION_ENSAYOS">Eliminación / Reducción de Parámetros (-)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Valor del Ajuste en Subtotal (COP) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={modAjusteSubtotal}
                  onChange={(e) => setModAjusteSubtotal(Number(e.target.value || 0))}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm font-mono text-on-surface"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Autorizado por (Dirección Técnica / Cliente) *
                </label>
                <input
                  type="text"
                  required
                  value={modAutorizadoPor}
                  onChange={(e) => setModAutorizadoPor(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Detalle de Ensayos Adicionados o Eliminados y Justificación (Cláusula 7.1.8) *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Ej: Se adiciona determinación de Clorofila-a y Enterococos por solicitud escrita del cliente en oficio SPRC-412..."
                  value={modDetalleEnsayos}
                  onChange={(e) => setModDetalleEnsayos(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-outline-variant/25 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleCancelModificacion}
                className="px-4 py-2 rounded-xl border border-outline-variant/40 text-xs font-bold text-on-surface-variant hover:bg-surface-container"
              >
                Cancelar / Salir
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <span className="material-symbols-outlined text-[16px]">history_edu</span>
                Aplicar Modificación y Firmar Bitácora
              </button>
            </div>
          </form>
        </section>
      )}

      {/* PESTAÑA 4: ESTADÍSTICAS COMERCIALES */}
      {activeTab === "estadisticas" && (
        <section className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm space-y-6">
          <h2 className="text-lg font-black text-on-surface">
            Tablero de Estadísticas Comerciales y Conversión de Ofertas
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-primary/10 border border-primary/20 space-y-1">
              <p className="text-xs font-bold uppercase text-primary">Volumen Total Cotizado</p>
              <p className="text-3xl font-black text-on-surface font-mono">
                ${totalCotizado.toLocaleString("es-CO")}
              </p>
              <p className="text-xs text-on-surface-variant">
                Acumulado en {cotizaciones.length} ofertas registradas
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-1">
              <p className="text-xs font-bold uppercase text-emerald-600">Tasa de Conversión Comercial</p>
              <p className="text-3xl font-black text-on-surface">{tasaConversion}%</p>
              <p className="text-xs text-on-surface-variant">
                {totalAprobadas} cotizaciones aprobadas por clientes
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 space-y-1">
              <p className="text-xs font-bold uppercase text-indigo-600">Cumplimiento Revisión 7.1</p>
              <p className="text-3xl font-black text-on-surface">100%</p>
              <p className="text-xs text-on-surface-variant">
                Todas las ofertas cuentan con validación de métodos acreditados
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

export default function CotizacionesPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-on-surface-variant flex flex-col items-center gap-2">
          <span className="material-symbols-outlined text-4xl animate-spin text-primary">progress_activity</span>
          <p className="text-xs">Cargando módulo de cotizaciones...</p>
        </div>
      }
    >
      <CotizacionesContent />
    </Suspense>
  );
}
