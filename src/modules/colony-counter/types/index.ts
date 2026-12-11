import type { StationCategory } from "../utils/stationCodes";

export type UserRole =
  | "analista"
  | "administrador"
  | "lider_tecnico"
  | "coordinador_tecnico"
  | "coordinador_calidad"
  | "invitado";

export type MicrobiologyMethodId = "m-coliblue24" | "m-fc";

export type ColonyCategory =
  | "ecoli"
  | "coliform_red"
  | "fecal_blue"
  | "non_coliform";

export type SampleMatrixType =
  | "Agua Superficial Ambiental"
  | "Vertimiento"
  | "Agua Potable"
  | "Agua Marina / Costera"
  | "Alimento / Superficie";

export type QCSampleType =
  | "Ítem de Ensayo Rutina"
  | "Blanco de Campo (FRB)"
  | "Blanco de Método"
  | "Control Positivo (QCS)"
  | "Duplicado";

export type AnalysisStatus = "draft" | "review" | "approved";

export type ValidityStatus =
  | "valid"
  | "estimated"
  | "tntc"
  | "below_detection";

export interface ColonyMarker {
  id: string;
  /** Normalized x coordinate in [0..1] relative to enhanced image width */
  x: number;
  /** Normalized y coordinate in [0..1] relative to enhanced image height */
  y: number;
  /** Normalized radius relative to min(width, height) */
  radiusNorm: number;
  /** Equivalent physical diameter in mm calibrated from ROI diameter */
  diameterMm: number;
  /** Isoperimetric circularity 4*pi*A/P^2 in [0..1] */
  circularity: number;
  category: ColonyCategory;
  /** Confidence score 0..100 */
  confidence: number;
  source: "auto" | "manual";
  createdAt: string;
}

export interface CircularROI {
  /** Normalized center X in [0..1] */
  cx: number;
  /** Normalized center Y in [0..1] */
  cy: number;
  /** Normalized radius relative to min(width, height) */
  radius: number;
  /** Rim/meniscus exclusion percentage (0..15%), e.g. 4.41% benchmark */
  rimExclusionPct: number;
  /** Physical inner diameter in mm (47 mm membrane filter) */
  plateDiameterMm: number;
}

export interface ExclusionZone {
  id: string;
  shape: "circle";
  /** Normalized center X in [0..1] */
  cx: number;
  /** Normalized center Y in [0..1] */
  cy: number;
  /** Normalized radius relative to min(width, height) */
  radius: number;
  reason?: string;
}

export interface ImageEnhancementConfig {
  /** -100 .. +100 */
  brightness: number;
  /** -100 .. +100 */
  contrast: number;
  /** 0 .. 100 (unsharp mask strength) */
  sharpness: number;
  /** -100 .. +100 */
  saturation: number;
  /** -50 .. +50 (cool-warm white balance shift) */
  temperature: number;
  /** 0.5 .. 2.0 */
  gamma: number;
  /** 0 .. 100 (specular glare highlight compression) */
  glareSuppression: number;
  /** 0 .. 100 (47 mm nitrocellulose grid line attenuation) */
  gridSuppression: number;
  /** 0 | 90 | 180 | 270 degrees */
  rotation: 0 | 90 | 180 | 270;
}

export type DetectionPolarity = "auto" | "dark" | "light";

export interface DetectionParams {
  /** 10 .. 95% */
  sensitivity: number;
  /** Minimum colony diameter in mm */
  minDiameterMm: number;
  /** Maximum colony diameter in mm */
  maxDiameterMm: number;
  /** Minimum circularity threshold 0.15 .. 0.90 */
  minCircularity: number;
  /** Whether to run distance-transform watershed splitting on touching colonies */
  splitTouching: boolean;
  /** Grid line suppression strength 0 .. 100 during segmentation */
  gridSuppression: number;
  /** Colony polarity for brightness contrast fallback */
  polarity: DetectionPolarity;
}

export interface DilutionPlanItem {
  index: number;
  factor: number;
  volumeMl: number;
}

export type SodiumThiosulfateOption = "si" | "no" | "";

export interface SampleMetadata {
  analysisCode: string;
  stationId: string;
  stationCategory?: StationCategory;
  testItemId: string;
  /** Código del ítem de ensayo (traído del ítem seleccionado, ineditable) */
  sampleCode: string;
  /** ID del monitoreo asociado al ítem de ensayo */
  monitoringId: string;
  /** Código único del monitoreo / estación */
  monitoringUniqueCode: string;
  /** Nombre oficial de la estación de monitoreo */
  stationName: string;
  matrixType: SampleMatrixType;
  collectionDateTime: string;
  /** Fecha y hora de inicio del análisis / incubación */
  analysisDateTime: string;
  /** Fecha y hora final de incubación / lectura */
  incubationEndDateTime: string;
  /** Temperatura de llegada del ítem al recibir custodia (°C) */
  transitTempC: number;
  /** Temperatura de inicio del ítem antes del filtrado (°C) */
  preFiltrationTempC: number | null;
  incubationTempC: number;
  incubationHours: number;
  /** Criterio del analista según condición visual del agua */
  waterCondition?: string;
  /** Volumen real de muestra/ítem filtrado de la dilución principal (mL) */
  filteredVolumeMl: number;
  /** Número de diluciones a realizar (predeterminado 2, máx. 5) */
  dilutionCount: number;
  /** Factor de dilución de la dilución principal (1, 10, 100, 1000, 10000) */
  dilutionFactor: number;
  /** Planificación de diluciones 1..5 */
  dilutions: DilutionPlanItem[];
  /** Confirmación obligatoria de blanco de esterilidad */
  blankConfirmed: boolean;
  /** Equipos y códigos de calibración vigentes */
  thermometerId: string;
  thermometerCalibrationCode: string;
  incubatorId: string;
  incubatorCalibrationCode: string;
  vacuumPumpId: string;
  vacuumPumpCalibrationCode: string;
  plateDiameterMm: number;
  mediaLot: string;
  sterilizationBatchId: string;
  filterLotId: string;
  absorbentPadLotId: string;
  peptoneWaterLotId: string;
  peptonePh: number | null;
  peptoneConductivityUsCm: number | null;
  peptoneDissolvedOxygenPct: number | null;
  peptoneStorageTempC: number | null;
  peptonePreAnalysisTempC: number | null;
  whirlpakLotId: string;
  sodiumThiosulfateUsed: SodiumThiosulfateOption;
  qcType: QCSampleType;
  analystName: string;
  reviewerName: string;
  notes: string;
  confluentGrowth: boolean;
}

