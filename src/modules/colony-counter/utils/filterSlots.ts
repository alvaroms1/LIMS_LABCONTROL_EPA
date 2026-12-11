import { calculateColonyMetrics } from "../microbiology/calculator";
import {
  DEFAULT_ENHANCEMENTS,
  MICROBIOLOGY_PROTOCOLS,
} from "../microbiology/protocols";
import type {
  AnalysisRecord,
  CircularROI,
  FilterAnalysisSlot,
  MicrobiologyMethodId,
  SampleMetadata,
} from "../types";

export function buildFilterSlotForDilution(
  index: number,
  dilution: { index: number; factor: number; volumeMl: number },
  methodId: MicrobiologyMethodId,
  metadata: SampleMetadata,
  existing?: FilterAnalysisSlot
): FilterAnalysisSlot {
  const proto = MICROBIOLOGY_PROTOCOLS[methodId];
  const defaultRoi: CircularROI = existing?.roi ?? {
    cx: 0.5,
    cy: 0.5,
    radius: 0.41,
    rimExclusionPct: 0,
    plateDiameterMm: proto.defaultPlateDiameterMm,
  };
  const markers = existing?.markers ?? [];
  const exclusionZones = existing?.exclusionZones ?? [];
  const autoSnapshot = existing?.autoSnapshot ?? null;
  const slotMeta: SampleMetadata = {
    ...metadata,
    filteredVolumeMl: dilution.volumeMl,
    dilutionFactor: dilution.factor,
  };
  const calculation = calculateColonyMetrics(
    methodId,
    markers,
    slotMeta,
    defaultRoi,
    exclusionZones,
    autoSnapshot
  );

  return {
    index,
    dilutionIndex: dilution.index,
    factor: dilution.factor,
    volumeMl: dilution.volumeMl,
    originalImageDataUrl: existing?.originalImageDataUrl ?? "",
    enhancedImageDataUrl: existing?.enhancedImageDataUrl ?? "",
    thumbnailDataUrl: existing?.thumbnailDataUrl ?? "",
    imageWidth: existing?.imageWidth ?? 0,
    imageHeight: existing?.imageHeight ?? 0,
    roi: defaultRoi,
    exclusionZones,
    enhancements: existing?.enhancements ?? { ...DEFAULT_ENHANCEMENTS },
    detectionParams: existing?.detectionParams ?? {
      ...proto.defaultDetectionParams,
    },
    markers,
    autoSnapshot,
    calculation,
    editSaved: existing?.editSaved ?? false,
    humanConfirmed: existing?.humanConfirmed ?? false,
    humanConfirmedAt: existing?.humanConfirmedAt ?? null,
  };
}

export function createInitialFilterSlots(
  methodId: MicrobiologyMethodId,
  metadata: SampleMetadata,
  existingSlots?: FilterAnalysisSlot[]
): FilterAnalysisSlot[] {
  const dilutions =
    metadata.dilutions && metadata.dilutions.length > 0
      ? metadata.dilutions
      : [{ index: 1, factor: 1, volumeMl: metadata.filteredVolumeMl || 100 }];

  return dilutions.map((d, idx) =>
    buildFilterSlotForDilution(idx, d, methodId, metadata, existingSlots?.[idx])
  );
}

export function getNormalizedFilterSlots(
  record: AnalysisRecord
): FilterAnalysisSlot[] {
  if (record.filterSlots && record.filterSlots.length > 0) {
    return record.filterSlots;
  }
  return createInitialFilterSlots(record.methodId, record.metadata);
}

export function syncCurrentRecordToActiveSlot(
  record: AnalysisRecord,
  slots: FilterAnalysisSlot[],
  activeIndex: number
): FilterAnalysisSlot[] {
  return slots.map((slot, idx) => {
    if (idx !== activeIndex) return slot;
    return {
      ...slot,
      originalImageDataUrl: record.originalImageDataUrl,
      enhancedImageDataUrl: record.enhancedImageDataUrl,
      thumbnailDataUrl: record.thumbnailDataUrl,
      imageWidth: record.imageWidth,
      imageHeight: record.imageHeight,
      roi: record.roi,
      exclusionZones: record.exclusionZones,
      enhancements: record.enhancements,
      detectionParams: record.detectionParams,
      markers: record.markers,
      autoSnapshot: record.autoSnapshot,
      calculation: record.calculation,
    };
  });
}

export function switchRecordFilterSlot(
  record: AnalysisRecord,
  targetIndex: number
): AnalysisRecord {
  const slots = getNormalizedFilterSlots(record);
  const currentIdx = Math.max(
    0,
    Math.min(slots.length - 1, record.activeFilterIndex ?? 0)
  );
  const safeTargetIdx = Math.max(0, Math.min(slots.length - 1, targetIndex));
  const syncedSlots = syncCurrentRecordToActiveSlot(record, slots, currentIdx);
  const target = syncedSlots[safeTargetIdx];
  if (!target) return record;

  return {
    ...record,
    activeFilterIndex: safeTargetIdx,
    filterSlots: syncedSlots,
    originalImageDataUrl: target.originalImageDataUrl,
    enhancedImageDataUrl: target.enhancedImageDataUrl,
    thumbnailDataUrl: target.thumbnailDataUrl,
    imageWidth: target.imageWidth,
    imageHeight: target.imageHeight,
    roi: target.roi,
    exclusionZones: target.exclusionZones,
    enhancements: target.enhancements,
    detectionParams: target.detectionParams,
    markers: target.markers,
    autoSnapshot: target.autoSnapshot,
    calculation: target.calculation,
    metadata: {
      ...record.metadata,
      filteredVolumeMl: target.volumeMl,
      dilutionFactor: target.factor,
    },
  };
}

export function isFilterUnlockedForEditor(
  slots: FilterAnalysisSlot[],
  index: number
): boolean {
  if (index <= 0) return true;
  return Boolean(slots[index - 1]?.editSaved);
}

export function areAllFiltersEditedSaved(
  slots: FilterAnalysisSlot[]
): boolean {
  return (
    slots.length > 0 &&
    slots.every((s) => Boolean(s.originalImageDataUrl) && s.editSaved)
  );
}

export function areAllFiltersHumanConfirmed(
  slots: FilterAnalysisSlot[]
): boolean {
  return (
    slots.length > 0 &&
    slots.every(
      (s) => Boolean(s.originalImageDataUrl) && s.editSaved && s.humanConfirmed
    )
  );
}

export function formatDilutionBadge(factor: number, volumeMl: number): string {
  const factorLabel = factor === 1 ? "Directa" : `1:${factor}`;
  return `${factorLabel} · ${volumeMl} mL`;
}
