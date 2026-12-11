"use client";

import Link from "next/link";
import React, { useState } from "react";
import {
  AlertTriangle,
  Beaker,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Droplets,
  FlaskConical,
  Lock,
  MapPin,
  PlusCircle,
  ShieldCheck,
  TestTube2,
  Thermometer,
  Unlock,
} from "lucide-react";
import {
  type CalibratedEquipmentOption,
  computeIncubationHours,
  DILUTION_FACTOR_OPTIONS,
  estimateMicrobiologySupplies,
  getActivePeptoneWaterLots,
  type LabInventoryState,
  MAX_DILUTIONS,
  MIN_DILUTIONS,
  resolveLotsByListboxLabel,
  syncDilutionsLength,
  WATER_CONDITION_PRESETS,
} from "../data/labInventoryCatalog";
import type {
  MonitoringStationOption,
  TestItemOption,
} from "../data/limsCatalog";
import {
  clampFilteredVolumeMl,
  MAX_FILTERED_VOLUME_ML,
  MIN_FILTERED_VOLUME_ML,
} from "../microbiology/calculator";
import { MICROBIOLOGY_PROTOCOLS } from "../microbiology/protocols";
import type {
  MicrobiologyMethodId,
  QCSampleType,
  SampleMetadata,
  SodiumThiosulfateOption,
} from "../types";

interface SampleMetadataFormProps {
  analysisCreated: boolean;
  methodId: MicrobiologyMethodId;
  metadata: SampleMetadata;
  stations: MonitoringStationOption[];
  testItems: TestItemOption[];
  thermometers: CalibratedEquipmentOption[];
  incubators: CalibratedEquipmentOption[];
  vacuumPumps: CalibratedEquipmentOption[];
  inventory: LabInventoryState;
  locked: boolean;
  photoUnlocked: boolean;
  validationErrors: string[];
  onCreateAnalysis: () => void;
  onSelectStation: (stationId: string) => void;
  onSelectTestItem: (testItemId: string) => void;
  onChangeMethod: (methodId: MicrobiologyMethodId) => void;
  onChangeMetadata: (next: SampleMetadata) => void;
  onValidateAndUnlockPhoto: () => void;
}

const QC_TYPES: QCSampleType[] = [
  "Ítem de Ensayo Rutina",
  "Blanco de Campo (FRB)",
  "Blanco de Método",
  "Control Positivo (QCS)",
  "Duplicado",
];

const QUICK_VOLUMES_ML = [0.1, 1, 10, 50, 100];

