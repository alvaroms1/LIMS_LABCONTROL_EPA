import { clampFilteredVolumeMl } from "../microbiology/calculator";
import {
  type CalibrationAssetCategory,
  detectLotCategory,
  generateCalibrationCode,
  generateLotCode,
  getNextAnnualLotSeq,
  type LotAssetCategory,
  validateCalibrationCode,
  validateLotCode,
} from "../utils/stationCodes";
import type {
  DilutionPlanItem,
  MicrobiologyMethodId,
  SampleMetadata,
} from "../types";

export type WaterConditionId =
  | "agua_potable_piscina"
  | "superficial_cristalina"
  | "semi_cristalina_estuario"
  | "turbia_rio_cano"
  | "residual_vertimiento";

export interface WaterConditionPreset {
  id: WaterConditionId;
  label: string;
  examples: string;
  mColiBlueRecommendations: DilutionPlanItem[];
  mFcRecommendations: DilutionPlanItem[];
  recommendedNote: string;
}

export const WATER_CONDITION_PRESETS: WaterConditionPreset[] = [
  {
    id: "agua_potable_piscina",
    label: "1. Agua potable / piscina",
    examples: "Muy limpia, con cloro residual",
    mColiBlueRecommendations: [{ index: 1, factor: 1, volumeMl: 100 }],
    mFcRecommendations: [{ index: 1, factor: 1, volumeMl: 100 }],
    recommendedNote: "100 mL directos (1 dilución directa).",
  },
  {
    id: "superficial_cristalina",
    label: "2. Superficial cristalina",
    examples: "Embalse limpio, mar abierto",
    mColiBlueRecommendations: [
      { index: 1, factor: 1, volumeMl: 10 },
      { index: 2, factor: 1, volumeMl: 1 },
    ],
    mFcRecommendations: [
      { index: 1, factor: 1, volumeMl: 50 },
      { index: 2, factor: 1, volumeMl: 10 },
    ],
    recommendedNote:
      "m-ColiBlue24: 10 mL y 1 mL directos; m-FC: 50 mL y 10 mL directos (0 tubos).",
  },
  {
    id: "semi_cristalina_estuario",
    label: "3. Semi-cristalina / estuario",
    examples: "Bahía de Cartagena, playas",
    mColiBlueRecommendations: [
      { index: 1, factor: 1, volumeMl: 1 },
      { index: 2, factor: 10, volumeMl: 1 },
    ],
    mFcRecommendations: [
      { index: 1, factor: 1, volumeMl: 10 },
      { index: 2, factor: 1, volumeMl: 1 },
    ],
    recommendedNote:
      "m-ColiBlue24: 1 mL directo + 1 mL Tubo 1 (10⁻¹); m-FC: 10 mL y 1 mL directos.",
  },
  {
    id: "turbia_rio_cano",
    label: "4. Turbia / río / caño urbano",
    examples: "Caño Juan Angola, canales",
    mColiBlueRecommendations: [
      { index: 1, factor: 10, volumeMl: 1 },
      { index: 2, factor: 100, volumeMl: 1 },
    ],
    mFcRecommendations: [
      { index: 1, factor: 1, volumeMl: 1 },
      { index: 2, factor: 10, volumeMl: 1 },
    ],
    recommendedNote:
      "m-ColiBlue24: 1 mL Tubo 1 (10⁻¹) y Tubo 2 (10⁻²); m-FC: 1 mL directo y Tubo 1 (10⁻¹). Agitar 30 s y sedimentar 5–10 min.",
  },
  {
    id: "residual_vertimiento",
    label: "5. Residual / vertimiento",
    examples: "Aguas negras, descargas",
    mColiBlueRecommendations: [
      { index: 1, factor: 1000, volumeMl: 1 },
      { index: 2, factor: 10000, volumeMl: 1 },
    ],
    mFcRecommendations: [
      { index: 1, factor: 100, volumeMl: 1 },
      { index: 2, factor: 1000, volumeMl: 1 },
    ],
    recommendedNote:
      "m-ColiBlue24: 1 mL Tubo 3 (10⁻³) y Tubo 4 (10⁻⁴); m-FC: 1 mL Tubo 2 (10⁻²) y Tubo 3 (10⁻³). Preparar serie hasta 4 tubos.",
  },
];

export const DILUTION_FACTOR_OPTIONS = [
  { value: 1, label: "1 — Directa (Sin diluir)", exponent: 0 },
  { value: 10, label: "10 (10⁻¹ / Tubo 1 • 1:10)", exponent: 1 },
  { value: 100, label: "100 (10⁻² / Tubo 2 • 1:100)", exponent: 2 },
  { value: 1000, label: "1,000 (10⁻³ / Tubo 3 • 1:1,000)", exponent: 3 },
  { value: 10000, label: "10,000 (10⁻⁴ / Tubo 4 • 1:10,000)", exponent: 4 },
] as const;

export const MIN_DILUTIONS = 1;
export const MAX_DILUTIONS = 5;
export const DEFAULT_DILUTIONS_COUNT = 2;

export function syncDilutionsLength(
  current: DilutionPlanItem[],
  requestedCount: number
): DilutionPlanItem[] {
  const count = Math.max(
    MIN_DILUTIONS,
    Math.min(MAX_DILUTIONS, Math.round(requestedCount) || DEFAULT_DILUTIONS_COUNT)
  );
  const next: DilutionPlanItem[] = [];
  for (let i = 0; i < count; i++) {
    const existing = current[i];
    if (existing) {
      next.push({
        index: i + 1,
        factor: [1, 10, 100, 1000, 10000].includes(existing.factor)
          ? existing.factor
          : 1,
        volumeMl: clampFilteredVolumeMl(existing.volumeMl),
      });
    } else {
      const defaultFactor = i === 0 ? 1 : Math.min(10000, Math.pow(10, i));
      next.push({
        index: i + 1,
        factor: defaultFactor,
        volumeMl: i === 0 ? 10 : 1,
      });
    }
  }
  return next;
}

