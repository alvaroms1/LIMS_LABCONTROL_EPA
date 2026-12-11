import type {
  ColonyCategory,
  DetectionParams,
  ImageEnhancementConfig,
  MicrobiologyMethodId,
} from "../types";

export interface CategoryStyle {
  id: ColonyCategory;
  label: string;
  shortLabel: string;
  colorHex: string;
  ringHex: string;
  badgeBg: string;
  badgeText: string;
  description: string;
}

export const COLONY_CATEGORY_STYLES: Record<ColonyCategory, CategoryStyle> = {
  ecoli: {
    id: "ecoli",
    label: "E. coli (Azul / Púrpura)",
    shortLabel: "E. coli",
    colorHex: "#2563eb",
    ringHex: "#93c5fd",
    badgeBg: "bg-blue-50 border-blue-200",
    badgeText: "text-blue-700",
    description:
      "Colonias azules a púrpura por actividad β-glucuronidasa (regla parcial: cualquier presencia de azul).",
  },
  coliform_red: {
    id: "coliform_red",
    label: "Coliforme No-Fecal (Rojo)",
    shortLabel: "Coliforme Rojo",
    colorHex: "#dc2626",
    ringHex: "#fca5a5",
    badgeBg: "bg-rose-50 border-rose-200",
    badgeText: "text-rose-700",
    description:
      "Colonias rojas a rosadas intensas por reducción de TTC (regla parcial: cualquier tono rojo sin azul).",
  },
  fecal_blue: {
    id: "fecal_blue",
    label: "Coliforme Termotolerante / Fecal (Azul)",
    shortLabel: "Coliforme Fecal",
    colorHex: "#0284c7",
    ringHex: "#7dd3fc",
    badgeBg: "bg-sky-50 border-sky-200",
    badgeText: "text-sky-700",
    description:
      "Colonias en tonos azules sobre medio m-FC a 44.5 ± 0.2 °C durante 24 ± 2 h.",
  },
  non_coliform: {
    id: "non_coliform",
    label: "Flora Acompañante / No Coliforme",
    shortLabel: "No Coliforme",
    colorHex: "#d97706",
    ringHex: "#fde68a",
    badgeBg: "bg-amber-50 border-amber-200",
    badgeText: "text-amber-800",
    description:
      "Colonias crema, grises, amarillas pálidas o incoloras. Se suman al umbral TNTC (>200 colonias totales en 47 mm).",
  },
};

export interface MicrobiologyProtocolSpec {
  id: MicrobiologyMethodId;
  assayTitle: string;
  name: string;
  shortName: string;
  standardRef: string;
  technique: "Filtración por Membrana (47 mm, 0.45 µm)";
  defaultPlateDiameterMm: number;
  hasGrid47mm: boolean;
  unitLabel: "UFC/100 mL";
  defaultVolumeMl: number;
  idealMinCount: number;
  idealMaxCount: number;
  tntcTotalThreshold: number;
  incubationTempC: number;
  incubationTempTolerance: string;
  incubationHours: number;
  categories: ColonyCategory[];
  primaryCountCategories: ColonyCategory[];
  secondaryCountCategories?: ColonyCategory[];
  primaryLabel: string;
  secondaryLabel?: string;
  colorRuleSummary: string;
  qcGuidance: string;
  defaultDetectionParams: DetectionParams;
  recommendedPreset: ImageEnhancementConfig;
}

export const DEFAULT_ENHANCEMENTS: ImageEnhancementConfig = {
  brightness: 0,
  contrast: 0,
  sharpness: 15,
  saturation: 0,
  temperature: 0,
  gamma: 1,
  glareSuppression: 20,
  gridSuppression: 35,
  rotation: 0,
};

export const MICROBIOLOGY_PROTOCOLS: Record<
  MicrobiologyMethodId,
  MicrobiologyProtocolSpec