export function SampleMetadataForm({
  analysisCreated,
  methodId,
  metadata,
  stations,
  testItems,
  thermometers,
  incubators,
  vacuumPumps,
  inventory,
  locked,
  photoUnlocked,
  validationErrors,
  onCreateAnalysis,
  onSelectStation,
  onSelectTestItem,
  onChangeMethod,
  onChangeMetadata,
  onValidateAndUnlockPhoto,
}: SampleMetadataFormProps) {
  const protocol = MICROBIOLOGY_PROTOCOLS[methodId];
  const availableItems = metadata.stationId
    ? testItems.filter((item) => item.stationId === metadata.stationId)
    : [];
  const hasTestItem = Boolean(metadata.testItemId);
  const analysisFieldsDisabled =
    locked || photoUnlocked || !analysisCreated || !hasTestItem;

  const [editingDilutionVol, setEditingDilutionVol] = useState<{
    index: number;
    text: string;
  } | null>(null);

  const activeThermometers = thermometers.filter((t) => t.vigente);
  const activeIncubators = incubators.filter((i) => i.vigente);
  const activeVacuumPumps = vacuumPumps.filter((p) => p.vigente);

  const labelMediaLot = "Lote Medio / Ampolla";
  const labelSterilizationLot = "Lote de Esterilización de Implementos";
  const labelFilterLot = "Lote Filtros 0,45 µm (En Uso Actual — Único)";
  const labelPadLot = "Lote de Pads Absorbentes";
  const labelWhirlpakLot = "Lote Bolsas Whirl-Pak® Esterilizadas";
  const labelPeptoneLot = "Lote Agua Peptonada";

  const activeMediaLots = resolveLotsByListboxLabel(
    labelMediaLot,
    inventory,
    methodId
  );
  const activeSterilizationBatches = resolveLotsByListboxLabel(
    labelSterilizationLot,
    inventory,
    methodId
  );
  const activeFilterLots = resolveLotsByListboxLabel(
    labelFilterLot,
    inventory,
    methodId
  );
  const activeAbsorbentPadLots = resolveLotsByListboxLabel(
    labelPadLot,
    inventory,
    methodId
  );
  const activeWhirlpakLots = resolveLotsByListboxLabel(
    labelWhirlpakLot,
    inventory,
    methodId
  );
  const activePeptoneLots = resolveLotsByListboxLabel(
    labelPeptoneLot,
    inventory,
    methodId
  );
  const activePeptoneCatalog = getActivePeptoneWaterLots(
    inventory.peptoneWaterLots
  );

  const supplies = estimateMicrobiologySupplies(methodId, metadata.dilutions);
  const selectedWaterPreset = WATER_CONDITION_PRESETS.find(
    (w) => w.id === metadata.waterCondition
  );
  const calculatedHours = computeIncubationHours(
    metadata.analysisDateTime,
    metadata.incubationEndDateTime
  );
  const hoursInRange =
    calculatedHours !== null && calculatedHours >= 22 && calculatedHours <= 26;

  const update = <K extends keyof SampleMetadata>(
    field: K,
    val: SampleMetadata[K]
  ) => {
    onChangeMetadata({ ...metadata, [field]: val });
  };

  const handleWaterConditionChange = (conditionId: string) => {
    const preset = WATER_CONDITION_PRESETS.find((w) => w.id === conditionId);
    if (!preset) {
      update("waterCondition", "");
      return;
    }
    const recommended =
      methodId === "m-coliblue24"
        ? preset.mColiBlueRecommendations
        : preset.mFcRecommendations;
    const synced = syncDilutionsLength(recommended, recommended.length);
    onChangeMetadata({
      ...metadata,
      waterCondition: conditionId,
      dilutionCount: synced.length,
      dilutions: synced,
      filteredVolumeMl: synced[0]?.volumeMl ?? metadata.filteredVolumeMl,
      dilutionFactor: synced[0]?.factor ?? 1,
    });
  };

  const handleDilutionCountChange = (rawCount: number) => {
    const nextDilutions = syncDilutionsLength(metadata.dilutions, rawCount);
    setEditingDilutionVol(null);
    onChangeMetadata({
      ...metadata,
      dilutionCount: nextDilutions.length,
      dilutions: nextDilutions,
      filteredVolumeMl: nextDilutions[0]?.volumeMl ?? metadata.filteredVolumeMl,
      dilutionFactor: nextDilutions[0]?.factor ?? 1,
    });
  };

  const handleUpdateDilutionRow = (
    idx: number,
    patch: Partial<{ factor: number; volumeMl: number }>
  ) => {
    const nextDilutions = metadata.dilutions.map((row, i) =>
      i === idx
        ? {
            ...row,
            ...patch,
            volumeMl:
              patch.volumeMl !== undefined
                ? clampFilteredVolumeMl(patch.volumeMl)
                : row.volumeMl,
          }
        : row
    );
    onChangeMetadata({
      ...metadata,
      dilutions: nextDilutions,
      filteredVolumeMl: nextDilutions[0]?.volumeMl ?? metadata.filteredVolumeMl,
      dilutionFactor: nextDilutions[0]?.factor ?? 1,
    });
  };

  const handleDateChange = (
    field: "analysisDateTime" | "incubationEndDateTime",
    val: string
  ) => {
    const nextStart =
      field === "analysisDateTime" ? val : metadata.analysisDateTime;
    const nextEnd =
      field === "incubationEndDateTime" ? val : metadata.incubationEndDateTime;
    const nextHours = computeIncubationHours(nextStart, nextEnd);
    onChangeMetadata({
      ...metadata,
      [field]: val,
      incubationHours:
        nextHours !== null && nextHours > 0
          ? nextHours
          : metadata.incubationHours,
    });
  };

  const handleSelectThermometer = (id: string) => {
    const found = activeThermometers.find((t) => t.id === id);
    onChangeMetadata({
      ...metadata,
      thermometerId: found?.id ?? "",
      thermometerCalibrationCode: found?.calibrationCode ?? "",
    });
  };

  const handleSelectIncubator = (id: string) => {
    const found = activeIncubators.find((i) => i.id === id);
    onChangeMetadata({
      ...metadata,
      incubatorId: found?.id ?? "",
      incubatorCalibrationCode: found?.calibrationCode ?? "",
    });
  };

  const handleSelectVacuumPump = (id: string) => {
    const found = activeVacuumPumps.find((p) => p.id === id);
    onChangeMetadata({
      ...metadata,
      vacuumPumpId: found?.id ?? "",
      vacuumPumpCalibrationCode: found?.calibrationCode ?? "",
    });
  };

  const handleSelectPeptoneLot = (id: string) => {
    const found = activePeptoneCatalog.find((p) => p.id === id);
    if (!found) {
      onChangeMetadata({
        ...metadata,
        peptoneWaterLotId: "",
      });
      return;
    }
    onChangeMetadata({
      ...metadata,
      peptoneWaterLotId: found.id,
      peptonePh: found.defaultPh,
      peptoneConductivityUsCm: found.defaultConductivityUsCm,
      peptoneDissolvedOxygenPct: found.defaultDissolvedOxygenPct,
      peptoneStorageTempC: found.defaultStorageTempC,
      peptonePreAnalysisTempC: found.defaultPreAnalysisTempC,
    });
  };

  return (
    <div className="space-y-4">
      {/* RECUADRO 1: Creación del Nuevo Análisis + Datos del Ítem de Ensayo */}
      <section
        data-testid="card-crear-analisis"
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold tracking-wider text-emerald-800 uppercase">
                Paso 1A • Creación Controlada del Análisis (ISO/IEC 17025)
              </p>
              <h3 className="mt-0.5 text-sm font-extrabold text-slate-900">
                {analysisCreated
                  ? "Análisis Iniciado — Código Único Asignado"
                  : "Solicitar Creación de Nuevo Análisis"}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                {analysisCreated
                  ? "El código único es ineditable. Seleccione la estación de monitoreo y luego el ítem de ensayo asociado."
                  : "Presione «Crear Análisis» para generar el código único A-MIC-DDMMYY-XXX (máx. 999/día) y habilitar la selección de estación e ítem de ensayo."}
              </p>
            </div>

            {!analysisCreated ? (
              <button
                type="button"
                disabled={locked}
                onClick={() => {
                  if (
                    !window.confirm(
                      "¿Desea confirmar la creación del nuevo análisis y asignar su código único A-MIC?"
                    )
                  ) {
                    return;
                  }
                  onCreateAnalysis();
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
              >
                <PlusCircle className="h-4 w-4" />
                Crear Análisis
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-white px-3 py-1 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Análisis Creado
              </span>
            )}
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Lock className="h-3.5 w-3.5 text-emerald-700" />
                Código Único de Análisis (Ineditable)
              </label>
              <input
                type="text"
                readOnly
                disabled={!analysisCreated}
                value={
                  analysisCreated
                    ? metadata.analysisCode
                    : "Pendiente — pulse Crear Análisis"
                }
                className="font-mono-code w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <MapPin className="h-3.5 w-3.5 text-sky-600" />
                1. Estación de Monitoreo
              </label>
              <select
                aria-label="1. Estación de Monitoreo"
                value={metadata.stationId}
                disabled={locked || photoUnlocked || !analysisCreated}
                onChange={(e) => onSelectStation(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">
                  {analysisCreated
                    ? `— Seleccione una estación de monitoreo (${stations.length} disponibles) —`
                    : "Cree primero el análisis..."}
                </option>
                {stations.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.stationUniqueCode} — {st.name}
                  </option>
                ))}
              </select>
              {stations.length === 0 && (
                <p className="mt-1 text-[11px] text-amber-700">
                  No hay estaciones registradas en Supabase.{" "}
                  <Link href="/estaciones" className="font-bold underline">
                    Crear estación
                  </Link>
                </p>
              )}
            </div>
          </div>

          {/* 2. Selector de Ítem de Ensayo asociado */}
          <div className="mt-3">
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <TestTube2 className="h-3.5 w-3.5 text-emerald-600" />
              2. Ítem de Ensayo Asociado a la Estación
            </label>
            <select
              aria-label="2. Ítem de Ensayo Asociado a la Estación"
              value={metadata.testItemId}
              disabled={locked || photoUnlocked || !analysisCreated || !metadata.stationId}
              onChange={(e) => onSelectTestItem(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">
                {!analysisCreated
                  ? "Primero cree el análisis..."
                  : !metadata.stationId
                  ? "Seleccione primero la estación de monitoreo..."
                  : `— Seleccione ítem de ensayo (${availableItems.length} asociados) —`}
              </option>
              {availableItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.testItemCode} • {item.matrixType} • {item.monitoringId} —{" "}
                  {item.description}
                </option>
              ))}
            </select>
            {metadata.stationId && availableItems.length === 0 && (
              <p className="mt-1 text-[11px] text-amber-700">
                Esta estación no tiene ítems de ensayo activos.{" "}
                <Link href="/monitoreos" className="font-bold underline">
                  Programar monitoreo / ítem de ensayo
                </Link>
              </p>
            )}
          </div>
        </div>

        {/* 3. Datos Ineditables traídos del Ítem de Ensayo seleccionado */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-700 uppercase">
              <Lock className="h-3.5 w-3.5 text-slate-500" />
              Datos del Ítem de Ensayo Seleccionado (Solo Lectura / Auto LIMS)
            </p>
            {hasTestItem && (
              <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                Vinculado: {metadata.sampleCode}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Código del Ítem de Ensayo
              </label>
              <input
                type="text"
                readOnly
                value={metadata.sampleCode || "—"}
                className="font-mono-code w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Matriz del Ítem de Ensayo
              </label>
              <input
                type="text"
                readOnly
                value={hasTestItem ? metadata.matrixType : "—"}
                className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                ID del Monitoreo
              </label>
              <input
                type="text"
                readOnly
                value={metadata.monitoringId || "—"}
                className="font-mono-code w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Estación de Monitoreo
              </label>
              <input
                type="text"
                readOnly
                value={metadata.stationName || "—"}
                className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Fecha/Hora Recolección del Ítem de Ensayo
              </label>
              <input
                type="text"
                readOnly
                value={
                  metadata.collectionDateTime
                    ? metadata.collectionDateTime.replace("T", " ")
                    : "—"
                }
                className="font-mono-code w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-medium text-slate-800"
              />
            </div>
          </div>
        </div>
      </section>

      {/* RECUADRO 2: Protocolo Microbiológico + Información del Análisis Realizado */}
      <section
        data-testid="card-protocolo-microbiologico"
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900">
            <FlaskConical className="h-4 w-4 text-emerald-600" />
            Protocolo Microbiológico (Normativa Oficial)
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(Object.keys(MICROBIOLOGY_PROTOCOLS) as MicrobiologyMethodId[]).map(
              (id) => {
                const p = MICROBIOLOGY_PROTOCOLS[id];
                const active = id === methodId;
                const protocolSealed = photoUnlocked;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={analysisFieldsDisabled || protocolSealed}
                    title={
                      protocolSealed
                        ? "Protocolo sellado tras confirmar la validación para habilitar el cargue del filtro"
                        : undefined
                    }
                    onClick={() => onChangeMethod(id)}
                    className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-500"
                        : "border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-white"
                    } disabled:cursor-not-allowed disabled:opacity-55`}
                  >
                    <div className="flex w-full items-start justify-between gap-2">
                      <div>
                        <p
                          className={`text-[11px] font-extrabold tracking-wide uppercase ${
                            active ? "text-emerald-700" : "text-sky-700"
                          }`}
                        >
                          {p.assayTitle}
                        </p>
                        <span className="mt-0.5 block text-xs font-bold text-slate-900">
                          {p.shortName}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-emerald-700 shadow-xs">
                        {p.defaultPlateDiameterMm} mm
                      </span>
                    </div>
                    <span className="mt-1 text-[11px] text-slate-600">
                      {p.standardRef} • Rango: {p.idealMinCount}–{p.idealMaxCount} UFC
                    </span>
                  </button>
                );
              }
            )}
          </div>
          <div className="mt-2 rounded-xl border border-sky-200 bg-sky-50/70 p-2.5 text-xs text-sky-900">
            <strong>Criterio de lectura:</strong> {protocol.colorRuleSummary}
          </div>
        </div>

        {/* 5. Información del Análisis Realizado (Editable post-ensayo + trazabilidad ISO 17025) */}
        <div className="space-y-4 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
              Información del Análisis Realizado (Lectura Post-Ensayo)
            </h3>
            {analysisFieldsDisabled && (
              <span className="text-[11px] font-semibold text-amber-700">
                Seleccione un ítem de ensayo para editar los datos del ensayo
              </span>
            )}
          </div>

          {/* 5A. PRIMERO: Criterio del analista + Cantidad de diluciones (2 por defecto, hasta 5) + Factores y volúmenes */}
          <div className="space-y-3 rounded-xl border border-emerald-200/80 bg-emerald-50/35 p-3.5">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Droplets className="h-3.5 w-3.5 text-sky-600" />
                  1. Criterio del Analista — Condición del Agua a Ensayar
                </label>
                <select
                  aria-label="Criterio del Analista — Condición del Agua a Ensayar"
                  value={metadata.waterCondition ?? ""}
                  disabled={analysisFieldsDisabled}
                  onChange={(e) => handleWaterConditionChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">
                    — Seleccione según turbidez / tipo de agua (obligatorio para habilitar diluciones) —
                  </option>
                  {WATER_CONDITION_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label} ({preset.examples})
                    </option>
                  ))}
                </select>
                {selectedWaterPreset && (
                  <p className="mt-1 text-[11px] text-emerald-800">
                    <strong>Guía de mesón:</strong> {selectedWaterPreset.recommendedNote}
                  </p>
                )}
              </div>

              <div className="lg:col-span-4">
                <label className="mb-1 flex flex-wrap items-center justify-between gap-1 text-xs font-semibold text-slate-700">
                  <span>Cantidad de Diluciones</span>
                  <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                    Predet. 2 · máx. 5
                  </span>
                </label>
                <input
                  aria-label="Cantidad de Diluciones"
                  type="number"
                  min={MIN_DILUTIONS}
                  max={MAX_DILUTIONS}
                  step={1}
                  value={metadata.dilutionCount}
                  disabled={analysisFieldsDisabled || !metadata.waterCondition}
                  onChange={(e) => handleDilutionCountChange(Number(e.target.value))}
                  className="font-mono-code w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                />
              </div>
            </div>

            {/* Filas dinámicas por dilución (factor Directa -> 10^-4 + volumen 0.1-100 mL) */}
            <div className="space-y-2">
              <p className="text-[11px] font-bold tracking-wide text-slate-700 uppercase">
                Detalle por Dilución Seleccionada ({metadata.dilutions.length} dilución
                {metadata.dilutions.length > 1 ? "es" : ""})
              </p>

              {metadata.dilutions.map((dil, idx) => {
                const volValue =
                  editingDilutionVol && editingDilutionVol.index === idx
                    ? editingDilutionVol.text
                    : String(dil.volumeMl);
                return (
                  <div
                    key={dil.index}
                    data-testid={`dilution-row-${idx + 1}`}
                    className="grid grid-cols-1 items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 lg:grid-cols-12"
                  >
                    <div className="lg:col-span-2">
                      <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800">
                        Dilución {idx + 1}
                        {idx === 0 ? " (Principal)" : ""}
                      </span>
                    </div>

                    <div className="lg:col-span-4">
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Factor de Dilución (Directa hasta 10⁻⁴)
                      </label>
                      <select
                        aria-label={`Factor de Dilución ${idx + 1}`}
                        value={dil.factor}
                        disabled={analysisFieldsDisabled || !metadata.waterCondition}
                        onChange={(e) =>
                          handleUpdateDilutionRow(idx, {
                            factor: Number(e.target.value),
                          })
                        }
                        className="font-mono-code w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                      >
                        {DILUTION_FACTOR_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="lg:col-span-6">
                      <label className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                        <span>Volumen Filtrado (mL reales)</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          0.1 – 100 mL
                        </span>
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          aria-label={
                            idx === 0
                              ? "Volumen de Ítem de Ensayo Filtrado (mL reales)"
                              : `Volumen Filtrado Dilución ${idx + 1} (mL reales)`
                          }
                          type="number"
                          min={MIN_FILTERED_VOLUME_ML}
                          max={MAX_FILTERED_VOLUME_ML}
                          step={0.1}
                          inputMode="decimal"
                          value={volValue}
                          disabled={analysisFieldsDisabled || !metadata.waterCondition}
                          onKeyDown={(e) => {
                            if (
                              e.key === "-" ||
                              e.key === "+" ||
                              e.key === "e" ||
                              e.key === "E"
                            ) {
                              e.preventDefault();
                            } else if (e.key === "Enter") {
                              e.currentTarget.blur();
                            }
                          }}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === "" || raw === "0" || raw === "0.") {
                              setEditingDilutionVol({ index: idx, text: raw });
                              return;
                            }
                            const parsed = Number(raw);
                            if (!Number.isFinite(parsed)) return;
                            const clamped = clampFilteredVolumeMl(parsed);
                            setEditingDilutionVol({
                              index: idx,
                              text:
                                raw.endsWith(".") && parsed <= MAX_FILTERED_VOLUME_ML
                                  ? raw
                                  : String(clamped),
                            });
                            handleUpdateDilutionRow(idx, { volumeMl: clamped });
                          }}
                          onBlur={() => {
                            if (!editingDilutionVol || editingDilutionVol.index !== idx) {
                              return;
                            }
                            const parsed = Number(editingDilutionVol.text);
                            const committed = clampFilteredVolumeMl(
                              editingDilutionVol.text.trim() !== "" &&
                                Number.isFinite(parsed)
                                ? parsed
                                : MIN_FILTERED_VOLUME_ML
                            );
                            handleUpdateDilutionRow(idx, { volumeMl: committed });
                            setEditingDilutionVol(null);
                          }}
                          className="font-mono-code w-20 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                        />
                        <div className="flex flex-wrap gap-1">
                          {QUICK_VOLUMES_ML.map((vol) => (
                            <button
                              key={vol}
                              type="button"
                              disabled={analysisFieldsDisabled || !metadata.waterCondition}
                              onClick={() => {
                                setEditingDilutionVol(null);
                                handleUpdateDilutionRow(idx, { volumeMl: vol });
                              }}
                              className={`rounded-lg border px-1.5 py-1 text-[10px] font-semibold transition ${
                                dil.volumeMl === vol
                                  ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                              } disabled:cursor-not-allowed disabled:opacity-50`}
                            >
                              {vol} mL
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 5B. Estimación de insumos ineditables + Blanco obligatorio */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-700 uppercase">
                <Lock className="h-3.5 w-3.5 text-slate-500" />
                Estimación Automática de Insumos del Ensayo + Blanco (Ineditable)
              </p>
              <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[10px] font-bold text-sky-800">
                {supplies.dilutionCount} dil. + {supplies.mandatoryBlanks} blanco ={" "}
                {supplies.membraneFilters47mm} placas/filtros
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  {supplies.mediaLabel}
                </label>
                <input
                  type="text"
                  readOnly
                  aria-label="Insumo ampollas de medio"
                  value={`${supplies.mediaAmpoules} amp.`}
                  className="font-mono-code w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-2.5 py-2 text-xs font-bold text-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Filtros 0,45 µm (47 mm)
                </label>
                <input
                  type="text"
                  readOnly
                  aria-label="Insumo filtros 47 mm"
                  value={`${supplies.membraneFilters47mm} und.`}
                  className="font-mono-code w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-2.5 py-2 text-xs font-bold text-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Cajas Petri (47 mm)
                </label>
                <input
                  type="text"
                  readOnly
                  aria-label="Insumo cajas petri 47 mm"
                  value={`${supplies.petriDishes47mm} und.`}
                  className="font-mono-code w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-2.5 py-2 text-xs font-bold text-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Almohadillas / Pads
                </label>
                <input
                  type="text"
                  readOnly
                  aria-label="Insumo pads absorbentes"
                  value={`${supplies.absorbentPads} und.`}
                  className="font-mono-code w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-2.5 py-2 text-xs font-bold text-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Tubos Dilución (≥ 10 mL)
                </label>
                <input
                  type="text"
                  readOnly
                  aria-label="Insumo tubos de dilución"
                  value={supplies.dilutionTubesLabel}
                  className="font-mono-code w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-2.5 py-2 text-xs font-bold text-slate-800"
                />
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <label className="flex cursor-not-allowed items-start gap-2.5 text-xs text-amber-950 select-none">
                <input
                  data-testid="chk-blanco-obligatorio"
                  type="checkbox"
                  checked={true}
                  readOnly
                  disabled
                  aria-readonly="true"
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-not-allowed accent-emerald-600 opacity-90"
                />
                <span>
                  <strong className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-amber-950">
                    <span>
                      Blanco de Esterilidad Obligatorio (Exigido por el Sistema)
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-white px-2 py-0.5 text-[10px] font-bold text-amber-900">
                      <Lock className="h-2.5 w-2.5" />
                      Exigido · Fijo
                    </span>
                  </strong>
                  <span className="mt-0.5 block text-[11px] text-amber-900">
                    Se exige la corrida del blanco de esterilidad (1 filtro + 1 ampolla + 1 caja + 1 pad).{" "}
                    <strong>Criterio recomendado:</strong> 1 blanco por cada{" "}
                    <strong>1 a 10 ítems de ensayo filtrados</strong> o de{" "}
                    <strong>2 a 20 diluciones filtradas</strong>.
                  </span>
                </span>
              </label>
            </div>
          </div>

          {/* 5C. Fechas/Horas Inicio y Final de Incubación + Temperaturas */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                <CalendarClock className="h-3.5 w-3.5 text-emerald-600" />
                Fecha/Hora Inicio Análisis / Incubación
              </label>
              <input
                aria-label="Fecha/Hora Inicio Análisis / Incubación"
                type="datetime-local"
                value={metadata.analysisDateTime}
                disabled={analysisFieldsDisabled}
                onChange={(e) =>
                  handleDateChange("analysisDateTime", e.target.value)
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                <CalendarClock className="h-3.5 w-3.5 text-sky-600" />
                Fecha/Hora Final Incubación / Lectura
              </label>
              <input
                aria-label="Fecha/Hora Final Incubación / Lectura"
                type="datetime-local"
                value={metadata.incubationEndDateTime}
                disabled={analysisFieldsDisabled}
                onChange={(e) =>
                  handleDateChange("incubationEndDateTime", e.target.value)
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center justify-between gap-1 text-xs font-semibold text-slate-700">
                <span>Tiempo de Incubación Cubierto (h)</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    calculatedHours === null
                      ? "bg-slate-100 text-slate-600"
                      : hoursInRange
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {calculatedHours === null
                    ? "Pendiente"
                    : hoursInRange
                    ? "OK (24 ± 2 h)"
                    : "Fuera 22–26 h"}
                </span>
              </label>
              <input
                type="text"
                readOnly
                value={
                  calculatedHours !== null ? `${calculatedHours} h` : "—"
                }
                className="font-mono-code w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                <Lock className="h-3.5 w-3.5 text-slate-500" />
                Temp. de Llegada / Custodia Ítem (°C)
              </label>
              <input
                type="text"
                readOnly
                value={hasTestItem ? `${metadata.transitTempC} °C` : "—"}
                className="font-mono-code w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                <Thermometer className="h-3.5 w-3.5 text-sky-600" />
                Temp. de Inicio del Ítem de Ensayo Previa a la Filtración (°C)
              </label>
              <input
                aria-label="Temp. de Inicio del Ítem de Ensayo Previa a la Filtración (°C)"
                type="number"
                step="0.1"
                placeholder="Ej. 6.5"
                value={metadata.preFiltrationTempC ?? ""}
                disabled={analysisFieldsDisabled}
                onChange={(e) =>
                  update(
                    "preFiltrationTempC",
                    e.target.value === "" ? null : Number(e.target.value)
                  )
                }
                className="font-mono-code w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                <Beaker className="h-3.5 w-3.5 text-sky-600" />
                Temp. Incubación (°C)
              </label>
              <input
                aria-label="Temp. Incubación (°C)"
                type="number"
                step="0.1"
                value={metadata.incubationTempC}
                disabled={analysisFieldsDisabled}
                onChange={(e) =>
                  update("incubationTempC", Number(e.target.value))
                }
                className="font-mono-code w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              />
            </div>
          </div>

          {/* 5D. Equipos Utilizados (Listboxes + Código de Calibración Vigente automático) */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-700 uppercase">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Equipos Utilizados y Códigos de Calibración Vigentes
            </p>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Termómetro Utilizado (Custodia / Pre-Filtración)
                </label>
                <select
                  aria-label="Termómetro Utilizado"
                  value={metadata.thermometerId}
                  disabled={analysisFieldsDisabled}
                  onChange={(e) => handleSelectThermometer(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">— Seleccione termómetro vigente —</option>
                  {activeThermometers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.modelOrSerial})
                    </option>
                  ))}
                  {metadata.thermometerId &&
                    !activeThermometers.some(
                      (t) => t.id === metadata.thermometerId
                    ) && (
                      <option value={metadata.thermometerId} disabled>
                        {metadata.thermometerId} ({metadata.thermometerCalibrationCode})
                      </option>
                    )}
                </select>
                {activeThermometers.length === 0 && (
                  <p className="mt-1 text-[11px] text-amber-700">
                    Sin termómetros calibrados activos.{" "}
                    <Link href="/calibracion" className="font-bold underline">
                      Registrar en Calibración
                    </Link>
                  </p>
                )}
              </div>
              <div className="lg:col-span-5">
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Lock className="h-3 w-3 text-emerald-700" />
                  Cód. Calibración Vigente (Instrumento — Termómetro)
                </label>
                <input
                  type="text"
                  readOnly
                  value={
                    metadata.thermometerCalibrationCode ||
                    "Seleccione termómetro..."
                  }
                  className="font-mono-code w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800"
                />
              </div>

              <div className="lg:col-span-7">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Horno / Incubadora Utilizada
                </label>
                <select
                  aria-label="Horno / Incubadora Utilizada"
                  value={metadata.incubatorId}
                  disabled={analysisFieldsDisabled}
                  onChange={(e) => handleSelectIncubator(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">— Seleccione horno / incubadora vigente —</option>
                  {activeIncubators.map((inc) => (
                    <option key={inc.id} value={inc.id}>
                      {inc.name} ({inc.modelOrSerial})
                    </option>
                  ))}
                  {metadata.incubatorId &&
                    !activeIncubators.some(
                      (i) => i.id === metadata.incubatorId
                    ) && (
                      <option value={metadata.incubatorId} disabled>
                        {metadata.incubatorId} ({metadata.incubatorCalibrationCode})
                      </option>
                    )}
                </select>
                {activeIncubators.length === 0 && (
                  <p className="mt-1 text-[11px] text-amber-700">
                    Sin hornos/incubadoras vigentes.{" "}
                    <Link href="/calibracion" className="font-bold underline">
                      Registrar en Calibración
                    </Link>
                  </p>
                )}
              </div>
              <div className="lg:col-span-5">
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Lock className="h-3 w-3 text-emerald-700" />
                  Cód. Calibración Vigente (Equipo — Horno/Incubadora)
                </label>
                <input
                  type="text"
                  readOnly
                  value={
                    metadata.incubatorCalibrationCode ||
                    "Seleccione horno / incubadora..."
                  }
                  className="font-mono-code w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800"
                />
              </div>

              <div className="lg:col-span-7">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Bomba de Vacío Utilizada
                </label>
                <select
                  aria-label="Bomba de Vacío Utilizada"
                  value={metadata.vacuumPumpId}
                  disabled={analysisFieldsDisabled}
                  onChange={(e) => handleSelectVacuumPump(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">— Seleccione bomba de vacío vigente —</option>
                  {activeVacuumPumps.map((pump) => (
                    <option key={pump.id} value={pump.id}>
                      {pump.name} ({pump.modelOrSerial})
                    </option>
                  ))}
                  {metadata.vacuumPumpId &&
                    !activeVacuumPumps.some(
                      (p) => p.id === metadata.vacuumPumpId
                    ) && (
                      <option value={metadata.vacuumPumpId} disabled>
                        {metadata.vacuumPumpId} ({metadata.vacuumPumpCalibrationCode})
                      </option>
                    )}
                </select>
                {activeVacuumPumps.length === 0 && (
                  <p className="mt-1 text-[11px] text-amber-700">
                    Sin bombas de vacío vigentes.{" "}
                    <Link href="/calibracion" className="font-bold underline">
                      Registrar en Calibración
                    </Link>
                  </p>
                )}
              </div>
              <div className="lg:col-span-5">
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Lock className="h-3 w-3 text-emerald-700" />
                  Cód. Calibración Vigente (Equipo — Bomba de Vacío)
                </label>
                <input
                  type="text"
                  readOnly
                  value={
                    metadata.vacuumPumpCalibrationCode ||
                    "Seleccione bomba de vacío..."
                  }
                  className="font-mono-code w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800"
                />
              </div>
            </div>
          </div>

          {/* 5E. Lotes en Uso Actual + Esterilización + Whirl-Pak + Tiosulfato + QC */}
          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Lote Medio / Ampolla
              </label>
              <select
                aria-label="Lote Medio / Ampolla"
                value={metadata.mediaLot}
                disabled={analysisFieldsDisabled}
                onChange={(e) => update("mediaLot", e.target.value)}
                className="font-mono-code w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">— Seleccione lote —</option>
                {activeMediaLots.map((lot) => (
                  <option key={lot.id} value={lot.id}>
                    {lot.code}
                  </option>
                ))}
                {metadata.mediaLot &&
                  !activeMediaLots.some((l) => l.id === metadata.mediaLot) && (
                    <option value={metadata.mediaLot} disabled>
                      {metadata.mediaLot}
                    </option>
                  )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Lote de Esterilización de Implementos
              </label>
              <select
                aria-label="Lote de Esterilización de Implementos"
                value={metadata.sterilizationBatchId}
                disabled={analysisFieldsDisabled}
                onChange={(e) => update("sterilizationBatchId", e.target.value)}
                className="font-mono-code w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">— Seleccione lote —</option>
                {activeSterilizationBatches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code}
                  </option>
                ))}
                {metadata.sterilizationBatchId &&
                  !activeSterilizationBatches.some(
                    (b) => b.id === metadata.sterilizationBatchId
                  ) && (
                    <option value={metadata.sterilizationBatchId} disabled>
                      {metadata.sterilizationBatchId}
                    </option>
                  )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Lote Filtros 0,45 µm (En Uso Actual — Único)
              </label>
              <select
                aria-label="Lote Actualizado de Filtros"
                value={metadata.filterLotId}
                disabled={analysisFieldsDisabled}
                onChange={(e) => update("filterLotId", e.target.value)}
                className="font-mono-code w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">— Seleccione lote —</option>
                {activeFilterLots.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.code}
                  </option>
                ))}
                {metadata.filterLotId &&
                  !activeFilterLots.some((f) => f.id === metadata.filterLotId) && (
                    <option value={metadata.filterLotId} disabled>
                      {metadata.filterLotId}
                    </option>
                  )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Lote de Pads Absorbentes
              </label>
              <select
                aria-label="Lote de Pads Absorbentes"
                value={metadata.absorbentPadLotId}
                disabled={analysisFieldsDisabled}
                onChange={(e) => update("absorbentPadLotId", e.target.value)}
                className="font-mono-code w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">— Seleccione lote —</option>
                {activeAbsorbentPadLots.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code}
                  </option>
                ))}
                {metadata.absorbentPadLotId &&
                  !activeAbsorbentPadLots.some(
                    (p) => p.id === metadata.absorbentPadLotId
                  ) && (
                    <option value={metadata.absorbentPadLotId} disabled>
                      {metadata.absorbentPadLotId}
                    </option>
                  )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Lote Bolsas Whirl-Pak® Esterilizadas
              </label>
              <select
                aria-label="Lote Bolsas Whirl-Pak Esterilizadas"
                value={metadata.whirlpakLotId}
                disabled={analysisFieldsDisabled}
                onChange={(e) => update("whirlpakLotId", e.target.value)}
                className="font-mono-code w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">— Seleccione lote —</option>
                {activeWhirlpakLots.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code}
                  </option>
                ))}
                {metadata.whirlpakLotId &&
                  !activeWhirlpakLots.some((w) => w.id === metadata.whirlpakLotId) && (
                    <option value={metadata.whirlpakLotId} disabled>
                      {metadata.whirlpakLotId}
                    </option>
                  )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                ¿Tiosulfato de Sodio en Bolsa de Muestreo?
              </label>
              <select
                aria-label="Uso de Tiosulfato de Sodio en Bolsa"
                value={metadata.sodiumThiosulfateUsed}
                disabled={analysisFieldsDisabled}
                onChange={(e) =>
                  update(
                    "sodiumThiosulfateUsed",
                    e.target.value as SodiumThiosulfateOption
                  )
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">— Seleccione Sí / No —</option>
                <option value="si">Sí — Bolsa con Tiosulfato de Sodio</option>
                <option value="no">No — Bolsa estéril sin Tiosulfato</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tipo de Control (QC)
              </label>
              <select
                aria-label="Tipo de Control (QC)"
                value={metadata.qcType}
                disabled={analysisFieldsDisabled}
                onChange={(e) => update("qcType", e.target.value as QCSampleType)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                {QC_TYPES.map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 5F. Agua de Dilución Peptonada — Condiciones Previas al Análisis */}
          <div
            data-testid="card-agua-peptonada"
            className="space-y-3 rounded-xl border border-sky-200/80 bg-sky-50/40 p-3.5"
          >
            <p className="text-[11px] font-bold tracking-wider text-sky-900 uppercase">
              Lote de Agua de Dilución Peptonada — Condiciones Previas al Análisis
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Lote Agua Peptonada
                </label>
                <select
                  aria-label="Lote Agua de Dilución Peptonada"
                  value={metadata.peptoneWaterLotId}
                  disabled={analysisFieldsDisabled}
                  onChange={(e) => handleSelectPeptoneLot(e.target.value)}
                  className="font-mono-code w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">— Seleccione lote —</option>
                  {activePeptoneLots.map((lot) => (
                    <option key={lot.id} value={lot.id}>
                      {lot.code}
                    </option>
                  ))}
                  {metadata.peptoneWaterLotId &&
                    !activePeptoneLots.some(
                      (p) => p.id === metadata.peptoneWaterLotId
                    ) && (
                      <option value={metadata.peptoneWaterLotId} disabled>
                        {metadata.peptoneWaterLotId}
                      </option>
                    )}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Temp. de Almacenamiento en Refrigerador de Soluciones (°C)
                </label>
                <input
                  aria-label="Temperatura de Almacenamiento en Refrigerador de Soluciones (°C)"
                  type="number"
                  step="0.1"
                  placeholder="Ej. 4.0"
                  value={metadata.peptoneStorageTempC ?? ""}
                  disabled={analysisFieldsDisabled}
                  onChange={(e) =>
                    update(
                      "peptoneStorageTempC",
                      e.target.value === "" ? null : Number(e.target.value)
                    )
                  }
                  className="font-mono-code w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  pH Previo
                </label>
                <input
                  aria-label="pH Previo Agua Peptonada"
                  type="number"
                  step="0.01"
                  min={0}
                  max={14}
                  placeholder="Ej. 7.0"
                  value={metadata.peptonePh ?? ""}
                  disabled={analysisFieldsDisabled}
                  onChange={(e) =>
                    update(
                      "peptonePh",
                      e.target.value === "" ? null : Number(e.target.value)
                    )
                  }
                  className="font-mono-code w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Conductividad Previa (µS/cm)
                </label>
                <input
                  aria-label="Conductividad Previa Agua Peptonada"
                  type="number"
                  step="0.1"
                  min={0}
                  placeholder="Ej. 38.5"
                  value={metadata.peptoneConductivityUsCm ?? ""}
                  disabled={analysisFieldsDisabled}
                  onChange={(e) =>
                    update(
                      "peptoneConductivityUsCm",
                      e.target.value === "" ? null : Number(e.target.value)
                    )
                  }
                  className="font-mono-code w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  %OD Previo
                </label>
                <input
                  aria-label="%OD Previo Agua Peptonada"
                  type="number"
                  step="0.1"
                  min={0}
                  max={200}
                  placeholder="Ej. 92.4"
                  value={metadata.peptoneDissolvedOxygenPct ?? ""}
                  disabled={analysisFieldsDisabled}
                  onChange={(e) =>
                    update(
                      "peptoneDissolvedOxygenPct",
                      e.target.value === "" ? null : Number(e.target.value)
                    )
                  }
                  className="font-mono-code w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Temp. Previa al Análisis (°C)
                </label>
                <input
                  aria-label="Temperatura Previa al Análisis Agua Peptonada (°C)"
                  type="number"
                  step="0.1"
                  placeholder="Ej. 20.5"
                  value={metadata.peptonePreAnalysisTempC ?? ""}
                  disabled={analysisFieldsDisabled}
                  onChange={(e) =>
                    update(
                      "peptonePreAnalysisTempC",
                      e.target.value === "" ? null : Number(e.target.value)
                    )
                  }
                  className="font-mono-code w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                />
              </div>
            </div>
          </div>

          {/* 5G. Validación final antes de habilitar Anexar Fotografía de Filtro */}
          <div className="space-y-3 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600">
                Verifique que no falte ningún dato de diluciones, blanco, fechas de incubación, equipos calibrados ni lotes en uso antes de cargar la fotografía del filtro.
              </div>
              <button
                data-testid="btn-validar-habilitar-foto"
                type="button"
                disabled={locked || photoUnlocked}
                onClick={onValidateAndUnlockPhoto}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {photoUnlocked ? (
                  <>
                    <Unlock className="h-4 w-4" />
                    Datos Validados — Fotografía de Filtro Habilitada
                  </>
                ) : (
                  <>
                    <ClipboardCheck className="h-4 w-4" />
                    Validar Datos y Habilitar Fotografía del Filtro
                  </>
                )}
              </button>
            </div>

            {validationErrors.length > 0 && (
              <div
                data-testid="validation-errors-box"
                role="alert"
                className="rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900 shadow-sm"
              >
                <p className="flex items-center gap-1.5 font-bold text-rose-800">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Faltan {validationErrors.length} campo(s) o verificación(es) obligatoria(s) para habilitar la fotografía del filtro:
                </p>
                <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-[11px] text-rose-800">
                  {validationErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {photoUnlocked && validationErrors.length === 0 && (
              <div
                data-testid="validation-success-box"
                className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                Todos los parámetros, equipos calibrados y lotes están validados. Ya puedes anexar la fotografía del filtro en el recuadro inferior.
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