export interface SuppliesEstimate {
  dilutionCount: number;
  mandatoryBlanks: number;
  mediaLabel: string;
  mediaAmpoules: number;
  membraneFilters47mm: number;
  petriDishes47mm: number;
  absorbentPads: number;
  dilutionTubes10ml: number;
  dilutionTubesLabel: string;
  maxFactor: number;
}

export function estimateMicrobiologySupplies(
  methodId: MicrobiologyMethodId,
  dilutions: DilutionPlanItem[]
): SuppliesEstimate {
  const count = Math.max(MIN_DILUTIONS, Math.min(MAX_DILUTIONS, dilutions.length || 2));
  const mandatoryBlanks = 1;
  const totalPlates = count + mandatoryBlanks;

  let maxFactor = 1;
  for (const d of dilutions.slice(0, count)) {
    if (d.factor > maxFactor) maxFactor = d.factor;
  }
  const maxExponent =
    maxFactor <= 1 ? 0 : Math.min(4, Math.max(0, Math.round(Math.log10(maxFactor))));

  const tubesLabel =
    maxExponent === 0
      ? "0 tubos (filtración directa)"
      : `${maxExponent} ${maxExponent === 1 ? "tubo" : "tubos"} (10⁻¹${
          maxExponent > 1 ? `–10⁻${maxExponent}` : ""
        })`;

  return {
    dilutionCount: count,
    mandatoryBlanks,
    mediaLabel:
      methodId === "m-coliblue24"
        ? "Ampollas m-ColiBlue24®"
        : "Ampollas m-FC (+ Ác. Rosólico)",
    mediaAmpoules: totalPlates,
    membraneFilters47mm: totalPlates,
    petriDishes47mm: totalPlates,
    absorbentPads: totalPlates,
    dilutionTubes10ml: maxExponent,
    dilutionTubesLabel: tubesLabel,
    maxFactor,
  };
}

export interface CalibratedEquipmentOption {
  id: string;
  assetCategory: CalibrationAssetCategory;
  name: string;
  modelOrSerial: string;
  calibrationCode: string;
  validUntil: string;
  vigente: boolean;
}

const CALIB_DATE_DEC26 = new Date(2026, 11, 10);
const CALIB_DATE_JAN25 = new Date(2025, 0, 15);
const CALIB_DATE_DEC24 = new Date(2024, 11, 1);
const CALIB_DATE_NOV24 = new Date(2024, 10, 10);

export const CALIBRATED_THERMOMETERS: CalibratedEquipmentOption[] = [
  {
    id: "term-dig-01",
    assetCategory: "INST",
    name: "Termómetro Digital Sonda Pt100 — Recepción / Custodia",
    modelOrSerial: "Hanna HI935005 • S/N TR-014",
    calibrationCode: generateCalibrationCode("INST", 19, CALIB_DATE_DEC26),
    validUntil: "2027-08-15",
    vigente: true,
  },
  {
    id: "term-ir-02",
    assetCategory: "INST",
    name: "Termómetro Patrón Verificado — Mesón Filtración",
    modelOrSerial: "Testo 108 • S/N TR-022",
    calibrationCode: generateCalibrationCode("INST", 34, CALIB_DATE_DEC26),
    validUntil: "2027-10-30",
    vigente: true,
  },
  {
    id: "term-old-00",
    assetCategory: "INST",
    name: "Termómetro Auxiliar (Vencido — Fuera de Uso)",
    modelOrSerial: "VWR-09 • S/N TR-003",
    calibrationCode: generateCalibrationCode("INST", 2, CALIB_DATE_JAN25),
    validUntil: "2026-01-15",
    vigente: false,
  },
];

export function getActiveThermometers(): CalibratedEquipmentOption[] {
  return CALIBRATED_THERMOMETERS.filter((t) => t.vigente);
}

export const CALIBRATED_INCUBATORS: CalibratedEquipmentOption[] = [
  {
    id: "horno-mem-35",
    assetCategory: "EQ",
    name: "Horno / Incubadora #1 (35.0 ± 0.5 °C — m-ColiBlue24)",
    modelOrSerial: "Memmert IN55 • S/N INC-01",
    calibrationCode: generateCalibrationCode("EQ", 11, CALIB_DATE_DEC26),
    validUntil: "2027-09-20",
    vigente: true,
  },
  {
    id: "horno-bano-445",
    assetCategory: "EQ",
    name: "Baño / Incubadora #2 (44.5 ± 0.2 °C — Termotolerantes m-FC)",
    modelOrSerial: "Julabo TW20 / Binder BD56 • S/N INC-02",
    calibrationCode: generateCalibrationCode("EQ", 18, CALIB_DATE_DEC26),
    validUntil: "2027-11-12",
    vigente: true,
  },
  {
    id: "horno-old-00",
    assetCategory: "EQ",
    name: "Estufa Auxiliar (Vencida — Fuera de Servicio)",
    modelOrSerial: "Esco IFA • S/N INC-00",
    calibrationCode: generateCalibrationCode("EQ", 4, CALIB_DATE_DEC24),
    validUntil: "2025-12-01",
    vigente: false,
  },
];

export function getActiveIncubators(): CalibratedEquipmentOption[] {
  return CALIBRATED_INCUBATORS.filter((i) => i.vigente);
}

