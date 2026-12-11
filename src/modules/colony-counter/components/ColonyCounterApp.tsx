"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  BookOpenCheck,
  Camera,
  CheckCircle2,
  FileText,
  History,
  Lock,
  Microscope,
  Plus,
  Save,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from "lucide-react";
import type {
  AnalysisRecord,
  AuditEvent,
  CircularROI,
  ColonyCategory,
  ColonyMarker,
  DetectionParams,
  ExclusionZone,
  ImageEnhancementConfig,
  MicrobiologyMethodId,
  SampleMetadata,
} from "../types";
import {
  addHoursToLocalInput,
  computeIncubationHours,
  type LabInventoryState,
  validatePrePhotoAnalysis,
} from "../data/labInventoryCatalog";
import type {
  MicrobiologyCatalogBundle,
  MicrobiologyUserContext,
} from "../data/supabaseCatalogs";
import {
  calculateColonyMetrics,
} from "../microbiology/calculator";
import {
  DEFAULT_ENHANCEMENTS,
  MICROBIOLOGY_PROTOCOLS,
} from "../microbiology/protocols";
import { supabaseColonyStorage } from "../storage/supabaseStore";
import {
  approveMicrobiologyAnalysisAction,
  consumeMicrobiologyInventoryAction,
  getMicrobiologyBootstrapData,
} from "@/app/(dashboard)/microbiologia/actions";
import {
  computeIntegrityHash,
  createId,
  generateAnalysisCode,
  getAnalysisDateSegment,
  getNextDailyAnalysisSeq,
} from "../utils/codesAndCrypto";
import {
  areAllFiltersEditedSaved,
  areAllFiltersHumanConfirmed,
  createInitialFilterSlots,
  formatDilutionBadge,
  getNormalizedFilterSlots,
  isFilterUnlockedForEditor,
  switchRecordFilterSlot,
  syncCurrentRecordToActiveSlot,
} from "../utils/filterSlots";
import {
  autoDetectCircularROI,
  defaultColonyDetector,
} from "../vision/colonyDetector";
import {
  loadImageElement,
  renderEnhancedDataUrl,
} from "../vision/imageEnhancer";
import { CameraCaptureModal } from "./CameraCaptureModal";
import { ChartsDashboard } from "./ChartsDashboard";
import { CountingControlsPanel } from "./CountingControlsPanel";
import { HistoryPanel } from "./HistoryPanel";
import { ImageEditorPanel } from "./ImageEditorPanel";
import { InteractiveColonyCanvas } from "./InteractiveColonyCanvas";
import { MicrobiologyGuideModal } from "./MicrobiologyGuideModal";
import { BenchGuidePanel } from "./BenchGuidePanel";
import { ReportView } from "./ReportView";
import { SampleMetadataForm } from "./SampleMetadataForm";

type MainTab = "analyze" | "bench-guide" | "history" | "report";
type AnalyzeStep = "upload" | "editor" | "counting";

const DEFAULT_DILUTIONS = [
  { index: 1, factor: 1, volumeMl: 100 },
  { index: 2, factor: 1, volumeMl: 10 },
];