export interface AuditEvent {
  id: string;
  timestampIso: string;
  actor: string;
  action:
    | "CREATED"
    | "IMAGE_ENHANCED"
    | "AUTO_DETECTED"
    | "MARKER_ADDED"
    | "MARKER_REMOVED"
    | "MARKER_RECLASSIFIED"
    | "ROI_UPDATED"
    | "EXCLUSION_ADDED"
    | "EXCLUSION_REMOVED"
    | "METADATA_UPDATED"
    | "REPORT_VIEWED"
    | "SUBMITTED_REVIEW"
    | "APPROVED_LOCKED"
    | "REOPENED";
  details: string;
  previousValue?: string;
  newValue?: string;
  reason?: string;
}

export interface AutoSnapshot {
  timestampIso: string;
  totalAuto: number;
  countsByCategory: Record<ColonyCategory, number>;
  paramsUsed: DetectionParams;
  durationMs: number;
}

export interface QuadrantMetrics {
  q1: number;
  q2: number;
  q3: number;
  q4: number;
  chiSquare: number;
  uniformityStatus: "uniforme" | "moderada" | "sesgada";
}

export interface SizeHistogramBin {
  label: string;
  minMm: number;
  maxMm: number;
  count: number;
}

export interface HoldingTimeAssessment {
  elapsedHours: number | null;
  maxAllowedHours: number;
  withinHoldingTime: boolean;
  tempCompliant: boolean;
  message: string;
}

export interface CalculationSummary {
  methodId: MicrobiologyMethodId;
  countsByCategory: Record<ColonyCategory, number>;
  ecoliCount: number;
  redColiformCount: number;
  totalColiformCount: number;
  fecalColiformCount: number;
  nonColiformCount: number;
  totalVisibleCount: number;
  excludedAreaFraction: number;
  excludedAreaPct: number;
  effectiveVolumeMl: number;
  /** Primary metric value: UFC/100 mL for 47 mm membrane filtration methods */
  primaryResultValue: number;
  /** Secondary metric: E. coli UFC/100 mL for m-ColiBlue24 */
  secondaryResultValue: number | null;
  unitLabel: "UFC/100 mL";
  formattedPrimaryResult: string;
  formattedSecondaryResult: string | null;
  formulaApplied: string;
  validityStatus: ValidityStatus;
  validityNotes: string[];
  alerts: string[];
  holdingTime: HoldingTimeAssessment;
  quadrants: QuadrantMetrics;
  sizeHistogram: SizeHistogramBin[];
  interactiveChangesMade: boolean;
  manualDelta: number;
}

export interface FilterAnalysisSlot {
  index: number;
  dilutionIndex: number;
  factor: number;
  volumeMl: number;
  originalImageDataUrl: string;
  enhancedImageDataUrl: string;
  thumbnailDataUrl: string;
  imageWidth: number;
  imageHeight: number;
  roi: CircularROI;
  exclusionZones: ExclusionZone[];
  enhancements: ImageEnhancementConfig;
  detectionParams: DetectionParams;
  markers: ColonyMarker[];
  autoSnapshot: AutoSnapshot | null;
  calculation: CalculationSummary;
  editSaved: boolean;
  humanConfirmed: boolean;
  humanConfirmedAt: string | null;
}

export interface AnalysisRecord {
  id: string;
  analysisCreated: boolean;
  methodId: MicrobiologyMethodId;
  status: AnalysisStatus;
  originalImageDataUrl: string;
  enhancedImageDataUrl: string;
  thumbnailDataUrl: string;
  imageWidth: number;
  imageHeight: number;
  roi: CircularROI;
  exclusionZones: ExclusionZone[];
  enhancements: ImageEnhancementConfig;
  detectionParams: DetectionParams;
  markers: ColonyMarker[];
  autoSnapshot: AutoSnapshot | null;
  metadata: SampleMetadata;
  calculation: CalculationSummary;
  filterSlots?: FilterAnalysisSlot[];
  activeFilterIndex?: number;
  auditTrail: AuditEvent[];
  integrityHash: string;
  createdAt: string;
  updatedAt: string;
  approvedAt: string | null;
}

export interface MultiDilutionInputRow {
  id: string;
  label: string;
  methodId: MicrobiologyMethodId;
  originalVolumeMl: number;
  targetColonyCount: number;
  totalBackgroundCount: number;
  confluentGrowth: boolean;
  excludedAreaPct: number;
}

export interface MultiDilutionResult {
  includedRows: Array<
    MultiDilutionInputRow & {
      effectiveVolumeMl: number;
      included: boolean;
      reason: string;
    }
  >;
  sumColonies: number;
  sumEffectiveVolumeMl: number;
  compositeUfcPer100Ml: number | null;
  formattedResult: string;
  ruleApplied: string;
  warnings: string[];
}