export const CALIBRATED_VACUUM_PUMPS: CalibratedEquipmentOption[] = [
  {
    id: "bomba-vac-01",
    assetCategory: "EQ",
    name: "Bomba de Vacío Manifold Microbiología #1",
    modelOrSerial: "Millipore WP6111560 • S/N BV-01",
    calibrationCode: generateCalibrationCode("EQ", 7, CALIB_DATE_DEC26),
    validUntil: "2027-07-31",
    vigente: true,
  },
  {
    id: "bomba-vac-02",
    assetCategory: "EQ",
    name: "Bomba de Vacío Manifold Respaldo #2",
    modelOrSerial: "Gast DOA-P704 • S/N BV-02",
    calibrationCode: generateCalibrationCode("EQ", 14, CALIB_DATE_DEC26),
    validUntil: "2027-09-30",
    vigente: true,
  },
  {
    id: "bomba-vac-00",
    assetCategory: "EQ",
    name: "Bomba Antigua (Fuera de Calibración)",
    modelOrSerial: "Millipore Old • S/N BV-00",
    calibrationCode: generateCalibrationCode("EQ", 1, CALIB_DATE_NOV24),
    validUntil: "2025-11-10",
    vigente: false,
  },
];

export function getActiveVacuumPumps(): CalibratedEquipmentOption[] {
  return CALIBRATED_VACUUM_PUMPS.filter((p) => p.vigente);
}

export interface MediaLotOption {
  lotCode: string;
  lotCategory: LotAssetCategory;
  methodId: MicrobiologyMethodId;
  description: string;
  label: string;
  expiresOn: string;
  initialQty: number;
  remainingQty: number;
  unit: string;
  inUse: boolean;
}

const LOT_DATE_DEC26 = new Date(2026, 11, 10);
const LOT_DATE_NOV26 = new Date(2026, 10, 15);

export const MEDIA_LOTS_CATALOG: MediaLotOption[] = [
  {
    lotCode: generateLotCode("REA", 1, LOT_DATE_DEC26),
    lotCategory: "REA",
    methodId: "m-coliblue24",
    description: "Caldo m-ColiBlue24® (Ampolla 2 mL, En Uso)",
    label: `${generateLotCode("REA", 1, LOT_DATE_DEC26)} — Caldo m-ColiBlue24® (Hach 2 mL, En Uso)`,
    expiresOn: "2027-06-30",
    initialQty: 25,
    remainingQty: 25,
    unit: "amp.",
    inUse: true,
  },
  {
    lotCode: generateLotCode("REA", 2, LOT_DATE_DEC26),
    lotCategory: "REA",
    methodId: "m-fc",
    description: "Caldo m-FC c/ Ácido Rosólico (Ampolla 2 mL, En Uso)",
    label: `${generateLotCode("REA", 2, LOT_DATE_DEC26)} — Caldo m-FC c/ Ácido Rosólico (En Uso)`,
    expiresOn: "2027-05-20",
    initialQty: 25,
    remainingQty: 25,
    unit: "amp.",
    inUse: true,
  },
];

export function getActiveMediaLots(
  methodId: MicrobiologyMethodId,
  catalog: MediaLotOption[] = MEDIA_LOTS_CATALOG
): MediaLotOption[] {
  return catalog.filter(
    (m) => m.inUse && m.remainingQty > 0 && m.methodId === methodId
  );
}

export interface LabLotOption {
  id: string;
  code: string;
  lotCategory: LotAssetCategory;
  description: string;
  label: string;
  initialQty: number;
  remainingQty: number;
  unit: string;
  inUse: boolean;
}

export const STERILIZATION_BATCHES: LabLotOption[] = [
  {
    id: generateLotCode("EST", 2, LOT_DATE_DEC26),
    code: generateLotCode("EST", 2, LOT_DATE_DEC26),
    lotCategory: "EST",
    description: "Autoclave 121 °C / 15 min (Tanda Vespertina — Más reciente)",
    label: `${generateLotCode("EST", 2, LOT_DATE_DEC26)} — Autoclave 121 °C / 15 min (Tanda Vespertina)`,
    initialQty: 0,
    remainingQty: 0,
    unit: "proceso",
    inUse: true,
  },
  {
    id: generateLotCode("EST", 1, LOT_DATE_DEC26),
    code: generateLotCode("EST", 1, LOT_DATE_DEC26),
    lotCategory: "EST",
    description: "Autoclave 121 °C / 15 min (Embudos + Pinzas + Tubos)",
    label: `${generateLotCode("EST", 1, LOT_DATE_DEC26)} — Autoclave 121 °C / 15 min (Embudos + Pinzas + Tubos)`,
    initialQty: 0,
    remainingQty: 0,
    unit: "proceso",
    inUse: true,
  },
  {
    id: generateLotCode("EST", 3, LOT_DATE_NOV26),
    code: generateLotCode("EST", 3, LOT_DATE_NOV26),
    lotCategory: "EST",
    description: "Autoclave 121 °C / 15 min (Ciclo Anterior)",
    label: `${generateLotCode("EST", 3, LOT_DATE_NOV26)} — Autoclave 121 °C / 15 min (Ciclo Anterior)`,
    initialQty: 0,
    remainingQty: 0,
    unit: "proceso",
    inUse: true,
  },
];

function parseLotRecencyKey(code: string): number {
  const match = code
    .trim()
    .toUpperCase()
    .match(/^LOTE-[A-Z]+-(0[1-9]|1[0-2])(\d{2})-(\d{3})$/);
  if (!match) return 0;
  const mm = Number(match[1]);
  const yy = Number(match[2]);
  const seq = Number(match[3]);
  return yy * 100000 + mm * 1000 + seq;
}