function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function buildDefaultMetadata(
  methodId: MicrobiologyMethodId,
  deterministic = false,
  seq = 1,
  user?: MicrobiologyUserContext
): SampleMetadata {
  const proto = MICROBIOLOGY_PROTOCOLS[methodId];
  if (deterministic) {
    return {
      analysisCode: "Pendiente de creación",
      stationId: "",
      testItemId: "",
      sampleCode: "",
      monitoringId: "",
      monitoringUniqueCode: "",
      stationName: "",
      matrixType: "Agua Superficial Ambiental",
      collectionDateTime: "",
      analysisDateTime: "",
      incubationEndDateTime: "",
      transitTempC: 4.0,
      preFiltrationTempC: null,
      incubationTempC: proto.incubationTempC,
      incubationHours: proto.incubationHours,
      waterCondition: "",
      filteredVolumeMl: 100,
      dilutionCount: 2,
      dilutionFactor: 1,
      dilutions: DEFAULT_DILUTIONS.map((d) => ({ ...d })),
      blankConfirmed: true,
      thermometerId: "",
      thermometerCalibrationCode: "",
      incubatorId: "",
      incubatorCalibrationCode: "",
      vacuumPumpId: "",
      vacuumPumpCalibrationCode: "",
      plateDiameterMm: proto.defaultPlateDiameterMm,
      mediaLot: "",
      sterilizationBatchId: "",
      filterLotId: "",
      absorbentPadLotId: "",
      peptoneWaterLotId: "",
      peptonePh: null,
      peptoneConductivityUsCm: null,
      peptoneDissolvedOxygenPct: null,
      peptoneStorageTempC: null,
      peptonePreAnalysisTempC: null,
      whirlpakLotId: "",
      sodiumThiosulfateUsed: "",
      qcType: "Ítem de Ensayo Rutina",
      analystName: user?.fullName || "Usuario Control-Lab (Sesión Activa)",
      reviewerName: "Coordinación Técnica Control-Lab",
      notes: "",
      confluentGrowth: false,
    };
  }

  const now = new Date();
  const toLocalInput = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}`;
  };
  const startIso = toLocalInput(now);
  const endIso = addHoursToLocalInput(startIso, proto.incubationHours);

  return {
    analysisCode: generateAnalysisCode(now, seq),
    stationId: "",
    testItemId: "",
    sampleCode: "",
    monitoringId: "",
    monitoringUniqueCode: "",
    stationName: "",
    matrixType: "Agua Superficial Ambiental",
    collectionDateTime: "",
    analysisDateTime: startIso,
    incubationEndDateTime: endIso,
    transitTempC: 4.0,
    preFiltrationTempC: null,
    incubationTempC: proto.incubationTempC,
    incubationHours: proto.incubationHours,
    waterCondition: "",
    filteredVolumeMl: 100,
    dilutionCount: 2,
    dilutionFactor: 1,
    dilutions: DEFAULT_DILUTIONS.map((d) => ({ ...d })),
    blankConfirmed: true,
    thermometerId: "",
    thermometerCalibrationCode: "",
    incubatorId: "",
    incubatorCalibrationCode: "",
    vacuumPumpId: "",
    vacuumPumpCalibrationCode: "",
    plateDiameterMm: proto.defaultPlateDiameterMm,
    mediaLot: "",
    sterilizationBatchId: "",
    filterLotId: "",
    absorbentPadLotId: "",
    peptoneWaterLotId: "",
    peptonePh: null,
    peptoneConductivityUsCm: null,
    peptoneDissolvedOxygenPct: null,
    peptoneStorageTempC: null,
    peptonePreAnalysisTempC: null,
    whirlpakLotId: "",
    sodiumThiosulfateUsed: "",
    qcType: "Ítem de Ensayo Rutina",
    analystName: user?.fullName || "Usuario Control-Lab (Sesión Activa)",
    reviewerName: "Coordinación Técnica Control-Lab",
    notes: "",
    confluentGrowth: false,
  };
}

function createEmptyDraft(
  methodId: MicrobiologyMethodId = "m-coliblue24",
  deterministic = false,
  seq = 1,
  analysisCreated = false,
  user?: MicrobiologyUserContext
): AnalysisRecord {
  const proto = MICROBIOLOGY_PROTOCOLS[methodId];
  const metadata = buildDefaultMetadata(methodId, deterministic, seq, user);
  if (!analysisCreated) {
    metadata.analysisCode = "Pendiente de creación";
  }
  const roi: CircularROI = {
    cx: 0.5,
    cy: 0.5,
    radius: 0.41,
    rimExclusionPct: 0,
    plateDiameterMm: proto.defaultPlateDiameterMm,
  };
  const nowIso = deterministic
    ? "2026-01-01T00:00:00.000Z"
    : new Date().toISOString();
  const calculation = calculateColonyMetrics(methodId, [], metadata, roi, [], null);

  return {
    id: deterministic ? "ana-ssr-init" : generateUuid(),
    analysisCreated,
    methodId,
    status: "draft",
    originalImageDataUrl: "",
    enhancedImageDataUrl: "",
    thumbnailDataUrl: "",
    imageWidth: 0,
    imageHeight: 0,
    roi,
    exclusionZones: [],
    enhancements: { ...DEFAULT_ENHANCEMENTS },
    detectionParams: { ...proto.defaultDetectionParams },
    markers: [],
    autoSnapshot: null,
    metadata,
    calculation,
    auditTrail: [
      {
        id: deterministic ? "aud-ssr-init" : createId("aud"),
        timestampIso: nowIso,
        actor: metadata.analystName,
        action: "CREATED",
        details: analysisCreated
          ? `Análisis ${metadata.analysisCode} creado bajo protocolo ${proto.shortName}.`
          : "Borrador en espera de solicitud de creación de análisis.",
      },
    ],
    integrityHash: "pendiente",
    createdAt: nowIso,
    updatedAt: nowIso,
    approvedAt: null,
  };
}

async function detectCircularRoiFromDataUrl(
  dataUrl: string,
  plateDiameterMm: number,
  maxS = 560
): Promise<CircularROI> {
  const img = await loadImageElement(dataUrl);
  const canvas = document.createElement("canvas");
  const sc = Math.min(1, maxS / Math.max(img.naturalWidth, img.naturalHeight));
  canvas.width = Math.max(32, Math.round(img.naturalWidth * sc));
  canvas.height = Math.max(32, Math.round(img.naturalHeight * sc));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return {
      cx: 0.5,
      cy: 0.5,
      radius: 0.41,
      rimExclusionPct: 0,
      plateDiameterMm,
    };
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const idata = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return autoDetectCircularROI(
    idata.data,
    canvas.width,
    canvas.height,
    plateDiameterMm
  );
}

export function ColonyCounterApp({
  initialCatalogs,
}: {
  initialCatalogs: MicrobiologyCatalogBundle;
}) {
  const [activeTab, setActiveTab] = useState<MainTab>("analyze");
  const [analyzeStep, setAnalyzeStep] = useState<AnalyzeStep>("upload");
  const [catalogs, setCatalogs] =
    useState<MicrobiologyCatalogBundle>(initialCatalogs);
  const [record, setRecord] = useState<AnalysisRecord>(() =>
    createEmptyDraft("m-coliblue24", true, 1, false, initialCatalogs.user)
  );
  const [history, setHistory] = useState<AnalysisRecord[]>([]);
  const [sessionSeq, setSessionSeq] = useState<{ dayKey: string; seq: number }>({
    dayKey: "",
    seq: 1,
  });

  const resolveNextDailySeq = useCallback(
    (
      now: Date,
      items: AnalysisRecord[],
      current: { dayKey: string; seq: number },
      extraCodes: string[] = catalogs.todayAnalysisCodes
    ) => {
      const todayKey = getAnalysisDateSegment(now);
      const historyNext = getNextDailyAnalysisSeq(
        [...items.map((item) => item.metadata.analysisCode), ...extraCodes],
        now
      );
      const sessionNext = current.dayKey === todayKey ? current.seq : 1;
      return Math.min(999, Math.max(historyNext, sessionNext));
    },
    [catalogs.todayAnalysisCodes]
  );
  const [activeCategory, setActiveCategory] = useState<ColonyCategory>("ecoli");
  const [undoStack, setUndoStack] = useState<ColonyMarker[][]>([]);
  const [redoStack, setRedoStack] = useState<ColonyMarker[][]>([]);
  const [detecting, setDetecting] = useState(false);
  const [unlockingPhoto, setUnlockingPhoto] = useState(false);
  const [savingToast, setSavingToast] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [showMetadataInCounting, setShowMetadataInCounting] = useState(false);
  const [photoUnlockRequested, setPhotoUnlockRequested] = useState(false);
  const [confirmPhotoModalOpen, setConfirmPhotoModalOpen] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [inventory, setInventory] = useState<LabInventoryState>(
    initialCatalogs.inventory
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const enhanceDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate client draft and load persisted Supabase history on mount
  useEffect(() => {
    supabaseColonyStorage
      .list()
      .then((items) => {
        const now = new Date();
        const nextDailySeq = getNextDailyAnalysisSeq(
          [
            ...items.map((item) => item.metadata.analysisCode),
            ...initialCatalogs.todayAnalysisCodes,
          ],
          now
        );
        setHistory(items);
        setCatalogs(initialCatalogs);
        setInventory(initialCatalogs.inventory);
        setSessionSeq({
          dayKey: getAnalysisDateSegment(now),
          seq: nextDailySeq,
        });
        setRecord((prev) =>
          prev.id === "ana-ssr-init"
            ? createEmptyDraft(
                prev.methodId,
                false,
                nextDailySeq,
                false,
                initialCatalogs.user
              )
            : prev
        );
      })
      .catch((err) => {
        console.error("Error cargando historial microbiológico:", err);
        setCatalogs(initialCatalogs);
        setInventory(initialCatalogs.inventory);
        setRecord((prev) =>
          prev.id === "ana-ssr-init"
            ? createEmptyDraft(prev.methodId, false, 1, false, initialCatalogs.user)
            : prev
        );
      });
  }, [initialCatalogs]);

  // Recompute integrity hash & save helper (Supabase)
  const persistRecord = useCallback(
    async (recToSave: AnalysisRecord, showToastMsg?: string) => {
      const hash = await computeIntegrityHash({
        id: recToSave.id,
        methodId: recToSave.methodId,
        status: recToSave.status,
        metadata: recToSave.metadata,
        markers: recToSave.markers,
        calculation: {
          primaryResultValue: recToSave.calculation.primaryResultValue,
          secondaryResultValue: recToSave.calculation.secondaryResultValue,
          totalVisibleCount: recToSave.calculation.totalVisibleCount,
          validityStatus: recToSave.calculation.validityStatus,
        },
        auditCount: recToSave.auditTrail.length,
      });
      const finalized: AnalysisRecord = {
        ...recToSave,
        integrityHash: hash,
        updatedAt: new Date().toISOString(),
      };
      setRecord(finalized);
      try {
        await supabaseColonyStorage.save(finalized);
        const updatedList = await supabaseColonyStorage.list();
        setHistory(updatedList);
        if (showToastMsg) {
          setSavingToast(showToastMsg);
          setTimeout(() => setSavingToast(null), 2600);
        }
      } catch (err) {
        console.error("Error guardando análisis en Supabase:", err);
        setSavingToast(
          err instanceof Error
            ? `Error Supabase: ${err.message}`
            : "Error al persistir análisis en Supabase"
        );
        setTimeout(() => setSavingToast(null), 4000);
        throw err;
      }
      return finalized;
    },
    []
  );

  const mutateRecord = useCallback(
    (
      updater: (prev: AnalysisRecord) => AnalysisRecord,
      audit?: Omit<AuditEvent, "id" | "timestampIso" | "actor">
    ) => {
      setRecord((prev) => {
        const next = updater(prev);
        const nowIso = new Date().toISOString();
        const nextAudit = audit
          ? [
              ...next.auditTrail,
              {
                id: createId("aud"),
                timestampIso: nowIso,
                actor: next.metadata.analystName || "Analista EPA",
                ...audit,
              },
            ]
          : next.auditTrail;

        const nextCalc = calculateColonyMetrics(
          next.methodId,
          next.markers,
          next.metadata,
          next.roi,
          next.exclusionZones,
          next.autoSnapshot
        );

        const nextWithCalc: AnalysisRecord = {
          ...next,
          auditTrail: nextAudit,
          calculation: nextCalc,
          updatedAt: nowIso,
        };

        if (nextWithCalc.filterSlots && nextWithCalc.filterSlots.length > 0) {
          const idx = Math.max(
            0,
            Math.min(
              nextWithCalc.filterSlots.length - 1,
              nextWithCalc.activeFilterIndex ?? 0
            )
          );
          let updatedSlots = syncCurrentRecordToActiveSlot(
            nextWithCalc,
            nextWithCalc.filterSlots,
            idx
          );
          if (
            audit?.action === "MARKER_ADDED" ||
            audit?.action === "MARKER_REMOVED" ||
            audit?.action === "MARKER_RECLASSIFIED" ||
            audit?.action === "AUTO_DETECTED"
          ) {
            updatedSlots = updatedSlots.map((slot, sIdx) =>
              sIdx === idx
                ? { ...slot, humanConfirmed: false, humanConfirmedAt: null }
                : slot
            );
          }
          return {
            ...nextWithCalc,
            filterSlots: updatedSlots,
          };
        }

        return nextWithCalc;
      });
    },
    []
  );

  // Run automated CV colony detection on the currently enhanced image
  const runDetectionOnDataUrl = useCallback(
    async (
      imageUrl: string,
      methodId: MicrobiologyMethodId,
      roi: CircularROI,
      exclusionZones: ExclusionZone[],
      params: DetectionParams,
      autoDetectRoiFirst = false
    ) => {
      if (!imageUrl) return;
      setDetecting(true);
      try {
        const img = await loadImageElement(imageUrl);
        const maxWork = 960;
        const scale = Math.min(1, maxWork / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(32, Math.round(img.naturalWidth * scale));
        const h = Math.max(32, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);

        const effectiveRoi = autoDetectRoiFirst
          ? autoDetectCircularROI(imgData.data, w, h, roi.plateDiameterMm)
          : roi;

        const { markers, durationMs } = defaultColonyDetector.detect({
          rgba: imgData.data,
          width: w,
          height: h,
          methodId,
          roi: effectiveRoi,
          exclusionZones,
          params,
        });

        const countsByCategory: Record<ColonyCategory, number> = {
          ecoli: 0,
          coliform_red: 0,
          fecal_blue: 0,
          non_coliform: 0,
        };
        for (const m of markers) {
          countsByCategory[m.category]++;
        }

        const nowIso = new Date().toISOString();
        const snapshot = {
          timestampIso: nowIso,
          totalAuto: markers.length,
          countsByCategory,
          paramsUsed: { ...params },
          durationMs,
        };

        setUndoStack((s) => [...s.slice(-15), record.markers]);
        setRedoStack([]);

        mutateRecord(
          (prev) => ({
            ...prev,
            roi: effectiveRoi,
            markers,
            autoSnapshot: snapshot,
          }),
          {
            action: "AUTO_DETECTED",
            details: `Detección automática (${durationMs} ms): ${markers.length} colonias identificadas.`,
            newValue: String(markers.length),
          }
        );
      } finally {
        setDetecting(false);
      }
    },
    [mutateRecord, record.markers]
  );

  // Load a new raw photo (from file upload, live camera, or demo generator)
  const handleLoadNewImage = useCallback(
    async (
      rawDataUrl: string,
      presetMeta?: Partial<SampleMetadata>,
      forcedMethodId?: MicrobiologyMethodId
    ) => {
      const targetMethod = forcedMethodId ?? record.methodId;
      const proto = MICROBIOLOGY_PROTOCOLS[targetMethod];
      const baseEnh = { ...DEFAULT_ENHANCEMENTS };
      const rendered = await renderEnhancedDataUrl(rawDataUrl, baseEnh, 1200);

      // Estimate circular ROI immediately from rendered image at up to 560 px
      const detectedRoi = await detectCircularRoiFromDataUrl(
        rendered.dataUrl,
        proto.defaultPlateDiameterMm,
        560
      );

      const now = new Date();
      const dailySeq = resolveNextDailySeq(now, history, sessionSeq);
      const baseRecord = record.analysisCreated
        ? record
        : createEmptyDraft(targetMethod, false, dailySeq, true);
      const mergedMeta: SampleMetadata = {
        ...baseRecord.metadata,
        ...(record.metadata.testItemId ? {} : presetMeta),
        plateDiameterMm: proto.defaultPlateDiameterMm,
      };

      const slots = getNormalizedFilterSlots(baseRecord);
      const targetIdx = Math.max(
        0,
        Math.min(slots.length - 1, baseRecord.activeFilterIndex ?? 0)
      );
      const targetSlot = slots[targetIdx];
      const slotMeta: SampleMetadata = {
        ...mergedMeta,
        filteredVolumeMl: targetSlot?.volumeMl ?? mergedMeta.filteredVolumeMl,
        dilutionFactor: targetSlot?.factor ?? mergedMeta.dilutionFactor,
      };

      const calc = calculateColonyMetrics(
        targetMethod,
        [],
        slotMeta,
        detectedRoi,
        [],
        null
      );

      const updatedSlots = slots.map((slot, idx) =>
        idx === targetIdx
          ? {
              ...slot,
              originalImageDataUrl: rawDataUrl,
              enhancedImageDataUrl: rendered.dataUrl,
              thumbnailDataUrl: rendered.thumbnailDataUrl,
              imageWidth: rendered.width,
              imageHeight: rendered.height,
              roi: detectedRoi,
              exclusionZones: [],
              enhancements: baseEnh,
              markers: [],
              autoSnapshot: null,
              calculation: calc,
              editSaved: false,
              humanConfirmed: false,
              humanConfirmedAt: null,
            }
          : slot
      );

      setActiveCategory(proto.categories[0]);
      setUndoStack([]);
      setRedoStack([]);
      setRecord({
        ...baseRecord,
        methodId: targetMethod,
        activeFilterIndex: targetIdx,
        filterSlots: updatedSlots,
        originalImageDataUrl: rawDataUrl,
        enhancedImageDataUrl: rendered.dataUrl,
        thumbnailDataUrl: rendered.thumbnailDataUrl,
        imageWidth: rendered.width,
        imageHeight: rendered.height,
        roi: detectedRoi,
        exclusionZones: [],
        markers: [],
        autoSnapshot: null,
        enhancements: baseEnh,
        metadata: slotMeta,
        calculation: calc,
      });
      setAnalyzeStep("editor");
      setActiveTab("analyze");
    },
    [history, record, resolveNextDailySeq, sessionSeq]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        handleLoadNewImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Debounced pixel enhancement update
  const handleChangeEnhancements = (nextEnh: ImageEnhancementConfig) => {
    const currentSlots = getNormalizedFilterSlots(record);
    const currentIdx = Math.max(
      0,
      Math.min(currentSlots.length - 1, record.activeFilterIndex ?? 0)
    );
    if (record.status === "approved" || currentSlots[currentIdx]?.editSaved) {
      return;
    }
    setRecord((prev) => ({ ...prev, enhancements: nextEnh }));
    if (enhanceDebounceRef.current) clearTimeout(enhanceDebounceRef.current);
    enhanceDebounceRef.current = setTimeout(async () => {
      if (!record.originalImageDataUrl) return;
      const rendered = await renderEnhancedDataUrl(
        record.originalImageDataUrl,
        nextEnh,
        1200
      );
      setRecord((prev) => ({
        ...prev,
        enhancedImageDataUrl: rendered.dataUrl,
        thumbnailDataUrl: rendered.thumbnailDataUrl,
        imageWidth: rendered.width,
        imageHeight: rendered.height,
      }));
    }, 90);
  };

  const handleApplyEnhancementsAndGoToCounting = async () => {
    const slots = getNormalizedFilterSlots(record);
    const activeIdx = Math.max(
      0,
      Math.min(slots.length - 1, record.activeFilterIndex ?? 0)
    );

    let updated: AnalysisRecord = record;
    if (record.originalImageDataUrl) {
      const rendered = await renderEnhancedDataUrl(
        record.originalImageDataUrl,
        record.enhancements,
        1200
      );
      const prevSlot = slots[activeIdx];
      const rotationChanged =
        record.enhancements.rotation !== (prevSlot?.enhancements.rotation ?? 0);
      const nextRoi = rotationChanged
        ? await detectCircularRoiFromDataUrl(
            rendered.dataUrl,
            record.roi.plateDiameterMm,
            560
          )
        : prevSlot?.roi ?? record.roi;
      const nextSlots = slots.map((slot, idx) =>
        idx === activeIdx
          ? {
              ...slot,
              enhancedImageDataUrl: rendered.dataUrl,
              thumbnailDataUrl: rendered.thumbnailDataUrl,
              imageWidth: rendered.width,
              imageHeight: rendered.height,
              roi: nextRoi,
              enhancements: record.enhancements,
              editSaved: true,
            }
          : slot
      );
      updated = {
        ...record,
        filterSlots: nextSlots,
        roi: nextRoi,
        enhancedImageDataUrl: rendered.dataUrl,
        thumbnailDataUrl: rendered.thumbnailDataUrl,
        imageWidth: rendered.width,
        imageHeight: rendered.height,
      };
    }

    const updatedSlots = getNormalizedFilterSlots(updated);
    if (activeIdx < updatedSlots.length - 1) {
      const nextRec = switchRecordFilterSlot(updated, activeIdx + 1);
      setRecord(nextRec);
      setAnalyzeStep("editor");
      setSavingToast(
        `Filtro ${activeIdx + 1} guardado — Filtro ${activeIdx + 2} habilitado para edición`
      );
      setTimeout(() => setSavingToast(null), 2800);
      return;
    }

    if (areAllFiltersEditedSaved(updatedSlots)) {
      const firstRec = switchRecordFilterSlot(updated, 0);
      setRecord(firstRec);
      setAnalyzeStep("counting");
      const firstImg =
        firstRec.enhancedImageDataUrl || firstRec.originalImageDataUrl;
      if (firstImg && firstRec.markers.length === 0) {
        await runDetectionOnDataUrl(
          firstImg,
          firstRec.methodId,
          firstRec.roi,
          firstRec.exclusionZones,
          firstRec.detectionParams,
          false
        );
      }
      return;
    }

    setRecord(updated);
  };

  const handleChangeMethod = (nextMethod: MicrobiologyMethodId) => {
    if (photoCaptureUnlocked || nextMethod === record.methodId) return;
    const proto = MICROBIOLOGY_PROTOCOLS[nextMethod];
    setActiveCategory(proto.categories[0]);
    mutateRecord(
      (prev) => ({
        ...prev,
        methodId: nextMethod,
        detectionParams: { ...proto.defaultDetectionParams },
        roi: {
          ...prev.roi,
          plateDiameterMm: proto.defaultPlateDiameterMm,
        },
        metadata: {
          ...prev.metadata,
          plateDiameterMm: proto.defaultPlateDiameterMm,
          incubationTempC: proto.incubationTempC,
          incubationHours: proto.incubationHours,
          mediaLot: "",
        },
        markers: prev.markers.map((m) => ({
          ...m,
          category: proto.categories.includes(m.category)
            ? m.category
            : proto.categories[0],
        })),
      }),
      {
        action: "METADATA_UPDATED",
        details: `Protocolo cambiado a ${proto.shortName}.`,
      }
    );
  };

  // Interactive marker operations with Undo/Redo
  const handleAddMarker = (
    xNorm: number,
    yNorm: number,
    category: ColonyCategory
  ) => {
    setUndoStack((s) => [...s.slice(-20), record.markers]);
    setRedoStack([]);
    const newMarker: ColonyMarker = {
      id: createId("col"),
      x: Number(xNorm.toFixed(5)),
      y: Number(yNorm.toFixed(5)),
      radiusNorm: 0.015,
      diameterMm: Number(
        (0.015 * 2 * (record.roi.plateDiameterMm / (record.roi.radius * 2))).toFixed(2)
      ),
      circularity: 1,
      category,
      confidence: 100,
      source: "manual",
      createdAt: new Date().toISOString(),
    };
    mutateRecord(
      (prev) => ({
        ...prev,
        markers: [...prev.markers, newMarker],
      }),
      {
        action: "MARKER_ADDED",
        details: `Colonia agregada manualmente (${category}) en (${Math.round(
          xNorm * 100
        )}%, ${Math.round(yNorm * 100)}%).`,
      }
    );
  };

  const handleRemoveMarker = (markerId: string) => {
    const target = record.markers.find((m) => m.id === markerId);
    if (!target) return;
    setUndoStack((s) => [...s.slice(-20), record.markers]);
    setRedoStack([]);
    mutateRecord(
      (prev) => ({
        ...prev,
        markers: prev.markers.filter((m) => m.id !== markerId),
      }),
      {
        action: "MARKER_REMOVED",
        details: `Colonia eliminada manualmente (${target.category}).`,
      }
    );
  };

  const handleReclassifyMarker = (
    markerId: string,
    nextCategory: ColonyCategory
  ) => {
    const target = record.markers.find((m) => m.id === markerId);
    if (!target) return;
    setUndoStack((s) => [...s.slice(-20), record.markers]);
    setRedoStack([]);
    mutateRecord(
      (prev) => ({
        ...prev,
        markers: prev.markers.map((m) =>
          m.id === markerId ? { ...m, category: nextCategory, source: "manual" } : m
        ),
      }),
      {
        action: "MARKER_RECLASSIFIED",
        details: `Colonia reclasificada de ${target.category} a ${nextCategory}.`,
        previousValue: target.category,
        newValue: nextCategory,
      }
    );
  };

  const handleUndo = () => {
    if (!undoStack.length) return;
    const prevMarkers = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, record.markers]);
    mutateRecord((prev) => ({ ...prev, markers: prevMarkers }));
  };

  const handleRedo = () => {
    if (!redoStack.length) return;
    const nextMarkers = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, record.markers]);
    mutateRecord((prev) => ({ ...prev, markers: nextMarkers }));
  };

  const handleSaveCurrent = async () => {
    if (!record.analysisCreated && !record.originalImageDataUrl) return;
    if (
      !window.confirm(
        "¿Desea confirmar el guardado de este análisis microbiológico en Supabase?"
      )
    ) {
      return;
    }
    await persistRecord(record, "Análisis guardado en Supabase");
  };

  const canApprove = ["admin", "director", "coordinador"].includes(
    catalogs.user.role
  );

  const handleSubmitReview = async () => {
    const nowIso = new Date().toISOString();
    const updated: AnalysisRecord = {
      ...record,
      status: "review",
      auditTrail: [
        ...record.auditTrail,
        {
          id: createId("aud"),
          timestampIso: nowIso,
          actor:
            record.metadata.analystName ||
            catalogs.user.fullName ||
            "Analista EPA",
          action: "SUBMITTED_REVIEW",
          details: "Conteo enviado a revisión técnica ISO/IEC 17025.",
        },
      ],
    };
    await persistRecord(
      updated,
      "Enviado a revisión y autorización del Director Técnico (guardado en Supabase)"
    );
  };

  const handleApproveAnalysis = async () => {
    try {
      const saved = await persistRecord(record);
      const res = await approveMicrobiologyAnalysisAction(saved.id);
      if (!res.success) {
        setSavingToast(
          `Error al aprobar: ${res.error || "Permiso o validación denegada"}`
        );
        setTimeout(() => setSavingToast(null), 4000);
        return;
      }
      const approvedAt = res.approvedAt || new Date().toISOString();
      const approvedRecord: AnalysisRecord = {
        ...saved,
        status: "approved",
        approvedAt,
        metadata: {
          ...saved.metadata,
          reviewerName:
            catalogs.user.fullName || saved.metadata.reviewerName,
        },
      };
      const updatedList = await supabaseColonyStorage.list();
      const refreshedApproved = updatedList.find(
        (item) => item.id === saved.id
      );
      setRecord(refreshedApproved ?? approvedRecord);
      setHistory(updatedList);
      setSavingToast(
        "Análisis aprobado y bloqueado de forma inmutable (ISO/IEC 17025)"
      );
      setTimeout(() => setSavingToast(null), 3600);
    } catch (err) {
      console.error("Error aprobando análisis:", err);
      setSavingToast("No se pudo aprobar el análisis en Supabase.");
      setTimeout(() => setSavingToast(null), 4000);
    }
  };

  const handleCreateAnalysis = () => {
    const now = new Date();
    const todayKey = getAnalysisDateSegment(now);
    const seqToUse = resolveNextDailySeq(now, history, sessionSeq);
    const nextCode = generateAnalysisCode(now, seqToUse);
    setSessionSeq({
      dayKey: todayKey,
      seq: Math.min(999, seqToUse + 1),
    });
    mutateRecord(
      (prev) => ({
        ...prev,
        analysisCreated: true,
        metadata: {
          ...prev.metadata,
          analysisCode: nextCode,
        },
      }),
      {
        action: "CREATED",
        details: `Análisis creado con código único ${nextCode}.`,
        newValue: nextCode,
      }
    );
  };

  const handleSelectStation = (stationId: string) => {
    const station = catalogs.stations.find((s) => s.id === stationId);
    setPhotoUnlockRequested(false);
    setConfirmPhotoModalOpen(false);
    setValidationErrors([]);
    mutateRecord(
      (prev) => ({
        ...prev,
        metadata: {
          ...prev.metadata,
          stationId,
          stationCategory: station?.category,
          testItemId: "",
          sampleCode: "",
          monitoringId: "",
          monitoringUniqueCode: station?.stationUniqueCode ?? "",
          stationName: station?.name ?? "",
          matrixType: station?.defaultMatrix ?? "Agua Superficial Ambiental",
          collectionDateTime: "",
        },
      }),
      {
        action: "METADATA_UPDATED",
        details: station
          ? `Estación de monitoreo seleccionada: ${station.stationUniqueCode} (${station.name}).`
          : "Selección de estación limpiada.",
      }
    );
  };

  const handleSelectTestItem = (testItemId: string) => {
    const item = catalogs.testItems.find((t) => t.id === testItemId);
    if (!item) return;
    setPhotoUnlockRequested(false);
    setConfirmPhotoModalOpen(false);
    setValidationErrors([]);
    const startDt = addHoursToLocalInput(item.collectionDateTime, 1);
    const endDt = addHoursToLocalInput(startDt, 24);
    const hours = computeIncubationHours(startDt, endDt) ?? 24;
    mutateRecord(
      (prev) => ({
        ...prev,
        metadata: {
          ...prev.metadata,
          stationId: item.stationId,
          stationCategory: item.category,
          testItemId: item.id,
          sampleCode: item.testItemCode,
          matrixType: item.matrixType,
          monitoringId: item.monitoringId,
          monitoringUniqueCode: item.monitoringUniqueCode,
          stationName: item.stationName,
          collectionDateTime: item.collectionDateTime,
          analysisDateTime: startDt || prev.metadata.analysisDateTime,
          incubationEndDateTime: endDt || prev.metadata.incubationEndDateTime,
          incubationHours: hours,
          transitTempC: item.defaultTransitTempC,
        },
      }),
      {
        action: "METADATA_UPDATED",
        details: `Ítem de ensayo seleccionado: ${item.testItemCode} (${item.monitoringUniqueCode}).`,
        newValue: item.testItemCode,
      }
    );
  };

  const handleStartNewAnalysis = async () => {
    if (
      (record.analysisCreated || hasImage) &&
      !window.confirm(
        "¿Estás seguro de que deseas iniciar un nuevo análisis? Se perderán los cambios no guardados del borrador actual."
      )
    ) {
      return;
    }
    setUndoStack([]);
    setRedoStack([]);
    setPhotoUnlockRequested(false);
    setConfirmPhotoModalOpen(false);
    setValidationErrors([]);
    let activeCatalogs = catalogs;
    try {
      const fresh = await getMicrobiologyBootstrapData();
      activeCatalogs = fresh;
      setCatalogs(fresh);
      setInventory(fresh.inventory);
    } catch (err) {
      console.warn("No se pudieron refrescar catálogos para nuevo análisis:", err);
    }
    const nextSeq = resolveNextDailySeq(
      new Date(),
      history,
      sessionSeq,
      activeCatalogs.todayAnalysisCodes
    );
    setRecord(
      createEmptyDraft(record.methodId, false, nextSeq, false, activeCatalogs.user)
    );
    setAnalyzeStep("upload");
    setActiveTab("analyze");
  };

  const handleOpenFromHistory = (rec: AnalysisRecord, openReport = false) => {
    const safeMethodId: MicrobiologyMethodId =
      rec.methodId === "m-coliblue24" || rec.methodId === "m-fc"
        ? rec.methodId
        : "m-coliblue24";
    const defaults = buildDefaultMetadata(safeMethodId, true, 1);
    const mergedMetadata: SampleMetadata = {
      ...defaults,
      ...rec.metadata,
      stationId: rec.metadata.stationId ?? "",
      testItemId: rec.metadata.testItemId ?? "",
      monitoringUniqueCode: rec.metadata.monitoringUniqueCode ?? "",
      dilutionCount: rec.metadata.dilutionCount ?? 2,
      dilutions: rec.metadata.dilutions ?? defaults.dilutions,
      blankConfirmed: true,
    };
    const isValid = validatePrePhotoAnalysis(
      rec.analysisCreated ?? true,
      safeMethodId,
      mergedMetadata
    ).valid;
    setUndoStack([]);
    setRedoStack([]);
    setValidationErrors([]);
    setConfirmPhotoModalOpen(false);
    setPhotoUnlockRequested(isValid);
    setRecord({
      ...rec,
      methodId: safeMethodId,
      analysisCreated: rec.analysisCreated ?? true,
      metadata: mergedMetadata,
    });
    setActiveCategory(MICROBIOLOGY_PROTOCOLS[safeMethodId].categories[0]);
    setAnalyzeStep(
      rec.originalImageDataUrl && isValid ? "counting" : "upload"
    );
    setActiveTab(openReport && rec.originalImageDataUrl ? "report" : "analyze");
  };

  const handleDeleteFromHistory = async (id: string) => {
    await supabaseColonyStorage.remove(id);
    const items = await supabaseColonyStorage.list();
    setHistory(items);
  };

  const locked = record.status === "approved";
  const hasImage = Boolean(record.originalImageDataUrl);
  const currentValidation = validatePrePhotoAnalysis(
    record.analysisCreated,
    record.methodId,
    record.metadata
  );
  const photoCaptureUnlocked = photoUnlockRequested && currentValidation.valid;
  const photoAndCvDisabled = locked || !photoCaptureUnlocked;

  const handleValidateAndUnlockPhoto = () => {
    if (photoCaptureUnlocked) return;
    const check = validatePrePhotoAnalysis(
      record.analysisCreated,
      record.methodId,
      record.metadata
    );
    if (!check.valid) {
      setPhotoUnlockRequested(false);
      setConfirmPhotoModalOpen(false);
      setValidationErrors(check.missingFields);
      setSavingToast(
        `Alerta: faltan ${check.missingFields.length} campo(s) obligatorio(s) por completar para habilitar la fotografía del filtro.`
      );
      setTimeout(() => setSavingToast(null), 4000);
      return;
    }
    setValidationErrors([]);
    setConfirmPhotoModalOpen(true);
  };

  const handleConfirmUnlockPhoto = async () => {
    const check = validatePrePhotoAnalysis(
      record.analysisCreated,
      record.methodId,
      record.metadata
    );
    if (!check.valid) {
      setConfirmPhotoModalOpen(false);
      setPhotoUnlockRequested(false);
      setValidationErrors(check.missingFields);
      return;
    }
    if (
      !window.confirm(
        "¿Desea confirmar los datos, sellar el protocolo, habilitar la fotografía del filtro y registrar el descuento en el Kardex?"
      )
    ) {
      return;
    }
    setUnlockingPhoto(true);
    try {
      const consumeRes = await consumeMicrobiologyInventoryAction({
        analysisId: record.id,
        analysisCode: record.metadata.analysisCode,
        methodId: record.methodId,
        metadata: record.metadata,
      });
      if (!consumeRes.success) {
        setSavingToast(
          `Alerta Kardex: ${consumeRes.error || "No se pudo descontar el inventario en Supabase."}`
        );
        setTimeout(() => setSavingToast(null), 4500);
        return;
      }
      if (consumeRes.inventory) {
        setInventory(consumeRes.inventory);
        setCatalogs((prev) => ({
          ...prev,
          inventory: consumeRes.inventory!,
        }));
      }

      setConfirmPhotoModalOpen(false);
      setValidationErrors([]);
      setPhotoUnlockRequested(true);
      const initialSlots = createInitialFilterSlots(
        record.methodId,
        record.metadata,
        record.filterSlots
      );
      const nowIso = new Date().toISOString();
      const updatedRecord: AnalysisRecord = {
        ...record,
        activeFilterIndex: 0,
        filterSlots: initialSlots,
        metadata: {
          ...record.metadata,
          filteredVolumeMl:
            initialSlots[0]?.volumeMl ?? record.metadata.filteredVolumeMl,
          dilutionFactor:
            initialSlots[0]?.factor ?? record.metadata.dilutionFactor,
        },
        auditTrail: [
          ...record.auditTrail,
          {
            id: createId("aud"),
            timestampIso: nowIso,
            actor:
              record.metadata.analystName ||
              catalogs.user.fullName ||
              "Analista EPA",
            action: "METADATA_UPDATED",
            details: `Protocolo ${MICROBIOLOGY_PROTOCOLS[record.methodId].shortName} sellado; captura de filtro habilitada y Kardex actualizado.`,
          },
        ],
      };
      await persistRecord(
        updatedRecord,
        consumeRes.alreadyConsumed
          ? "Datos confirmados y protocolo sellado — Fotografía del filtro habilitada"
          : "Protocolo sellado e insumos descontados del Kardex — Fotografía habilitada"
      );
    } finally {
      setUnlockingPhoto(false);
    }
  };

  const filterSlots = getNormalizedFilterSlots(record);
  const activeFilterIdx = Math.max(
    0,
    Math.min(filterSlots.length - 1, record.activeFilterIndex ?? 0)
  );
  const activeSlot = filterSlots[activeFilterIdx];
  const totalFilters = filterSlots.length;
  const uploadedFiltersCount = filterSlots.filter((s) =>
    Boolean(s.originalImageDataUrl)
  ).length;
  const editedFiltersCount = filterSlots.filter(
    (s) => Boolean(s.originalImageDataUrl) && s.editSaved
  ).length;
  const confirmedFiltersCount = filterSlots.filter(
    (s) => Boolean(s.originalImageDataUrl) && s.editSaved && s.humanConfirmed
  ).length;
  const allFiltersEdited = areAllFiltersEditedSaved(filterSlots);
  const allFiltersUploaded =
    filterSlots.length > 0 &&
    filterSlots.every((s) => Boolean(s.originalImageDataUrl));
  const allFiltersConfirmed = areAllFiltersHumanConfirmed(filterSlots);
  const activeSlotLabel = `Filtro ${activeFilterIdx + 1} · Dilución ${
    activeSlot?.dilutionIndex ?? activeFilterIdx + 1
  } (${formatDilutionBadge(
    activeSlot?.factor ?? record.metadata.dilutionFactor,
    activeSlot?.volumeMl ?? record.metadata.filteredVolumeMl
  )})`;

  const handleSwitchFilterSlot = (targetIdx: number) => {
    setUndoStack([]);
    setRedoStack([]);
    const nextRec = switchRecordFilterSlot(record, targetIdx);
    setRecord(nextRec);
    const imgSrc = nextRec.enhancedImageDataUrl || nextRec.originalImageDataUrl;
    if (
      analyzeStep === "counting" &&
      imgSrc &&
      nextRec.markers.length === 0 &&
      !nextRec.autoSnapshot
    ) {
      void runDetectionOnDataUrl(
        imgSrc,
        nextRec.methodId,
        nextRec.roi,
        nextRec.exclusionZones,
        nextRec.detectionParams,
        false
      );
    }
  };

  const handleConfirmCurrentFilter = () => {
    const nowIso = new Date().toISOString();
    setRecord((prev) => {
      const slots = getNormalizedFilterSlots(prev);
      const idx = Math.max(
        0,
        Math.min(slots.length - 1, prev.activeFilterIndex ?? 0)
      );
      const nextSlots = slots.map((s, sIdx) =>
        sIdx === idx
          ? { ...s, humanConfirmed: true, humanConfirmedAt: nowIso }
          : s
      );
      return {
        ...prev,
        filterSlots: nextSlots,
        updatedAt: nowIso,
        auditTrail: [
          ...prev.auditTrail,
          {
            id: createId("aud"),
            timestampIso: nowIso,
            actor: prev.metadata.analystName || "Analista EPA",
            action: "METADATA_UPDATED",
            details: `Confirmación humana de conteo realizada para ${activeSlotLabel}.`,
          },
        ],
      };
    });
    setSavingToast(`Conteo del Filtro ${activeFilterIdx + 1} confirmado humanamente`);
    setTimeout(() => setSavingToast(null), 2600);
  };

  return (
    <div className="flex flex-col pb-20 md:pb-4">
      {/* Top Institutional Header */}
      <header className="no-print sticky top-[4.5rem] z-20 rounded-2xl border border-slate-200 bg-white/95 shadow-xs backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-epa.png"
              alt="EPA Cartagena"
              className="h-10 w-auto shrink-0 object-contain"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
                  ColonyCount EPA
                </h1>
                <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 sm:inline-flex">
                  Módulo Control-Lab • ISO/IEC 17025
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Contador Microbiológico UFC/100 mL • Filtros de Membrana 47 mm
              </p>
            </div>
          </div>

          {/* Desktop Navigation Pills */}
          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 md:flex"
          >
            {[
              { id: "analyze" as MainTab, label: "Análisis", icon: Microscope },
              {
                id: "bench-guide" as MainTab,
                label: "Guía de Mesón",
                icon: BookOpenCheck,
              },
              {
                id: "history" as MainTab,
                label: `Historial (${history.length})`,
                icon: History,
              },
              { id: "report" as MainTab, label: "Reporte", icon: FileText },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              const tabDisabled = tab.id === "report" && !allFiltersConfirmed;
              return (
                <button
                  key={tab.id}
                  type="button"
                  disabled={tabDisabled}
                  title={
                    tabDisabled
                      ? `Confirme humanamente los ${totalFilters} filtro(s) para habilitar el reporte`
                      : undefined
                  }
                  onClick={() => {
                    if (!tabDisabled) setActiveTab(tab.id);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-white text-emerald-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  } disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              title="Guía de Microbiología"
            >
              <BookOpen className="h-4 w-4 text-emerald-600" />
              <span className="hidden sm:inline">Protocolos</span>
            </button>

            {(hasImage || record.analysisCreated) && (
              <button
                type="button"
                onClick={handleSaveCurrent}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <Save className="h-4 w-4" />
                <span className="hidden sm:inline">Guardar</span>
              </button>
            )}

            <button
              type="button"
              disabled={activeTab === "report" && record.status === "draft"}
              title={
                activeTab === "report" && record.status === "draft"
                  ? "Envíe el informe a revisión antes de crear un nuevo análisis"
                  : "Iniciar un nuevo análisis"
              }
              onClick={handleStartNewAnalysis}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Nuevo</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {savingToast && (
        <div className="no-print fixed top-20 right-4 z-50 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4" />
          {savingToast}
        </div>
      )}

      {/* Main Content Container */}
      <div className="w-full flex-1 pt-4">
        {activeTab === "analyze" && (
          <div className="space-y-4">
            {/* Step Progress Pill Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: "upload" as AnalyzeStep, num: "1", label: "Creación y Parámetros" },
                  { id: "editor" as AnalyzeStep, num: "2", label: "Editor de Imagen" },
                  { id: "counting" as AnalyzeStep, num: "3", label: "Conteo IA y Revisión" },
                ].map((step) => {
                  const active = analyzeStep === step.id;
                  const disabled =
                    step.id === "upload"
                      ? allFiltersUploaded
                      : step.id === "editor"
                        ? !photoCaptureUnlocked || (!hasImage && uploadedFiltersCount === 0)
                        : step.id === "counting"
                          ? !photoCaptureUnlocked || !allFiltersEdited
                          : false;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        if (!disabled) setAnalyzeStep(step.id);
                      }}
                      className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? "bg-emerald-600 text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      } disabled:cursor-not-allowed disabled:opacity-45`}
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-extrabold ${
                          active
                            ? "bg-white text-emerald-700"
                            : "bg-white text-slate-700"
                        }`}
                      >
                        {step.num}
                      </span>
                      {step.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span className="font-mono-code font-bold text-slate-800">
                  {record.metadata.analysisCode}
                </span>
                {hasImage && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold">
                    {MICROBIOLOGY_PROTOCOLS[record.methodId].shortName}
                  </span>
                )}
              </div>
            </div>

            {/* STEP 1: Ordered vertically for Web & Mobile: 1) Create Analysis, 2) Protocol & Parameters, 3) Attach Photo (locked) */}
            {analyzeStep === "upload" && (
              <div className="space-y-4">
                <SampleMetadataForm
                  analysisCreated={record.analysisCreated}
                  methodId={record.methodId}
                  metadata={record.metadata}
                  stations={catalogs.stations}
                  testItems={catalogs.testItems}
                  thermometers={catalogs.thermometers}
                  incubators={catalogs.incubators}
                  vacuumPumps={catalogs.vacuumPumps}
                  inventory={inventory}
                  locked={locked}
                  photoUnlocked={photoCaptureUnlocked}
                  validationErrors={validationErrors}
                  onCreateAnalysis={handleCreateAnalysis}
                  onSelectStation={handleSelectStation}
                  onSelectTestItem={handleSelectTestItem}
                  onChangeMethod={handleChangeMethod}
                  onValidateAndUnlockPhoto={handleValidateAndUnlockPhoto}
                  onChangeMetadata={(nextMeta) => {
                    if (validationErrors.length > 0) {
                      setValidationErrors(
                        validatePrePhotoAnalysis(
                          record.analysisCreated,
                          record.methodId,
                          nextMeta
                        ).missingFields
                      );
                    }
                    mutateRecord((prev) => ({ ...prev, metadata: nextMeta }));
                  }}
                />

                <section
                  data-testid="card-anexar-fotografia"
                  className={`rounded-2xl border p-5 shadow-sm transition ${
                    photoAndCvDisabled
                      ? "border-slate-200 bg-slate-50/90 opacity-75"
                      : "border-emerald-200 bg-white"
                  }`}
                >
                  <div className="flex flex-col justify-between">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                              photoAndCvDisabled
                                ? "bg-slate-200 text-slate-700"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {photoAndCvDisabled ? (
                              <>
                                <Lock className="h-3.5 w-3.5" />
                                Inhabilitado — Complete y valide los datos del Paso 1
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                                Habilitado — Listo para capturar filtro de 47 mm
                              </>
                            )}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                            <Sparkles className="h-3 w-3" />
                            Web + Android + iOS
                          </span>
                        </div>
                        <h2
                          className={`mt-3 text-lg font-extrabold ${
                            photoAndCvDisabled ? "text-slate-700" : "text-slate-900"
                          }`}
                        >
                          Anexar Fotografía de Filtro
                        </h2>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500">
                          {photoAndCvDisabled
                            ? "Este módulo de carga y cámara guiada permanecerá inhabilitado hasta completar y validar los parámetros, equipos calibrados y lotes del análisis."
                            : `Según las ${totalFilters} dilución(es) configuradas en Paso 1, debe cargar y editar ${totalFilters} filtro(s) de 47 mm en secuencia (${uploadedFiltersCount}/${totalFilters} cargados · ${editedFiltersCount}/${totalFilters} editados).`}
                        </p>

                        {!photoAndCvDisabled && (
                          <div
                            data-testid="upload-filter-slots"
                            className="mt-3 flex flex-wrap gap-2"
                          >
                            {filterSlots.map((slot, idx) => {
                              const unlocked = isFilterUnlockedForEditor(
                                filterSlots,
                                idx
                              );
                              const isCurrent = idx === activeFilterIdx;
                              return (
                                <button
                                  key={slot.index}
                                  type="button"
                                  disabled={!unlocked}
                                  onClick={() => handleSwitchFilterSlot(idx)}
                                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                                    isCurrent
                                      ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                                      : unlocked
                                        ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                        : "border-slate-200 bg-slate-100 text-slate-400"
                                  } disabled:cursor-not-allowed disabled:opacity-60`}
                                >
                                  <span>
                                    Filtro {idx + 1} ({formatDilutionBadge(slot.factor, slot.volumeMl)})
                                  </span>
                                  {slot.editSaved ? (
                                    <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] text-white">
                                      Editado ✓
                                    </span>
                                  ) : slot.originalImageDataUrl ? (
                                    <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] text-sky-800">
                                      Cargado
                                    </span>
                                  ) : !unlocked ? (
                                    <Lock className="h-3 w-3" />
                                  ) : null}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <button
                          type="button"
                          disabled={photoAndCvDisabled || allFiltersUploaded}
                          onClick={() => {
                            if (!photoAndCvDisabled && !allFiltersUploaded) {
                              fileInputRef.current?.click();
                            }
                          }}
                          className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-5 text-center transition ${
                            photoAndCvDisabled || allFiltersUploaded
                              ? "border-slate-300 bg-slate-100 text-slate-400"
                              : "border-emerald-300 bg-emerald-50/40 text-emerald-900 hover:bg-emerald-50"
                          } disabled:cursor-not-allowed`}
                        >
                          <Upload
                            className={`h-7 w-7 ${
                              photoAndCvDisabled || allFiltersUploaded
                                ? "text-slate-400"
                                : "text-emerald-600"
                            }`}
                          />
                          <span
                            className={`text-xs font-bold ${
                              photoAndCvDisabled || allFiltersUploaded
                                ? "text-slate-500"
                                : "text-slate-900"
                            }`}
                          >
                            Subir Fotografía
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {allFiltersUploaded
                              ? `Completo (${uploadedFiltersCount}/${totalFilters} filtros)`
                              : photoAndCvDisabled
                                ? "Valide Paso 1 para habilitar"
                                : "JPG, PNG, HEIC / Galería"}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={photoAndCvDisabled || allFiltersUploaded}
                          onClick={() => {
                            if (!photoAndCvDisabled && !allFiltersUploaded) {
                              setCameraOpen(true);
                            }
                          }}
                          className={`flex flex-col items-center justify-center gap-2 rounded-2xl border p-5 text-center transition ${
                            photoAndCvDisabled || allFiltersUploaded
                              ? "border-slate-200 bg-slate-100 text-slate-400"
                              : "border-sky-200 bg-sky-50/50 text-sky-900 hover:bg-sky-50"
                          } disabled:cursor-not-allowed`}
                        >
                          <Camera
                            className={`h-7 w-7 ${
                              photoAndCvDisabled || allFiltersUploaded
                                ? "text-slate-400"
                                : "text-sky-600"
                            }`}
                          />
                          <span
                            className={`text-xs font-bold ${
                              photoAndCvDisabled || allFiltersUploaded
                                ? "text-slate-500"
                                : "text-slate-900"
                            }`}
                          >
                            Usar Cámara Guiada
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {allFiltersUploaded
                              ? `Completo (${uploadedFiltersCount}/${totalFilters} filtros)`
                              : photoAndCvDisabled
                                ? "Valide Paso 1 para habilitar"
                                : "Aro 47 mm en vivo"}
                          </span>
                        </button>
                      </div>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        disabled={photoAndCvDisabled}
                        onChange={handleFileChange}
                        className="hidden"
                      />
                  </div>
                </section>
              </div>
            )}

            {/* STEP 2: Internal Image Enhancer (Sequential Multi-Filter Tabs) */}
            {analyzeStep === "editor" && photoCaptureUnlocked && (
              <div className="space-y-3">
                <div
                  data-testid="editor-filter-tabs"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {filterSlots.map((slot, idx) => {
                      const unlocked = isFilterUnlockedForEditor(filterSlots, idx);
                      const isCurrent = idx === activeFilterIdx;
                      return (
                        <button
                          key={slot.index}
                          data-testid={`editor-filter-tab-${idx + 1}`}
                          type="button"
                          disabled={!unlocked}
                          onClick={() => {
                            if (unlocked) handleSwitchFilterSlot(idx);
                          }}
                          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                            isCurrent
                              ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                              : unlocked
                                ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                                : "border-slate-200 bg-slate-100 text-slate-400"
                          } disabled:cursor-not-allowed disabled:opacity-55`}
                        >
                          {!unlocked && <Lock className="h-3.5 w-3.5" />}
                          <span>
                            Filtro {idx + 1} · {formatDilutionBadge(slot.factor, slot.volumeMl)}
                          </span>
                          {slot.editSaved && (
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                                isCurrent
                                  ? "bg-white text-emerald-700"
                                  : "bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              Guardado ✓
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-xs font-semibold text-slate-600">
                    Filtros editados: {editedFiltersCount}/{totalFilters}
                  </span>
                </div>

                {hasImage ? (
                  <ImageEditorPanel
                    originalImageDataUrl={record.originalImageDataUrl}
                    enhancedImageDataUrl={record.enhancedImageDataUrl}
                    enhancements={record.enhancements}
                    methodId={record.methodId}
                    disabled={locked || Boolean(activeSlot?.editSaved)}
                    filterTitle={`Filtro ${activeFilterIdx + 1} de ${totalFilters}`}
                    saveButtonLabel={
                      activeFilterIdx < totalFilters - 1
                        ? `Guardar Edición del Filtro ${activeFilterIdx + 1} y Habilitar Filtro ${activeFilterIdx + 2} →`
                        : `Guardar Edición del Filtro ${activeFilterIdx + 1} e Ir a Conteo y Confirmación →`
                    }
                    onChangeEnhancements={handleChangeEnhancements}
                    onResetEnhancements={() =>
                      handleChangeEnhancements({ ...DEFAULT_ENHANCEMENTS })
                    }
                    onApplyAndProceed={handleApplyEnhancementsAndGoToCounting}
                  />
                ) : (
                  <div
                    data-testid="editor-upload-slot-box"
                    className="rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-sm"
                  >
                    <h3 className="text-base font-extrabold text-slate-900">
                      Cargar Fotografía para {activeSlotLabel}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Anexe la fotografía de este filtro de 47 mm para ajustar brillo, contraste y nitidez antes de pasar al conteo.
                    </p>
                    <div className="mx-auto mt-4 grid max-w-lg grid-cols-1 gap-3 sm:grid-cols-2">
                      <button
                        data-testid="btn-editor-upload-photo"
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 p-5 text-emerald-900 transition hover:bg-emerald-50"
                      >
                        <Upload className="h-7 w-7 text-emerald-600" />
                        <span className="text-xs font-bold text-slate-900">
                          Subir Fotografía (Filtro {activeFilterIdx + 1})
                        </span>
                      </button>
                      <button
                        data-testid="btn-editor-camera-photo"
                        type="button"
                        onClick={() => setCameraOpen(true)}
                        className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-sky-200 bg-sky-50/50 p-5 text-sky-900 transition hover:bg-sky-50"
                      >
                        <Camera className="h-7 w-7 text-sky-600" />
                        <span className="text-xs font-bold text-slate-900">
                          Usar Cámara Guiada (Filtro {activeFilterIdx + 1})
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  disabled={photoAndCvDisabled}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            )}

            {/* STEP 3: Interactive Counting & Results + Charts */}
            {analyzeStep === "counting" && hasImage && allFiltersEdited && (
              <div className="space-y-4">
                <div
                  data-testid="counting-filter-tabs"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {filterSlots.map((slot, idx) => {
                      const isCurrent = idx === activeFilterIdx;
                      return (
                        <button
                          key={slot.index}
                          data-testid={`counting-filter-tab-${idx + 1}`}
                          type="button"
                          onClick={() => handleSwitchFilterSlot(idx)}
                          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                            isCurrent
                              ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <span>
                            Filtro {idx + 1} · {formatDilutionBadge(slot.factor, slot.volumeMl)}
                          </span>
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                              slot.humanConfirmed
                                ? isCurrent
                                  ? "bg-white text-emerald-700"
                                  : "bg-emerald-100 text-emerald-800"
                                : isCurrent
                                  ? "bg-amber-200 text-amber-950"
                                  : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {slot.humanConfirmed ? "Confirmado ✓" : "Pendiente"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-xs font-bold text-slate-700">
                    Confirmación Humana: {confirmedFiltersCount}/{totalFilters}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="space-y-3 lg:col-span-7">
                    <InteractiveColonyCanvas
                      imageSrc={
                        record.enhancedImageDataUrl || record.originalImageDataUrl
                      }
                      imageWidth={record.imageWidth}
                      imageHeight={record.imageHeight}
                      methodId={record.methodId}
                      markers={record.markers}
                      roi={record.roi}
                      exclusionZones={record.exclusionZones}
                      locked={locked || Boolean(activeSlot?.humanConfirmed)}
                      detecting={detecting}
                      canUndo={undoStack.length > 0}
                      canRedo={redoStack.length > 0}
                      activeCategory={activeCategory}
                      onSelectActiveCategory={setActiveCategory}
                      onAddMarker={handleAddMarker}
                      onRemoveMarker={handleRemoveMarker}
                      onReclassifyMarker={handleReclassifyMarker}
                      onRecalculateColonies={() =>
                        runDetectionOnDataUrl(
                          record.enhancedImageDataUrl || record.originalImageDataUrl,
                          record.methodId,
                          record.roi,
                          record.exclusionZones,
                          record.detectionParams,
                          false
                        )
                      }
                      onAutoCenterRoi={() =>
                        runDetectionOnDataUrl(
                          record.enhancedImageDataUrl || record.originalImageDataUrl,
                          record.methodId,
                          record.roi,
                          record.exclusionZones,
                          record.detectionParams,
                          true
                        )
                      }
                      onUpdateRoi={(nextRoi) =>
                        mutateRecord(
                          (prev) => ({ ...prev, roi: nextRoi }),
                          {
                            action: "ROI_UPDATED",
                            details: `Aro ROI ajustado (${nextRoi.plateDiameterMm} mm).`,
                          }
                        )
                      }
                      onAddExclusionZone={(cxNorm, cyNorm, radiusNorm) =>
                        mutateRecord(
                          (prev) => ({
                            ...prev,
                            exclusionZones: [
                              ...prev.exclusionZones,
                              {
                                id: createId("ez"),
                                shape: "circle",
                                cx: cxNorm,
                                cy: cyNorm,
                                radius: radiusNorm,
                              },
                            ],
                          }),
                          {
                            action: "EXCLUSION_ADDED",
                            details: "Zona de exclusión agregada por reflejo o defecto.",
                          }
                        )
                      }
                      onRemoveExclusionZone={(zoneId) =>
                        mutateRecord(
                          (prev) => ({
                            ...prev,
                            exclusionZones: prev.exclusionZones.filter(
                              (z) => z.id !== zoneId
                            ),
                          }),
                          {
                            action: "EXCLUSION_REMOVED",
                            details: "Zona de exclusión removida.",
                          }
                        )
                      }
                      onUndo={handleUndo}
                      onRedo={handleRedo}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setAnalyzeStep("editor")}
                        className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-emerald-700"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        Volver al Editor (Brillo/Contraste/Nitidez)
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowMetadataInCounting((v) => !v)}
                        className="font-semibold text-emerald-700 hover:underline"
                      >
                        {showMetadataInCounting
                          ? "Ocultar Ficha del Ítem de Ensayo"
                          : "Ver Ficha Sellada del Ítem de Ensayo"}
                      </button>
                    </div>

                    {showMetadataInCounting && (
                      <SampleMetadataForm
                        analysisCreated={record.analysisCreated}
                        methodId={record.methodId}
                        metadata={record.metadata}
                        stations={catalogs.stations}
                        testItems={catalogs.testItems}
                        thermometers={catalogs.thermometers}
                        incubators={catalogs.incubators}
                        vacuumPumps={catalogs.vacuumPumps}
                        inventory={inventory}
                        locked={locked}
                        photoUnlocked={photoCaptureUnlocked}
                        validationErrors={validationErrors}
                        onCreateAnalysis={handleCreateAnalysis}
                        onSelectStation={handleSelectStation}
                        onSelectTestItem={handleSelectTestItem}
                        onChangeMethod={handleChangeMethod}
                        onValidateAndUnlockPhoto={handleValidateAndUnlockPhoto}
                        onChangeMetadata={(nextMeta) =>
                          mutateRecord((prev) => ({ ...prev, metadata: nextMeta }))
                        }
                      />
                    )}
                  </div>

                  <div className="lg:col-span-5">
                    <CountingControlsPanel
                      methodId={record.methodId}
                      status={record.status}
                      detectionParams={record.detectionParams}
                      roi={record.roi}
                      calculation={record.calculation}
                      autoSnapshot={record.autoSnapshot}
                      auditTrail={record.auditTrail}
                      detecting={detecting}
                      activeFilterLabel={activeSlotLabel}
                      activeFilterConfirmed={Boolean(activeSlot?.humanConfirmed)}
                      confirmedFiltersCount={confirmedFiltersCount}
                      totalFiltersCount={totalFilters}
                      allFiltersConfirmed={allFiltersConfirmed}
                      onConfirmCurrentFilter={handleConfirmCurrentFilter}
                      onGoToOtherFilter={() => {
                        const nextPendingIdx = filterSlots.findIndex(
                          (s, idx) => idx !== activeFilterIdx && !s.humanConfirmed
                        );
                        const fallbackIdx =
                          filterSlots.length > 1
                            ? (activeFilterIdx + 1) % filterSlots.length
                            : activeFilterIdx;
                        handleSwitchFilterSlot(
                          nextPendingIdx >= 0 ? nextPendingIdx : fallbackIdx
                        );
                      }}
                      onChangeParams={(nextParams) =>
                        mutateRecord((prev) => ({
                          ...prev,
                          detectionParams: nextParams,
                        }))
                      }
                      onApplyDetectionPreset={(nextParams) => {
                        mutateRecord((prev) => ({
                          ...prev,
                          detectionParams: nextParams,
                        }));
                        void runDetectionOnDataUrl(
                          record.enhancedImageDataUrl || record.originalImageDataUrl,
                          record.methodId,
                          record.roi,
                          record.exclusionZones,
                          nextParams,
                          false
                        );
                      }}
                      onChangeRimExclusion={(pct) =>
                        mutateRecord((prev) => ({
                          ...prev,
                          roi: { ...prev.roi, rimExclusionPct: pct },
                        }))
                      }
                      onRunAutoDetect={() =>
                        runDetectionOnDataUrl(
                          record.enhancedImageDataUrl || record.originalImageDataUrl,
                          record.methodId,
                          record.roi,
                          record.exclusionZones,
                          record.detectionParams,
                          false
                        )
                      }
                      onClearMarkers={() => {
                        setUndoStack((s) => [...s.slice(-20), record.markers]);
                        setRedoStack([]);
                        mutateRecord(
                          (prev) => ({ ...prev, markers: [] }),
                          {
                            action: "MARKER_REMOVED",
                            details: "Todos los marcadores fueron limpiados.",
                          }
                        );
                      }}
                      onOpenReport={async () => {
                        const nowIso = new Date().toISOString();
                        const syncedSlots = syncCurrentRecordToActiveSlot(
                          record,
                          getNormalizedFilterSlots(record),
                          activeFilterIdx
                        );
                        const withAudit: AnalysisRecord = {
                          ...record,
                          filterSlots: syncedSlots,
                          auditTrail: [
                            ...record.auditTrail,
                            {
                              id: createId("aud"),
                              timestampIso: nowIso,
                              actor: record.metadata.analystName || "Analista EPA",
                              action: "REPORT_VIEWED",
                              details:
                                "Vista previa de reporte oficial consolidado ISO/IEC 17025 consultada (solo lectura).",
                            },
                          ],
                        };
                        await persistRecord(withAudit);
                        setActiveTab("report");
                      }}
                    />
                  </div>
                </div>

                {/* Live Analytics Charts */}
                <ChartsDashboard
                  methodId={record.methodId}
                  calculation={record.calculation}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === "bench-guide" && <BenchGuidePanel />}

        {activeTab === "history" && (
          <HistoryPanel
            records={history}
            activeRecordId={record.id}
            onSelectRecord={handleOpenFromHistory}
            onDeleteRecord={handleDeleteFromHistory}
          />
        )}

        {activeTab === "report" && (
          <>
            {hasImage ? (
              <ReportView
                record={record}
                onBackToEditor={() => {
                  setAnalyzeStep("counting");
                  setActiveTab("analyze");
                }}
                onSubmitReview={handleSubmitReview}
                canApprove={canApprove}
                onApprove={handleApproveAnalysis}
              />
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
                <FileText className="mx-auto h-10 w-10 text-slate-300" />
                <h3 className="mt-3 text-sm font-bold text-slate-800">
                  Aún no hay una placa cargada para generar reporte
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Anexe una fotografía o cargue una placa demo desde la pestaña Análisis.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("analyze")}
                  className="mt-4 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  Ir a Análisis
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Mobile Bottom Navigation Bar (Android & iOS PWA) */}
      <nav
        aria-label="Navegación móvil"
        className="no-print pb-safe fixed right-0 bottom-0 left-[5.75rem] z-30 grid grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden"
      >
        {[
          { id: "analyze" as MainTab, label: "Análisis", icon: Microscope },
          { id: "bench-guide" as MainTab, label: "Guía Mesón", icon: BookOpenCheck },
          { id: "history" as MainTab, label: "Historial", icon: History },
          { id: "report" as MainTab, label: "Reporte", icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const tabDisabled = tab.id === "report" && !allFiltersConfirmed;
          return (
            <button
              key={tab.id}
              type="button"
              disabled={tabDisabled}
              onClick={() => {
                if (!tabDisabled) setActiveTab(tab.id);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold ${
                active ? "text-emerald-600" : "text-slate-500"
              } disabled:cursor-not-allowed disabled:opacity-40`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <CameraCaptureModal
        open={cameraOpen}
        plateDiameterMm={record.roi.plateDiameterMm}
        onClose={() => setCameraOpen(false)}
        onCaptureDataUrl={(dataUrl) => handleLoadNewImage(dataUrl)}
      />

      <MicrobiologyGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
      />

      {confirmPhotoModalOpen && (
        <div
          data-testid="confirm-unlock-photo-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-unlock-photo-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h3
                  id="confirm-unlock-photo-title"
                  className="text-sm font-extrabold text-slate-900"
                >
                  ¿Está seguro de confirmar los datos y habilitar la fotografía del filtro?
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Verifique por última vez la información ingresada. Al confirmar, quedará sellado el método{" "}
                  <strong className="text-slate-900">
                    {MICROBIOLOGY_PROTOCOLS[record.methodId].assayTitle} ({MICROBIOLOGY_PROTOCOLS[record.methodId].shortName})
                  </strong>
                  , el otro protocolo quedará inhabilitado de forma permanente para este análisis y se descontarán los insumos del Kardex.
                </p>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-500">Análisis:</span>
                <span className="font-mono-code font-bold text-slate-900">
                  {record.metadata.analysisCode}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-500">Ítem de Ensayo:</span>
                <span className="font-mono-code font-bold text-slate-900">
                  {record.metadata.sampleCode || "—"}
                </span>
              </div>
            </div>

            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                data-testid="btn-cancel-confirm-photo"
                type="button"
                disabled={unlockingPhoto}
                onClick={() => {
                  if (
                    !window.confirm(
                      "¿Desea cancelar la confirmación y volver a revisar los datos?"
                    )
                  ) {
                    return;
                  }
                  setConfirmPhotoModalOpen(false);
                }}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar y Revisar
              </button>
              <button
                data-testid="btn-confirm-unlock-photo"
                type="button"
                disabled={unlockingPhoto}
                onClick={handleConfirmUnlockPhoto}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {unlockingPhoto ? "Sellando y descontando Kardex..." : "Sí, Confirmar y Habilitar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