> = {
  "m-coliblue24": {
    id: "m-coliblue24",
    assayTitle: "COLIFORMES TOTALES Y E. COLI",
    name: "Coliformes Totales y E. coli — Caldo m-ColiBlue24®",
    shortName: "m-ColiBlue24 (SM 9222 J)",
    standardRef: "Standard Methods (APHA) SM 9222 J",
    technique: "Filtración por Membrana (47 mm, 0.45 µm)",
    defaultPlateDiameterMm: 47,
    hasGrid47mm: true,
    unitLabel: "UFC/100 mL",
    defaultVolumeMl: 100,
    idealMinCount: 20,
    idealMaxCount: 80,
    tntcTotalThreshold: 200,
    incubationTempC: 35.0,
    incubationTempTolerance: "35.0 ± 0.5 °C",
    incubationHours: 24,
    categories: ["ecoli", "coliform_red", "non_coliform"],
    primaryCountCategories: ["ecoli", "coliform_red"],
    secondaryCountCategories: ["ecoli"],
    primaryLabel: "Coliformes Totales (Rojas + Azules)",
    secondaryLabel: "E. coli (Azules / Púrpura)",
    colorRuleSummary:
      "Criterio de lectura Standard Methods SM 9222 J: cualquier colonia con trazas de azul/púrpura cuenta como E. coli; cualquier colonia con trazas de rojo sin azul cuenta como coliforme no-fecal. Rojas + Azules = Coliformes Totales. >200 colonias totales en filtro de 47 mm = TNTC.",
    qcGuidance:
      "Productividad del lote: recuperación 80–120% con E. coli ATCC 25922 y K. pneumoniae ATCC 13883; inhibición frente a P. aeruginosa ATCC 27853. Blanco fortificado diario: 50–150%. Sensibilidad: 1 UFC/100 mL.",
    defaultDetectionParams: {
      sensitivity: 58,
      minDiameterMm: 0.45,
      maxDiameterMm: 5.5,
      minCircularity: 0.35,
      splitTouching: true,
      gridSuppression: 55,
      polarity: "auto",
    },
    recommendedPreset: {
      ...DEFAULT_ENHANCEMENTS,
      contrast: 18,
      sharpness: 30,
      saturation: 18,
      glareSuppression: 35,
      gridSuppression: 55,
    },
  },
  "m-fc": {
    id: "m-fc",
    assayTitle: "TERMOTOLERANTES",
    name: "Coliformes Termotolerantes (Fecales) — Caldo m-FC",
    shortName: "m-FC (SM 9222 D)",
    standardRef: "Standard Methods (APHA) SM 9222 D",
    technique: "Filtración por Membrana (47 mm, 0.45 µm)",
    defaultPlateDiameterMm: 47,
    hasGrid47mm: true,
    unitLabel: "UFC/100 mL",
    defaultVolumeMl: 100,
    idealMinCount: 20,
    idealMaxCount: 60,
    tntcTotalThreshold: 200,
    incubationTempC: 44.5,
    incubationTempTolerance: "44.5 ± 0.2 °C",
    incubationHours: 24,
    categories: ["fecal_blue", "non_coliform"],
    primaryCountCategories: ["fecal_blue"],
    primaryLabel: "Coliformes Fecales / Termotolerantes (Azules)",
    colorRuleSummary:
      "Tonos azules sobre membrana de 47 mm = Coliformes Termotolerantes (Fecales). Colonias grisáceas, crema o amarillo pálido = flora no fecal. Rango ideal: 20–60 UFC por filtro; >200 colonias totales = TNTC.",
    qcGuidance:
      "Control térmico estricto en baño serológico (44.5 ± 0.2 °C) durante 24 ± 2 h. Verificar blanco de filtro antes y después de la tanda.",
    defaultDetectionParams: {
      sensitivity: 55,
      minDiameterMm: 0.45,
      maxDiameterMm: 5.5,
      minCircularity: 0.35,
      splitTouching: true,
      gridSuppression: 60,
      polarity: "auto",
    },
    recommendedPreset: {
      ...DEFAULT_ENHANCEMENTS,
      contrast: 22,
      sharpness: 35,
      saturation: 22,
      glareSuppression: 40,
      gridSuppression: 60,
    },
  },
};

export interface ImagePresetOption {
  id: string;
  label: string;
  description: string;
  config: ImageEnhancementConfig;
}

export const IMAGE_ENHANCEMENT_PRESETS: ImagePresetOption[] = [
  {
    id: "original",
    label: "Original",
    description: "Sin ajustes aplicados",
    config: { ...DEFAULT_ENHANCEMENTS, sharpness: 0, glareSuppression: 0, gridSuppression: 0 },
  },
  {
    id: "mcoliblue_boost",
    label: "Realce m-ColiBlue24",
    description: "Potencia rojo/azul y atenúa rejilla 47 mm",
    config: MICROBIOLOGY_PROTOCOLS["m-coliblue24"].recommendedPreset,
  },
  {
    id: "mfc_boost",
    label: "Realce m-FC Azul",
    description: "Contraste óptimo para tonos azules sobre membrana",
    config: MICROBIOLOGY_PROTOCOLS["m-fc"].recommendedPreset,
  },
  {
    id: "antiglare_high_contrast",
    label: "Antirreflejo + Nitidez",
    description: "Reduce brillos húmedos de la cámara del celular",
    config: {
      ...DEFAULT_ENHANCEMENTS,
      brightness: -6,
      contrast: 30,
      sharpness: 48,
      saturation: 12,
      gamma: 0.92,
      glareSuppression: 70,
      gridSuppression: 50,
    },
  },
];