/**
 * Proceso de esterilización (EST): NO genera Kardex ni se descuenta por análisis.
 * Devuelve los lotes LOTE-EST-MMYY-XXX ordenados del más reciente al más antiguo.
 */
export function getActiveSterilizationBatches(
  batches: LabLotOption[] = STERILIZATION_BATCHES
): LabLotOption[] {
  return batches
    .filter((b) => detectLotCategory(b.code) === "EST" && b.inUse)
    .sort((a, b) => parseLotRecencyKey(b.code) - parseLotRecencyKey(a.code));
}

/**
 * Lote de filtros de membrana 0.45 µm (47 mm): debe haber UN SOLO lote en uso actual.
 */
export const MEMBRANE_FILTER_LOTS: LabLotOption[] = [
  {
    id: generateLotCode("CNS", 1, LOT_DATE_DEC26),
    code: generateLotCode("CNS", 1, LOT_DATE_DEC26),
    lotCategory: "CNS",
    description: "Membrana MCE 0.45 µm 47 mm Cuadriculada (Único en uso actual)",
    label: `${generateLotCode("CNS", 1, LOT_DATE_DEC26)} — Membrana MCE 0.45 µm 47 mm Cuadriculada (Único en uso actual)`,
    initialQty: 20,
    remainingQty: 20,
    unit: "und.",
    inUse: true,
  },
  {
    id: generateLotCode("CNS", 4, LOT_DATE_NOV26),
    code: generateLotCode("CNS", 4, LOT_DATE_NOV26),
    lotCategory: "CNS",
    description: "Lote anterior agotado / en reserva (No en uso)",
    label: `${generateLotCode("CNS", 4, LOT_DATE_NOV26)} — Lote en Cuarentena/Reserva (No en uso)`,
    initialQty: 20,
    remainingQty: 0,
    unit: "und.",
    inUse: false,
  },
];

export function getActiveFilterLots(
  lots: LabLotOption[] = MEMBRANE_FILTER_LOTS
): LabLotOption[] {
  return lots.filter((f) => f.inUse && f.remainingQty > 0);
}

export const ABSORBENT_PAD_LOTS: LabLotOption[] = [
  {
    id: generateLotCode("CNS", 2, LOT_DATE_DEC26),
    code: generateLotCode("CNS", 2, LOT_DATE_DEC26),
    lotCategory: "CNS",
    description: "Almohadillas Absorbentes Estériles 47 mm (En Uso)",
    label: `${generateLotCode("CNS", 2, LOT_DATE_DEC26)} — Almohadillas Absorbentes Estériles 47 mm (En Uso)`,
    initialQty: 25,
    remainingQty: 25,
    unit: "und.",
    inUse: true,
  },
];

export function getActiveAbsorbentPadLots(
  lots: LabLotOption[] = ABSORBENT_PAD_LOTS
): LabLotOption[] {
  return lots.filter((p) => p.inUse && p.remainingQty > 0);
}

export interface PeptoneWaterLotOption {
  id: string;
  code: string;
  lotCategory: LotAssetCategory;
  description: string;
  label: string;
  defaultPh: number;
  defaultConductivityUsCm: number;
  defaultDissolvedOxygenPct: number;
  defaultStorageTempC: number;
  defaultPreAnalysisTempC: number;
  initialQty: number;
  remainingQty: number;
  unit: string;
  inUse: boolean;
}

export const PEPTONE_WATER_LOTS: PeptoneWaterLotOption[] = [
  {
    id: generateLotCode("SOL", 1, LOT_DATE_DEC26),
    code: generateLotCode("SOL", 1, LOT_DATE_DEC26),
    lotCategory: "SOL",
    description: "Agua Peptonada Tamponada 0.1% (Lote en uso hoy)",
    label: `${generateLotCode("SOL", 1, LOT_DATE_DEC26)} — Agua Peptonada Tamponada 0.1% (Lote en uso hoy)`,
    defaultPh: 7.0,
    defaultConductivityUsCm: 38.5,
    defaultDissolvedOxygenPct: 92.4,
    defaultStorageTempC: 4.0,
    defaultPreAnalysisTempC: 20.5,
    initialQty: 30,
    remainingQty: 30,
    unit: "tubos",
    inUse: true,
  },
  {
    id: generateLotCode("SOL", 2, LOT_DATE_DEC26),
    code: generateLotCode("SOL", 2, LOT_DATE_DEC26),
    lotCategory: "SOL",
    description: "Agua Peptonada Tamponada 0.1% (Stock Estéril)",
    label: `${generateLotCode("SOL", 2, LOT_DATE_DEC26)} — Agua Peptonada Tamponada 0.1% (Stock Estéril)`,
    defaultPh: 7.1,
    defaultConductivityUsCm: 41.2,
    defaultDissolvedOxygenPct: 90.8,
    defaultStorageTempC: 4.5,
    defaultPreAnalysisTempC: 21.0,
    initialQty: 30,
    remainingQty: 30,
    unit: "tubos",
    inUse: true,
  },
];

export function getActivePeptoneWaterLots(
  lots: PeptoneWaterLotOption[] = PEPTONE_WATER_LOTS
): PeptoneWaterLotOption[] {
  return lots.filter((p) => p.inUse && p.remainingQty > 0);
}

export const WHIRLPAK_BAG_LOTS: LabLotOption[] = [
  {
    id: generateLotCode("CNS", 3, LOT_DATE_DEC26),
    code: generateLotCode("CNS", 3, LOT_DATE_DEC26),
    lotCategory: "CNS",
    description: "Bolsas Estériles Whirl-Pak® 18 oz (En Uso)",
    label: `${generateLotCode("CNS", 3, LOT_DATE_DEC26)} — Bolsas Estériles Whirl-Pak® 18 oz (En Uso)`,
    initialQty: 25,
    remainingQty: 25,
    unit: "bolsas",
    inUse: true,
  },
];

export function getActiveWhirlpakLots(
  lots: LabLotOption[] = WHIRLPAK_BAG_LOTS
): LabLotOption[] {
  return lots.filter((w) => w.inUse && w.remainingQty > 0);
}

export interface LabInventoryState {
  mediaLots: MediaLotOption[];
  sterilizationBatches: LabLotOption[];
  membraneFilterLots: LabLotOption[];
  absorbentPadLots: LabLotOption[];
  peptoneWaterLots: PeptoneWaterLotOption[];
  whirlpakBagLots: LabLotOption[];
  consumedAnalysisIds: string[];
  exhaustedLotCodes: string[];
}

export interface RotatedLotEvent {
  category: LotAssetCategory;
  exhaustedCode: string;
  replacementCode: string;
}

export interface InventoryConsumptionResult {
  nextInventory: LabInventoryState;
  alreadyConsumed: boolean;
  rotatedLots: RotatedLotEvent[];
}

export function createInitialLabInventoryState(): LabInventoryState {
  return {
    mediaLots: MEDIA_LOTS_CATALOG.map((m) => ({ ...m })),
    sterilizationBatches: STERILIZATION_BATCHES.map((b) => ({ ...b })),
    membraneFilterLots: MEMBRANE_FILTER_LOTS.map((f) => ({ ...f })),
    absorbentPadLots: ABSORBENT_PAD_LOTS.map((p) => ({ ...p })),
    peptoneWaterLots: PEPTONE_WATER_LOTS.map((p) => ({ ...p })),
    whirlpakBagLots: WHIRLPAK_BAG_LOTS.map((w) => ({ ...w })),
    consumedAnalysisIds: [],
    exhaustedLotCodes: [],
  };
}

const INVENTORY_STORAGE_KEY = "colonycount_epa_inventory_v3";

export function loadLabInventoryFromStorage(): LabInventoryState {
  if (typeof window === "undefined") {
    return createInitialLabInventoryState();
  }
  try {
    const raw = window.localStorage.getItem(INVENTORY_STORAGE_KEY);
    if (!raw) return createInitialLabInventoryState();
    const parsed = JSON.parse(raw) as Partial<LabInventoryState>;
    const defaults = createInitialLabInventoryState();
    return {
      mediaLots: Array.isArray(parsed.mediaLots) && parsed.mediaLots.length
        ? parsed.mediaLots
        : defaults.mediaLots,
      sterilizationBatches:
        Array.isArray(parsed.sterilizationBatches) &&
        parsed.sterilizationBatches.length &&
        parsed.sterilizationBatches.every((b) => detectLotCategory(b.code) === "EST")
          ? parsed.sterilizationBatches
          : defaults.sterilizationBatches,
      membraneFilterLots:
        Array.isArray(parsed.membraneFilterLots) && parsed.membraneFilterLots.length
          ? parsed.membraneFilterLots
          : defaults.membraneFilterLots,
      absorbentPadLots:
        Array.isArray(parsed.absorbentPadLots) && parsed.absorbentPadLots.length
          ? parsed.absorbentPadLots
          : defaults.absorbentPadLots,
      peptoneWaterLots:
        Array.isArray(parsed.peptoneWaterLots) && parsed.peptoneWaterLots.length
          ? parsed.peptoneWaterLots.map((p) => ({
              ...p,
              defaultDissolvedOxygenPct: p.defaultDissolvedOxygenPct ?? 92.4,
              defaultStorageTempC: p.defaultStorageTempC ?? 4.0,
              defaultPreAnalysisTempC: p.defaultPreAnalysisTempC ?? 20.5,
            }))
          : defaults.peptoneWaterLots,
      whirlpakBagLots:
        Array.isArray(parsed.whirlpakBagLots) && parsed.whirlpakBagLots.length
          ? parsed.whirlpakBagLots
          : defaults.whirlpakBagLots,
      consumedAnalysisIds: Array.isArray(parsed.consumedAnalysisIds)
        ? parsed.consumedAnalysisIds
        : [],
      exhaustedLotCodes: Array.isArray(parsed.exhaustedLotCodes)
        ? parsed.exhaustedLotCodes
        : [],
    };
  } catch {
    return createInitialLabInventoryState();
  }
}

export interface ResolvedListboxLot {
  id: string;
  code: string;
  lotCategory: LotAssetCategory;
  isKardex: boolean;
}

/**
 * Identifica la categoría/tipo de insumo a partir de la etiqueta visible del listbox
 * y retorna únicamente los códigos de lote correspondientes (activos con Kardex para
 * reactivos/soluciones/consumibles, o los más recientes LOTE-EST-MMYY-XXX sin Kardex
 * para esterilización de implementos).
 */
export function resolveLotsByListboxLabel(
  listboxLabel: string,
  inventory: LabInventoryState,
  methodId: MicrobiologyMethodId
): ResolvedListboxLot[] {
  const normalized = listboxLabel
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (normalized.includes("esterilizaci") && normalized.includes("implemento")) {
    return getActiveSterilizationBatches(inventory.sterilizationBatches).map(
      (b) => ({
        id: b.id,
        code: b.code,
        lotCategory: "EST",
        isKardex: false,
      })
    );
  }

  if (
    normalized.includes("medio") ||
    normalized.includes("ampolla") ||
    normalized.includes("caldo")
  ) {
    return getActiveMediaLots(methodId, inventory.mediaLots)
      .filter((m) => detectLotCategory(m.lotCode) === "REA")
      .map((m) => ({
        id: m.lotCode,
        code: m.lotCode,
        lotCategory: "REA",
        isKardex: true,
      }));
  }

  if (normalized.includes("filtro")) {
    return getActiveFilterLots(inventory.membraneFilterLots)
      .filter((f) => detectLotCategory(f.code) === "CNS")
      .map((f) => ({
        id: f.id,
        code: f.code,
        lotCategory: "CNS",
        isKardex: true,
      }));
  }

  if (normalized.includes("pad") || normalized.includes("almohadilla")) {
    return getActiveAbsorbentPadLots(inventory.absorbentPadLots)
      .filter((p) => detectLotCategory(p.code) === "CNS")
      .map((p) => ({
        id: p.id,
        code: p.code,
        lotCategory: "CNS",
        isKardex: true,
      }));
  }

  if (
    normalized.includes("whirl-pak") ||
    normalized.includes("whirlpak") ||
    normalized.includes("bolsa")
  ) {
    return getActiveWhirlpakLots(inventory.whirlpakBagLots)
      .filter((w) => detectLotCategory(w.code) === "CNS")
      .map((w) => ({
        id: w.id,
        code: w.code,
        lotCategory: "CNS",
        isKardex: true,
      }));
  }

  if (
    normalized.includes("agua") &&
    (normalized.includes("peptonada") || normalized.includes("diluci"))
  ) {
    return getActivePeptoneWaterLots(inventory.peptoneWaterLots)
      .filter((p) => detectLotCategory(p.code) === "SOL")
      .map((p) => ({
        id: p.id,
        code: p.code,
        lotCategory: "SOL",
        isKardex: true,
      }));
  }

  return [];
}

export function saveLabInventoryToStorage(state: LabInventoryState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues in restricted browsing modes
  }
}

function collectAllKnownLotCodes(state: LabInventoryState): string[] {
  return [
    ...state.mediaLots.map((m) => m.lotCode),
    ...state.sterilizationBatches.map((b) => b.code),
    ...state.membraneFilterLots.map((f) => f.code),
    ...state.absorbentPadLots.map((p) => p.code),
    ...state.peptoneWaterLots.map((p) => p.code),
    ...state.whirlpakBagLots.map((w) => w.code),
    ...state.exhaustedLotCodes,
  ];
}

function consumeStandardBucket<T extends LabLotOption>(
  list: T[],
  targetIdOrCode: string,
  amount: number,
  allCodes: string[],
  exhaustedCodes: string[],
  rotatedLots: RotatedLotEvent[],
  now: Date
): T[] {
  const result: T[] = [];
  for (const item of list) {
    if ((item.id !== targetIdOrCode && item.code !== targetIdOrCode) || !item.inUse) {
      result.push({ ...item });
      continue;
    }
    const nextQty = Math.max(0, item.remainingQty - amount);
    if (nextQty > 0) {
      result.push({ ...item, remainingQty: nextQty });
      continue;
    }

    // Lot exhausted: retire it and automatically issue the next annual consecutive code
    result.push({ ...item, remainingQty: 0, inUse: false });
    exhaustedCodes.push(item.code);
    const nextSeq = getNextAnnualLotSeq(allCodes, item.lotCategory, now);
    const newCode = generateLotCode(item.lotCategory, nextSeq, now);
    allCodes.push(newCode);
    rotatedLots.push({
      category: item.lotCategory,
      exhaustedCode: item.code,
      replacementCode: newCode,
    });
    result.push({
      ...item,
      id: newCode,
      code: newCode,
      label: `${newCode} — ${item.description}`,
      remainingQty: item.initialQty,
      inUse: true,
    });
  }
  return result;
}

/**
 * Consumes analysis reagents/consumables from inventory lots.
 * Idempotent per `analysisId`. When a lot reaches 0 remaining units, it disappears from
 * active lots (`inUse: false`) and a new sequential lot is created automatically.
 */
export function consumeAnalysisInventory(
  inventory: LabInventoryState,
  analysisId: string,
  methodId: MicrobiologyMethodId,
  metadata: SampleMetadata,
  now = new Date()
): InventoryConsumptionResult {
  if (inventory.consumedAnalysisIds.includes(analysisId)) {
    return {
      nextInventory: inventory,
      alreadyConsumed: true,
      rotatedLots: [],
    };
  }

  const supplies = estimateMicrobiologySupplies(methodId, metadata.dilutions);
  const allCodes = collectAllKnownLotCodes(inventory);
  const exhaustedCodes = [...inventory.exhaustedLotCodes];
  const rotatedLots: RotatedLotEvent[] = [];

  // Media ampoules (REA)
  const nextMediaLots: MediaLotOption[] = [];
  for (const lot of inventory.mediaLots) {
    if (lot.lotCode !== metadata.mediaLot || !lot.inUse) {
      nextMediaLots.push({ ...lot });
      continue;
    }
    const nextQty = Math.max(0, lot.remainingQty - supplies.mediaAmpoules);
    if (nextQty > 0) {
      nextMediaLots.push({ ...lot, remainingQty: nextQty });
      continue;
    }
    nextMediaLots.push({ ...lot, remainingQty: 0, inUse: false });
    exhaustedCodes.push(lot.lotCode);
    const nextSeq = getNextAnnualLotSeq(allCodes, lot.lotCategory, now);
    const newCode = generateLotCode(lot.lotCategory, nextSeq, now);
    allCodes.push(newCode);
    rotatedLots.push({
      category: lot.lotCategory,
      exhaustedCode: lot.lotCode,
      replacementCode: newCode,
    });
    nextMediaLots.push({
      ...lot,
      lotCode: newCode,
      label: `${newCode} — ${lot.description}`,
      remainingQty: lot.initialQty,
      inUse: true,
    });
  }

  // Peptone water dilution solution (SOL)
  const peptoneUsed = Math.max(1, supplies.dilutionTubes10ml);
  const nextPeptoneLots: PeptoneWaterLotOption[] = [];
  for (const lot of inventory.peptoneWaterLots) {
    if ((lot.id !== metadata.peptoneWaterLotId && lot.code !== metadata.peptoneWaterLotId) || !lot.inUse) {
      nextPeptoneLots.push({ ...lot });
      continue;
    }
    const nextQty = Math.max(0, lot.remainingQty - peptoneUsed);
    if (nextQty > 0) {
      nextPeptoneLots.push({ ...lot, remainingQty: nextQty });
      continue;
    }
    nextPeptoneLots.push({ ...lot, remainingQty: 0, inUse: false });
    exhaustedCodes.push(lot.code);
    const nextSeq = getNextAnnualLotSeq(allCodes, lot.lotCategory, now);
    const newCode = generateLotCode(lot.lotCategory, nextSeq, now);
    allCodes.push(newCode);
    rotatedLots.push({
      category: lot.lotCategory,
      exhaustedCode: lot.code,
      replacementCode: newCode,
    });
    nextPeptoneLots.push({
      ...lot,
      id: newCode,
      code: newCode,
      label: `${newCode} — ${lot.description}`,
      remainingQty: lot.initialQty,
      inUse: true,
    });
  }

  // Esterilización de implementos (EST): proceso no descontable, no genera Kardex
  const nextSterilization = inventory.sterilizationBatches.map((b) => ({ ...b }));
  const nextFilters = consumeStandardBucket(
    inventory.membraneFilterLots,
    metadata.filterLotId,
    supplies.membraneFilters47mm,
    allCodes,
    exhaustedCodes,
    rotatedLots,
    now
  );
  const nextPads = consumeStandardBucket(
    inventory.absorbentPadLots,
    metadata.absorbentPadLotId,
    supplies.absorbentPads,
    allCodes,
    exhaustedCodes,
    rotatedLots,
    now
  );
  const nextWhirlpak = consumeStandardBucket(
    inventory.whirlpakBagLots,
    metadata.whirlpakLotId,
    1,
    allCodes,
    exhaustedCodes,
    rotatedLots,
    now
  );

  return {
    nextInventory: {
      mediaLots: nextMediaLots,
      sterilizationBatches: nextSterilization,
      membraneFilterLots: nextFilters,
      absorbentPadLots: nextPads,
      peptoneWaterLots: nextPeptoneLots,
      whirlpakBagLots: nextWhirlpak,
      consumedAnalysisIds: [...inventory.consumedAnalysisIds, analysisId],
      exhaustedLotCodes: exhaustedCodes,
    },
    alreadyConsumed: false,
    rotatedLots,
  };
}

export function computeIncubationHours(
  startLocalIso: string,
  endLocalIso: string
): number | null {
  if (!startLocalIso || !endLocalIso) return null;
  const start = new Date(startLocalIso);
  const end = new Date(endLocalIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
  if (!Number.isFinite(hours)) return null;
  return Number(hours.toFixed(2));
}

export function addHoursToLocalInput(localIso: string, hoursToAdd: number): string {
  const base = localIso ? new Date(localIso) : new Date();
  if (Number.isNaN(base.getTime())) return "";
  const shifted = new Date(base.getTime() + hoursToAdd * 3600 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${shifted.getFullYear()}-${pad(shifted.getMonth() + 1)}-${pad(
    shifted.getDate()
  )}T${pad(shifted.getHours())}:${pad(shifted.getMinutes())}`;
}

export interface PrePhotoValidationResult {
  valid: boolean;
  missingFields: string[];
}

export function validatePrePhotoAnalysis(
  analysisCreated: boolean,
  _methodId: MicrobiologyMethodId,
  metadata: SampleMetadata
): PrePhotoValidationResult {
  const missing: string[] = [];

  if (!analysisCreated || !metadata.analysisCode || metadata.analysisCode.startsWith("Pendiente")) {
    missing.push("Creación controlada del análisis (Código Único A-MIC-DDMMYY-XXX)");
  }
  if (!metadata.stationId) {
    missing.push("Estación de monitoreo");
  }
  if (!metadata.testItemId) {
    missing.push("Ítem de ensayo asociado a la estación");
  }
  if (
    !metadata.sampleCode.trim() ||
    !metadata.matrixType.trim() ||
    !metadata.monitoringId.trim() ||
    !metadata.stationName.trim() ||
    !metadata.collectionDateTime.trim()
  ) {
    missing.push("Datos LIMS del ítem de ensayo seleccionado");
  }
  if (!metadata.waterCondition) {
    missing.push("Criterio del analista / condición del agua a ensayar");
  }

  const dilCount = metadata.dilutionCount;
  if (!Number.isInteger(dilCount) || dilCount < MIN_DILUTIONS || dilCount > MAX_DILUTIONS) {
    missing.push("Cantidad de diluciones (entre 1 y 5)");
  }
  if (!metadata.dilutions || metadata.dilutions.length !== dilCount) {
    missing.push("Configuración de cada dilución seleccionada");
  } else {
    metadata.dilutions.forEach((d, idx) => {
      if (![1, 10, 100, 1000, 10000].includes(d.factor)) {
        missing.push(`Factor de dilución inválido en Dilución ${idx + 1}`);
      }
      if (!Number.isFinite(d.volumeMl) || d.volumeMl < 0.1 || d.volumeMl > 100) {
        missing.push(`Volumen filtrado fuera de rango (0.1–100 mL) en Dilución ${idx + 1}`);
      }
    });
  }

  if (!metadata.blankConfirmed) {
    missing.push("Confirmación obligatoria de Blanco de Esterilidad");
  }

  if (!metadata.analysisDateTime) {
    missing.push("Fecha y hora de inicio de incubación / filtración");
  }
  if (!metadata.incubationEndDateTime) {
    missing.push("Fecha y hora final de incubación / lectura");
  }
  const incHours = computeIncubationHours(
    metadata.analysisDateTime,
    metadata.incubationEndDateTime
  );
  if (metadata.analysisDateTime && metadata.incubationEndDateTime) {
    if (incHours === null || incHours <= 0) {
      missing.push("Ventana de incubación válida (la fecha/hora final debe ser posterior a la inicial)");
    } else if (incHours < 22 || incHours > 26) {
      missing.push(`Tiempo de incubación (${incHours} h) fuera de rango normativo 24 ± 2 h (22–26 h)`);
    }
  }

  if (!Number.isFinite(metadata.transitTempC)) {
    missing.push("Temperatura de llegada / custodia del ítem");
  }
  if (metadata.preFiltrationTempC === null || !Number.isFinite(metadata.preFiltrationTempC)) {
    missing.push("Temperatura de inicio del ítem de ensayo previa a la filtración (°C)");
  }
  if (!Number.isFinite(metadata.incubationTempC)) {
    missing.push("Temperatura de incubación (°C)");
  }

  if (!metadata.thermometerId || !validateCalibrationCode(metadata.thermometerCalibrationCode)) {
    missing.push("Termómetro utilizado con código de calibración vigente (CCAL-INST-MMYY-XXX)");
  }
  if (!metadata.incubatorId || !validateCalibrationCode(metadata.incubatorCalibrationCode)) {
    missing.push("Horno / incubadora utilizada con código de calibración vigente (CCAL-EQ-MMYY-XXX)");
  }
  if (!metadata.vacuumPumpId || !validateCalibrationCode(metadata.vacuumPumpCalibrationCode)) {
    missing.push("Bomba de vacío utilizada con código de calibración vigente (CCAL-EQ-MMYY-XXX)");
  }

  if (!validateLotCode(metadata.mediaLot)) {
    missing.push("Lote de medio / ampolla (LOTE-REA-MMYY-XXX)");
  }
  if (detectLotCategory(metadata.sterilizationBatchId) !== "EST") {
    missing.push("Lote de esterilización de implementos (LOTE-EST-MMYY-XXX)");
  }
  if (!validateLotCode(metadata.filterLotId)) {
    missing.push("Lote actualizado de filtros 0.45 µm en uso actual (LOTE-CNS-MMYY-XXX)");
  }
  if (!validateLotCode(metadata.absorbentPadLotId)) {
    missing.push("Lote de pads / almohadillas absorbentes (LOTE-CNS-MMYY-XXX)");
  }

  if (!validateLotCode(metadata.peptoneWaterLotId)) {
    missing.push("Lote de agua de dilución peptonada (LOTE-SOL-MMYY-XXX)");
  }
  if (
    metadata.peptoneStorageTempC === null ||
    !Number.isFinite(metadata.peptoneStorageTempC)
  ) {
    missing.push("Temperatura de almacenamiento en refrigerador de soluciones (°C)");
  }
  if (
    metadata.peptonePh === null ||
    !Number.isFinite(metadata.peptonePh) ||
    metadata.peptonePh < 0 ||
    metadata.peptonePh > 14
  ) {
    missing.push("pH previo del agua de dilución peptonada (0–14)");
  }
  if (
    metadata.peptoneConductivityUsCm === null ||
    !Number.isFinite(metadata.peptoneConductivityUsCm) ||
    metadata.peptoneConductivityUsCm < 0
  ) {
    missing.push("Conductividad previa del agua de dilución peptonada (µS/cm)");
  }
  if (
    metadata.peptoneDissolvedOxygenPct === null ||
    !Number.isFinite(metadata.peptoneDissolvedOxygenPct) ||
    metadata.peptoneDissolvedOxygenPct < 0 ||
    metadata.peptoneDissolvedOxygenPct > 200
  ) {
    missing.push("%OD previo (oxígeno disuelto) del agua de dilución peptonada (0–200 %)");
  }
  if (
    metadata.peptonePreAnalysisTempC === null ||
    !Number.isFinite(metadata.peptonePreAnalysisTempC)
  ) {
    missing.push("Temperatura previa al análisis del agua de dilución peptonada (°C)");
  }

  if (!validateLotCode(metadata.whirlpakLotId)) {
    missing.push("Lote de bolsas Whirl-Pak® esterilizadas (LOTE-CNS-MMYY-XXX)");
  }
  if (metadata.sodiumThiosulfateUsed !== "si" && metadata.sodiumThiosulfateUsed !== "no") {
    missing.push("Indicación de uso de tiosulfato de sodio en bolsa de muestreo (Sí / No)");
  }
  if (!metadata.qcType) {
    missing.push("Tipo de control (QC)");
  }

  return {
    valid: missing.length === 0,
    missingFields: missing,
  };
}
